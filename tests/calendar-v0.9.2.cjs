// v0.9.2 월간 캘린더(운동 초록 칸·🍺·테두리·오늘 표시) 검사: node tests/calendar-v0.9.2.cjs [index_v0.9.2.html]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.9.2.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };
const cal = html.slice(html.indexOf('data-month-calendar>'), html.indexOf('data-grade-counts>'));

{
  assert.ok(html.includes("const APP_VERSION = '0.9.2'"));
  assert.ok(cal.includes("hasEx ? 'bg-green-100 border-green-200' : 'bg-white border-gray-200'"), 'exercise day green cell, borders');
  assert.ok(cal.includes("dateStr === today ? 'ring-2 ring-blue-400 ring-inset' : ''"), 'today ring');
  assert.ok(cal.includes('{hasAlc && <span className="absolute top-[20px] inset-x-0 text-center text-base leading-none">🍺</span>}'), 'smaller beer');
  assert.ok(!cal.includes("'💪'"), 'no muscle emoji in cells');
  assert.ok(cal.includes('bottom-1 left-1.5') && cal.includes('bottom-1 right-1.5 text-xs leading-none font-black'), 'bottles and bold grade');
  pass('month calendar cells');
}
console.log(`\n${passed} passed`);
