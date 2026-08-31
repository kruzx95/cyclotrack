// CycloTrack CSV / Excel Race Results Exporter

export function exportRaceResultsToCSV({ eventName = 'CycloTrack', riders = {}, participants = [] }) {
  const riderList = Object.values(riders);

  // Combine participant records with live rider telemetry if available
  const combined = (participants.length > 0 ? participants : riderList).map((p, idx) => {
    const live = riderList.find(r => String(r.id) === String(p.id) || String(r.bib) === String(p.bib)) || p;
    return {
      bib: live.bib || p.bib || idx + 101,
      name: live.name || p.name || `Rider #${live.bib || idx + 101}`,
      category: p.category || 'Open Men',
      phone: live.emergencyPhone || p.emergencyPhone || '-',
      status: (live.status || p.status || 'Active').toUpperCase(),
      isSOS: Boolean(live.isSOS),
      isOffCourse: Boolean(live.isOffCourse),
      speed: live.speed ? Number(live.speed).toFixed(1) : '0.0',
      distanceTraveled: live.distanceTraveled ? Number(live.distanceTraveled).toFixed(2) : '0.00',
      ele: live.ele ? Math.round(live.ele) : '0',
      batteryLevel: live.batteryLevel != null ? `${live.batteryLevel}%` : '-',
      lastSeen: live.lastSeen ? new Date(live.lastSeen).toLocaleString('id-ID') : '-'
    };
  });

  // Sort: SOS first, Finished first, then distance traveled DESC, then BIB ASC
  combined.sort((a, b) => {
    if (a.isSOS && !b.isSOS) return -1;
    if (!a.isSOS && b.isSOS) return 1;
    if (a.status === 'FINISHED' && b.status !== 'FINISHED') return -1;
    if (a.status !== 'FINISHED' && b.status === 'FINISHED') return 1;
    const distA = parseFloat(a.distanceTraveled) || 0;
    const distB = parseFloat(b.distanceTraveled) || 0;
    if (distB !== distA) return distB - distA;
    return (parseInt(a.bib) || 999) - (parseInt(b.bib) || 999);
  });

  // Build CSV Rows
  const headers = [
    'Peringkat',
    'Nomor BIB',
    'Nama Lengkap Peserta',
    'Kategori',
    'Status Balap',
    'Total Jarak (km)',
    'Kecepatan Terkini (km/h)',
    'Elevasi Terkini (m)',
    'Status Darurat SOS',
    'Keluar Rute',
    'Sisa Baterai HP',
    'Kontak Darurat',
    'Waktu Terakhir Aktif'
  ];

  const escapeCSV = (val) => {
    const s = String(val ?? '').replace(/"/g, '""');
    return `"${s}"`;
  };

  const rows = combined.map((r, i) => [
    i + 1,
    r.bib,
    r.name,
    r.category,
    r.status,
    r.distanceTraveled,
    r.speed,
    r.ele,
    r.isSOS ? '🚨 SOS AKTIF' : 'NORMAL',
    r.isOffCourse ? '⚠️ YA (>200m)' : 'TIDAK',
    r.batteryLevel,
    r.phone,
    r.lastSeen
  ].map(escapeCSV).join(','));

  const csvContent = '\uFEFF' + [headers.map(escapeCSV).join(','), ...rows].join('\r\n');

  // Trigger browser download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const sanitizedEvent = eventName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const timestamp = new Date().toISOString().slice(0, 10);
  link.setAttribute('href', url);
  link.setAttribute('download', `CycloTrack_Hasil_${sanitizedEvent}_${timestamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
