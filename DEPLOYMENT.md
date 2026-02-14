# Nexus LMS - Ubuntu VPS Deployment Guide

## Architecture

```
Internet → Nginx (port 80/443)
              ├─ /api/*      → Backend  (NestJS, port 3001)
              ├─ /uploads/*  → Backend  (static files)
              └─ /*          → Frontend (Next.js, port 3000)
```

**Stack:** Node.js 20 + PM2 + Nginx + PostgreSQL + Let's Encrypt SSL

---

## Prerequisites

- Ubuntu 22.04 or 24.04 VPS (minimum 2GB RAM, 1 vCPU)
- A domain name pointed to your VPS IP (A record)
- SSH access to the server (root or sudo user)
- GitHub repository: https://github.com/zinmin-me/nexus_lms.git

---

## Step 1: Initial Server Access

SSH into your server:

```bash
ssh root@YOUR_SERVER_IP
```

---

## Step 2: Run the Setup Script

Upload or clone the repo and run the automated setup:

```bash
# Clone the repo first
git clone https://github.com/zinmin-me/nexus_lms.git /var/www/nexus-lms

# Run the setup script (replace with your domain)
cd /var/www/nexus-lms
sudo bash deploy/setup-server.sh your-domain.com
```

This script automatically installs:
- Node.js 20, npm, PM2
- PostgreSQL (creates database + user)
- Nginx (configured as reverse proxy)
- UFW firewall (SSH + HTTP/HTTPS)
- Certbot (for SSL)

---

## Step 3: Configure Environment Variables

Switch to the deploy user:

```bash
su - deploy
cd /var/www/nexus-lms
```

### Backend `.env`

```bash
cp backend/.env.example backend/.env
nano backend/.env
```

Update these values in `backend/.env`:

```env
PORT=3001
FRONTEND_URL=https://your-domain.com

# IMPORTANT: Use strong, unique secrets in production
JWT_SECRET=generate-a-random-64-char-string
JWT_REFRESH_SECRET=generate-another-random-64-char-string

# Database (use the password you set in setup script)
DB_HOST=localhost
DB_PORT=5432
DB_USER=nexus_user
DB_PASSWORD=YOUR_DB_PASSWORD_FROM_SETUP
DB_NAME=nexus_lms_db
DB_LOGGING=false
DB_SYNCHRONIZE=false

# Stripe (use your production keys)
STRIPE_SECRET_KEY=sk_live_your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret

# Google OAuth (update callback URL to your domain)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=https://your-domain.com/api/auth/google/callback

# AI Keys
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash

# SMTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM="Nexus LMS <no-reply@your-domain.com>"
```

> **Tip:** Generate random secrets with: `openssl rand -base64 48`

### Frontend `.env.local`

```bash
nano frontend/.env.local
```

```env
NEXT_PUBLIC_API_URL=https://your-domain.com/api
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_your_stripe_publishable_key
```

---

## Step 4: First Deployment

```bash
cd /var/www/nexus-lms
bash deploy/first-deploy.sh
```

This will:
1. Install dependencies for both backend and frontend
2. Build both projects
3. Run database migrations
4. Start both services with PM2

Verify everything is running:

```bash
pm2 status
```

You should see:

```
┌─────────────────┬────┬───────┬────────┬─────────┐
│ Name            │ id │ mode  │ status │ cpu     │
├─────────────────┼────┼───────┼────────┼─────────┤
│ nexus-backend   │ 0  │ fork  │ online │ 0%      │
│ nexus-frontend  │ 1  │ fork  │ online │ 0%      │
└─────────────────┴────┴───────┴────────┴─────────┘
```

---

## Step 5: Setup SSL Certificate

Exit back to root and run Certbot:

```bash
exit  # back to root user
sudo certbot --nginx -d your-domain.com -d www.your-domain.com
```

Follow the prompts (enter email, agree to terms).

After Certbot succeeds, switch to the full Nginx config with SSL:

```bash
sudo ln -sf /etc/nginx/sites-available/nexus-lms /etc/nginx/sites-enabled/nexus-lms
sudo nginx -t
sudo systemctl restart nginx
```

Verify auto-renewal:

```bash
sudo certbot renew --dry-run
```

---

## Step 6: Setup CI/CD (GitHub Actions)

### Add GitHub Secrets

Go to your GitHub repo > **Settings** > **Secrets and variables** > **Actions** > **New repository secret**

Add these secrets:

| Secret Name    | Value                                  |
|----------------|----------------------------------------|
| `VPS_HOST`     | Your server IP (e.g. `203.0.113.50`)   |
| `VPS_USER`     | `deploy`                               |
| `VPS_SSH_KEY`  | Contents of your SSH private key       |
| `VPS_PORT`     | `22` (or your custom SSH port)         |

### Generate SSH Key for CI/CD

On your **local machine**:

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/nexus_deploy
```

Copy the **public** key to the server:

```bash
ssh-copy-id -i ~/.ssh/nexus_deploy.pub deploy@YOUR_SERVER_IP
```

Copy the **private** key content to GitHub as `VPS_SSH_KEY`:

```bash
cat ~/.ssh/nexus_deploy
```

### How CI/CD Works

Every push to `main` branch automatically:
1. SSHs into your VPS
2. Pulls the latest code
3. Installs dependencies
4. Builds backend and frontend
5. Runs database migrations
6. Restarts PM2 services

---

## Useful Commands

### PM2 (Process Manager)

```bash
pm2 status                 # Check all processes
pm2 logs                   # View all logs (live)
pm2 logs nexus-backend     # Backend logs only
pm2 logs nexus-frontend    # Frontend logs only
pm2 restart all            # Restart everything
pm2 restart nexus-backend  # Restart backend only
pm2 monit                  # Real-time monitoring dashboard
```

### Nginx

```bash
sudo nginx -t                      # Test config
sudo systemctl restart nginx       # Restart
sudo systemctl status nginx        # Status
sudo tail -f /var/log/nginx/error.log  # Error logs
```

### PostgreSQL

```bash
sudo -u postgres psql -d nexus_lms_db  # Connect to database
sudo systemctl status postgresql       # Status
```

### Database Migrations

```bash
cd /var/www/nexus-lms/backend
npm run migration:show    # See migration status
npm run migration:run     # Run pending migrations
npm run migration:revert  # Rollback last migration
```

### Manual Deployment (without CI/CD)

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

### App not loading?

```bash
# Check if processes are running
pm2 status

# Check backend logs
pm2 logs nexus-backend --lines 50

# Check if ports are in use
sudo lsof -i :3000
sudo lsof -i :3001

# Check Nginx
sudo nginx -t
sudo tail -20 /var/log/nginx/error.log
```

### Database connection error?

```bash
# Test connection
sudo -u postgres psql -d nexus_lms_db -c "SELECT 1;"

# Check PostgreSQL is running
sudo systemctl status postgresql

# Check .env DB credentials match
cat /var/www/nexus-lms/backend/.env | grep DB_
```

### Out of memory?

```bash
# Check memory
free -h

# Add swap (if needed)
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile swap swap defaults 0 0' | sudo tee -a /etc/fstab
```

### SSL certificate issues?

```bash
sudo certbot certificates          # Check cert status
sudo certbot renew --force-renewal # Force renewal
```

---

## Backup

### Database Backup

```bash
# Create backup
pg_dump -U nexus_user nexus_lms_db > backup_$(date +%Y%m%d).sql

# Restore backup
psql -U nexus_user nexus_lms_db < backup_20260214.sql
```

### Automated Daily Backup (cron)

```bash
sudo crontab -e
# Add this line:
0 2 * * * pg_dump -U nexus_user nexus_lms_db | gzip > /var/backups/nexus-lms/db_$(date +\%Y\%m\%d).sql.gz
```

Create backup directory:

```bash
sudo mkdir -p /var/backups/nexus-lms
sudo chown deploy:deploy /var/backups/nexus-lms
```
