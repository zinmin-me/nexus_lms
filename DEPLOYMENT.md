# Nexus LMS - Windows Server 2022 Deployment Guide (With Domain + SSL)

## Architecture

```
Internet → IIS (port 80/443, reverse proxy)
              ├─ /api/*      → Backend  (NestJS, port 3001)
              ├─ /uploads/*  → Backend  (static files)
              └─ /*          → Frontend (Next.js, port 3000)
```

**Stack:** Node.js 20 + PM2 + IIS + PostgreSQL + Win-ACME (SSL)

---

## Prerequisites

- Windows Server 2022 (minimum **2GB RAM**, 1 vCPU)
- A domain name pointed to your server IP (A record)
- Remote Desktop (RDP) access as Administrator
- GitHub repository: https://github.com/zinmin-me/nexus_lms.git

---

## Step 1: Connect to Server

```
mstsc /v:YOUR_SERVER_IP
```

Open **PowerShell as Administrator**.

---

## Step 2: Allow Script Execution

```powershell
Set-ExecutionPolicy RemoteSigned -Force
```

---

## Step 3: Clone and Run Setup

```powershell
cd C:\
git clone https://github.com/zinmin-me/nexus_lms.git C:\nexus-lms
cd C:\nexus-lms
.\deploy\setup-server.ps1 -DBPassword "YourSecureDBPassword"
```

This installs Node.js 20, PM2, PostgreSQL, IIS with reverse proxy.

---

## Step 4: Configure Environment Variables

### Backend `.env`

```powershell
Copy-Item backend\.env.example backend\.env
notepad backend\.env
```

Key values to set:

```env
PORT=3001
FRONTEND_URL=https://your-domain.com

JWT_SECRET=random-64-char-string
JWT_REFRESH_SECRET=another-random-64-char-string

DB_HOST=localhost
DB_PORT=5432
DB_USER=nexus_user
DB_PASSWORD=YourSecureDBPassword
DB_NAME=nexus_lms_db
DB_LOGGING=false
DB_SYNCHRONIZE=false

GOOGLE_CALLBACK_URL=https://your-domain.com/api/auth/google/callback
```

> Generate secrets: `[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }) -as [byte[]])`

### Frontend `.env.local`

```powershell
notepad frontend\.env.local
```

```env
NEXT_PUBLIC_API_URL=https://your-domain.com/api
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_your_key
```

---

## Step 5: First Deployment

```powershell
cd C:\nexus-lms
.\deploy\first-deploy.ps1
```

---

## Step 6: Update IIS Bindings for Domain

1. Open **IIS Manager** (search "IIS" in Start menu)
2. Expand your server → **Sites** → **Default Web Site**
3. Click **Bindings** in the right panel
4. Edit the HTTP binding → set **Host name** to `your-domain.com`
5. Add another binding for `www.your-domain.com`

---

## Step 7: Install SSL with Win-ACME

Download and install Win-ACME (free Let's Encrypt client for Windows):

```powershell
# Download Win-ACME
$wacsUrl = "https://github.com/win-acme/win-acme/releases/download/v2.2.9.1/win-acme.v2.2.9.1.x64.pluggable.zip"
Invoke-WebRequest -Uri $wacsUrl -OutFile "C:\win-acme.zip"
Expand-Archive "C:\win-acme.zip" -DestinationPath "C:\win-acme" -Force
```

Run Win-ACME:

```powershell
cd C:\win-acme
.\wacs.exe
```

Follow the prompts:
1. Choose **N** (Create certificate with default settings)
2. Choose **1** (Single binding of an IIS site)
3. Select your site
4. Enter your email for renewal notifications
5. It will automatically configure HTTPS in IIS

Win-ACME also creates a scheduled task for auto-renewal.

---

## Step 8: Setup CI/CD

### Install OpenSSH on Server

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
Start-Service sshd
Set-Service -Name sshd -StartupType Automatic
New-NetFirewallRule -DisplayName "OpenSSH" -Direction Inbound -Protocol TCP -LocalPort 22 -Action Allow
New-ItemProperty -Path "HKLM:\SOFTWARE\OpenSSH" -Name DefaultShell -Value "C:\Windows\System32\cmd.exe" -PropertyType String -Force
```

### Add GitHub Secrets

Go to **GitHub repo → Settings → Secrets → Actions**:

| Secret         | Value                                      |
|----------------|--------------------------------------------|
| `VPS_HOST`     | Your server IP                             |
| `VPS_USER`     | `Administrator`                            |
| `VPS_SSH_KEY`  | Your SSH private key                       |
| `VPS_PORT`     | `22`                                       |

### Generate and Add SSH Key

On your local machine:

```bash
ssh-keygen -t ed25519 -C "github-deploy" -f ~/.ssh/nexus_deploy
cat ~/.ssh/nexus_deploy.pub
```

On the server, add the public key:

```powershell
notepad C:\ProgramData\ssh\administrators_authorized_keys
# Paste public key, save
icacls C:\ProgramData\ssh\administrators_authorized_keys /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
```

Every push to `main` will now auto-deploy.

---

## Useful Commands

### PM2

```powershell
pm2 status                 # Process status
pm2 logs                   # All logs
pm2 restart all            # Restart
pm2 monit                  # Monitoring dashboard
```

### IIS

```powershell
iisreset /restart          # Restart IIS
iisreset /status           # Check status
```

### Database

```powershell
cd C:\nexus-lms\backend
npm run migration:show     # Migration status
npm run migration:run      # Run migrations
npm run migration:revert   # Rollback
```

### Manual Deploy

```powershell
cd C:\nexus-lms
git pull origin main
cd backend; npm install; npx nest build; npx ts-node -r tsconfig-paths/register node_modules/typeorm/cli.js -d src/data-source.ts migration:run
cd ..\frontend; npm install; npx next build
cd ..; pm2 restart ecosystem.config.js --env production
```

---

## Troubleshooting

### Bad Gateway / 502

```powershell
pm2 status                 # Are processes online?
pm2 logs --lines 50        # Check error logs
iisreset /restart          # Restart IIS
```

### DB connection error

```powershell
Get-Service -Name postgresql*             # Is PostgreSQL running?
Start-Service -Name postgresql-x64-16     # Start if stopped
```

### Out of memory

```powershell
$env:NODE_OPTIONS = "--max-old-space-size=4096"
npm run build
```

### Port in use

```powershell
netstat -ano | findstr :3001
taskkill /PID <PID> /F
pm2 restart all
```

---

## Backup

```powershell
# Manual backup
$env:PGPASSWORD = "YourPassword"
pg_dump -U nexus_user nexus_lms_db > "C:\nexus-lms-backups\db_$(Get-Date -Format 'yyyyMMdd').sql"

# Setup daily scheduled backup (see DEPLOYMENT-IP.md for full script)
```
