// v0.8.9 추천대로 › 종목 더 넣기 = 직접 고르기와 같은 구조 검사: node tests/reco-add-v0.8.9.cjs [index_v0.8.9.html]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.8.9.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const ws = html.slice(html.indexOf('function WorkoutSession('));

{
  const row = ws.slice(ws.indexOf('const pickRow = (key, on, onToggle, attrs) => ('), ws.indexOf('const searchPanel = ('));
  assert.ok(row.includes('<ExerciseThumb entry={entryFor(key)} library={library} />') && row.includes('nameButton(key, placeExerciseName(key, byKey))') && row.includes('{lastLine(key)}'), 'picture, name ⓘ, last record');
  assert.ok(ws.includes("return pickRow(key, on, () => { setOpenParts(o => ({ ...o, [g.key]: true })); toggle(key); }, { 'data-pick-row': key });"), 'direct pick uses the shared row');
  pass('shared row');
}
{
  assert.ok(ws.indexOf('const [recoAddParts, setRecoAddParts]') > 0 && ws.indexOf('const [recoAddParts') < ws.indexOf('data-reco-add>'), 'hooks at top');
  assert.ok(!/recoAddPart\b|setRecoAddPart\b/.test(ws), 'old single-part state gone');
  assert.ok(ws.includes("pickRow(k, extra.includes(k), () => toggleRecoExtra(k), { 'data-reco-extra': k })"), 'reco add uses the shared row');
  assert.ok(ws.includes('data-reco-add-group-toggle') && ws.includes('aria-expanded={openOf(g)}'), 'part sections fold like direct pick');
  assert.ok(ws.includes('data-reco-add-find-open') && ws.includes('searchExerciseLibrary(library, recoAddQuery, recoKeys)') && ws.includes('{found.map(e => onRow(e.key))}'), 'find below, same rows');
  assert.ok(html.includes("const APP_VERSION = '0.8.9'"));
  pass('reco add');
}
console.log(`\n${passed} passed`);
