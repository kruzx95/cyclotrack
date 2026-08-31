// Test CSV Export output
import { exportRaceResultsToCSV } from '../frontend/src/utils/csvExport.js';

// Mock DOM download
global.document = {
  body: {
    appendChild: () => {},
    removeChild: () => {}
  },
  createElement: () => ({
    setAttribute: (k, v) => console.log(`[Link Attribute] ${k} =`, v.slice ? v.slice(0, 50) : v),
    click: () => console.log('[Link Click] Triggered CSV download successfully!')
  })
};
global.URL = {
  createObjectURL: (blob) => 'blob:http://localhost:5173/mock-uuid',
  revokeObjectURL: () => {}
};
global.Blob = class MockBlob {
  constructor(content, options) {
    this.content = content;
    this.options = options;
    console.log('✅ Generated CSV Content Preview:\n');
    console.log(content[0].slice(0, 500));
    console.log('\n... [Truncated for brevity]');
  }
};

const sampleRiders = {
  '101': { id: '101', bib: '101', name: 'Ahmad Fauzi', speed: 28.4, distanceTraveled: 18.5, ele: 350, batteryLevel: 92, status: 'active', isSOS: false },
  '102': { id: '102', bib: '102', name: 'Budi Santoso', speed: 25.1, distanceTraveled: 17.2, ele: 345, batteryLevel: 78, status: 'active', isSOS: false },
  '103': { id: '103', bib: '103', name: 'Cahyo Wibowo', speed: 0.0, distanceTraveled: 14.8, ele: 320, batteryLevel: 15, status: 'sos', isSOS: true }
};

exportRaceResultsToCSV({
  eventName: 'Gravel_Endurance_2026',
  riders: sampleRiders
});
