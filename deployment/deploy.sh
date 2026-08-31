#!/usr/bin/env bash
# ==============================================================================
# CycloTrack VPS 1-Command Deploy & Update Script
# ==============================================================================
set -e

echo "🚀 [1/4] Pulling latest updates from Git..."
git pull || echo "Skipping git pull (local directory mode)"

echo "📦 [2/4] Installing backend dependencies..."
cd backend
npm install --omit=dev
cd ..

echo "⚡ [3/4] Building frontend PWA production bundle..."
cd frontend
npm install
npm run build
cd ..

echo "🔄 [4/4] Restarting CycloTrack with PM2..."
if command -v pm2 &> /dev/null; then
  pm2 reload ecosystem.config.cjs --update-env || pm2 start ecosystem.config.cjs
  pm2 save
  echo "✅ CycloTrack successfully deployed & running via PM2!"
else
  echo "⚠️ PM2 not found. You can run 'npm start' in ./backend or install PM2 via 'npm i -g pm2'."
fi

echo "🎉 Deployment Finished!"
