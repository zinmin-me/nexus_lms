#!/bin/bash
# ──────────────────────────────────────────────────────────────
# Nexus LMS - Ubuntu VPS Setup (IP-only, no domain/SSL)
# Run as root: sudo bash deploy/setup-server-ip.sh
# ──────────────────────────────────────────────────────────────

set -e

APP_DIR="/var/www/nexus-lms"
APP_USER="deploy"
NODE_VERSION="20"
DB_PASSWORD=${1:-"NexusLMS2026!"}

echo "============================================"
echo "  Nexus LMS - Server Setup (IP-only)"
echo "  DB Password: $DB_PASSWORD"
echo "============================================"

# ── 1. System Update ─────────────────────────────────────────
echo ""
echo ">>> [1/8] Updating system packages..."
apt update && apt upgrade -y

# ── 2. Install essential packages ────────────────────────────
echo ""
echo ">>> [2/8] Installing essential packages..."
apt install -y curl wget git nginx ufw build-essential

# ── 3. Install Node.js ──────────────────────────────────────
echo ""
echo ">>> [3/8] Installing Node.js ${NODE_VERSION}..."
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash -
    apt install -y nodejs
fi
echo "Node: $(node -v) | npm: $(npm -v)"

# ── 4. Install PM2 ──────────────────────────────────────────
echo ""
echo ">>> [4/8] Installing PM2..."
npm install -g pm2

# ── 5. Install PostgreSQL ───────────────────────────────────
echo ""
echo ">>> [5/8] Installing PostgreSQL..."
apt install -y postgresql postgresql-contrib
systemctl enable postgresql
systemctl start postgresql

echo "Creating database and user..."
sudo -u postgres psql <<EOF
DO \$\$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'nexus_user') THEN
        CREATE USER nexus_user WITH PASSWORD '$DB_PASSWORD';
    END IF;
END
\$\$;
SELECT 'CREATE DATABASE nexus_lms_db OWNER nexus_user'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'nexus_lms_db')\gexec
GRANT ALL PRIVILEGES ON DATABASE nexus_lms_db TO nexus_user;
ALTER USER nexus_user CREATEDB;
\c nexus_lms_db
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
GRANT ALL ON SCHEMA public TO nexus_user;
EOF
echo "PostgreSQL configured."

# ── 6. Create deploy user & app directory ────────────────────
echo ""
echo ">>> [6/8] Setting up deploy user and app directory..."
if ! id "$APP_USER" &>/dev/null; then
    adduser --disabled-password --gecos "" $APP_USER
    usermod -aG sudo $APP_USER
    # Allow deploy user to run pm2/systemctl without password
    echo "$APP_USER ALL=(ALL) NOPASSWD: ALL" > /etc/sudoers.d/$APP_USER
fi

mkdir -p $APP_DIR
mkdir -p /var/log/nexus-lms

if [ ! -d "$APP_DIR/.git" ]; then
    git clone https://github.com/zinmin-me/nexus_lms.git $APP_DIR
fi

chown -R $APP_USER:$APP_USER $APP_DIR
chown -R $APP_USER:$APP_USER /var/log/nexus-lms

# ── 7. Configure Firewall ────────────────────────────────────
echo ""
echo ">>> [7/8] Configuring firewall..."
ufw allow OpenSSH
ufw allow 80/tcp
ufw --force enable
echo "Firewall configured."

# ── 8. Configure Nginx ───────────────────────────────────────
echo ""
echo ">>> [8/8] Configuring Nginx..."
cp $APP_DIR/deploy/nginx-ip.conf /etc/nginx/sites-available/nexus-lms
rm -f /etc/nginx/sites-enabled/default
ln -sf /etc/nginx/sites-available/nexus-lms /etc/nginx/sites-enabled/nexus-lms
nginx -t && systemctl restart nginx
echo "Nginx configured."

# ── Setup PM2 startup ────────────────────────────────────────
env PATH=$PATH:/usr/bin pm2 startup systemd -u $APP_USER --hp /home/$APP_USER

SERVER_IP=$(hostname -I | awk '{print $1}')

echo ""
echo "============================================"
echo "  Server setup complete!"
echo "============================================"
echo ""
echo "  Server IP: $SERVER_IP"
echo "  DB User:   nexus_user"
echo "  DB Pass:   $DB_PASSWORD"
echo ""
echo "  Next steps:"
echo ""
echo "  1. Switch user:    su - deploy"
echo "  2. Go to app:      cd /var/www/nexus-lms"
echo "  3. Create .env:    cp backend/.env.example backend/.env"
echo "  4. Edit .env:      nano backend/.env"
echo "     (set DB_PASSWORD=$DB_PASSWORD)"
echo "     (set FRONTEND_URL=http://$SERVER_IP)"
echo "  5. Create frontend env:"
echo "     echo 'NEXT_PUBLIC_API_URL=http://$SERVER_IP/api' > frontend/.env.local"
echo "  6. Deploy:         bash deploy/first-deploy.sh"
echo ""
echo "  After deploy, open: http://$SERVER_IP"
echo ""
