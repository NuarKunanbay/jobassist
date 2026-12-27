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

  const go = v => { if (v === 'login' && S.view !== 'login') afterLogin = S.view === 'letter' ? 'letter' : S.done ? 'matches' : 'quiz'; S.view = v; save(); render(); window.scrollTo(0, 0); };
  const toast = t => { const el = $('#toast'); el.textContent = t; el.className = 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => el.className = '', 3200); };
  const opts = (name, list, val, label = x => x) => `<div class="opts" role="radiogroup">${list.map(o =>
    `<button type="button" role="radio" aria-checked="${o === val}" class="opt" data-set="${name}" data-val="${esc(o)}">${esc(label(o))}</button>`).join('')}</div>`;
  const FORMAT = {any:'Remote or in my city', remote:'Remote only', city:'Only in my city'};
  const STEPS = [
    {t:'Who are you?', h:() => `<label>Full name<input id="name" value="${esc(S.p.name)}" autocomplete="off"></label><label>Email<input id="email" type="email" value="${esc(S.p.email)}" autocomplete="off"></label><p class="lab">City</p>${opts('city',D.CITIES,S.p.city)}`,
      v:() => !S.p.name.trim() ? 'Enter your name.' : !E.emailOk(S.p.email) ? 'Enter a correct email.' : !S.p.city ? 'Choose a city.' : ''},
    {t:'What work are you looking for?', h:() => `<p class="lab">Field</p>${opts('field',Object.keys(D.FIELDS),S.p.field)}<p class="lab">Level</p>${opts('level',D.LEVELS,S.p.level)}`,
      v:() => !S.p.field ? 'Choose a field.' : !S.p.level ? 'Choose a level.' : ''},
    {t:'Which skills do you have?', h:() => `<p class="lab">Choose at least two</p><div class="opts">${(D.FIELDS[S.p.field]||[]).map(k => `<button type="button" class="opt" aria-pressed="${S.p.skills.includes(k)}" data-skill="${esc(k)}">${esc(k)}</button>`).join('')}</div>`,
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

  const V = {
    home:() => `<div class="home"><section class="hero"><div><h1>Find a job that fits you</h1><p>Answer six questions. See real vacancies open to people in Kazakhstan, and why each one fits. Get a first version of your cover letter.</p>
      <div class="row"><button class="main" data-go="${S.done?'matches':'quiz'}">${S.done?'Open my matches':S.p.name?'Continue the quiz':'Start the quiz'}</button>${S.done||S.p.name?'':'<button class="ghost" id="demo">Try a demo candidate</button>'}</div></div>
      ${JOBS.length?`<div class="live"><h2>${JOBS.length} vacancies open now</h2><ul>${Object.keys(D.FIELDS).map(f=>JOBS.find(j=>j.field===f)).filter(Boolean).slice(0,5).map(j=>`<li>${j.url?`<a href="${esc(j.url)}" target="_blank" rel="noopener">${esc(j.title)}</a>`:esc(j.title)}<span>${esc(j.company)}, ${esc(j.field)}</span></li>`).join('')}</ul></div>`:''}</section></div>
      <ol class="path"><li><b>Quiz</b><span>City, skills, level and salary. About two minutes.</span></li><li><b>Profile</b><span>Your strengths and the skills employers ask for most.</span></li><li><b>Matches</b><span>A score from 0 to 100, with the reasons.</span></li><li><b>Application</b><span>A letter you can edit, and a list of where you applied.</span></li></ol>`,
    privacy:() => `<section class="narrow"><h1>Privacy</h1><p>JobAssist is a student project. We use your answers only to show vacancies and prepare letters.</p>${LOCAL?'<p>This version keeps everything in your browser: your answers, letters and applications are not sent to us.</p><p>The site is hosted by GitHub, which can log the IP addresses of visitors.</p>'
      :'<p>If you create an account, we store your email, a protected form of your password, your answers, letters and applications on our server.</p><p>To write AI texts we send your name, level, skills and result to Claude through the LLMsRelay service. We do not send your email there.</p><p>When you send an application by email, the employer gets your letter and your email address.</p>'}<p>You can delete everything on the Settings page. Vacancy pages open on other sites with their own rules.</p><button class="main" data-go="settings">Open settings</button></section>`,
    quiz:() => { const q = STEPS[S.step]; return `<section class="narrow"><p class="count">Question ${S.step+1} of ${STEPS.length}</p><progress max="${STEPS.length}" value="${S.step+1}"></progress>
      <h1>${q.t}</h1><form id="quiz">${q.h()}<p id="err" role="alert"></p><div class="row">${S.step?'<button type="button" class="ghost" id="back">Back</button>':''}<button class="main">${S.step===STEPS.length-1?'Build my profile':'Next'}</button></div></form></section>`; },
    loading:() => `<section class="narrow center"><div class="spin" aria-hidden="true"></div><h1>Analyzing your answers</h1><p id="phase" role="status">Reading your answers</p></section>`,
    profile:() => { if (!S.done) return need(); const r = E.profile(S.p, JOBS); return `<section><h1>${esc(r.headline)}</h1><p class="lead" id="summary">${esc(r.summary)}</p><p class="hint" id="sumsrc">${me.ai&&!me.user?'Sign in to get a profile written by AI.':''}</p>
      <div class="cols"><div class="panel"><h2>Your strengths</h2><ul class="tags">${r.strengths.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>
      <div class="panel"><h2>Skills to learn next</h2><ul class="gaps">${r.gaps.map(g=>`<li><b>${esc(g.skill)}</b> asked in ${g.jobs} of ${g.of} vacancies</li>`).join('')||'<li>You cover every skill in this field.</li>'}</ul></div>
      <div class="panel"><h2>Skill coverage</h2><p class="big">${r.readiness}%</p><p>of the skills that employers ask for in this field</p></div></div>
      <div class="row"><button class="main" data-go="matches">Show my matches</button><button class="ghost" id="edit">Change my answers</button></div></section>`; },
    matches:() => { if (!S.done) return need(); const l = matches(); return `<section><h1>${l.length} ${l.length===1?'vacancy fits':'vacancies fit'} you</h1>
      <p class="lead">${esc(FORMAT[S.p.format])}${S.p.format==='remote'?'':' ('+esc(S.p.city)+')'}, ${esc(S.p.min)} to ${esc(S.p.max)} thousand ₸</p>
      <form id="salary" class="filter"><label>From<input id="fmin" type="number" value="${esc(S.p.min)}"></label><label>To<input id="fmax" type="number" value="${esc(S.p.max)}"></label><label>Work format<select id="ffmt">${Object.keys(FORMAT).map(k=>`<option value="${k}"${k===S.p.format?' selected':''}>${FORMAT[k]}</option>`).join('')}</select></label><button class="ghost">Update</button><p id="err" role="alert"></p></form>
      ${l.length?`<ul class="jobs">${l.map(m => { const a = me.apps.find(x=>x.id===m.job.id); return `<li class="job" data-id="${m.job.id}"><div class="score">${m.total}<small>of 100</small></div><div class="info"><h2>${m.job.url?`<a href="${esc(m.job.url)}" target="_blank" rel="noopener">${esc(m.job.title)}</a>`:esc(m.job.title)}</h2><p>${esc(m.job.company)}, ${m.job.format==='remote'?'remote':esc(m.job.city)+', '+m.job.format}, ${pay(m.job)}${m.job.url?`. Source: <a href="${esc(m.job.url)}" target="_blank" rel="noopener">${esc(m.job.source)}</a>`:''}</p>
      <p class="why">Skills ${m.skills}/60, field ${m.field}/25, level ${m.level}/15</p><ul class="tags">${m.have.map(s=>`<li>${esc(s)}</li>`).join('')}${m.missing.map(s=>`<li class="no">${esc(s)}</li>`).join('')}</ul></div>
      ${a?'<span class="sent">Applied</span>':`<button class="main" data-letter="${m.job.id}">Write a letter</button>`}</li>`; }).join('')}</ul>`
      :`<div class="panel"><h2>Nothing fits these filters</h2><p>${JOBS.length?'Make the salary range wider or choose another work format.':'The vacancy list is empty now. Try again later.'}</p></div>`}</section>`; },
    letter:() => { const m = matches().find(x=>x.job.id===openJob); if (!m) return V.matches(); if (!me.user) return signIn('We save your letters and applications in your account.'); return `<section class="letter"><div><p><button class="link" data-go="matches">Back to matches</button></p><h1>Letter for ${esc(m.job.company)}</h1><p class="lead">${esc(m.job.title)}</p>
      <textarea id="text" rows="17" aria-label="Cover letter"></textarea><p id="len"></p></div>
      <aside class="panel"><h2>Tone</h2>${opts('tone',['formal','friendly'],tone,k=>k[0].toUpperCase()+k.slice(1))}<p id="src" class="hint"></p><button class="ghost" id="fit" hidden>Shorten to one page</button><button class="ghost" id="dl">Download letter</button><button class="main" id="send">${m.job.byEmail&&me.mail?'Send to the employer':m.job.url?'Save and open the vacancy':'Save the application'}</button><p class="hint">${m.job.byEmail&&me.mail?'We email this letter to the employer. The answer comes to your email.':m.job.url?'The letter is copied. Paste it on the page of the vacancy: this employer accepts applications only there.':'Email is not connected, so nothing is sent to the employer.'}</p></aside></section>`; },
    apps:() => { if (!me.user) return signIn('Your applications are kept in your account.'); const c = ['Sent','Interview','Offer','Closed']; return `<section><h1>My applications</h1>${me.apps.length?`<div class="board">${c.map(s=>`<div><h2>${s} <span>${me.apps.filter(a=>a.status===s).length}</span></h2>${me.apps.filter(a=>a.status===s).map(a=>`<article data-app="${a.id}"><b>${esc(a.title)}</b><p>${esc(a.company)}<br>${a.date}<br>${{email:'Sent by email',site:'Finish it on the employer page',saved:'Saved, not sent'}[a.delivery]}${a.url?` <a href="${esc(a.url)}" target="_blank" rel="noopener">Open</a>`:''}</p><label>Status<select data-status="${a.id}">${c.map(x=>`<option${x===s?' selected':''}>${x}</option>`).join('')}</select></label></article>`).join('')}</div>`).join('')}</div>`
      :'<div class="panel"><h2>No applications yet</h2><p>Choose a vacancy, write a letter and send it with Smart Apply.</p><button class="main" data-go="matches">Open matches</button></div>'}</section>`; },
    agency:() => { if (!me.user) return signIn('This page is for employment agencies.');
      if (me.user.role !== 'agency') return '<section class="narrow"><h1>For agencies</h1><p>This page works only for agency accounts. Ask the JobAssist team to turn it on for your account.</p></section>';
      return `<section><h1>Invite candidates</h1><p class="lead">The email plan has a daily limit, so letters are sent on several working days. Public holidays are skipped.</p>
      <div class="cols two-one"><form id="invite" class="panel"><label>Candidate emails<textarea id="emails" rows="8" placeholder="one@example.com&#10;two@example.com"></textarea></label><p class="hint">Only add people who agreed to get letters from you.</p><div class="two"><label>First day<input id="start" type="date" value="${new Date().toISOString().slice(0,10)}"></label><label>Letters per day<input id="per" type="number" min="1" max="100" value="100"></label></div><div class="row"><button class="ghost">Check the plan</button><button type="button" class="main" id="schedule">Schedule letters</button></div></form>
      <div><div class="panel" id="plan"><h2>Sending plan</h2><p>Paste emails to see the plan.</p></div><div class="panel"><h2>Scheduled letters</h2><div id="queue"></div></div></div></div>
      <form id="csv" class="panel"><h2>Your vacancies</h2><p>Paste a CSV list. It replaces your earlier list. Separate skills with a semicolon.</p><label>CSV<textarea id="csvtext" rows="6">title,company,field,level,city,format,min,max,skills,about,contact</textarea></label><p id="err" role="alert"></p><div class="row"><button class="main">Publish vacancies</button></div></form></section>`; },
    login:() => me.user ? V.settings() : `<section class="narrow"><h1>Sign in</h1><form id="login"><label>Email<input id="lemail" type="email" autocomplete="username" value="${esc(S.p.email)}"></label><label>Password<input id="lpass" type="password" autocomplete="current-password"></label><p class="hint">At least 8 characters.${me.demo?' This is a demo server: accounts are deleted when it restarts, so do not use a password you use on other sites.':''}</p><p id="err" role="alert"></p><div class="row"><button class="main" value="login">Sign in</button><button class="ghost" value="register">Create an account</button></div></form></section>`,
    settings:() => `<section class="narrow"><h1>Settings</h1>${LOCAL?'':me.user?`<h2>Account</h2><p>${esc(me.user.email)}</p><button class="ghost" id="logout">Sign out</button>`:'<p>You are not signed in.</p><button class="main" data-go="login">Sign in or create an account</button>'}
      <h2 class="lab">Letters</h2><p>${me.ai?'Letters and profile texts are written by Claude. Check the facts before you send them.':'Letters are made from a template. Edit them before you send them.'}</p>
      <h2 class="lab">My data</h2><p>${me.user&&!LOCAL?'Deleting removes your account, profile, letters and applications from the server and this browser. It can not be undone.':'Your answers and applications are stored only in this browser. Deleting can not be undone.'}</p><button class="ghost" id="reset">${me.user&&!LOCAL?'Delete my account':'Delete my data'}</button></section>`
  };
  function render() {
    $('#app').innerHTML = V[S.view] ? V[S.view]() : V.home();
    document.querySelectorAll('nav [data-go]').forEach(b => b.setAttribute('aria-current', b.dataset.go === S.view || (S.view==='letter'&&b.dataset.go==='matches') ? 'page' : 'false'));
    $('#account').textContent = me.user ? 'Account' : 'Sign in';
    if (S.view === 'letter' && $('#text')) loadLetter();
    if (S.view === 'profile' && S.done) loadSummary();
    if (S.view === 'agency' && $('#queue')) api('GET', '/api/invites').then(queue, e => toast(e.message));
  }
  function keep() { ['name','email','achievement','min','max'].forEach(k => { const el = document.getElementById(k); if (el) S.p[k] = el.value.trim(); }); save(); }

  const queue = q => { if ($('#queue')) $('#queue').innerHTML = q.length ? `<table><tr><th>Date</th><th>Letters</th><th>Status</th></tr>${q.map(x => `<tr><td>${esc(x.date)}</td><td>${x.n}</td><td>${esc(x.status)}</td></tr>`).join('')}</table>${me.mail ? '' : '<p class="bad">Email is not connected, so planned letters are not sent yet.</p>'}` : '<p>No letters yet.</p>'; };
  const saveProfile = async () => { if (me.user && S.done) await api('PUT', '/api/profile', S.p); };
  async function loadSummary() {
    if (!me.ai || !me.user) return;
    const k = JSON.stringify(S.p);
    try { if (!summary || summary.k !== k) { $('#sumsrc').textContent = 'AI is writing your profile…'; await saveProfile(); summary = {k, ...await api('POST', '/api/summary', {})}; } }
    catch (e) { if ($('#sumsrc')) $('#sumsrc').textContent = e.message; return; }
    if (S.view !== 'profile' || k !== JSON.stringify(S.p)) return;
    $('#summary').textContent = summary.text; $('#sumsrc').textContent = SOURCE[summary.source];
  }
  const SOURCE = {ai:'Written by Claude. Check the facts before you use it.', saved:'Your saved AI text, no new request.', template:'Made from a template.', limit:'The limit of AI texts for today is reached, so this one is made from a template.', failed:'Claude did not answer, so this one is made from a template.'};
  const letterKey = () => E.letterKey(S.p, openJob, tone); // edits belong to one version of the profile
  async function loadLetter() {
    const k = letterKey(), box = $('#text');
    if (S.letters[k] != null) { box.value = S.letters[k]; $('#src').textContent = 'Your edited version.'; return size(); }
    box.value = 'Writing the letter…'; box.disabled = $('#send').disabled = true;
    let r; try { await saveProfile(); r = await api('POST', '/api/letter', {jobId:openJob, tone}); }
    catch (e) { if (box.isConnected) { box.value = ''; $('#src').textContent = e.message; } return; }
    if (!box.isConnected || letterKey() !== k) return;
    box.value = r.text; box.disabled = false; $('#src').textContent = SOURCE[r.source]; size();
  }
  function size() { const n = $('#text').value.length, over = n > E.LIMIT; $('#len').textContent = `${n} of ${E.LIMIT} characters` + (over ? '. This is longer than one page.' : ', fits on one page'); $('#len').className = over ? 'bad' : ''; $('#fit').hidden = !over; $('#send').disabled = over || !$('#text').value.trim(); }
  function analyze() {
    S.done = true; saveProfile().catch(e => toast(e.message)); go('loading'); const ph = ['Reading your answers','Building your profile','Checking location and salary']; let i = 0;
    const t = setInterval(() => { if (S.view !== 'loading') return clearInterval(t); if (++i < ph.length) $('#phase').textContent = ph[i]; else { clearInterval(t); go('profile'); } }, 600);
  }
  function forget() { S = blank(); summary = null; save(); location.reload(); }
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.go) { return go(d.go); }
    if (d.set === 'tone') { tone = d.val; return render(); }
    if (d.set) { keep(); if (d.set === 'field' && S.p.field !== d.val) S.p.skills = []; S.p[d.set] = d.val; save(); return render(); }
    if (d.skill) { const a = S.p.skills, i = a.indexOf(d.skill); i < 0 ? a.push(d.skill) : a.splice(i, 1); save(); return render(); }
    if (d.letter) { openJob = d.letter; return go('letter'); }
    if (b.id === 'back') { keep(); S.step--; save(); return render(); }
    if (b.id === 'edit') { S.step = 0; return go('quiz'); }
    if (b.id === 'demo') { S = blank(); S.p = JSON.parse(JSON.stringify(D.DEMO)); return analyze(); }
    if (b.id === 'fit') { $('#text').value = E.fitOnePage($('#text').value); S.letters[letterKey()] = $('#text').value; save(); return size(); }
    if (b.id === 'dl') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([$('#text').value], {type:'text/plain'})); a.download = 'cover-letter-' + openJob + '.txt'; a.click(); return; }
    if (b.id === 'send') {
      if (busy) return; busy = b.disabled = true;
      const j = JOBS.find(x => x.id === openJob), letter = $('#text').value, page = j.url && !(j.byEmail && me.mail);
      if (page) { window.open(j.url, '_blank', 'noopener'); navigator.clipboard?.writeText(letter).catch(() => {}); } // must run inside the click
      return api('POST', '/api/applications', {jobId:openJob, letter}).then(x => { me.apps = x; toast(j.byEmail && me.mail ? 'Sent to the employer' : 'Application saved'); go('apps'); }, e => { toast(e.message); if (b.isConnected) size(); }).finally(() => busy = false);
    }
    if (b.id === 'schedule') { return api('POST', '/api/invites', {emails:$('#emails').value, start:$('#start').value, perDay:+$('#per').value}).then(q => { queue(q); toast('Letters are scheduled'); }, e => toast(e.message)); }
    if (b.id === 'logout') { return api('POST', '/api/logout', {}).then(forget, e => toast(e.message)); }
    if (b.id === 'reset') { if (!confirm(me.user && !LOCAL ? 'Delete your account and all data?' : 'Delete your answers?')) return; return (me.user ? api('DELETE', '/api/me', {}) : Promise.resolve()).then(() => { forget(); }, e => toast(e.message)); }
  });
  if (LOCAL) document.querySelectorAll('nav [data-go=agency], #account').forEach(b => b.hidden = true);
  document.addEventListener('input', e => { if (e.target.id === 'text') { S.letters[letterKey()] = e.target.value; save(); size(); } else if (S.view === 'quiz') keep(); });
  document.addEventListener('change', e => { const id = e.target.dataset.status; if (id) { api('PUT', '/api/applications', {id, status:e.target.value}).then(x => me.apps = x, x => toast(x.message)).then(render); } });
  document.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target.id;
    if (f === 'quiz') { keep(); const m = STEPS[S.step].v(); if (m) return void ($('#err').textContent = m); if (S.step < STEPS.length - 1) { S.step++; save(); render(); } else { analyze(); } }
    if (f === 'salary') { const m = E.checkSalary($('#fmin').value, $('#fmax').value); if (m) return void ($('#err').textContent = m); S.p.min = $('#fmin').value; S.p.max = $('#fmax').value; S.p.format = $('#ffmt').value; save(); render(); saveProfile().catch(x => toast(x.message)); }
    if (f === 'invite') { const per = +$('#per').value, st = $('#start').value; if (!(per >= 1) || !st) return toast('Enter the first day and the number of letters'); const r = E.planInvites($('#emails').value, st, Math.floor(per));
      $('#plan').innerHTML = `<h2>Sending plan</h2><p>${r.valid.length} correct emails, ${r.duplicates} repeated, ${r.invalid.length} with mistakes</p>${r.days.length?`<table><tr><th>Day</th><th>Date</th><th>Letters</th></tr>${r.days.map((d,i)=>`<tr><td>${i+1}</td><td>${d.date}</td><td>${d.emails.length}</td></tr>`).join('')}</table><p><b>${r.days.length} working ${r.days.length===1?'day':'days'}</b>, last day ${r.days[r.days.length-1].date}</p>`:''}${r.invalid.length?`<p class="bad">Check: ${esc(r.invalid.slice(0,5).join(', '))}</p>`:''}`; }
    if (f === 'csv') { api('POST', '/api/jobs', {csv:$('#csvtext').value}).then(async x => { JOBS = await api('GET', '/api/jobs'); $('#err').textContent = ''; toast(x.count + ' vacancies published'); }, x => { if ($('#err')) $('#err').textContent = x.message; }); }
    if (f === 'login') { api('POST', '/api/' + (e.submitter?.value || 'login'), {email:$('#lemail').value, password:$('#lpass').value}).then(async x => {
      me = x; if (me.profile) { S.p = me.profile; S.done = true; } else await saveProfile().catch(y => toast(y.message));
      go(afterLogin === 'quiz' && S.done ? 'matches' : afterLogin); }, x => { if ($('#err')) $('#err').textContent = x.message; }); }
  });
  Promise.all([api('GET', '/api/me'), api('GET', '/api/jobs')]).then(([m, j]) => { me = m; JOBS = j; if (m.profile && !S.done) { S.p = m.profile; S.done = true; } }, e => toast(e.message)).then(render);
})();
