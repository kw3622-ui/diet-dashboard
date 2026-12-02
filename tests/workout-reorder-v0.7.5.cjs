// v0.7.5 순서 바꾸기 그림·ⓘ, 쉬는 화면 크기 검사: node tests/workout-reorder-v0.7.5.cjs [index_v0.7.5.html]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const html = fs.readFileSync(process.argv[2] || path.resolve(__dirname, '..', 'index_v0.7.5.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const ses = html.slice(html.indexOf('    function WorkoutSession('), html.indexOf('    function WorkoutTab('));
{
  const row = ses.slice(ses.indexOf('{reorderMode && session.items.map('), ses.indexOf('{!reorderMode && session.items.map('));
  assert.ok(row.includes('<ExerciseThumb entry={entryFor(item.key)'), 'picture on each row');
  assert.ok(row.includes('onClick={() => onShowInfo(entryFor(item.key))} data-reorder-info'), 'name opens the description');
  assert.ok(row.includes('ⓘ') && row.includes('line-clamp-2'), 'ⓘ and two lines for long names');
  assert.ok(row.includes('w-11 h-11') && row.includes('data-move="-1"') && row.includes('data-move="1"'), 'arrows stay large');
  pass('reorder rows show what the exercise is');
}
{
  assert.ok(ses.includes('const restSmall = !!session.restSmall;') && ses.includes('update(s => ({ ...s, restSmall: small }))'), 'kept in this workout only');
  assert.ok(!ses.includes("localStorage.setItem('workoutRestSize'") && !ses.includes("localStorage.getItem('workoutRestSize')"), 'not remembered on the phone any more');
  assert.ok(!/setSession\(\{ version: 1, stage: 'pick'[^}]*restSmall/.test(html), 'a new workout starts large');
  pass('rest screen: large at the start of every workout');
}
console.log(`\n${passed} passed`);
