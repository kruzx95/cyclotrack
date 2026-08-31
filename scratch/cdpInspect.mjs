// Chrome CDP client to inspect console logs and runtime errors
import WebSocket from '../backend/node_modules/ws/index.js';
import http from 'http';

async function inspectPage() {
  const targets = await new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9222/json/list', (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });

  const page = targets.find(t => t.type === 'page' && t.url.includes('5173'));
  if (!page) {
    console.error('Page target not found:', targets);
    return;
  }

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  ws.on('open', () => {
    console.log('Connected to CDP!');
    ws.send(JSON.stringify({ id: 1, method: 'Console.enable' }));
    ws.send(JSON.stringify({ id: 2, method: 'Runtime.enable' }));
    ws.send(JSON.stringify({ id: 3, method: 'Page.enable' }));
    ws.send(JSON.stringify({ id: 4, method: 'Page.reload' }));
  });

  ws.on('message', (data) => {
    const msg = JSON.parse(data);
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error('💥 RUNTIME EXCEPTION:', JSON.stringify(msg.params.exceptionDetails, null, 2));
    }
    if (msg.method === 'Console.messageAdded') {
      console.log('📝 CONSOLE MSG:', msg.params.message.level, msg.params.message.text);
    }
    if (msg.method === 'Runtime.consoleAPICalled') {
      console.log('🗣️ CONSOLE API:', msg.params.type, msg.params.args.map(a => a.value || a.description || JSON.stringify(a)).join(' '));
    }
  });

  setTimeout(() => {
    console.log('Finished capturing logs.');
    ws.close();
    process.exit(0);
  }, 4000);
}

inspectPage().catch(console.error);
