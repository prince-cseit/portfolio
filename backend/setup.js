const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const file = path.resolve(__dirname, '../.env');
try {
  fs.writeFileSync(file, 'ADMIN_TOKEN='+crypto.randomBytes(32).toString('hex')+'\n', {flag:'wx', mode:0o600});
  console.log('Admin key created in .env. Keep this file private. Run npm start and visit /admin.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('Kept existing .env. Check ADMIN_TOKEN before starting.');
}
