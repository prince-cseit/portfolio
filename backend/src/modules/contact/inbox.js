const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {randomUUID}=require('node:crypto');
const {inbox}=require('../../config/config');
const {ADMIN_TOKEN, DATA_DIR, RESEND_API_KEY, MAIL_FROM, MAIL_TO}=process.env;
if (ADMIN_TOKEN && !/^[A-Za-z0-9_-]{32,128}$/.test(ADMIN_TOKEN)) throw Error('Use a random ADMIN_TOKEN from npm run setup');
const enabled=Boolean(ADMIN_TOKEN);
const notifications=Boolean(RESEND_API_KEY && MAIL_FROM && MAIL_TO);
if ([RESEND_API_KEY,MAIL_FROM,MAIL_TO].some(Boolean) && (!notifications || !enabled)) {
  throw Error('Email requires ADMIN_TOKEN, RESEND_API_KEY, MAIL_FROM and MAIL_TO');
}
if(process.env.NODE_ENV==='production' && (!enabled || !DATA_DIR)) throw Error('Set ADMIN_TOKEN and DATA_DIR before production start');
const dir=DATA_DIR || inbox || path.join(os.homedir(),'.prince-portfolio');
let db;
if (enabled) {
  if (!path.isAbsolute(dir)) throw Error('Use an absolute DATA_DIR');
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const relative=path.relative(fs.realpathSync(path.join(__dirname,'../../../..')), fs.realpathSync(dir));
  if (!relative.startsWith('..'+path.sep)) throw Error('Keep DATA_DIR outside the project');
  db=new DatabaseSync(path.join(dir,'portfolio.sqlite'));
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=5000;
    PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, document TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS media (kind TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT, message TEXT,
      received TEXT, seen INTEGER DEFAULT 0, status TEXT, delivery TEXT UNIQUE,
      attempts INTEGER DEFAULT 0, retry INTEGER DEFAULT 0);
    CREATE INDEX IF NOT EXISTS pending ON messages(status,retry);
  `);
}
function save({name,email,message}) {
  db.prepare('INSERT INTO messages(name,email,message,received,status,delivery) VALUES(?,?,?,?,?,?)')
    .run(name.trim(),email.trim(),message.trim(),new Date().toISOString(),notifications?'queued':'disabled',randomUUID());
}
// Only send an alert. Visitor names, addresses and messages stay in the inbox.
let busy=false;
async function deliver(request=fetch) {
  if (!notifications || busy) return;
  busy=true;
  try {
    const row=db.prepare("SELECT id,delivery,attempts FROM messages WHERE status='queued' AND retry<=? ORDER BY id LIMIT 1").get(Date.now());
    if (!row) return;
    let ok=false;
    try {
      const r=await request('https://api.resend.com/emails',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
        headers:{Authorization:'Bearer '+RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':row.delivery},
        body:JSON.stringify({from:MAIL_FROM,to:[MAIL_TO],subject:'New portfolio enquiry',text:'Open your portfolio dashboard to read message #'+row.id+'.'})
      });
      ok=r.ok;
    } catch { /* retry without logging credentials */ }
    const status=ok?'accepted':row.attempts>=4?'failed':'queued';
    db.prepare('UPDATE messages SET status=?, attempts=attempts+1, retry=? WHERE id=?')
      .run(status,Date.now()+60000*2**row.attempts,row.id);
  } finally {busy=false}
}
if (notifications && !process.env.NODE_TEST_CONTEXT) setInterval(()=>deliver().catch(()=>console.error('Notification queue unavailable')),15000).unref();
module.exports={db,enabled,notifications,save,deliver};
