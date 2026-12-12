@echo off
setlocal
set "VERSION=8.9"
set "DIST=gradle-%VERSION%"
set "ROOT=%USERPROFILE%\.gradle\wrapper\dists\%DIST%-bin\local"
set "GRADLE_HOME=%ROOT%\%DIST%"
if not exist "%GRADLE_HOME%\bin\gradle.bat" (
  if not exist "%ROOT%" mkdir "%ROOT%"
  powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; Invoke-WebRequest 'https://services.gradle.org/distributions/%DIST%-bin.zip' -OutFile '%ROOT%\%DIST%-bin.zip'; Expand-Archive -LiteralPath '%ROOT%\%DIST%-bin.zip' -DestinationPath '%ROOT%' -Force; Remove-Item '%ROOT%\%DIST%-bin.zip'"
  if errorlevel 1 exit /b 1
)
call "%GRADLE_HOME%\bin\gradle.bat" %*
exit /b %ERRORLEVEL%
