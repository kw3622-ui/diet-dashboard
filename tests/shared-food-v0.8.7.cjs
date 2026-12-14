// v0.8.7 종목 더 넣기 검색·부위별, 평가 칸 뺀 종목 막기, 이름표 혼자/나눠 먹음 + 서버 v0.0.34 검사:
// node tests/shared-food-v0.8.7.cjs [index_v0.8.7.html] [diet-ai_v0.0.34.ts]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.8.7.html'), 'utf8').replace(/\r\n/g, '\n');
const server = fs.readFileSync(process.argv[3] || path.join(root, 'diet-ai_v0.0.34.ts'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const plain = (v) => JSON.parse(JSON.stringify(v));

const ctx = {}; vm.createContext(ctx);
const helpers = cut(html, 'const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거');
vm.runInContext(helpers + ';Object.assign(globalThis, { guessFoodShared, foodIsShared, foodPeopleText });', ctx);
{
  for (const n of ['소고기 전골', '김치찌개', '삼겹살', '해물파전', '치킨']) assert.equal(ctx.guessFoodShared(n), true, n);
  for (const n of ['공깃밥', '맥주', '샐러드', '아메리카노']) assert.equal(ctx.guessFoodShared(n), false, n);
  assert.equal(ctx.foodIsShared({ name: '전골', shared: false }), false, 'user choice wins');
  assert.equal(ctx.foodPeopleText(4), '4명 이상');
  assert.ok(!/<[A-Za-z][^>]*>/.test(helpers.slice(helpers.indexOf('const FOOD_EATEN'), helpers.indexOf('const formatAlcohol'))), 'no JSX in helper region');
  assert.ok(html.includes("const APP_VERSION = '0.8.7'"));
  pass('shared helpers');
}
{
  const viewer = cut(html, 'function FoodPhotoViewer(', 'function WorkoutBanner(');
  const ret = viewer.indexOf('return ReactDOM.createPortal');
  assert.ok(!/use(State|Effect|Ref|Memo)\(/.test(viewer.slice(ret)), 'hooks before return');
  assert.ok(viewer.includes('data-food-shared') && viewer.includes("people > 1 && foodIsShared(x) ? ' 👥' : ''"), 'toggle in popup, icon on photo');
  assert.ok(viewer.includes('내 몫(${foodPeopleText(people)} 중 1인분) 중 먹은 만큼'));
  assert.equal(viewer.split('=> withShared(x))').length - 1, 2, 'save and confirm');
  pass('food photo popup');
}
{
  const ws = html.slice(html.indexOf('function WorkoutSession('));
  assert.ok(ws.indexOf('const [recoAddQuery') > 0 && ws.indexOf('const [recoAddQuery') < ws.indexOf('data-reco-add'), 'hooks at top');
  assert.ok(ws.includes('data-reco-add-search') && ws.includes('data-reco-add-parts') && ws.includes("searchExerciseLibrary(library, recoAddQuery, exclude)"), 'search and parts from whole library');
  assert.ok(ws.includes("label: '그 밖의 종목', keys:"), 'place first, then others');
  assert.ok(ws.includes('!it.effort && !gone.has(it.key)'), 'removed items not rated');
  pass('workout');
}
{
  const block = cut(server, 'const FOOD_EATEN_TEXT', 'function buildAlcoholInfo');
  const sctx = {}; vm.createContext(sctx);
  vm.runInContext(stripTypeScriptTypes(block) + ';Object.assign(globalThis, { sanitizeConfirmedLabels, getConfirmedFoodContext, getFoodLabelContext });', sctx);
  const c = plain(sctx.sanitizeConfirmedLabels({ people: 4, items: [{ name: '전골', eaten: 'all', shared: true }, { name: '공깃밥', eaten: 'all', shared: false }, { name: '김치', shared: true }] }, 1));
  assert.deepEqual(c.items.map(x => x.shared), [true, false, true]);
  const t = sctx.getConfirmedFoodContext(c);
  assert.ok(t.includes('- 전골 (나눠 먹음, 내 몫 기준 다 먹음)') && t.includes('- 공깃밥 (혼자 먹음, 다 먹음)') && t.includes('- 김치 (나눠 먹음)'), t);
  assert.ok(t.includes('내 몫(1인분) 기준') && !t.includes('사진 속 전체 중 이 사용자가'), 'new meaning');
  const old = sctx.getConfirmedFoodContext(plain(sctx.sanitizeConfirmedLabels({ people: 2, items: [{ name: '전골', eaten: 'quarter' }] }, 1)));
  assert.ok(old.includes('- 전골 (먹은 양: ¼ 먹음)') && old.includes('사진 속 전체 중 이 사용자가'), 'old labels keep old meaning');
  const solo = plain(sctx.sanitizeConfirmedLabels({ items: [{ name: '밥', shared: true }] }, 1));
  assert.equal(solo.items[0].shared, undefined, 'one person: no shared');
  const re = sctx.getFoodLabelContext({ source: 'manual', people: 3, items: [{ name: '전골', shared: true, eaten: 'half' }, { name: '밥', shared: false }] });
  assert.ok(re.includes('- 전골: 나눠 먹음, 내 몫 기준 ½ 먹음') && re.includes('- 밥: 혼자 먹음') && re.includes('함께 먹은 사람: 3명'), re);
  assert.ok(server.startsWith('// v0.0.34'));
  pass('server');
}
console.log(`\n${passed} passed`);
