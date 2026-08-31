import express from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { initDatabase } from './db/database.js';
import authRoutes from './routes/authRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import participantRoutes from './routes/participantRoutes.js';
import { setupWebSocketServer } from './ws/websocketServer.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 3001;

// Initialize SQLite database
initDatabase();

const app = express();
const server = http.createServer(app);

// Enable CORS and JSON body parser
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Setup WebSocket server
const { broadcast } = setupWebSocketServer(server);
app.locals.broadcast = broadcast;

// Register API Routes
app.use('/api/auth', authRoutes);
app.use('/api/event', eventRoutes);
app.use('/api/participants', participantRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    system: 'CycloTrack Realtime Backend',
    version: '1.0.0',
    time: new Date().toISOString()
  });
});

// Serve frontend build static files in production if available
const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
app.use(express.static(frontendDistPath));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
    return next();
  }
  const indexPath = path.join(frontendDistPath, 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      // If frontend dist is not built yet, return informative API message
      res.status(200).send(`
        <!DOCTYPE html>
        <html>
          <head><title>CycloTrack Backend</title></head>
          <body style="font-family: sans-serif; background: #0f172a; color: #f8fafc; padding: 40px; text-align: center;">
            <h1 style="color: #00f2fe;">🚴 CycloTrack API & WebSocket Server Online</h1>
            <p>Backend is running actively on port ${PORT}.</p>
            <p>API Endpoint: <a href="/api/health" style="color: #38bdf8;">/api/health</a> | Event: <a href="/api/event/active" style="color: #38bdf8;">/api/event/active</a></p>
          </body>
        </html>
      `);
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 CycloTrack Server running on http://localhost:${PORT}`);
  console.log(`📡 WebSocket endpoint available at ws://localhost:${PORT}/ws`);
});
