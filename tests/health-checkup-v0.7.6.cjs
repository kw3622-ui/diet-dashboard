// v0.7.6 건강검진 검사: node tests/health-checkup-v0.7.6.cjs [index_v0.7.6.html]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.7.6.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const plain = (v) => JSON.parse(JSON.stringify(v));
const i = html.indexOf('    // ★ v0.7.6 건강검진:'), j = html.indexOf('    // ★ v0.5.1 운동 종목 사전', i);
const block = html.slice(i, j);
assert.ok(i > 0 && !/<[A-Za-z][^>]*>/.test(block.replace(/\/\/.*$/gm, '').replace(/'[^'\n]*'|`[^`]*`/g, '')), 'helpers have no JSX');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(block + ';Object.assign(globalThis, { CHECKUP_ITEMS, judgeCheckupItem, checkupOutOfRange, checkupSummaryLine, previousCheckupValue });', ctx);
const J = (key, value, gender = 'male') => ctx.judgeCheckupItem({ key, value }, gender);
{
  assert.deepEqual([J('glucose', 95), J('glucose', 110), J('glucose', 130)], ['normal', 'caution', 'high']);
  assert.deepEqual([J('ldl', 129), J('ldl', 145), J('ldl', 170)], ['normal', 'caution', 'high']);
  assert.deepEqual([J('hdl', 65), J('hdl', 45), J('hdl', 35)], ['normal', 'caution', 'low']);
  assert.deepEqual([J('bp_sys', 118), J('bp_sys', 133), J('bp_dia', 92)], ['normal', 'caution', 'high']);
  assert.deepEqual([J('waist', 88, 'male'), J('waist', 88, 'female')], ['normal', 'caution'], 'by sex');
  assert.deepEqual([J('ggt', 60, 'male'), J('ggt', 60, 'female')], ['normal', 'high']);
  assert.deepEqual([J('hemoglobin', 12.5, 'male'), J('hemoglobin', 12.5, 'female')], ['low', 'normal']);
  assert.deepEqual([J('urine_protein', '음성'), J('urine_protein', '약양성')], ['normal', 'caution']);
  assert.deepEqual([J('height', 173), J('ast', ''), ctx.judgeCheckupItem({ key: 'ldl', value: 100, flag: 'high' }, 'male')], [null, null, 'high'], 'no rule, empty, or the result sheet’s own flag');
  assert.ok(ctx.CHECKUP_ITEMS.length >= 19); // v0.8.4부터 BMI가 더해져 20개
  pass('flags from the national checkup reference values');
}
{
  const checkups = [
    { checkup_date: '2026-05-12', items: [{ key: 'ldl', name: 'LDL 콜레스테롤', value: 145, unit: 'mg/dL' }, { key: 'glucose', name: '공복혈당', value: 92, unit: 'mg/dL' }, { key: 'uric_acid', name: '요산', value: 7.8, unit: 'mg/dL' }] },
    { checkup_date: '2025-05-02', items: [{ key: 'ldl', name: 'LDL 콜레스테롤', value: 151, unit: 'mg/dL' }] },
  ];
  assert.deepEqual(plain(ctx.checkupOutOfRange(checkups[0], 'male')).map(x => [x.key, x.flag]), [['ldl', 'caution'], ['uric_acid', 'high']]);
  const line = ctx.checkupSummaryLine(checkups, 'male');
  assert.equal(line, '\n[최근 건강검진 2026-05-12 · 참고용] LDL 콜레스테롤 145 mg/dL 주의, 요산 7.8 mg/dL 높음 (검진 수치는 참고만 하고 진단·처방·약에 대한 조언은 하지 마세요)');
  assert.equal(ctx.checkupSummaryLine([], 'male'), '');
  assert.equal(ctx.previousCheckupValue(checkups, 0, 'ldl').value, 151);
  pass('AI gets only out-of-range items of the latest checkup, with a no-diagnosis rule');
}
{
  assert.equal(html.split('checkupSummaryLine(healthCheckups, profile?.gender)').length - 1, 3, 'daily, weekly, monthly reports');
  assert.ok(html.includes("{Array.isArray(healthCheckups) && <HealthCheckupCard"), 'hidden when the table is missing');
  assert.ok(html.includes("sb.from('health_checkups').select('*').order('checkup_date', { ascending: false }).limit(20)"));
  assert.ok(html.includes(".eq('id', id).eq('user_id', session.user.id)"), 'own rows only');
  const sql = fs.readFileSync(path.join(root, 'health_checkups_v0.7.6.sql'), 'utf8');
  for (const t of ['enable row level security', 'unique (user_id, checkup_date)', '(select auth.uid()) = user_id', 'revoke all on public.health_checkups from anon']) assert.ok(sql.includes(t), t);
  assert.ok(!/name text|birth|address|resident/i.test(sql), 'no personal identity columns');
  assert.ok(fs.readFileSync(path.join(root, '.gitignore'), 'utf8').includes('private/'), 'PDF folder kept out of GitHub');
  pass('screen, DB and private folder');
}
console.log(`\n${passed} passed`);
