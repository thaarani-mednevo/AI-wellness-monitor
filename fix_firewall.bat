@echo off
echo ========================================
echo  VitalAI - Opening Firewall Port 8000
echo ========================================
echo.

REM Remove old rule if it exists
netsh advfirewall firewall delete rule name="VitalAI Backend Port 8000" >nul 2>&1

REM Add new inbound rule for port 8000 TCP
netsh advfirewall firewall add rule name="VitalAI Backend Port 8000" dir=in action=allow protocol=TCP localport=8000

if %ERRORLEVEL% EQU 0 (
    echo [SUCCESS] Firewall rule added. Your phone can now reach port 8000.
) else (
    echo [ERROR] Failed to add firewall rule. Please run this file as Administrator.
    echo Right-click this .bat file and select "Run as administrator".
)

echo.
echo Your PC IP for the mobile app:
ipconfig | findstr "IPv4"
echo.
pause
