import React from 'react';
import { Navigation, Eye, ShieldAlert, Sparkles, MapPin, Trophy, Shield, ChevronRight } from 'lucide-react';

export default function RoleGate({ onSelectRole, activeEvent, totalRiders = 30 }) {
  return (
    <div className="min-h-full flex flex-col items-center justify-center p-4 sm:p-8 max-w-4xl mx-auto">
      {/* Brand Hero */}
      <div className="text-center mb-10 space-y-3">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-xs font-mono font-bold tracking-wider uppercase mb-2 shadow-sm">
          <Sparkles className="w-3.5 h-3.5 text-sky-600" />
          <span>Realtime Endurance GPS Tracking System</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-black font-heading tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-sky-600 via-teal-600 to-emerald-600">
          CYCLOTRACK
        </h1>

        <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
          Sistem pelacakan posisi GPS real-time, leaderboard titik lintasan, dan monitor keselamatan darurat untuk perjalanan sepeda jarak jauh.
        </p>

        {activeEvent && (
          <div className="inline-flex items-center gap-2 text-xs font-mono text-slate-600 bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm">
            <MapPin className="w-3.5 h-3.5 text-emerald-600" />
            <span>Event Aktif: <strong className="text-slate-900">{activeEvent.name}</strong></span>
          </div>
        )}
      </div>

      {/* 3 Role Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full">
        {/* Role 1: Rider */}
        <div
          onClick={() => onSelectRole('rider')}
          className="glass-card p-6 rounded-3xl cursor-pointer group hover:border-sky-500 hover:shadow-lg flex flex-col justify-between transition-all duration-300 active:scale-98"
        >
          <div>
            <div className="w-14 h-14 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 mb-5 group-hover:scale-110 group-hover:bg-sky-600 group-hover:text-white transition-all shadow-sm">
              <Navigation className="w-7 h-7" />
            </div>

            <div className="text-xs font-mono font-bold text-sky-600 uppercase tracking-wider mb-1">
              Peran 1
            </div>
            <h3 className="text-xl font-black font-heading text-slate-900 mb-2">
              Saya Peserta / Rider
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Login dengan nomor BIB dan PIN untuk mulai memancarkan GPS live tracking, mode AMOLED layar hitam hemat baterai, dan tombol SOS.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-sky-600 group-hover:translate-x-1 transition-transform">
            <span>Mulai Gowes</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>

        {/* Role 2: Spectator */}
        <div
          onClick={() => onSelectRole('spectator')}
          className="glass-card p-6 rounded-3xl cursor-pointer group hover:border-emerald-500 hover:shadow-lg flex flex-col justify-between transition-all duration-300 active:scale-98"
        >
          <div>
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mb-5 group-hover:scale-110 group-hover:bg-emerald-600 group-hover:text-white transition-all shadow-sm">
              <Eye className="w-7 h-7" />
            </div>

            <div className="text-xs font-mono font-bold text-emerald-600 uppercase tracking-wider mb-1">
              Peran 2
            </div>
            <h3 className="text-xl font-black font-heading text-slate-900 mb-2">
              Saya Penonton
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Tonton live map pergerakan {totalRiders} rider secara real-time, pantau leaderboard urutan terdepan, profil elevasi, dan peringatan darurat.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-emerald-600 group-hover:translate-x-1 transition-transform">
            <span>Buka Live Map</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>

        {/* Role 3: Admin */}
        <div
          onClick={() => onSelectRole('admin')}
          className="glass-card p-6 rounded-3xl cursor-pointer group hover:border-amber-500 hover:shadow-lg flex flex-col justify-between transition-all duration-300 active:scale-98"
        >
          <div>
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 mb-5 group-hover:scale-110 group-hover:bg-amber-500 group-hover:text-slate-950 transition-all shadow-sm">
              <Shield className="w-7 h-7" />
            </div>

            <div className="text-xs font-mono font-bold text-amber-600 uppercase tracking-wider mb-1">
              Peran 3
            </div>
            <h3 className="text-xl font-black font-heading text-slate-900 mb-2">
              Panitia / Admin
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Upload rute GPX, kelola master 30 BIB peserta, jalankan multi-bot simulator untuk uji coba, dan ekspor riwayat perjalanan.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-amber-600 group-hover:translate-x-1 transition-transform">
            <span>Login PIN Admin</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>
      </div>

      <div className="mt-12 text-center text-xs text-slate-400 font-mono">
        CycloTrack v1.0 • Offline-First GPS Engine • VPS Ready
      </div>
    </div>
  );
}
