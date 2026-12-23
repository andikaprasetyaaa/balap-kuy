@echo off
rem ASPAL LIAR: klik dua kali untuk menyalakan game / double-click to start the game (Windows)
chcp 65001 >nul
title ASPAL LIAR
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto noNode
node -e "process.exit(parseInt(process.versions.node) < 18 ? 1 : 0)"
if errorlevel 1 goto oldNode

node server.js --buka
pause
exit /b

:noNode
echo.
echo   Node.js belum terpasang di komputer ini.
echo   Unduh versi LTS dari https://nodejs.org, pasang, lalu klik MULAI lagi.
echo.
echo   Node.js is not installed on this computer.
echo   Get the LTS version from https://nodejs.org, install it, then open MULAI again.
echo.
pause
exit /b 1

:oldNode
echo.
echo   Node.js di komputer ini terlalu lama. Perlu versi 18 atau lebih baru: https://nodejs.org
echo   Node.js on this computer is too old. Version 18 or newer is needed: https://nodejs.org
echo.
pause
exit /b 1
