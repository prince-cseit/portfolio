const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { inbox } = require('../../config/config');
if (inbox) {
  if (!path.isAbsolute(inbox)) throw Error('Use an absolute INBOX_DIR');
  fs.mkdirSync(inbox, { recursive: true, mode: 0o700 });
  const relative = path.relative(fs.realpathSync(path.join(__dirname,'../../../..')), fs.realpathSync(inbox));
  if (!relative.startsWith('..'+path.sep)) throw Error('Keep messages outside the project');
  fs.accessSync(inbox, fs.constants.W_OK);
}

async function save({name,email,message}) {
  const record={name:name.trim(),email:email.trim(),message:message.trim(),received:new Date().toISOString()};
  await fs.promises.writeFile(path.join(inbox,randomUUID()+'.json'),JSON.stringify(record),{flag:'wx',mode:0o600});
}
module.exports = { save };
