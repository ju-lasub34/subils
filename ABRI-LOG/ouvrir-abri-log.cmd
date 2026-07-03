@echo off
setlocal
set "ABRI_LOG_DIR=%~dp0"
set "ABRI_LOG_URL=file:%ABRI_LOG_DIR:\=/%index.html?user=%USERNAME%"
start "" "%ABRI_LOG_URL%"
endlocal
