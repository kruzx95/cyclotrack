# 🚀 Panduan Lengkap Deployment CycloTrack ke VPS

Panduan ini berisi langkah-langkah praktis untuk mendeploy sistem **CycloTrack** ke VPS (Ubuntu 20.04 / 22.04 / 24.04) menggunakan **PM2 & Nginx** atau **Docker Compose** lengkap dengan **SSL Gratis (Let's Encrypt)**.

---

## OPSI 1: Deployment Cepat Menggunakan PM2 & Nginx (Direkomendasikan)

### 1. Persiapan VPS & Install Node.js
Login ke VPS via SSH, lalu jalankan:

```bash
# Update sistem
sudo apt update && sudo apt upgrade -y

# Install Node.js 22 & Git
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs git nginx certbot python3-certbot-nginx

# Install PM2 Process Manager secara global
sudo npm install -g pm2
```

### 2. Clone Source Code ke VPS
Clone repositori ke folder tujuan (misalnya `~/cyclotrack`):

```bash
git clone https://github.com/kruzx95/cyclotrack.git ~/cyclotrack
cd ~/cyclotrack

# Install dependencies backend
cd backend
npm install --omit=dev
cd ..

# Build Frontend
cd frontend
npm install
npm run build
cd ..
```

### 3. Jalankan Backend dengan PM2 (Menggunakan ecosystem.config.cjs)
Jalankan backend sebagai background service yang otomatis restart jika crash atau server reboot:

```bash
cd ~/cyclotrack
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

### 4. Skrip Update Otomatis (1-Click Update di VPS)
Setiap kali ada pembaruan kode baru dari GitHub, cukup jalankan:

```bash
cd ~/cyclotrack
./deployment/deploy.sh
```
Skrip ini akan otomatis melakukan `git pull`, `npm install`, `npm run build` frontend, dan `pm2 reload`.

---

## OPSI 2: Deployment Menggunakan Docker Compose

Jika Anda lebih menyukai Docker:

```bash
# Install Docker & Docker Compose
sudo apt install -y docker.io docker-compose
sudo systemctl enable --now docker

# Build & Run Container
cd ~/cyclotrack/deployment
docker-compose up -d --build
```

---

## Konfigurasi Nginx & SSL HTTPS (Wajib untuk Geolocation GPS Browser)

> [!IMPORTANT]
> Fitur **GPS Browser (HTML5 Geolocation API)** dan **PWA Service Worker** di HP rider **hanya bisa berjalan di protokol HTTPS**. Oleh karena itu, setup SSL di VPS wajib dilakukan.

### 1. Salin Konfigurasi Nginx
Buat file konfigurasi Nginx:

```bash
sudo nano /etc/nginx/sites-available/cyclotrack
```

Tempelkan isi dari [deployment/nginx.conf](file:///home/kruza/Documents/cyclotrack/deployment/nginx.conf), ganti `tracking.yourdomain.com` dengan domain atau subdomain Anda.

### 2. Aktifkan Konfigurasi & Dapatkan SSL Let's Encrypt

```bash
# Buat symlink ke sites-enabled
sudo ln -s /etc/nginx/sites-available/cyclotrack /etc/nginx/sites-enabled/

# Uji konfigurasi Nginx
sudo nginx -t

# Dapatkan sertifikat SSL otomatis dari Certbot
sudo certbot --nginx -d tracking.yourdomain.com

# Reload Nginx
sudo systemctl reload nginx
```

---

## 🔍 Checklist Verifikasi Pasca-Deployment

1. **Akses Web**: Buka `https://tracking.yourdomain.com` di browser HP & Laptop.
2. **Uji Realtime WebSocket**: Buka 2 tab browser (1 tab Admin simulator, 1 tab Penonton). Jalankan simulasi dan amati titik rider bergerak secara instan.
3. **Uji HP Rider di Lapangan**:
   - Buka web di HP rider $\rightarrow$ Pilih **"Saya Peserta"**.
   - Masukkan **BIB: 101** dan **PIN: 101**.
   - Tekan **"Mulai Live Tracking GPS"** $\rightarrow$ Izinkan akses lokasi browser.
   - Coba tombol **AMOLED Mode** (layar hitam) dan tombol **SOS**.
