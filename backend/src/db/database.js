import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { generateDefault30Participants, generateDefaultRouteData } from '../utils/seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Store database file in backend root
const dbPath = path.resolve(__dirname, '../../cyclotrack.db');
const db = new Database(dbPath);

// Enable WAL mode for high performance concurrent reads and writes
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');

/**
 * Initialize Tables and Auto-Seed Default Data
 */
export function initDatabase() {
  // 1. Events Table
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      gpx_data TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      is_active INTEGER DEFAULT 1,
      admin_pin TEXT DEFAULT '1234'
    );
  `);

  // 2. Participants Table
  db.exec(`
    CREATE TABLE IF NOT EXISTS participants (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      bib TEXT NOT NULL,
      name TEXT NOT NULL,
      pin TEXT NOT NULL,
      color TEXT DEFAULT '#00f2fe',
      emergency_phone TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES events(id) ON DELETE CASCADE,
      UNIQUE(event_id, bib)
    );
  `);

  // 3. Rider Breadcrumbs / Location Logs
  db.exec(`
    CREATE TABLE IF NOT EXISTS rider_breadcrumbs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id TEXT NOT NULL,
      participant_id TEXT NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      ele REAL DEFAULT 0,
      speed REAL DEFAULT 0,
      heading REAL DEFAULT 0,
      accuracy REAL DEFAULT 0,
      distance_traveled REAL DEFAULT 0,
      status TEXT DEFAULT 'active',
      is_sos INTEGER DEFAULT 0,
      is_offcourse INTEGER DEFAULT 0,
      checkpoints_json TEXT DEFAULT '{}',
      timestamp INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_breadcrumbs_participant 
    ON rider_breadcrumbs(event_id, participant_id, timestamp);
  `);

  // 4. SOS Alerts Log
  db.exec(`
    CREATE TABLE IF NOT EXISTS sos_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id TEXT NOT NULL,
      participant_id TEXT NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      created_at INTEGER NOT NULL,
      resolved INTEGER DEFAULT 0,
      notes TEXT
    );
  `);

  // Auto-seed default event if none exists
  const existingEvent = db.prepare('SELECT id FROM events WHERE is_active = 1 LIMIT 1').get();
  let activeEventId = existingEvent?.id;

  if (!existingEvent) {
    console.log('🌱 Seeding default event...');
    const defaultRoute = generateDefaultRouteData();
    activeEventId = 'event_demo_01';

    const insertEvent = db.prepare(`
      INSERT INTO events (id, name, description, gpx_data, is_active, admin_pin)
      VALUES (?, ?, ?, ?, 1, '1234')
    `);
    insertEvent.run(
      activeEventId,
      'CycloTrack 45K Endurance Challenge',
      'Event Sepeda Endurance 45 km — Rute Menanjak & Wisata Alam',
      JSON.stringify(defaultRoute)
    );
  }

  // Ensure active event has the 30 master participants seeded
  if (activeEventId) {
    const pCount = db.prepare('SELECT COUNT(*) as count FROM participants WHERE event_id = ?').get(activeEventId);
    if (!pCount || pCount.count === 0) {
      console.log(`🌱 Seeding 30 master participants for event: ${activeEventId}...`);
      const defaultParticipants = generateDefault30Participants(activeEventId);
      const insertParticipant = db.prepare(`
        INSERT OR REPLACE INTO participants (id, event_id, bib, name, pin, color, emergency_phone)
        VALUES (@id, @event_id, @bib, @name, @pin, @color, @emergency_phone)
      `);

      const insertMany = db.transaction((riders) => {
        for (const rider of riders) {
          insertParticipant.run(rider);
        }
      });

      insertMany(defaultParticipants);
      console.log('✅ 30 master participants seeded successfully.');
    }
  }
}

export default db;
