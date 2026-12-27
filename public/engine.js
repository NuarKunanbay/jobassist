/* Matching service, kept separate from the interface (TD-01). No DOM code here. */
(function (root) {
  const LIMIT = 1800; // characters in a letter that still fit on one A4 page
  const LEVELS = ['Intern','Junior','Middle'];

  // BUG-01: location and work format are a hard filter and run before scoring.
  function locationOk(p, job) {
    if (p.format === 'remote') return job.format === 'remote';
    if (p.format === 'city') return job.format !== 'remote' && job.city === p.city;
    return job.format === 'remote' || job.city === p.city;
  }
  // UX-02: the minimum can not be bigger than the maximum.
  function checkSalary(min, max) {
    if (min === '' || max === '' || min == null || max == null) return 'Enter both numbers.';
    min = Number(min); max = Number(max);
    if (!Number.isFinite(min) || !Number.isFinite(max)) return 'Enter numbers only.';
    if (min < 0 || max < 0) return 'Salary can not be negative.';
    if (min > max) return 'The minimum is bigger than the maximum.';
    return '';
  }
  // Many real vacancies do not publish a salary: show them instead of hiding them.
  const salaryOk = (p, job) => job.min == null || job.max >= p.min && job.min <= p.max;
  function score(p, job) {
    const have = job.skills.filter(s => p.skills.includes(s));
    const missing = job.skills.filter(s => !p.skills.includes(s));
    const skills = Math.round(60 * have.length / job.skills.length);
    const field = job.field === p.field ? 25 : 0;
    const gap = Math.abs(LEVELS.indexOf(job.level) - LEVELS.indexOf(p.level));
    const level = gap === 0 ? 15 : gap === 1 ? 7 : 0;
    return {total: skills + field + level, skills, field, level, have, missing};
  }
  function match(p, jobs) {
    return jobs.filter(j => locationOk(p, j) && salaryOk(p, j))
      .map(j => ({job: j, ...score(p, j)}))
      .filter(m => m.total >= 40)
      .sort((a, b) => b.total - a.total || a.job.id.localeCompare(b.job.id));
  }
  function profile(p, jobs) {
    const pool = jobs.filter(j => j.field === p.field);
    const count = {};
    pool.forEach(j => j.skills.forEach(s => count[s] = (count[s] || 0) + 1));
    const byDemand = (a, b) => (count[b] || 0) - (count[a] || 0) || a.localeCompare(b);
    const strengths = [...p.skills].sort(byDemand).slice(0, 3);
    const gaps = Object.keys(count).filter(s => !p.skills.includes(s)).sort(byDemand).slice(0, 3)
      .map(s => ({skill: s, jobs: count[s], of: pool.length}));
    const covered = p.skills.filter(s => count[s]).length;
    const readiness = Math.round(100 * covered / (Object.keys(count).length || 1));
    return {headline: `${p.level} specialist in ${p.field}`,
      summary: `${p.name} is looking for a ${p.level.toLowerCase()} role in ${p.field.toLowerCase()}. ` +
        `Main strengths: ${strengths.join(', ')}.` + (p.achievement ? ` Key result: ${p.achievement}.` : ''),
      strengths, gaps, readiness};
  }
  // Long letters used to go over one page (open problem in SIS 10-11).
  function fitOnePage(text, limit = LIMIT) {
    if (text.length <= limit) return text;
    const parts = text.split('\n\n');
    const closing = parts.length > 2 ? parts.pop() : '';
    const room = limit - (closing ? closing.length + 2 : 0);
    let body = parts.join('\n\n').slice(0, room);
    const end = Math.max(body.lastIndexOf('. '), body.lastIndexOf('.\n'));
    body = end > 0 ? body.slice(0, end + 1) : body.slice(0, Math.max(0, body.lastIndexOf(' ')));
    return closing ? body + '\n\n' + closing : body;
  }
  function letter(p, m, tone = 'formal') {
    const j = m.job, list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
    const low = a => a.map(s => ['Data cleaning','Statistics','Copywriting','Bug reports','Test cases','Regression testing','Content planning','Prototyping','Communication','Reporting','Budgeting','Risk management','Roadmaps','Illustration','Typography','User testing','Design systems','Email marketing','Analytics'].includes(s) ? s.toLowerCase() : s);
    const known = m.have.length ? m.have : p.skills;
    const t = [`Dear ${j.company} team,`,
      // Descriptions from a job board are free text and do not fit into our sentence.
      j.url ? (tone === 'formal' ? `I would like to apply for the ${j.title} position at ${j.company}.` : `Your ${j.title} role caught my attention, and I would be glad to join ${j.company}.`)
        : tone === 'formal' ? `I would like to apply for the ${j.title} position. I understand that in this role you need a person who will ${j.about}.`
                        : `Your ${j.title} role caught my attention, because I would be glad to ${j.about}.`,
      `The role fits my experience with ${list(low(known))}.` + (p.achievement ? ` One result I am proud of: I ${p.achievement}.` : '')];
    if (m.missing.length) t.push(`I have less experience with ${list(low(m.missing))}, and I am ready to learn this quickly.`);
    t.push(tone === 'formal' ? 'I would be happy to discuss how I can help your team. Thank you for your time.'
                             : 'I would love to talk and show you what I can do. Thank you for reading!');
    t.push(`${tone === 'formal' ? 'Best regards' : 'All the best'},\n${p.name}\n${p.email}`);
    return fitOnePage(t.join('\n\n'));
  }
  // Same person, same job, same tone: the same key, so the ready letter is reused (US-10).
  const letterKey = (p, jobId, tone) => JSON.stringify([p.name,p.email,p.field,p.level,p.achievement,[...p.skills].sort(),jobId,tone]);
  const emailOk = e => /^[a-z0-9_%+-]+(\.[a-z0-9_%+-]+)*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(e);
  // shortcut: fixed public holidays of Kazakhstan only, add Kurban Ait and moved days off each year.
  const HOLIDAYS = ['01-01','01-02','01-07','03-08','03-21','03-22','03-23','05-01','05-07','05-09','07-06','08-30','10-25','12-16'];
  // Email limit of 100 per day: plan invitations before sending, working days only.
  function planInvites(raw, startISO, perDay = 100) {
    const seen = new Set(), valid = [], invalid = []; let duplicates = 0;
    raw.split(/[\s,;]+/).filter(Boolean).forEach(e => {
      const m = e.toLowerCase();
      if (!emailOk(m)) invalid.push(e);
      else if (seen.has(m)) duplicates++;
      else { seen.add(m); valid.push(m); }
    });
    const days = [], d = new Date(startISO + 'T00:00:00Z');
    for (let i = 0; i < valid.length; i += perDay) {
      while ([0, 6].includes(d.getUTCDay()) || HOLIDAYS.includes(d.toISOString().slice(5, 10))) d.setUTCDate(d.getUTCDate() + 1);
      days.push({date: d.toISOString().slice(0, 10), emails: valid.slice(i, i + perDay)});
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return {valid, invalid, duplicates, days};
  }
  // Usage data: the same names in the live statistics and in a CSV file.
  const USAGE = ['visit','quiz_start','quiz_done','matches','letter','applied','account','phone','computer','from_direct','from_search','from_social','from_site','ai_text','ai_failed','login_failed','blocked','error'];
  function readUsage(text) {
    const rows = new Map(), errors = []; let note = '';
    text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((line, i) => {
      line = line.trim(); if (line[0] === '#') { note = note || line.slice(1).trim(); return; }
      if (!line || /^date[,;]event[,;]count$/i.test(line)) return;
      const [day, name, n, more] = line.split(/[,;]/).map(x => x.trim());
      if (more !== undefined || !/^\d{4}-\d\d-\d\d$/.test(day) || isNaN(Date.parse(day)) || !USAGE.includes(name) || !/^\d{1,9}$/.test(n)) return void errors.push(`Line ${i + 1} is not correct: ${line.slice(0, 60)}`);
      const k = day + name; rows.set(k, {day, name, n: +n + (rows.has(k) ? rows.get(k).n : 0)});
    });
    const list = [...rows.values()].sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : 0);
    if (!list.length && !errors.length) errors.push('The file has no data.');
    return {rows: list, errors, note};
  }
  const writeUsage = rows => 'date,event,count\n' + rows.map(r => `${r.day},${r.name},${r.n}`).join('\n') + '\n';
  const api = {LIMIT, USAGE, readUsage, writeUsage, locationOk, checkSalary, salaryOk, score, match, profile, fitOnePage, letter, letterKey, emailOk, planInvites};
  if (typeof module !== 'undefined') module.exports = api; else root.JAEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
