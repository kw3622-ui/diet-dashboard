// v0.8.2 새 식사 사진 평가 전 음식 확인, 카드 음식 목록 예전 모양, 아래 팝업 고치기 창, 서버 v0.0.31 검사:
// node tests/food-confirm-v0.8.2.cjs [index_v0.8.2.html] [diet-ai_v0.0.31.ts]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.8.2.html'), 'utf8').replace(/\r\n/g, '\n');
const server = fs.readFileSync(process.argv[3] || path.join(root, 'diet-ai_v0.0.31.ts'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };
const plain = (v) => JSON.parse(JSON.stringify(v));

const ctx = {}; vm.createContext(ctx);
const helpers = cut(html, 'const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거');
vm.runInContext(helpers + ';Object.assign(globalThis, { canConfirmFoods, syncIngredientsWithLabels });', ctx);
{
  const e = (over = {}, pay = {}) => ({ isEdit: false, finalCategory: '점심식사', ...over, payload: { type: 'image', base64Images: ['data:image/jpeg;base64,AA'], category: '점심식사', ...pay } });
  assert.equal(ctx.canConfirmFoods(e()), true, 'new meal photo');
  assert.equal(ctx.canConfirmFoods(e({ isEdit: true })), false, 'edits go straight');
  assert.equal(ctx.canConfirmFoods(e({}, { type: 'text' })), false, 'text');
  assert.equal(ctx.canConfirmFoods(e({}, { base64Images: [] })), false, 'photos dropped');
  assert.equal(ctx.canConfirmFoods(e({ finalCategory: '운동' })), false, 'exercise');
  assert.equal(ctx.canConfirmFoods(e({ finalCategory: '건강식품' })), false, 'supplement');
  assert.equal(ctx.canConfirmFoods(e({}, { confirmedLabels: { items: [] } })), false, 'already confirmed');
  // 위치 없는 이름표(예전 사진에서 이름만 고침)도 음식 목록을 맞춘다
  assert.deepEqual(plain(ctx.syncIngredientsWithLabels(['굴 (생굴)', '초장'], [{ name: '생굴', _orig: '굴', box: null }])), ['생굴', '초장']);
  assert.ok(!/<[A-Za-z][^>]*>/.test(helpers.slice(helpers.indexOf('const FOOD_EATEN'), helpers.indexOf('const formatAlcohol'))), 'no JSX in helper region');
  pass('which entries are checked before the comment');
}
{
  const viewer = cut(html, 'function FoodPhotoViewer(', 'function WorkoutBanner(');
  const ret = viewer.indexOf('return ReactDOM.createPortal');
  assert.ok(!/use(State|Effect|Ref|Memo)\(/.test(viewer.slice(ret)), 'hooks before return');
  assert.ok(!viewer.includes('autoFocus'), 'keyboard only when the name box is tapped');
  assert.ok(viewer.includes("style={{ bottom: kb,") && viewer.includes('window.innerHeight - vv.height - vv.offsetTop'), 'popup sits above the keyboard');
  assert.ok(viewer.includes('const [photoMaxH] = useState(') && viewer.includes('style={{ maxHeight: photoMaxH }}'), 'photo size fixed');
  assert.ok(viewer.includes('guardRef.current = performance.now() + 400') && viewer.includes('onClickCapture={guardClick}'), 'taps blocked while the keyboard moves');
  assert.ok(viewer.includes('translateY(${shift}px)'), 'chosen food moved above the popup');
  assert.ok(viewer.includes('data-food-confirm') && viewer.includes('data-food-skip') && viewer.includes('평가 미루고 닫기'), 'confirm mode');
  pass('photo window');
}
{
  assert.ok(html.includes("if (canConfirmFoods(entry)) startFoodConfirm(entry); else submitEntry(entry);"), 'upload and retry');
  assert.equal(html.split('if (canConfirmFoods(entry)) startFoodConfirm(entry); else submitEntry(entry);').length - 1, 2);
  assert.ok(html.includes("callAI('detectFoods', { base64Images: p.base64Images, memo: p.memo || '', naturalText: p.naturalText || '' }"), 'no disease or name sent');
  assert.ok(html.includes("if (!items.length) { setFoodConfirm(null); submitEntry(entry); return; }"), 'nothing found or failed: comment as before');
  assert.ok(html.includes("confirmedLabels: items.length ? { version: 1, items } : null"));
  assert.ok(html.includes('data-food-names') && !html.includes('data-food-lines'), 'card food list back to one line');
  const card = cut(html, 'data-food-names', '</p>');
  assert.ok(card.includes("{i > 0 && ' | '}") && card.includes('setFoodPhoto({ id: log.id, index: label?.photo || 0, name })'), 'tap a food name');
  pass('screen flow');
}
{
  const block = cut(server, 'const FOOD_EATEN_TEXT', 'function buildAlcoholInfo');
  const sctx = {}; vm.createContext(sctx);
  vm.runInContext(stripTypeScriptTypes(block) + ';Object.assign(globalThis, { sanitizeConfirmedLabels, getConfirmedFoodContext, buildFoodLabels });', sctx);
  const c = plain(sctx.sanitizeConfirmedLabels({ items: [
    { name: ' 생굴 ', photo: 0, box: [100, 100, 400, 500], eaten: 'half' },
    { name: '초장', photo: 7, box: [1, 2, 3], eaten: 'lots' },
    { name: '', box: [0, 0, 10, 10] },
  ] }, 1));
  assert.equal(c.source, 'manual');
  assert.deepEqual(c.items.map(x => `${x.name}@${x.photo}:${x.box}:${x.eaten}`), ['생굴@0:100,100,400,500:half', '초장@0:null:null']);
  assert.equal(sctx.sanitizeConfirmedLabels({ items: [] }, 1), null);
  const text = sctx.getConfirmedFoodContext(c);
  assert.ok(text.includes('- 생굴 (반 정도 먹음)') && text.includes('- 초장') && text.includes('먹은 양을 기준으로'));
  const found = plain(sctx.buildFoodLabels([{ name: '생굴', photo: 0, box_2d: [10, 10, 500, 500] }], [], 1));
  assert.equal(found.items[0].name, '생굴', 'detectFoods names come from name');
  pass('server: confirmed foods');
}
{
  const det = cut(server, 'async function handleDetectFoods(', '\n}\n');
  assert.ok(!/disease|healthProfile|getToneContext|getTodayContextStr|supabase/.test(det), 'detect sends only photos and memo, stores nothing');
  assert.ok(server.includes('case "detectFoods": result = await handleDetectFoods(inputPayload || {}); break;'));
  assert.ok(server.includes('const foodLabels = confirmedLabels || (isFoodPhoto ? buildFoodLabels(aiData.foodBoxes, safeIngredients, dataOnlyArr.length) : null);'));
  assert.ok(server.includes('FEW_SHOT_EXAMPLE + getConfirmedFoodContext(confirmedLabels);'));
  pass('server wiring');
}
console.log(`\n${passed} passed`);
