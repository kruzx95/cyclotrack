import express from 'express';
import { getParticipantByBib, verifyAdminPin, updateAdminPin, getActiveEvent } from '../db/queries.js';

const router = express.Router();

// Rider Login with BIB and PIN
router.post('/rider', (req, res) => {
  try {
    const { bib, pin, eventId } = req.body;
    const activeEvent = getActiveEvent();
    const targetEventId = eventId || (activeEvent ? activeEvent.id : 'default_event');

    if (!bib || !pin) {
      return res.status(400).json({ error: 'BIB dan PIN wajib diisi' });
    }

    const participant = getParticipantByBib(targetEventId, bib.trim());
    if (!participant) {
      return res.status(404).json({ error: `Nomor BIB ${bib} tidak terdaftar di sistem` });
    }

    if (participant.pin !== pin.trim()) {
      return res.status(401).json({ error: 'PIN rider salah. Silakan periksa kembali' });
    }

    return res.json({
      success: true,
      participant: {
        id: participant.id,
        bib: participant.bib,
        name: participant.name,
        color: participant.color,
        emergencyPhone: participant.emergency_phone,
        eventId: targetEventId
      }
    });
  } catch (error) {
    console.error('Rider Auth Error:', error);
    return res.status(500).json({ error: 'Terjadi kesalahan pada server' });
  }
});

// Admin Login with PIN
router.post('/admin', (req, res) => {
  try {
    const { pin } = req.body;
    if (!pin) {
      return res.status(400).json({ error: 'PIN Admin wajib diisi' });
    }

    const isValid = verifyAdminPin(pin.trim());
    if (!isValid) {
      return res.status(401).json({ error: 'PIN Admin salah' });
    }

    return res.json({ success: true, message: 'Autentikasi admin berhasil' });
  } catch (error) {
    console.error('Admin Auth Error:', error);
    return res.status(500).json({ error: 'Terjadi kesalahan pada server' });
  }
});

// Change Admin PIN
router.post('/admin-pin', (req, res) => {
  try {
    const { currentPin, newPin } = req.body;
    if (!currentPin || !newPin || newPin.length < 4) {
      return res.status(400).json({ error: 'PIN baru minimal 4 karakter' });
    }

    const isValid = verifyAdminPin(currentPin.trim());
    if (!isValid) {
      return res.status(401).json({ error: 'PIN lama salah' });
    }

    const activeEvent = getActiveEvent();
    if (!activeEvent) {
      return res.status(404).json({ error: 'Event aktif tidak ditemukan' });
    }

    updateAdminPin(activeEvent.id, newPin.trim());
    return res.json({ success: true, message: 'PIN Admin berhasil diperbarui' });
  } catch (error) {
    console.error('Update PIN Error:', error);
    return res.status(500).json({ error: 'Gagal memperbarui PIN' });
  }
});

export default router;
