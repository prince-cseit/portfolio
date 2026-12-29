const fs = require('node:fs');
const path = require('node:path');
const { inbox } = require('../config/config');
const contact = require('../modules/contact/contact');

// Only explicitly published assets can be read over HTTP.
const assets = new Map([
  ['index.html','text/html; charset=utf-8'],
  ['src/styles/styles.css','text/css; charset=utf-8'],
  ['assets/hero.svg','image/svg+xml'],
  ['resume.pdf','application/pdf'],
  ...['navigation.js','projects.js','contact.js'].map(name => ['src/modules/'+name,'text/javascript; charset=utf-8'])
]);

module.exports = function handleRequest(req,res) {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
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
  const name = route === '/' ? 'index.html' : route.slice(1);
  if (!assets.has(name)) return send(404,'Not found');
  fs.readFile(path.join(__dirname,'../../../frontend',name),(error,data)=>{
    if (error) return send(404,'Not found');
    if (name === 'assets/hero.svg') res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'");
    res.setHeader('Cache-Control', 'no-cache');
    res.writeHead(200,{'Content-Type':assets.get(name)});
    res.end(data);
  });
};
