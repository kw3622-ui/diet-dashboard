// v0.7.2 실내 유산소 검사: node tests/workout-cardio-v0.7.2.cjs [index_v0.7.2.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.7.2.html'), 'utf8').replace(/\r\n/g, '\n');
const lib = JSON.parse(fs.readFileSync(path.join(root, 'exercise_library_v1.json'), 'utf8'));
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const plain = (v) => JSON.parse(JSON.stringify(v));
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const block = cut('const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거');
assert.ok(!/<[A-Za-z][^>]*>/.test(block.replace(/\/\/.*$/gm, '').replace(/'[^'\n]*'|`[^`]*`/g, '')), 'helper block has no JSX');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(cut('const EXERCISE_PARTS = [', 'const RECOMMENDABLE_EXERCISE_PARTS') + block + `
;Object.assign(globalThis, { buildExerciseIndex, libraryKeyMap, buildWorkoutLog, sessionFromLog, exerciseSetHistory, weeklyCardioMinutes, exerciseDetailLines, sanitizeWorkoutPlaces, nextSessionSet, recentWorkoutSessions,
  CARDIO_TYPES, cardioKeysFor, cardioMinutesOf, cardioPace, formatCardio, lastCardio, makeCardioItem, nextSegmentPair, cardioRunState, finishCardioRun });`, ctx);
const index = ctx.buildExerciseIndex(lib);
const byKey = ctx.libraryKeyMap(index);
const G = (minutes, level) => ({ minutes, level });
const STAIR = [G(3, 5), G(2, 8), G(1, 5), G(2, 9), G(1, 5)];
{
  assert.ok(ctx.CARDIO_TYPES.every(t => byKey.get(t.key)?.kind === 'cardio'), 'all in the library');
  assert.equal(index.get('트레드밀걷기').key, 'treadmill-walking');
  assert.equal(index.get('천국의계단').key, 'stair-climb');
  assert.equal(ctx.formatCardio({ minutes: 20, distanceKm: 2.5, incline: 3 }), '20분 · 2.5km · 8\'00"/km · 경사 3%');
  assert.equal(ctx.formatCardio({ segments: STAIR }), '9분 · 최고 9단계');
  assert.equal(ctx.formatCardio({ segments: STAIR }, true), '9분 · 3분 5단계, 2분 8단계, 1분 5단계, 2분 9단계, 1분 5단계');
  assert.deepEqual([ctx.formatCardio({ minutes: 10, level: 6 }), ctx.formatCardio({ minutes: 0 }), ctx.cardioPace({ minutes: 20 })], ['10분 · 6단계', '', null]);
  pass('fields, pace and text');
}
{
  assert.deepEqual(plain(ctx.nextSegmentPair(STAIR.slice(0, 3))), [G(2, 9), G(1, 5)], 'fast one goes up by one');
  assert.deepEqual(plain(ctx.nextSegmentPair([G(1, 5), G(2, 8)])), [G(1, 5), G(2, 9)]);
  assert.equal(ctx.nextSegmentPair([G(3, 5)]), null);
  pass('one more pair');
}
const item = (key, cardio, uid = key) => ({ ...plain(ctx.makeCardioItem(key, null, uid)), cardio });
const strength = { key: 'barbell-bench-press', name: '벤치', equipment: 'barbell', targets: ['chest.mid_chest'], input: 'weight', sets: [{ weight: 60, reps: 10, seconds: null, done: true }] };
const session = (items, extra) => ({ location: 'apartment', startedAt: '2026-12-01T10:00:00.000Z', date: '2026-12-01', time: '19:00', rating: 'ok', items, ...extra });
{
  const items = [item('treadmill-walking', { done: true, minutes: 10, distanceKm: 0.8, incline: null }), strength, item('stair-climb', { done: true, segments: STAIR }), item('stepper', { done: false, minutes: 10, level: 5 })];
  const row = plain(ctx.buildWorkoutLog(session(items), Date.parse('2026-12-01T10:40:00.000Z')));
  assert.equal(row.food_name, '아파트 · 가슴·유산소 40분');
  assert.deepEqual(row.ingredients.map(x => x.split(':')[0]), ['트레드밀 걷기', '벤치', '천국의 계단'], 'order kept, unchecked left out');
  assert.match(row.analysis, /가슴 1종목 1세트.*유산소 19분\(트레드밀 걷기, 천국의 계단\) · 적당했어요/);
  const [walk, bench, stair] = row.exercise_meta.items;
  assert.deepEqual(walk, { name: '트레드밀 걷기', key: 'treadmill-walking', kind: 'cardio', targets: [], source: 'coach', equipment: 'cardio_machine', input: 'cardio', minutes: 10, distanceKm: 0.8, paceSecPerKm: 750, avgHeartRate: null });
  assert.equal(bench.kind, 'strength');
  assert.deepEqual([stair.minutes, stair.segments], [9, STAIR]);
  const log = { id: 'x', log_date: '2026-12-01', log_time: '19:00', exercise_meta: row.exercise_meta };
  assert.equal(ctx.weeklyCardioMinutes([log], '2026-12-01'), 19, 'adds to this week');
  assert.deepEqual([...ctx.exerciseSetHistory([log], index).keys()], ['barbell-bench-press'], 'set history untouched');
  const back = plain(ctx.sessionFromLog(log, byKey)).items;
  assert.deepEqual([back[0].cardio.distanceKm, back[2].cardio.segments, back[2].cardio.done, back[1].sets.length], [0.8, STAIR, true, 1]);
  assert.deepEqual(plain(ctx.buildWorkoutLog({ ...session(back) }, Date.parse('2026-12-01T10:40:00.000Z'))).exercise_meta.items[2], stair, 'edit and save again');
  const lines = plain(ctx.exerciseDetailLines(row.exercise_meta));
  assert.equal(lines[0].text, '0.8km · 10분 · 12\'30"/km');
  assert.match(lines[2].text, /^9분 · 3분 5단계/);
  assert.deepEqual(plain(ctx.lastCardio([log], index, 'stair-climb')).cardio.segments, STAIR);
  assert.deepEqual(plain(ctx.makeCardioItem('stair-climb', ctx.lastCardio([log], index, 'stair-climb'), 'u')).cardio, { done: false, segments: STAIR }, 'last time is filled in');
  pass('saved, shown, edited and filled in next time');
}
{
  const only = plain(ctx.buildWorkoutLog(session([item('treadmill-running', { done: true, minutes: 20, distanceKm: 3 })]), Date.parse('2026-12-01T10:01:00.000Z')));
  assert.equal(only.food_name, '아파트 · 유산소 20분', 'entered afterwards: not shorter than the cardio');
  assert.equal(only.analysis, '유산소 20분(트레드밀 러닝) · 적당했어요');
  const captured = { log_date: '2026-11-20', log_time: '07:00', exercise_meta: { items: [{ kind: 'cardio', name: '트레드밀 러닝', minutes: 40, distanceKm: 5.3 }, { kind: 'cardio', name: '천국의 계단 15분', minutes: 15 }] } };
  assert.equal(ctx.lastCardio([captured], index, 'treadmill-running').cardio.distanceKm, 5.3, 'screenshots count as last time');
  assert.equal(ctx.lastCardio([captured], index, 'stair-climb').cardio.minutes, 15);
  assert.equal(ctx.nextSessionSet([item('stepper', { done: false, minutes: 5 })], 0), null);
  pass('cardio-only day and old records');
}
{
  const s = session([item('stair-climb', { done: false, segments: STAIR }, 'u1')], { cardioRun: { uid: 'u1', startedAt: 1000000, pausedAt: null } });
  const at = (sec, x = s) => ctx.cardioRunState(x, 1000000 + sec * 1000);
  assert.deepEqual([at(0).seg, at(0).left, at(179).seg, at(180).seg, at(180).left], [0, 180, 0, 1, 120]);
  assert.equal(at(180).endsAt, 1000000 + 300 * 1000);
  assert.equal(at(540).finished, true);
  const paused = { ...s, cardioRun: { ...s.cardioRun, pausedAt: 1000000 + 100000 } };
  assert.equal(at(500, paused).left, 80, 'time stands still while paused');
  const stop = (sec) => plain(ctx.finishCardioRun(s, 1000000 + sec * 1000));
  assert.deepEqual(stop(255).items[0].cardio, { done: true, segments: [G(3, 5), G(1.5, 8)] }, 'up to here, nearest 30s');
  assert.deepEqual(stop(180).items[0].cardio.segments, [G(3, 5)]);
  assert.deepEqual(stop(600).items[0].cardio, { done: true, segments: STAIR });
  assert.deepEqual([stop(5).items[0].cardio.done, 'cardioRun' in stop(5)], [false, false], 'stopped at once: nothing recorded');
  assert.equal(ctx.cardioRunState({ ...s, items: [] }, 0), null);
  pass('segment timer');
}
{
  assert.equal(ctx.cardioKeysFor({}, 'company').length, 5, 'all until chosen');
  const p = plain(ctx.sanitizeWorkoutPlaces({ company: [], apartment: [], cardio: { company: ['treadmill-walking', 'hack', 'stair-climb'], home: ['x'], apartment: [] } }));
  assert.deepEqual(p.cardio, { company: ['treadmill-walking', 'stair-climb'], apartment: [] });
  assert.deepEqual([plain(ctx.cardioKeysFor(p, 'company')), plain(ctx.cardioKeysFor(p, 'apartment'))], [['treadmill-walking', 'stair-climb'], []]);
  assert.ok(!('cardio' in plain(ctx.sanitizeWorkoutPlaces({ company: [] }))));
  const ses = cut('    function WorkoutSession(', '    function WorkoutTab(');
  for (const t of ['data-add-cardio', 'data-finish-cardio', 'data-cardio-only', 'data-cardio-run-stop', 'data-cardio-run-pause', "if (cardioTypeOf(key)) { addCardio(key); return; }", 's.editLogId || s.cardioRun ||']) assert.ok(ses.includes(t), t);
  assert.ok(html.includes('data-place-cardio-key'));
  pass('equipment per place, entry points');
}

console.log(`\n${passed} passed`);
