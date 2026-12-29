# Portfolio server

Use Node.js 20 or later. Keep the sibling frontend directory alongside backend. No external packages are required.

From the repository root run `node backend/server.js` and open http://localhost:3000. Inside backend, use `npm start` or `npm test`.

- server.js starts the HTTP listener. PORT defaults to 3000.
- routes.js serves an allowlist of frontend files and handles GET /api/health and GET /api/contact.
- contact.js validates POST /api/contact and limits submissions per connection IP.
- inbox.js writes messages as JSON files. config.js reads settings from the environment.

By default, the site opens public GitHub issue drafts. To enable private messages, set INBOX_DIR to an absolute, private, persistent directory outside the checkout before starting the server. Restrict access to the server account. Messages stay on disk until removed. This does not send email.
