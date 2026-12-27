@echo off
echo Building...
call npm run build
if %errorlevel% neq 0 (
  echo BUILD FAILED - server not restarted
  exit /b 1
)
echo Reloading PM2...
call pm2 stop lms
call pm2 start ecosystem.config.cjs
echo Done.
