// Builds the browser version for GitHub Pages into dist/. No accounts, AI or email there: a static site has no server.
const fs = require('node:fs'), { openDb } = require('./server.js'), { refreshJobs } = require('./jobs.js');
(async () => {
  const db = openDb(':memory:'), n = await refreshJobs(db); // an error stops the build, so the old site stays online
  fs.rmSync('dist', {recursive: true, force: true}); fs.cpSync('public', 'dist', {recursive: true});
  fs.writeFileSync('dist/index.html', fs.readFileSync('dist/index.html', 'utf8').replace('<html lang="en">', '<html lang="en" data-mode="browser">'));
  fs.writeFileSync('dist/jobs.json', JSON.stringify(db.prepare('SELECT data, expires FROM jobs').all().map(r => ({...JSON.parse(r.data), expires: r.expires}))));
  console.log(n + ' vacancies');
})().catch(e => { console.error(e); process.exit(1); });
