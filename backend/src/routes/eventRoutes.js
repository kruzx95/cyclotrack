import express from 'express';
import multer from 'multer';
import { 
  getActiveEvent, 
  updateEventRoute, 
  getEventHistory, 
  clearEventLogs 
} from '../db/queries.js';
import { parseGpxXml } from '../utils/gpxParser.js';
import { generateDefaultRouteData } from '../utils/seedData.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

// Get Active Event and Route Data
router.get('/active', (req, res) => {
  try {
    const activeEvent = getActiveEvent();
    if (!activeEvent) {
      return res.status(404).json({ error: 'Tidak ada event aktif' });
    }
    // Omit admin_pin from public spectator/rider responses
    const { admin_pin, ...publicEvent } = activeEvent;
    res.json(publicEvent);
  } catch (error) {
    console.error('Get Active Event Error:', error);
    res.status(500).json({ error: 'Gagal mengambil data event' });
  }
});

// Upload and Parse GPX Route File
router.post('/route', upload.single('gpxFile'), (req, res) => {
  try {
    let gpxString = '';
    let eventName = req.body.name || '';

    if (req.file) {
      gpxString = req.file.buffer.toString('utf-8');
    } else if (req.body.gpxXml) {
      gpxString = req.body.gpxXml;
    } else {
      return res.status(400).json({ error: 'File GPX (.gpx) wajib diunggah' });
    }

    const routeData = parseGpxXml(gpxString);
    const finalName = eventName || routeData.name || 'Official GPX Event Route';

    const activeEvent = getActiveEvent();
    const eventId = activeEvent ? activeEvent.id : 'default_event';

    updateEventRoute(eventId, finalName, routeData);

    // If req.app has ws broadcast function, we trigger it
    if (req.app.locals.broadcast) {
      req.app.locals.broadcast({
        type: 'ROUTE_UPDATE',
        routeData: {
          ...routeData,
          name: finalName
        }
      });
    }

    res.json({
      success: true,
      message: 'Rute GPX berhasil diperbarui dan disiarkan ke semua perangkat',
      routeData: {
        ...routeData,
        name: finalName
      }
    });
  } catch (error) {
    console.error('Upload GPX Error:', error);
    res.status(400).json({ error: `Gagal memproses file GPX: ${error.message}` });
  }
});

// Reset to Default Preset Route (45K Challenge)
router.post('/preset-route', (req, res) => {
  try {
    const routeData = generateDefaultRouteData();
    const activeEvent = getActiveEvent();
    const eventId = activeEvent ? activeEvent.id : 'default_event';

    updateEventRoute(eventId, routeData.name, routeData);

    if (req.app.locals.broadcast) {
      req.app.locals.broadcast({
        type: 'ROUTE_UPDATE',
        routeData
      });
    }

    res.json({
      success: true,
      message: 'Rute berhasil direset ke Preset 45K Endurance Challenge',
      routeData
    });
  } catch (error) {
    console.error('Preset Route Error:', error);
    res.status(500).json({ error: 'Gagal mengatur rute preset' });
  }
});

// Get Event History & All Riders' Current States + Breadcrumbs
router.get('/history/:eventId', (req, res) => {
  try {
    const { eventId } = req.params;
    const history = getEventHistory(eventId);
    res.json(history);
  } catch (error) {
    console.error('Get history error:', error);
    res.status(500).json({ error: 'Gagal mengambil riwayat event' });
  }
});

// Clear Tracking Log for fresh start
router.post('/history/clear', (req, res) => {
  try {
    const activeEvent = getActiveEvent();
    const eventId = req.body.eventId || (activeEvent ? activeEvent.id : 'default_event');
    clearEventLogs(eventId);

    if (req.app.locals.broadcast) {
      req.app.locals.broadcast({
        type: 'CLEAR_ALL_RIDERS'
      });
    }

    res.json({ success: true, message: 'Log pergerakan peserta berhasil dibersihkan' });
  } catch (error) {
    console.error('Clear logs error:', error);
    res.status(500).json({ error: 'Gagal membersihkan log' });
  }
});

// Export Event Log as JSON
router.get('/export/:eventId', (req, res) => {
  try {
    const { eventId } = req.params;
    const activeEvent = getActiveEvent();
    const history = getEventHistory(eventId);

    const exportData = {
      event: activeEvent,
      exportedAt: new Date().toISOString(),
      riders: history
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="cyclotrack_${eventId}_export.json"`);
    res.send(JSON.stringify(exportData, null, 2));
  } catch (error) {
    console.error('Export Error:', error);
    res.status(500).json({ error: 'Gagal mengekspor data event' });
  }
});

export default router;
