import React, { useState, useEffect } from 'react';
import { Users, Plus, Trash2, Copy, Check, Sparkles, RefreshCw, AlertTriangle } from 'lucide-react';

export default function MasterParticipants({ activeEvent, onParticipantsUpdated }) {
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState('');

  // Form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newBib, setNewBib] = useState('');
  const [newName, setNewName] = useState('');
  const [newPin, setNewPin] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newColor, setNewColor] = useState('#0284c7');

  const fetchParticipants = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/participants?eventId=${activeEvent?.id || 'default_event'}`);
      const data = await res.json();
      setParticipants(data || []);
    } catch (err) {
      console.error('Fetch participants error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParticipants();
  }, [activeEvent]);

  // One-click generate 30 riders (BIB 101-130)
  const handleGenerate30 = async () => {
    if (!confirm('Buat 30 peserta resmi (BIB 101 s/d 130)? Data peserta lama akan diperbarui.')) return;
    setLoading(true);
    try {
      const res = await fetch('/api/participants/generate-30', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: activeEvent?.id })
      });
      const data = await res.json();
      setMessage(data.message);
      fetchParticipants();
      if (onParticipantsUpdated) onParticipantsUpdated();
    } catch (err) {
      console.error('Generate error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Copy WhatsApp format
  const handleCopyWhatsAppFormat = () => {
    if (participants.length === 0) return;

    let text = `🚴 *DAFTAR KREDENSIAL LOGIN RIDER CYCLOTRACK*\n` +
      `Event: *${activeEvent?.name || 'CycloTrack'}*\n\n` +
      `Buka Web: *${window.location.origin}*\n` +
      `Pilih: *"Saya Peserta"*\n\n` +
      `--------------------------------\n`;

    participants.forEach((p, idx) => {
      text += `${idx + 1}. *BIB ${p.bib}* — ${p.name}\n   PIN: \`${p.pin}\`\n`;
    });

    text += `--------------------------------\n` +
      `⚠️ *Catatan:* Masukkan nomor BIB dan PIN masing-masing untuk memulai Live Tracking GPS.`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // Add Single Participant
  const handleAddParticipant = async (e) => {
    e.preventDefault();
    if (!newBib || !newName) return;

    try {
      const res = await fetch('/api/participants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bib: newBib.trim(),
          name: newName.trim(),
          pin: newPin ? newPin.trim() : newBib.trim(),
          color: newColor,
          emergency_phone: newPhone.trim(),
          eventId: activeEvent?.id
        })
      });
      const data = await res.json();
      if (res.ok) {
        setNewBib('');
        setNewName('');
        setNewPin('');
        setNewPhone('');
        setShowAddForm(false);
        fetchParticipants();
        if (onParticipantsUpdated) onParticipantsUpdated();
      }
    } catch (err) {
      console.error('Add error:', err);
    }
  };

  // Delete single participant
  const handleDelete = async (id) => {
    if (!confirm('Hapus peserta ini?')) return;
    try {
      await fetch(`/api/participants/${id}?eventId=${activeEvent?.id}`, { method: 'DELETE' });
      fetchParticipants();
      if (onParticipantsUpdated) onParticipantsUpdated();
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  // Clear all
  const handleClearAll = async () => {
    if (!confirm('Yakin ingin membersihkan seluruh data peserta?')) return;
    try {
      await fetch('/api/participants/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: activeEvent?.id })
      });
      fetchParticipants();
      if (onParticipantsUpdated) onParticipantsUpdated();
    } catch (err) {
      console.error('Clear error:', err);
    }
  };

  return (
    <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-600" />
            <h3 className="text-lg font-black font-heading text-slate-900">
              Master Peserta Resmi ({participants.length} Rider)
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Kelola nomor dada (BIB), nama, dan PIN login peserta gowes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Generate 30 Button */}
          <button
            onClick={handleGenerate30}
            disabled={loading}
            className="py-2 px-3 bg-gradient-to-r from-sky-600 to-emerald-600 hover:from-sky-700 hover:to-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-sm active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate 30 BIB (101–130)</span>
          </button>

          {/* Copy WA Format */}
          <button
            onClick={handleCopyWhatsAppFormat}
            disabled={participants.length === 0}
            className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-sky-600" />}
            <span>{copied ? 'Tersalin!' : 'Salin Format WA'}</span>
          </button>

          {/* Add Rider toggle */}
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-sky-600 border border-slate-300 text-xs font-semibold rounded-xl flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah</span>
          </button>
        </div>
      </div>

      {message && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-800 text-xs">
          {message}
        </div>
      )}

      {/* Add Rider Form */}
      {showAddForm && (
        <form onSubmit={handleAddParticipant} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
          <div className="text-xs font-bold text-slate-800 font-heading">Tambah Peserta Manual</div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              type="text"
              placeholder="Nomor BIB (e.g. 131)"
              value={newBib}
              onChange={(e) => setNewBib(e.target.value)}
              required
              className="bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
            />
            <input
              type="text"
              placeholder="Nama Rider"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
              className="bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
            />
            <input
              type="text"
              placeholder="PIN Login (Opsional)"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              className="bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
            />
            <div className="flex gap-2">
              <input
                type="color"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                className="w-10 h-9 bg-white border border-slate-300 rounded-xl cursor-pointer p-0.5"
              />
              <button
                type="submit"
                className="flex-1 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-xl"
              >
                Simpan
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Participants Table List */}
      <div className="overflow-x-auto max-h-96 overflow-y-auto border border-slate-200 rounded-xl shadow-inner">
        <table className="w-full text-left text-xs font-mono">
          <thead className="bg-slate-50 text-slate-600 sticky top-0 uppercase text-[10px] tracking-wider border-b border-slate-200">
            <tr>
              <th className="p-3">BIB</th>
              <th className="p-3">Nama Rider</th>
              <th className="p-3">PIN Login</th>
              <th className="p-3">Warna Marker</th>
              <th className="p-3">No. Kontak</th>
              <th className="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {participants.length === 0 ? (
              <tr>
                <td colSpan="6" className="p-6 text-center text-slate-400 italic">
                  Belum ada peserta. Klik "Generate 30 BIB" untuk membuat sampel 30 rider instan.
                </td>
              </tr>
            ) : (
              participants.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-3 font-bold text-sky-700">#{p.bib}</td>
                  <td className="p-3 font-sans font-semibold text-slate-900">{p.name}</td>
                  <td className="p-3 text-slate-500">{p.pin}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: p.color }} />
                      <span className="text-[10px] text-slate-500">{p.color}</span>
                    </div>
                  </td>
                  <td className="p-3 text-slate-500">{p.emergency_phone || '-'}</td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => handleDelete(p.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 transition-colors"
                      title="Hapus Peserta"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {participants.length > 0 && (
        <div className="flex justify-end">
          <button
            onClick={handleClearAll}
            className="text-xs text-red-600 hover:text-red-700 flex items-center gap-1 font-semibold transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Bersihkan Seluruh Peserta</span>
          </button>
        </div>
      )}
    </div>
  );
}
