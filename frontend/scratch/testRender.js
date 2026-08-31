// Test rendering App with SSR/JSDOM to catch any runtime React exception
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import App from '../src/App.jsx';

// Polyfill minimal browser globals
global.window = {
  location: { protocol: 'http:', host: 'localhost:3001' },
  addEventListener: () => {},
  removeEventListener: () => {}
};
global.localStorage = {
  getItem: () => 'spectator',
  setItem: () => {}
};
global.sessionStorage = {
  getItem: () => null,
  setItem: () => {}
};
global.navigator = {
  onLine: true,
  userAgent: 'node'
};
global.fetch = async (url) => {
  return {
    ok: true,
    json: async () => ({ id: 'default_event', name: 'Test Event' })
  };
};

try {
  const html = ReactDOMServer.renderToString(React.createElement(App));
  console.log('✅ App rendered successfully without crash! Output length:', html.length);
} catch (err) {
  console.error('❌ Render error:', err);
}
