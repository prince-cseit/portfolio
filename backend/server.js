// Run with node backend/server.js. Optional INBOX_DIR must be an absolute,
// private, persistent directory outside the repository. No mail is sent.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const page = fs.readFileSync(path.join(__dirname, '../frontend/index.html'));
const inbox = process.env.INBOX_DIR;
if (inbox) {
  if (!path.isAbsolute(inbox)) throw Error('Use an absolute INBOX_DIR');
  fs.mkdirSync(inbox, { recursive: true, mode: 0o700 });
  const relative = path.relative(fs.realpathSync(path.join(__dirname,'..')), fs.realpathSync(inbox));
  if (!relative.startsWith('..'+path.sep)) throw Error('Keep messages outside the project');
  fs.accessSync(inbox, fs.constants.W_OK);
}

const limits = new Map();
setInterval(() => limits.clear(), 600000).unref();
async function contact(req, send) {
  if (!inbox) return send(503,'Inbox disabled');
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415,'JSON required');
  if (req.headers['sec-fetch-site'] === 'cross-site') return send(403,'Cross-site request');
  const ip = req.socket.remoteAddress;
  if ((limits.get(ip)||0)>=5 || limits.size>=5000) return send(429,'Please try again later');
  let data = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    data += chunk;
    if (Buffer.byteLength(data)>16000) return send(413,'Message too large');
  }
  let values;
  try { values=JSON.parse(data); } catch { return send(400,'Invalid JSON'); }
  const {name,email,message}=values||{};
  if (![name,email,message].every(x=>typeof x==='string' && x.trim()) ||
      name.length>80 || message.length>2000 || email.length>254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(400,'Check your name, email and message');
  limits.set(ip,(limits.get(ip)||0)+1);
  const record={name:name.trim(),email:email.trim(),message:message.trim(),received:new Date().toISOString()};
  await fs.promises.writeFile(path.join(inbox,randomUUID()+'.json'),JSON.stringify(record),{flag:'wx',mode:0o600});
  send(201,'Message saved. Thank you!');
}
const server=http.createServer((req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  const route=req.url.split('?')[0];
  function send(status,message) {
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify(typeof message==='string'?{message}:message));
  }
  if (route==='/api/contact' && req.method==='POST')
    return contact(req,send).catch(()=>send(500,'Unable to save your message'));
  if (!['GET','HEAD'].includes(req.method)) return send(405,'Method not allowed');
  if (route==='/api/health') return send(200,{status:'ok'});
  if (route==='/api/contact') return send(200,{privateInbox:Boolean(inbox)});
  if (route!=='/' && route!=='/index.html') return send(404,'Not found');
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
  res.end(page);
});
server.requestTimeout=20000;
server.listen(Number(process.env.PORT||3000));
