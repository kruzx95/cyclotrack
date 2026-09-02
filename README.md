# 🚴 CycloTrack — Realtime GPS Tracking System for Long Distance Cycling

CycloTrack adalah aplikasi pelacakan GPS real-time (*live tracking*), live leaderboard, dan manajemen keselamatan perjalanan sepeda jarak jauh (touring / endurance / audax / bikepacking).

Aplikasi ini dibangun menggunakan arsitektur **Offline-First**, **Vite + React PWA** di sisi client, dan **Node.js + SQLite + WebSockets** di server VPS.

---

## 🌟 Fitur Utama

1. **3 Peran Pengguna (Role-Based)**:
   - 🚴 **Saya Peserta (Rider)**: Login nomor BIB & PIN, filter akurasi GPS (<150m), geofence checkpoint otomatis, mode layar hitam **AMOLED Saver Mode** untuk menghemat baterai HP gowes berjam-jam, dan tombol **SOS Darurat** dengan link lokasi WhatsApp langsung ke panitia.
   - 👁️ **Saya Penonton (Spectator / Dotwatcher)**: Live Map interaktif Leaflet dengan garis rute GPX definisi tinggi, visualisasi profil elevasi, posisi & jejak rekam (*breadcrumb trail*) seluruh rider, dan Live Leaderboard urutan terdepan.
   - 🔐 **Panitia / Admin**: Upload rute GPX (Strava/Garmin/Komoot), kelola master 30 BIB peserta (tombol 1-klik generate BIB 101–130 & salin format WA), **Multi-Rider Simulator (5–30 bot rider)** untuk simulasi uji coba sistem tanpa harus keluar rumah, serta ekspor riwayat perjalanan ke file `.json`.

2. **Dukungan Area Blank Spot (Offline-First)**:
   - Titik koordinat GPS tersimpan di memori browser lokal (**IndexedDB**) saat sinyal hilang di daerah pelosok/pegunungan.
   - Ketika koneksi seluler pulih, titik offline otomatis dikirim secara bertahap (*batched sync*) ke server.

3. **Penyimpanan Permanen (SQLite Persistence di VPS)**:
   - Penonton yang baru membuka website di tengah perjalanan tetap dapat melihat riwayat lintasan lengkap rider dari titik start.
   - Konsumsi RAM server sangat hemat (< 50MB) sehingga sangat stabil di VPS entry-level.

---

## 📋 Prasyarat Sistem (Prerequisites)

Sebelum melakukan clone dan menjalankan proyek, pastikan komputer/server Anda telah terinstall:
- **Git** ([Unduh Git](https://git-scm.com/))
- **Node.js** v18.x atau v20.x+ LTS ([Unduh Node.js](https://nodejs.org/))
- **npm** v9+ (sudah sepaket dengan Node.js)

---

## 📥 Cara Clone & Setup Proyek

### 1. Clone Repositori

Pilih salah satu metode clone yang sesuai:

**Menggunakan HTTPS:**
```bash
git clone https://github.com/kruzx95/cyclotrack.git
cd cyclotrack
```

**Atau menggunakan SSH:**
```bash
git clone git@github.com:kruzx95/cyclotrack.git
cd cyclotrack
```

---

## 🚀 Cara Menjalankan Lokal (Development)

Setelah proses clone selesai dan Anda berada di dalam direktori `cyclotrack`:

### 1. Konfigurasi Environment (Opsional)
Salin berkas konfigurasi contoh backend jika Anda ingin mengubah pengaturan default:
```bash
cp backend/.env.example backend/.env
```
*(Default Port: `3001`, Default Admin PIN: `1234`)*

### 2. Jalankan Backend (Port 3001)
Buka terminal dan jalankan:
```bash
cd backend
npm install
npm run dev
```
Backend API & WebSocket server akan aktif di `http://localhost:3001`.

### 3. Jalankan Frontend (Port 5173)
Buka terminal baru dan jalankan:
```bash
cd frontend
npm install
npm run dev
```
Frontend Vite server akan aktif di `http://localhost:5173`.

> **💡 Tips: Menjalankan dari Root Folder**
> Anda juga dapat menginstal dan menjalankan langsung dari direktori utama (`root`):
> ```bash
> # Install dependencies kedua folder
> npm --prefix backend install
> npm --prefix frontend install
> 
> # Jalankan service (buka di terminal terpisah)
> npm run dev:backend
> npm run dev:frontend
> ```

### 4. Akses Aplikasi
Buka browser dan akses `http://localhost:5173`:
- **Admin**: Masuk ke menu Admin dengan default PIN `1234` (untuk mengunggah rute GPX dan menjalankan bot simulator).
- **Rider**: Login dengan nomor BIB (contoh: `101`, PIN default: `1234`).
- **Spectator**: Menonton posisi seluruh rider dan leaderboard secara real-time.

---

## 🖥️ Deployment ke VPS

Lihat panduan langkah demi langkah lengkap di [deployment/DEPLOYMENT_GUIDE.md](file:///home/kruza/Documents/cyclotrack/deployment/DEPLOYMENT_GUIDE.md).
