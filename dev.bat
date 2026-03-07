@echo off
setlocal

call npm install
if errorlevel 1 exit /b 1

call npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
if errorlevel 1 exit /b 1
