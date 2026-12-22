// v0.9.6 세트 반복 버그·지난 기록·캘린더 날짜 이동 검사: node tests/past-sets-v0.9.6.cjs [index_v0.9.6.html]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const html = fs.readFileSync(process.argv[2] || path.resolve(__dirname, '..', 'index_v0.9.6.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };
const lib = new Function(`const normalizeExerciseKey = s => s;
${cut('const formatExerciseSet =', 'const formatPace =')}
${cut('const setBelow =', '// 다음 운동 때 종목 아래에')}
${cut('const libraryKeyMap =', 'const emptySet =')}
${cut('const nextGoalSet =', '\n    };\n')}
    };
return { plannedSetsFrom, exerciseSetHistory };`)();
const S = (...a) => a.map(([weight, reps]) => ({ weight, reps, seconds: null }));
const show = (r) => r.sets.map(s => `${s.weight}x${s.reps}`).join(' ');
const plan = (list, equipment = 'barbell') => show(lib.plannedSetsFrom(new Map([['x', list]]), { key: 'x', equipment }, 'company'));
const rec = (sets, plannedSets = null, location = 'company') => ({ sets, plannedSets, location });
const five = S([60, 10], [60, 10], [60, 9], [60, 8], [55, 8]);
{
  assert.equal(plan([rec(S([60, 10], [70, 5], [80, 1]), 3), rec(five, 5)]), '60x10 70x5 80x1', '다 한 날은 그대로');
  assert.equal(plan([rec(S([60, 10], [70, 5], [80, 1])), rec(five)]), '60x10 70x5 80x1', '계획을 모르는 예전 기록도 그대로');
  assert.equal(plan([rec(S([60, 10], [60, 10]), 5), rec(five, 5)]), '60x10 60x10 60x9 60x8 55x8', '덜 한 날은 같은 순서 세트로');
  assert.equal(plan([rec(S([60, 10], [60, 1]), 5)]), '60x10 60x1', '가져올 기록이 없으면 복사하지 않음');
  assert.equal(plan([rec(S([40, 10]), 3), rec(five, 5, 'apartment')], 'machine'), '40x10', '머신은 다른 장소와 섞지 않음');
  pass('planned sets');
}
{
  const entry = { key: 'x', name: '벤치' };
  const h = lib.exerciseSetHistory([{ log_date: '2026-12-18', log_time: '10:00', exercise_meta: { location: 'company', items: [{ key: 'x', name: '벤치', sets: [{ weight: 60, reps: 10 }, { weight: 100, unit: 'lb', reps: 1 }] }] } }], new Map([['벤치', entry]]));
  assert.equal(h.get('x')[0].text, '60kg×10 / 100lb×1');
  assert.ok(html.includes('data-exercise-past') && html.includes('loadRecords={loadWorkoutRecords} onClose'));
  pass('past records');
}
{
  const cal = cut('data-month-calendar>', 'data-grade-counts>');
  assert.ok(cal.includes('disabled={future}') && cal.includes("setCurrentDate(dateStr); setActiveTab('home');"));
  assert.ok(html.includes("const APP_VERSION = '0.9.6'"));
  pass('calendar day opens that day');
}
console.log(`\n${passed} passed`);
