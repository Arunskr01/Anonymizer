"""Ollama AI service for anonymising cell values.

Sends batches to the local Ollama REST API, parses JSON responses,
retries on failure, and maintains a per-job value cache for consistency.
"""

from __future__ import annotations

import asyncio
import json
import logging
from typing import Any, Callable, Dict, List, Optional

import httpx

from ..config import settings

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Prompt templates
# ---------------------------------------------------------------------------

ANONYMIZE_PROMPT = """Replace each value with a realistic but different equivalent.

Context/Data Type for this batch: {context}

Rules:
- Generate values that match the "{context}" data type.
- Preserve the original language and approximate length.
- Every replacement must be unique within this batch.
- Do NOT return the original value.
- Do NOT explain anything.
- Return ONLY a flat JSON object where the keys are the original input values and the values are their anonymized replacements.

Example:
Input:
["John Doe", "123 Main St"]

Output:
{
  "John Doe": "Robert Smith",
  "123 Main St": "456 Oak Rd"
}

Input:
{values}

Output:
"""

RETRY_PROMPT = """Your previous response was not valid JSON or did not map the keys to replacements. Please try again.

Context/Data Type for this batch: {context}

Return ONLY a valid, flat JSON object mapping each input value to its anonymized replacement.
No backticks, no markdown, no explanation. Only output the JSON object.

Example:
Input:
["John Doe", "123 Main St"]

Output:
{
  "John Doe": "Robert Smith",
  "123 Main St": "456 Oak Rd"
}

Input:
{values}

Output:
"""


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------

async def check_ollama_health() -> bool:
    """Return True if Ollama is reachable and the configured model is available."""
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"{settings.OLLAMA_BASE_URL}/api/tags",
                timeout=5.0,
            )
            if resp.status_code == 200:
                data = resp.json()
                models = [m.get("name", "") for m in data.get("models", [])]
                return any(settings.OLLAMA_MODEL in m for m in models)
    except Exception:
        pass
    return False


# ---------------------------------------------------------------------------
# Single-batch anonymisation
# ---------------------------------------------------------------------------

def _generate_fallback(value: str) -> str:
    """Generate a consistent, realistic-looking fallback value when Ollama fails."""
    import hashlib
    # Generate a consistent 6-char hex suffix based on the value itself
    h = hashlib.md5(value.encode("utf-8", errors="ignore")).hexdigest()[:6].upper()
    
    # Simple heuristics to match formatting styles
    if "@" in value:  # Email
        return f"user_{h}@example.com"
    
    cleaned = value.strip()
    if cleaned.replace("-", "").replace(" ", "").isdigit():  # Phone/number
        digits = "".join(c for c in cleaned if c.isdigit())
        if len(digits) > 4:
            return f"{digits[:3]}-555-{h[:4]}"
        return f"NUM-{h}"
    
    # Check if it looks like a person's name (alphabetic, typically 1 or 2 spaces)
    if cleaned.replace(" ", "").isalpha():
        parts = cleaned.split()
        if len(parts) >= 2:
            return f"Anon {parts[-1]}"
        return f"Anon_{h}"
        
    return f"Anon-{h}"


async def anonymize_batch(
    values: List[str],
    context: str = "Unknown",
    retry_count: int = 0,
) -> Dict[str, str]:
    """Send a single batch of values to Ollama and return the mapping.

    Retries up to 3 times on JSON parse failures or missing keys. After
    exhausting retries, missing values are mapped using a consistent fallback generator.
    """
    if not values:
        return {}

    prompt_tpl = ANONYMIZE_PROMPT if retry_count == 0 else RETRY_PROMPT
    prompt = prompt_tpl.replace("{context}", context).replace("{values}", json.dumps(values, ensure_ascii=False))

    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{settings.OLLAMA_BASE_URL}/api/generate",
                json={
                    "model": settings.OLLAMA_MODEL,
                    "prompt": prompt,
                    "format": "json",
                    "stream": False,
                    "options": {
                        "temperature": 0.7,
                        "num_predict": 2048,
                    },
                },
                timeout=120.0,
            )
            resp.raise_for_status()

            result = resp.json()
            text: str = result.get("response", "").strip()

            # Models sometimes wrap JSON in markdown fences
            if text.startswith("```"):
                lines = text.split("\n")
                text = "\n".join(lines[1:-1]) if len(lines) > 2 else text
                text = text.strip()

            mapping: Dict[str, str] = json.loads(text)

            if not isinstance(mapping, dict):
                raise ValueError("Ollama response is not a JSON object")

            # Clean and normalize keys/values
            cleaned_mapping = {str(k).strip(): str(v).strip() for k, v in mapping.items()}

            # Check if any requested values were omitted by the LLM
            missing = [v for v in values if v.strip() not in cleaned_mapping]

            if missing:
                if retry_count < 3:
                    logger.warning("Batch response missing keys: %s. Retrying missing keys.", missing)
                    additional = await anonymize_batch(missing, context, retry_count + 1)
                    cleaned_mapping.update(additional)
                else:
                    logger.error("All retries exhausted. Generating fallback for missing keys: %s", missing)
                    for m in missing:
                        cleaned_mapping[m.strip()] = _generate_fallback(m)

            return cleaned_mapping

    except (json.JSONDecodeError, ValueError) as exc:
        if retry_count < 3:
            logger.warning("JSON parse failed (attempt %d/3): %s", retry_count + 1, exc)
            return await anonymize_batch(values, context, retry_count + 1)

        logger.error("All retries exhausted for batch: %s. Generating fallbacks.", exc)
        return {v: _generate_fallback(v) for v in values}

    except httpx.HTTPError as exc:
        logger.error("Ollama HTTP error: %s", exc)
        raise



# ---------------------------------------------------------------------------
# Multi-batch orchestration
# ---------------------------------------------------------------------------

async def process_all_batches(
    values: List[str],
    cache: Dict[str, str],
    context: str = "Unknown",
    on_progress: Optional[Callable[[int, int], None]] = None,
    cancel_event: Optional[asyncio.Event] = None,
) -> Dict[str, str]:
    """Process all values in configurable batches with bounded concurrency.

    Args:
        values: Raw list of cell values (may contain duplicates/blanks).
        cache: Shared value cache — mutated in place.
        on_progress: Optional callback ``(completed_batches, total_batches)``.
        cancel_event: If set, stops further batch processing.

    Returns:
        The updated *cache* dict mapping original → anonymised values.
    """
    # De-duplicate and remove blanks
    unique: List[str] = list({str(v) for v in values if v is not None and str(v).strip()})

    # Filter out already-cached values
    uncached = [v for v in unique if v not in cache]
    if not uncached:
        return cache

    # Split into batches
    bs = settings.OLLAMA_BATCH_SIZE
    batches = [uncached[i : i + bs] for i in range(0, len(uncached), bs)]
    total_batches = len(batches)
    completed_batches = 0

    semaphore = asyncio.Semaphore(settings.OLLAMA_CONCURRENCY)

    async def _run(batch: List[str]) -> Dict[str, str]:
        nonlocal completed_batches

        if cancel_event and cancel_event.is_set():
            return {}

        async with semaphore:
            if cancel_event and cancel_event.is_set():
                return {}

            result = await anonymize_batch(batch, context=context)
            completed_batches += 1

            if on_progress:
                on_progress(completed_batches, total_batches)

            return result

    tasks = [_run(b) for b in batches]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    for res in results:
        if isinstance(res, dict):
            cache.update({str(k): str(v) for k, v in res.items()})
        elif isinstance(res, Exception):
            logger.error("Batch error: %s", res)

    return cache
