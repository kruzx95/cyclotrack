import React, { useState } from 'react';
import { Download, Trash2, Key, CheckCircle2, AlertTriangle, ShieldCheck, FileSpreadsheet } from 'lucide-react';
import { exportRaceResultsToCSV } from '../../utils/csvExport';

export default function ReplayEngine({ activeEvent, onClearLogs, participants = [], riders = {} }) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinMessage, setPinMessage] = useState('');
  const [pinError, setPinError] = useState('');
  const [isUpdatingPin, setIsUpdatingPin] = useState(false);

  const handleExportCsv = () => {
    exportRaceResultsToCSV({
      eventName: activeEvent?.name || 'CycloTrack_Event',
      riders,
      participants
    });
  };

  const handleExportJson = () => {
    const eventId = activeEvent?.id || 'default_event';
    window.open(`/api/event/export/${eventId}`, '_blank');
  };

  const handleClearLogs = async () => {
    if (!confirm('Yakin ingin membersihkan seluruh log pergerakan GPS rider? Posisi peta akan di-reset.')) return;
    try {
      const res = await fetch('/api/event/history/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: activeEvent?.id })
      });
      if (res.ok) {
        alert('Log pergerakan peserta berhasil dibersihkan.');
        if (onClearLogs) onClearLogs();
      }
    } catch (err) {
      console.error('Clear log error:', err);
    }
  };

  const handleUpdatePin = async (e) => {
    e.preventDefault();
    setPinMessage('');
    setPinError('');
    setIsUpdatingPin(true);

    try {
      const res = await fetch('/api/auth/admin-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPin, newPin })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah PIN');

      setPinMessage('PIN Admin berhasil diperbarui!');
      setCurrentPin('');
      setNewPin('');
    } catch (err) {
      setPinError(err.message);
    } finally {
      setIsUpdatingPin(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Export & Reset Section */}
      <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-4">
        <h3 className="text-lg font-black font-heading text-slate-900">
          Penyimpanan & Ekspor Data Event
        </h3>
        <p className="text-xs text-slate-500">
          Unduh riwayat pergerakan seluruh rider ke file JSON atau bersihkan log untuk memulai balapan/touring baru.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <button
            onClick={handleExportCsv}
            className="py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ekspor Hasil Lomba (.CSV / Excel)</span>
          </button>

          <button
            onClick={handleExportJson}
            className="py-3 px-4 bg-slate-50 hover:bg-slate-100 text-sky-700 border border-sky-300 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shadow-2xs"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor Log JSON</span>
          </button>

          <button
            onClick={handleClearLogs}
            className="py-3 px-4 bg-white hover:bg-red-50 text-red-600 border border-red-300 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shadow-2xs"
          >
            <Trash2 className="w-4 h-4" />
            <span>Bersihkan Log Posisi GPS</span>
          </button>
        </div>
      </div>

      {/* Security: Change Admin PIN */}
      <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Key className="w-5 h-5 text-amber-600" />
          <h3 className="text-lg font-black font-heading text-slate-900">
            Keamanan & Ubah PIN Admin
          </h3>
        </div>
        <p className="text-xs text-slate-500">
          Ubah PIN akses panel panitia / admin untuk mencegah perubahan rute atau data peserta tanpa izin.
        </p>

        {pinMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{pinMessage}</span>
          </div>
        )}

        {pinError && (
          <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-red-700 text-xs">
            {pinError}
          </div>
        )}

        <form onSubmit={handleUpdatePin} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="password"
            placeholder="PIN Lama (Default: 1234)"
            value={currentPin}
            onChange={(e) => setCurrentPin(e.target.value)}
            required
            className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs text-slate-900"
          />
          <input
            type="password"
            placeholder="PIN Baru (Min. 4 digit)"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            required
            className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs text-slate-900"
          />
          <button
            type="submit"
            disabled={isUpdatingPin}
            className="py-2.5 px-4 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-sm active:scale-95"
          >
            {isUpdatingPin ? 'Memperbarui...' : 'Simpan PIN Baru'}
          </button>
        </form>
      </div>
    </div>
  );
}
