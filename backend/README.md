# Application server

Use Node.js 24. From this directory run npm run setup, npm test and npm start. The frontend is served by the same process. See [deployment instructions](../README.md) for Docker, environment variables and backup steps.

- server.js loads the root .env and manages startup and shutdown.
- src/config/config.js validates the port.
- src/http/routes.js restricts static files and exposes health, public contact and authenticated owner endpoints.
- src/http/admin.js checks the owner key, limits requests and manages content revisions, messages and media.
- src/http/content.js validates and renders structured profile data using defaults.json and the public HTML template.
- src/modules/contact/contact.js validates public submissions.
- src/modules/contact/inbox.js manages SQLite and the email outbox.
- tests/routes.test.js exercises the routes with isolated data and simulated email responses.
- ../frontend/admin.html, admin.js and studio.css implement the owner interface.
