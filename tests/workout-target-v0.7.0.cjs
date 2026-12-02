// v0.7.0 세트 목표·무게 자동 낮춤·쉬는 시간 화면 검사: node tests/workout-target-v0.7.0.cjs [index_v0.7.0.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.7.0.html'), 'utf8').replace(/\r\n/g, '\n');
const lib = JSON.parse(fs.readFileSync(path.join(root, 'exercise_library_v1.json'), 'utf8'));
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const plain = (v) => JSON.parse(JSON.stringify(v));
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const ctx = {}; vm.createContext(ctx);
vm.runInContext(cut('const EXERCISE_PARTS = [', 'const RECOMMENDABLE_EXERCISE_PARTS') + cut('const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거') + `
;Object.assign(globalThis, { buildExerciseIndex, libraryKeyMap, exerciseSetHistory, plannedSetsFrom, makeSessionItem, progressSets, buildWorkoutLog, sessionFromLog,
  setMissedTarget, completeSessionSet, undoLoweredSets, nextSessionSet, setTargetOf });`, ctx);
const index = ctx.buildExerciseIndex(lib);
const byKey = ctx.libraryKeyMap(index);
const bench = byKey.get('barbell-bench-press');
const log = (sets) => ({ log_date: '2026-11-20', log_time: '19:00', exercise_meta: { detailSource: 'coach', location: 'company', session: { rating: 'ok' }, items: [{ key: 'barbell-bench-press', name: bench.name, plannedSets: sets.length, sets }] } });
const T = (w, r, tw = w, tr = r) => ({ weight: w, reps: r, seconds: null, target: { weight: tw, reps: tr, seconds: null } });
const prog = (logs) => plain(ctx.progressSets(ctx.exerciseSetHistory(logs, index), bench, 'company'));
{
  assert.equal(prog([log([T(60, 10), T(60, 10)])]).change, 'up', 'all targets met');
  const miss = prog([log([T(60, 10), T(60, 7, 60, 10)])]);
  assert.equal(miss.change, 'hold');
  assert.match(miss.reason, /목표를 못 채운|7회까지 해서/); // v0.7.1부터 이유 문장이 다름
  assert.deepEqual(miss.sets.map(s => [s.weight, s.reps]), [[60, 10], [60, 10]], 'the goal does not shrink to 7');
  assert.ok(miss.sets.every(s => !('target' in s)));
  assert.equal(prog([log([T(60, 10), T(50, 10, 60, 10)])]).change, 'hold', 'lighter than planned is a miss');
  assert.equal(prog([log([T(60, 10), T(62.5, 10, 60, 10)])]).change, 'up', 'heavier is fine');
  assert.equal(prog([log([{ weight: 60, reps: 10 }, { weight: 60, reps: 7 }])]).change, 'up', 'old records without targets as before');
  assert.match(prog([log([{ weight: 60, reps: 10 }, { weight: 60, reps: 7, failed: true }])]).reason, /실패 세트/);
  pass('next time: raised only when the remembered target was met');
}
{
  const item = plain(ctx.makeSessionItem(bench, { date: '2026-11-20', location: 'company', sets: [{ weight: 60, reps: 10, seconds: null }] }, {}));
  assert.deepEqual(item.sets[0].target, { weight: 60, reps: 10, seconds: null });
  const session = {
    location: 'company', startedAt: '2026-11-26T10:00:00.000Z', date: '2026-11-26', time: '19:00', rating: 'ok',
    items: [{ ...item, sets: [{ ...item.sets[0], reps: 7, done: true }, { weight: 60, reps: 10, seconds: null, done: true }] }],
  };
  const meta = plain(ctx.buildWorkoutLog(session, Date.parse('2026-11-26T10:30:00.000Z')).exercise_meta);
  assert.deepEqual(meta.items[0].sets, [
    { weight: 60, unit: 'kg', reps: 7, seconds: null, failed: true, target: { weight: 60, reps: 10, seconds: null } },
    { weight: 60, unit: 'kg', reps: 10, seconds: null },
  ]);
  assert.equal(meta.session.failedSets, 1);
  const back = plain(ctx.sessionFromLog({ id: 'x', log_date: '2026-11-26', log_time: '19:00', exercise_meta: meta }, byKey)).items[0].sets;
  assert.deepEqual([back[0].failed, back[0].target.reps, back[0].done], [false, 10, true]);
  assert.equal(ctx.setMissedTarget({ ...back[0], reps: 10 }), false, 'fixing the reps clears the miss');
  pass('target is saved and survives editing the record');
}
{
  const U = (w, tw = w) => ({ ...T(w, 10, tw, 10), done: false });
  const r = plain(ctx.completeSessionSet({ sets: [U(50, 60), U(60), U(60), U(55)] }, 0));
  assert.deepEqual(r.sets.map(s => s.weight), [50, 50, 50, 55], 'same-weight sets go down, a differently planned set stays');
  assert.equal(r.lowerUndo.sets.length, 2);
  assert.deepEqual(plain(ctx.undoLoweredSets(r)).sets.map(s => s.weight), [50, 60, 60, 55]);
  const r2 = plain(ctx.completeSessionSet({ ...r, sets: r.sets.map((s, j) => j === 1 ? { ...s, weight: 45 } : s) }, 1));
  assert.deepEqual(r2.sets.map(s => s.weight), [50, 45, 45, 55], 'lowering again');
  assert.deepEqual(plain(ctx.completeSessionSet({ sets: [U(50, 60), U(57.5, 60), U(60)] }, 0)).sets.map(s => s.weight), [50, 57.5, 50], 'a set changed by hand stays');
  const fewer = plain(ctx.completeSessionSet({ sets: [{ ...U(60), reps: 7 }, U(60)] }, 0));
  assert.deepEqual([fewer.sets[1].reps, fewer.sets[1].weight, fewer.lowerUndo], [10, 60, null], 'fewer reps: next set unchanged');
  assert.equal(plain(ctx.completeSessionSet({ sets: [U(65, 60), U(60)] }, 0)).sets[1].weight, 60, 'heavier: next set unchanged');
  assert.equal(plain(ctx.completeSessionSet({ sets: [U(50, 60), { ...U(60), done: true }] }, 0)).sets[1].weight, 60, 'finished sets are never changed');
  const first = plain(ctx.completeSessionSet({ sets: [{ weight: 20, reps: 12, seconds: null, done: false }, { weight: 20, reps: 12, seconds: null, done: false, auto: true }] }, 0));
  assert.deepEqual(first.sets[1].target, { weight: 20, reps: 12, seconds: null }, 'first time: the first set becomes the target');
  assert.ok(!('auto' in first.sets[1]));
  pass('weight goes down with the set, with undo; reps and heavier sets do not spread');
}
{
  const items = [{ sets: [{ done: true }, { done: false }] }, { sets: [{ done: false }] }, { sets: [{ done: true }] }];
  assert.deepEqual(plain(ctx.nextSessionSet(items, 0)), { item: 0, set: 1 });
  assert.deepEqual(plain(ctx.nextSessionSet(items, 2)), { item: 0, set: 1 }, 'wraps around');
  assert.equal(ctx.nextSessionSet([{ sets: [{ done: true }] }], 0), null);
  const ses = cut('    function WorkoutSession(', '    function WorkoutTab(');
  for (const t of ['ReactDOM.createPortal(', 'data-rest-screen', 'bg-gray-900', 'data-rest-small', 'data-rest-full', "localStorage.setItem('workoutRestSize'", 'data-rest-next', 'data-rest-fix', 'bg-green-800 text-white']) assert.ok(ses.includes(t), t);
  assert.ok(/s\.editLogId \|\| (s\.cardioRun \|\| )?!nextSessionSet\(s\.items, idx\)\) return \{ \.\.\.s, rest: null \};/.test(ses), 'no rest while editing a record or after the last set');
  assert.ok(!ses.includes('실패(목표 못 채움)'), 'failure button removed');
  assert.ok(ses.includes('(!setHasValue(it, sets[j]) || sets[j].auto)'), 'first-time copy follows further taps');
  pass('rest screen, next set, size remembered');
}

console.log(`\n${passed} passed`);
