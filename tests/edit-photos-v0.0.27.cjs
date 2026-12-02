// diet-ai v0.0.27 수정할 때 사진 다시 보내기·인분 답/후속 질문 남기기 검사: node tests/edit-photos-v0.0.27.cjs [diet-ai_v0.0.27.ts]
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const { stripTypeScriptTypes } = require('node:module');

const src = fs.readFileSync(process.argv[2] || path.resolve(__dirname, '..', 'diet-ai_v0.0.27.ts'), 'utf8');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const plain = v => JSON.parse(JSON.stringify(v));
const BASE = 'https://x.supabase.co/storage/v1/object/public/diet-images/';

function fakeSupabase(row, log) {
  return {
    from(table) {
      const q = { table, op: 'select', eq: {} };
      const proxy = new Proxy(q, {
        get(t, prop) {
          if (prop === 'then') return (ok) => ok({ data: table === 'logs' && q.op === 'select' ? [] : [], error: null });
          if (prop === 'maybeSingle' || prop === 'single') return async () => ({ data: table === 'logs' && q.eq.id === 'L1' && q.eq.user_id === 'u1' ? row : null, error: null });
          if (prop === 'update') return (payload) => { q.op = 'update'; log.push({ table, payload, eq: q.eq }); return proxy; };
          if (prop === 'eq') return (k, v) => { q.eq[k] = v; return proxy; };
          return () => proxy;
        },
      });
      return proxy;
    },
  };
}

(async () => {
  const gemini = []; const fetched = []; let photoOk = true;
  let reply = { foodName: '비빔밥', ingredients: ['비빔밥(밥, 나물)'], analysis: '새 한마디', isAlcohol: false, healthTags: [] };
  const server = {
    console: { log() {}, error() {} }, Response, AbortSignal, Uint8Array, atob, btoa, setTimeout: (fn) => fn(), URL, Date, Intl,
    Deno: { env: { get: (k) => k === 'SUPABASE_URL' ? 'https://x.supabase.co' : 'test-key' }, serve: () => {} }, createClient: () => ({}),
    fetch: async (url, init) => {
      if (String(url).includes('/storage/')) { fetched.push(String(url)); return photoOk ? new Response(new Uint8Array([1, 2, 3])) : new Response('no', { status: 404 }); }
      gemini.push(JSON.parse(init.body).contents[0].parts);
      return new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(reply) }] } }] }), { status: 200 });
    },
  };
  vm.createContext(server);
  new vm.Script(stripTypeScriptTypes(src).replace(/^import .*;$/gm, '') + '\n;Object.assign(globalThis, { handleReanalyze, handleAnswerPortion, storedImagePaths, sameRecordContent, bytesToBase64 });').runInContext(server);

  const row = (extra) => ({
    id: 'L1', category: '아침식사', food_name: '비빔밥', ingredients: ['비빔밥'], raw_input: JSON.stringify({ type: 'image', naturalText: '', memo: '맛있게', biometrics: null }),
    image_urls: [BASE + 'u1/a_0.jpg', BASE + 'u1/a_1.jpg'], portion_check: { version: 1, dishes: ['족발'], share: 1.5 }, followup_question: '짠가요?', followup_answer: '조금요', log_date: '2026-11-30', log_time: '07:00', ...extra,
  });
  const edit = (extra) => ({ id: 'L1', type: 'image', naturalText: '비빔밥', memo: '맛있게', date: '2026-11-30', time: '10:30', category: '아침식사', biometrics: null, disease: '', aiMode: 'normal', healthProfile: {}, existingFoodName: '비빔밥', existingIngredients: ['비빔밥'], ...extra });
  const run = async (r, p) => { gemini.length = 0; fetched.length = 0; const log = []; const res = await server.handleReanalyze(fakeSupabase(r, log), 'u1', p); return { res: plain(res), update: log.find(x => x.table === 'logs').payload, text: gemini[0][0].text, images: gemini[0].slice(1) }; };

  {
    const o = await run(row(), edit());
    assert.equal(gemini.length, 1, 'still one AI call');
    assert.deepEqual(o.images.map(x => x.inlineData.data), ['AQID', 'AQID'], 'stored photos sent');
    assert.deepEqual(fetched, [BASE + 'u1/a_0.jpg', BASE + 'u1/a_1.jpg']);
    assert.ok(o.text.includes('[사진 속 분량과 구성 코칭]') && o.text.includes('처음 기록한 사진을 함께 보냅니다') && o.text.includes('[⏰ 기록 시간: 10:30]'));
    assert.ok(!o.text.includes('사진 없이 이 정보와'));
    pass('photo edit: stored photos and the portion guide go with the one AI call');
    assert.ok(!('followup_question' in o.update) && o.res.followupQuestion === '짠가요?' && o.res.followupAnswer === '조금요');
    assert.deepEqual(plain(o.update.portion_check), { version: 1, dishes: ['족발'], share: 1.5 });
    assert.ok(o.text.includes('본인 섭취량') && o.update.log_time === '10:30');
    pass('time-only edit keeps the portion answer and the follow-up, and uses the answer');
  }
  {
    const o = await run(row(), edit({ memo: '반만 먹음' }));
    assert.equal(o.images.length, 2);
    assert.equal(o.update.followup_question, null); assert.equal(o.res.followupQuestion, null); assert.equal(o.update.portion_check, null);
    const c = await run(row(), edit({ category: '간식' }));
    assert.equal(c.update.followup_question, null);
    pass('changed memo or category: reset as before, photos still sent');
  }
  {
    photoOk = false;
    const o = await run(row(), edit());
    assert.equal(o.images.length, 0);
    assert.ok(o.text.includes('사진 없이 이 정보와') && !o.text.includes('[사진 속 분량과 구성 코칭]'));
    photoOk = true;
    pass('photos not available: text-only as before');
  }
  {
    assert.deepEqual(plain(server.storedImagePaths('u1', [BASE + 'u2/x.jpg', BASE + 'u1/../u2/x.jpg', 'https://evil/x.jpg', BASE + 'u1/ok.jpg?x=1', BASE + 'u1/%2e%2e/a.jpg'])), ['u1/ok.jpg']);
    assert.equal(server.storedImagePaths('u1', Array(9).fill(BASE + 'u1/a.jpg')).length, 5);
    const o = await run(row({ image_urls: [BASE + 'u2/x.jpg'] }), edit({ base64Images: ['https://evil/x.jpg'], imageUrl: BASE + 'u2/x.jpg' }));
    assert.equal(fetched.length + o.images.length, 0, 'never other folders or client URLs');
    await assert.rejects(server.handleReanalyze(fakeSupabase(row(), []), 'u2', edit()), /기록을 찾을 수 없습니다/);
    pass('only the own folder of the stored record');
  }
  {
    const raw = (o) => ({ category: '점심식사', food_name: '김밥', raw_input: o });
    const same = (r, p) => server.sameRecordContent(r, { category: '점심식사', memo: '', ...p });
    assert.equal(same(raw({ type: 'text', naturalText: '김밥 한 줄', memo: '' }), { type: 'text', naturalText: '김밥 한 줄' }), true);
    assert.equal(same(raw({ type: 'text', naturalText: '김밥 한 줄' }), { type: 'text', naturalText: '김밥 두 줄' }), false);
    assert.equal(same(raw({ type: 'text', naturalText: '' }), { type: 'text', naturalText: '김밥' }), true);
    const bio = (b) => ({ category: '생체기록', raw_input: { type: 'biometrics', memo: '', biometrics: b } });
    const p = (b) => ({ category: '생체기록', type: 'biometrics', memo: '', biometrics: b });
    assert.equal(server.sameRecordContent(bio({ weight: 70, sugar: null }), p({ weight: 70 })), true);
    assert.equal(server.sameRecordContent(bio({ weight: 70 }), p({ weight: 71 })), false);
    const big = new Uint8Array(100000).map((_, i) => i % 251);
    assert.equal(server.bytesToBase64(big), Buffer.from(big).toString('base64'));
    pass('content comparison and base64');
  }
  {
    gemini.length = 0; const log = [];
    const res = plain(await server.handleAnswerPortion(fakeSupabase(row(), log), 'u1', { id: 'L1', share: 1, disease: '', aiMode: 'normal', healthProfile: {} }));
    const up = log.find(x => x.table === 'logs').payload;
    assert.ok(!('followup_question' in up) && !('followupQuestion' in res) && up.portion_check.share === 1 && gemini[0].length === 3);
    pass('portion answer: follow-up kept as before, photos sent');
  }
  console.log(`\n${passed} passed`);
})().catch(e => { console.error(e); process.exit(1); });
