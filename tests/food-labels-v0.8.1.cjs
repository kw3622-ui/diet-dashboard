// v0.8.1 사진 음식 이름표·먹은 양·음식 한 줄씩, 서버 v0.0.30 이름표 만들기 검사: node tests/food-labels-v0.8.1.cjs [index_v0.8.1.html] [diet-ai_v0.0.30.ts]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.8.1.html'), 'utf8').replace(/\r\n/g, '\n');
const server = fs.readFileSync(process.argv[3] || path.join(root, 'diet-ai_v0.0.30.ts'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const plain = (v) => JSON.parse(JSON.stringify(v));

const ctx = {}; vm.createContext(ctx);
const helpers = cut(html, 'const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거');
vm.runInContext(helpers + ';Object.assign(globalThis, { foodLines, foodNamePart, syncIngredientsWithLabels, foodEatenLabel, labelCenter });', ctx);
{
  const log = { ingredients: ['치킨가스 (돈가스 소스)', '스파게티 (토마토 소스, 면)', '단무지'], foodLabels: { items: [{ name: '스파게티', eaten: 'half' }, { name: '단무지', eaten: null }] } };
  const lines = plain(ctx.foodLines(log));
  assert.deepEqual(lines.map(x => `${x.name}|${x.detail}|${x.eaten}`), ['치킨가스|돈가스 소스|null', '스파게티|토마토 소스, 면|half', '단무지||null']);
  assert.equal(ctx.foodEatenLabel('little'), '조금');
  assert.equal(ctx.foodEatenLabel(null), '');
  assert.equal(plain(ctx.foodLines({ ingredients: null })).length, 0);
  pass('food list one per line with eaten amount');
}
{
  const ing = ['치킨가스 (돈가스 소스)', '스파게티 (토마토 소스)', '단무지'];
  const out = plain(ctx.syncIngredientsWithLabels(ing, [
    { name: '돈가스', _orig: '치킨가스' },   // 이름 고침 → 그 줄이 새 이름
    { name: '스파게티', _orig: '스파게티' }, // 그대로
    { name: '피클' },                        // 새로 넣음 → 끝에
    { name: '단무지' },                      // 이미 있음 → 더하지 않음
  ]));
  assert.deepEqual(out, ['돈가스', '스파게티 (토마토 소스)', '단무지', '피클']);
  assert.deepEqual(plain(ctx.syncIngredientsWithLabels(ing, [])), ing, 'removing labels keeps the list (health tag numbers stay)');
  const c = plain(ctx.labelCenter([0, 0, 40, 40]));
  assert.ok(c.top >= 4 && c.left >= 10, 'label stays inside the photo');
  assert.ok(!/<[A-Za-z][^>]*>/.test(helpers.slice(helpers.indexOf('const FOOD_EATEN'), helpers.indexOf('const formatAlcohol'))), 'no JSX in helper region');
  pass('renaming labels keeps the food list in step');
}
{
  assert.ok(html.includes('function FoodPhotoViewer(') && html.includes('data-food-label-editor') && html.includes('data-food-label-remove') && html.includes('data-food-label-reanalyze'), 'viewer');
  assert.ok(html.includes("sb.from('logs').update({ food_labels: foodLabels, ingredients }).eq('id', log.id).eq('user_id', session.user.id)"), 'own row only, no AI on save');
  assert.ok(html.includes("foodLabels: row.food_labels || row.foodLabels || null"), 'row mapping');
  assert.ok(html.includes("isMeal ? setFoodPhoto({ id: log.id, index: i }) : setLightboxImage(src)"), 'meal photos open the viewer, others the lightbox');
  assert.ok(html.includes('data-food-lines') && html.includes('data-photo-label-count'), 'card');
  const viewer = cut(html, 'function FoodPhotoViewer(', 'function WorkoutBanner(');
  const firstReturn = viewer.indexOf('return ReactDOM.createPortal');
  assert.ok(!/use(State|Effect|Ref|Memo)\(/.test(viewer.slice(firstReturn)), 'hooks before return');
  pass('screen');
}
{
  const block = cut(server, 'const FOOD_EATEN_TEXT', 'function buildAlcoholInfo');
  const sctx = {}; vm.createContext(sctx);
  vm.runInContext(stripTypeScriptTypes(block) + ';Object.assign(globalThis, { buildFoodLabels, getFoodLabelContext });', sctx);
  const ing = ['김치찌개 (두부, 돼지고기)', '공기밥', '계란말이'];
  const labels = plain(sctx.buildFoodLabels([
    { index: 0, photo: 0, box_2d: [100, 100, 500, 600] },
    { index: 1, photo: 3, box_2d: [[520, 50, 900, 400]] },   // 감싸진 좌표, 없는 사진 번호 → 0
    { index: 2, photo: 0, box_2d: [-50, 600, 1200, 990] },   // 범위 밖 → 잘라냄
    { index: 0, photo: 0, box_2d: [110, 110, 510, 610] },    // 같은 음식·사진 → 버림
    { index: 9, name: '', box_2d: [0, 0, 100, 100] },        // 이름 없음 → 버림
    { index: 1, photo: 0, box_2d: [10, 10, 15, 15] },        // 너무 작음 → 버림
  ], ing, 1));
  assert.equal(labels.source, 'ai');
  assert.deepEqual(labels.items.map(x => `${x.name}@${x.photo}:${x.box.join(',')}`), ['김치찌개@0:100,100,500,600', '공기밥@0:520,50,900,400', '계란말이@0:0,600,1000,990']);
  assert.equal(sctx.buildFoodLabels([{ index: 0, box_2d: [1, 1, 500, 500] }], ing, 0), null, 'no photo, no labels');
  assert.equal(sctx.buildFoodLabels('x', ing, 1), null);
  assert.equal(sctx.getFoodLabelContext({ source: 'ai', items: [{ name: 'a', eaten: 'half' }] }), '', 'AI labels add nothing');
  assert.ok(sctx.getFoodLabelContext({ source: 'manual', items: [{ name: '공기밥', eaten: 'half' }, { name: '김치', eaten: null }] }).includes('- 공기밥: 반 정도 먹음'));
  pass('server builds labels from foodBoxes');
}
{
  assert.ok(server.includes('9. 사진이 함께 왔을 때만 foodBoxes를') && server.includes('10. analysis에서'), 'prompt rules');
  assert.ok(server.includes('food_labels: foodLabels,') && server.includes('alcohol_info, food_labels")'), 'insert, update, select');
  assert.ok(server.includes(': stored.food_labels?.source === "manual" ? stored.food_labels'), 'manual labels kept on edit');
  assert.ok(server.includes('+ portionContext + labelContext;'), 'eaten amounts go into re-analysis');
  pass('server wiring');
}
console.log(`\n${passed} passed`);
