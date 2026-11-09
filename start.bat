@echo off
rem Runs Sonora in a visible window (handy for watching what it does).
rem If it's already running in the background, this window just says so and stops.
title Sonora
echo Starting Sonora... keep this window open while you want music.
echo.
node "%~dp0src\index.js"
echo.
echo Sonora stopped. Press any key to close this window.
pause >nul
