// v0.8.3 새 버전 안내 검사: node tests/new-version-v0.8.3.cjs [index_v0.8.3.html]
// 운영 index.html에 실행하면 화면의 APP_VERSION과 version.json이 같은지도 본다(운영 교체 때 함께 올렸는지).
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const file = process.argv[2] || path.join(root, 'index_v0.8.3.html');
const html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };

const ctx = {}; vm.createContext(ctx);
vm.runInContext(cut('const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거') + ';Object.assign(globalThis, { APP_VERSION, isNewerVersion });', ctx);
{
  assert.equal(ctx.isNewerVersion('0.8.4', '0.8.3'), true);
  assert.equal(ctx.isNewerVersion('0.9.0', '0.8.10'), true);
  assert.equal(ctx.isNewerVersion('0.8.10', '0.8.9'), true, 'numbers, not text');
  assert.equal(ctx.isNewerVersion('0.8.3', '0.8.3'), false);
  assert.equal(ctx.isNewerVersion('0.8.2', '0.8.3'), false, 'trial pages newer than production are not nagged');
  assert.equal(ctx.isNewerVersion('abc', '0.8.3'), false);
  assert.equal(ctx.isNewerVersion(undefined, '0.8.3'), false);
  pass('version compare');
}
{
  const m = path.basename(file).match(/^index_v(\d+\.\d+\.\d+)\.html$/);
  if (m) assert.equal(ctx.APP_VERSION, m[1], 'APP_VERSION matches the file name');
  if (path.basename(file) === 'index.html') {
    const remote = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).version;
    assert.equal(ctx.APP_VERSION, remote, 'production index.html and version.json go together');
  }
  pass('version number');
}
{
  const app = cut('function App() {', 'if (session === undefined) {');
  assert.ok(app.includes("fetch('version.json?t=' + Date.now(), { cache: 'no-store' })"), 'fresh check');
  assert.ok(app.includes("document.addEventListener('visibilitychange', check)") && app.includes('5 * 60 * 1000'), 'on return, at most every 5 minutes');
  assert.ok(html.includes('data-new-version') && html.includes("window.location.pathname + '?v=' + encodeURIComponent(newVersion)"), 'banner reloads past the 10-minute page cache');
  pass('banner');
}
console.log(`\n${passed} passed`);
