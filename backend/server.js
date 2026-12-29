const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
if (Number(process.versions.node.split('.')[0]) < 24) {
  console.error('Install Node.js 24 or use Docker Compose. Current version: '+process.version);
  process.exit(1);
}
const file=path.resolve(__dirname,'../.env');
if (fs.existsSync(file)) process.loadEnvFile(file);
process.umask(0o077);
const {port}=require('./src/config/config');
const routes=require('./src/http/routes');
const host=process.env.HOST || '127.0.0.1';
const server=http.createServer(routes);
server.requestTimeout=20000;
server.headersTimeout=10000;
server.on('error',err=>{
  console.error(err.code==='EADDRINUSE' ? 'Port '+port+' is busy. Try PORT=3001 npm start.' : err.message);
  process.exitCode=1;
});
server.listen(port,host,()=>{
  const url='http://localhost:'+port;
  console.log('Portfolio running at '+url);
  console.log(process.env.ADMIN_TOKEN ? 'Dashboard: '+url+'/admin' : 'Read-only profile. Run npm run setup and restart to enable the dashboard and private inbox.');
});
function shutdown(){
  server.close(()=>process.exit(0));
  setTimeout(()=>process.exit(1),10000).unref();
}
process.once('SIGTERM',shutdown);
process.once('SIGINT',shutdown);
