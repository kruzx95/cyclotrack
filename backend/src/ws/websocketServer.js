import { WebSocketServer, WebSocket } from 'ws';
import { saveRiderBreadcrumb, saveBatchBreadcrumbs, getActiveEvent } from '../db/queries.js';

export function setupWebSocketServer(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const clients = new Set();

  function broadcast(data, excludeWs = null) {
    const payload = typeof data === 'string' ? data : JSON.stringify(data);
    for (const client of clients) {
      if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  wss.on('connection', (ws, req) => {
    clients.add(ws);
    ws.isAlive = true;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (messageRaw) => {
      try {
        const msg = JSON.parse(messageRaw.toString());
        const activeEvent = getActiveEvent();
        const eventId = msg.eventId || (activeEvent ? activeEvent.id : 'default_event');

        switch (msg.type) {
          case 'RIDER_UPDATE': {
            const { rider } = msg;
            if (!rider || !rider.id) break;

            // Persist to SQLite
            saveRiderBreadcrumb({
              event_id: eventId,
              participant_id: rider.id,
              lat: rider.lat,
              lon: rider.lon,
              ele: rider.ele || 0,
              speed: rider.speed || 0,
              heading: rider.heading || 0,
              accuracy: rider.accuracy || 0,
              distance_traveled: rider.distanceTraveled || 0,
              status: rider.status || 'active',
              is_sos: rider.isSOS ? 1 : 0,
              is_offcourse: rider.isOffCourse ? 1 : 0,
              checkpoints_json: rider.checkpointsPassed || {},
              timestamp: rider.lastSeen || Date.now()
            });

            // Broadcast to all clients (Spectators & Admin)
            broadcast({
              type: 'RIDER_UPDATE',
              rider: {
                ...rider,
                eventId
              }
            });
            break;
          }

          case 'BATCH_FLUSH': {
            const { batch, participantId } = msg;
            if (Array.isArray(batch) && batch.length > 0) {
              const formattedList = batch.map(b => ({
                event_id: eventId,
                participant_id: b.participantId || participantId || b.id,
                lat: b.lat,
                lon: b.lon,
                ele: b.ele || 0,
                speed: b.speed || 0,
                heading: b.heading || 0,
                accuracy: b.accuracy || 0,
                distance_traveled: b.distanceTraveled || 0,
                status: b.status || 'active',
                is_sos: b.isSOS ? 1 : 0,
                is_offcourse: b.isOffCourse ? 1 : 0,
                checkpoints_json: b.checkpointsPassed || {},
                timestamp: b.timestamp || Date.now()
              }));

              saveBatchBreadcrumbs(formattedList);

              // Broadcast latest point
              const latest = batch[batch.length - 1];
              broadcast({
                type: 'RIDER_UPDATE',
                rider: {
                  ...latest,
                  id: latest.participantId || participantId || latest.id,
                  eventId
                }
              });
            }
            break;
          }

          case 'RIDER_SOS': {
            const { rider, isSOS } = msg;
            if (!rider || !rider.id) break;

            saveRiderBreadcrumb({
              event_id: eventId,
              participant_id: rider.id,
              lat: rider.lat || 0,
              lon: rider.lon || 0,
              ele: rider.ele || 0,
              speed: rider.speed || 0,
              heading: rider.heading || 0,
              accuracy: rider.accuracy || 0,
              distance_traveled: rider.distanceTraveled || 0,
              status: isSOS ? 'sos' : 'active',
              is_sos: isSOS ? 1 : 0,
              is_offcourse: rider.isOffCourse ? 1 : 0,
              checkpoints_json: rider.checkpointsPassed || {},
              timestamp: Date.now()
            });

            broadcast({
              type: 'RIDER_SOS',
              riderId: rider.id,
              isSOS: Boolean(isSOS),
              lat: rider.lat,
              lon: rider.lon,
              timestamp: Date.now()
            });
            break;
          }

          case 'ROUTE_UPDATE': {
            broadcast(msg, ws);
            break;
          }

          case 'PARTICIPANTS_UPDATE': {
            broadcast(msg, ws);
            break;
          }

          case 'CLEAR_ALL_RIDERS': {
            broadcast(msg, ws);
            break;
          }

          case 'PING': {
            ws.send(JSON.stringify({ type: 'PONG', timestamp: Date.now() }));
            break;
          }

          default:
            // Broadcast unknown messages to allow client-to-client signaling if needed
            broadcast(msg, ws);
            break;
        }
      } catch (err) {
        console.error('WS Message Parse Error:', err);
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
    });

    ws.on('error', (err) => {
      console.error('WS Client Error:', err);
      clients.delete(ws);
    });
  });

  // Heartbeat interval to clean dead connections
  const interval = setInterval(() => {
    for (const ws of clients) {
      if (ws.isAlive === false) {
        clients.delete(ws);
        ws.terminate();
      } else {
        ws.isAlive = false;
        ws.ping();
      }
    }
  }, 30000);

  wss.on('close', () => {
    clearInterval(interval);
  });

  return { wss, broadcast };
}
