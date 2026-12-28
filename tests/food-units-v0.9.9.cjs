// v0.9.9 먹은 양 입력(음식별 단위·−/+·국물 줄)과 서버 v0.0.37 검사:
// node tests/food-units-v0.9.9.cjs [index_v0.9.9.html] [diet-ai_v0.0.37.ts]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.9.9.html'), 'utf8').replace(/\r\n/g, '\n');
const server = fs.readFileSync(process.argv[3] || path.join(root, 'diet-ai_v0.0.37.ts'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const plain = (v) => JSON.parse(JSON.stringify(v));

const c = {}; vm.createContext(c);
vm.runInContext(cut(html, 'const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거') +
  ';Object.assign(globalThis, { FOOD_AMOUNT_UNITS, foodUnitsFor, guessFoodBroth, stepFoodAmount, switchFoodUnit, rememberFoodUnits, foodAmountText, foodLabelEatenText });', c);
{
  const first = { 쌀밥: '공기', 김치볶음밥: '공기', 참치김밥: '줄', 삼각김밥: '개', 탕수육: '개', 고기만두: '개', 만두국: '국그릇', 미역국: '국그릇', 김치찌개: '국그릇',
    순대국밥: '큰그릇', 라면: '큰그릇', 갈비탕: '큰그릇', 비빔밥: '큰그릇', 비빔냉면: '큰그릇', 삼겹살: '인분', 불고기: '인분', 고등어구이: '조각', 배추김치: '접시', 콩나물: '접시', 시금치나물: '접시',
    치즈케이크: '조각', 김치전: '조각', 사과: '개', 사과주스: '컵', '소주(참이슬)': '병', 맥주: '병', 아메리카노: '잔', 물: '컵', 떡볶이: '접시' };
  for (const [name, unit] of Object.entries(first)) assert.equal(c.foodUnitsFor(name)[0], unit, name);
  assert.deepEqual(plain(c.foodUnitsFor('막걸리')), ['병', '잔', 'ml', '캔']);
  assert.equal(c.foodUnitsFor('이름모를것').length, 0, 'unknown food shows every unit');
  for (const list of Object.keys(first).map(n => c.foodUnitsFor(n))) for (const u of list) assert.ok(c.FOOD_AMOUNT_UNITS.includes(u) && u !== '그릇', u);
  pass('units by kind of food');
}
{
  for (const n of ['순대국밥', '된장국', '라면', '물냉면', '김치찌개(돼지고기)', '감자탕', '청국장']) assert.equal(c.guessFoodBroth(n), true, n);
  for (const n of ['탕수육', '비빔국수', '볶음우동', '짜장면', '쌀밥', '사탕', '떡볶이']) assert.equal(c.guessFoodBroth(n), false, n);
  pass('which foods have broth');
}
{
  assert.deepEqual(plain(c.stepFoodAmount(null, '개', 1)), { n: 1, unit: '개' });
  assert.deepEqual(plain(c.stepFoodAmount({ n: 1, unit: '공기' }, '공기', -1)), { n: 0.5, unit: '공기' });
  assert.equal(c.stepFoodAmount({ n: 0.5, unit: '공기' }, '공기', -1), null);
  assert.deepEqual(plain(c.stepFoodAmount({ n: '100', unit: 'ml' }, 'ml', 1)), { n: 150, unit: 'ml' });
  assert.deepEqual(plain(c.switchFoodUnit({ n: 3, unit: '개' }, '접시')), { n: 3, unit: '접시' });
  assert.deepEqual(plain(c.switchFoodUnit({ n: 2, unit: '병' }, 'ml')), { n: 100, unit: 'ml' });
  const mem = c.rememberFoodUnits({}, [{ name: '탕수육', amount: { n: 1, unit: '접시' } }, { name: '밥', eaten: 'all' }]);
  assert.deepEqual(plain(mem), { 탕수육: '접시' });
  assert.deepEqual(plain(c.foodUnitsFor('탕수육', mem)), ['접시', '개', '조각']);
  pass('plus/minus, unit change, memory');
}
{
  assert.equal(c.foodAmountText({ n: 1, unit: '큰그릇' }), '큰 그릇 1개');
  assert.equal(c.foodAmountText({ n: 2, unit: '그릇' }), '2그릇', 'old records unchanged');
  assert.equal(c.foodLabelEatenText({ eaten: 'all', broth: 'none' }), '다 먹음 · 국물 안 먹음');
  assert.equal(c.foodLabelEatenText({ eaten: 'little' }), '조금');
  for (const mark of ['data-food-amount-plus', 'data-food-amount-minus', 'data-food-units-more', 'data-food-broth ', 'data-food-broth-on', 'data-food-broth-off', 'data-food-label-next']) assert.ok(html.includes(mark) || html.includes(mark.trim() + '>'), mark);
  pass('texts and screen parts');
}
{
  const s = { console, Response, setTimeout, Deno: { env: { get: () => 'k' }, serve: () => {} }, createClient: () => ({}) }; vm.createContext(s);
  new vm.Script(stripTypeScriptTypes(server).replace(/^import .*;$/gm, '') + '\n;Object.assign(globalThis, { FOOD_AMOUNT_UNITS, sanitizeConfirmedLabels, getConfirmedFoodContext, getFoodLabelContext });').runInContext(s);
  assert.deepEqual(plain(s.FOOD_AMOUNT_UNITS), plain(c.FOOD_AMOUNT_UNITS), 'same unit list on both sides');
  const labels = s.sanitizeConfirmedLabels({ items: [
    { name: '순대국밥', photo: 0, eaten: 'all', broth: 'none' }, { name: '미역국', photo: 0, amount: { n: 1, unit: '국그릇' }, broth: 'toString' },
    { name: '탕수육', photo: 0, amount: { n: 1, unit: '접시' } }, { name: '라면', photo: 0, broth: 'little' },
  ] }, 1);
  assert.deepEqual(plain(labels.items.map(x => x.broth ?? null)), ['none', null, null, 'little']);
  const text = s.getConfirmedFoodContext(labels);
  assert.ok(text.includes('- 순대국밥 (먹은 양: 건더기 다 먹음, 국물 안 먹음)') && text.includes('- 미역국 (먹은 양: 국그릇 1개)') && text.includes('- 탕수육 (먹은 양: 1접시)') && text.includes('- 라면 (먹은 양: 국물 조금 먹음)'), text);
  assert.ok(text.includes('g이나 ml로 바꾸지 마세요') && text.includes('짜게 먹었다고 하지 마세요'));
  assert.ok(s.getFoodLabelContext(labels).includes('- 순대국밥: 건더기 다 먹음, 국물 안 먹음'));
  const old = s.getConfirmedFoodContext(s.sanitizeConfirmedLabels({ items: [{ name: '밥', eaten: 'half' }] }, 1));
  assert.ok(old.includes('- 밥 (먹은 양: ½ 먹음)') && !old.includes('국물이 적힌') && !old.includes('밥그릇'), 'old labels: same text as before');
  const shared = s.getConfirmedFoodContext(s.sanitizeConfirmedLabels({ people: 2, items: [{ name: '전골', eaten: 'all', broth: 'half', shared: true }] }, 1));
  assert.ok(shared.includes('나눠 먹음, 내 몫 기준 건더기 다 먹음, 국물 절반 먹음'), shared);
  pass('server keeps units and broth and explains them');
}
console.log(`\n${passed} passed`);
