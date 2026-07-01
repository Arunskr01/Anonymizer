@echo off
title Docuzone

echo ============================================
echo   Docuzone - Starting...
echo ============================================
echo.

:: Start backend in a new window
echo [1/2] Starting Backend (FastAPI on port 3001)...
start "Anonymizer - Backend" cmd /k "cd /d %~dp0server && .\venv\Scripts\activate && uvicorn src.main:app --reload --port 3001"

:: Give the backend a moment to boot
timeout /t 3 /nobreak >nul

:: Start frontend in a new window
echo [2/2] Starting Frontend (Vite on port 5173)...
start "Anonymizer - Frontend" cmd /k "cd /d %~dp0client && npm run dev"

echo.
echo ============================================
echo   Both servers starting!
echo.
echo   Frontend:  http://localhost:5173
echo   Backend:   http://localhost:3001
echo   API Docs:  http://localhost:3001/docs
echo ============================================
echo.

:: Wait a moment then open the browser
timeout /t 4 /nobreak >nul
start http://localhost:5173
