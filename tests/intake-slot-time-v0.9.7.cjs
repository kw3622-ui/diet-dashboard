// v0.9.7 복용 시간대별 시각 칸 검사: node tests/intake-slot-time-v0.9.7.cjs [index_v0.9.7.html]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const html = fs.readFileSync(process.argv[2] || path.resolve(__dirname, '..', 'index_v0.9.7.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };
const lib = new Function(`${cut('const INTAKE_SLOTS = [', 'const intakeSlotLabel')}
${cut('const intakeMinutes =', '// 홈 💊 복용 버튼')}
return { intakeUsualTime, intakeSameTimeRows };`)();
const checks = (slot, list) => Object.fromEntries(list.map(([d, t], i) => [i, { slot, check_date: `2026-12-${d}`, taken_time: `${t}:00` }]));
{
  const u = lib.intakeUsualTime;
  assert.deepEqual(u(checks('morning', [['01', '08:10'], ['02', '08:20']]), 'morning', '2026-12-22'), { time: '08:00', known: false }, '3일 미만은 기본');
  assert.deepEqual(u(checks('morning', [['01', '08:10'], ['02', '08:20'], ['03', '21:30'], ['04', '08:00'], ['04', '08:00'], ['22', '23:00']]), 'morning', '2026-12-22'), { time: '08:10', known: true }, '늦게 찍힌 날·오늘에 끌려가지 않음');
  assert.equal(u(checks('bedtime', [['01', '23:50'], ['02', '00:10'], ['03', '00:20']]), 'bedtime', '2026-12-22').time, '00:10', '자정 넘김');
  pass('usual time');
}
{
  const rows = [{ t: '08:10' }, { t: '08:11' }, { t: '09:30' }];
  const r = lib.intakeSameTimeRows(rows, x => x.t);
  assert.equal(r.time, '08:10'); assert.deepEqual(r.rows, rows.slice(0, 2), '따로 고친 줄은 빠짐');
  assert.deepEqual(lib.intakeSameTimeRows([], x => x.t), { time: null, rows: [] });
  pass('rows changed together');
}
{
  const sheet = cut('function IntakeSheet(', 'function emptyIntakeDraft(');
  assert.ok(!/toast\.(late|editing|editTime)|applyToastTime/.test(sheet), '옛 알림 상태 없음');
  assert.ok(sheet.includes('data-intake-slot-time') && sheet.includes('data-intake-time-picker') && sheet.includes('data-intake-undo'));
  assert.ok(sheet.includes('onClick={() => check(left, g)}') && sheet.includes('groups.find(g => g.key === slot)); }}'));
  const save = cut('const checkIntakeRows = async (targets, time) => {', 'const uncheckIntake =');
  assert.ok(save.includes('taken_time: time }') && !save.includes('isToday') && !save.includes('slotTime'));
  assert.ok(html.includes("const APP_VERSION = '0.9.7'"));
  pass('sheet');
}
console.log(`\n${passed} passed`);
