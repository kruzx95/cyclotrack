import React from 'react';
import { Activity, ShieldCheck, Eye, Navigation, Wifi, WifiOff } from 'lucide-react';

export default function Navbar({ currentRole, onRoleChange, isWsConnected }) {
  return (
    <header className="h-14 bg-white/90 backdrop-blur-md border-b border-slate-200/90 px-4 flex items-center justify-between z-30 shrink-0 shadow-sm">
      {/* Brand */}
      <div
        onClick={() => onRoleChange('gate')}
        className="flex items-center gap-2.5 cursor-pointer group"
      >
        <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-sky-600 to-teal-500 p-0.5 shadow-sm group-hover:scale-105 transition-transform">
          <div className="w-full h-full bg-white rounded-[6px] flex items-center justify-center text-sky-600 font-bold text-sm">
            🚴
          </div>
        </div>
        <span className="font-heading font-black text-base tracking-tight text-slate-900 group-hover:text-sky-600 transition-colors">
          CYCLO<span className="text-sky-600">TRACK</span>
        </span>
      </div>

      {/* Role Navigation Pills */}
      <div className="flex items-center gap-2">
        {currentRole !== 'gate' && (
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-heading font-semibold">
            <button
              onClick={() => onRoleChange('spectator')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all ${
                currentRole === 'spectator'
                  ? 'bg-sky-600 text-white font-bold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Penonton</span>
            </button>

            <button
              onClick={() => onRoleChange('rider')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all ${
                currentRole === 'rider'
                  ? 'bg-emerald-600 text-white font-bold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Navigation className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Peserta</span>
            </button>

            <button
              onClick={() => onRoleChange('admin')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all ${
                currentRole === 'admin'
                  ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Admin</span>
            </button>
          </div>
        )}

        {/* Live WS Status Indicator */}
        <div
          title={isWsConnected ? 'WebSocket Terhubung (Live)' : 'WebSocket Terputus (Mencoba Menyambung...)'}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-mono border ${
            isWsConnected
              ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
              : 'bg-amber-50 border-amber-300 text-amber-700 animate-pulse'
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${isWsConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          <span className="hidden md:inline">{isWsConnected ? 'SERVER LIVE' : 'CONNECTING...'}</span>
        </div>
      </div>
    </header>
  );
}
