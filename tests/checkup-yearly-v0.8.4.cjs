// v0.8.4 건강검진 해마다 보기 검사: node tests/checkup-yearly-v0.8.4.cjs [index_v0.8.4.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const file = process.argv[2] || path.join(root, 'index_v0.8.4.html');
const html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };

const ctx = {}; vm.createContext(ctx);
vm.runInContext(cut('const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거') + ';Object.assign(globalThis, { judgeCheckupItem, judgeByRef, buildCheckupTable, checkupAnyDef, CHECKUP_MORE_ITEMS, CHECKUP_ITEMS, checkupRefInfo });', ctx);

{
  // 판정 순서: 결과지 판정 → 앱 기준 → 결과지 참고치
  assert.equal(ctx.judgeCheckupItem({ key: 'glucose', value: 108 }, 'male'), 'caution');
  assert.equal(ctx.judgeCheckupItem({ key: 'glucose', value: 108, flag: 'high' }, 'male'), 'high');
  assert.equal(ctx.judgeCheckupItem({ key: 'bil_total', value: 2.1 }, 'male'), 'high', 'catalogue ref');
  assert.equal(ctx.judgeCheckupItem({ key: 'alp', value: 37 }, 'male'), 'low');
  assert.equal(ctx.judgeCheckupItem({ key: 'alp', value: 60 }, 'male'), 'normal');
  assert.equal(ctx.judgeCheckupItem({ key: 'extra_0', name: '무엇', value: 5, ref: '1~3' }, 'male'), 'high', 'own ref');
  assert.equal(ctx.judgeCheckupItem({ key: 'hbs_ag', value: '음성' }, 'male'), 'normal');
  assert.equal(ctx.judgeCheckupItem({ key: 'extra_0', name: '무엇', value: 5 }, 'male'), null);
  assert.equal(ctx.judgeCheckupItem({ key: 'bmi', value: 25.4 }, 'male'), 'caution');
  const keys = [...ctx.CHECKUP_ITEMS, ...ctx.CHECKUP_MORE_ITEMS].map(d => d.key);
  assert.equal(new Set(keys).size, keys.length, 'keys unique');
  pass('judge order and catalogue');
}
{
  const checkups = [
    { checkup_date: '2024-06-12', note: '최근', items: [{ key: 'glucose', value: 108 }, { key: 'ldl', value: 94 }, { key: 'bil_total', value: 2.1 }, { key: 'extra_3', name: '내 항목', value: 1 }] },
    { checkup_date: '2023-08-03', note: '', items: [{ key: 'glucose', value: 116 }] },
    { checkup_date: '2022-05-23', note: '22 소견', items: [{ key: 'glucose', value: 118 }, { key: 'ldl', value: 104 }, { key: 'uric_acid', value: 8.3 }] },
    { checkup_date: '2021-06-24', note: '', items: [{ key: 'glucose', value: 101 }, { key: 'urine_protein', value: '약양성' }] },
  ];
  const t = ctx.buildCheckupTable(checkups, 'male', false);
  assert.deepEqual([...t.dates], ['2021-06-24', '2022-05-23', '2023-08-03', '2024-06-12'], 'old → new');
  const row = (id) => t.groups.flatMap(g => g.rows).find(r => r.id === id);
  const g = row('glucose');
  assert.deepEqual([...g.cells.map(c => c.diff || '')], ['', '▲17', '▼2', '▼8']);
  assert.equal(g.cells[3].flag, 'caution');
  const l = row('ldl');
  assert.equal(l.cells[0], null); assert.equal(l.cells[2], null);
  assert.equal(l.cells[3].diff, '▼10'); assert.equal(l.cells[3].since, '22', 'skipped year is named');
  assert.equal(row('uric_acid'), undefined, 'only latest items by default');
  assert.equal(t.hidden, 2);
  assert.ok(row('name:내 항목'), 'free items by name');
  assert.deepEqual([...t.groups.map(x => x.group)], ['혈당', '지질', '간', '기타']);
  const all = ctx.buildCheckupTable(checkups, 'male', true);
  const u = all.groups.flatMap(x => x.rows).find(r => r.id === 'uric_acid');
  assert.equal(u.cells[1].flag, 'high');
  assert.equal(all.hidden, 0);
  assert.equal(ctx.buildCheckupTable([], 'male', false).dates.length, 0);
  pass('yearly table');
}
{
  const card = cut('function CheckupYearTable(', '// ★ v0.5.4 헬스 기록 도우미');
  assert.ok(card.includes('data-checkup-yearly-toggle') && card.includes('<CheckupYearTable checkups={checkups} gender={gender} />'), 'toggle');
  assert.ok(card.includes("o.value === it.value") && card.includes('orig: { ...it'), 'edit keeps pdf keys, refs and flags');
  const helpers = cut('const formatExerciseSet = (s) => {', '// ★ v0.3.8 항목별 근거');
  assert.ok(!/<[A-Za-z][^>]*>/.test(helpers.slice(helpers.indexOf('const CHECKUP_MORE_ITEMS'), helpers.indexOf('// ★ v0.5.1'))), 'no JSX in helpers');
  const ver = (html.match(/const APP_VERSION = '0\.8\.(\d+)'/) || [])[1];
  assert.ok(Number(ver) >= 4, 'APP_VERSION 0.8.4 or later');
  pass('screen wiring');
}
{
  const cs = [{ checkup_date: '2024-06-12', items: [{ key: 'bil_total', value: 2.1, ref: '0.2~1.3' }] }, { checkup_date: '2022-05-23', items: [{ key: 'bil_total', value: 1.1, ref: '0.2~1.2' }] }];
  assert.deepEqual({ ...ctx.checkupRefInfo('bil_total', cs, 'male') }, { text: '0.2~1.3', source: '2024 결과지' }, 'latest slip first');
  assert.deepEqual({ ...ctx.checkupRefInfo('alp', [], 'male') }, { text: '40~150', source: '결과지' });
  assert.deepEqual({ ...ctx.checkupRefInfo('glucose', [], 'male') }, { text: '100 미만', source: '공단 기준' });
  assert.equal(ctx.checkupRefInfo('ggt', [], 'female').text, '35 이하');
  assert.equal(ctx.checkupRefInfo('height', [], 'male'), null);
  const card = cut('function CheckupYearTable(', '// ★ v0.5.4 헬스 기록 도우미');
  assert.ok(card.includes('data-checkup-ref>') && card.includes('data-checkup-ref-toggle') && card.includes('data-checkup-ref-row') && card.includes('table-fixed'), 'list shows ranges, table opens one with ⓘ');
  pass('reference ranges');
}
console.log(`\n${passed} passed`);
