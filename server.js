const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const page = fs.readFileSync(path.join(__dirname, '../frontend/index.html'));
const routes = new Map([
  ['/', ['text/html; charset=utf-8', page]],
  ['/index.html', ['text/html; charset=utf-8', page]],
  ['/api/health', ['application/json', '{"status":"ok"}']]
]);
http.createServer((req, res) => {
  if (!['GET','HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    return res.end();
  }
  const route = routes.get(req.url.split('?')[0]);
  if (!route) {
    res.writeHead(404);
    return res.end('Not found');
  }
  res.writeHead(200, {'Content-Type': route[0], 'X-Content-Type-Options':'nosniff'});
  res.end(route[1]);
}).listen(Number(process.env.PORT || 3000));
