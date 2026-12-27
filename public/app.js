(function () {
  const D = JAData, E = JAEngine, $ = s => document.querySelector(s);
  const KEY = 'jobassist-v2';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const blank = () => ({view:'home',step:0,done:false,p:{name:'',email:'',city:'',field:'',level:'',skills:[],achievement:'',format:'',min:200,max:600},letters:{}});
  let S = blank(), tone = 'formal', openJob = null;
  let me = {user:null, profile:null, apps:[], ai:false, mail:false}, JOBS = [], afterLogin = 'matches', summary = null, busy = false;
  // The GitHub Pages version has no server: the same calls are answered from this browser.
  const LOCAL = document.documentElement.dataset.mode === 'browser', APPS = 'jobassist-apps';
  async function localApi(method, url, b) {
    let apps = []; try { apps = JSON.parse(localStorage.getItem(APPS)) || []; } catch (e) {}
    const keepApps = x => { localStorage.setItem(APPS, JSON.stringify(x)); return x; }, name = method + ' ' + url;
    if (name === 'GET /api/me') return {user:{email:'', role:'candidate'}, profile:null, apps, ai:false, mail:false};
    if (name === 'GET /api/jobs') { const r = await fetch('jobs.json'); if (!r.ok) throw new Error('The vacancy list did not load. Refresh the page.'); return (await r.json()).filter(j => !j.expires || j.expires > Date.now() / 1000); }
    if (name === 'PUT /api/profile') return b;
    if (name === 'POST /api/letter') { const job = JOBS.find(j => j.id === b.jobId); return {text:E.letter(S.p, {job, ...E.score(S.p, job)}, b.tone), source:'template'}; }
    if (name === 'POST /api/applications') { const j = JOBS.find(x => x.id === b.jobId); return apps.some(a => a.id === j.id) ? apps : keepApps([...apps, {id:j.id, title:j.title, company:j.company, url:j.url, letter:b.letter, status:'Sent', delivery:'site', date:new Date().toISOString().slice(0,10)}]); }
    if (name === 'PUT /api/applications') return keepApps(apps.map(a => a.id === b.id ? {...a, status:b.status} : a));
    if (name === 'POST /api/event') return {}; // no statistics in this version
    if (name === 'DELETE /api/me') { localStorage.removeItem(APPS); return {}; }
    throw new Error('This needs the full version.');
  }
  async function api(method, url, body) {
    if (LOCAL) return localApi(method, url, body);
    const r = await fetch(url.slice(1), {method, headers: body ? {'Content-Type':'application/json'} : {}, body: body && JSON.stringify(body)});
    const x = await r.json().catch(() => ({}));
    if (r.status === 401 && url !== '/api/login' && me.user) { me.user = null; me.apps = []; }
    if (!r.ok) throw new Error(x.error || 'The server did not answer.');
    return x;
  }
  // BUG-02: the state is saved after every step and restored after a refresh.
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.p) S = Object.assign(blank(), x); } catch (e) {}
  if (S.view === 'loading') S.view = S.done ? 'profile' : 'quiz';

  // Pages change with a short transition where the browser has it. The change itself is the same without it.
  const swap = (fn, dir = '') => { document.documentElement.dataset.dir = dir; document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches ? document.startViewTransition(fn).ready.catch(() => {}) : fn(); }; // a quick second click skips the first transition
  const show = dir => swap(() => { render(); window.scrollTo(0, 0); const h = $('#app h1'); if (h) { h.tabIndex = -1; h.focus({preventScroll:true}); } }, dir);
  const go = v => { if (v === 'login' && S.view !== 'login') afterLogin = S.view === 'letter' ? 'letter' : S.done ? 'matches' : 'quiz'; S.view = v; save(); show(); if (v === 'matches' && S.done) track('matches'); if (v === 'quiz') track('quiz_start'); };
  const track = (name, extra) => { api('POST', '/api/event', {name, ...extra}).catch(() => {}); };
  const SUN = `<svg class="sunrays" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="24"/>${Array.from({length:32}, (_, i) => `<line x1="50" y1="19" x2="50" y2="${i % 2 ? 11 : 5}" transform="rotate(${i * 11.25} 50 50)"/>`).join('')}</svg>`;
  const toast = (t, win) => { const el = $('#toast'); el.innerHTML = win ? SUN : ''; el.append(t); el.className = win ? 'on win' : 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => el.className = '', 3200); };
  const ask = (text, more, yes) => new Promise(ok => { const d = $('#ask'); $('#asktext').textContent = text; $('#askmore').textContent = more; $('#askyes').textContent = yes; $('#askyes').onclick = () => { d.close(); ok(true); }; $('#askno').onclick = () => d.close(); d.onclose = () => ok(false); d.showModal(); });
  const dial = (n, cls = '') => `<svg class="dial ${cls}" viewBox="0 0 80 80" role="img" aria-label="${n} of 100"><circle cx="40" cy="40" r="34"/>${n >= 90 ? '<circle class="c" cx="40" cy="40" r="26"/>' : ''}<circle class="v" cx="40" cy="40" r="34" pathLength="100" stroke-dasharray="${n} 100" transform="rotate(-90 40 40)"/><text x="40" y="41">${n}</text></svg>`;
  // The security policy blocks style="" in HTML, so sizes are set here.
  const fit = () => document.querySelectorAll('[data-w],[data-h],[data-at]').forEach(e => { const d = e.dataset; if (d.w) e.style.width = d.w + '%'; if (d.h) e.style.height = d.h + '%'; if (d.at) { const [x, y] = d.at.split(' '); e.style.left = x + '%'; e.style.top = y + '%'; } });
  const arc = t => [6 + 88 * t, 100 - 74 * Math.sin(Math.PI / 2 * t)];
  const opts = (name, list, val, label = x => x) => `<div class="opts" role="radiogroup">${list.map(o =>
    `<button type="button" role="radio" tabindex="${o === val || (!list.includes(val) && o === list[0]) ? 0 : -1}" aria-checked="${o === val}" class="opt" data-set="${name}" data-val="${esc(o)}">${esc(label(o))}</button>`).join('')}</div>`;
  const FORMAT = {any:'Remote or in my city', remote:'Remote only', city:'Only in my city'};
  const picked = () => S.p.skills.length < 2 ? 'Choose at least two' : S.p.skills.length + ' chosen';
  const STEPS = [
    {t:'Who are you?', h:() => `<label>Full name<input id="name" value="${esc(S.p.name)}" autocomplete="off"></label><label>Email<input id="email" type="email" value="${esc(S.p.email)}" autocomplete="off"></label><p class="lab">City</p>${opts('city',D.CITIES,S.p.city)}`,
      v:() => !S.p.name.trim() ? 'Enter your name.' : !E.emailOk(S.p.email) ? 'Enter a correct email.' : !S.p.city ? 'Choose a city.' : ''},
    {t:'What work are you looking for?', h:() => `<p class="lab">Field</p>${opts('field',Object.keys(D.FIELDS),S.p.field)}<p class="lab">Level</p>${opts('level',D.LEVELS,S.p.level)}`,
      v:() => !S.p.field ? 'Choose a field.' : !S.p.level ? 'Choose a level.' : ''},
    {t:'Which skills do you have?', h:() => `<p class="lab" id="picked">${picked()}</p><div class="opts">${(D.FIELDS[S.p.field]||[]).map(k => `<button type="button" class="opt" aria-pressed="${S.p.skills.includes(k)}" data-skill="${esc(k)}">${esc(k)}</button>`).join('')}</div>`,
      v:() => S.p.skills.length < 2 ? 'Choose at least two skills.' : ''},
    {t:'What result are you proud of?', h:() => `<label>Finish the sentence “I …”<textarea id="achievement" rows="3" maxlength="300" placeholder="built a website for a student club">${esc(S.p.achievement)}</textarea></label><p class="hint">Optional. We use it in your profile and letters.</p>`, v:() => ''},
    {t:'Where do you want to work?', h:() => opts('format',Object.keys(FORMAT),S.p.format,k => FORMAT[k]), v:() => !S.p.format ? 'Choose one option.' : ''},
    {t:'What salary do you expect?', h:() => `<div class="two"><label>From, thousand ₸<input id="min" type="number" min="0" value="${esc(S.p.min)}"></label><label>To, thousand ₸<input id="max" type="number" min="0" value="${esc(S.p.max)}"></label></div>`,
      v:() => E.checkSalary(S.p.min, S.p.max)}
  ];
  const matches = () => E.match({...S.p, min:+S.p.min, max:+S.p.max}, JOBS);
  const pay = j => j.min == null ? 'salary not given' : `${j.min} to ${j.max} thousand ₸`;
  const signIn = why => `<section class="narrow"><h1>Sign in first</h1><p>${why}</p><button class="main" data-go="login">Sign in or create an account</button></section>`;
  const need = () => `<section class="narrow"><h1>Finish the quiz first</h1><p>We need your answers to show this page.</p><button class="main" data-go="quiz">Go to the quiz</button></section>`;

  const found = () => { const n = matches().length; return `<h1>${n} ${n===1?'vacancy fits':'vacancies fit'} you</h1><p class="lead">${esc(FORMAT[S.p.format])}${S.p.format==='remote'?'':' ('+esc(S.p.city)+')'}, ${esc(S.p.min)} to ${esc(S.p.max)} thousand ₸</p>`; };
  const list = () => { const l = matches(); return l.length?`<ul class="jobs">${l.map(m => { const a = me.apps.find(x=>x.id===m.job.id); return `<li class="job">${dial(m.total)}<div class="info"><h2>${m.job.url?`<a href="${esc(m.job.url)}" target="_blank" rel="noopener">${esc(m.job.title)}</a>`:esc(m.job.title)}</h2><p>${esc(m.job.company)}, ${m.job.format==='remote'?'remote':esc(m.job.city)+', '+esc(m.job.format)}, ${pay(m.job)}${m.job.url?`. Source: <a href="${esc(m.job.url)}" target="_blank" rel="noopener">${esc(m.job.source)}</a>`:''}</p>
      <p class="why">Skills ${m.skills} of 60, field ${m.field} of 25, level ${m.level} of 15</p><ul class="tags">${m.have.map(s=>`<li>${esc(s)}</li>`).join('')}${m.missing.map(s=>`<li class="no">${esc(s)}</li>`).join('')}</ul></div>
      ${a?'<span class="sent">Applied</span>':`<button class="main" data-letter="${esc(m.job.id)}">Write a letter</button>`}</li>`; }).join('')}</ul>`
      :`<div class="panel"><h2>Nothing fits these filters</h2><p>${JOBS.length?'Make the salary range wider or choose another work format.':'The vacancy list is empty now. Try again later.'}</p></div>`; };

  const V = {
    home:() => `<div class="home"><section class="hero"><div class="rise">${SUN}</div><div><h1>Find a job that fits you</h1><p>Answer six questions. See real vacancies open to people in Kazakhstan, and why each one fits. Get a first version of your cover letter.</p>
      <div class="row"><button class="main" data-go="${S.done?'matches':'quiz'}">${S.done?'Open my matches':S.p.name?'Continue the quiz':'Start the quiz'}</button>${S.done||S.p.name?'':'<button class="ghost" id="demo">Try a demo candidate</button>'}</div></div>
      ${JOBS.length?`<div class="live"><h2>${JOBS.length} vacancies open now</h2><ul>${Object.keys(D.FIELDS).map(f=>JOBS.find(j=>j.field===f)).filter(Boolean).slice(0,5).map(j=>`<li>${j.url?`<a href="${esc(j.url)}" target="_blank" rel="noopener">`:'<b>'}${esc(j.title)}<span>${esc(j.company)}, ${esc(j.field)}</span>${j.url?'</a>':'</b>'}</li>`).join('')}</ul></div>`:''}</section></div>
      <ol class="path"><li><b>Quiz</b><span>City, skills, level and salary. About two minutes.</span></li><li><b>Profile</b><span>Your strengths and the skills employers ask for most.</span></li><li><b>Matches</b><span>A score from 0 to 100, with the reasons.</span></li><li><b>Application</b><span>A letter you can edit, and a list of where you applied.</span></li></ol>`,
    privacy:() => `<section class="narrow"><h1>Privacy</h1><p>JobAssist is a student project. We use your answers only to show vacancies and prepare letters.</p>${LOCAL?'<p>This version keeps everything in your browser: your answers, letters and applications are not sent to us.</p><p>The site is hosted by GitHub, which can log the IP addresses of visitors.</p>'
      :'<p>We count how many people use each page, whether they use a phone or a computer, and whether they came from search, a social network or another site. For this we do not use cookies and do not save your IP address: only daily totals are kept.</p><p>If you create an account, we store your email, a protected form of your password, your answers, letters and applications on our server. When you delete the account, it is removed at once, and from our backup copies within 7 days.</p><p>To write AI texts we send your name, level, skills and result to Claude through the LLMsRelay service. We do not send your email there.</p><p>When you send an application by email, the employer gets your letter and your email address.</p>'}<p>You can delete everything on the Settings page. Vacancy pages open on other sites with their own rules.</p><button class="main" data-go="settings">Open settings</button></section>`,
    quiz:() => { const q = STEPS[S.step]; return `<section class="narrow"><div class="sky"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M${Array.from({length:25}, (_, i) => arc(i / 24).join(' ')).join('L')}"/></svg><span class="sun" data-at="${arc(S.step / (STEPS.length - 1)).join(' ')}"></span><p class="count">Question ${S.step+1} of ${STEPS.length}</p></div>
      <h1>${q.t}</h1><form id="quiz">${q.h()}<p id="err" role="alert"></p><div class="row">${S.step?'<button type="button" class="ghost" id="back">Back</button>':''}<button class="main">${S.step===STEPS.length-1?'Build my profile':'Next'}</button></div></form></section>`; },
    loading:() => `<section class="narrow center"><div class="dawn">${SUN}</div><h1>Analyzing your answers</h1><p id="phase" role="status">Reading your answers</p></section>`,
    profile:() => { if (!S.done) return need(); const r = E.profile(S.p, JOBS); return `<section><h1>${esc(r.headline)}</h1><p class="lead" id="summary">${esc(r.summary)}</p><p class="hint" id="sumsrc">${me.ai&&!me.user?'Sign in to get a profile written by AI.':''}</p>
      <div class="cols"><div class="panel"><h2>Your strengths</h2><ul class="tags">${r.strengths.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>
      <div class="panel"><h2>Skills to learn next</h2><ul class="gaps">${r.gaps.map(g=>`<li><b>${esc(g.skill)}</b> asked in ${g.jobs} of ${g.of} vacancies<span class="bar"><i data-w="${100*g.jobs/g.of}"></i></span></li>`).join('')||'<li>You cover every skill in this field.</li>'}</ul></div>
      <div class="panel"><h2>Skill coverage</h2>${dial(r.readiness,'xl')}<p>percent of the skills that employers ask for in this field</p></div></div>
      <div class="row"><button class="main" data-go="matches">Show my matches</button><button class="ghost" id="edit">Change my answers</button></div></section>`; },
    matches:() => { if (!S.done) return need(); return `<section><div id="found">${found()}</div>
      <form id="salary" class="filter"><label>From, thousand ₸<input id="fmin" type="number" min="0" step="50" value="${esc(S.p.min)}"></label><label>To, thousand ₸<input id="fmax" type="number" min="0" step="50" value="${esc(S.p.max)}"></label><label>Work format<select id="ffmt">${Object.keys(FORMAT).map(k=>`<option value="${k}"${k===S.p.format?' selected':''}>${FORMAT[k]}</option>`).join('')}</select></label><p id="err" role="alert"></p></form>
      <div id="list">${list()}</div></section>`; },
    letter:() => { const m = matches().find(x=>x.job.id===openJob); if (!m) return V.matches(); if (!me.user) return signIn('We save your letters and applications in your account.'); return `<section class="letter"><div><p><button class="link" data-go="matches">Back to matches</button></p><h1>Letter for ${esc(m.job.company)}</h1><p class="lead">${esc(m.job.title)}</p>
      <div class="paper"><textarea id="text" rows="17" aria-label="Cover letter"></textarea></div><p id="len"></p><span class="bar"><i id="fill"></i></span></div>
      <aside class="panel"><h2>Tone</h2>${opts('tone',['formal','friendly'],tone,k=>k[0].toUpperCase()+k.slice(1))}<p id="src" class="hint"></p><button class="ghost" id="fit" hidden>Shorten to one page</button><button class="ghost" id="dl">Download letter</button><button class="main" id="send">${m.job.byEmail&&me.mail?'Send to the employer':m.job.url?'Save and open the vacancy':'Save the application'}</button><p class="hint">${m.job.byEmail&&me.mail?'We email this letter to the employer. The answer comes to your email.':m.job.url?'The letter is copied. Paste it on the page of the vacancy: this employer accepts applications only there.':'Email is not connected, so nothing is sent to the employer.'}</p></aside></section>`; },
    apps:() => { if (!me.user) return signIn('Your applications are kept in your account.'); const c = ['Sent','Interview','Offer','Closed']; return `<section><h1>My applications</h1>${me.apps.length?`<p class="lead">Drag a card when something changes, or use the status list.</p><div class="board">${c.map(s=>`<div data-col="${s}"><h2>${s} <span>${me.apps.filter(a=>a.status===s).length}</span></h2>${me.apps.filter(a=>a.status===s).map(a=>`<article draggable="true" data-app="${esc(a.id)}"><b>${esc(a.title)}</b><p>${esc(a.company)}<br>${a.date}<br>${{email:'Sent by email',site:'Finish it on the employer page',saved:'Saved, not sent'}[a.delivery]}${a.url?` <a href="${esc(a.url)}" target="_blank" rel="noopener">Open</a>`:''}</p><label>Status<select data-status="${esc(a.id)}">${c.map(x=>`<option${x===s?' selected':''}>${x}</option>`).join('')}</select></label></article>`).join('')}</div>`).join('')}</div>`
      :'<div class="panel"><h2>No applications yet</h2><p>Choose a vacancy, write a letter and save it. Your applications appear here.</p><button class="main" data-go="matches">Open matches</button></div>'}</section>`; },
    agency:() => { if (!me.user) return signIn('This page is for employment agencies.');
      if (me.user.role !== 'agency') return '<section class="narrow"><h1>For agencies</h1><p>This page works only for agency accounts. Ask the JobAssist team to turn it on for your account.</p></section>';
      return `<section><h1>Invite candidates</h1><p class="lead">The email plan has a daily limit, so letters are sent on several working days. Public holidays are skipped.</p>
      <div class="cols two-one"><form id="invite" class="panel"><label>Candidate emails<textarea id="emails" rows="8" placeholder="one@example.com&#10;two@example.com"></textarea></label><p class="hint">Only add people who agreed to get letters from you.</p><div class="two"><label>First day<input id="start" type="date" value="${new Date().toISOString().slice(0,10)}"></label><label>Letters per day<input id="per" type="number" min="1" max="100" value="100"></label></div><div class="row"><button class="ghost">Check the plan</button><button type="button" class="main" id="schedule">Schedule letters</button></div></form>
      <div><div class="panel" id="plan"><h2>Sending plan</h2><p>Paste emails to see the plan.</p></div><div class="panel"><h2>Scheduled letters</h2><div id="queue"></div></div></div></div>
      <form id="csv" class="panel"><h2>Your vacancies</h2><p>Paste a CSV list. It replaces your earlier list. Separate skills with a semicolon.</p><label>CSV<textarea id="csvtext" rows="6">title,company,field,level,city,format,min,max,skills,about,contact</textarea></label><p id="err" role="alert"></p><div class="row"><button class="main">Publish vacancies</button></div></form></section>`; },
    stats:() => me.user && me.user.role === 'admin' ? '<section><h1>Statistics</h1><p class="lead">The last 30 days. Each person counts once a day, without cookies. People with the same network and browser count as one.</p><div class="row tools"><button class="ghost" id="pickcsv">Open a CSV file</button><button class="ghost" id="savecsv">Download as CSV</button><input id="csvfile" type="file" accept=".csv,text/csv" hidden></div><p id="err" role="alert"></p><div id="stats"><p role="status">Loading</p></div></section>' : '<section class="narrow"><h1>Statistics</h1><p>This page is for the JobAssist team.</p></section>',
    login:() => me.user ? V.settings() : `<section class="narrow"><h1>Sign in</h1><form id="login"><label>Email<input id="lemail" type="email" autocomplete="username" value="${esc(S.p.email)}"></label><label>Password<input id="lpass" type="password" autocomplete="current-password"></label><p class="hint">At least 8 characters.</p><p id="err" role="alert"></p><div class="row"><button class="main" value="login">Sign in</button><button class="ghost" value="register">Create an account</button></div></form></section>`,
    settings:() => `<section class="narrow"><h1>Settings</h1>${LOCAL?'':me.user?`<h2>Account</h2><p>${esc(me.user.email)}</p><button class="ghost" id="logout">Sign out</button><h2 class="lab">Password</h2><p>A new password signs out your other devices.</p><form id="pass"><div class="two"><label>Current password<input id="pold" type="password" autocomplete="current-password" required></label><label>New password<input id="pnew" type="password" autocomplete="new-password" minlength="8" required></label></div><p id="err" role="alert"></p><div class="row"><button class="ghost">Change password</button></div></form>`:'<p>You are not signed in.</p><button class="main" data-go="login">Sign in or create an account</button>'}
      <h2 class="lab">Letters</h2><p>${me.ai?'Letters and profile texts are written by Claude. Check the facts before you send them.':'Letters are made from a template. Edit them before you send them.'}</p>
      <h2 class="lab">My data</h2><p>${me.user&&!LOCAL?'Deleting removes your account, profile, letters and applications from the server and this browser. It can not be undone.':'Your answers and applications are stored only in this browser. Deleting can not be undone.'}</p><button class="ghost" id="reset">${me.user&&!LOCAL?'Delete my account':'Delete my data'}</button></section>`
  };
  function render() {
    $('#app').innerHTML = V[S.view] ? V[S.view]() : V.home();
    fit(); document.title = ($('#app h1') && S.view !== 'home' ? $('#app h1').textContent + ', JobAssist' : 'JobAssist: real jobs that fit you');
    document.querySelectorAll('header [data-go]:not(.logo)').forEach(b => b.setAttribute('aria-current', b.dataset.go === S.view || (S.view==='letter'&&b.dataset.go==='matches') || (S.view==='settings'&&b.id==='account') ? 'page' : 'false'));
    $('#account').textContent = LOCAL ? 'Settings' : me.user ? 'Account' : 'Sign in'; const role = me.user && me.user.role;
    $('#agencytab').hidden = role !== 'agency'; $('#statstab').hidden = role !== 'admin'; $('#agencylink').hidden = LOCAL;
    document.querySelectorAll('[data-app]').forEach(a => a.style.viewTransitionName = 'card' + me.apps.findIndex(x => x.id === a.dataset.app)); // the card slides to its new column
    if ($('#stats')) api('GET', '/api/stats').then(stats, e => toast(e.message));
    if (S.view === 'letter' && $('#text')) loadLetter();
    if (S.view === 'profile' && S.done) loadSummary();
    if (S.view === 'agency' && $('#queue')) api('GET', '/api/invites').then(queue, e => toast(e.message));
  }
  function keep() { ['name','email','achievement','min','max'].forEach(k => { const el = document.getElementById(k); if (el) S.p[k] = el.value.trim(); }); save(); }

  const queue = q => { if ($('#queue')) $('#queue').innerHTML = q.length ? `<table><tr><th>Date</th><th>Letters</th><th>Status</th></tr>${q.map(x => `<tr><td>${esc(x.date)}</td><td>${x.n}</td><td>${esc(x.status)}</td></tr>`).join('')}</table>${me.mail ? '' : '<p class="bad">Email is not connected, so planned letters are not sent yet.</p>'}` : '<p>No letters yet.</p>'; };
  let shown = null;
  const openUsage = async file => { const r = E.readUsage(await file.text()); if ($('#err')) $('#err').textContent = r.errors.slice(0, 3).join('. '); if (r.errors.length) return;
    const sum = n => r.rows.reduce((a, x) => a + (x.name === n ? x.n : 0), 0); stats({file:file.name, note:r.note, today:r.rows[r.rows.length - 1].day, rows:r.rows, users:sum('account'), applications:sum('applied')}); };
  function stats(x) {
    if (!$('#stats')) return; shown = x;
    const from = new Date(Date.parse(x.today) - 29 * 864e5).toISOString().slice(0, 10), sum = n => x.rows.filter(r => r.name === n && r.day >= from).reduce((a, r) => a + r.n, 0), at = (d, n) => (x.rows.find(r => r.day === d && r.name === n) || {n:0}).n;
    const days = Array.from({length:30}, (_, i) => new Date(Date.parse(x.today) - (29 - i) * 864e5).toISOString().slice(0, 10)), top = Math.max(1, ...days.map(d => at(d, 'visit')));
    const path = [['Opened the site','visit'],['Started the quiz','quiz_start'],['Finished the quiz','quiz_done'],['Looked at matches','matches'],['Opened a letter','letter'],['Saved an application','applied']], most = Math.max(1, ...path.map(p => sum(p[1])));
    $('#stats').innerHTML = `${x.file ? `<div class="filenote"><p><b>This is data from the file ${esc(x.file)}, not from live visitors.</b>${x.note ? ' ' + esc(x.note) : ''}</p><button class="link" data-go="stats">Back to live numbers</button></div>` : ''}<dl class="nums">${[[x.file ? 'Visitors on the last day' : 'Visitors today',at(x.today,'visit')],['Visitors in 30 days',sum('visit')],[x.file ? 'New accounts' : 'Accounts',x.users],['Applications',x.applications]].map(([k,v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <h2>Visitors by day, ${top} at most</h2><div class="days">${days.map(d => `<button type="button" aria-label="${d}: ${at(d,'visit')}"><i data-h="${100 * at(d,'visit') / top}"></i><span>${d}: ${at(d,'visit')}</span></button>`).join('')}</div><div class="ends"><span>${days[0]}</span><span>${x.today}</span></div>
      <div class="cols two-one"><div class="panel"><h2>Where people stop</h2><ul class="steps">${path.map(([k,n]) => `<li><b>${sum(n)}</b>${k}<span class="bar"><i data-w="${100 * sum(n) / most}"></i></span></li>`).join('')}</ul></div>
      <div class="panel"><h2>AI and security</h2><table>${[['AI texts written','ai_text'],['AI requests that failed','ai_failed'],['Wrong passwords','login_failed'],['Blocked by limits','blocked'],['Server errors','error']].map(([k,n]) => `<tr><td>${k}</td><td>${sum(n)}</td></tr>`).join('')}</table></div></div>
      <div class="cols two-one">${[['Where visitors come from',[['Typed the address or opened a link in an app','from_direct'],['Search','from_search'],['Social networks','from_social'],['Other sites','from_site']]],['Device',[['Phone','phone'],['Computer','computer']]]].map(([h, l]) => { const all = l.reduce((a, [, n]) => a + sum(n), 0) || 1; return `<div class="panel"><h2>${h}</h2><ul class="steps">${l.map(([k, n]) => `<li><b>${sum(n)}</b>${k}<span class="bar"><i data-w="${100 * sum(n) / all}"></i></span></li>`).join('')}</ul></div>`; }).join('')}</div>
      <details><summary>Show visitors as a table</summary><table><tr><th>Day</th><th>Visitors</th></tr>${days.filter(d => at(d,'visit')).map(d => `<tr><td>${d}</td><td>${at(d,'visit')}</td></tr>`).join('')}</table></details>`;
    fit();
  }
  const saveProfile = async () => { if (me.user && S.done) await api('PUT', '/api/profile', S.p); };
  async function loadSummary() {
    if (!me.ai || !me.user) return;
    const k = JSON.stringify(S.p);
    try { if (!summary || summary.k !== k) { $('#sumsrc').textContent = 'AI is writing your profile…'; $('#summary').className = 'lead dim'; await saveProfile(); summary = {k, ...await api('POST', '/api/summary', {})}; } }
    catch (e) { if ($('#sumsrc')) { $('#sumsrc').textContent = e.message; $('#summary').className = 'lead'; } return; }
    if (S.view !== 'profile' || k !== JSON.stringify(S.p)) return;
    $('#summary').textContent = summary.text; $('#summary').className = 'lead'; $('#sumsrc').textContent = SOURCE[summary.source];
  }
  const SOURCE = {ai:'Written by Claude. Check the facts before you use it.', saved:'Your saved AI text, no new request.', template:'Made from a template.', limit:'The limit of AI texts for today is reached, so this one is made from a template.', failed:'Claude did not answer, so this one is made from a template.'};
  const letterKey = () => E.letterKey(S.p, openJob, tone); // edits belong to one version of the profile
  async function loadLetter() {
    const k = letterKey(), box = $('#text'), paper = box.parentNode; paper.className = 'paper'; box.disabled = false;
    if (S.letters[k] != null) { box.value = S.letters[k]; $('#src').textContent = 'Your edited version.'; return size(); }
    box.value = ''; paper.className = 'paper wait'; $('#src').textContent = me.ai ? 'Claude is writing your letter…' : 'Preparing your letter…'; $('#len').textContent = ''; $('#fill').style.width = 0; box.disabled = $('#send').disabled = true;
    let r; try { await saveProfile(); r = await api('POST', '/api/letter', {jobId:openJob, tone}); }
    catch (e) { if (box.isConnected && letterKey() === k) { paper.className = 'paper'; $('#src').textContent = e.message; } return; }
    if (!box.isConnected || letterKey() !== k) return;
    paper.className = 'paper'; box.value = r.text; box.disabled = false; $('#src').textContent = SOURCE[r.source]; size();
  }
  function size() { const n = $('#text').value.length, over = n > E.LIMIT; $('#len').textContent = `${n} of ${E.LIMIT} characters` + (over ? '. This is longer than one page.' : ', fits on one page'); $('#len').className = over ? 'bad' : ''; $('#fit').hidden = !over; $('#fill').style.width = Math.min(100, 100 * n / E.LIMIT) + '%'; $('#fill').parentNode.className = over ? 'bar over' : 'bar'; $('#send').disabled = over || !$('#text').value.trim(); }
  const setStatus = (id, status) => api('PUT', '/api/applications', {id, status}).then(x => { me.apps = x; swap(render); if (status === 'Offer') toast('An offer. Congratulations!', true); }, e => { toast(e.message); render(); });
  function analyze(demo) {
    S.done = true; if (!demo) track('quiz_done'); saveProfile().catch(e => toast(e.message)); go('loading'); const ph = ['Reading your answers','Building your profile','Checking location and salary']; let i = 0;
    const t = setInterval(() => { if (S.view !== 'loading') return clearInterval(t); if (++i < ph.length) $('#phase').textContent = ph[i]; else { clearInterval(t); go('profile'); } }, 650);
  }
  function forget() { S = blank(); summary = null; save(); location.reload(); }
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.go) { return go(d.go); }
    if (d.set) { // only the buttons change, so the keyboard focus stays where it was
      b.parentNode.querySelectorAll('.opt').forEach(o => { o.setAttribute('aria-checked', o === b); o.tabIndex = o === b ? 0 : -1; });
      if (d.set === 'tone') { tone = d.val; return loadLetter(); }
      keep(); if (d.set === 'field' && S.p.field !== d.val) S.p.skills = []; S.p[d.set] = d.val; $('#err').textContent = ''; return save();
    }
    if (d.skill) { const a = S.p.skills, i = a.indexOf(d.skill); i < 0 ? a.push(d.skill) : a.splice(i, 1); b.setAttribute('aria-pressed', i < 0); $('#picked').textContent = picked(); $('#err').textContent = ''; return save(); }
    if (d.letter) { openJob = d.letter; return go('letter'); }
    if (b.id === 'back') { keep(); S.step--; save(); return show('back'); }
    if (b.id === 'edit') { S.step = 0; return go('quiz'); }
    if (b.id === 'demo') { S = blank(); S.p = JSON.parse(JSON.stringify(D.DEMO)); return analyze(true); }
    if (b.id === 'fit') { $('#text').value = E.fitOnePage($('#text').value); S.letters[letterKey()] = $('#text').value; save(); return size(); }
    if (b.id === 'dl') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([$('#text').value], {type:'text/plain'})); a.download = 'cover-letter-' + openJob + '.txt'; a.click(); return; }
    if (b.id === 'send') {
      if (busy) return; busy = b.disabled = true;
      const j = JOBS.find(x => x.id === openJob), letter = $('#text').value, page = j.url && !(j.byEmail && me.mail);
      if (page) { window.open(j.url, '_blank', 'noopener'); navigator.clipboard?.writeText(letter).catch(() => {}); } // must run inside the click
      return api('POST', '/api/applications', {jobId:openJob, letter}).then(x => { me.apps = x; go('apps'); toast(j.byEmail && me.mail ? 'Sent to the employer' : 'Application saved', true); }, e => { toast(e.message); if (b.isConnected) size(); }).finally(() => busy = false);
    }
    if (b.id === 'pickcsv') return $('#csvfile').click();
    if (b.id === 'savecsv') { if (!shown) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([(shown.file ? '# From the file ' + shown.file + '. ' + shown.note + '\n' : '') + E.writeUsage(shown.rows)], {type:'text/csv'})); a.download = 'jobassist-usage-' + shown.today + '.csv'; a.click(); return; }
    if (b.id === 'schedule') { return api('POST', '/api/invites', {emails:$('#emails').value, start:$('#start').value, perDay:+$('#per').value}).then(q => { queue(q); toast('Letters are scheduled'); }, e => toast(e.message)); }
    if (b.id === 'logout') { return api('POST', '/api/logout', {}).then(forget, e => toast(e.message)); }
    if (b.id === 'reset') { return ask(me.user && !LOCAL ? 'Delete your account and all data?' : 'Delete your answers?', 'This can not be undone.', 'Delete').then(yes => yes && (me.user ? api('DELETE', '/api/me', {}) : Promise.resolve()).then(forget, e => toast(e.message))); }
  });
  // Arrow keys move inside a group of choices, as in a normal form.
  document.addEventListener('keydown', e => {
    if (!e.target.matches || !e.target.matches('[role=radio]')) return; const step = {ArrowRight:1, ArrowDown:1, ArrowLeft:-1, ArrowUp:-1}[e.key]; if (!step) return;
    e.preventDefault(); const all = [...e.target.parentNode.children], n = all[(all.indexOf(e.target) + step + all.length) % all.length]; n.focus(); n.click();
  });
  const col = e => e.target.closest && e.target.closest('[data-col]'), light = c => document.querySelectorAll('[data-col]').forEach(x => x.classList.toggle('over', x === c));
  let dragged = null;
  document.addEventListener('dragstart', e => { const a = e.target.closest && e.target.closest('[data-app]'); if (a) { dragged = a.dataset.app; e.dataTransfer.setData('text/plain', dragged); e.dataTransfer.effectAllowed = 'move'; a.classList.add('drag'); } });
  document.addEventListener('dragover', e => { if (dragged == null) return; const c = col(e); if (c) e.preventDefault(); light(c); });
  document.addEventListener('drop', e => { const c = col(e); if (dragged == null || !c) return; e.preventDefault(); const a = me.apps.find(x => x.id === dragged); if (a && a.status !== c.dataset.col) setStatus(a.id, c.dataset.col); });
  document.addEventListener('dragend', () => { dragged = null; light(null); document.querySelectorAll('.drag').forEach(x => x.classList.remove('drag')); });
  function filter() {
    clearTimeout(filter.t); if (!$('#salary')) return; const m = E.checkSalary($('#fmin').value, $('#fmax').value); $('#err').textContent = m; if (m) return;
    S.p.min = $('#fmin').value; S.p.max = $('#fmax').value; S.p.format = $('#ffmt').value; save(); $('#found').innerHTML = found(); $('#list').innerHTML = list();
    filter.t = setTimeout(() => saveProfile().catch(x => toast(x.message)), 800);
  }
  document.addEventListener('input', e => { if (e.target.id === 'text') { S.letters[letterKey()] = e.target.value; save(); size(); } else if (S.view === 'quiz') keep(); else if (e.target.form && e.target.form.id === 'salary') { clearTimeout(filter.t); filter.t = setTimeout(filter, 250); } });
  document.addEventListener('change', e => { if (e.target.id === 'csvfile' && e.target.files[0]) { openUsage(e.target.files[0]); e.target.value = ''; } const id = e.target.dataset.status; if (id) setStatus(id, e.target.value); });
  document.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target.id;
    if (f === 'quiz') { keep(); const m = STEPS[S.step].v(); if (m) return void ($('#err').textContent = m); if (S.step < STEPS.length - 1) { S.step++; save(); show('fwd'); } else { analyze(); } }
    if (f === 'salary') filter();
    if (f === 'pass') api('PUT', '/api/password', {password:$('#pold').value, next:$('#pnew').value}).then(() => { e.target.reset(); $('#err').textContent = ''; toast('Password changed'); }, x => { if ($('#err')) $('#err').textContent = x.message; });
    if (f === 'invite') { const per = +$('#per').value, st = $('#start').value; if (!(per >= 1) || !st) return toast('Enter the first day and the number of letters'); const r = E.planInvites($('#emails').value, st, Math.floor(per));
      $('#plan').innerHTML = `<h2>Sending plan</h2><p>${r.valid.length} correct emails, ${r.duplicates} repeated, ${r.invalid.length} with mistakes</p>${r.days.length?`<table><tr><th>Day</th><th>Date</th><th>Letters</th></tr>${r.days.map((d,i)=>`<tr><td>${i+1}</td><td>${d.date}</td><td>${d.emails.length}</td></tr>`).join('')}</table><p><b>${r.days.length} working ${r.days.length===1?'day':'days'}</b>, last day ${r.days[r.days.length-1].date}</p>`:''}${r.invalid.length?`<p class="bad">Check: ${esc(r.invalid.slice(0,5).join(', '))}</p>`:''}`; }
    if (f === 'csv') { api('POST', '/api/jobs', {csv:$('#csvtext').value}).then(async x => { JOBS = await api('GET', '/api/jobs'); $('#err').textContent = ''; toast(x.count + ' vacancies published'); }, x => { if ($('#err')) $('#err').textContent = x.message; }); }
    if (f === 'login') { api('POST', '/api/' + (e.submitter?.value || 'login'), {email:$('#lemail').value, password:$('#lpass').value}).then(async x => {
      me = x; if (me.profile) { S.p = me.profile; S.done = true; } else await saveProfile().catch(y => toast(y.message));
      go(afterLogin === 'quiz' && S.done ? 'matches' : afterLogin); }, x => { if ($('#err')) $('#err').textContent = x.message; }); }
  });
  Promise.all([api('GET', '/api/me'), api('GET', '/api/jobs')]).then(([m, j]) => { me = m; JOBS = j; if (m.profile && !S.done) { S.p = m.profile; S.done = true; } }, e => toast(e.message)).then(() => { render(); let from = ''; try { from = new URL(document.referrer).hostname; } catch (e) {} track('visit', {phone:matchMedia('(max-width:860px)').matches, from:from === location.hostname ? '' : from}); });
})();
