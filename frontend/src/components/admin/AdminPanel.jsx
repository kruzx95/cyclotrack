import React, { useState } from 'react';
import { 
  ShieldCheck, Map, Users, Bot, Settings, ArrowLeft, 
  KeyRound, Lock, AlertCircle, LogOut 
} from 'lucide-react';
import GpxUploader from './GpxUploader';
import MasterParticipants from './MasterParticipants';
import MultiRiderSimulator from './MultiRiderSimulator';
import ReplayEngine from './ReplayEngine';

export default function AdminPanel({
  routeData,
  activeEvent,
  participants = [],
  riders = {},
  simulation,
  onRouteUpdated,
  onParticipantsUpdated,
  onClearLogs,
  onBackToGate,
  onViewAsSpectator,
  wsClient
}) {
  const [isAdminAuth, setIsAdminAuth] = useState(() => {
    return sessionStorage.getItem('cyclotrack_admin_logged') === 'true';
  });
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [activeTab, setActiveTab] = useState('participants'); // 'route', 'participants', 'simulator', 'settings'

  // Admin PIN verification
  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setIsVerifying(true);

    try {
      const res = await fetch('/api/auth/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'PIN Admin salah');

      setIsAdminAuth(true);
      sessionStorage.setItem('cyclotrack_admin_logged', 'true');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleAdminLogout = () => {
    setIsAdminAuth(false);
    sessionStorage.removeItem('cyclotrack_admin_logged');
    if (onBackToGate) onBackToGate();
  };

  // If Not Authenticated -> Show Admin PIN Modal
  if (!isAdminAuth) {
    return (
      <div className="min-h-full flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 max-w-md w-full p-8 rounded-3xl shadow-xl">
          <button
            onClick={onBackToGate}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-sky-600 mb-6 transition-colors font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Pilih Peran</span>
          </button>

          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-center mx-auto mb-3 text-amber-600 shadow-sm">
              <Lock className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-black font-heading tracking-tight text-slate-900">
              Akses Panel Panitia / Admin
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Masukkan PIN keamanan admin untuk mengelola rute dan peserta
            </p>
          </div>

          {authError && (
            <div className="mb-6 p-3 bg-red-50 border border-red-300 rounded-xl text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5 font-heading">
                PIN Admin
              </label>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Default: 1234"
                required
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-slate-900 font-mono text-center text-xl tracking-widest focus:outline-none focus:border-amber-500 focus:bg-white transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={isVerifying}
              className="w-full py-4 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black font-heading text-base rounded-xl shadow-md transition-all active:scale-98 mt-2"
            >
              {isVerifying ? 'Memverifikasi...' : 'BUKA PANEL PANITIA'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 max-w-5xl mx-auto space-y-6 pb-24">
      {/* Top Header */}
      <div className="bg-white border border-slate-200 p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shadow-sm">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-base font-bold text-slate-900 font-heading">
              Panel Kontrol Panitia & Admin
            </div>
            <div className="text-xs text-slate-500 font-mono">
              Event: {activeEvent?.name || 'CycloTrack'} • {participants.length} Rider Terdaftar
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onViewAsSpectator}
            className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition-all"
          >
            Lihat Sebagai Penonton
          </button>
          <button
            onClick={handleAdminLogout}
            className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs transition-all"
            title="Keluar Admin"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none font-heading font-semibold text-xs">
        {[
          { id: 'participants', label: '👥 Master Peserta (30 BIB)', count: participants.length },
          { id: 'simulator', label: '🤖 Simulator Multi-Rider' },
          { id: 'route', label: '🗺️ Rute GPX Resmi' },
          { id: 'settings', label: '💾 Ekspor & PIN' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`py-2.5 px-4 rounded-xl whitespace-nowrap transition-all flex items-center gap-2 ${
              activeTab === tab.id
                ? 'bg-amber-500 text-slate-950 font-bold shadow-md'
                : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
            }`}
          >
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Panels */}
      {activeTab === 'participants' && (
        <MasterParticipants
          activeEvent={activeEvent}
          onParticipantsUpdated={onParticipantsUpdated}
        />
      )}

      {activeTab === 'simulator' && (
        <MultiRiderSimulator
          simulation={simulation}
        />
      )}

      {activeTab === 'route' && (
        <GpxUploader
          activeEvent={activeEvent}
          onRouteUpdated={onRouteUpdated}
        />
      )}

      {activeTab === 'settings' && (
        <ReplayEngine
          activeEvent={activeEvent}
          onClearLogs={onClearLogs}
          participants={participants}
          riders={riders}
        />
      )}
    </div>
  );
}
