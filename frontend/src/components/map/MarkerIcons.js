import L from 'leaflet';

/**
 * Creates custom HTML DivIcon for Rider marker on Leaflet map
 */
export function createRiderMarkerIcon(rider) {
  const isSOS = Boolean(rider.isSOS);
  const isOffCourse = Boolean(rider.isOffCourse);
  const color = rider.color || '#ef4444';
  const label = rider.bib ? `#${rider.bib}` : (rider.name ? rider.name.substring(0, 3).toUpperCase() : 'RDR');
  const heading = typeof rider.heading === 'number' ? rider.heading : 0;

  const html = `
    <div style="position: relative; width: 38px; height: 38px; display: flex; align-items: center; justify-content: center;">
      ${isSOS ? '<div style="position: absolute; width: 54px; height: 54px; border-radius: 50%; background: rgba(239, 68, 68, 0.45); animation: pulse-sos 0.9s infinite;"></div>' : ''}
      
      <!-- Direction Heading Arrow Pointer -->
      ${heading > 0 ? `
        <div style="position: absolute; top: -8px; width: 0; height: 0; 
                    border-left: 5px solid transparent; border-right: 5px solid transparent; 
                    border-bottom: 10px solid ${isSOS ? '#ef4444' : color}; 
                    transform-origin: center 27px; transform: rotate(${heading}deg); z-index: 10; filter: drop-shadow(0 2px 2px rgba(0,0,0,0.3));">
        </div>` : ''}

      <!-- Main Badge Pin -->
      <div class="rider-marker-pin ${isSOS ? 'is-sos' : ''} ${isOffCourse ? 'is-offcourse' : ''}" 
           style="background-color: ${isSOS ? '#ef4444' : color}; border: 2.5px solid #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.35);">
        <span style="letter-spacing: -0.5px; font-weight: 900; font-size: 11px; color: #ffffff; text-shadow: 0 1px 3px rgba(0,0,0,0.7); font-family: 'JetBrains Mono', monospace;">
          ${label}
        </span>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-rider-icon',
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    popupAnchor: [0, -20]
  });
}

/**
 * Creates custom HTML DivIcon for Route Waypoints
 */
export function createWaypointMarkerIcon(waypoint) {
  let bgColor = '#3b82f6';
  let iconEmoji = '📍';

  switch (waypoint.type) {
    case 'start':
      bgColor = '#10b981';
      iconEmoji = '🏁 START';
      break;
    case 'finish':
      bgColor = '#f43f5e';
      iconEmoji = '🏆 FINISH';
      break;
    case 'water':
      bgColor = '#0284c7';
      iconEmoji = '💧 WATER';
      break;
    case 'checkpoint':
      bgColor = '#8b5cf6';
      iconEmoji = '⏱️ CP';
      break;
    case 'store':
      bgColor = '#f59e0b';
      iconEmoji = '☕ REST';
      break;
    default:
      iconEmoji = '📍';
  }

  const html = `
    <div class="waypoint-pin" style="background: ${bgColor}; box-shadow: 0 4px 10px rgba(0,0,0,0.25); border: 1.5px solid #ffffff;">
      <span style="font-size: 11px; font-weight: 800; letter-spacing: 0.5px; color: #ffffff;">${iconEmoji}</span>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-waypoint-icon',
    iconSize: [80, 26],
    iconAnchor: [40, 13],
    popupAnchor: [0, -15]
  });
}
