import React from 'react';
import { X, Navigation, Phone, Clock, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';

export default function RiderDetailModal({ rider, onClose, onFocusMap }) {
  if (!rider) return null;

  const isSOS = Boolean(rider.isSOS);
  const lastSeenStr = rider.lastSeen ? new Date(rider.lastSeen).toLocaleTimeString('id-ID') : '-';
  const checkpoints = rider.checkpointsPassed || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white border border-slate-200 max-w-md w-full p-6 rounded-3xl shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-2"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center font-black font-heading text-xl text-slate-900 shadow-md border border-black/10"
            style={{ backgroundColor: isSOS ? '#ef4444' : (rider.color || '#38bdf8') }}
          >
            #{rider.bib || '-'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-black font-heading text-slate-900">{rider.name}</h3>
              {isSOS && (
                <span className="px-2 py-0.5 bg-red-600 text-white font-bold text-[10px] rounded-full animate-pulse">
                  SOS DARURAT
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 font-mono">
              Status: <span className="text-sky-600 font-semibold capitalize">{rider.status || 'Aktif'}</span>
            </div>
          </div>
        </div>

        {/* SOS Alert Banner */}
        {isSOS && (
          <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-red-700 text-xs flex items-center gap-2 mb-4 animate-pulse">
            <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
            <span>Peserta ini membutuhkan bantuan darurat atau penanganan medis!</span>
          </div>
        )}

        {/* Offcourse Banner */}
        {rider.isOffCourse && !isSOS && (
          <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-800 text-xs flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <span>Peserta keluar dari jalur rute resmi (&gt;200 meter).</span>
          </div>
        )}

        {/* Telemetry Stats Grid */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="text-xs text-slate-500 font-medium">Kecepatan</div>
            <div className="text-xl font-bold font-mono text-sky-700">
              {(rider.speed || 0).toFixed(1)} <span className="text-xs font-normal text-slate-500">km/h</span>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="text-xs text-slate-500 font-medium">Jarak Tempuh</div>
            <div className="text-xl font-bold font-mono text-emerald-700">
              {(rider.distanceTraveled || 0).toFixed(1)} <span className="text-xs font-normal text-slate-500">km</span>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="text-xs text-slate-500 font-medium">Elevasi Terkini</div>
            <div className="text-xl font-bold font-mono text-slate-800">
              {Math.round(rider.ele || 0)} <span className="text-xs font-normal text-slate-500">mdpl</span>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="text-xs text-slate-500 font-medium">Update Terakhir</div>
            <div className="text-sm font-bold font-mono text-slate-700 mt-1">
              {lastSeenStr}
            </div>
          </div>
        </div>

        {/* Checkpoint Passed History */}
        <div className="mb-6">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2 font-heading">
            Riwayat Checkpoint Terlewati
          </div>
          {Object.keys(checkpoints).length === 0 ? (
            <div className="text-xs text-slate-400 italic p-3 bg-slate-50 border border-slate-100 rounded-xl text-center">
              Belum ada checkpoint yang dilewati
            </div>
          ) : (
            <div className="space-y-1.5 max-h-32 overflow-y-auto">
              {Object.entries(checkpoints).map(([cpName, time]) => (
                <div key={cpName} className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono">
                  <div className="flex items-center gap-1.5 text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span className="text-slate-800 font-semibold">{cpName}</span>
                  </div>
                  <span className="text-slate-500">{time}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          {rider.emergencyPhone && (
            <a
              href={`tel:${rider.emergencyPhone}`}
              className="py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl flex items-center justify-center gap-2 border border-slate-300 transition-all"
            >
              <Phone className="w-4 h-4 text-emerald-600" />
              <span>Hubungi Kontak</span>
            </a>
          )}

          <button
            onClick={() => {
              onFocusMap(rider.id);
              onClose();
            }}
            className="flex-1 py-3 px-4 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
          >
            <Navigation className="w-4 h-4" />
            <span>Fokuskan ke Peta</span>
          </button>
        </div>
      </div>
    </div>
  );
}
