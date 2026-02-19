# Ulearn Academy - Windows Server 2022 Deployment Guide (IP-only, No Domain/SSL)

## Architecture

```
Browser  →  http://YOUR_SERVER_IP
                    │
               IIS (port 80, reverse proxy)
                    ├── /api/*      → Backend  (NestJS, port 3001)
                    ├── /uploads/*  → Backend  (static files)
                    └── /*          → Frontend (Next.js, port 3000)
```

---

## Prerequisites

- Windows Server 2022 (minimum **2GB RAM**, 1 vCPU)
- Remote Desktop (RDP) access to the server
- Administrator account

---

## Step 1: Connect to Your Server

Connect via Remote Desktop:

```
mstsc /v:YOUR_SERVER_IP
```

Or use your RDP client to connect with your Administrator credentials.

---

## Step 2: Open PowerShell as Administrator

1. Click **Start** menu
2. Search for **PowerShell**
3. Right-click → **Run as Administrator**

---

## Step 3: Allow Script Execution

```powershell
Set-ExecutionPolicy RemoteSigned -Force
```

---

## Step 4: Clone Repository

```powershell
cd C:\
n
```

> If `git` is not installed, download from https://git-scm.com/download/win and install first.

---

## Step 5: Run Setup Script

```powershell
cd C:\ulearn-academy
.\deploy\setup-server.ps1 -DBPassword "YourSecurePassword123"
```

This automatically installs:

- **Chocolatey** (Windows package manager)
- **Node.js 20** + npm
- **PM2** (process manager)
- **PostgreSQL 16** (database)
- **IIS** with URL Rewrite + ARR (reverse proxy)

Wait for it to finish (5-10 minutes). It will print your server IP and next steps.

---

## Step 6: Configure Environment Variables

### 6a. Backend `.env`

```powershell
cd C:\ulearn-academy
Copy-Item backend\.env.example backend\.env
notepad backend\.env
```

Update these values (replace `YOUR_SERVER_IP` with your actual IP):

```env
PORT=3001
FRONTEND_URL=http://YOUR_SERVER_IP

# Generate random secrets (run in PowerShell):
# [Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }) -as [byte[]])
JWT_SECRET=paste-random-string-here
JWT_REFRESH_SECRET=paste-another-random-string-here
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Database (use the password from Step 5)
DB_HOST=localhost
DB_PORT=5432
DB_USER=nexus_user
DB_PASSWORD=ZinMinServerDB
DB_NAME=nexus_lms_db
DB_LOGGING=false
DB_SYNCHRONIZE=false

# Stripe
STRIPE_SECRET_KEY=sk_test_your_key
STRIPE_WEBHOOK_SECRET=

PLATFORM_COMMISSION_PERCENT=30

# AI
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
HUGGINGFACE_API_KEY=your-huggingface-key

# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://YOUR_SERVER_IP/api/auth/google/callback

# SMTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM="Ulearn Academy <no-reply@ulearn-academy.com>"
```

Save and close Notepad.

### 6b. Frontend `.env.local`

```powershell
notepad frontend\.env.local
```

Type this (replace IP):

```env
NEXT_PUBLIC_API_URL=http://YOUR_SERVER_IP/api
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_key
```

Save and close.

---

## Step 7: First Deployment

```powershell
cd C:\ulearn-academy
.\deploy\first-deploy.ps1
```

This will:

1. Install backend + frontend dependencies
2. Build both projects
3. Run database migrations (create all tables)
4. Start both services with PM2

Wait for it to complete (3-5 minutes).

---

## Step 8: Verify

Check PM2 processes:

```powershell
pm2 status
```

You should see:

```
┌─────────────────┬────┬───────┬────────┐
│ Name            │ id │ mode  │ status │
├─────────────────┼────┼───────┼────────┤
│ ulearn-backend   │ 0  │ fork  │ online │
│ ulearn-frontend  │ 1  │ fork  │ online │
└─────────────────┴────┴───────┴────────┘
```

Open your browser and go to:

```
http://YOUR_SERVER_IP
```

Your Ulearn Academy should be live!

---

## Step 9: Enable PM2 Auto-Start on Boot

```powershell
pm2 save
pm2-startup install
```

This ensures PM2 restarts your apps when the server reboots.

---

## Step 10: Setup CI/CD (Optional - Auto-Deploy)

### 10a. Install OpenSSH Server on Windows

```powershell
# Install OpenSSH Server
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0

# Start and enable
Start-Service sshd
Set-Service -Name sshd -StartupType Automatic

# Allow through firewall
New-NetFirewallRule -DisplayName "OpenSSH Server" -Direction Inbound -Protocol TCP -LocalPort 22 -Action Allow

# Set default shell to CMD for SSH
New-ItemProperty -Path "HKLM:\SOFTWARE\OpenSSH" -Name DefaultShell -Value "C:\Windows\System32\cmd.exe" -PropertyType String -Force
```

### 10b. Generate SSH Key (on your local machine)

```bash
ssh-keygen -t ed25519 -C "github-deploy" -f ~/.ssh/ulearn_deploy
```

### 10c. Add Public Key to Server

Copy the content of `~/.ssh/ulearn_deploy.pub` and add it to the server:

```powershell
# On the Windows Server (as Administrator)
notepad C:\ProgramData\ssh\administrators_authorized_keys
# Paste the public key, save and close

# Fix permissions
icacls C:\ProgramData\ssh\administrators_authorized_keys /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
```

### 10d. Add Secrets to GitHub

Go to: **GitHub repo → Settings → Secrets and variables → Actions**

| Name          | Value                                      |
| ------------- | ------------------------------------------ |
| `VPS_HOST`    | Your server IP (e.g. `203.0.113.50`)       |
| `VPS_USER`    | `Administrator`                            |
| `VPS_SSH_KEY` | Paste output of `cat ~/.ssh/ulearn_deploy` |
| `VPS_PORT`    | `22`                                       |

Now every `git push` to `main` will automatically deploy to your server.

---

## Useful Commands

### PM2 (Process Manager)

```powershell
pm2 status                 # Check all processes
pm2 logs                   # View all logs (live)
pm2 logs ulearn-backend     # Backend logs only
pm2 logs ulearn-frontend    # Frontend logs only
pm2 restart all            # Restart everything
pm2 restart ulearn-backend  # Backend only
pm2 monit                  # Real-time monitoring
```

### IIS

```powershell
iisreset /restart          # Restart IIS
iisreset /status           # Check IIS status
```

### PostgreSQL

```powershell
# Connect to database
$env:PGPASSWORD = "YourPassword"; psql -U nexus_user -d nexus_lms_db

# Check PostgreSQL service
Get-Service -Name postgresql*
```

### Database Migrations

```powershell
cd C:\ulearn-academy\backend
npm run migration:show    # See migration status
npm run migration:run     # Run pending migrations
npm run migration:revert  # Rollback last migration
```

### Manual Deploy (without CI/CD)

```powershell
cd C:\ulearn-academy
git pull origin main
cd backend; npm install; npx nest build; npx ts-node -r tsconfig-paths/register node_modules/typeorm/cli.js -d src/data-source.ts migration:run
cd ..\frontend; npm install; npx next build
cd ..; pm2 restart ecosystem.config.js --env production
```

---

## Troubleshooting

### "Bad Gateway" or blank page

```powershell
# Check if processes are running
pm2 status

# Check logs
pm2 logs ulearn-backend --lines 50
pm2 logs ulearn-frontend --lines 50

# Restart
pm2 restart all
```

### IIS 502 / proxy not working

```powershell
# Verify ARR is enabled
C:\Windows\System32\inetsrv\appcmd.exe list config -section:system.webServer/proxy

# Re-enable ARR proxy
C:\Windows\System32\inetsrv\appcmd.exe set config -section:system.webServer/proxy -enabled:true /commit:apphost

# Check web.config exists
Test-Path C:\inetpub\wwwroot\web.config

# Restart IIS
iisreset /restart
```

### Backend won't start (DB connection error)

```powershell
# Check PostgreSQL is running
Get-Service -Name postgresql*

# Start it if stopped
Start-Service -Name postgresql-x64-16

# Test connection
$env:PGPASSWORD = "YourPassword"; psql -U nexus_user -d nexus_lms_db -c "SELECT 1;"

# Check .env
Get-Content C:\nexus-lms\backend\.env | Select-String "DB_"
```

### Port already in use

```powershell
# Check what's using ports
netstat -ano | findstr :3000
netstat -ano | findstr :3001

# Kill process by PID
taskkill /PID <PID> /F

# Restart PM2
pm2 kill
pm2 start ecosystem.config.js --env production
```

### Out of memory (build fails)

```powershell
# Check memory
Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 10 Name, @{N='Memory(MB)';E={[math]::Round($_.WorkingSet64/1MB,2)}}

# Increase Node.js memory for build
$env:NODE_OPTIONS = "--max-old-space-size=4096"
npm run build
```

### Firewall blocking access

```powershell
# Check if port 80 is open
Get-NetFirewallRule -DisplayName "*Ulearn*"

# Open port 80
New-NetFirewallRule -DisplayName "Ulearn Academy HTTP" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow
```

---

## Backup

### Database Backup

```powershell
# Create backup
$date = Get-Date -Format "yyyyMMdd"
$env:PGPASSWORD = "YourPassword"
pg_dump -U nexus_user nexus_lms_db > "C:\ulearn-academy-backups\db_$date.sql"

# Restore
psql -U nexus_user nexus_lms_db < "C:\ulearn-academy-backups\db_20260214.sql"
```

### Scheduled Daily Backup (Task Scheduler)

```powershell
# Create backup directory
New-Item -ItemType Directory -Path "C:\ulearn-academy-backups" -Force

# Create backup script
@"
`$date = Get-Date -Format 'yyyyMMdd_HHmmss'
`$env:PGPASSWORD = 'YourPassword'
pg_dump -U nexus_user nexus_lms_db | Out-File "C:\ulearn-academy-backups\db_`$date.sql" -Encoding UTF8
# Keep only last 7 days
Get-ChildItem "C:\ulearn-academy-backups\*.sql" | Where-Object { `$_.LastWriteTime -lt (Get-Date).AddDays(-7) } | Remove-Item
"@ | Out-File "C:\ulearn-academy\deploy\backup.ps1" -Encoding UTF8

# Register scheduled task (daily at 2 AM)
$action = New-ScheduledTaskAction -Execute "PowerShell.exe" -Argument "-File C:\ulearn-academy\deploy\backup.ps1"
$trigger = New-ScheduledTaskTrigger -Daily -At 2am
Register-ScheduledTask -TaskName "Ulearn Academy DB Backup" -Action $action -Trigger $trigger -RunLevel Highest -User "SYSTEM"
```

---

## Add Domain Later (Optional)

If you get a domain later:

1. Point your domain's A record to your server IP
2. Update IIS site bindings to include the domain name
3. Install **Win-ACME** for free SSL: https://www.win-acme.com/
4. Update `backend\.env`: set `FRONTEND_URL=https://your-domain.com`
5. Update `frontend\.env.local`: set `NEXT_PUBLIC_API_URL=https://your-domain.com/api`
6. Rebuild frontend: `cd C:\ulearn-academy\frontend; npm run build`
7. Restart: `pm2 restart all`
