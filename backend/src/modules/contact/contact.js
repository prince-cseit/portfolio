const { inbox } = require('../../config/config');
const { save } = require('./inbox');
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
  if ((limits.get(ip)||0)>=5) return send(429,'Please try again later');
  limits.set(ip,(limits.get(ip)||0)+1);
  await save({name,email,message});
  send(201,'Message saved. Thank you!');
}
module.exports = contact;
