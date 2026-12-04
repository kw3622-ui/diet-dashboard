// v0.8.0 끝난 습관 한 줄로 접기 검사: node tests/habit-compact-v0.8.0.cjs [index_v0.8.0.html]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const html = fs.readFileSync(process.argv[2] || path.resolve(__dirname, '..', 'index_v0.8.0.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };
const row = cut('    function RoutineRow(', '    // 홈: 오늘의 루틴 카드');
{
  assert.ok(row.includes("const settled = ['done', 'skipped', 'slipped'].includes(state);") && row.includes('if (compact && settled && !expanded && !menuOpen) {'), 'done, rest and not-done fold');
  assert.ok(row.includes('data-routine-compact') && row.includes('<RoutineCheckButton routine={routine} state={state} value={value} onTap={onTap} />') && row.includes('onClick={() => setExpanded(true)}'), 'checkbox still undoes, tap the line to open');
  assert.ok(row.includes("'조금이라도'") && row.includes("'안 함'") && row.includes('${value}/${routine.target}'), 'short result text');
  assert.ok(row.includes('data-routine-collapse') && row.includes('useEffect(() => { if (!settled) setExpanded(false); }, [settled]);'), 'fold again; unchecked rows go back to full size');
  const hooks = row.slice(0, row.indexOf('if (compact && settled'));
  assert.ok(!row.slice(row.indexOf('if (compact && settled')).match(/use(State|Effect|Ref|Memo)\(/), 'no hooks after the early return');
  assert.ok((hooks.match(/use(State|Effect)\(/g) || []).length >= 6, 'all hooks first');
  pass('finished habit folds to one line');
}
{
  const card = cut('    function TodayRoutineCard(', '    function HomeRoutineStrip(');
  assert.ok(card.includes('<RoutineRow {...rowProps(r)} compact faded={false} missed={isMissed(r, group)} />'), 'habit tab only');
  assert.ok(!cut('    function HomeRoutineStrip(', '    function MinVersionInput(').includes(' compact '), 'home strip unchanged');
  assert.ok(card.includes('data-routine-hide-done'), 'hide toggle kept');
  pass('used in the habit tab; hide toggle kept');
}
console.log(`\n${passed} passed`);
