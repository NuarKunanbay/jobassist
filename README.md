# JobAssist

Answer six questions, see real vacancies open to people in Kazakhstan, and prepare a cover letter. A student project for IT Project Management, built with help from Claude (Anthropic).

Needs Node 22.13 or newer. There is nothing to install.

    node server.js      # http://localhost:3000
    npm test            # 36 tests, the last result is in test/run-log.txt

- **Keys:** copy `.env.example` to `.env`. Without keys, letters use a template and emails are not sent. The app says so.
- **Agency account:** create an account on the site, then run `node server.js make-agency email@example.com`.
- **Vacancies:** real remote jobs from Himalayas that are open to Kazakhstan, updated every 6 hours. Agencies add local ones with CSV. Keep the source links: the terms of Himalayas need them.
- **Online, browser version:** GitHub Pages, built by `.github/workflows/site.yml` after each push and every 6 hours. No accounts, AI or email, data stays in the browser of the visitor.
- **Online, full version:** a Docker container with a volume on `/data`. Put the keys and `BASE_URL` in `.env` on the server, never in this repository. Update with `git pull && ./deploy.sh`.
- **Statistics:** create an account, then run `node server.js make-admin email@example.com` (in Docker: `docker exec jobassist node server.js make-admin ...`). A Statistics page appears with visitors, the steps where people stop, where visitors come from, phone or computer, AI use and blocked attempts. The page can download its numbers as CSV and open a CSV file (`date,event,count`); data from a file is always marked and never mixes with live numbers. It keeps daily totals only: no cookies, no IP addresses, no names. The browser version has no statistics.
- **Grafana:** `./grafana/deploy.sh` starts it on port 3311 next to the full version. A small helper copies only the daily totals to a separate file every minute, so Grafana never sees accounts or letters. Choose "Live" or "Sample" at the top; sample data has a yellow banner.

## Security

- Passwords are stored with scrypt, session tokens as hashes in an HttpOnly cookie. A new password signs out other devices.
- Limits for sign-in attempts, new accounts, requests per minute and paid AI texts.
- A strict content policy, HTTPS only, JSON only, and requests from other sites are refused.
- The container has no root user, no extra rights, a read-only disk and is reachable only through the proxy.
- A copy of the database is made every 6 hours, one file for each weekday. The copies are on the same computer.
- GitHub scans the code (CodeQL), secrets and dependencies.

Known limits: one server only; emails of new accounts are not confirmed; no password reset.
