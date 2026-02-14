#!/bin/bash
# ──────────────────────────────────────────────────────────────
# Nexus LMS - First Deployment Script
# Run as the deploy user (not root)
# Usage: bash deploy/first-deploy.sh
# ──────────────────────────────────────────────────────────────

set -e

APP_DIR="/var/www/nexus-lms"
cd $APP_DIR

echo "============================================"
echo "  Nexus LMS - First Deployment"
echo "============================================"

# ── Check .env files exist ───────────────────────────────────
if [ ! -f backend/.env ]; then
    echo "ERROR: backend/.env not found!"
    echo "Run: cp backend/.env.example backend/.env && nano backend/.env"
    exit 1
fi

if [ ! -f frontend/.env.local ]; then
    echo "ERROR: frontend/.env.local not found!"
    echo "Create it with: nano frontend/.env.local"
    echo "Content: NEXT_PUBLIC_API_URL=https://YOUR_DOMAIN/api"
    exit 1
fi

# ── Backend ──────────────────────────────────────────────────
echo ""
echo ">>> Installing backend dependencies..."
cd $APP_DIR/backend
npm ci --production=false

echo ""
echo ">>> Building backend..."
npm run build

echo ""
echo ">>> Running database migrations..."
npm run migration:run

echo ""
echo ">>> Creating uploads directories..."
mkdir -p uploads/bank-logos uploads/images uploads/payment-screenshots uploads/profile-images uploads/videos

# ── Frontend ─────────────────────────────────────────────────
echo ""
echo ">>> Installing frontend dependencies..."
cd $APP_DIR/frontend
npm ci

echo ""
echo ">>> Building frontend..."
npm run build

# ── Start with PM2 ──────────────────────────────────────────
echo ""
echo ">>> Starting services with PM2..."
cd $APP_DIR
pm2 start ecosystem.config.js --env production
pm2 save

echo ""
echo "============================================"
echo "  First deployment complete!"
echo "============================================"
echo ""
echo "Check status:  pm2 status"
echo "View logs:     pm2 logs"
echo "Backend logs:  pm2 logs nexus-backend"
echo "Frontend logs: pm2 logs nexus-frontend"
echo ""
