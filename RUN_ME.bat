@echo off
title Can You Stop Them? - put it on Reddit
cd /d "%~dp0"
echo.
echo  === Can You Stop Them? : Reddit setup ===
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo  Node.js is not installed. Opening the download page...
  echo  Install the "LTS" version ^(v24^), then double-click RUN_ME.bat again.
  start "" https://nodejs.org/en/download
  pause
  exit /b 1
)
for /f "tokens=1 delims=v." %%a in ('node -v') do set NODEMAJ=%%a
if %NODEMAJ% LSS 24 (
  echo  Your Node.js is too old. Install the v24 LTS from nodejs.org, then run this again.
  start "" https://nodejs.org/en/download
  pause
  exit /b 1
)
echo  [1/4] Installing packages (first time takes a minute)...
call npm install
if errorlevel 1 goto fail
echo.
echo  [2/4] Checking your Reddit login...
call npx devvit whoami >nul 2>nul
if errorlevel 1 (
  echo  A browser window will open. Log in to Reddit and click Allow.
  call npx devvit login
  if errorlevel 1 goto fail
)
call npx devvit whoami
echo.
set /p SUB= [3/4] Your test subreddit name, without r/ (for example CanYouStopThemGame): 
if "%SUB%"=="" goto fail
echo.
echo  Uploading the app. If it asks for an app name, press Enter or type a new one.
call npm run upload
if errorlevel 1 goto fail
echo.
echo  [4/4] Installing on r/%SUB% and starting the playtest...
echo  Open https://www.reddit.com/r/%SUB% to play. Keep this window open; press Ctrl+C to stop.
start "" https://www.reddit.com/r/%SUB%
call npx devvit playtest r/%SUB%
goto end
:fail
echo.
echo  Something went wrong. Take a screenshot of this window and send it to Claude.
:end
pause
