'use strict';
// Every minute copies the daily totals to a separate file for Grafana. Grafana never sees accounts, letters or passwords.
const fs = require('node:fs'), {DatabaseSync} = require('node:sqlite'), {readUsage} = require('../public/engine.js');
const SRC = process.env.DB_PATH || '/data/jobassist.db', OUT = process.env.OUT || '/out/usage.db';
const sampleFile = readUsage(fs.readFileSync(__dirname + '/sample-usage.csv', 'utf8')).rows;
const group = process.env.GROUP_FILE && fs.existsSync(process.env.GROUP_FILE)
  ? fs.readFileSync(process.env.GROUP_FILE, 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(',')) : []; // kind,label,people
const out = new DatabaseSync(OUT);
out.exec(`CREATE TABLE IF NOT EXISTS usage (source TEXT, day TEXT, name TEXT, n INTEGER);
  CREATE TABLE IF NOT EXISTS people (kind TEXT, label TEXT, n INTEGER); CREATE TABLE IF NOT EXISTS synced (at TEXT);`);
function sync() {
  const src = new DatabaseSync(SRC, {readOnly: true});
  let live; try { live = src.prepare('SELECT day, name, n FROM stats').all(); } finally { src.close(); }
  const shift = Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(sampleFile.at(-1).day); // the sample always ends today
  const sample = sampleFile.map(r => ({...r, day: new Date(Date.parse(r.day) + shift).toISOString().slice(0, 10)}));
  out.exec('BEGIN; DELETE FROM usage; DELETE FROM people; DELETE FROM synced;');
  try {
    const add = out.prepare('INSERT INTO usage VALUES (?,?,?,?)');
    for (const r of live) add.run('live', r.day, r.name, r.n);
    for (const r of sample) add.run('sample', r.day, r.name, r.n);
    for (const [kind, label, n] of group) out.prepare('INSERT INTO people VALUES (?,?,?)').run(kind, label, +n);
    out.prepare('INSERT INTO synced VALUES (?)').run(new Date().toISOString());
    out.exec('COMMIT');
  } catch (e) { out.exec('ROLLBACK'); throw e; }
}
if (process.argv[2] === 'once') sync();
else { const run = () => { try { sync(); } catch (e) { console.error(new Date().toISOString(), e.message); } }; run(); setInterval(run, 60e3); }
