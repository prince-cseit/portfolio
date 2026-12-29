// Run with node backend/server.js. Optional INBOX_DIR must be an absolute,
// private, persistent directory outside the repository. No mail is sent.
const http = require('node:http');
const { port } = require('./config');
const routes = require('./routes');
const server = http.createServer(routes);
server.requestTimeout = 20000;
server.listen(port);
