// v0.9.8 홈 알림(어제 평가·주간·월간 목표) 검사: node tests/home-alerts-v0.9.8.cjs [index_v0.9.8.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const file = process.argv[2] || path.resolve(__dirname, '..', 'index_v0.9.8.html');
const html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };
const plain = (x) => JSON.parse(JSON.stringify(x));

const ctx = {}; vm.createContext(ctx);
vm.runInContext(cut('const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거') + ';Object.assign(globalThis, { homeAlertsDue, homeAlertsPopup, markHomeAlertsShown, homeGoalNames, homeDayText });', ctx);
const week = { start: '2026-12-28', end: '2027-01-03' }, month = { start: '2027-01-01', end: '2027-01-31' };
{
  assert.deepEqual(plain(ctx.homeAlertsDue(null, {})), {});
  const all = { evalDate: '2026-12-31', week, month };
  assert.deepEqual(Object.keys(ctx.homeAlertsDue(all, {})), ['eval', 'week', 'month']);
  assert.equal(ctx.homeAlertsDue(all, { skipEval: '2026-12-31' }).eval, undefined);
  assert.equal(ctx.homeAlertsDue(all, { skipEval: '2026-12-30' }).eval, '2026-12-31', 'skipping one day does not silence the next');
  assert.equal(ctx.homeGoalNames({ week, month }), '이번 주·1월');
  assert.equal(ctx.homeGoalNames({ month }), '1월');
  assert.equal(ctx.homeDayText('2026-12-08'), '12/8');
  pass('what is due');
}
{
  const due = ctx.homeAlertsDue({ evalDate: '2026-12-31', week, month }, {});
  const pop = ctx.homeAlertsPopup(due, {});
  const seen = ctx.markHomeAlertsShown({ skipEval: 'x' }, pop);
  assert.deepEqual(plain(seen), { skipEval: 'x', popEval: '2026-12-31', popWeek: '2026-12-28', popMonth: '2027-01-01' });
  assert.equal(ctx.homeAlertsPopup(due, seen), null, 'popup only once');
  const next = ctx.homeAlertsPopup(ctx.homeAlertsDue({ evalDate: '2027-01-01', week, month }, seen), seen);
  assert.deepEqual(plain(next), { eval: '2027-01-01' }, 'next day asks about the report only, not the goals again');
  assert.equal(ctx.homeAlertsPopup({}, {}), null);
  pass('popup once a day / week / month');
}
{
  const app = cut('function App() {', 'if (session === undefined) {');
  assert.ok(!app.includes('periodGoalPromptedRef') && !app.includes('shouldPrompt'), 'status tab no longer opens the goal window by itself');
  assert.ok(app.includes('if (workoutSession || draft.isOpen || pendingEntry || foodConfirm'), 'busy: card only');
  assert.ok(app.includes("now.getHours() < 4"));
  assert.ok(app.includes('buildDailySummary(logs, currentDate)') && app.includes('buildDailySummary(data.map(mapLogRow), date)'), 'same summary for both');
  assert.ok(app.includes(".lt('period_start', range.start).order('period_start', { ascending: false })"), 'previous goal prefill');
  assert.ok(html.includes('<HomeAlertsCard ') && html.includes('<HomeAlertsPopup '));
  pass('wiring');
}
{
  // 요약: 다른 날의 복용 체크가 섞이지 않는다
  const src = cut('const buildDailySummary = (dayLogs, date) => {', 'const handleGenerateDailyReport = ');
  const s = { intakeChecks: { a: { item_id: 1, check_date: '2026-12-28', taken_time: '08:00' }, b: { item_id: 1, check_date: '2026-12-29', taken_time: '09:00' } },
    intakeItems: [{ id: 1, kind: 'supplement', name: '오메가3' }], intakeDueRows: () => [], intakeCheckKey: () => '', formatDate: () => '2026-12-29', formatAlcohol: () => '',
    checkupSummaryLine: () => '', healthCheckups: [], profile: null };
  vm.createContext(s);
  vm.runInContext(src + ';globalThis.out = buildDailySummary([{ time: "12:00", category: "점심식사", foodName: "밥", ingredients: ["밥"] }], "2026-12-28");', s);
  assert.ok(s.out.includes('[12:00] [점심식사] 밥: 밥') && s.out.includes('[08:00] [건강식품] 오메가3') && !s.out.includes('09:00'), s.out);
  pass('summary of the chosen day');
}
console.log(`\n${passed} passed`);
