// CLI kill switch: npm run disconnect
const { LocalAuth } = require('whatsapp-web.js');
const fs = require('fs');
const path = require('path');

const sessionDir = path.join(__dirname, '..', 'session');
if (fs.existsSync(sessionDir)) {
  fs.rmSync(sessionDir, { recursive: true, force: true });
  console.log('[Disconnect] Session wiped. Your number is fully delinked.');
} else {
  console.log('[Disconnect] No session found.');
}
