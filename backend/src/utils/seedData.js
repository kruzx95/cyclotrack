import { calculateDistanceKm } from './haversine.js';

// Vibrant High-Contrast Colors for 30 Distinct Riders
const RIDER_COLORS = [
  '#ef4444', // 101: Coral Red
  '#f97316', // 102: Bright Orange
  '#f59e0b', // 103: Amber Gold
  '#10b981', // 104: Emerald Green
  '#06b6d4', // 105: Bright Cyan
  '#8b5cf6', // 106: Royal Violet
  '#ec4899', // 107: Vivid Pink
  '#6366f1', // 108: Indigo
  '#14b8a6', // 109: Teal
  '#84cc16', // 110: Lime Green
  '#d946ef', // 111: Fuchsia
  '#ea580c', // 112: Flame Orange
  '#059669', // 113: Forest Green
  '#a855f7', // 114: Purple
  '#f43f5e', // 115: Rose
  '#0284c7', // 116: Sky Blue
  '#e11d48', // 117: Ruby Crimson
  '#eab308', // 118: Warm Yellow
  '#047857', // 119: Dark Jade
  '#7c3aed', // 120: Deep Violet
  '#db2777', // 121: Deep Rose
  '#ca8a04', // 122: Ochre
  '#16a34a', // 123: Kelly Green
  '#2563eb', // 124: Cobalt Blue
  '#9333ea', // 125: Rich Purple
  '#c026d3', // 126: Magenta
  '#d97706', // 127: Amber
  '#0891b2', // 128: Dark Cyan
  '#4f46e5', // 129: Deep Indigo
  '#be123c'  // 130: Dark Crimson
];

const SAMPLE_NAMES = [
  'Budi Santoso', 'Dimas Pratama', 'Reza Kurniawan', 'Agus Setiawan', 'Fajar Ramadhan',
  'Bayu Nugroho', 'Eko Prasetyo', 'Hendra Wijaya', 'Irfan Maulana', 'Joko Susilo',
  'Krisna Yudha', 'Lukman Hakim', 'M. Rizky', 'Nanda Aditya', 'Oki Firmansyah',
  'Panji Gumilang', 'Qomarudin', 'Rian Hidayat', 'Satria Wibawa', 'Taufik Hidayat',
  'Umar Faruq', 'Vicky Anggara', 'Wahyu Hidayat', 'Yayan Ruhian', 'Zainal Abidin',
  'Andi Wijaya', 'Bambang Pamungkas', 'Candra Darusman', 'Doni Tata', 'Erik Estrada'
];

/**
 * Generate 30 Default Participants (BIB 101 - 130) with Unique Colors
 */
export function generateDefault30Participants(eventId = 'default_event') {
  const participants = [];
  for (let i = 0; i < 30; i++) {
    const bibNumber = 101 + i;
    participants.push({
      id: `rider_${bibNumber}`,
      event_id: eventId,
      bib: `${bibNumber}`,
      name: SAMPLE_NAMES[i] || `Rider ${bibNumber}`,
      pin: `${bibNumber}`, // Default PIN matches BIB for easy distribution
      color: RIDER_COLORS[i % RIDER_COLORS.length],
      emergency_phone: `+62812345678${(i + 1).toString().padStart(2, '0')}`
    });
  }
  return participants;
}

/**
 * Generate a realistic 45 km Long-Distance Scenic Route (Loop with climbs and descents)
 */
export function generateDefaultRouteData() {
  const centerLat = -7.6800;
  const centerLon = 110.4200;
  const trackPoints = [];
  const pointCount = 350; // High resolution track
  const routeRadiusKm = 10;

  // Generate an organic cycling loop with twists and elevation
  for (let i = 0; i < pointCount; i++) {
    const progress = i / (pointCount - 1);
    const angle = progress * 2 * Math.PI;

    // Oval + parametric wobbles for realistic roads
    const latOffset = (Math.sin(angle) * routeRadiusKm * 0.009) + (Math.sin(angle * 3) * 0.002);
    const lonOffset = (Math.cos(angle) * routeRadiusKm * 0.012) + (Math.cos(angle * 2) * 0.003);

    const lat = centerLat + latOffset;
    const lon = centerLon + lonOffset;

    // Realistic elevation profile (climbing from 260m to 780m at apex then descending)
    const climbFactor = Math.sin(progress * Math.PI);
    const ele = 260 + (climbFactor * 520) + (Math.sin(progress * 20) * 15);

    trackPoints.push({
      lat: parseFloat(lat.toFixed(6)),
      lon: parseFloat(lon.toFixed(6)),
      ele: parseFloat(ele.toFixed(1)),
      time: null
    });
  }

  // Waypoints
  const waypoints = [
    {
      lat: trackPoints[0].lat,
      lon: trackPoints[0].lon,
      name: 'START GATE (Alun-Alun)',
      desc: 'Titik Kumpul & Pelepasan Peserta',
      type: 'start'
    },
    {
      lat: trackPoints[Math.floor(pointCount * 0.25)].lat,
      lon: trackPoints[Math.floor(pointCount * 0.25)].lon,
      name: 'WATER STATION 1 (KM 12)',
      desc: 'Isi Ulang Air & Buah Pisang',
      type: 'water'
    },
    {
      lat: trackPoints[Math.floor(pointCount * 0.5)].lat,
      lon: trackPoints[Math.floor(pointCount * 0.5)].lon,
      name: 'CHECKPOINT 1 (Puncak KM 23)',
      desc: 'Validasi BIB & Titik Elevasi Tertinggi',
      type: 'checkpoint'
    },
    {
      lat: trackPoints[Math.floor(pointCount * 0.75)].lat,
      lon: trackPoints[Math.floor(pointCount * 0.75)].lon,
      name: 'WATER STATION 2 (KM 34)',
      desc: 'Rest Area & Penanganan Medis Ringan',
      type: 'water'
    },
    {
      lat: trackPoints[pointCount - 1].lat,
      lon: trackPoints[pointCount - 1].lon,
      name: 'FINISH GATE (Grand Finale)',
      desc: 'Gerbang Finish & Pengambilan Medali',
      type: 'finish'
    }
  ];

  // Calculate stats
  let totalDist = 0;
  let totalElevGain = 0;
  let totalElevLoss = 0;
  let minEle = trackPoints[0].ele;
  let maxEle = trackPoints[0].ele;
  let minLat = trackPoints[0].lat;
  let maxLat = trackPoints[0].lat;
  let minLon = trackPoints[0].lon;
  let maxLon = trackPoints[0].lon;

  const elevationProfile = [{ distance: 0, ele: Math.round(trackPoints[0].ele) }];

  for (let i = 1; i < trackPoints.length; i++) {
    const prev = trackPoints[i - 1];
    const curr = trackPoints[i];

    totalDist += calculateDistanceKm(prev.lat, prev.lon, curr.lat, curr.lon);

    const diff = curr.ele - prev.ele;
    if (diff > 0) totalElevGain += diff;
    else totalElevLoss += Math.abs(diff);

    if (curr.ele < minEle) minEle = curr.ele;
    if (curr.ele > maxEle) maxEle = curr.ele;
    if (curr.lat < minLat) minLat = curr.lat;
    if (curr.lat > maxLat) maxLat = curr.lat;
    if (curr.lon < minLon) minLon = curr.lon;
    if (curr.lon > maxLon) maxLon = curr.lon;

    if (i % 3 === 0 || i === trackPoints.length - 1) {
      elevationProfile.push({
        distance: parseFloat(totalDist.toFixed(2)),
        ele: Math.round(curr.ele)
      });
    }
  }

  return {
    name: 'CycloTrack 45K Endurance Challenge',
    trackPoints,
    waypoints,
    stats: {
      totalDistance: parseFloat(totalDist.toFixed(2)),
      totalElevGain: Math.round(totalElevGain),
      totalElevLoss: Math.round(totalElevLoss),
      minEle: Math.round(minEle),
      maxEle: Math.round(maxEle),
      pointCount: trackPoints.length
    },
    elevationProfile,
    bounds: [
      [minLat, minLon],
      [maxLat, maxLon]
    ],
    startPoint: trackPoints[0],
    finishPoint: trackPoints[pointCount - 1]
  };
}
