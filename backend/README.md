# Portfolio application

Use Node.js 20 or later. Keep frontend and backend together. From backend run npm test and npm start. No dependency installation or build is required. Open http://localhost:3000.

## Code layout

- server.js starts the listener and drains requests on shutdown.
- src/config/config.js validates PORT (default 3000) and reads INBOX_DIR.
- src/http/routes.js publishes only approved files, the health check and contact endpoints.
- src/modules/contact/contact.js validates messages and limits submissions.
- src/modules/contact/inbox.js saves records outside this repository.
- tests/routes.test.js verifies the API and compares asset responses with the frontend files.
- ../frontend/index.html loads independent navigation, project filtering and contact modules from src/modules, styles from src/styles and artwork from assets.

## Deploy

Use a supported Node.js LTS release. Run npm test from backend before deployment. Deploy the repository root with node backend/server.js as the start command. Terminate HTTPS at the hosting provider and configure GET /api/health as the health check. Run as an unprivileged account. Static hosting alone only supports GitHub contact drafts.

By default visitors review public GitHub issue drafts. For private submissions set INBOX_DIR to an absolute private persistent directory outside the checkout, accessible only to the service account. GET /api/contact reports the active mode. POST /api/contact accepts JSON with name, email and message. Each successful submission creates a JSON file. No email is sent. Set a retention policy and restrict backups. Rate limits are per process and socket IP. With a proxy or multiple instances, enforce per-client limits at the edge and use persistent shared storage.
