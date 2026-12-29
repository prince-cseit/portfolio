# Prince Kumar Shah · Portfolio

The public website and its owner dashboard run on one Node.js 24 service. No package installation, bundler or separate database service is required.

## Start on a Mac

From this repository's top-level directory, with Node.js 24 installed:

```sh
node -v
npm run setup
npm test
npm start
```

Keep Terminal open. Visit http://localhost:3000 and http://localhost:3000/admin. Use the ADMIN_TOKEN value from the local .env file. Setup generates a random key once and preserves existing settings. Keep this file private. If port 3000 is busy, run `PORT=3001 npm start` and use port 3001 instead. Running without a token locally serves the original profile and a public GitHub issue draft form.

## Docker Compose

Use Docker with Compose v2. If Node is unavailable and .env does not exist, create it in the repository root with the following shell command:

```sh
(umask 077; set -C; printf 'ADMIN_TOKEN=%s\n' "$(openssl rand -hex 32)" > .env)
```

```sh
docker compose config --quiet
docker compose build
docker compose run --rm --no-deps portfolio node --test backend/tests/routes.test.js
docker compose up -d
docker compose ps
curl -fsS http://127.0.0.1:3000/api/health
```

Compose binds to the host loopback address. It runs one unprivileged server with a read-only image and a writable volume mounted at /data. Stop with `docker compose down`. Preserve the volume. Never use the -v option unless intentionally erasing all content and enquiries. A local Node process uses a separate database in ~/.prince-portfolio. To migrate, stop both services and copy the entire data directory, keeping it private and writable by the container's node user.

## Publish and operate

- Use a trusted HTTPS reverse proxy before opening access to the internet. Keep the Node port private. Configure the proxy for 6 MB uploads and request throttling. The built-in five-message limit applies per socket IP per 10-minute window. Proxied traffic can share that limit. Run one instance per volume.
- Sign in at /admin. Edit the profile, projects, skills, education, certificates and blog. Content changes go live together on Publish. Concurrent edits are rejected. Copy unsaved text before refreshing or leaving an idle session for 20 minutes.
- Upload a public portrait and a reviewed PDF in Photo & résumé. These changes publish immediately. The restore buttons return to the original illustration or sample PDF. Uploaded data lives in SQLite, outside Git. Only upload trusted files. Verify personal claims and replace the draft résumé before launch.
- Inbox shows submissions, unread status and email notification state. You can delete individual submissions. Set retention and backup procedures for your deployment. Back up the entire volume while stopped and verify a restore before upgrades. Legacy INBOX_DIR JSON files remain separate and are not imported.
- To enable notification email, add RESEND_API_KEY, MAIL_FROM (verified sender) and MAIL_TO (owner address) together in .env, then recreate the container. Submit a test message and confirm delivery. The alert includes only the message number. The queue retries failed requests up to five attempts. Accepted means the provider accepted the request. Failed messages remain in the dashboard.
- Rotate ADMIN_TOKEN by replacing it with 32 random bytes encoded as hex and restarting the server. Never put credentials in the page, Git, screenshots or issue reports. Protect the owner workstation and use HTTPS. The browser keeps the key in memory only.
- For rollback, retain the previous image and a matching database backup. Check health, dashboard login, file downloads and a contact submission after deployment.

See [backend notes](backend/README.md) for the implementation layout.
