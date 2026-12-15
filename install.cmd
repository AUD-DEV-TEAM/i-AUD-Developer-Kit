@echo off
rem i-AUD Developer Kit environment installer (Windows).
rem Runs install.ps1 next to this file. If it is not there, downloads it from GitHub first,
rem so this single file is enough to start an installation.
rem Keep this file ASCII only: cmd reads batch files in the OEM code page.
setlocal
set "SCRIPT=%~dp0install.ps1"
if exist "%SCRIPT%" goto run

set "SCRIPT=%TEMP%\iaud-devkit-install.ps1"
echo Downloading install.ps1 ...
powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/AUD-DEV-TEAM/i-AUD-Developer-Kit/main/install.ps1' -OutFile $env:TEMP\iaud-devkit-install.ps1"
if errorlevel 1 (
    echo Failed to download install.ps1. Check the internet connection or proxy.
    pause
    exit /b 1
)

:run
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" %*
set "RC=%ERRORLEVEL%"
rem Keep the window open when started by double-click (no arguments).
if "%~1"=="" pause
exit /b %RC%
