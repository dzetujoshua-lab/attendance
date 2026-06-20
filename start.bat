@echo off
title DTI Attendance & Menu Platform Launcher
echo ===================================================
echo   DTI School Attendance & Menu Portal Launcher
echo ===================================================
echo.
echo [1/3] Installing dependencies (this may take a minute)...
call npm install
echo.
echo [2/3] Building Next.js application for production...
call npm run build
echo.
echo [3/3] Starting local Next.js production server...
echo.
echo ===================================================
echo   SERVER STARTING IN PRODUCTION MODE!
echo   Open your browser and navigate to:
echo   http://localhost:3000
echo ===================================================
echo.
call npm run start
pause
