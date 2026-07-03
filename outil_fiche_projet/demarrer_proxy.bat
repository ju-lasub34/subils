@echo off
cd /d "%~dp0"
echo Demarrage du proxy IA...
echo.
node ".\server\ai-proxy.cjs"
echo.
echo Le proxy est arrete.
pause