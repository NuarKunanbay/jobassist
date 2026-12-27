const test = require('node:test'), assert = require('node:assert/strict');
const E = require('../public/engine.js'), D = require('../public/data.js'), JOBS = require('./sample-jobs.js');
const P = D.DEMO;

test('U-01 remote-only user gets only remote vacancies (BUG-01)', () => { for (const city of D.CITIES) { const l = E.match({...P, city, format:'remote', min:0, max:9999}, JOBS); assert.ok(l.length); assert.ok(l.every(m => m.job.format === 'remote')); } });
test('U-02 city-only user gets no other city (BUG-01)', () => { const l = E.match({...P, format:'city', min:0, max:9999}, JOBS); assert.ok(l.length); assert.ok(l.every(m => m.job.city === P.city && m.job.format !== 'remote')); });
test('U-03 scores are 0 to 100 and sorted', () => { const l = E.match({...P, min:0, max:9999}, JOBS).map(m => m.total); assert.ok(l.every(x => x >= 0 && x <= 100)); assert.deepEqual(l, [...l].sort((a, b) => b - a)); });
test('U-04 perfect candidate gets 100 points', () => { const j = JOBS[0]; assert.equal(E.score({...P, field:j.field, level:j.level, skills:j.skills}, j).total, 100); });
test('U-05 wrong salary range is refused (UX-02)', () => { assert.match(E.checkSalary(700, 600), /bigger/); assert.equal(E.checkSalary(200, 600), ''); });
test('U-06 vacancies outside the salary range are hidden', () => { const l = E.match({...P, min:300, max:400}, JOBS); assert.ok(l.length); assert.ok(l.every(m => m.job.max >= 300 && m.job.min <= 400)); });
test('U-07 every template letter fits on one page', () => { for (const job of JOBS) for (const tone of ['formal','friendly']) assert.ok(E.letter(P, {job, ...E.score(P, job)}, tone).length <= E.LIMIT); });
test('U-14 a letter for a job board vacancy does not paste its description', () => { const job = {...JOBS[0], url:'https://himalayas.app/x', about:'We are a big company.'}; for (const tone of ['formal','friendly']) assert.doesNotMatch(E.letter(P, {job, ...E.score(P, job)}, tone), /big company/); });
test('U-08 a long letter is shortened and keeps the signature', () => { const t = E.fitOnePage('Dear team,\n\n' + 'I can help. '.repeat(250) + '\n\nBest regards,\nAigerim'); assert.ok(t.length <= E.LIMIT); assert.ok(t.endsWith('Best regards,\nAigerim')); });
test('U-09 the letter key changes with the profile, not with the order of skills', () => { const k = E.letterKey(P, 'J06', 'formal'); assert.equal(k, E.letterKey({...P, skills:[...P.skills].reverse()}, 'J06', 'formal')); assert.notEqual(k, E.letterKey({...P, level:'Middle'}, 'J06', 'formal')); });
test('U-10 500 invitations take 5 working days', () => { const r = E.planInvites(Array.from({length:500}, (_, i) => `c${i}@example.com`).join('\n'), '2026-11-19'); assert.deepEqual(r.days.map(d => d.date), ['2026-11-19','2026-11-20','2026-11-23','2026-11-24','2026-11-25']); assert.ok(r.days.every(d => d.emails.length === 100)); });
test('U-11 repeated and wrong emails are not planned (US-09)', () => { const r = E.planInvites('a@x.com A@x.com a@b..com .a@x.com a..b@x.com a@-x.com no', '2026-11-19'); assert.deepEqual(r.valid, ['a@x.com']); assert.equal(r.duplicates, 1); assert.equal(r.invalid.length, 5); });
test('U-12 public holidays are skipped (US-09)', () => { const r = E.planInvites('a@x.com b@x.com', '2026-12-31', 1); assert.deepEqual(r.days.map(d => d.date), ['2026-12-31','2027-01-04']); });
test('U-13 a vacancy without a salary is shown', () => assert.ok(E.salaryOk(P, {min:null, max:null})));
test('U-14 usage CSV: good lines are added up, wrong lines are named, download and upload give the same data', () => {
  const r = E.readUsage('# Sample\ndate,event,count\n2026-12-02,visit,4\n2026-12-01,visit,3\n2026-12-01,visit,2\n');
  assert.equal(r.note, 'Sample'); assert.deepEqual(r.rows, [{day:'2026-12-01',name:'visit',n:5},{day:'2026-12-02',name:'visit',n:4}]);
  assert.deepEqual(E.readUsage(E.writeUsage(r.rows)).rows, r.rows);
  for (const bad of ['2026-12-01,<b>,1', '2026-13-01,visit,1', '2026-12-01,visit,-1', 'visit', '']) assert.equal(E.readUsage(bad).errors.length, 1, bad);
});

test('G-01 Grafana copy holds only daily totals, keeps sample apart from live and ends today', () => {
  const {DatabaseSync} = require('node:sqlite'), dir = require('node:fs').mkdtempSync(require('node:os').tmpdir() + '/ja-');
  const src = new DatabaseSync(dir + '/a.db'); src.exec("CREATE TABLE stats (day TEXT, name TEXT, n INTEGER); INSERT INTO stats VALUES ('2026-12-27','visit',3)"); src.close();
  for (let i = 0; i < 2; i++) require('node:child_process').execFileSync(process.execPath, ['--no-warnings', __dirname + '/../grafana/sync.js', 'once'], {env: {...process.env, DB_PATH: dir + '/a.db', OUT: dir + '/b.db', GROUP_FILE: ''}});
  const out = new DatabaseSync(dir + '/b.db');
  assert.deepEqual({...out.prepare("SELECT COUNT(*) c, SUM(n) n FROM usage WHERE source='live'").get()}, {c: 1, n: 3});
  assert.equal(out.prepare("SELECT MAX(day) d FROM usage WHERE source='sample'").get().d, new Date().toISOString().slice(0, 10));
  assert.deepEqual(out.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY 1").all().map(x => x.name), ['people', 'synced', 'usage']);
});
