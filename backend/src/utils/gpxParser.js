import { calculateDistanceKm } from './haversine.js';

/**
 * Parses GPX XML text string into structured RouteData JSON
 * Compatible with standard Garmin, Strava, Komoot GPX files
 */
export function parseGpxXml(gpxXmlString) {
  try {
    const trackPoints = [];
    const waypoints = [];

    // Extract Track Name
    let name = 'CycloTrack Long Distance Route';
    const nameMatch = gpxXmlString.match(/<name>(.*?)<\/name>/i);
    if (nameMatch && nameMatch[1]) {
      name = nameMatch[1].trim();
    }

    // Match <trkpt lat="..." lon="...">...</trkpt>
    const trkptRegex = /<trkpt\s+lat=["']([-0-9.]+)["']\s+lon=["']([-0-9.]+)["']>([\s\S]*?)<\/trkpt>/gi;
    let match;

    while ((match = trkptRegex.exec(gpxXmlString)) !== null) {
      const lat = parseFloat(match[1]);
      const lon = parseFloat(match[2]);
      const innerContent = match[3];

      let ele = 0;
      const eleMatch = innerContent.match(/<ele>([-0-9.]+)<\/ele>/i);
      if (eleMatch && eleMatch[1]) {
        ele = parseFloat(eleMatch[1]);
      }

      let time = null;
      const timeMatch = innerContent.match(/<time>(.*?)<\/time>/i);
      if (timeMatch && timeMatch[1]) {
        time = new Date(timeMatch[1]).getTime();
      }

      trackPoints.push({ lat, lon, ele, time });
    }

    // Fallback if no <trkpt>, check <rtept>
    if (trackPoints.length === 0) {
      const rteptRegex = /<rtept\s+lat=["']([-0-9.]+)["']\s+lon=["']([-0-9.]+)["']>([\s\S]*?)<\/rtept>/gi;
      while ((match = rteptRegex.exec(gpxXmlString)) !== null) {
        const lat = parseFloat(match[1]);
        const lon = parseFloat(match[2]);
        const innerContent = match[3];
        let ele = 0;
        const eleMatch = innerContent.match(/<ele>([-0-9.]+)<\/ele>/i);
        if (eleMatch && eleMatch[1]) ele = parseFloat(eleMatch[1]);
        trackPoints.push({ lat, lon, ele, time: null });
      }
    }

    // Match <wpt lat="..." lon="...">...</wpt>
    const wptRegex = /<wpt\s+lat=["']([-0-9.]+)["']\s+lon=["']([-0-9.]+)["']>([\s\S]*?)<\/wpt>/gi;
    while ((match = wptRegex.exec(gpxXmlString)) !== null) {
      const lat = parseFloat(match[1]);
      const lon = parseFloat(match[2]);
      const inner = match[3];

      let wptName = 'Waypoint';
      const wptNameMatch = inner.match(/<name>(.*?)<\/name>/i);
      if (wptNameMatch) wptName = wptNameMatch[1].trim();

      let desc = '';
      const descMatch = inner.match(/<desc>(.*?)<\/desc>/i);
      if (descMatch) desc = descMatch[1].trim();

      let type = 'checkpoint';
      const lowerName = wptName.toLowerCase();
      if (lowerName.includes('start')) type = 'start';
      else if (lowerName.includes('finish') || lowerName.includes('finis')) type = 'finish';
      else if (lowerName.includes('water') || lowerName.includes('ws') || lowerName.includes('minum')) type = 'water';
      else if (lowerName.includes('cp') || lowerName.includes('checkpoint') || lowerName.includes('pos')) type = 'checkpoint';
      else if (lowerName.includes('store') || lowerName.includes('toko') || lowerName.includes('makan')) type = 'store';

      waypoints.push({ lat, lon, name: wptName, desc, type });
    }

    if (trackPoints.length === 0) {
      throw new Error('No track points found in GPX file');
    }

    // Calculate Statistics
    let totalDistance = 0;
    let totalElevGain = 0;
    let totalElevLoss = 0;
    let minEle = trackPoints[0].ele;
    let maxEle = trackPoints[0].ele;
    let minLat = trackPoints[0].lat;
    let maxLat = trackPoints[0].lat;
    let minLon = trackPoints[0].lon;
    let maxLon = trackPoints[0].lon;

    const elevationProfile = [{ distance: 0, ele: trackPoints[0].ele }];

    for (let i = 1; i < trackPoints.length; i++) {
      const prev = trackPoints[i - 1];
      const curr = trackPoints[i];

      const segmentDist = calculateDistanceKm(prev.lat, prev.lon, curr.lat, curr.lon);
      totalDistance += segmentDist;

      const eleDiff = curr.ele - prev.ele;
      if (eleDiff > 0) totalElevGain += eleDiff;
      else totalElevLoss += Math.abs(eleDiff);

      if (curr.ele < minEle) minEle = curr.ele;
      if (curr.ele > maxEle) maxEle = curr.ele;

      if (curr.lat < minLat) minLat = curr.lat;
      if (curr.lat > maxLat) maxLat = curr.lat;
      if (curr.lon < minLon) minLon = curr.lon;
      if (curr.lon > maxLon) maxLon = curr.lon;

      // Sample elevation profile every ~100m to keep size optimal
      if (i % 3 === 0 || i === trackPoints.length - 1) {
        elevationProfile.push({
          distance: parseFloat(totalDistance.toFixed(2)),
          ele: Math.round(curr.ele)
        });
      }
    }

    // Auto-create start & finish waypoints if not explicitly declared in GPX
    if (!waypoints.some(w => w.type === 'start')) {
      waypoints.unshift({
        lat: trackPoints[0].lat,
        lon: trackPoints[0].lon,
        name: 'START POINT',
        desc: 'Official Start Gate',
        type: 'start'
      });
    }

    if (!waypoints.some(w => w.type === 'finish')) {
      const last = trackPoints[trackPoints.length - 1];
      waypoints.push({
        lat: last.lat,
        lon: last.lon,
        name: 'FINISH POINT',
        desc: 'Official Finish Gate',
        type: 'finish'
      });
    }

    return {
      name,
      trackPoints,
      waypoints,
      stats: {
        totalDistance: parseFloat(totalDistance.toFixed(2)),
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
      finishPoint: trackPoints[trackPoints.length - 1]
    };
  } catch (error) {
    console.error('GPX parsing error:', error);
    throw error;
  }
}
