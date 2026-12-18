// v0.9.0 목록에 없는 종목 찾기 칸 공통(직접 고르기·추천대로) 검사: node tests/search-panel-v0.9.0.cjs [index_v0.9.0.html]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.9.0.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const ws = html.slice(html.indexOf('function WorkoutSession('));

{
  const fn = ws.slice(ws.indexOf('const renderSearchPanel = ('), ws.indexOf('const searchPanel = searchOpen'));
  assert.ok(fn.includes('const searchSections = searchSectionsFor(exclude);'));
  assert.ok(fn.includes('data-search-parts') && fn.includes('<ExerciseThumb entry={e} library={library} />') && fn.includes('{action(e)}'), 'parts, pictures, own button');
  assert.ok(fn.includes('{showRemoved && removedKeys.length > 0 && ('), 'removed box only where asked');
  assert.ok(ws.includes('exclude: searchExclude, onClose: closeSearch, showRemoved: true,'), 'direct pick uses it');
  pass('shared find panel');
}
{
  const reco = ws.slice(ws.indexOf('data-reco-add-find>'), ws.indexOf('data-reco-add-find-open'));
  assert.ok(reco.includes('renderSearchPanel({') && reco.includes('exclude: recoKeys,') && reco.includes('toggleRecoExtra(e.key)'), 'reco uses the same panel');
  assert.ok(!reco.includes('showRemoved'), 'no removed box before starting');
  assert.ok(!/recoAddQuery/.test(ws), 'old search state gone');
  assert.ok(html.includes("const APP_VERSION = '0.9.0'"));
  pass('reco find');
}
console.log(`\n${passed} passed`);
