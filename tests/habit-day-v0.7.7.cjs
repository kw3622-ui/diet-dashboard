// v0.7.7 습관 탭 하루 순서·제자리·놓친 습관·홈 날짜 검사: node tests/habit-day-v0.7.7.cjs [index_v0.7.7.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync(process.argv[2] || path.resolve(__dirname, '..', 'index_v0.7.7.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const grab = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };
{
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(grab('    const formatDate = (d)', '    // ★ 백업/내보내기용') + grab('    const parseDate = (dateStr)', '\n    };\n') + '\n    };\n' + grab('const ROUTINE_SLOTS = [', 'function RoutineCheckButton(') + ';globalThis.out = { buildTodayRoutineGroups };', ctx);
  const R = (id, slot) => ({ id, name: id, time_slot: slot, schedule_type: 'daily', start_date: '2026-01-01', created_at: '2026-01-01', sort_order: 0 });
  const routines = [R('a', 'morning'), R('b', 'evening'), R('c', 'anytime'), R('d', 'afternoon')];
  const keys = (now) => ctx.out.buildTodayRoutineGroups(routines, '2026-12-03', true, now).map(g => g.key + (g.now ? '*' : g.past ? '-' : '')).join(',');
  assert.equal(keys('afternoon'), 'morning-,afternoon*,evening,anytime', 'fixed order; past and now still marked');
  assert.equal(keys('morning'), 'morning*,afternoon,evening,anytime');
  pass('day order is fixed');
}
const card = grab('    function TodayRoutineCard(', '    function HomeRoutineStrip(');
{
  assert.ok(card.includes('const leaving = {};') && card.includes('const tapRow = (r) => actions.tap(r, date);'), 'checked habits stay in place');
  assert.ok(!card.includes('마친 습관 ${finished.length}개 보기') && card.includes('data-routine-hide-done'), 'no separate finished list; hide toggle instead');
  assert.ok(card.includes("data-routine-now={group.now ? '' : undefined}") && card.includes("document.querySelector('[data-routine-now]')"), 'scrolls to the current time slot');
  assert.ok(!card.includes('data-routine-comeback-group') && card.includes('data-routine-comeback-line') && card.includes('comeback: comebackIds.has(r.id)'), 'comeback stays in its slot, one line on top');
  assert.ok(card.includes('faded={false} missed={isMissed(r, group)}') && card.includes("(group.past || pastDay) && ['todo', 'progress'].includes(stateOf(r))"), 'missed instead of faded');
  pass('habit list');
}
{
  const row = grab('    function RoutineRow(', '    // 홈: 오늘의 루틴 카드');
  assert.ok(row.includes('data-routine-missed-actions') && row.includes('onMissed(true)') && row.includes('onMissed(false)'), 'did / did not');
  assert.ok(row.includes('data-routine-notdone') && html.includes("const notDone = slipped && !isPairRoutine(routine);"), 'not done shows 안 함 and ✕');
  assert.ok(html.includes("return putRoutineCheck(routine, date, { status: 'slipped', value: check?.value || 0 });"), 'stored with the existing status (no DB change)');
  assert.ok(html.includes('data-routine-review-card') && !html.includes('잘 지켜가는 것, 흔들리는 것을 1분 만에 보고 다음 주를 조정해요 →'), 'review is one line');
  pass('missed habits and review line');
}
{
  assert.ok(html.includes("const [viewDate, setViewDate] = useState(initialDate || today);"));
  assert.ok(html.includes('onOpenRoutineTab={() => { setRoutineTabDate(currentDate); setActiveTab(\'routine\');'), 'home passes the date it shows');
  assert.ok(html.includes(`<button aria-label="루틴 화면" onClick={() => { setRoutineTabDate(null); setActiveTab('routine'); }}`), 'bottom menu opens today');
  pass('home "전체 →" opens the date being viewed');
}
console.log(`\n${passed} passed`);
