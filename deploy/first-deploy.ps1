# ──────────────────────────────────────────────────────────────
# Ulearn Academy - First Deployment (Windows Server)
# Run as Administrator in PowerShell
# Usage: .\deploy\first-deploy.ps1
# ──────────────────────────────────────────────────────────────

param(
    [string]$AppDir = "C:\nexus-lms"
)

$ErrorActionPreference = "Stop"

Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  Ulearn Academy - First Deployment"
Write-Host "============================================" -ForegroundColor Cyan

# ── Check .env files ─────────────────────────────────────────
if (!(Test-Path "$AppDir\backend\.env")) {
    Write-Host "ERROR: backend\.env not found!" -ForegroundColor Red
    Write-Host "Run: Copy-Item backend\.env.example backend\.env"
    Write-Host "Then: notepad backend\.env"
    exit 1
}

if (!(Test-Path "$AppDir\frontend\.env.local")) {
    Write-Host "ERROR: frontend\.env.local not found!" -ForegroundColor Red
    Write-Host "Create with: Set-Content frontend\.env.local 'NEXT_PUBLIC_API_URL=http://YOUR_IP/api'"
    exit 1
}

# ── Backend ──────────────────────────────────────────────────
Write-Host "`n>>> Installing backend dependencies..." -ForegroundColor Yellow
Set-Location "$AppDir\backend"
npm install

Write-Host "`n>>> Building backend..." -ForegroundColor Yellow
npx nest build

Write-Host "`n>>> Running database migrations..." -ForegroundColor Yellow
npx ts-node -r tsconfig-paths/register node_modules/typeorm/cli.js -d src/data-source.ts migration:run

Write-Host "`n>>> Creating upload directories..." -ForegroundColor Yellow
$dirs = @("uploads\bank-logos", "uploads\images", "uploads\payment-screenshots", "uploads\profile-images", "uploads\videos")
foreach ($dir in $dirs) {
    New-Item -ItemType Directory -Path "$AppDir\backend\$dir" -Force | Out-Null
}

# ── Frontend ─────────────────────────────────────────────────
Write-Host "`n>>> Installing frontend dependencies..." -ForegroundColor Yellow
Set-Location "$AppDir\frontend"
npm install

Write-Host "`n>>> Building frontend..." -ForegroundColor Yellow
npx next build

# ── Start with PM2 ──────────────────────────────────────────
Write-Host "`n>>> Starting services with PM2..." -ForegroundColor Yellow
Set-Location $AppDir
pm2 start ecosystem.config.js --env production
pm2 save

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  Deployment complete!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  pm2 status              - Check processes"
Write-Host "  pm2 logs                - View logs"
Write-Host "  pm2 logs nexus-backend  - Backend logs"
Write-Host "  pm2 logs nexus-frontend - Frontend logs"
Write-Host ""
