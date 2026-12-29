const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// Test the public configuration without touching any real inbox.
delete process.env.INBOX_DIR;
const routes = require('../src/http/routes');
test('serve the complete portfolio and protect server files', async t => {
  const server = http.createServer(routes);
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port;
  const page = await (await fetch(url)).text();
  const links = [...page.matchAll(/(?:src|href)="([\w.\/-]+)"/g)].map(match => match[1]);
  assert.equal(links.length,6);
  for (const name of ['index.html',...links]) {
    const response = await fetch(url+'/'+name);
    assert.equal(response.status,200);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),fs.readFileSync(path.join(__dirname,'../../frontend',name)));
  }
  assert.equal((await fetch(url+'/server.js')).status,404);
  assert.equal((await fetch(url+'/api/contact',{method:'POST'})).status,503);
  assert.deepEqual(await (await fetch(url+'/api/health')).json(),{status:'ok'});
});

test('reject invalid configuration and validate private contact requests', async t => {
  const os = require('node:os');
  const { spawnSync } = require('node:child_process');
  const entry = path.resolve(__dirname, '../server.js');
  const bad = spawnSync(process.execPath,[entry],{env:{...process.env,PORT:'invalid'},timeout:3000});
  assert.match(bad.stderr.toString(), /PORT must be/);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),'portfolio-test-'));
  t.after(() => fs.rmSync(temp,{recursive:true,force:true}));
  process.env.INBOX_DIR = temp;
  t.after(() => { delete process.env.INBOX_DIR; });
  for (const key of Object.keys(require.cache)) {
    if (key.startsWith(path.resolve(__dirname,'../src')+path.sep)) delete require.cache[key];
  }
  const server = http.createServer(require('../src/http/routes'));
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => server.close());
  const endpoint = 'http://127.0.0.1:'+server.address().port+'/api/contact';
  const submit = message => fetch(endpoint,{
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:'Example',email:'example@example.org',message})
  });
  assert.equal((await submit(' ')).status,400);
  assert.equal((await submit('x'.repeat(2001))).status,400);
  for (let i=0; i<5; i++) assert.equal((await submit('test')).status,201);
  assert.equal((await submit('test')).status,429);
  assert.equal(fs.readdirSync(temp).length,5);
});
