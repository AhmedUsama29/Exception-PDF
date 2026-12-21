@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Register-Default-PDF.ps1"
echo.
echo Done! Now open Windows Settings -> Apps -> Default apps -> .pdf -> choose "Exception PDF".
pause
