import React, { useState } from 'react';
import { Upload, CheckCircle2, RefreshCw, MapPin, Mountain, ArrowRight } from 'lucide-react';

export default function GpxUploader({ activeEvent, onRouteUpdated }) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [uploadError, setUploadError] = useState('');

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadSuccess('');
    setUploadError('');

    const formData = new FormData();
    formData.append('gpxFile', file);
    formData.append('name', file.name.replace('.gpx', ''));

    try {
      const res = await fetch('/api/event/route', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah file GPX');

      setUploadSuccess('Rute GPX baru berhasil diunggah dan disiarkan ke semua HP!');
      if (onRouteUpdated) onRouteUpdated(data.routeData);
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleResetPreset = async () => {
    setIsUploading(true);
    setUploadSuccess('');
    setUploadError('');

    try {
      const res = await fetch('/api/event/preset-route', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal reset rute');

      setUploadSuccess('Rute berhasil direset ke Preset 45K Endurance Challenge');
      if (onRouteUpdated) onRouteUpdated(data.routeData);
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-6">
      <div>
        <h3 className="text-lg font-black font-heading text-slate-900">
          Manajemen Rute GPX Resmi
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Unggah file rute .gpx (dari Strava, Garmin, atau Komoot) untuk disinkronkan secara otomatis ke seluruh perangkat.
        </p>
      </div>

      {uploadSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{uploadSuccess}</span>
        </div>
      )}

      {uploadError && (
        <div className="p-3.5 bg-red-50 border border-red-300 rounded-xl text-red-700 text-xs">
          {uploadError}
        </div>
      )}

      {/* Drag & Drop Upload Zone */}
      <div className="border-2 border-dashed border-slate-300 hover:border-sky-500 rounded-2xl p-8 text-center transition-colors relative bg-slate-50">
        <input
          type="file"
          accept=".gpx"
          onChange={handleFileUpload}
          disabled={isUploading}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <div className="w-12 h-12 bg-sky-50 border border-sky-200 rounded-2xl flex items-center justify-center mx-auto mb-3 text-sky-600 shadow-sm">
          <Upload className="w-6 h-6" />
        </div>
        <div className="text-sm font-bold text-slate-800 font-heading">
          {isUploading ? 'Memproses File GPX...' : 'Klik atau Tarik File .GPX ke Sini'}
        </div>
        <div className="text-xs text-slate-500 mt-1">
          Format didukung: Standard GPX 1.1 (Track & Waypoints)
        </div>
      </div>

      {/* Preset Route Button */}
      <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
        <div>
          <div className="text-xs font-bold text-slate-800 font-heading">
            Gunakan Preset Rute Bawaan
          </div>
          <div className="text-[11px] text-slate-500">
            CycloTrack 45K Endurance Challenge (Rute Loop 45 km + Elevasi 780m)
          </div>
        </div>
        <button
          onClick={handleResetPreset}
          disabled={isUploading}
          className="py-2 px-3 bg-white hover:bg-slate-100 text-sky-700 border border-sky-300 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all active:scale-95 shadow-2xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Muat Preset</span>
        </button>
      </div>
    </div>
  );
}
