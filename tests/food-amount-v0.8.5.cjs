// v0.8.5 먹은 양 직접(숫자 + 단위), 서버 v0.0.32 확인한 음식 지시 검사:
// node tests/food-amount-v0.8.5.cjs [index_v0.8.5.html] [diet-ai_v0.0.32.ts]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.8.5.html'), 'utf8').replace(/\r\n/g, '\n');
const server = fs.readFileSync(process.argv[3] || path.join(root, 'diet-ai_v0.0.32.ts'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const plain = (v) => JSON.parse(JSON.stringify(v));

const ctx = {}; vm.createContext(ctx);
const helpers = cut(html, 'const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거');
vm.runInContext(helpers + ';Object.assign(globalThis, { FOOD_AMOUNT_UNITS, parseFoodAmountNumber, cleanFoodAmount, foodAmountText, guessFoodUnit, foodLabelEatenText });', ctx);
{
  assert.equal(ctx.FOOD_AMOUNT_UNITS.length, 11);
  assert.ok(ctx.FOOD_AMOUNT_UNITS.includes('숟갈') && !ctx.FOOD_AMOUNT_UNITS.includes('입'));
  assert.equal(ctx.parseFoodAmountNumber('1.5'), 1.5);
  assert.equal(ctx.parseFoodAmountNumber('500'), 500);
  assert.equal(ctx.parseFoodAmountNumber('1,5'), 1.5);
  for (const bad of ['', '0', '2001', 'abc', '1.234', '-1', '1/2']) assert.equal(ctx.parseFoodAmountNumber(bad), null, bad);
  assert.deepEqual(plain(ctx.cleanFoodAmount({ n: '2', unit: '병' })), { n: 2, unit: '병' });
  assert.equal(ctx.cleanFoodAmount({ n: '2', unit: '박스' }), null, 'unit only from the list');
  assert.equal(ctx.foodAmountText({ n: 500, unit: 'ml' }), '500ml');
  assert.equal(ctx.foodLabelEatenText({ eaten: 'half' }), '반');
  assert.equal(ctx.foodLabelEatenText({ eaten: null, amount: { n: 2, unit: '병' } }), '2병');
  assert.equal(ctx.guessFoodUnit('카스 맥주'), '병');
  assert.equal(ctx.guessFoodUnit('아메리카노'), '잔');
  assert.equal(ctx.guessFoodUnit('우유'), 'ml');
  assert.equal(ctx.guessFoodUnit('된장찌개'), '그릇');
  assert.ok(!/<[A-Za-z][^>]*>/.test(helpers.slice(helpers.indexOf('const FOOD_EATEN'), helpers.indexOf('const formatAlcohol'))), 'no JSX in helper region');
  assert.ok(html.includes("const APP_VERSION = '0.8.5'"));
  pass('amount helpers');
}
{
  const viewer = cut(html, 'function FoodPhotoViewer(', 'function WorkoutBanner(');
  const ret = viewer.indexOf('return ReactDOM.createPortal');
  assert.ok(!/use(State|Effect|Ref|Memo)\(/.test(viewer.slice(ret)), 'hooks before return');
  assert.ok(viewer.includes('grid grid-cols-5') && viewer.includes('data-food-amount-toggle') && viewer.includes('data-food-amount-n') && viewer.includes('data-food-amount-units'), 'direct button, number box, units');
  assert.ok(viewer.includes('inputMode="decimal"'), 'number keypad');
  assert.ok(viewer.includes("eaten: cur.eaten === k ? null : k, amount: null"), 'a choice clears the amount');
  assert.ok(viewer.includes('const amount = cleanFoodAmount(x.amount);') && viewer.includes('eaten: null, amount }'), 'saved amount is cleaned, choice cleared');
  assert.ok(viewer.includes('foodLabelEatenText(x)'), 'label on the photo shows the amount');
  pass('label editor');
}
{
  const block = cut(server, 'const FOOD_EATEN_TEXT', 'function buildAlcoholInfo');
  const sctx = {}; vm.createContext(sctx);
  vm.runInContext(stripTypeScriptTypes(block) + ';Object.assign(globalThis, { sanitizeConfirmedLabels, getConfirmedFoodContext, getFoodLabelContext, sanitizeFoodAmount });', sctx);
  const c = plain(sctx.sanitizeConfirmedLabels({ items: [
    { name: '맥주', photo: 0, box: null, eaten: 'all', amount: { n: '2', unit: '병' } },
    { name: '우유', amount: { n: 9999, unit: 'ml' }, eaten: 'half' },
    { name: '김치', amount: { n: 1, unit: '입' } },
    { name: '밥' },
  ] }, 1));
  assert.deepEqual(c.items.map(x => `${x.name}:${x.eaten}:${x.amount ? x.amount.n + x.amount.unit : ''}`), ['맥주:null:2병', '우유:half:', '김치:null:', '밥:null:']);
  const text = sctx.getConfirmedFoodContext(c);
  assert.ok(text.includes('- 맥주 (먹은 양: 2병)') && text.includes('- 우유 (먹은 양: 반 정도 먹음)') && text.includes('- 밥\n'), text);
  assert.ok(text.includes('바로잡는 정보') && text.includes('기저질환·식사 시간대·최근 기록 흐름'), 'keeps the usual coaching');
  const noAmount = sctx.getConfirmedFoodContext(plain(sctx.sanitizeConfirmedLabels({ items: [{ name: '밥' }] }, 1)));
  assert.ok(noAmount.includes('기저질환·식사 시간대·최근 기록 흐름') && !noAmount.includes('한두 문장'));
  const re = sctx.getFoodLabelContext({ source: 'manual', items: [{ name: '소주', amount: { n: 1.5, unit: '병' } }, { name: '전', eaten: 'little' }] });
  assert.ok(re.includes('- 소주: 1.5병') && re.includes('- 전: 조금 먹음') && re.includes('기저질환·식사 시간대·최근 기록 흐름'), re);
  pass('server: amounts and prompt');
}
{
  assert.ok(server.includes('exerciseContext + getConfirmedFoodContext(confirmedLabels) + getCorePrinciples() + FEW_SHOT_EXAMPLE;'), 'confirmed block before core principles');
  assert.ok(server.includes('exerciseContext + labelContext + getCorePrinciples()'), 'reanalyze too');
  assert.ok(!server.includes('분량 평가 때문에 답변을 불필요하게 늘리지 마세요') && server.includes('평소의 건강 코칭을 줄이지 마세요'));
  assert.ok(server.startsWith('// v0.0.32'));
  pass('server wiring');
}
console.log(`\n${passed} passed`);
