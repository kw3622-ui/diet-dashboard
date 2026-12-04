// v0.7.9 술의 양 확인·고치기, 주간 음주 카드, 서버 v0.0.29 고친 양 유지 검사: node tests/alcohol-edit-v0.7.9.cjs [index_v0.7.9.html] [diet-ai_v0.0.29.ts]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.7.9.html'), 'utf8').replace(/\r\n/g, '\n');
const server = fs.readFileSync(process.argv[3] || path.join(root, 'diet-ai_v0.0.29.ts'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };
const plain = (v) => JSON.parse(JSON.stringify(v));
const ctx = {}; vm.createContext(ctx);
vm.runInContext(cut('const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거') + ';Object.assign(globalThis, { alcoholFromManual, alcoholRowsFromInfo, alcoholChip, dayAlcoholBottles, alcoholStepFor, parseAlcoholText });', ctx);
{
  const info = plain(ctx.alcoholFromManual([{ kind: '소주', unit: '병', amount: 2, abv: 16.5 }, { kind: '맥주', unit: '캔', amount: 0, abv: 4.5 }]));
  assert.equal(info.source, 'manual');
  assert.equal(info.items.length, 1, 'zero amount dropped');
  assert.equal(info.sojuBottles, 2);
  assert.equal(ctx.alcoholFromManual([{ kind: '소주', unit: '병', amount: 0 }]), null, 'nothing to save');
  const custom = plain(ctx.alcoholFromManual([{ kind: '소주', unit: '병', amount: 1, abv: 20 }]));
  assert.ok(custom.sojuBottles > 1, 'keeps the ABV the user wrote (20도 소주)');
  assert.equal([ctx.alcoholStepFor('병'), ctx.alcoholStepFor('잔'), ctx.alcoholStepFor('캔'), ctx.alcoholStepFor('ml')].join(), '0.5,1,1,50');
  const rows = plain(ctx.alcoholRowsFromInfo(ctx.parseAlcoholText('소주 1병반 / 맥주 500ml')));
  assert.deepEqual(rows.map(r => `${r.kind}:${r.amount}${r.unit}`), ['소주:1.5병', '맥주:500ml']);
  pass('manual amounts become the same table');
}
{
  const shared = { isAlcohol: true, alcoholInfo: plain(ctx.parseAlcoholText('소주 5병 둘이서')) };
  assert.ok(ctx.alcoholChip(shared).need && ctx.alcoholChip(shared).why === '나눠 마셨나요?', 'shared drink asks');
  assert.equal(ctx.alcoholChip({ isAlcohol: true, alcoholInfo: null }).text, '술 양 넣기');
  const fixed = { isAlcohol: true, alcoholInfo: { ...shared.alcoholInfo, source: 'manual' } };
  assert.ok(!ctx.alcoholChip(fixed).need, 'no question after the user fixed it');
  const logs = [{ date: 'd1', isAlcohol: true, alcoholInfo: plain(ctx.alcoholFromManual([{ kind: '소주', unit: '병', amount: 1 }])) },
    { date: 'd1', isAlcohol: true, alcoholInfo: plain(ctx.alcoholFromManual([{ kind: '소주', unit: '잔', amount: 7.2 }])) },
    { date: 'd2', isAlcohol: true, alcoholInfo: null }];
  assert.equal(ctx.dayAlcoholBottles(logs, 'd1'), 2);
  assert.equal(ctx.dayAlcoholBottles(logs, 'd2'), null);
  assert.equal(ctx.dayAlcoholBottles(logs, 'd3'), undefined);
  pass('card line and daily amount');
}
{
  assert.ok(html.includes('function AlcoholEditor(') && html.includes('data-alcohol-editor') && html.includes('data-alcohol-share') && html.includes('data-alcohol-not'), 'editor');
  assert.ok(html.includes("sb.from('logs').update({ alcohol_info: info, is_alcohol: isAlcohol }).eq('id', log.id).eq('user_id', session.user.id)"), 'own row only, no AI');
  assert.ok(html.includes('onClick={() => setAlcoholEditLog(log)} data-log-alcohol') && !html.includes('text-[11px] font-bold text-orange-600" data-log-alcohol'), 'tap the card line');
  assert.ok(html.includes('data-day-alcohol') && html.includes('data-week-alcohol-free'), 'weekly card');
  const helpers = cut('const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거');
  assert.ok(!/<[A-Za-z][^>]*>/.test(helpers.slice(helpers.indexOf('const alcoholStepFor'), helpers.indexOf('const formatAlcohol'))), 'no JSX in helper region');
  pass('screen');
}
{
  assert.ok(server.includes('followup_question, followup_answer, alcohol_info")'), 'reads the stored amount');
  assert.ok(server.includes('const keepManualAlcohol = unchanged && stored.alcohol_info?.source === "manual";'));
  assert.ok(server.includes('const alcoholInfo = keepManualAlcohol ? stored.alcohol_info : buildAlcoholInfo(isAlcohol, sourceText, aiData.alcoholItems);'));
  assert.ok(server.includes('const isAlcohol = Boolean(aiData.isAlcohol) || keepManualAlcohol;'));
  assert.equal(server.split('buildAlcoholInfo(isAlcohol, sourceText, aiData.alcoholItems)').length - 1, 2, 'new records unchanged');
  pass('server keeps a fixed amount when the record content is unchanged');
}
console.log(`\n${passed} passed`);
