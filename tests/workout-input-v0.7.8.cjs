// v0.7.8 운동 숫자 입력(전체 선택·완료·키보드 잠금·숨기기)과 기구별 무게 단위 검사: node tests/workout-input-v0.7.8.cjs [index_v0.7.8.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync(process.argv[2] || path.resolve(__dirname, '..', 'index_v0.7.8.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };
{
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(cut('const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거') + ';Object.assign(globalThis, { weightEditStep, nextWeightStep });', ctx);
  const s = (equipment, location, custom) => ctx.weightEditStep({ key: 'k', equipment }, location, custom);
  assert.equal([s('machine'), s('cable'), s('barbell'), s('dumbbell', 'company'), s('dumbbell', 'apartment'), s('kettlebell')].join(), '5,5,2.5,2,1,4', 'same as the recommendation step');
  assert.equal(s('machine', 'company', { k: 2.5 }), 2.5, 'own step per exercise');
  assert.equal(s('machine', 'company', { k: 7 }), 5, 'odd saved value ignored');
  assert.equal([1, 2, 2.5, 5, 4].map(ctx.nextWeightStep).join(), '2,2.5,5,1,1', 'cycles 1 → 2 → 2.5 → 5 → 1');
  pass('weight step follows the equipment and can be changed per exercise');
}
const ws = cut('    function WorkoutSession(', '      const itemTitle');
{
  assert.ok(ws.includes("localStorage.getItem('workoutWeightSteps')") && ws.includes("localStorage.setItem('workoutWeightSteps'"), 'remembered on this device');
  assert.ok(html.includes("stepper('무게', st.weight, stepOf(item), 'kg', v => updateSet(idx, j, { weight: v }), () => cycleWeightStep(item))") && ws.includes('data-weight-step-toggle'), 'unit button on the weight row');
  assert.ok(html.includes("{hasWeight && cell('무게', 'weight', stepOf(item), 'kg')}"), 'rest screen uses the same step');
  pass('unit button');
}
{
  assert.equal(html.split('enterKeyHint="done" data-workout-num').length - 1, 2, 'set and cardio inputs');
  assert.ok(ws.includes('el.select()') && ws.includes("e.key === 'Enter'") && ws.includes('e.target.blur()'), 'select all, done closes');
  assert.ok(ws.includes('guardUntil = performance.now() + 400') && ws.includes("closest?.('[data-workout-run] button')") && ws.includes("addEventListener('click', onClick, true)"), 'buttons locked while the keyboard moves');
  assert.ok(ws.includes("scrollIntoView({ block: 'center'") && ws.includes("vv?.addEventListener('resize', onResize)"), 'input to the center');
  assert.ok(html.includes('body.kb-open [data-kb-hide] { display: none !important; }') && html.split('data-kb-hide').length - 1 >= 4, 'nav, + and small rest bar hidden');
  const hooks = ws.slice(0, ws.indexOf('      return ('));
  assert.ok(!/\bif \([^)]*\) \{[^}]*use(State|Effect|Ref)\(/.test(hooks), 'hooks not inside if');
  pass('number inputs and keyboard');
}
console.log(`\n${passed} passed`);
