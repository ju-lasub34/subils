@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est introuvable sur ce poste.
  echo Installe Node.js ou demande a l'equipe informatique de l'ajouter au PATH.
  pause
  exit /b 1
)
start "Proxy IA - fiche projet" "%~dp0demarrer_proxy.bat"
timeout /t 2 /nobreak >nul
start "" "%~dp0index.html"