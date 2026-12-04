// 술의 양(화면 v0.7.4·서버 v0.0.28) 검사: node tests/alcohol-v0.0.28.cjs [diet-ai_v0.0.28.ts] [index_v0.7.4.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(process.argv[2] || path.join(root, 'diet-ai_v0.0.28.ts'), 'utf8');
const html = fs.readFileSync(process.argv[3] || path.join(root, 'index_v0.7.4.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const plain = (v) => JSON.parse(JSON.stringify(v));

const server = { console: { log() {}, error() {} }, Response, Deno: { env: { get: () => 'x' }, serve: () => {} }, createClient: () => ({}) };
vm.createContext(server);
new vm.Script(stripTypeScriptTypes(src).replace(/^import .*;$/gm, '') + '\n;Object.assign(globalThis, { parseAlcoholText, alcoholFromAi, buildAlcoholInfo, formatAlcohol });').runInContext(server);
const page = {}; vm.createContext(page);
const i = html.indexOf('    const ALCOHOL_KINDS = ['), j = html.indexOf('    // ★ v0.5.1 운동 종목 사전');
vm.runInContext(html.slice(i, j) + ';Object.assign(globalThis, { parseAlcoholText, formatAlcohol, alcoholAmountText });', page);

const f = (ctx, t) => ctx.formatAlcohol(ctx.parseAlcoholText(t));
{
  const cases = [
    ['소주 1병', '소주 1병', 1], ['소주 1병반', '소주 1.5병', 1.5], ['막걸리 1병 반. 쭈꾸미', '막걸리 1.5병', 1.1], ['소주 640ml. 방어회', '소주 640ml', 1.8],
    ['소주 640ml 1병. 전어회', '소주 1병(640ml)', 1.8], ['소주 혼자 2병', '소주 2병', 2], ['해물 등과 소주 2병(2시간)', '소주 2병', 2], ['막걸리(알콜도수 10도) 300ml', '막걸리 300ml', 0.5],
    ['화이튼와인 1잔', '와인 1잔', 0.3], ['칭타오 무알콜 맥주 350ml', '맥주 350ml(무알콜)', 0], ['맥주 두 캔이랑 소주 한 병', '맥주 2캔, 소주 1병', 1.5], ['소주 반병', '소주 0.5병', 0.5],
  ];
  for (const [t, text, bottles] of cases) {
    for (const ctx of [server, page]) { assert.equal(f(ctx, t), text, t); assert.equal(ctx.parseAlcoholText(t).sojuBottles, bottles, t + ' bottles'); }
  }
  pass('amounts read from what the user wrote (same on server and page)');
}
{
  assert.equal(server.parseAlcoholText('골뱅이 그리고 소주 각 1병과').unsure, undefined, '"각 1병" is one bottle each, so the user\'s own');
  assert.equal(server.parseAlcoholText('참치와 소주 5병을 둘이서 먹음').unsure, true, 'shared is marked');
  assert.equal(server.formatAlcohol(server.parseAlcoholText('치킨 3조각 소주 1병')), '소주 1병');
  for (const [x, y] of [['소주 1.5병, 지삼선', '소주 1.5병'], ['소주 1/3병. 만두', '소주 0.33병'], ['20도 소주 640ml', '소주 640ml'], ['소주 300미리', '소주 300ml'], ['위스키 스트래이트 1잔. 온더락 2잔', '위스키 3잔'], ['위스키 잔으로 하나', '위스키 1잔'], ['소주 2병. 탕 / 소주 2병. 탕', '소주 2병']]) assert.equal(server.formatAlcohol(server.parseAlcoholText(x)), y, x);
  assert.equal(server.parseAlcoholText('20도 소주 640ml').items[0].abv, 20);
  assert.equal(server.parseAlcoholText('삼겹살에 소주').items[0].ml, null);
  assert.equal(server.parseAlcoholText('맥주 1캔. 소주 5').items[1].unsure, '단위 없음');
  assert.equal(server.parseAlcoholText('김치찌개와 밥'), null);
  pass('unclear ones are marked, not guessed silently');
}
{
  assert.equal(server.buildAlcoholInfo(false, '소주 1병', []), null, 'only for drinking records');
  assert.equal(server.buildAlcoholInfo(true, '소주 2병', [{ kind: '소주', amount: 9, unit: '병' }]).items[0].amount, 2, 'the user’s words win over AI');
  const ai = plain(server.buildAlcoholInfo(true, '사진', [{ kind: '맥주', amount: 2, unit: '캔' }, { kind: '와인', amount: 999, unit: '병' }]));
  assert.deepEqual([ai.source, ai.items.length, ai.items[0].ml], ['ai', 1, 710], 'AI fills photos; impossible numbers dropped');
  assert.equal(server.buildAlcoholInfo(true, '사진', []), null);
  assert.ok(src.includes('"alcoholItems": [{"kind": "소주", "amount": 1, "unit": "병"}]') && src.includes('양을 알 수 없으면 빈 배열로 두고 지어내지 마세요'));
  assert.ok(/alcohol_info: alcoholInfo,( food_labels: foodLabels,)?\n    \}\)\n    \.select\(\)/.test(src) && /supplement_info: supplementInfo, alcohol_info: alcoholInfo,( food_labels: foodLabels,)?\n  \};/.test(src), 'saved on new and edited records'); // v0.0.30부터 food_labels가 뒤에 붙음
  assert.ok(src.includes('alcoholSoju: { label: "음주량(소주 환산, 양을 적은 기록만)"') && src.includes('기록된 양은 소주로 환산해 약'));
  pass('server: rules first, AI only for photos, used in summaries');
}
{
  const logs = [{ isAlcohol: true, alcoholInfo: page.parseAlcoholText('소주 1병반') }, { isAlcohol: true, alcoholInfo: null }, { isAlcohol: false }];
  assert.equal(page.alcoholAmountText(logs), ' · 소주 환산 약 1.5병');
  assert.equal(page.alcoholAmountText([{ isAlcohol: true }]), '');
  assert.ok(html.includes('alcoholInfo: row.alcohol_info || row.alcoholInfo || null') && html.includes('data-log-alcohol') && html.includes('data-month-alcohol') && html.includes('(음주량: ${formatAlcohol(l.alcoholInfo)})'));
  const sql = fs.readFileSync(path.join(root, 'alcohol_info_v0.7.4.sql'), 'utf8');
  assert.ok(sql.includes('add column if not exists alcohol_info jsonb') && fs.readFileSync(path.join(root, 'alcohol_info_v0.7.4_rollback.sql'), 'utf8').includes('drop column if exists alcohol_info'));
  pass('page shows it; DB adds one column');
}
console.log(`\n${passed} passed`);
