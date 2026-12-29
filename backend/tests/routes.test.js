const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const os=require('node:os');
const crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'portfolio-test-'));
const token=crypto.randomBytes(32).toString('hex');
Object.assign(process.env,{ADMIN_TOKEN:token,DATA_DIR:temp,RESEND_API_KEY:'mock',MAIL_FROM:'owner@example.org',MAIL_TO:'owner@example.org'});
const routes=require('../src/http/routes');
const store=require('../src/modules/contact/inbox');
const auth={Authorization:'Bearer '+token};
const server=http.createServer(routes);
let url;
const call=(route,method='GET',body,headers=auth)=>fetch(url+route,{method,headers,body});
test.before(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  url='http://127.0.0.1:'+server.address().port;
});
test.after(()=>{
  server.close();store.db.close();fs.rmSync(temp,{recursive:true,force:true});
});
test('serve public and dashboard assets and keep database private',async()=>{
  for(const page of ['/','/admin']){
    const response=await fetch(url+page);
    assert.equal(response.status,200);
    const html=await response.text();
    assert.ok(!html.includes(token));
    const links=[...html.matchAll(/(?:src|href)="([\w.\/-]+)"/g)].map(x=>x[1].startsWith('/')?x[1].slice(1):x[1]).filter(Boolean);
    assert.ok(links.length>=3);
    for(const name of links){
      const asset=await fetch(url+'/'+name);
      assert.equal(asset.status,200,name);
      assert.deepEqual(Buffer.from(await asset.arrayBuffer()),fs.readFileSync(path.resolve(__dirname,'../../frontend',name)));
    }
  }
  for(const name of ['server.js','portfolio.sqlite','.env','backend/server.js'])assert.equal((await fetch(url+'/'+name)).status,404);
  assert.equal((await fetch(url+'/api/admin/dashboard')).status,401);
  assert.equal((await call('/api/admin/messages','GET',undefined,{...auth,'sec-fetch-site':'cross-site'})).status,403);
  assert.equal((await fetch(url+'/api/health')).status,200);
});
test('publish escaped content, reject stale changes and unsupported links',async()=>{
  const {content,revision}=await (await call('/api/admin/dashboard')).json();
  const publish=()=>call('/api/admin/content','PUT',JSON.stringify({content,revision}));
  content.intro='<strong>New intro</strong>';
  content.certificates.push({title:'Course',issuer:'Demo',url:'javascript:void(0)'});
  assert.equal((await publish()).status,400);
  content.certificates[0].url='https://example.org/verify';
  assert.equal((await publish()).status,200);
  assert.equal((await publish()).status,409);
  const html=await (await fetch(url)).text();
  assert.match(html,/&lt;strong&gt;New intro/);
  assert.match(html,/example.org\/verify/);
  assert.doesNotMatch(html,/<!--about-->/);
  assert.match(html,/NaturallyGood/);
  const check=spawnSync(process.execPath,['-e',"const {read}=require('./src/http/content');if(read().revision!==1)process.exit(1)"],{cwd:path.join(__dirname,'..')});
  assert.equal(check.status,0);
});
test('owner can replace and reset photo and PDF',async()=>{
  for(const [kind,route,data] of [['resume','/resume.pdf',fs.readFileSync(path.resolve(__dirname,'../../frontend/resume.pdf'))],['photo','/profile-photo',Buffer.from('ffd8ff0011ffd9','hex')]]){
    const target='/api/admin/'+kind;
    assert.equal((await call(target,'PUT','bad')).status,415);
    assert.equal((await call(target,'PUT',data)).status,200);
    assert.deepEqual(Buffer.from(await (await fetch(url+route)).arrayBuffer()),data);
    assert.equal((await call(target,'DELETE')).status,200);
  }
  assert.equal((await fetch(url+'/profile-photo')).status,404);
});
test('inbox validation, throttling, private alerts, retry, read and delete',async()=>{
  const submit=message=>call('/api/contact','POST',JSON.stringify({name:'Sample',email:'sample@example.org',message}),{'Content-Type':'application/json'});
  assert.equal((await submit(' ')).status,400);
  assert.equal((await submit('x'.repeat(2001))).status,400);
  for(let i=0;i<5;i++)assert.equal((await submit('private text')).status,201);
  assert.equal((await submit('sixth')).status,429);
  const list=async()=> (await call('/api/admin/messages')).json();
  assert.equal((await list()).unread,5);
  let request;
  await store.deliver(async(u,opts)=>{request=opts;return {ok:false}});
  assert.ok(!request.body.includes('private text'));
  assert.ok(!request.body.includes('sample@example.org'));
  assert.equal(store.db.prepare('SELECT attempts FROM messages WHERE id=1').get().attempts,1);
  store.db.exec('UPDATE messages SET retry=0');
  await store.deliver(async()=>({ok:true}));
  assert.equal((await list()).rows.at(-1).status,'accepted');
  await call('/api/admin/messages/1','PATCH');
  assert.equal((await list()).unread,4);
  await call('/api/admin/messages/1','DELETE');
  assert.equal((await list()).total,4);
});
test('reject invalid port and refuse incomplete production setup',()=>{
  for(const env of [{PORT:'bad'},{NODE_ENV:'production',ADMIN_TOKEN:''}]){
    const run=spawnSync(process.execPath,['-e',"require('./src/http/routes')"],{cwd:path.join(__dirname,'..'),env:{...process.env,...env},timeout:3000});
    assert.equal(run.status,1);
  }
});
