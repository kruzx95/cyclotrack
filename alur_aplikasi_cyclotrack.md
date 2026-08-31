# 🚴 CycloTrack — Blueprint & Spesifikasi Alur Sistem Lengkap

> **Tujuan**: Dokumentasi arsitektur, siklus hidup aplikasi (*lifecycle*), model data, protokol real-time, dan alur per-peran (*role workflows*) untuk referensi pembuatan ulang menggunakan **Astro**.

---

## 1. 🏗️ Arsitektur Umum & Konsep Sistem

CycloTrack adalah aplikasi pelacakan GPS real-time (*live tracking*), leaderboard, dan manajemen event sepeda komunitas yang beroperasi dengan prinsip **Serverless Broker-Driven** dan **Offline-First**.

### Karakteristik Utama Arsitektur:
1. **Zero-Backend Dedicated Server**:
   - Komunikasi real-time antar perangkat menggunakan **HiveMQ Public Broker over WebSockets (WSS/TLS port 8884)**.
   - Komunikasi instan antar-tab/jendela di perangkat yang sama menggunakan **BroadcastChannel API**.
2. **Offline-First Architecture**:
   - Titik GPS saat blank spot disimpan di browser lokal menggunakan **IndexedDB (`cyclotrack_offline`)**.
   - Ketika koneksi pulih, sistem melakukan **Batched Flush** (20 titik/batch dengan interval 200ms) untuk mencegah *traffic spike*.
3. **Optimasi Perangkat Bergerak (Mobile-Centric)**:
   - **Screen Wake Lock API**: Menjaga layar HP tetap terjaga dan mencegah OS men-suspend proses GPS browser di kantong jersey.
   - **GPS Accuracy Filter & Exponential Backoff**: Menolak noise GPS >150m dan melakukan retry bertahap saat sinyal hilang.
   - **Icon Caching di Leaflet**: Render marker hanya diperbarui saat status/warna rider berubah, bukan setiap tick GPS (menghemat CPU HP).

```mermaid
flowchart TD
    subgraph ClientPerangkat["Perangkat Peserta / Rider (HP)"]
        GPS["Geolocation API (watchPosition)"] --> Engine["Realtime Engine"]
        Engine -->|Jika Online| MQTTPub["MQTT Publisher (WSS HiveMQ)"]
        Engine -->|Jika Offline / Blank Spot| IDB["IndexedDB Offline Queue"]
        IDB -->|Online Kembali (Batched Flush)| MQTTPub
    end

    subgraph BrokerCloud["HiveMQ Cloud Broker (TLS / Port 8884)"]
        MQTTPub --> MQTTTopic["Topic: cyclotrack/v4/{EVENT_ID}"]
    end

    subgraph ClientPenonton["Perangkat Penonton & Admin (HP / Laptop)"]
        MQTTTopic --> MQTTSub["MQTT Subscriber"]
        MQTTSub --> SpectatorApp["Live Map (Leaflet) + Leaderboard"]
        MQTTSub --> AdminPanel["Admin Dashboard & Replay Engine"]
    end
```

---

## 2. 🗄️ Model Data & State Management

### A. State Rider (`RiderState`)
Objek utama yang merepresentasikan posisi dan data peserta di sistem:

```typescript
interface RiderState {
  id: string;                  // e.g. "rider_bib_101" atau "sim_001"
  name: string;                // e.g. "Budi Santoso"
  bib: string | null;          // Nomor Dada e.g. "101"
  color: string;               // Hex color e.g. "#00c6ff"
  lat: number | null;          // Latitude GPS
  lon: number | null;          // Longitude GPS
  ele: number;                 // Elevasi (meter)
  speed: number;               // Kecepatan saat ini (km/h)
  heading: number;             // Arah derajat (0-360°)
  accuracy: number;            // Akurasi GPS (meter)
  distanceTraveled: number;    // Jarak yang sudah ditempuh (km)
  distanceToFinish: number;    // Sisa jarak ke finish (km)
  status: RiderStatus;         // Status aktif peserta
  lastSeen: number;            // Unix timestamp update terakhir
  isOffCourse: boolean;        // true jika jarak ke rute > 200m
  isSOS: boolean;              // true jika menekan tombol darurat
  checkpointsPassed: Record<string, string>; // e.g. { "CP 1": "08:30", "Water 1": "09:15" }
  path: [number, number][];    // Riwayat 500 titik koordinat terakhir [[lat, lon], ...]
}
```

### B. Enum Status Rider (`RiderStatus`)
```typescript
enum RiderStatus {
  ACTIVE = 'active',        // Sedang gowes normal (hijau)
  STOPPED = 'stopped',      // Berhenti sejenak di rute (kuning)
  PAUSED = 'paused',        // Menjeda live tracking secara manual (abu-abu)
  OFFCOURSE = 'offcourse',  // Keluar dari jalur resmi > 200m (oranye)
  SOS = 'sos',              // Membutuhkan bantuan darurat (merah kedip)
  FINISHED = 'finished',    // Melewati titik finish rute (biru/cyan)
  DNF = 'dnf',              // Did Not Finish (abu-abu)
}
```

### C. Struktur Rute GPX (`RouteData`)
```typescript
interface RouteData {
  name: string;
  trackPoints: Array<{
    lat: number;
    lon: number;
    ele: number;
    time?: number | null;
  }>;
  waypoints: Array<{
    lat: number;
    lon: number;
    name: string;
    desc?: string;
    type: 'start' | 'finish' | 'checkpoint' | 'water' | 'store';
  }>;
  stats: {
    totalDistance: number;   // Total jarak rute (km)
    totalElevGain: number;   // Total tanjakan / elevation gain (m)
    totalElevLoss: number;   // Total turunan / elevation loss (m)
    minEle: number;          // Titik elevasi terendah (m)
    maxEle: number;          // Titik elevasi tertinggi (m)
    pointCount: number;      // Jumlah titik trackpoint
  };
  elevationProfile: Array<{ distance: number; ele: number }>;
  bounds: [[number, number], [number, number]]; // [[minLat, minLon], [maxLat, maxLon]]
  startPoint: { lat: number; lon: number; ele: number } | null;
  finishPoint: { lat: number; lon: number; ele: number } | null;
}
```

### D. Format Pesan MQTT (`MQTTMessage`)
Semua payload dikirim dalam format JSON string (maksimal 64 KB per pesan):

| Tipe Pesan (`type`) | QoS | Keterangan |
| :--- | :---: | :--- |
| `REQUEST_SYNC` | 0 | Dikirim client yang baru buka web untuk meminta data rute & rider aktif |
| `ROUTE_UPDATE` | 0 | Siaran rute GPX aktif dari Admin ke semua perangkat |
| `RIDER_UPDATE` | 1 | Update posisi/telemetri GPS rider (garansi sampai) |
| `RIDER_SOS` | 1 | Sinyal SOS darurat rider (`isSOS: true/false`) |
| `RIDER_PAUSE` | 0 | Rider sengaja menekan pause tracking di UI |
| `RIDER_RESUME` | 0 | Rider melanjutkan kembali tracking |
| `RIDER_REMOVE` | 0 | Admin menghapus rider tertentu dari leaderboard |
| `CLEAR_ALL_RIDERS` | 0 | Admin membersihkan seluruh rider |
| `PARTICIPANTS_UPDATE` | 0 (Retain) | Master list data BIB & PIN resmi peserta dari Admin |
| `ADMIN_PIN_UPDATE` | 0 (Retain) | Update PIN Admin yang disinkronkan ke semua HP panitia |

---

## 3. 🔄 Siklus Hidup & Alur Lengkap Aplikasi

```
[ Buka Web CycloTrack ]
         │
         ▼
[ Inisialisasi Sistem ] ──► (Load LocalStorage, Start MQTT WSS, Start BroadcastChannel, Watch Online/Offline)
         │
         ▼
[ Layar RoleGate (Pilih Peran) ]
   ├── 1. 🚴 SAYA PESERTA  ──► [ Login BIB & PIN ] ──► [ Rider Dashboard & GPS Tracker ]
   ├── 2. 👁️ SAYA PENONTON ──► [ Live Map + Leaderboard + SOS Monitor ]
   └── 3. 🔐 PANITIA/ADMIN ──► [ Modal PIN Admin (1234) ] ──► [ Admin Panel & Simulator ]
```

---

### ALUR 1: 🚴 Peran Peserta (Rider / Goweser)

```
1. Pilih "Saya Peserta" di RoleGate
2. Form Otentikasi:
   - Masukkan Nomor Dada (BIB) & PIN peserta
   - Validasi otomatis ke Master List Resmi (fallback jika master list kosong: darurat diizinkan)
   - Simpan kredensial ke LocalStorage (`cyclotrack_auth_bib`, dll)
3. Masuk ke Panel RiderTracker:
   - Pilih Battery Mode:
     * High Precision: Update GPS tiap 3 detik (layar menyala terus)
     * Standard (Rekomendasi): Update GPS tiap 8 detik
     * Battery Saver: Update GPS tiap 20 detik
4. Tekan "📡 MULAI LIVE TRACKING":
   - Minta izin Geolocation browser
   - Aktifkan Screen Wake Lock (mencegah sleep)
   - Jalankan `navigator.geolocation.watchPosition`
   - Filter Akurasi: Jika akurasi > 150m, abaikan koordinat (hindari lonjakan titik palsu)
   - Hitung Delta Jarak & Akumulasi Jarak Tempuh menggunakan Haversine Formula
   - Deteksi Geofence Checkpoint: Jika berada dalam radius 150m dari waypoint rute, catat waktu otomatis
   - Deteksi Off-Course: Jika jarak ke garis rute > 200m, munculkan notifikasi oranye
5. Kondisi Khusus:
   - Blank Spot / Hilang Sinyal: Titik GPS di-enqueue ke IndexedDB, muncul banner offline merah.
   - Sinyal Kembali: Titik pending otomatis dikirim secara bertahap (batching) ke MQTT broker.
   - Darurat (SOS):
     * Tahan tombol SOS selama 2 detik (Hold-to-activate dengan haptic vibration) ATAU tap cepat -> konfirmasi modal
     * Pancarkan `RIDER_SOS` via MQTT dengan QoS 1
     * Marker di peta penonton/admin berubah merah berkedip dengan animasi gelombang (pulsing wave)
6. Selesai Gowes:
   - Rider menekan "⏹ STOP TRACKING" -> Konfirmasi modal -> Lepas WakeLock & matikan GPS watcher.
```

---

### ALUR 2: 👁️ Peran Penonton (Spectator / Dotwatcher)

```
1. Pilih "Saya Penonton" di RoleGate -> Langsung masuk ke Live View
2. Layout Tampilan (Responsif Mobile & Desktop):
   - Desktop: Layar terbagi 2 (Peta Leaflet di kiri, Leaderboard di kanan)
   - Mobile: Navigasi bawah dengan 3 mode: "Peta Full", "Split View", atau "Panel Board"
3. Fitur Utama Penonton:
   - Peta Interaktif (Leaflet):
     * Garis rute GPX berdefinisi tinggi dengan start, finish, dan checkpoint waypoints
     * Marker titik rider dengan inisial nama atau nomor BIB
     * Warna marker dinamis sesuai status (Hijau = Aktif, Oranye = Off-Course, Merah = SOS, dll)
     * Trail path (jejak jalur yang telah dilalui rider)
   - Live Leaderboard:
     * Diurutkan otomatis: Peserta dengan status SOS di posisi paling atas, lalu berdasarkan jarak tempuh terjauh
     * Pencarian instan berdasarkan nama rider
     * Filter tab status: Semua, Aktif, Off-Course, SOS, Finish
     * Statistik ringkas event (Total rider, rider aktif, finish, SOS)
   - Interaksi:
     * Klik baris nama rider di leaderboard -> Peta otomatis terbang (panTo/flyTo) dan fokus ke marker rider tersebut
     * Popup informasi detail saat marker di peta diklik (Kecepatan, Jarak, Elevasi, Waktu update terakhir)
   - Fitur Berbagi (Share):
     * Tombol QR Code Modal untuk scan di HP lain atau bagikan tautan via WhatsApp
```

---

### ALUR 3: 🔐 Peran Panitia / Admin (Organiser)

```
1. Pilih "Panitia / Admin" di RoleGate:
   - Masukkan PIN Admin (Default: "1234")
   - Jika salah: Animasi getar (shake) dan pesan error
2. Dashboard Admin memiliki seluruh fitur Spectator ditambah panel kontrol khusus:
   
   A. Manajemen Rute GPX:
      - Upload file `.gpx` via Drag & Drop atau File Picker
      - Parsing otomatis: Menghitung jarak total, elevasi naik/turun, jumlah titik, dan waypoints
      - Otomatis memancarkan rute baru ke semua HP penonton & peserta via MQTT (`ROUTE_UPDATE`)
      - Tombol "Muat Rute Resmi Event (Gravel Ride 32 km)" untuk preset instan

   B. Simulator Multi-Rider:
      - Menjalankan 5 bot rider simulasi di sepanjang rute GPX dengan kecepatan berbeda-beda
      - Berfungsi untuk uji coba sistem, demo event, atau presentasi tanpa harus gowes ke luar
      - State simulator tersimpan di LocalStorage (Auto-resume jika halaman di-refresh)

   C. Master Peserta Resmi (BIB & PIN Management):
      - Tambah / Edit data peserta (Nomor BIB, Nama, PIN login)
      - Tombol "Auto BIB 101–105" untuk generate data sampel instan
      - Tombol "Salin Semua List" untuk mengekspor kredensial peserta ke clipboard (siap kirim ke grup WhatsApp peserta)
      - Sinkronisasi master peserta ke seluruh client dengan MQTT Retain Message

   D. Pembersihan Peserta (Data Clean-up):
      - Hapus rider perorangan atau tombol "Bersihkan Semua Peserta"

   E. Keamanan:
      - Form ubah PIN Admin (memvalidasi PIN lama, minimal 4 digit)
      - PIN baru otomatis tersinkronisasi ke perangkat panitia lain

   F. Replay & Recording Event:
      - Record Replay: Merekam seluruh pergerakan frame event ke memori
      - Playback Controls: Putar ulang event dengan kecepatan 1x, 2x, 5x, 10x, 20x, dan Slider Seek Timeline
      - Ekspor/Impor JSON: Simpan rekaman race ke file `.json` atau unggah rekaman lama untuk ditonton ulang
      - Screen Video Recorder: Merekam layar peta menjadi video HD `.webm` / `.mp4` menggunakan Browser MediaRecorder API
```

---

## 4. 📂 Pemetaan Komponen & File untuk Migrasi ke Astro

Berikut adalah struktur direktori yang disarankan saat Anda mengimplementasikan ulang di project **Astro**:

```text
cyclo-track-astro/
├── public/
│   ├── favicon.svg
│   ├── manifest.json              # Konfigurasi PWA
│   └── icons/                     # Ikon PWA (192px, 512px)
├── src/
│   ├── components/                # Komponen UI (React / Svelte / Solid Islands)
│   │   ├── admin/
│   │   │   ├── GpxUploader.jsx
│   │   │   ├── MasterParticipants.jsx
│   │   │   ├── ReplayControls.jsx
│   │   │   └── SimulatorControl.jsx
│   │   ├── map/
│   │   │   └── LiveMap.jsx        # IMPORTANT: Harus menggunakan client:only="react"
│   │   ├── rider/
│   │   │   ├── RiderTracker.jsx
│   │   │   ├── SOSButton.jsx
│   │   │   └── TrackingControlButton.jsx
│   │   ├── spectator/
│   │   │   └── SpectatorDashboard.jsx
│   │   ├── common/
│   │   │   ├── BackgroundGPSGuideModal.jsx
│   │   │   ├── CycloTrackLogo.jsx
│   │   │   ├── MaterialIcon.jsx
│   │   │   ├── OfflineStatusBanner.jsx
│   │   │   ├── PWAInstallBanner.jsx
│   │   │   └── QRCodeModal.jsx
│   │   ├── RoleGate.jsx
│   │   └── MainApp.jsx
│   ├── layouts/
│   │   └── Layout.astro           # HTML shell, Google Fonts (Inter, Outfit, JetBrains Mono)
│   ├── pages/
│   │   ├── index.astro            # Entry point utama aplikasi
│   │   └── panduan.astro          # Halaman statis panduan rider
│   ├── styles/
│   │   └── global.css             # Tema Emerald Forest, token CSS, animations
│   └── utils/                     # Utility Logic murni (Vanilla JS / TS)
│       ├── gpxParser.ts           # Parser file XML .gpx & perhitungan Haversine
│       ├── offlineQueue.ts        # IndexedDB wrapper & auto-sync queue
│       ├── realtimeEngine.ts      # Singleton MQTT client & event broadcaster
│       ├── replayEngine.ts        # Engine perekam dan pemutar ulang event
│       └── screenRecorder.ts      # Browser screen video recording utility
├── astro.config.mjs               # Konfigurasi Astro + React Integration
└── package.json
```

---

## 5. 💡 Tips Khusus Implementasi di Astro

1. **Leaflet & Window Object (SSR Safety)**:
   Leaflet mengasumsikan objek `window` dan `document` tersedia saat di-import. Di Astro, gunakan direktif `client:only`:
   ```astro
   ---
   // src/pages/index.astro
   import Layout from '../layouts/Layout.astro';
   import AppRoot from '../components/AppRoot.jsx';
   ---
   <Layout title="CycloTrack — Live GPS Tracking">
     <AppRoot client:only="react" />
   </Layout>
   ```

2. **Integrasi PWA di Astro**:
   Gunakan plugin `@vite-pwa/astro` untuk menghasilkan *Service Worker* dan cache offline aset peta Leaflet.

3. **Leaflet Marker Icons**:
   Pastikan menonaktifkan resolusi icon default Leaflet di awal file komponen peta untuk menghindari error 404 gambar icon di lingkungan bundler modern (Vite / Astro).
