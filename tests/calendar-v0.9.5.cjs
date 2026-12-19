// v0.9.5 월간 캘린더 술 병수 글자 작게 검사: node tests/calendar-v0.9.5.cjs [index_v0.9.5.html]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv[2] || path.join(root, 'index_v0.9.5.html'), 'utf8').replace(/\r\n/g, '\n');
assert.ok(html.includes("const APP_VERSION = '0.9.5'"));
assert.ok(html.includes('px-1 rounded-md bg-orange-200 text-orange-900 text-[10px] font-bold leading-[16px] whitespace-nowrap" data-cal-alc>'), 'smaller bottles pill');
assert.ok(html.includes('data-bio-sub') && html.includes('data-month-calendar') && html.includes('data-bio-table'), 'v0.9.1~v0.9.4 kept');
console.log('PASS calendar bottles pill\n\n1 passed');
