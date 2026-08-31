import express from 'express';
import { 
  getParticipants, 
  createOrUpdateParticipant, 
  deleteParticipant, 
  clearAllParticipants, 
  replaceParticipants,
  getActiveEvent 
} from '../db/queries.js';
import { generateDefault30Participants } from '../utils/seedData.js';

const router = express.Router();

function getEventId(req) {
  const activeEvent = getActiveEvent();
  return req.query.eventId || (activeEvent ? activeEvent.id : 'default_event');
}

// Get all participants
router.get('/', (req, res) => {
  try {
    const eventId = getEventId(req);
    const list = getParticipants(eventId);
    res.json(list);
  } catch (error) {
    console.error('Get participants error:', error);
    res.status(500).json({ error: 'Gagal mengambil data peserta' });
  }
});

// Create or update single participant
router.post('/', (req, res) => {
  try {
    const eventId = getEventId(req);
    const { id, bib, name, pin, color, emergency_phone } = req.body;

    if (!bib || !name) {
      return res.status(400).json({ error: 'Nomor BIB dan Nama wajib diisi' });
    }

    const participantId = id || `rider_bib_${bib.trim()}`;
    const participantPin = pin ? pin.trim() : bib.trim();

    createOrUpdateParticipant({
      id: participantId,
      event_id: eventId,
      bib: bib.trim(),
      name: name.trim(),
      pin: participantPin,
      color: color || '#00f2fe',
      emergency_phone: emergency_phone || ''
    });

    res.json({ success: true, message: 'Data peserta berhasil disimpan' });
  } catch (error) {
    console.error('Save participant error:', error);
    res.status(500).json({ error: 'Gagal menyimpan data peserta' });
  }
});

// Generate 30 default participants (BIB 101 - 130)
router.post('/generate-30', (req, res) => {
  try {
    const eventId = getEventId(req);
    const defaultRiders = generateDefault30Participants(eventId);
    replaceParticipants(eventId, defaultRiders);
    res.json({ 
      success: true, 
      message: '30 Peserta resmi (BIB 101-130) berhasil dibuat',
      count: defaultRiders.length 
    });
  } catch (error) {
    console.error('Generate 30 participants error:', error);
    res.status(500).json({ error: 'Gagal men-generate peserta' });
  }
});

// Delete participant
router.delete('/:id', (req, res) => {
  try {
    const eventId = getEventId(req);
    const { id } = req.params;
    deleteParticipant(eventId, id);
    res.json({ success: true, message: 'Peserta berhasil dihapus' });
  } catch (error) {
    console.error('Delete participant error:', error);
    res.status(500).json({ error: 'Gagal menghapus peserta' });
  }
});

// Clear all participants
router.post('/clear', (req, res) => {
  try {
    const eventId = getEventId(req);
    clearAllParticipants(eventId);
    res.json({ success: true, message: 'Semua data peserta berhasil dibersihkan' });
  } catch (error) {
    console.error('Clear participants error:', error);
    res.status(500).json({ error: 'Gagal membersihkan peserta' });
  }
});

export default router;
