// v0.7.1 목표 표시 없애기·쉬는 화면에서 고치기·세로 고정 검사: node tests/workout-plan-v0.7.1.cjs [index_v0.7.1.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.7.1.html'), 'utf8').replace(/\r\n/g, '\n');
const lib = JSON.parse(fs.readFileSync(path.join(root, 'exercise_library_v1.json'), 'utf8'));
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const plain = (v) => JSON.parse(JSON.stringify(v));
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const ctx = {}; vm.createContext(ctx);
vm.runInContext(cut('const EXERCISE_PARTS = [', 'const RECOMMENDABLE_EXERCISE_PARTS') + cut('const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거') + `
;Object.assign(globalThis, { buildExerciseIndex, libraryKeyMap, exerciseSetHistory, progressSets, buildWorkoutLog, sessionFromLog, completeSessionSet, weightEditStep, formatLastSets, lastWeeksAgo, shortReason });`, ctx);
const index = ctx.buildExerciseIndex(lib);
const byKey = ctx.libraryKeyMap(index);
const bench = byKey.get('barbell-bench-press');
const V = ([w, r]) => ({ weight: w, reps: r, seconds: null });
const S = (actual, target, plan) => ({ ...V(actual), ...(target ? { target: V(target) } : {}), ...(plan ? { plan: V(plan) } : {}) });
const prog = (...sets) => plain(ctx.progressSets(ctx.exerciseSetHistory([{ log_date: '2026-11-20', log_time: '19:00', exercise_meta: { detailSource: 'coach', location: 'company', session: { rating: 'ok' }, items: [{ key: bench.key, name: bench.name, plannedSets: sets.length, sets }] } }], index), bench, 'company'));
const first = (p) => [p.change, p.sets[0].weight, p.sets[0].reps];
{
  assert.deepEqual(first(prog(S([60, 10], [60, 10], [60, 10]))), ['up', 62.5, 10], 'done as planned');
  const after = prog(S([60, 7], [60, 10], [60, 10]));
  assert.deepEqual(first(after), ['hold', 60, 10], 'reduced after the check: the plan comes back');
  assert.equal(after.reason, '지난번 7회까지 해서 무게 유지');
  assert.deepEqual(first(prog(S([60, 8], [60, 10], [60, 8]))), ['hold', 60, 8], 'changed before the check: kept');
  const heavy = prog(S([65, 8], [60, 10], [65, 8]));
  assert.deepEqual(first(heavy), ['hold', 65, 8]);
  assert.equal(heavy.reason, '지난번 무게를 올려서 이번에는 유지');
  assert.equal(prog(S([55, 10], [60, 10], [55, 10])).reason, '지난번 55kg으로 낮춰서 무게 유지');
  assert.deepEqual(first(prog(S([20, 11], null, [20, 12]))), ['hold', 20, 12], 'first-time exercise');
  assert.deepEqual(first(prog(S([60, 7], [60, 10]))), ['hold', 60, 10], 'v0.7.0 records');
  assert.deepEqual(first(prog(S([65, 8], [60, 10]))), ['hold', 65, 8], 'v0.7.0 heavier set is no longer pushed to 65x10');
  pass('plan changes and results are told apart without asking');
}
{
  const done = plain(ctx.completeSessionSet({ sets: [{ ...S([60, 8], [60, 10]), done: false }] }, 0)).sets[0];
  assert.deepEqual(done.plan, V([60, 8]), 'the value at the check is the plan');
  const item = { key: bench.key, name: bench.name, equipment: 'barbell', targets: bench.targets, input: 'weight', sets: [{ ...done, reps: 7 }] };
  const meta = plain(ctx.buildWorkoutLog({ location: 'company', startedAt: '2026-11-26T10:00:00.000Z', date: '2026-11-26', time: '19:00', items: [item] }, Date.parse('2026-11-26T10:30:00.000Z')).exercise_meta);
  assert.deepEqual(meta.items[0].sets[0], { weight: 60, unit: 'kg', reps: 7, seconds: null, failed: true, target: V([60, 10]), plan: V([60, 8]) });
  assert.deepEqual(plain(ctx.sessionFromLog({ id: 'x', log_date: '2026-11-26', log_time: '19:00', exercise_meta: meta }, byKey)).items[0].sets[0].plan, V([60, 8]));
  // v0.7.8부터 덤벨은 추천 단위와 같게 2kg(집 1kg)
  assert.ok(['1,2.5', '2,2.5'].includes([ctx.weightEditStep({ equipment: 'dumbbell' }), ctx.weightEditStep({ equipment: 'barbell' })].join()));
  pass('plan is saved and reloaded; dumbbells move by 1kg');
}
{
  const ses = cut('    function WorkoutSession(', '    function WorkoutTab(');
  assert.ok(!ses.includes('목표 {formatSessionSet'), 'no target label anywhere');
  assert.equal(ses.split('{restSteppers(').length - 1, 2, 'just-done and next set');
  const screen = ses.slice(ses.indexOf('const restSteppers'), ses.indexOf('data-workout-run'));
  assert.ok(!screen.includes('<input'), 'buttons only');
  for (const t of ['data-rest-uncheck', 'data-rest-same', 'restLeft > 0 || now - restTouchedAt < REST_EDIT_HOLD_MS', 'landscape:grid-cols-2']) assert.ok(ses.includes(t), t);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')).orientation, 'portrait');
  assert.ok(ses.indexOf('data-rest-next>') < ses.indexOf('data-rest-fix>') && ['bg-[#465f87] border-[#7a90b3]', 'bg-[#426a56] border-[#77997f]', 'border-[#3a5a90] text-[#a3bbdf]', 'border-[#6d84aa] text-[#465f87]'].every(t => ses.includes(t)), 'weight blue, reps green; next on top, just-done below in grey');
  pass('rest screen edits both sets; portrait for the installed app');
}

{
  assert.equal(ctx.formatLastSets('weight', [[60, 10], [60, 10], [60, 8]].map(V)), '60kg×10·10·8');
  assert.equal(ctx.formatLastSets('weight', [[60, 10], [55, 8], [55, 8]].map(V)), '60kg×10 · 55kg×8·8');
  assert.equal(ctx.formatLastSets('reps', [[null, 12], [null, 10]].map(V)), '12·10회');
  assert.equal(ctx.formatLastSets('hold', [{ seconds: 30 }, { seconds: 25 }]), '30·25초');
  assert.deepEqual([ctx.lastWeeksAgo('2026-11-05', '2026-11-18'), ctx.lastWeeksAgo('2026-11-05', '2026-11-26')], ['지난번 ', '3주 전 ']);
  const sr = (change, reason, input = 'weight') => ctx.shortReason({ change, reason, input });
  assert.deepEqual([sr('up', '지난번 다 성공 · +2.5kg'), sr('up', '지난번 다 성공 · +1회', 'reps'), sr('hold', '지난번 7회까지 해서 무게 유지'), sr('hold', '어제 음주 · 무게 유지, 세트 1개 줄임'), sr('down', 'x'), sr('hold', 'x', 'reps'), sr('new', '처음 하는 종목')],
    ['↑ +2.5kg', '↑ +1회', '= 무게 유지', '= 어제 음주 · 무게 유지', '↓ 약 10% 낮춤', '= 유지', '']);
  const ses = cut('    function WorkoutSession(', '    function WorkoutTab(');
  assert.ok(ses.indexOf('data-item-title') < ses.indexOf('data-move="-1"') && ses.includes('휴식 {item.restSec}초'), 'title line, then last line with buttons');
  pass('card header: title line, last values, short reason');
}

console.log(`\n${passed} passed`);
