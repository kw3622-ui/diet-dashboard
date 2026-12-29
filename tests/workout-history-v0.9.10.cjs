// v0.9.10 지난 운동 기록(날짜별·부위별) 검사: node tests/workout-history-v0.9.10.cjs [index_v0.9.10.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.9.10.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };

const c = {}; vm.createContext(c);
vm.runInContext(cut('const EXERCISE_PARTS = [', '// ★ v0.3.8 항목별 근거') + cut('const formatDate = (d) =>', 'const parseDate =') + cut('const parseDate = (dateStr) => {', '\n    };') + '\n};' +
  ';Object.assign(globalThis, { buildExerciseIndex, workoutHistoryDays, workoutHistoryOf, workoutDayParts, workoutDayCount, workoutDayLabel, workoutDaysAgo, APP_VERSION, isNewerVersion });', c);
const index = c.buildExerciseIndex({ exercises: [
  { key: 'bench', name: '벤치 프레스', kind: 'strength', targets: ['chest.mid_chest', 'arm.triceps'] },
  { key: 'lat', name: '랫풀다운', kind: 'strength', targets: ['back.lat'] },
  { key: 'push', name: '케이블 푸시다운', kind: 'strength', targets: ['arm.triceps'] },
  { key: 'treadmill-running', name: '트레드밀 러닝', kind: 'cardio', targets: [] },
] });
const set = (weight, reps) => ({ weight, reps, seconds: null });
const logs = [
  { log_date: '2026-12-18', log_time: '19:00:00', exercise_meta: { location: 'apartment', items: [{ name: '벤치프레스', kind: 'strength', sets: [set(60, 10)] }] } },
  { log_date: '2026-12-28', log_time: '19:00:00', exercise_meta: { location: 'company', session: { minutes: 20 }, items: [{ name: '트레드밀 러닝', kind: 'cardio', minutes: 30, distanceKm: 5.1 }] } },
  { log_date: '2026-12-28', log_time: '18:00:00', exercise_meta: { location: 'company', session: { minutes: 48 }, items: [{ name: '랫풀다운', kind: 'strength', sets: [set(45, 12), set(50, 8)] }, { name: '케이블 푸시다운', kind: 'strength', sets: [set(20, 12)] }] } },
  { log_date: '2025-11-02', log_time: '10:00:00', ingredients: ['랫풀다운(3세트)', '가슴 운동(1시간)'], exercise_meta: null },
  { log_date: '2025-11-01', log_time: '10:00:00', exercise_meta: { items: [{ name: '낯선 등 운동', kind: 'strength', targets: ['back.lat'] }] } },
];
const days = c.workoutHistoryDays(logs, index);
{
  assert.deepEqual([...days].map(d => d.date), ['2026-12-28', '2026-12-18', '2025-11-02', '2025-11-01']);
  assert.deepEqual([...days[0].items].map(x => x.name), ['랫풀다운', '케이블 푸시다운', '트레드밀 러닝'], 'same day joined in time order');
  assert.equal(days[0].minutes, 68);
  assert.deepEqual([...days[0].places], ['회사']);
  assert.equal(c.workoutDayParts(days[0]), '등·삼두·유산소');
  assert.equal(c.workoutDayCount(days[0]), '3종목 3세트');
  pass('days, newest first');
}
{
  const back = c.workoutHistoryOf(days, 'back');
  assert.deepEqual([...back].map(d => d.date), ['2026-12-28', '2025-11-02', '2025-11-01']);
  assert.deepEqual([...back[0].items].map(x => x.name), ['랫풀다운'], 'only that part');
  assert.equal(back[0].items[0].text, '45kg×12 · 50kg×8');
  assert.equal(back[1].items[0].text, '', 'old record without sets stays in the list');
  assert.equal(c.workoutHistoryOf(days, 'triceps').length, 1, 'bench counts as chest, not triceps');
  assert.equal(c.workoutHistoryOf(days, 'chest')[0].items[0].name, '벤치 프레스');
  assert.ok(c.workoutHistoryOf(days, 'cardio')[0].items[0].text.includes('5.1km · 30분'));
  assert.equal(days[2].items[1].part, null, 'unknown part only in the full list');
  assert.equal(c.workoutHistoryDays(null, null).length, 0);
  assert.equal(c.workoutHistoryDays(logs, null).length, 4, 'works before the library loads');
  pass('by part');
}
{
  assert.equal(c.workoutDayLabel('2026-12-28', '2026-12-29'), '12/28 (월)');
  assert.equal(c.workoutDayLabel('2025-11-02', '2026-12-29'), '25/11/2 (일)');
  assert.deepEqual(['2026-12-29', '2026-12-28', '2026-12-18'].map(d => c.workoutDaysAgo(d, '2026-12-29')), ['오늘', '어제', '11일 전']);
  assert.equal(c.isNewerVersion('0.9.10', '0.9.9'), true);
  assert.equal(c.APP_VERSION, '0.9.10');
  pass('labels and version');
}
{
  assert.equal(html.split('<WorkoutHistoryButton ').length - 1, 3, 'workout tab, choose screen, pick screen');
  assert.ok(html.includes('data-balance-history') && html.includes('<WorkoutHistorySheet ') && html.includes('onOpenHistory={setWorkoutHistoryPart}'));
  pass('entrances');
}
console.log(`\n${passed} passed`);
