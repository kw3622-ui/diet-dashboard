// v0.7.3 시작 화면 나누기·추천 다듬기·하는 종목만 펼치기 검사: node tests/workout-flow-v0.7.3.cjs [index_v0.7.3.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.7.3.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const ctx = {}; vm.createContext(ctx);
vm.runInContext(cut('const EXERCISE_PARTS = [', 'const RECOMMENDABLE_EXERCISE_PARTS') + cut('const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거') + `
;Object.assign(globalThis, { sessionItemId, sessionItemDone, firstOpenItemId, sessionItemLine });`, ctx);
const W = (w, r, done) => ({ weight: w, reps: r, seconds: null, done });
const bench = (sets) => ({ key: 'bench', input: 'weight', sets });
{
  const items = [bench([W(60, 10, true), W(60, 10, true)]), bench([W(60, 10, true), W(60, 8, false)]), { kind: 'cardio', uid: 'c1', key: 'stepper', cardio: { done: false, minutes: 10 } }, bench([W(50, 12, false)])];
  assert.deepEqual([0, 1, 2, 3].map(i => ctx.sessionItemId(items, i)), ['bench:0', 'bench:1', 'c1', 'bench:2'], 'same exercise twice keeps separate names');
  assert.equal(ctx.firstOpenItemId(items), 'bench:1', 'first unfinished opens');
  assert.equal(ctx.firstOpenItemId(items.slice(0, 1)), null, 'all done: none open');
  assert.deepEqual([ctx.sessionItemDone(items[0]), ctx.sessionItemDone(items[1]), ctx.sessionItemDone(items[2]), ctx.sessionItemDone({ sets: [] })], [true, false, false, false]);
  assert.deepEqual(items.map(ctx.sessionItemLine), ['60kg×10·10', '1/2세트 · 60kg×10', '10분', '1세트 · 50kg×12']);
  pass('one open exercise, the rest in one line');
}
const ses = cut('    function WorkoutSession(', '    function WorkoutTab(');
{
  const pick = ses.slice(ses.indexOf("if (session.stage === 'pick')"), ses.indexOf('// ── 3. 끝내기'));
  const choose = pick.slice(pick.indexOf('if (!pickMode) {'), pick.indexOf('        return (\n          <div className="p-4 space-y-4 animate-fade-in pb-32"'));
  assert.ok(pick.includes('data-pick-place={p}'));
  for (const t of ['{placeSwitch}', 'data-pick-mode="reco"', 'data-pick-mode="direct"', 'data-cardio-only', '{cancelBox}']) assert.ok(choose.includes(t), t);
  for (const t of ['recoCard', 'data-pick-list', 'data-recent-sessions']) assert.ok(!choose.includes(t), 'choose screen stays short: ' + t);
  assert.ok(choose.includes("recommendation.groups.map(groupLabelOf).join(' + ')} · ${recoItems.length}종목 · 약 ${recommendation.minutesPlanned}분"), 'preview on the button');
  assert.ok(pick.includes("localStorage.setItem('workoutPickMode', mode)") && choose.includes("lastMode === 'direct' ? ['direct', 'reco'] : ['reco', 'direct']"), 'last method on top');
  assert.ok(pick.includes("{pickMode === 'reco' ? recoCard : (<>") && (pick.match(/data-pick-back/g) || []).length === 2, 'each way has its own screen and a way back');
  assert.ok(html.includes("stage: 'pick', pickMode: null,"));
  pass('start: place and method, then that screen only');
}
{
  assert.ok(ses.includes('{recoMoreOpen && (') && ses.indexOf('{recoMoreOpen && (') < ses.indexOf('data-talk-input') && ses.indexOf('data-talk-input') < ses.indexOf('data-reco-items>'), 'conditions folded');
  assert.ok(ses.includes('data-reco-check={key}') && ses.includes("const items = recoItems.filter(r => !off.includes(r.key))"), 'recommended exercises can be left out');
  assert.ok(ses.includes('data-reco-extra={k}') && ses.includes('}).filter(Boolean).concat(extra);'), 'more can be added');
  assert.ok(ses.includes('이대로 시작 · {recoChosen.length + recoExtra.length}종목 · 약 {recoMinutes}분'), 'count and minutes follow');
  assert.ok(ses.includes("setReco({ groups: next.length ? next : null, off: [] })"), 'new body part: fresh list');
  pass('recommendation: see, leave out, add, change conditions');
}
{
  assert.ok(ses.includes('!isItemOpen(idx) ? collapsedItem(item, idx) : isCardioItem(item) ? cardioCard(item, idx)'), 'collapsed rows');
  assert.ok(ses.includes("const openId = openItemId && session.items.some((_, i) => sessionItemId(session.items, i) === openItemId) ? openItemId : autoOpenId;"), 'tapped one or the first unfinished');
  assert.ok(ses.includes('data-expand-all') && ses.includes("scrollIntoView({ block: 'nearest', behavior: 'smooth' })"));
  const hooks = ses.slice(0, ses.indexOf("if (session.stage === 'pick')"));
  for (const t of ['useState(null); // ★ v0.7.3 직접 펼친 종목', 'const autoOpenRef = useRef(autoOpenId);']) assert.ok(hooks.includes(t), 'hooks before the screen branches: ' + t);
  pass('during the workout only the current exercise is open');
}

console.log(`\n${passed} passed`);
