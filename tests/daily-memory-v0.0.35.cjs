// diet-ai v0.0.35 하루 평가의 기억 검사: node tests/daily-memory-v0.0.35.cjs [diet-ai_v0.0.35.ts]
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');

const src = fs.readFileSync(process.argv[2] || path.resolve(__dirname, '..', 'diet-ai_v0.0.35.ts'), 'utf8');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };

// 조건(eq·gte·lte)을 실제로 걸러 주는 작은 가짜 DB
function fakeDb(tables, saved, failing = []) {
  return { from: (table) => {
    let rows = [...(tables[table] || [])];
    const res = () => failing.includes(table) ? { data: null, error: { message: 'x' } } : { data: rows, error: null };
    const q = {
      select: () => q, order: () => q, limit: () => q, not: () => q, is: () => q,
      eq: (k, v) => { rows = rows.filter(r => r[k] === v); return q; },
      gte: (k, v) => { rows = rows.filter(r => r[k] >= v); return q; },
      lte: (k, v) => { rows = rows.filter(r => r[k] <= v); return q; },
      in: (k, v) => { rows = rows.filter(r => v.includes(r[k])); return q; },
      maybeSingle: async () => ({ data: rows[0] || null, error: null }),
      upsert: async (row) => { saved.push({ table, row }); return { error: null }; },
      then: (ok) => ok(res()),
    };
    return q;
  } };
}

(async () => {
  const prompts = [];
  const server = {
    console, Response, setTimeout: (fn) => fn(),
    Deno: { env: { get: () => 'test-key' }, serve: () => {} }, createClient: () => ({}),
    fetch: async (url, init) => {
      prompts.push(JSON.parse(init.body).contents[0].parts[0].text);
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"grade":"B","comment":"새 평가"}' }] } }] }), { status: 200 });
    },
  };
  vm.createContext(server);
  new vm.Script(stripTypeScriptTypes(src).replace(/^import .*;$/gm, '') + '\n;Object.assign(globalThis, { handleDailyReport });').runInContext(server);

  const log = (log_date, log_time, category, extra = {}) => ({ id: log_date + log_time, user_id: 'u', log_date, log_time, category, food_name: '', ingredients: [], raw_input: {}, is_alcohol: false, ...extra });
  const report = (report_date, comment, user_id = 'u') => ({ user_id, report_date, grade: 'B', comment });
  const tables = {
    daily_reports: [
      report('2026-12-15', '여드레 전 글'), report('2026-12-16', '이레 전 글'), report('2026-12-21', '저녁을 당겨\n봅시다'),
      report('2026-12-23', '오늘 전에 쓴 글'), report('2026-12-22', '남의 글', 'other'),
    ],
    logs: [
      log('2026-12-21', '21:10:00', '저녁식사'), log('2026-12-21', '19:00:00', '운동', { ingredients: ['가슴 운동(50분)'] }),
      log('2026-12-21', '07:20:00', '생체기록', { raw_input: { biometrics: { bp_sys: '134', bp_dia: '88', sugar: 112, weight: 70.2 } } }),
      log('2026-12-20', '23:00:00', '야식', { is_alcohol: true }),
      log('2026-12-23', '07:00:00', '생체기록', { raw_input: { biometrics: { sugar: 199 } } }),
    ],
  };
  const saved = [];
  const out = await server.handleDailyReport(fakeDb(tables, saved), 'u', { date: '2026-12-23', summaryData: '[08:00] 밥' });
  const p = prompts[0];
  assert.ok(p.includes('- 12-21(월): 저녁을 당겨 봅시다') && p.includes('- 12-16(수): 이레 전 글'));
  assert.ok(!p.includes('여드레 전 글') && !p.includes('오늘 전에 쓴 글') && !p.includes('남의 글'));
  pass('past 7 days of own comments only');

  assert.ok(p.includes('- 12-21(월): 운동 50분 · 마지막 식사 기록 21:10 · 측정 07:20 혈압 134/88, 혈당 112, 체중 70.2kg'), p);
  assert.ok(p.includes('- 12-20(일): 음주 · 야식 · 마지막 식사 기록 23:00') && p.includes('- 12-19(토): 기록 없음(실제로 안 했다는 뜻은 아님)'));
  assert.ok(!p.includes('혈당 199'));
  pass('daily facts and biometrics');

  assert.ok(p.includes('[🎯 하루 평가 원칙') && !p.includes('[🎯 핵심 원칙]') && p.includes('평범한 날이면 한 문장') && p.includes('[건강식품·약 다루는 규칙]'));
  assert.ok(p.includes('치료·약 조언을 하지 마세요') && p.includes('평가하는 날: 12-23(수)'));
  assert.equal(out.comment, '새 평가');
  assert.equal(saved[0].row.comment, '새 평가');
  assert.equal(prompts.length, 1);
  pass('daily principles, safety rules, one AI call, saved as before');

  await server.handleDailyReport(fakeDb({}, saved), 'u', { date: '2026-12-23', summaryData: 'x' });
  assert.ok(prompts[1].includes('전에 조언한 적이 있는 것처럼 말하지 마세요') && !prompts[1].includes('[📒 지난 7일'));
  await server.handleDailyReport(fakeDb(tables, saved, ['daily_reports', 'logs']), 'u', { date: '2026-12-23', summaryData: 'x' });
  assert.equal(prompts.length, 3);
  assert.ok(!prompts[2].includes('저녁을 당겨'));
  pass('works with no history or a failed read');

  console.log(`\n${passed} passed`);
})().catch(e => { console.error(e); process.exit(1); });
