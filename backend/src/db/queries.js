import db from './database.js';

// --- Event Queries ---
export function getActiveEvent() {
  const event = db.prepare('SELECT * FROM events WHERE is_active = 1 LIMIT 1').get();
  if (!event) return null;
  return {
    ...event,
    gpx_data: JSON.parse(event.gpx_data)
  };
}

export function updateEventRoute(eventId, name, gpxData) {
  const stmt = db.prepare(`
    UPDATE events 
    SET name = ?, gpx_data = ? 
    WHERE id = ?
  `);
  return stmt.run(name, JSON.stringify(gpxData), eventId);
}

export function updateAdminPin(eventId, newPin) {
  const stmt = db.prepare('UPDATE events SET admin_pin = ? WHERE id = ?');
  return stmt.run(newPin, eventId);
}

export function verifyAdminPin(pin) {
  const event = db.prepare('SELECT id FROM events WHERE admin_pin = ? AND is_active = 1 LIMIT 1').get(pin);
  return !!event;
}

// --- Participant Queries ---
export function getParticipants(eventId) {
  return db.prepare(`
    SELECT id, event_id, bib, name, pin, color, emergency_phone, created_at 
    FROM participants 
    WHERE event_id = ? 
    ORDER BY CAST(bib AS INTEGER) ASC, bib ASC
  `).all(eventId);
}

export function getParticipantByBib(eventId, bib) {
  return db.prepare('SELECT * FROM participants WHERE event_id = ? AND bib = ?').get(eventId, bib);
}

export function createOrUpdateParticipant({ id, event_id, bib, name, pin, color, emergency_phone }) {
  const stmt = db.prepare(`
    INSERT INTO participants (id, event_id, bib, name, pin, color, emergency_phone)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(event_id, bib) DO UPDATE SET
      name = excluded.name,
      pin = excluded.pin,
      color = excluded.color,
      emergency_phone = excluded.emergency_phone
  `);
  return stmt.run(id, event_id, bib, name, pin, color, emergency_phone);
}

export function deleteParticipant(eventId, id) {
  return db.prepare('DELETE FROM participants WHERE event_id = ? AND id = ?').run(eventId, id);
}

export function clearAllParticipants(eventId) {
  return db.prepare('DELETE FROM participants WHERE event_id = ?').run(eventId);
}

export function replaceParticipants(eventId, participantsList) {
  const deleteStmt = db.prepare('DELETE FROM participants WHERE event_id = ?');
  const insertStmt = db.prepare(`
    INSERT INTO participants (id, event_id, bib, name, pin, color, emergency_phone)
    VALUES (@id, @event_id, @bib, @name, @pin, @color, @emergency_phone)
  `);

  const transaction = db.transaction((list) => {
    deleteStmt.run(eventId);
    for (const p of list) {
      insertStmt.run(p);
    }
  });

  return transaction(participantsList);
}

// --- Breadcrumb & Telemetry Queries ---
export function saveRiderBreadcrumb({
  event_id,
  participant_id,
  lat,
  lon,
  ele = 0,
  speed = 0,
  heading = 0,
  accuracy = 0,
  distance_traveled = 0,
  status = 'active',
  is_sos = 0,
  is_offcourse = 0,
  checkpoints_json = '{}',
  timestamp
}) {
  const stmt = db.prepare(`
    INSERT INTO rider_breadcrumbs (
      event_id, participant_id, lat, lon, ele, speed, heading, accuracy, 
      distance_traveled, status, is_sos, is_offcourse, checkpoints_json, timestamp
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  return stmt.run(
    event_id,
    participant_id,
    lat,
    lon,
    ele,
    speed,
    heading,
    accuracy,
    distance_traveled,
    status,
    is_sos ? 1 : 0,
    is_offcourse ? 1 : 0,
    typeof checkpoints_json === 'string' ? checkpoints_json : JSON.stringify(checkpoints_json),
    timestamp || Date.now()
  );
}

export function saveBatchBreadcrumbs(breadcrumbs) {
  const stmt = db.prepare(`
    INSERT INTO rider_breadcrumbs (
      event_id, participant_id, lat, lon, ele, speed, heading, accuracy, 
      distance_traveled, status, is_sos, is_offcourse, checkpoints_json, timestamp
    ) VALUES (
      @event_id, @participant_id, @lat, @lon, @ele, @speed, @heading, @accuracy,
      @distance_traveled, @status, @is_sos, @is_offcourse, @checkpoints_json, @timestamp
    )
  `);

  const tx = db.transaction((items) => {
    for (const b of items) {
      stmt.run({
        ...b,
        is_sos: b.is_sos ? 1 : 0,
        is_offcourse: b.is_offcourse ? 1 : 0,
        checkpoints_json: typeof b.checkpoints_json === 'string' ? b.checkpoints_json : JSON.stringify(b.checkpoints_json || {}),
        timestamp: b.timestamp || Date.now()
      });
    }
  });

  return tx(breadcrumbs);
}

/**
 * Get the latest state and full breadcrumbs of all participants for an event
 * (Vital for late-joiner spectators who open web mid-race)
 */
export function getEventHistory(eventId) {
  const participants = getParticipants(eventId);

  const ridersState = {};

  for (const p of participants) {
    // Get last 500 breadcrumb points for trail rendering
    const points = db.prepare(`
      SELECT lat, lon, ele, speed, heading, accuracy, distance_traveled, status, is_sos, is_offcourse, checkpoints_json, timestamp
      FROM rider_breadcrumbs
      WHERE event_id = ? AND participant_id = ?
      ORDER BY timestamp ASC
    `).all(eventId, p.id);

    if (points.length > 0) {
      const latest = points[points.length - 1];
      let checkpointsPassed = {};
      try {
        checkpointsPassed = JSON.parse(latest.checkpoints_json || '{}');
      } catch (e) {}

      ridersState[p.id] = {
        id: p.id,
        name: p.name,
        bib: p.bib,
        color: p.color,
        emergencyPhone: p.emergency_phone,
        lat: latest.lat,
        lon: latest.lon,
        ele: latest.ele,
        speed: latest.speed,
        heading: latest.heading,
        accuracy: latest.accuracy,
        distanceTraveled: latest.distance_traveled,
        status: latest.status,
        isSOS: Boolean(latest.is_sos),
        isOffCourse: Boolean(latest.is_offcourse),
        lastSeen: latest.timestamp,
        checkpointsPassed,
        path: points.map(pt => [pt.lat, pt.lon])
      };
    } else {
      // Participant exists but has not started tracking yet
      ridersState[p.id] = {
        id: p.id,
        name: p.name,
        bib: p.bib,
        color: p.color,
        emergencyPhone: p.emergency_phone,
        lat: null,
        lon: null,
        ele: 0,
        speed: 0,
        heading: 0,
        accuracy: 0,
        distanceTraveled: 0,
        status: 'active',
        isSOS: false,
        isOffCourse: false,
        lastSeen: null,
        checkpointsPassed: {},
        path: []
      };
    }
  }

  return ridersState;
}

export function clearEventLogs(eventId) {
  return db.prepare('DELETE FROM rider_breadcrumbs WHERE event_id = ?').run(eventId);
}
