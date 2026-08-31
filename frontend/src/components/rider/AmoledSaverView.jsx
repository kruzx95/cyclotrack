import React from 'react';
import { Eye, ShieldAlert, Wifi, WifiOff, Sun, Navigation } from 'lucide-react';
import SOSButton from './SOSButton';

export default function AmoledSaverView({
  rider,
  telemetry,
  isOnline,
  isSOS,
  onTriggerSOS,
  onExitSaver
}) {
  const { speed = 0, distanceTraveled = 0, ele = 0, accuracy = 0, distanceToFinish = 0 } = telemetry || {};

  return (
    <div className="fixed inset-0 z-50 bg-black text-white flex flex-col justify-between p-6 select-none">
      {/* Top Status Bar (Low Brightness) */}
      <div className="flex items-center justify-between text-neutral-500 text-xs font-mono border-b border-neutral-900 pb-3">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: rider?.color || '#00f2fe' }} />
          <span className="font-bold text-neutral-300 font-heading text-sm">BIB {rider?.bib}</span>
          <span className="text-neutral-500 truncate max-w-[120px]">{rider?.name}</span>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1">
            {isOnline ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
            )}
            <span className="text-[10px]">{isOnline ? 'LIVE' : 'OFFLINE'}</span>
          </div>
          <button
            onClick={onExitSaver}
            className="flex items-center gap-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 py-1 px-2.5 rounded-lg border border-neutral-800 text-[11px] transition-all"
          >
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            <span>Keluar Mode Layar Gelap</span>
          </button>
        </div>
      </div>

      {/* Main Large HUD Dashboard */}
      <div className="flex-1 flex flex-col items-center justify-center my-auto py-4">
        {/* Speed */}
        <div className="text-center mb-6">
          <div className="text-[76px] sm:text-[96px] font-black font-mono tracking-tighter text-cyan-400 leading-none">
            {speed.toFixed(1)}
          </div>
          <div className="text-xs uppercase tracking-widest text-neutral-500 font-heading font-semibold mt-1">
            Kecepatan (KM / JAM)
          </div>
        </div>

        {/* 2-Column Core Stats */}
        <div className="grid grid-cols-2 gap-6 w-full max-w-sm border-t border-b border-neutral-900 py-6 text-center">
          <div>
            <div className="text-3xl font-bold font-mono text-emerald-400">
              {distanceTraveled.toFixed(1)}
            </div>
            <div className="text-[10px] uppercase text-neutral-500 font-heading mt-0.5">
              Jarak Ditempuh (KM)
            </div>
          </div>
          <div>
            <div className="text-3xl font-bold font-mono text-cyan-300">
              {distanceToFinish.toFixed(1)}
            </div>
            <div className="text-[10px] uppercase text-neutral-500 font-heading mt-0.5">
              Sisa ke Finish (KM)
            </div>
          </div>
        </div>

        {/* Secondary Info */}
        <div className="flex items-center justify-center gap-8 mt-6 text-neutral-400 text-xs font-mono">
          <div>⛰️ {Math.round(ele)} mdpl</div>
          <div>🎯 Akurasi GPS: ±{Math.round(accuracy)}m</div>
        </div>
      </div>

      {/* Bottom Emergency SOS Trigger */}
      <div className="w-full max-w-sm mx-auto pt-2">
        <SOSButton
          rider={rider}
          currentCoord={{ lat: telemetry?.lat, lon: telemetry?.lon }}
          onTriggerSOS={onTriggerSOS}
          isSOS={isSOS}
        />
        <div className="text-center text-[10px] text-neutral-600 mt-2">
          Mode AMOLED aktif untuk menghemat daya baterai perjalanan jarak jauh. Layar tetap terjaga (WakeLock ON).
        </div>
      </div>
    </div>
  );
}
