import React, { useState, useEffect } from 'react';
import { WifiOff } from 'lucide-react';

export default function OfflineBanner() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="bg-amber-600 text-slate-950 px-4 py-2 text-xs font-bold font-heading flex items-center justify-center gap-2 z-50 shrink-0 shadow-lg">
      <WifiOff className="w-4 h-4 animate-bounce" />
      <span>
        JARINGAN INTERNET TERPUTUS (BLANK SPOT) — Mode Offline Aktif. Titik GPS disimpan otomatis di memori HP.
      </span>
    </div>
  );
}
