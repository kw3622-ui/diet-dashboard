// v0.8.8 새 습관 시간대 여러 개 → 여러 건, 이번 주 7칸 막대 검사: node tests/habit-slots-v0.8.8.cjs [index_v0.8.8.html]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.8.8.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return html.slice(i, j); };

{
  const form = cut('function RoutineForm(', '\n    }\n');
  const ret = form.indexOf('\n      return (');
  assert.ok(form.indexOf('const [slots, setSlots] = useState(') > 0 && form.indexOf('const [slots, setSlots]') < ret, 'hook at top');
  assert.ok(form.includes("const chosenSlots = initial ? [d.time_slot] :"), 'edit stays single');
  assert.ok(form.includes("if (k === 'anytime') next = ['anytime'];") && form.includes("slots.length > 1 ? slots.filter(x => x !== k) : slots"), 'anytime alone, at least one');
  assert.ok(form.includes('...(multiSlots ? { _slots: chosenSlots } : {})') && form.includes('time_of_day: multiSlots ? null :'), 'slots sent, no exact time');
  assert.ok(form.includes('습관 ${chosenSlots.length}개 만들기') && form.includes('data-routine-slots-hint'));
  assert.equal(form.split('onClick={() => pickSlot(').length - 1, 2, 'both slot rows');
  pass('habit form');
}
{
  const save = cut('const saveRoutine = async (existing, input) => {', 'const toggleRoutineArchive');
  assert.ok(save.includes('const { _slots, ...data } = input || {};'), '_slots never stored');
  assert.ok(save.includes("_slots.slice(0, 8).map((slot, i) => ({ ...data, time_slot: slot, time_of_day: null,") && save.includes(".insert(rowsIn).select()"), 'one row per slot');
  pass('save');
}
{
  assert.ok(html.includes('data-routine-week>') && html.indexOf('data-routine-week-bar') > 0 && html.includes('const ROUTINE_BAR = {'), 'bar');
  assert.ok(html.includes("x.date === today ? 'ring-2 ring-gray-700 ring-offset-1' : ''"), 'today marked');
  assert.ok(html.includes('Math.round(st.weekDone / st.weekDue * 100)}%'), 'percent');
  assert.ok(!html.includes('w-2.5 h-2.5 rounded-full ${ROUTINE_DOT[x.state]}'), 'dots gone');
  assert.ok(html.includes("const APP_VERSION = '0.8.8'"));
  pass('week bar');
}
console.log(`\n${passed} passed`);
