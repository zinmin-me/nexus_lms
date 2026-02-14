# Nexus LMS - VPS Deployment Guide (IP-only, No Domain/SSL)

## Architecture

```
Browser  →  http://YOUR_SERVER_IP
                    │
                  Nginx (port 80)
                    ├── /api/*      → Backend  (NestJS, port 3001)
                    ├── /uploads/*  → Backend  (static files)
                    └── /*          → Frontend (Next.js, port 3000)
```

---

## Prerequisites

- Ubuntu 22.04 or 24.04 VPS (minimum **2GB RAM**, 1 vCPU)
- SSH access to the server as root

---

## Step 1: SSH into Your Server

```bash
ssh root@YOUR_SERVER_IP
```

---

## Step 2: Run Setup Script

```bash
# Clone the repository
git clone https://github.com/zinmin-me/nexus_lms.git /var/www/nexus-lms

# Run setup (optionally pass a custom DB password)
cd /var/www/nexus-lms
sudo bash deploy/setup-server-ip.sh YourSecureDBPassword123
```

This automatically installs and configures:
- Node.js 20 + npm
- PM2 (process manager)
- PostgreSQL (database)
- Nginx (reverse proxy)
- UFW firewall

Wait for it to finish. It will print your server IP and next steps.

---

## Step 3: Configure Environment Variables

Switch to the deploy user:

```bash
su - deploy
cd /var/www/nexus-lms
```

### 3a. Backend `.env`

```bash
cp backend/.env.example backend/.env
nano backend/.env
```

Update these values (replace `YOUR_SERVER_IP` with your actual IP):

```env
PORT=3001
FRONTEND_URL=http://YOUR_SERVER_IP

# Generate these with: openssl rand -base64 48
JWT_SECRET=paste-random-string-here
JWT_REFRESH_SECRET=paste-another-random-string-here
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Database (use the password from Step 2)
DB_HOST=localhost
DB_PORT=5432
DB_USER=nexus_user
DB_PASSWORD=YourSecureDBPassword123
DB_NAME=nexus_lms_db
DB_LOGGING=false
DB_SYNCHRONIZE=false

# Stripe (use your keys, or leave test keys)
STRIPE_SECRET_KEY=sk_test_your_key
STRIPE_WEBHOOK_SECRET=

PLATFORM_COMMISSION_PERCENT=30

# AI (use your API keys)
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
HUGGINGFACE_API_KEY=your-huggingface-key

# Google OAuth (update callback URL)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://YOUR_SERVER_IP/api/auth/google/callback

# SMTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM="Nexus LMS <no-reply@nexus-lms.com>"
```

Save and exit: `Ctrl+O`, `Enter`, `Ctrl+X`

### 3b. Frontend `.env.local`

```bash
nano frontend/.env.local
```

```env
NEXT_PUBLIC_API_URL=http://YOUR_SERVER_IP/api
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_key
```

Save and exit.

---

## Step 4: Deploy

```bash
cd /var/www/nexus-lms
bash deploy/first-deploy.sh
```

This will:
1. Install backend + frontend dependencies
2. Build both projects
3. Run database migrations (create all tables)
4. Start both services with PM2

Wait for it to complete (may take 3-5 minutes).

---

## Step 5: Verify

Check PM2 processes:

```bash
pm2 status
```

You should see:

```
┌─────────────────┬────┬───────┬────────┐
│ Name            │ id │ mode  │ status │
├─────────────────┼────┼───────┼────────┤
│ nexus-backend   │ 0  │ fork  │ online │
│ nexus-frontend  │ 1  │ fork  │ online │
└─────────────────┴────┴───────┴────────┘
```

Open your browser and go to:

```
http://YOUR_SERVER_IP
```

Your Nexus LMS should be live!

---

## Step 6: Setup CI/CD (Auto-Deploy)

### 6a. Generate SSH deploy key (on your local machine)

```bash
ssh-keygen -t ed25519 -C "github-deploy" -f ~/.ssh/nexus_deploy
```

### 6b. Add public key to server

```bash
ssh-copy-id -i ~/.ssh/nexus_deploy.pub deploy@YOUR_SERVER_IP
```

### 6c. Add secrets to GitHub

Go to: **GitHub repo → Settings → Secrets and variables → Actions**

Click **"New repository secret"** and add:

| Name           | Value                                    |
|----------------|------------------------------------------|
| `VPS_HOST`     | Your server IP (e.g. `203.0.113.50`)     |
| `VPS_USER`     | `deploy`                                 |
| `VPS_SSH_KEY`  | Paste output of `cat ~/.ssh/nexus_deploy` |
| `VPS_PORT`     | `22`                                     |

### 6d. Test it

Now every `git push` to `main` will automatically deploy to your server.

```bash
# On your local machine
git add . && git commit -m "test deploy" && git push
```

Check the Actions tab on GitHub to see the deployment running.

---

## Useful Commands

### Check Logs

```bash
pm2 logs                   # All logs (live)
pm2 logs nexus-backend     # Backend only
pm2 logs nexus-frontend    # Frontend only
pm2 logs --lines 100       # Last 100 lines
```

### Restart Services

```bash
pm2 restart all            # Restart everything
pm2 restart nexus-backend  # Backend only
pm2 restart nexus-frontend # Frontend only
```

### Check Status

```bash
pm2 status                 # Process status
pm2 monit                  # Real-time monitoring
```

### Nginx

```bash
sudo nginx -t                          # Test config
sudo systemctl restart nginx           # Restart
sudo tail -f /var/log/nginx/error.log  # Error logs
```

### Database

```bash
# Connect to database
sudo -u postgres psql -d nexus_lms_db

# Check migration status
cd /var/www/nexus-lms/backend && npm run migration:show

# Run new migrations
cd /var/www/nexus-lms/backend && npm run migration:run

# Backup database
pg_dump -U nexus_user nexus_lms_db > ~/backup_$(date +%Y%m%d).sql
```

### Manual Deploy (without CI/CD)

```bash
su - deploy
cd /var/www/nexus-lms
git pull origin main
cd backend && npm ci --production=false && npm run build && npm run migration:run
cd ../frontend && npm ci && npm run build
cd .. && pm2 restart ecosystem.config.js --env production
```

---

## Troubleshooting

### "Bad Gateway" or blank page

```bash
# Check if both apps are running
pm2 status

# If status is "errored", check logs
pm2 logs nexus-backend --lines 50
pm2 logs nexus-frontend --lines 50

# Restart
pm2 restart all
```

### Backend won't start (DB connection error)

```bash
# Check PostgreSQL is running
sudo systemctl status postgresql

# Test DB connection
sudo -u postgres psql -d nexus_lms_db -c "SELECT 1;"

# Verify .env credentials
cat /var/www/nexus-lms/backend/.env | grep DB_
```

### Frontend shows API errors

```bash
# Check frontend .env
cat /var/www/nexus-lms/frontend/.env.local

# Should show:
# NEXT_PUBLIC_API_URL=http://YOUR_SERVER_IP/api

# Test backend API directly
curl http://localhost:3001/auth/health 2>/dev/null || echo "Backend not responding"
```

### Out of memory (build fails)

```bash
# Check memory
free -h

# Add 2GB swap
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile swap swap defaults 0 0' | sudo tee -a /etc/fstab

# Verify
free -h
```

### Port already in use

```bash
sudo lsof -i :3000   # Check what's using port 3000
sudo lsof -i :3001   # Check what's using port 3001
pm2 kill              # Kill all PM2 processes
pm2 start ecosystem.config.js --env production
```

---

## Add Domain Later (Optional)

If you get a domain later:

1. Point your domain's A record to your server IP
2. Install Certbot: `sudo apt install certbot python3-certbot-nginx`
3. Get SSL: `sudo certbot --nginx -d your-domain.com`
4. Update `backend/.env`: set `FRONTEND_URL=https://your-domain.com`
5. Update `frontend/.env.local`: set `NEXT_PUBLIC_API_URL=https://your-domain.com/api`
6. Rebuild frontend: `cd frontend && npm run build`
7. Restart: `pm2 restart all`
