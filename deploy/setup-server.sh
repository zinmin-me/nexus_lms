#!/bin/bash
# ──────────────────────────────────────────────────────────────
# Nexus LMS - Ubuntu VPS Server Setup Script
# Run as root or with sudo on a fresh Ubuntu 22.04/24.04 server
# Usage: sudo bash setup-server.sh YOUR_DOMAIN
# ──────────────────────────────────────────────────────────────

set -e

DOMAIN=${1:-"your-domain.com"}
APP_DIR="/var/www/nexus-lms"
APP_USER="deploy"
NODE_VERSION="20"

echo "============================================"
echo "  Nexus LMS Server Setup"
echo "  Domain: $DOMAIN"
echo "============================================"

# ── 1. System Update ─────────────────────────────────────────
echo ""
echo ">>> [1/9] Updating system packages..."
apt update && apt upgrade -y

# ── 2. Install essential packages ────────────────────────────
echo ""
echo ">>> [2/9] Installing essential packages..."
apt install -y curl wget git nginx certbot python3-certbot-nginx ufw build-essential

# ── 3. Install Node.js ──────────────────────────────────────
echo ""
echo ">>> [3/9] Installing Node.js ${NODE_VERSION}..."
curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash -
apt install -y nodejs
echo "Node version: $(node -v)"
echo "npm version: $(npm -v)"

# ── 4. Install PM2 ──────────────────────────────────────────
echo ""
echo ">>> [4/9] Installing PM2..."
npm install -g pm2

# ── 5. Install PostgreSQL ───────────────────────────────────
echo ""
echo ">>> [5/9] Installing PostgreSQL..."
apt install -y postgresql postgresql-contrib
systemctl enable postgresql
systemctl start postgresql

echo "Creating database and user..."
sudo -u postgres psql <<EOF
CREATE USER nexus_user WITH PASSWORD 'CHANGE_THIS_PASSWORD';
CREATE DATABASE nexus_lms_db OWNER nexus_user;
GRANT ALL PRIVILEGES ON DATABASE nexus_lms_db TO nexus_user;
ALTER USER nexus_user CREATEDB;
\c nexus_lms_db
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
GRANT ALL ON SCHEMA public TO nexus_user;
EOF
echo "PostgreSQL configured."

# ── 6. Create deploy user & app directory ────────────────────
echo ""
echo ">>> [6/9] Setting up deploy user and app directory..."
if ! id "$APP_USER" &>/dev/null; then
    adduser --disabled-password --gecos "" $APP_USER
    usermod -aG sudo $APP_USER
fi

mkdir -p $APP_DIR
mkdir -p /var/log/nexus-lms

# Clone the repo
if [ ! -d "$APP_DIR/.git" ]; then
    git clone https://github.com/zinmin-me/nexus_lms.git $APP_DIR
fi

chown -R $APP_USER:$APP_USER $APP_DIR
chown -R $APP_USER:$APP_USER /var/log/nexus-lms

# ── 7. Configure Firewall ────────────────────────────────────
echo ""
echo ">>> [7/9] Configuring firewall..."
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable
echo "Firewall configured."

# ── 8. Configure Nginx ───────────────────────────────────────
echo ""
echo ">>> [8/9] Configuring Nginx..."

# Create Nginx config from template
cp $APP_DIR/deploy/nginx.conf /etc/nginx/sites-available/nexus-lms

# Replace domain placeholder
sed -i "s/YOUR_DOMAIN/$DOMAIN/g" /etc/nginx/sites-available/nexus-lms

# For initial setup, use HTTP-only config (before SSL cert exists)
cat > /etc/nginx/sites-available/nexus-lms-initial <<NGINX
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN www.$DOMAIN;

    client_max_body_size 100M;

    location /api/ {
        rewrite ^/api/(.*) /\$1 break;
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
    }

    location /uploads/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host \$host;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
NGINX

# Enable initial config
rm -f /etc/nginx/sites-enabled/default
ln -sf /etc/nginx/sites-available/nexus-lms-initial /etc/nginx/sites-enabled/nexus-lms
nginx -t && systemctl restart nginx
echo "Nginx configured (HTTP mode)."

# ── 9. Setup PM2 startup ─────────────────────────────────────
echo ""
echo ">>> [9/9] Configuring PM2 startup..."
env PATH=$PATH:/usr/bin pm2 startup systemd -u $APP_USER --hp /home/$APP_USER

echo ""
echo "============================================"
echo "  Server setup complete!"
echo "============================================"
echo ""
echo "Next steps:"
echo "  1. Switch to deploy user:  su - $APP_USER"
echo "  2. Go to app dir:          cd $APP_DIR"
echo "  3. Create backend .env:    cp backend/.env.example backend/.env"
echo "  4. Edit backend .env:      nano backend/.env"
echo "  5. Create frontend .env:   nano frontend/.env.local"
echo "  6. Run first deploy:       bash deploy/first-deploy.sh"
echo "  7. Setup SSL:              sudo certbot --nginx -d $DOMAIN -d www.$DOMAIN"
echo "  8. After SSL, switch to full config:"
echo "     sudo ln -sf /etc/nginx/sites-available/nexus-lms /etc/nginx/sites-enabled/nexus-lms"
echo "     sudo nginx -t && sudo systemctl restart nginx"
echo ""
