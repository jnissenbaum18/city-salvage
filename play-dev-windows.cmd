@echo off
rem Double-click to play in dev mode. What it does is in tools\play-dev.mjs.
title Hero, Army, Factory: dev mode
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo The game needs Node, which isn't on this computer. Get it from https://nodejs.org, then open this again.
  echo.
  pause
  exit /b 1
)
node tools\play-dev.mjs %*
if errorlevel 1 pause
