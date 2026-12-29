const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// Test the public configuration without touching any real inbox.
delete process.env.INBOX_DIR;
const routes = require('./routes');
test('serve the complete portfolio and protect server files', async t => {
  const server = http.createServer(routes);
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port;
  const page = await (await fetch(url)).text();
  const links = [...page.matchAll(/(?:src|href)="([\w.-]+)"/g)].map(match => match[1]);
  assert.equal(links.length,6);
  for (const name of ['index.html',...links]) {
    const response = await fetch(url+'/'+name);
    assert.equal(response.status,200);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),fs.readFileSync(path.join(__dirname,'../frontend',name)));
  }
  assert.equal((await fetch(url+'/server.js')).status,404);
  assert.equal((await fetch(url+'/api/contact',{method:'POST'})).status,503);
  assert.deepEqual(await (await fetch(url+'/api/health')).json(),{status:'ok'});
});
