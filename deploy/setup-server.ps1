# ──────────────────────────────────────────────────────────────
# Ulearn Academy - Windows Server 2022 Setup Script
# Run as Administrator in PowerShell
# Usage: .\deploy\setup-server.ps1 -DBPassword "YourSecurePassword"
# ──────────────────────────────────────────────────────────────

param(
    [string]$DBPassword = "NexusLMS2026!",
    [string]$AppDir = "C:\ulearn-academy"
)

$ErrorActionPreference = "Stop"

Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  Ulearn Academy - Windows Server 2022 Setup"
Write-Host "============================================" -ForegroundColor Cyan

# ── 1. Install Chocolatey (package manager) ──────────────────
Write-Host "`n>>> [1/7] Installing Chocolatey..." -ForegroundColor Yellow
if (!(Get-Command choco -ErrorAction SilentlyContinue)) {
    Set-ExecutionPolicy Bypass -Scope Process -Force
    [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
    Invoke-Expression ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
}
Write-Host "Chocolatey installed." -ForegroundColor Green

# ── 2. Install Node.js 20 ───────────────────────────────────
Write-Host "`n>>> [2/7] Installing Node.js..." -ForegroundColor Yellow
if (!(Get-Command node -ErrorAction SilentlyContinue)) {
    choco install nodejs-lts -y --version=20.18.0
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
}
Write-Host "Node: $(node -v) | npm: $(npm -v)" -ForegroundColor Green

# ── 3. Install Git ──────────────────────────────────────────
Write-Host "`n>>> [3/7] Installing Git..." -ForegroundColor Yellow
if (!(Get-Command git -ErrorAction SilentlyContinue)) {
    choco install git -y
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
}
Write-Host "Git: $(git --version)" -ForegroundColor Green

# ── 4. Install PM2 ──────────────────────────────────────────
Write-Host "`n>>> [4/7] Installing PM2..." -ForegroundColor Yellow
npm install -g pm2
# Install pm2-windows-startup for auto-start on boot
npm install -g pm2-windows-startup
pm2-startup install
Write-Host "PM2 installed." -ForegroundColor Green

# ── 5. Install PostgreSQL ───────────────────────────────────
Write-Host "`n>>> [5/7] Installing PostgreSQL..." -ForegroundColor Yellow
if (!(Get-Command psql -ErrorAction SilentlyContinue)) {
    choco install postgresql16 --params "/Password:$DBPassword" -y
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
    # Add PostgreSQL bin to path
    $pgBin = "C:\Program Files\PostgreSQL\16\bin"
    if (Test-Path $pgBin) {
        $env:Path += ";$pgBin"
        [Environment]::SetEnvironmentVariable("Path", $env:Path, "Machine")
    }
}

Write-Host "Creating database..." -ForegroundColor Yellow
$env:PGPASSWORD = $DBPassword
psql -U postgres -c "DO `$`$ BEGIN IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'nexus_user') THEN CREATE USER nexus_user WITH PASSWORD '$DBPassword'; END IF; END `$`$;"
psql -U postgres -c "SELECT 'CREATE DATABASE nexus_lms_db OWNER nexus_user' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'nexus_lms_db')" | psql -U postgres
psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE nexus_lms_db TO nexus_user;"
psql -U postgres -d nexus_lms_db -c "CREATE EXTENSION IF NOT EXISTS `"uuid-ossp`";"
psql -U postgres -d nexus_lms_db -c "GRANT ALL ON SCHEMA public TO nexus_user;"
Write-Host "PostgreSQL configured." -ForegroundColor Green

# ── 6. Clone repository ─────────────────────────────────────
Write-Host "`n>>> [6/7] Cloning repository..." -ForegroundColor Yellow
if (!(Test-Path "$AppDir\.git")) {
    git clone https://github.com/zinmin-me/ulearn-academy.git $AppDir
}
Write-Host "Repository cloned to $AppDir" -ForegroundColor Green

# ── 7. Install & Configure IIS as Reverse Proxy ─────────────
Write-Host "`n>>> [7/7] Installing IIS with reverse proxy..." -ForegroundColor Yellow

# Install IIS
Install-WindowsFeature -Name Web-Server, Web-WebSockets -IncludeManagementTools

# Download and install URL Rewrite module
$urlRewriteUrl = "https://download.microsoft.com/download/1/2/8/128E2E22-C1B9-44A4-BE2A-5859ED1D4592/rewrite_amd64_en-US.msi"
$urlRewritePath = "$env:TEMP\urlrewrite.msi"
if (!(Test-Path "C:\Program Files\IIS\URL Rewrite Module 2")) {
    Write-Host "Downloading URL Rewrite Module..."
    Invoke-WebRequest -Uri $urlRewriteUrl -OutFile $urlRewritePath
    Start-Process msiexec.exe -ArgumentList "/i `"$urlRewritePath`" /quiet /norestart" -Wait
}

# Download and install ARR (Application Request Routing)
$arrUrl = "https://download.microsoft.com/download/E/9/8/E9849D6A-020E-47E4-9FD0-A023E99B54EB/requestRouter_amd64.msi"
$arrPath = "$env:TEMP\arr.msi"
if (!(Test-Path "C:\Program Files\IIS\Application Request Routing")) {
    Write-Host "Downloading ARR Module..."
    Invoke-WebRequest -Uri $arrUrl -OutFile $arrPath
    Start-Process msiexec.exe -ArgumentList "/i `"$arrPath`" /quiet /norestart" -Wait
}

# Enable ARR proxy
$arrConfig = "C:\Windows\System32\inetsrv\config\applicationHost.config"
if (Test-Path $arrConfig) {
    & "C:\Windows\System32\inetsrv\appcmd.exe" set config -section:system.webServer/proxy -enabled:true /commit:apphost 2>$null
}

# Create IIS web.config for reverse proxy
$webConfig = @"
<?xml version="1.0" encoding="UTF-8"?>
<configuration>
    <system.webServer>
        <rewrite>
            <rules>
                <!-- Backend API -->
                <rule name="API" stopProcessing="true">
                    <match url="^api/(.*)" />
                    <action type="Rewrite" url="http://127.0.0.1:3001/{R:1}" />
                </rule>
                <!-- Backend uploads -->
                <rule name="Uploads" stopProcessing="true">
                    <match url="^uploads/(.*)" />
                    <action type="Rewrite" url="http://127.0.0.1:3001/uploads/{R:1}" />
                </rule>
                <!-- Frontend -->
                <rule name="Frontend" stopProcessing="true">
                    <match url="(.*)" />
                    <action type="Rewrite" url="http://127.0.0.1:3000/{R:0}" />
                </rule>
            </rules>
        </rewrite>
        <security>
            <requestFiltering>
                <requestLimits maxAllowedContentLength="104857600" />
            </requestFiltering>
        </security>
    </system.webServer>
</configuration>
"@

# Write web.config to IIS default site
$iisRoot = "C:\inetpub\wwwroot"
$webConfig | Out-File -FilePath "$iisRoot\web.config" -Encoding UTF8 -Force

# Restart IIS
iisreset /restart

Write-Host "IIS configured as reverse proxy." -ForegroundColor Green

# ── Create log directory ─────────────────────────────────────
New-Item -ItemType Directory -Path "C:\ulearn-academy-logs" -Force | Out-Null

# ── Open firewall port 80 ───────────────────────────────────
New-NetFirewallRule -DisplayName "Ulearn Academy HTTP" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow -ErrorAction SilentlyContinue

# ── Done ─────────────────────────────────────────────────────
$ServerIP = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notmatch "Loopback" } | Select-Object -First 1).IPAddress

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  Server setup complete!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Server IP:  $ServerIP"
Write-Host "  DB User:    nexus_user"
Write-Host "  DB Password: $DBPassword"
Write-Host "  App Dir:    $AppDir"
Write-Host ""
Write-Host "  Next steps:" -ForegroundColor Yellow
Write-Host "  1. cd $AppDir"
Write-Host "  2. Copy-Item backend\.env.example backend\.env"
Write-Host "  3. notepad backend\.env  (edit with your values)"
Write-Host "  4. Set-Content frontend\.env.local 'NEXT_PUBLIC_API_URL=http://${ServerIP}/api'"
Write-Host "  5. .\deploy\first-deploy.ps1"
Write-Host ""
Write-Host "  After deploy, open: http://$ServerIP" -ForegroundColor Green
Write-Host ""
