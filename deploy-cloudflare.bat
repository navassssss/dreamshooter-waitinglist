@echo off
title Deploy Dreamshooter Waitlist to Cloudflare Pages
echo =====================================================================
echo           Dreamshooter Waitlist - CLOUDFLARE PAGES DEPLOYER
echo =====================================================================
echo.
echo This script deploys your landing page, hidden admin panel,
echo and waitlist API (/api/waitlist) to Cloudflare Pages.
echo.

cd /d "%~dp0"

echo [1/3] Checking Node.js and npx...
where npx >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js and npx are required to deploy with Wrangler.
    echo Please install Node.js from https://nodejs.org/
    echo Or deploy by dragging this folder into Cloudflare Pages Dashboard:
    echo https://dash.cloudflare.com/
    pause
    exit /b 1
)

echo [2/3] Preparing deployment files...
if not exist index.html (
    echo [ERROR] index.html not found in current folder!
    pause
    exit /b 1
)

echo.
echo [3/3] Deploying to Cloudflare Pages via Wrangler...
echo (If prompted to log in, Cloudflare will open your browser to authorize)
echo.
call npx wrangler pages deploy . --project-name=dreamshooter-waitlist --commit-dirty=true

if %errorlevel% equ 0 (
    echo.
    echo =====================================================================
    echo [SUCCESS] Your Dreamshooter site is deployed to Cloudflare!
    echo.
    echo  - Public Waitlist:  https://dreamshooter-waitlist.pages.dev/
    echo  - Hidden Admin:     https://dreamshooter-waitlist.pages.dev/admin.html
    echo                      (or press Ctrl+Shift+A on the public page)
    echo  - Default Passcode: admin
    echo =====================================================================
) else (
    echo.
    echo [NOTICE] If wrangler failed or requires login, you can also deploy
    echo directly from the Cloudflare Dashboard:
    echo 1. Open https://dash.cloudflare.com/
    echo 2. Click "Workers & Pages" -> "Create" -> "Pages" -> "Upload assets"
    echo 3. Drag and drop this folder!
)

echo.
pause
