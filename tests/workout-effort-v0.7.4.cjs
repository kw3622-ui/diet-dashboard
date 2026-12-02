// v0.7.4 종목별 평가·일시정지·1시간 뒤 끝내기·순서 바꾸기·최근 운동 그대로 검사: node tests/workout-effort-v0.7.4.cjs [index_v0.7.4.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.7.4.html'), 'utf8').replace(/\r\n/g, '\n');
const lib = JSON.parse(fs.readFileSync(path.join(root, 'exercise_library_v1.json'), 'utf8'));
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const plain = (v) => JSON.parse(JSON.stringify(v));
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const block = cut('const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거');
assert.ok(!/<[A-Za-z][^>]*>/.test(block.replace(/\/\/.*$/gm, '').replace(/'[^'\n]*'|`[^`]*`/g, '')), 'helper block has no JSX');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(cut('const EXERCISE_PARTS = [', 'const RECOMMENDABLE_EXERCISE_PARTS') + block + `
;Object.assign(globalThis, { buildExerciseIndex, libraryKeyMap, exerciseSetHistory, progressSets, buildWorkoutLog, sessionFromLog, recoveryStatus, recentWorkoutShortcuts,
  sessionRatingFromEfforts, activeWorkoutMs, pauseWorkout, resumeWorkout, makeCardioItem, lastCardio });`, ctx);
const index = ctx.buildExerciseIndex(lib);
const byKey = ctx.libraryKeyMap(index);
const bench = byKey.get('barbell-bench-press');
const V = (w, r) => ({ weight: w, reps: r, seconds: null, target: { weight: w, reps: r, seconds: null }, plan: { weight: w, reps: r, seconds: null } });
const log = (date, effort, rating = null, extra = {}) => ({ log_date: date, log_time: '19:00', exercise_meta: { detailSource: 'coach', location: 'company', session: { rating }, items: [{ key: bench.key, name: bench.name, plannedSets: 2, sets: [V(60, 10), V(60, 10)], ...(effort ? { effort } : {}), ...extra }] } });
const prog = (...logs) => plain(ctx.progressSets(ctx.exerciseSetHistory(logs, index), bench, 'company'));
{
  assert.deepEqual([prog(log('2026-11-20', 'easy')).change, prog(log('2026-11-20', 'easy')).reason], ['up', '지난번 쉬움 · +2.5kg']);
  assert.equal(prog(log('2026-11-20', 'ok')).change, 'up');
  assert.deepEqual([prog(log('2026-11-20', 'grind')).change, prog(log('2026-11-20', 'grind')).reason], ['hold', '지난번 혼자 겨우 · 유지']);
  assert.equal(prog(log('2026-11-20', 'assisted')).reason, '지난번 도와줘서 성공 · 유지');
  assert.equal(prog(log('2026-11-20', 'assisted'), log('2026-11-18', 'assisted')).change, 'down', 'assisted twice: lower');
  assert.equal(prog(log('2026-11-20', 'ok', 'hard')).change, 'up', 'this exercise was fine even if the day was hard');
  assert.equal(prog(log('2026-11-20', null, 'hard')).change, 'hold', 'old records: day rating as before');
  pass('next weight follows each exercise’s own rating');
}
{
  assert.equal(ctx.sessionRatingFromEfforts([{ effort: 'grind' }, { effort: 'ok' }]), 'hard');
  assert.equal(ctx.sessionRatingFromEfforts([{ effort: 'grind' }, { effort: 'ok' }, { effort: 'easy' }]), 'ok');
  assert.equal(ctx.sessionRatingFromEfforts([{ effort: 'easy' }]), 'easy');
  assert.equal(ctx.sessionRatingFromEfforts([{}, {}]), null);
  const st = plain(ctx.recoveryStatus([log('2026-11-20', 'assisted')], index, Date.parse('2026-11-21T19:00:00'), '2026-11-21')).find(x => x.key === 'chest');
  assert.equal(st.ready, false, 'hard day by efforts: longer recovery');
  const item = { key: bench.key, name: bench.name, equipment: 'barbell', targets: bench.targets, input: 'weight', effort: 'grind', sets: [{ ...V(60, 10), done: true }] };
  const cardio = { ...plain(ctx.makeCardioItem('stepper', null, 'c1')), effort: 'easy', cardio: { done: true, minutes: 10, level: 5 } };
  const session = { location: 'company', startedAt: '2026-11-26T10:00:00.000Z', date: '2026-11-26', time: '19:00', items: [item, cardio] };
  const meta = plain(ctx.buildWorkoutLog(session, Date.parse('2026-11-26T10:30:00.000Z')).exercise_meta);
  assert.deepEqual([meta.items[0].effort, meta.items[1].effort, meta.session.rating], ['grind', 'easy', 'hard']);
  const back = plain(ctx.sessionFromLog({ id: 'x', log_date: '2026-11-26', log_time: '19:00', exercise_meta: meta }, byKey)).items;
  assert.deepEqual([back[0].effort, back[1].effort], ['grind', 'easy']);
  assert.match(plain(ctx.makeCardioItem('stepper', ctx.lastCardio([{ log_date: '2026-11-26', log_time: '19:00', exercise_meta: meta }], index, 'stepper'), 'c2')).last.text, / · 쉬움$/);
  pass('saved, reloaded, shown with last time; the day rating is derived');
}
{
  const t0 = Date.parse('2026-11-26T10:00:00.000Z');
  let s = { startedAt: new Date(t0).toISOString(), rest: { endsAt: t0 + 10 * 60000 + 30000, total: 60 }, cardioRun: { uid: 'c', startedAt: t0, pausedAt: null } };
  s = ctx.pauseWorkout(s, t0 + 10 * 60000);
  assert.equal(ctx.activeWorkoutMs(s, t0 + 30 * 60000), 10 * 60000, 'paused time not counted');
  s = plain(ctx.resumeWorkout(s, t0 + 15 * 60000));
  assert.deepEqual([s.pausedMs, s.rest.endsAt - (t0 + 15 * 60000), s.cardioRun.startedAt, s.cardioRun.pausedAt], [5 * 60000, 30000, t0 + 5 * 60000, null], 'rest and segment timer continue where they were');
  assert.equal(ctx.activeWorkoutMs(s, t0 + 40 * 60000), 35 * 60000);
  const row = plain(ctx.buildWorkoutLog({ ...s, location: 'company', date: '2026-11-26', time: '19:00', items: [{ key: bench.key, name: '벤치', input: 'weight', targets: ['chest'], sets: [{ ...V(60, 10), done: true }] }] }, t0 + 40 * 60000));
  assert.equal(row.exercise_meta.session.minutes, 35);
  assert.equal(row.exercise_meta.session.pausedMinutes, 5);
  pass('pause');
}
{
  const ses = cut('    function WorkoutSession(', '    function WorkoutTab(');
  assert.ok(ses.includes('const idleTooLong = !session.editLogId && now - lastActiveMs > WORKOUT_IDLE_MS;') && html.includes('const WORKOUT_IDLE_MS = 60 * 60 * 1000;'), 'one hour, no ten-minute rule');
  assert.ok(ses.includes("stage: 'finish', rest: null, endAt: lastActiveMs }") && html.includes('const endMs = ws.endAt ||'), 'ends at the last record');
  assert.ok(ses.includes("return next === s ? s : { ...next, lastActiveAt: Date.now() };"), 'every action counts as activity');
  assert.ok(ses.includes('data-reorder-toggle') && ses.includes('{reorderMode && session.items.map(') && ses.includes('data-reorder-row'), 'reorder mode');
  assert.ok(!ses.includes('오늘 운동은 어땠나요?') && ses.includes('data-finish-efforts'), 'no day-level question; unrated exercises at the end');
  assert.ok(ses.includes("{restItem && sessionItemDone(restItem) && effortChips(restItem, restFromIdx, true)}"), 'asked on the rest screen after the last set');
  assert.ok(html.includes("const restEndsAt = workoutSession?.pausedAt ? null :") && html.includes('if (!rest || rest.notified || workoutSession?.pausedAt) return;'), 'no alarms while paused');
  pass('screens');
}
{
  const L = (date, keys) => ({ log_date: date, log_time: '19:00', exercise_meta: { items: keys.map(k => ({ name: byKey.get(k).name })) } });
  const logs = [L('2026-11-28', ['barbell-bench-press']), L('2026-11-25', ['barbell-bench-press', 'dumbbell-fly', 'chest-dips']), L('2026-11-20', ['barbell-bench-press', 'dumbbell-fly']), L('2026-10-01', ['barbell-bench-press', 'dumbbell-fly', 'chest-dips', 'push-up'])];
  const chest = plain(ctx.recentWorkoutShortcuts(logs, index)).parts.find(p => p.key === 'chest');
  assert.deepEqual([chest.date, chest.keys.length], ['2026-11-25', 3], 'short day does not replace the usual list; only the last 3');
  pass('recent workout shortcut');
}
console.log(`\n${passed} passed`);
