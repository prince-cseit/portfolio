// Run with node backend/server.js. Optional INBOX_DIR must be an absolute,
// private, persistent directory outside the repository. No mail is sent.
const http = require('node:http');
const { port } = require('./src/config/config');
const routes = require('./src/http/routes');
const server = http.createServer(routes);
server.requestTimeout = 20000;
server.listen(port);

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
