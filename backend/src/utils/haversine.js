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
 * Finds shortest distance from a point to a path/polyline in meters (for off-course detection)
 */
export function minDistanceToPath(pointLat, pointLon, pathPoints) {
  if (!pathPoints || pathPoints.length === 0) return 0;
  let minDistance = Infinity;

  // Check against points
  for (let i = 0; i < pathPoints.length; i++) {
    const p = pathPoints[i];
    const dist = calculateDistanceMeters(pointLat, pointLon, p.lat, p.lon);
    if (dist < minDistance) {
      minDistance = dist;
    }
  }

  return minDistance;
}
