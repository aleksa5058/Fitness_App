@echo off
setlocal
set "serial="
if not defined ANDROID_HOME set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
set "adb=%ANDROID_HOME%\platform-tools\adb.exe"
set "avd=Fitness_API_37"
if not exist "%adb%" goto fail
call :findDevice
if defined serial goto waitBoot
echo Starting %avd%...
start "" "%ANDROID_HOME%\emulator\emulator.exe" -avd %avd% -no-metrics -gpu swiftshader
:waitBoot
for /L %%i in (1,1,120) do (
  call :ready
  if not errorlevel 1 goto launch
  powershell.exe -NoProfile -Command "Start-Sleep -Seconds 2"
)
goto fail
:findDevice
for /f "tokens=1,2" %%d in ('"%adb%" devices') do if "%%e"=="device" call :match %%d
exit /b
:match
set "candidate=%~1"
if not "%candidate:~0,9%"=="emulator-" exit /b
"%adb%" -s "%candidate%" emu avd name 2>nul | findstr /b /c:"%avd%" >nul && set "serial=%candidate%"
exit /b
:ready
if not defined serial call :findDevice
if not defined serial exit /b 1
"%adb%" -s "%serial%" shell getprop sys.boot_completed 2>nul | findstr /b "1" >nul
exit /b %errorlevel%
:launch
"%adb%" -s "%serial%" shell am start -W -n com.aleksa5058.fitnesstracker/.MainActivity | findstr /c:"Status: ok" >nul
if errorlevel 1 goto fail
exit /b 0
:fail
echo Could not open Fitness Tracker. Check the SDK, virtual device and installed APK using app\README.md.
pause
exit /b 1
