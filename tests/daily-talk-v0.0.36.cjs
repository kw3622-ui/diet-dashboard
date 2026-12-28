// diet-ai v0.0.36 하루 평가 글감·주제·모델 검사: node tests/daily-talk-v0.0.36.cjs [diet-ai_v0.0.36.ts]
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');

const src = fs.readFileSync(process.argv[2] || path.resolve(__dirname, '..', 'diet-ai_v0.0.36.ts'), 'utf8');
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
  const calls = [];
  let dailyMode = 'ok';
  const answer = (text) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
  const server = {
    console: { log: () => {} }, Response, AbortSignal, setTimeout: (fn) => fn(),
    Deno: { env: { get: () => 'test-key' }, serve: () => {} }, createClient: () => ({}),
    fetch: async (url, init) => {
      const model = url.match(/models\/([^:]+)/)[1];
      calls.push({ model, prompt: JSON.parse(init.body).contents[0].parts[0].text });
      if (model === 'gemini-3.8-flash') {
        if (dailyMode === 'quota') return new Response('{}', { status: 429 });
        if (dailyMode === 'timeout') throw new DOMException('시간 초과', 'TimeoutError');
        if (dailyMode === 'empty') return answer('{"grade":"B"}');
        return answer('{"grade":"B","comment":"상위 모델 글"}');
      }
      return answer('{"grade":"C","comment":"평소 모델 글"}');
    },
  };
  vm.createContext(server);
  new vm.Script(stripTypeScriptTypes(src).replace(/^import .*;$/gm, '') + '\n;Object.assign(globalThis, { handleDailyReport, dailyHighlights });').runInContext(server);

  const log = (d, t, category, extra = {}) => ({ user_id: 'u', log_date: '2026-12-' + d, log_time: t + ':00', category, food_name: '', ingredients: [], raw_input: {}, is_alcohol: false, ...extra });
  const drink = { is_alcohol: true };
  // 사용자가 붙여 준 12-24~12-28과 같은 흐름
  const logs = [
    log('18', '19:00', '운동', { ingredients: ['가슴 운동(50분)'] }), log('18', '19:30', '저녁식사'), log('23', '19:00', '저녁식사'),
    log('24', '19:00', '저녁식사', drink), log('24', '23:45', '야식', drink), log('25', '16:30', '간식', drink), log('25', '19:00', '저녁식사', drink),
    log('26', '19:00', '저녁식사', drink), log('26', '21:00', '간식', drink), log('27', '19:00', '저녁식사'),
    log('28', '12:00', '점심식사'), log('28', '18:00', '운동', { ingredients: ['하체 운동(68분)'] }), log('28', '19:00', '저녁식사'),
  ];
  const report = (d, comment, user_id = 'u') => ({ user_id, report_date: '2026-12-' + d, grade: 'C', comment });
  const tables = { logs, daily_reports: [
    report('19', '여드레 전 야식'), report('24', '막걸리 음주를 조절해야 합니다'), report('25', '연이은 음주는 요산에 부담'),
    report('26', '음주를 줄이고 복약을 챙기세요'), report('27', '오늘 운동 글'), report('26', '단백질', 'other'),
  ] };
  const on = (d) => [...server.dailyHighlights(logs.filter(r => r.log_date <= '2026-12-' + d), '2026-12-' + d)];
  assert.ok(on('26').includes('음주 기록이 오늘로 3일째 이어짐'));
  assert.ok(on('27').includes('어제까지 3일 이어지던 음주 기록이 오늘은 없음'));
  assert.ok(on('28').includes('10일 만의 운동 기록') && !on('28').some(h => h.includes('음주')));
  pass('streak, ended streak and return after a gap');

  const lunchOnly = logs.filter(r => r.log_date < '2026-12-27').concat(log('27', '12:00', '점심식사'));
  assert.ok(!server.dailyHighlights(lunchOnly, '2026-12-27').some(h => h.includes('음주') || h.includes('마지막 식사')));
  const late = logs.filter(r => r.log_date < '2026-12-28').concat(log('28', '23:50', '야식'), log('27', '07:00', '생체기록', { raw_input: { biometrics: { weight: 70 } } }), log('28', '07:00', '생체기록', { raw_input: { biometrics: { weight: 71.2 } } }));
  const lateOut = server.dailyHighlights(late, '2026-12-28');
  assert.ok(lateOut.some(h => /마지막 식사 기록 23:50.*늦음/.test(h)) && lateOut.some(h => h.includes('체중 71.2kg, 직전 측정(12-27) 70kg')), lateOut.join());
  assert.equal(server.dailyHighlights([], '2026-12-28').length, 0);
  pass('no early conclusion before dinner, late meal, weight');

  const saved = [];
  const run = (t = tables, extra = {}) => server.handleDailyReport(fakeDb(t, saved), 'u', { date: '2026-12-27', summaryData: '[19:00] 탕수육', disease: '통풍', ...extra });
  const out = await run();
  const p = calls[0].prompt;
  assert.ok(p.includes('- 음주: 3번 (12-24, 12-25, 12-26)') && p.includes('- 요산·통풍: 1번 (12-25)'));
  assert.ok(!p.includes('조절해야 합니다') && !p.includes('야식·늦은 식사:') && !p.includes('- 운동:') && !p.includes('- 단백질'));
  assert.ok(p.includes('- 12-26(토): 음주 · 마지막 식사 기록 21:00') && p.includes('어제까지 3일 이어지던 음주'));
  pass('topics only, not past text; own last 7 days');

  for (const rule of ['진단하거나 치료·약 조언을 하지', "'기록이 없다'", '만들지 마세요', '음식 이름만으로', '칼로리는 다루지']) assert.ok(p.includes(rule), rule);
  for (const old of ['[🎯 핵심 원칙]', '[건강식품·약 다루는 규칙]', '[페르소나', '최근 흐름 요약']) assert.ok(!p.includes(old), old);
  pass('safety rules kept, old overlapping blocks gone');

  assert.equal(calls.length, 1);
  assert.equal(out.comment, '상위 모델 글');
  assert.equal(saved[0].row.comment, '상위 모델 글');
  for (dailyMode of ['quota', 'timeout', 'empty']) {
    calls.length = 0;
    assert.equal((await run()).comment, '평소 모델 글');
    assert.equal(calls.map(c => c.model).join(), 'gemini-3.8-flash,gemini-3.5-flash-lite');
  }
  pass('upper model once, then the usual model');

  await run({});
  const res = await server.handleDailyReport(fakeDb(tables, saved, ['daily_reports', 'logs']), 'u', { date: '2026-12-27', summaryData: 'x' });
  assert.equal(res.comment, '평소 모델 글');
  assert.ok(!calls.at(-1).prompt.includes('[✨ 오늘의 글감'));
  pass('works with no history or a failed read');

  console.log(`\n${passed} passed`);
})().catch(e => { console.error(e); process.exit(1); });
