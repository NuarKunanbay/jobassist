const test = require('node:test'), assert = require('node:assert/strict');
const { createApp, openDb } = require('../server.js'), { refreshJobs, replaceJobs, fromHimalayas } = require('../jobs.js');
const D = require('../public/data.js'), SAMPLE = require('./sample-jobs.js');

// The AI service, Resend and the vacancy source are simulated here. No real letter or request leaves the computer.
async function start(env = {}, t) {
  const db = openDb(':memory:'), calls = {ai: [], mail: []}, state = {fail: false, time: Date.parse('2026-12-28T06:00:00Z')};
  replaceJobs(db, null, SAMPLE.map((j, i) => i === 5 ? {...j, contact:'hr@example.com'} : j));
  const fetch = async (url, o) => {
    const b = JSON.parse(o.body); await new Promise(r => setTimeout(r, 15));
    calls[url.endsWith('/v1/messages') ? 'ai' : 'mail'].push(b);
    if (state.fail) return new Response('{}', {status: 500});
    return Response.json({stop_reason: 'end_turn', content: [{type: 'text', text: 'AI letter ' + calls.ai.length}]});
  };
  const app = createApp({db, env, fetch, now: () => state.time});
  await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => { app.server.close(); app.server.closeAllConnections(); });
  const base = 'http://127.0.0.1:' + app.server.address().port;
  const client = () => { let sid = ''; return async (method, url, body) => {
    const r = await globalThis.fetch(base + url, {method, headers: {cookie: sid, ...(method !== 'GET' && {'content-type':'application/json'})}, body: method === 'GET' ? undefined : JSON.stringify(body || {})});
    if (r.headers.get('set-cookie')) sid = r.headers.get('set-cookie').split(';')[0];
    return {code: r.status, body: await r.json()}; }; };
  const user = async (email, profile = D.DEMO) => { const c = client(); assert.equal((await c('POST', '/api/register', {email, password: 'test-only-pass'})).code, 200); if (profile) assert.equal((await c('PUT', '/api/profile', profile)).code, 200); return c; };
  return {db, app, calls, state, base, client, user};
}
const AI = {AI_API_KEY: 'test'}, MAIL = {RESEND_API_KEY: 'test', MAIL_FROM: 'JobAssist <a@example.com>'};

test('S-01 account: register, sign in, wrong password, sign out', async t => {
  const s = await start({}, t), a = await s.user('a@example.com');
  assert.equal((await s.client()('POST', '/api/register', {email: 'A@example.com', password: 'test-only-pass'})).code, 409);
  assert.equal((await s.client()('POST', '/api/login', {email: 'a@example.com', password: 'wrong-pass'})).code, 401);
  const b = s.client(), r = await b('POST', '/api/login', {email: 'a@example.com', password: 'test-only-pass'});
  assert.equal(r.body.profile.name, D.DEMO.name);
  assert.doesNotMatch(JSON.stringify(s.db.prepare('SELECT * FROM users').all()), /test-only-pass/);
  await a('POST', '/api/logout'); assert.equal((await a('PUT', '/api/profile', D.DEMO)).code, 401);
});
test('S-02 many wrong passwords are blocked', async t => { const s = await start({}, t), c = s.client(); let r; for (let i = 0; i < 11; i++) r = await c('POST', '/api/login', {email: 'x@example.com', password: 'nope'}); assert.equal(r.code, 429); });
test('S-03 one user can not see or change data of another', async t => {
  const s = await start({}, t), a = await s.user('a@example.com'), b = await s.user('b@example.com');
  await a('POST', '/api/applications', {jobId: 'J01', letter: 'Hello'});
  assert.equal((await b('GET', '/api/me')).body.apps.length, 0);
  assert.equal((await b('PUT', '/api/applications', {id: 'J01', status: 'Offer'})).code, 404);
});
test('S-04 a wrong profile is refused', async t => { const s = await start({}, t), c = await s.user('a@example.com'); for (const x of [{city: 'Paris'}, {skills: ['SQL']}, {min: 700, max: 600}, {email: 'a@b..com'}, {field: 'constructor'}]) assert.equal((await c('PUT', '/api/profile', {...D.DEMO, ...x})).code, 400); });
test('S-05 same letter is one AI request, also for two clicks and after a new sign in (US-10)', async t => {
  const s = await start(AI, t), c = await s.user('a@example.com'), q = {jobId: 'J06', tone: 'formal'};
  const [x, y] = await Promise.all([c('POST', '/api/letter', q), c('POST', '/api/letter', q)]);
  assert.equal(x.body.source, 'ai'); assert.equal(x.body.text, y.body.text);
  const again = s.client(); await again('POST', '/api/login', {email: 'a@example.com', password: 'test-only-pass'});
  assert.equal((await again('POST', '/api/letter', q)).body.source, 'saved'); assert.equal(s.calls.ai.length, 1);
  assert.ok(!JSON.stringify(s.calls.ai).includes(D.DEMO.email), 'email is not sent to the AI service');
});
test('S-06 a changed profile gives a new letter (US-10)', async t => { const s = await start(AI, t), c = await s.user('a@example.com'); await c('POST', '/api/letter', {jobId: 'J06'}); await c('PUT', '/api/profile', {...D.DEMO, level: 'Middle'}); assert.equal((await c('POST', '/api/letter', {jobId: 'J06'})).body.source, 'ai'); assert.equal(s.calls.ai.length, 2); });
test('S-07 when AI fails the user gets a template that is labelled and not saved', async t => { const s = await start(AI, t), c = await s.user('a@example.com'); s.state.fail = true; const r = await c('POST', '/api/letter', {jobId: 'J06'}); assert.equal(r.body.source, 'failed'); assert.match(r.body.text, /Dear Qazyna Data/); s.state.fail = false; assert.equal((await c('POST', '/api/letter', {jobId: 'J06'})).body.source, 'ai'); });
test('S-08 an application is emailed once, a second one is refused (US-08, US-13)', async t => {
  const s = await start(MAIL, t), c = await s.user('a@example.com'), q = {jobId: 'J06', letter: 'Hello'};
  const codes = (await Promise.all([c('POST', '/api/applications', q), c('POST', '/api/applications', q)])).map(r => r.code).sort();
  assert.deepEqual(codes, [200, 409]); assert.equal(s.calls.mail.length, 1);
  assert.deepEqual(s.calls.mail[0].to, ['hr@example.com']); assert.equal(s.calls.mail[0].reply_to, D.DEMO.email);
});
test('S-09 if the email fails the application is not shown as sent', async t => { const s = await start(MAIL, t), c = await s.user('a@example.com'); s.state.fail = true; assert.equal((await c('POST', '/api/applications', {jobId: 'J06', letter: 'Hello'})).code, 502); assert.equal((await c('GET', '/api/me')).body.apps.length, 0); });
test('S-10 without email the application says "saved", not "sent"', async t => { const s = await start({}, t), c = await s.user('a@example.com'); assert.equal((await c('POST', '/api/applications', {jobId: 'J06', letter: 'Hello'})).body[0].delivery, 'saved'); });
test('S-11 invitations are sent within the daily limit, only by agencies (US-09)', async t => {
  const s = await start({...MAIL, DAILY_EMAIL_LIMIT: '3'}, t), c = await s.user('agency@example.com', null), q = {emails: 'a@x.com b@x.com c@x.com d@x.com a@b..com', start: '2026-12-01', perDay: 3};
  assert.equal((await c('POST', '/api/invites', q)).code, 403);
  s.db.exec("UPDATE users SET role='agency'");
  assert.deepEqual((await c('POST', '/api/invites', q)).body.map(x => [x.date, x.n]), [['2026-12-28', 3], ['2026-12-29', 1]]);
  await Promise.all([s.app.sendInvites(), s.app.sendInvites()]); assert.equal(s.calls.mail.length, 3);
  await s.app.sendInvites(); assert.equal(s.calls.mail.length, 3);
  s.state.time += 86400000; await s.app.sendInvites(); assert.equal(s.calls.mail.length, 4);
});
test('S-12 agency vacancies: wrong lines are refused, good ones are published (US-11)', async t => {
  const s = await start({}, t), c = await s.user('agency@example.com', null); s.db.exec("UPDATE users SET role='agency'");
  const head = 'title,company,field,level,city,format,min,max,skills,about,contact\n', good = '"Analyst, junior",Test LLP,Data analytics,Junior,Almaty,office,300,400,SQL;Excel,"make ""weekly"" reports",hr@example.com';
  assert.equal((await c('POST', '/api/jobs', {csv: head + good.replace('Almaty', 'Paris')})).code, 400);
  assert.equal((await c('POST', '/api/jobs', {csv: head + good})).body.count, 1);
  const j = (await c('GET', '/api/jobs')).body.find(x => x.source === 'Agency');
  assert.equal(j.title, 'Analyst, junior'); assert.equal(j.about, 'make "weekly" reports'); assert.ok(!('contact' in j), 'the email of the employer is not public');
});
test('S-13 real vacancy feed: fields, salary in tenge, old list stays on failure (US-11)', async t => {
  const s = await start({}, t), x = {guid: 'g1', title: 'Junior Data Analyst', companyName: 'Test', seniority: ['Entry-level'], employmentType: 'Full Time', minSalary: 12000, maxSalary: 24000, currency: 'USD', salaryPeriod: 'annual', excerpt: 'Reports', description: '<p>SQL and Excel</p>', applicationLink: 'https://himalayas.app/x', expiryDate: 4e9};
  const feed = ok => async url => url.includes('nationalbank') ? new Response('<item><title>USD</title><description>500</description><quant>1</quant></item>') : ok ? Response.json({jobs: [x, {...x, guid: 'g2', applicationLink: 'javascript:alert(1)'}]}) : new Response('', {status: 503});
  assert.equal(await refreshJobs(s.db, feed(true)), 1);
  assert.equal(fromHimalayas({...x, title: 'Software Engineer, Web & Marketing', description: 'SQL, Git'}, {}).field, 'Web development');
  assert.equal(fromHimalayas({...x, title: 'Software Engineer - Data Infrastructure', description: 'SQL, Git'}, {}).field, 'Web development');
  await assert.rejects(refreshJobs(s.db, feed(false)));
  const [j] = (await s.client()('GET', '/api/jobs')).body; assert.deepEqual([j.field, j.level, j.min, j.max, j.skills], ['Data analytics', 'Junior', 500, 1000, ['SQL', 'Excel']]);
});
test('S-14 deleting the account removes all personal data', async t => { const s = await start(AI, t), c = await s.user('a@example.com'); await c('POST', '/api/letter', {jobId: 'J06'}); await c('POST', '/api/applications', {jobId: 'J06', letter: 'x'}); assert.equal((await c('DELETE', '/api/me')).code, 200); for (const x of ['users', 'sessions', 'ai_texts', 'applications']) assert.equal(s.db.prepare('SELECT count(*) n FROM ' + x).get().n, 0, x); });
test('S-15 requests from forms on other sites are refused', async t => { const s = await start({}, t); assert.equal((await fetch(s.base + '/api/login', {method: 'POST', body: 'a=1', headers: {'content-type': 'application/x-www-form-urlencoded'}})).status, 415); });
test('S-16 the whole site has a daily AI limit', async t => { const s = await start({...AI, AI_DAILY_LIMIT: '1'}, t), a = await s.user('a@example.com'), b = await s.user('b@example.com'); assert.equal((await a('POST', '/api/letter', {jobId: 'J06'})).body.source, 'ai'); assert.equal((await b('POST', '/api/letter', {jobId: 'J06'})).body.source, 'limit'); assert.equal(s.calls.ai.length, 1); });
test('S-17 login limits use the real visitor address, a made-up address does not help', async t => {
  const s = await start({TRUST_PROXY: '1'}, t);
  const go = (ip, fake) => fetch(s.base + '/api/login', {method: 'POST', headers: {'content-type': 'application/json', 'x-forwarded-for': `${fake}, ${ip}`}, body: '{"email":"x@example.com","password":"nope"}'}).then(r => r.status);
  for (let i = 0; i < 10; i++) assert.equal(await go('5.5.5.5', '1.1.1.' + i), 401);
  assert.equal(await go('5.5.5.5', '1.1.1.99'), 429); assert.equal(await go('6.6.6.6', '1.1.1.1'), 401);
});
test('S-18 statistics: one person counts once a day, only the team sees them, nothing personal is kept', async t => {
  const s = await start({}, t), a = await s.user('a@example.com'), b = s.client();
  for (let i = 0; i < 3; i++) await b('POST', '/api/event', {name: 'visit', phone: true, from: 'www.google.com'});
  assert.equal((await b('POST', '/api/event', {name: 'login_failed'})).code, 400);
  assert.equal((await b('GET', '/api/stats')).code, 401); assert.equal((await a('GET', '/api/stats')).code, 403);
  s.db.exec("UPDATE users SET role='admin'"); const r = (await a('GET', '/api/stats')).body;
  assert.equal(r.rows.find(x => x.name === 'visit').n, 1); assert.equal(r.users, 1); for (const n of ['phone', 'from_search']) assert.equal(r.rows.find(x => x.name === n).n, 1); assert.doesNotMatch(JSON.stringify(r), /example\.com|127\.0/);
});
test('S-19 a new password signs out other devices, easy passwords are refused', async t => {
  const s = await start({}, t), a = await s.user('a@example.com'), b = s.client(); await b('POST', '/api/login', {email: 'a@example.com', password: 'test-only-pass'});
  assert.equal((await a('PUT', '/api/password', {password: 'wrong', next: 'another-test-pass'})).code, 400);
  assert.equal((await a('PUT', '/api/password', {password: 'test-only-pass', next: 'password123'})).code, 400);
  assert.equal((await a('PUT', '/api/password', {password: 'test-only-pass', next: 'another-test-pass'})).code, 200);
  assert.equal((await a('GET', '/api/me')).body.user.email, 'a@example.com'); assert.equal((await b('GET', '/api/me')).body.user, null);
  assert.equal((await s.client()('POST', '/api/login', {email: 'a@example.com', password: 'another-test-pass'})).code, 200);
});
test('S-20 other sites are refused and too many requests are stopped', async t => {
  const s = await start({RATE_LIMIT: '3', BASE_URL: 'https://jobs.example'}, t), ev = origin => fetch(s.base + '/api/event', {method: 'POST', headers: {'content-type': 'application/json', origin}, body: '{"name":"visit"}'});
  assert.equal((await ev('https://evil.example')).status, 403); assert.equal((await ev('https://jobs.example')).status, 200);
  const r = await fetch(s.base + '/'); assert.match(r.headers.get('strict-transport-security'), /max-age/); assert.equal((await fetch(s.base + '/')).status, 429);
});
