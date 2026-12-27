# JobAssist

Answer six questions, see real vacancies open to people in Kazakhstan, and prepare a cover letter. A student project for IT Project Management, built with help from Claude (Anthropic).

Needs Node 22.13 or newer. There is nothing to install.

    node server.js      # http://localhost:3000
    npm test            # 30 tests, the last result is in test/run-log.txt

- **Keys:** copy `.env.example` to `.env`. Without keys, letters use a template and emails are not sent. The app says so.
- **Agency account:** create an account on the site, then run `node server.js make-agency email@example.com`.
- **Vacancies:** real remote jobs from Himalayas that are open to Kazakhstan, updated every 6 hours. Agencies add local ones with CSV. Keep the source links: the terms of Himalayas need them.
- **Online, browser version:** GitHub Pages, built by `.github/workflows/site.yml` after each push and every 6 hours. No accounts, AI or email, data stays in the browser of the visitor.
- **Online, full version:** `render.yaml` describes a free demo server. It sleeps when nobody uses it, and all accounts are lost at each restart. For real use choose a paid plan, add a disk on `/data` and remove `DEMO`. Any host that runs the Dockerfile with a disk on `/data` also works. Set `BASE_URL` to the https address and add the keys in the settings of the host, never in this repository.

Known limits: one server only; emails of new accounts are not confirmed; no password reset.
