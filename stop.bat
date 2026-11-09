@echo off
rem Stops Sonora (and its hidden launcher, so it doesn't restart).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop.ps1"
timeout /t 3 >nul
