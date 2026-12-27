// Real vacancies: Himalayas remote jobs that are open to people in Kazakhstan, plus CSV lists from agencies.
const { createHash } = require('node:crypto');
const { FIELDS, CITIES, LEVELS } = require('./public/data.js');
const { emailOk } = require('./public/engine.js');

const SEARCH = {'Web development':'software developer','Data analytics':'data analyst','QA and testing':'qa engineer','Marketing':'marketing','Design':'designer','Project management':'project manager'};
// The first rule that fits the title gives the field.
const TITLE = [
  ['Web development', /software (engineer|developer)|(front-?end|back-?end|full-?stack) /i],
  ['QA and testing', /\bqa\b|quality assurance|\btest(er|ing)?\b/i],
  ['Data analytics', /\bdata (analy|scien|engineer|quality)|analyst|analytics|\bbi\b/i],
  ['Design', /design|\bux\b|\bui\b|figma/i],
  ['Marketing', /market|\bseo\b|\bppc\b|content|social media|campaign|\bads\b|\bcrm\b|affiliate/i],
  ['Project management', /(project|product|program|delivery) (manager|coordinator|owner)|scrum/i],
  ['Web development', /develop(er|ment)\b|software|front-?end|back-?end|full-?stack|\bweb\b/i]
];
const NOT_FIELD = /business development|sales development|pooling purposes/i;
const ALIAS = {'HTML/CSS':/\bhtml|\bcss/i,'Node.js':/\bnode(\.?js)?\b/i,'REST API':/\brest(ful)?\b|\bapis?\b/i,'Git':/\bgit(hub|lab)?\b/i,'SMM':/\bsmm\b|social media/i,'A/B testing':/a\/b test/i,
  'Statistics':/statistic/i,'Data cleaning':/data (clean|quality|prepar)/i,'Test cases':/test (case|plan|scenario)/i,'Bug reports':/\b(bug|defect)s?\b/i,'Regression testing':/regression/i,'Content planning':/content (plan|calendar|strateg)/i,
  'UI design':/\bui\b|user interface/i,'UX research':/\bux\b|user research/i,'Prototyping':/prototyp/i,'Design systems':/design system/i,'Illustration':/illustrat/i,'User testing':/usability|user test/i,
  'Risk management':/\brisks?\b/i,'Budgeting':/budget/i,'Roadmaps':/roadmap/i,'Communication':/communicat/i,'Reporting':/\breport(s|ing)?\b/i,'Analytics':/analytics/i,'Email marketing':/email (market|campaign)|newsletter/i,'Copywriting':/copywrit/i,'Google Ads':/google ads|adwords/i};
const hasSkill = (skill, text) => (ALIAS[skill] || new RegExp('\\b' + skill.replace(/[^\w ]/g, '\\$&') + '\\b', 'i')).test(text);

const plain = html => String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
// Salary in the app is thousand tenge per month.
function salary(x, rates) {
  const months = {annual: 1 / 12, monthly: 1, weekly: 52 / 12, hourly: 160}[x.salaryPeriod], rate = rates[x.currency];
  if (!x.minSalary || !months || !rate) return [null, null];
  const k = v => Math.round(v * months * rate / 1000), min = k(x.minSalary), max = k(x.maxSalary || x.minSalary);
  return min < 50 ? [null, null] : [min, max]; // below 50 thousand the period in the source is wrong
}
function fromHimalayas(x, rates) {
  if (x.employmentType === 'Volunteer' || NOT_FIELD.test(x.title)) return null;
  const field = (TITLE.find(([, re]) => re.test(x.title)) || [])[0];
  if (!field || !/^https:\/\/himalayas\.app\//.test(x.applicationLink)) return null;
  const text = x.title + ' ' + plain(x.description), skills = FIELDS[field].filter(s => hasSkill(s, text));
  if (skills.length < 2) return null; // not enough information for an honest score
  const [min, max] = salary(x, rates), s = x.seniority || [];
  const level = x.employmentType === 'Intern' ? 'Intern' : s.includes('Entry-level') ? 'Junior' : 'Middle';
  return {id: 'H' + createHash('sha256').update(x.guid).digest('hex').slice(0, 12), title: x.title, company: x.companyName, field, level, city: '', format: 'remote', min, max, skills,
    about: plain(x.excerpt).slice(0, 300), url: x.applicationLink, source: 'Himalayas', expires: x.expiryDate || null};
}
async function getRates(fetch) {
  const r = await fetch('https://nationalbank.kz/rss/rates_all.xml', {signal: AbortSignal.timeout(20000)});
  if (!r.ok) throw new Error('rates: HTTP ' + r.status);
  const rates = {KZT: 1};
  for (const [, item] of (await r.text()).matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const get = t => (item.match(new RegExp(`<${t}>([^<]*)<`)) || [])[1], v = get('description') / (get('quant') || 1);
    if (v > 0) rates[get('title')] = v;
  }
  return rates;
}
async function refreshJobs(db, fetch = globalThis.fetch) {
  let rates = {KZT: 1};
  try { rates = await getRates(fetch); } catch (e) { console.error('No exchange rates, salaries are left empty:', e.message); }
  const found = new Map();
  for (const q of Object.values(SEARCH)) for (const seniority of ['Entry-level', 'Mid-level']) for (let page = 1; page <= 4; page++) {
    const r = await fetch('https://himalayas.app/jobs/api/search?' + new URLSearchParams({q, country: 'KZ', seniority, ai_training: 'hide', page}), {signal: AbortSignal.timeout(20000)});
    if (!r.ok) throw new Error('Himalayas: HTTP ' + r.status); // the old list stays
    const list = (await r.json()).jobs;
    for (const x of list) { const j = fromHimalayas(x, rates); if (j) found.set(j.id, j); }
    if (list.length < 20) break;
  }
  if (!found.size) throw new Error('Himalayas returned no suitable vacancies');
  replaceJobs(db, null, [...found.values()]);
  return found.size;
}
// owner: null for Himalayas, or the id of an agency. A new list replaces the earlier list of the same owner.
function replaceJobs(db, owner, jobs) {
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM jobs WHERE owner IS ?').run(owner);
    const add = db.prepare('INSERT INTO jobs (id, owner, data, contact, expires) VALUES (?,?,?,?,?)');
    for (const {contact, expires, ...j} of jobs) add.run(j.id, owner, JSON.stringify(j), contact || null, expires || null);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}
function parseCsv(text) {
  const rows = [[]]; let cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',' || c === '\n') { rows.at(-1).push(cell.trim()); cell = ''; if (c === '\n') rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell.trim());
  return rows.filter(r => r.some(Boolean));
}
const COLUMNS = ['title','company','field','level','city','format','min','max','skills','about','contact'];
function jobsFromCsv(text, owner) {
  const [head, ...rows] = parseCsv(text), jobs = [], errors = [];
  if (!head || COLUMNS.some((c, i) => head[i] !== c)) return {jobs, errors: ['The first line must be: ' + COLUMNS.join(',')]};
  rows.forEach((r, i) => {
    const x = Object.fromEntries(COLUMNS.map((c, k) => [c, r[k] || ''])), bad = m => errors.push(`Line ${i + 2}: ${m}`);
    const skills = x.skills.split(';').map(s => s.trim()).filter(Boolean), min = x.min === '' ? null : Number(x.min), max = x.max === '' ? null : Number(x.max);
    if (!x.title || !x.company || !x.about) return bad('title, company and about are required');
    if (!FIELDS[x.field]) return bad('unknown field ' + x.field);
    if (!LEVELS.includes(x.level)) return bad('level must be ' + LEVELS.join(', '));
    if (!['remote','office','hybrid'].includes(x.format)) return bad('format must be remote, office or hybrid');
    if (x.format !== 'remote' && !CITIES.includes(x.city)) return bad('city must be ' + CITIES.join(', '));
    if (!skills.length || skills.some(s => !FIELDS[x.field].includes(s))) return bad('skills must be from: ' + FIELDS[x.field].join('; '));
    if ((min === null) !== (max === null) || (min !== null && !(min >= 0 && max >= min))) return bad('wrong salary range');
    if (!emailOk(x.contact)) return bad('wrong contact email');
    jobs.push({...x, id: `A${owner}-${i + 1}-` + createHash('sha256').update(r.join('|')).digest('hex').slice(0, 8), min, max, skills, source: 'Agency'});
  });
  return {jobs, errors};
}
module.exports = {refreshJobs, replaceJobs, jobsFromCsv, fromHimalayas};
