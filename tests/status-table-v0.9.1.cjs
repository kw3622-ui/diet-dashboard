// v0.9.1 현황 혈압·혈당 표·7일 줄표·부위별 운동 균형 옮김 검사: node tests/status-table-v0.9.1.cjs [index_v0.9.1.html]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.9.1.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };

// 표 계산 함수만 잘라 실행
const helperSrc = html.slice(html.indexOf('// ★ v0.9.1 현황 혈압·혈당 표'), html.indexOf('// ★ v0.4.4 건강식품 궁합'));
const weekSrc = html.slice(html.indexOf('const getWeekRange = (dateStr) => {'), html.indexOf('const getMonthRange = (dateStr) => {'));
const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const formatDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const getKoreanWeekLabel = () => '';
const lib = new Function('parseDate', 'formatDate', 'getKoreanWeekLabel',
  `${weekSrc}\n${helperSrc}\nreturn { buildBioTable, bioRangeLevel, bioDeltaTone };`)(parseDate, formatDate, getKoreanWeekLabel);
const log = (date, bio) => ({ date, rawInput: JSON.stringify({ biometrics: bio }) });

{
  assert.equal(lib.bioRangeLevel('bp_sys', 119), null);
  assert.equal(lib.bioRangeLevel('bp_sys', 120), 'warn');
  assert.equal(lib.bioRangeLevel('bp_dia', 90), 'high');
  assert.equal(lib.bioRangeLevel('sugar', 125), 'warn');
  assert.equal(lib.bioRangeLevel('sugar', 126), 'high');
  assert.equal(lib.bioRangeLevel('pulse', 120), null);
  assert.equal(lib.bioDeltaTone('sugar', 6), 'up');
  assert.equal(lib.bioDeltaTone('bp_sys', -4), 'down');
  assert.equal(lib.bioDeltaTone('bp_sys', 3), 'flat');
  assert.equal(lib.bioDeltaTone('pulse', 10), 'flat');
  pass('ranges and delta colors');
}
{
  // 2026-12-14(월)~20(일) 주, 지난주 마지막 측정 12/12
  const cur = [
    log('2026-12-14', { bp_sys: 142, bp_dia: 90, pulse: 78 }),
    log('2026-12-16', { bp_sys: 130, bp_dia: 84, pulse: 75, sugar: 98 }),
    log('2026-12-16', { bp_sys: 134, bp_dia: 84 }), // 같은 날 두 번 → 평균
    log('2026-12-18', { bp_sys: 128, bp_dia: 82, pulse: 72, sugar: 104, weight: 72.4 }),
    log('2026-12-19', { weight: 72.2, sleep_hours: 6.5 }), // 표 줄 아님
  ];
  const prev = [{ log_date: '2026-12-12', raw_input: { biometrics: { bp_sys: 134, bp_dia: 85, sugar: 99, weight: 72.6 } } }];
  const t = lib.buildBioTable(cur, prev, 'week', { start: '2026-12-14', end: '2026-12-20' });
  assert.equal(t.count, 3);
  assert.deepEqual(t.lines.map(l => l.date), ['2026-12-18', '2026-12-16', '2026-12-14'], 'newest first, table rows only');
  assert.equal(t.lines[1].bp_sys, 132, 'same-day average');
  assert.equal(t.lines[2].delta.bp_sys, 8, 'first row compares with last week');
  assert.equal(t.lines[0].delta.sugar, 6);
  assert.equal(t.lines[2].delta.sugar, undefined, 'no value, no delta');
  assert.equal(t.avg.bp_sys, 134);
  assert.equal(t.prevAvg.sugar, 99);
  assert.equal(t.extra.weight.count, 2);
  assert.equal(t.extra.weight.avg, 72.3);
  assert.equal(t.extra.weight.prevAvg, 72.6);
  assert.equal(t.extra.sleep_hours.avg, 6.5);
  pass('week table');
}
{
  const cur = [
    log('2026-12-01', { bp_sys: 130, bp_dia: 80, sugar: 100 }),
    log('2026-12-03', { bp_sys: 126, bp_dia: 80 }),
    log('2026-12-16', { bp_sys: 120, bp_dia: 78, sugar: 95 }),
  ];
  const t = lib.buildBioTable(cur, [], 'month', { start: '2026-12-01', end: '2026-12-31' });
  assert.equal(t.lines.length, 2, 'weeks without data are left out');
  const [w3, w1] = t.lines;
  assert.equal(w1.weekNo, 1); assert.equal(w1.from, '2026-12-01'); assert.equal(w1.to, '2026-12-06');
  assert.equal(w1.bp_sys, 128); assert.equal(w1.days.length, 2);
  assert.equal(w3.weekNo, 3); assert.equal(w3.delta.bp_sys, -8);
  assert.equal(t.lines[1].delta.bp_sys, undefined);
  pass('month weeks');
}
{
  assert.ok(html.includes("const APP_VERSION = '0.9.1'"));
  const status = html.slice(html.indexOf("{activeTab === 'status' && (\n                  <>"), html.indexOf("{activeTab === 'analysis' && analysisView === 'period' && (\n                <div className=\"bg-gradient"));
  assert.ok(status.indexOf('{bioTable?.hasTable && renderBioTable()}') < status.indexOf('!periodGoalLoading'), 'table on top');
  assert.ok(status.includes('{bioTable && !bioTable.hasTable && renderBioTable()}'), 'empty table at bottom');
  assert.ok(!status.includes('혈압 트렌드') && !status.includes('체중 트렌드') && !status.includes('수면 시간 트렌드'), 'charts gone');
  assert.ok(!status.includes('data-exercise-balance') && !status.includes('운동 스탬프'), 'balance and stamps gone');
  assert.ok(status.includes('data-week-strip') && status.includes('data-day-alcohol') && status.includes('data-week-alcohol-free'));
  assert.ok(!status.includes('일별 평가등급 추이') && !status.includes('🌙'), 'grade chart and late-night gone');
  assert.ok(status.includes('data-strip-row="grade"') && status.includes('data-month-summary') && status.includes('data-month-calendar') && status.includes('data-grade-counts'));
  const order = ['data-month-summary', '{bioTable?.hasTable && renderBioTable()}', 'data-week-strip', 'data-month-calendar', '{bioTable && !bioTable.hasTable && renderBioTable()}', '!periodGoalLoading && !periodGoal'].map(s => status.indexOf(s));
  assert.ok(order.every((n, i) => n > 0 && (i === 0 || n > order[i - 1])), 'order: summary, table, strip/calendar, goals last');
  assert.ok(html.includes('const firstWeekday = (startD.getDay() + 6) % 7;'), 'calendar starts Monday');
  assert.ok(html.includes("['F', 'D', 'C', 'B', 'A'][Math.round("), 'average grade');
  const workout = html.slice(html.indexOf("{activeTab === 'workout' && !workoutSession && ("), html.indexOf("{activeTab === 'workout' && !workoutSession && (") + 400);
  assert.ok(workout.includes('data-exercise-balance'), 'balance in workout tab');
  assert.ok(html.includes("} else if (activeTab === 'workout') {\n          fetchExerciseBalance();"));
  assert.ok(!html.includes('fetchExerciseBalance(activeRange.end)') && !html.includes('fetchExerciseBalance(range.end)'));
  pass('layout');
}
console.log(`\n${passed} passed`);
