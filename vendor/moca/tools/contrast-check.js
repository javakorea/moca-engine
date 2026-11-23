#!/usr/bin/env node
/*
 * contrast-check — 테마 팔레트의 WCAG 2.1 명도대비 검사
 * ==========================================================================
 * 색을 눈대중으로 고르면 접근성 기준을 못 맞춘다. CSS 변수에서 실제 색을 읽어 계산한다.
 *
 *   실행)  node src/main/webapp/vendor/moca/tools/contrast-check.js
 *          node .../contrast-check.js --strict   # 미달 1건이라도 있으면 exit 1
 *
 * 기준 (KWCAG 2.1 / WCAG 2.1)
 *   · 일반 텍스트      AA 4.5:1  / AAA 7:1
 *   · 비텍스트(테두리·컨트롤 경계 — 1.4.11)  3:1
 *   · 고대비 테마는 텍스트 AAA(7:1) 를 목표로 한다.
 *
 * 색을 바꿨으면 이걸 돌리고, theme-hc.css 헤더의 검증 수치도 함께 갱신한다.
 */
const fs = require('fs');
const path = require('path');

const CSS_DIR = path.resolve(__dirname, '..', 'css');
const STRICT = process.argv.includes('--strict');

const read = (f) => fs.readFileSync(path.join(CSS_DIR, f), 'utf8');

/* 선택자 블록의 --변수 수집 */
function vars(src, selector) {
  const i = src.indexOf(selector + ' {');
  if (i === -1) return {};
  const end = src.indexOf('\n}', i);
  const o = {};
  for (const m of src.slice(i, end).matchAll(/(--[\w-]+):\s*([^;]+);/g)) o[m[1]] = m[2].trim();
  return o;
}

const base = read('base.css');
const hc = read('theme-hc.css');
const DARK = vars(base, ':root');
const LIGHT = { ...DARK, ...vars(base, ':root.theme-light') };
const HC = { ...DARK, ...vars(hc, ':root.theme-hc') };

const hex2rgb = (h) => {
  h = String(h).trim().replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16));
};
const lum = (rgb) => {
  const a = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
};
const ratio = (f, b) => {
  const rf = hex2rgb(f), rb = hex2rgb(b);
  if (!rf || !rb) return null;
  const l1 = lum(rf), l2 = lum(rb);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

/* [전경, 배경, 이름, 종류] — 종류: 'text' | 'nontext' */
const PAIRS = [
  ['--c-text', '--c-bg', '본문', 'text'],
  ['--c-text', '--c-surface', '본문(카드)', 'text'],
  ['--c-text-body', '--c-surface', '본문(body)', 'text'],
  ['--c-text-sub', '--c-bg', '보조텍스트', 'text'],
  ['--c-text-muted', '--c-bg', '흐린텍스트', 'text'],
  ['--c-primary', '--c-bg', '강조색', 'text'],
  ['--c-primary', '--c-surface', '강조색(카드)', 'text'],
  ['--c-header-text', '--c-header-bg', '헤더', 'text'],
  ['--c-sidebar-text', '--c-sidebar-bg', '사이드바', 'text'],
  ['--c-footer-text', '--c-footer-bg', '푸터', 'text'],
  ['--c-text', '--c-bg-input', '입력창', 'text'],
  ['--c-text', '--c-bg-input-focus', '입력창(포커스)', 'text'],
  ['--c-text', '--c-bg-input-readonly', '입력창(읽기전용)', 'text'],
  ['--c-text', '--c-bg-hover', '호버', 'text'],
  ['--c-text-selected', '--c-grid-selected', '그리드 선택행', 'text'],
  ['--c-text', '--c-grid-row-alt', '그리드 교차행', 'text'],
  ['--c-success', '--c-bg', '성공', 'text'],
  ['--c-warning', '--c-bg', '경고', 'text'],
  ['--c-danger', '--c-bg', '위험', 'text'],
  ['--c-info', '--c-bg', '정보', 'text'],
  /* 비텍스트 — 입력창 테두리는 컨트롤 경계라 1.4.11 대상(3:1) */
  ['--c-border-dark', '--c-bg-input', '입력창 테두리', 'nontext'],
  ['--c-border-dark', '--c-surface', '컨트롤 테두리(카드위)', 'nontext'],
];

let totalFail = 0;
function report(name, V, textMin) {
  console.log('\n===== ' + name + '  (텍스트 기준 ' + textMin + ':1) =====');
  console.log('  ' + '조합'.padEnd(22) + '대비'.padStart(7) + '  기준   판정');
  let fail = 0, skip = 0;
  for (const [f, b, label, kind] of PAIRS) {
    const min = kind === 'nontext' ? 3 : textMin;
    const r = ratio(V[f], V[b]);
    if (r === null) { skip++; continue; }             // rgba/미정의는 건너뜀
    const ok = r >= min;
    if (!ok) { fail++; totalFail++; }
    console.log('  ' + label.padEnd(22) + r.toFixed(2).padStart(7) + '  ' + String(min).padEnd(5) + '  ' + (ok ? '✅' : '❌ 미달  ' + V[f] + ' / ' + V[b]));
  }
  console.log('  → 미달 ' + fail + '건' + (skip ? ' (rgba/미정의 ' + skip + '건 제외)' : ''));
}

report('다크 테마', DARK, 4.5);
report('라이트 테마', LIGHT, 4.5);
report('고대비 테마', HC, 7);      /* 고대비는 AAA 목표 */

console.log('\n총 미달: ' + totalFail + '건');
process.exit(STRICT && totalFail ? 1 : 0);
