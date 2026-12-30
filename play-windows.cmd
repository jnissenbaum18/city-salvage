@echo off
rem Double-click to play. What it does is in tools\play.mjs.
title Hero, Army, Factory
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo The game needs Node, which isn't on this computer. Get it from https://nodejs.org, then open this again.
  echo.
  pause
  exit /b 1
)
node tools\play.mjs %*
if errorlevel 1 pause
