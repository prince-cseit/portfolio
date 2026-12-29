const {timingSafeEqual,createHash}=require('node:crypto');
const {db,enabled,notifications}=require('../modules/contact/inbox');
const {read,publish,clean,schema}=require('./content');
const failures=new Map();
setInterval(()=>failures.clear(),300000).unref();
const digest=s=>createHash('sha256').update(s).digest();
async function body(req,max){
  const chunks=[];
  let size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if(size>max) throw Error('Size limit exceeded');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
module.exports=async function admin(req,send) {
  if(!enabled) return send(503,'Run npm run setup on the server and restart to enable administration.');
  const ip=req.socket.remoteAddress;
  if(req.headers['sec-fetch-site']==='cross-site') return send(403,'Use the same site');
  if(!timingSafeEqual(digest(req.headers.authorization||''),digest('Bearer '+process.env.ADMIN_TOKEN))){
    if((failures.get(ip)||0)>=10 || failures.size>=5000) return send(429,'Too many attempts');
    failures.set(ip,(failures.get(ip)||0)+1);
    return send(401,'Check your admin key');
  }
  const url=new URL(req.url,'http://localhost');
  const action=url.pathname.slice('/api/admin/'.length);
  const method=req.method;
  if(method==='GET' && action==='dashboard')return send(200,{...read(),schema,notifications});
  if(method==='GET' && action==='messages'){
    const offset=Number(url.searchParams.get('offset'));
    if(!Number.isSafeInteger(offset)||offset<0)return send(400,'Invalid page');
    const rows=db.prepare('SELECT id,name,email,message,received,status,seen FROM messages ORDER BY id DESC LIMIT 20 OFFSET ?').all(offset);
    return send(200,{rows,...db.prepare('SELECT count(*) AS total, count(*) FILTER(WHERE seen=0) AS unread FROM messages').get()});
  }
  const match=action.match(/^messages\/(\d+)$/);
  if(match && ['PATCH','DELETE'].includes(method)){
    const sql=method==='DELETE'?'DELETE FROM messages WHERE id=?':'UPDATE messages SET seen=1-seen WHERE id=?';
    return db.prepare(sql).run(Number(match[1])).changes?send(200,'Updated'):send(404,'Message missing');
  }
  if(action==='content' && method==='PUT'){
    let revision,document;
    try{
      const input=JSON.parse((await body(req,512000)).toString());
      revision=input.revision;
      if(!Number.isSafeInteger(revision))throw Error('Missing revision');
      document=clean(input.content);
    }catch(err){return send(400,err instanceof SyntaxError?'Invalid document':err.message)}
    return publish(revision,document)?send(200,{revision:revision+1}):send(409,'Page changed in another session. Reload before publishing.');
  }
  if(['photo','resume'].includes(action)){
    if(method==='DELETE'){
      db.prepare('DELETE FROM media WHERE kind=?').run(action);
      return send(200,'Restored original');
    }
    if(method==='PUT'){
      let data;
      try{data=await body(req,5*1024*1024)}catch{return send(413,'Maximum file size is 5 MB')}
      const photo=action==='photo';
      const valid=photo?data.subarray(0,3).toString('hex')==='ffd8ff' && data.subarray(-2).toString('hex')==='ffd9':
        data.subarray(0,5).toString()==='%PDF-' && data.subarray(-1024).includes('%%EOF');
      if(!valid)return send(415,'Expected a JPEG portrait or PDF résumé');
      db.prepare('INSERT OR REPLACE INTO media VALUES(?,?,?)').run(action,photo?'image/jpeg':'application/pdf',data);
      return send(200,'File published');
    }
  }
  return send(404,'Unknown dashboard operation');
};
