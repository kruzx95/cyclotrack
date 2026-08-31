import WebSocket from '../backend/node_modules/ws/index.js';
import http from 'http';

async function clickSpectatorCard() {
  const targets = await new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9222/json/list', (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });

  const page = targets.find(t => t.type === 'page' && t.url.includes('5173'));
  const ws = new WebSocket(page.webSocketDebuggerUrl);

  ws.on('open', () => {
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.enable' }));
    // Trigger role switch to spectator directly in React state
    ws.send(JSON.stringify({
      id: 2,
      method: 'Runtime.evaluate',
      params: { expression: `
        const spectatorCard = document.querySelectorAll('.glass-card')[1];
        if (spectatorCard) spectatorCard.click();
      ` }
    }));
  });

  ws.on('message', (data) => {
    const msg = JSON.parse(data);
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error('💥 EXCEPTION IN SPECTATOR VIEW:', JSON.stringify(msg.params.exceptionDetails, null, 2));
    }
  });

  setTimeout(() => {
    ws.close();
    process.exit(0);
  }, 2500);
}

clickSpectatorCard().catch(console.error);
