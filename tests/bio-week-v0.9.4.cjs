// v0.9.4 월간 혈압·혈당 표 펼친 주 구분 검사: node tests/bio-week-v0.9.4.cjs [index_v0.9.4.html]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.9.4.html'), 'utf8').replace(/\r\n/g, '\n');
let passed = 0;
const pass = (name) => { passed++; console.log('PASS ' + name); };

{
  assert.ok(html.includes("const APP_VERSION = '0.9.4'"));
  const day = html.slice(html.indexOf('const renderBioDayRow = ('), html.indexOf('const extraLine = ('));
  assert.ok(day.includes("bg-sky-50 border-t border-sky-200") && day.includes("border-b-2 border-b-sky-300") && day.includes('shadow-[inset_3px_0_0_#0ea5e9]'), 'sub rows tinted, left line, closing line');
  assert.ok(day.includes('{renderBioCells(line, sub)}'));
  const cells = html.slice(html.indexOf('const renderBioCells = ('), html.indexOf('const renderBioDayRow = ('));
  assert.ok(cells.includes("${sub ? 'text-sm' : 'text-[17px]'}") && cells.includes("sub ? 'py-1.5' : 'py-2'"), 'smaller numbers inside');
  const ws = html.indexOf('<React.Fragment key={`bio-week-');
  const week = html.slice(ws, html.indexOf('</React.Fragment>', ws));
  assert.ok(week.includes("openBioWeek === w.date ? 'bg-sky-200 border-t border-sky-300'") && week.includes("'text-sky-900'"), 'open week header');
  assert.ok(week.includes('renderBioDayRow(day, true, i === w.days.length - 1)'), 'last row marked');
  pass('month week expand');
}
console.log(`\n${passed} passed`);
