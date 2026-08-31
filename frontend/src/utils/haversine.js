/**
 * Calculates distance between two points in kilometers using Haversine formula
 */
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Calculates distance in meters
 */
export function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  return calculateDistanceKm(lat1, lon1, lat2, lon2) * 1000;
}

/**
 * Finds shortest distance from a point to a route path in meters (for off-course detection)
 */
export function minDistanceToPath(pointLat, pointLon, pathPoints) {
  if (!pathPoints || pathPoints.length === 0) return 0;
  let minDistance = Infinity;

  for (let i = 0; i < pathPoints.length; i++) {
    const p = pathPoints[i];
    const dist = calculateDistanceMeters(pointLat, pointLon, p.lat, p.lon);
    if (dist < minDistance) {
      minDistance = dist;
    }
  }

  return minDistance;
}

/**
 * Finds progress along the route and distance remaining to finish
 */
export function calculateRouteProgress(currentLat, currentLon, trackPoints, totalRouteDistKm) {
  if (!trackPoints || trackPoints.length < 2) {
    return { progressKm: 0, distanceToFinishKm: 0, progressPercent: 0 };
  }

  // Find nearest trackpoint index
  let nearestIdx = 0;
  let minDistance = Infinity;

  for (let i = 0; i < trackPoints.length; i++) {
    const p = trackPoints[i];
    const dist = calculateDistanceMeters(currentLat, currentLon, p.lat, p.lon);
    if (dist < minDistance) {
      minDistance = dist;
      nearestIdx = i;
    }
  }

  // Calculate cumulative distance up to nearestIdx
  let accumulatedKm = 0;
  for (let i = 1; i <= nearestIdx; i++) {
    accumulatedKm += calculateDistanceKm(
      trackPoints[i - 1].lat,
      trackPoints[i - 1].lon,
      trackPoints[i].lat,
      trackPoints[i].lon
    );
  }

  const distanceToFinishKm = Math.max(0, totalRouteDistKm - accumulatedKm);
  const progressPercent = Math.min(100, Math.max(0, (accumulatedKm / totalRouteDistKm) * 100));

  return {
    progressKm: parseFloat(accumulatedKm.toFixed(2)),
    distanceToFinishKm: parseFloat(distanceToFinishKm.toFixed(2)),
    progressPercent: Math.round(progressPercent),
    isNearFinish: distanceToFinishKm < 0.15 // Within 150m of finish
  };
}
