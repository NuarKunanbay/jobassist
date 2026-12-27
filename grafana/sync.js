'use strict';
// Every minute copies the daily totals to a separate file for Grafana. Grafana never sees accounts, letters or passwords.
const {DatabaseSync} = require('node:sqlite');
const SRC = process.env.DB_PATH || '/data/jobassist.db', OUT = process.env.OUT || '/out/usage.db';
const out = new DatabaseSync(OUT);
out.exec('DROP TABLE IF EXISTS usage; DROP TABLE IF EXISTS people; DROP TABLE IF EXISTS synced; CREATE TABLE usage (day TEXT, name TEXT, n INTEGER); VACUUM;');
function sync() {
  const src = new DatabaseSync(SRC, {readOnly: true});
  let rows; try { rows = src.prepare('SELECT day, name, n FROM stats').all(); } finally { src.close(); }
  out.exec('BEGIN; DELETE FROM usage;');
  try { const add = out.prepare('INSERT INTO usage VALUES (?,?,?)'); for (const r of rows) add.run(r.day, r.name, r.n); out.exec('COMMIT'); }
  catch (e) { out.exec('ROLLBACK'); throw e; }
}
if (process.argv[2] === 'once') sync();
else { const run = () => { try { sync(); } catch (e) { console.error(new Date().toISOString(), e.message); } }; run(); setInterval(run, 60e3); }
