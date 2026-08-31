import React, { useState } from 'react';
import { X, Copy, Check, QrCode, Share2 } from 'lucide-react';

export default function ShareQrModal({ isOpen, onClose }) {
  const [copied, setCopied] = useState(false);
  if (!isOpen) return null;

  const currentUrl = window.location.href;
  const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(currentUrl)}&bgcolor=ffffff&color=0284c7`;

  const handleCopy = () => {
    navigator.clipboard.writeText(currentUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = () => {
    if (navigator.share) {
      navigator.share({
        title: 'CycloTrack — Live GPS Tracking',
        text: 'Pantau posisi live peserta gowes CycloTrack di peta real-time!',
        url: currentUrl
      }).catch(() => {});
    } else {
      handleCopy();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white border border-slate-200 max-w-sm w-full p-6 rounded-3xl text-center shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-2"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-12 h-12 bg-sky-50 border border-sky-200 rounded-2xl flex items-center justify-center mx-auto mb-3 text-sky-600">
          <QrCode className="w-6 h-6" />
        </div>

        <h3 className="text-lg font-black font-heading text-slate-900">
          Bagikan Live Tracking
        </h3>
        <p className="text-xs text-slate-500 mt-1 mb-4">
          Scan QR code ini di smartphone penonton / keluarga rider
        </p>

        {/* QR Code Image */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 inline-block mb-4 shadow-inner">
          <img
            src={qrApiUrl}
            alt="CycloTrack QR Code"
            className="w-48 h-48 mx-auto rounded-lg"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          <button
            onClick={handleCopy}
            className="flex-1 py-3 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl border border-slate-300 flex items-center justify-center gap-1.5 transition-all"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-600" />}
            <span>{copied ? 'Tersalin!' : 'Salin Tautan'}</span>
          </button>

          <button
            onClick={handleNativeShare}
            className="flex-1 py-3 px-3 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-sm"
          >
            <Share2 className="w-4 h-4" />
            <span>Bagikan</span>
          </button>
        </div>
      </div>
    </div>
  );
}
