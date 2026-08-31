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

## 🚀 Cara Menjalankan Lokal (Development)

### 1. Jalankan Backend (Port 3001)
```bash
cd backend
npm install
npm run dev
```

### 2. Jalankan Frontend (Port 5173)
```bash
cd frontend
npm install
npm run dev
```
Buka browser di `http://localhost:5173`.

---

## 🖥️ Deployment ke VPS

Lihat panduan langkah demi langkah lengkap di [deployment/DEPLOYMENT_GUIDE.md](file:///home/kruza/Documents/cyclotrack/deployment/DEPLOYMENT_GUIDE.md).
