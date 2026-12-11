// v0.8.6 먹은 양 ¼ 단위·함께 먹은 사람, 서버 v0.0.33 검사:
// node tests/food-share-v0.8.6.cjs [index_v0.8.6.html] [diet-ai_v0.0.33.ts]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.8.6.html'), 'utf8').replace(/\r\n/g, '\n');
const server = fs.readFileSync(process.argv[3] || path.join(root, 'diet-ai_v0.0.33.ts'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const plain = (v) => JSON.parse(JSON.stringify(v));

const ctx = {}; vm.createContext(ctx);
const helpers = cut(html, 'const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거');
vm.runInContext(helpers + ';Object.assign(globalThis, { FOOD_EATEN, foodEatenLabel, foodLabelEatenText, cleanFoodPeople });', ctx);
{
  assert.deepEqual(plain(ctx.FOOD_EATEN.map(x => x[0])), ['none', 'quarter', 'half', 'three', 'all']);
  assert.equal(ctx.foodLabelEatenText({ eaten: 'three' }), '¾');
  assert.equal(ctx.foodLabelEatenText({ eaten: 'all' }), '다 먹음');
  assert.equal(ctx.foodLabelEatenText({ eaten: 'little' }), '조금', 'old records still show');
  assert.equal(ctx.foodLabelEatenText({ eaten: 'half', amount: { n: 2, unit: '병' } }), '2병');
  assert.equal(ctx.cleanFoodPeople(3), 3);
  for (const bad of [1, 0, 5, '2.5', null, undefined]) assert.equal(ctx.cleanFoodPeople(bad), 1, String(bad));
  assert.ok(!/<[A-Za-z][^>]*>/.test(helpers.slice(helpers.indexOf('const FOOD_EATEN'), helpers.indexOf('const formatAlcohol'))), 'no JSX in helper region');
  assert.ok(html.includes("const APP_VERSION = '0.8.6'"));
  pass('helpers');
}
{
  const viewer = cut(html, 'function FoodPhotoViewer(', 'function WorkoutBanner(');
  const ret = viewer.indexOf('return ReactDOM.createPortal');
  assert.ok(!/use(State|Effect|Ref|Memo)\(/.test(viewer.slice(ret)), 'hooks before return');
  assert.ok(viewer.includes('grid grid-cols-6') && viewer.includes('data-food-people') && viewer.includes('사진 속 전체 중 내가 먹은 만큼'));
  assert.ok(viewer.includes('kept, people);') && viewer.includes('x), people); };'), 'people go to save and confirm');
  assert.ok(html.includes('initialPeople={fl.foodLabels?.people}') && html.includes('saveFoodLabels(fl, items, withOrig, people)'));
  assert.equal(html.split('...(p > 1 ? { people: p } : {})').length - 1, 2, 'saved and sent only when 2 or more');
  pass('screen wiring');
}
{
  const block = cut(server, 'const FOOD_EATEN_TEXT', 'function buildAlcoholInfo');
  const sctx = {}; vm.createContext(sctx);
  vm.runInContext(stripTypeScriptTypes(block) + ';Object.assign(globalThis, { sanitizeConfirmedLabels, getConfirmedFoodContext, getFoodLabelContext });', sctx);
  const c = plain(sctx.sanitizeConfirmedLabels({ people: 4, items: [{ name: '김치찌개', eaten: 'quarter' }, { name: '공깃밥', eaten: 'all' }, { name: '전' }] }, 1));
  assert.equal(c.people, 4);
  assert.deepEqual(c.items.map(x => x.eaten), ['quarter', 'all', null]);
  const t = sctx.getConfirmedFoodContext(c);
  assert.ok(t.includes('- 김치찌개 (먹은 양: ¼ 먹음)') && t.includes('함께 먹은 사람: 4명 이상') && t.includes('사람 수로 나눈 몫'), t);
  assert.equal(plain(sctx.sanitizeConfirmedLabels({ people: 1, items: [{ name: '밥' }] }, 1)).people, undefined);
  assert.equal(plain(sctx.sanitizeConfirmedLabels({ people: 9, items: [{ name: '밥' }] }, 1)).people, undefined);
  assert.ok(!sctx.getConfirmedFoodContext({ items: [{ name: '밥' }] }).includes('함께 먹은 사람'));
  const re = sctx.getFoodLabelContext({ source: 'manual', people: 2, items: [{ name: '삼겹살' }] });
  assert.ok(re.includes('함께 먹은 사람: 2명'), 'reanalyze with people only');
  assert.ok(sctx.getFoodLabelContext({ source: 'manual', items: [{ name: '전', eaten: 'little' }] }).includes('조금 먹음'), 'old little');
  assert.ok(server.startsWith('// v0.0.33'));
  pass('server');
}
console.log(`\n${passed} passed`);
