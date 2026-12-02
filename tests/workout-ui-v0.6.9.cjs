// v0.6.9 습관 구분선·운동 화면 정리 검사: node tests/workout-ui-v0.6.9.cjs [index_v0.6.9.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.6.9.html'), 'utf8').replace(/\r\n/g, '\n');
const library = JSON.parse(fs.readFileSync(path.join(root, 'exercise_library_v1.json'), 'utf8'));
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const grab = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };
const ses = grab('    function WorkoutSession(', '    function WorkoutTab(');
{
  const card = grab('    function TodayRoutineCard(', '    function HomeRoutineStrip(');
  assert.ok(card.includes('i > 0 ?') && card.includes('ml-12 h-px'), 'not before the first, starts at the name');
  assert.ok([1, 3].includes(card.split('divider(i').length - 1), 'open, comeback, finished lists (v0.7.7: one list in day order)');
  pass('habit dividers');
}
{
  assert.ok(ses.includes('const partOpen = (g) => openParts[g.key] ?? pickedIn(g) > 0;'), 'folded unless something is picked');
  assert.ok(ses.includes('data-pick-group-toggle={g.key}') && ses.includes("{allPartsOpen ? '모두 접기' : '모두 펴기'}"));
  pass('pick list folds by body part');
}
{
  assert.ok(ses.includes('window.scrollBy(0, btn.getBoundingClientRect().top - a.top)'), 'arrow stays under the finger');
  for (const t of ['setEditing(e => e ? { ...e, item: follow(e.item) } : e)', 'setRestEditing(r => r == null ? r : follow(r))', 'setRemoving(r => r == null ? r : follow(r))']) assert.ok(ses.includes(t), t);
  assert.ok(!ses.includes('key={item.key + idx}'), 'card identity does not depend on order');
  pass('moving an exercise keeps the view and the open editor on it');
}
{
  assert.ok(ses.includes('{j + 1}세트 고치기') && /border-2 border-(green-300|\[#a9c2b4\]) rounded-xl p-3 space-y-2" data-set-editor/.test(ses));
  assert.ok([ses.split('border-2 border-green-500 shadow font-bold').length, ses.split('border-2 shadow font-bold').length].includes(3), 'minus and plus look like buttons'); // v0.7.1부터 무게 파랑·횟수 초록
  assert.ok(ses.includes('setEditing(e => e && e.item === idx && e.set === setIdx ? null : e);'), 'check closes the editor');
  pass('set editor is distinct and closes on check');
}
{
  assert.ok(ses.includes("const searchExclude = session.stage === 'pick' ? (session.picked || []) : sessionKeys;"), 'picked list no longer hides removed exercises');
  assert.ok(!ses.includes('.slice(0, 30).map(e =>'), 'no 30 limit');
  assert.ok(ses.includes('before || makeSessionItem(') && ses.includes('removedItems: [...(s.removedItems || []).filter(it => it.key !== item.key), item]'), 're-adding restores the sets');
  assert.ok(ses.includes('skippedToday: (s.skippedToday || []).filter(k => k !== key)'), 're-added exercise is no longer "skipped today"');
  assert.ok(ses.includes('data-removed-items') && ses.includes('data-search-part={p.key}'));
  // 부위를 고르면 근력 종목이 빠짐없이 한 부위에 나온다
  const i = html.indexOf('    const EXERCISE_PARTS = ['), j = html.indexOf('    ];', i);
  const ctx = { out: null }; vm.createContext(ctx);
  vm.runInContext(html.slice(i, j) + '    ]; out = EXERCISE_PARTS.map(p => p.key);', ctx);
  const strength = library.exercises.filter(e => e.kind === 'strength');
  assert.ok(strength.every(e => ctx.out.includes(String(e.targets?.[0] || '').split('.')[0])), 'every exercise belongs to a part');
  pass('removed exercises can be put back; search by body part');
}

console.log(`\n${passed} passed`);
