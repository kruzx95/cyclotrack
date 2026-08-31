import WebSocket from '../backend/node_modules/ws/index.js';
import http from 'http';

async function testSpectatorRole() {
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
    ws.send(JSON.stringify({
      id: 2,
      method: 'Runtime.evaluate',
      params: { expression: "localStorage.setItem('cyclotrack_last_role', 'spectator'); location.reload();" }
    }));
  });

  ws.on('message', (data) => {
    const msg = JSON.parse(data);
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error('💥 EXCEPTION IN SPECTATOR ROLE:', JSON.stringify(msg.params.exceptionDetails, null, 2));
    }
  });

  setTimeout(() => {
    ws.close();
    process.exit(0);
  }, 3000);
}

testSpectatorRole().catch(console.error);
