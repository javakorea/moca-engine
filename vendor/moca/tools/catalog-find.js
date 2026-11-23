#!/usr/bin/env node
/*
 * catalog-find — "이런 기능 있나?" 를 이름을 몰라도 찾는 카탈로그 검색기
 * ==========================================================================
 * catalog.js 는 "이름을 아는 컴포넌트의 API 조회"(`MOCA_CATALOG.components.Selectbox`)에는 좋지만,
 * **"체크박스 같은 게 있나?" 라는 탐색은 안 된다** — 이름을 이미 알아야 꺼낼 수 있기 때문이다.
 * 그래서 실제로 엔진에 checkboxGroup 이 있는데도 못 찾고 화면에서 새로 만든 사고가 났다(2026-07-26).
 * 이 스크립트가 그 구멍을 메운다: 이름·타입·속성·이벤트·메서드·설명 전문을 키워드로 뒤진다.
 *
 *   실행)  node src/main/webapp/vendor/moca/tools/catalog-find.js 체크박스
 *          node .../catalog-find.js checkbox 달력        # 여러 키워드 = OR
 *          node .../catalog-find.js --list               # 컴포넌트 전체 목록만
 *
 * 화면 개발 전 "직접 만들기 전에 여기 있나" 확인이 목적이다 — 있으면 그걸 쓴다(CLAUDE.md 필수 규칙).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.resolve(__dirname, '..', 'js', 'catalog.js'), 'utf8'), ctx);
const CAT = ctx.MOCA_CATALOG;
if (!CAT) { console.error('catalog.js 에서 MOCA_CATALOG 를 찾지 못했습니다.'); process.exit(1); }

const args = process.argv.slice(2);
const LIST = args.includes('--list');
const keys = args.filter(a => !a.startsWith('--')).map(s => s.toLowerCase());

/* ── --list : 무엇이 있는지 훑기 ─────────────────────────────────────────── */
if (LIST || keys.length === 0) {
  /* 한글은 터미널에서 2칸을 먹으므로 문자수가 아니라 표시폭으로 맞춘다 */
  const vw  = (s) => [...String(s)].reduce((n, ch) => n + (ch.codePointAt(0) > 0x1100 ? 2 : 1), 0);
  const pad = (s, w) => String(s) + ' '.repeat(Math.max(1, w - vw(s)));

  console.log(`MOCA 컴포넌트 ${Object.keys(CAT.components).length}종 — data-m-type / 설명 / class\n`);
  console.log(`  ${pad('data-m-type', 36)}${pad('설명', 52)}class`);
  console.log(`  ${'-'.repeat(100)}`);
  for (const def of Object.values(CAT.components)) {
    console.log(`  ${pad((def.types || []).join(' / '), 36)}${pad(def.desc || '', 52)}${def.cls || ''}`);
  }
  console.log(`\n  class 열: '자동(...)' = 컴포넌트가 스스로 부여(화면 불필요) · '—' = 불필요 · 그 외 = 화면이 직접 써야 함`);
  console.log(`\n전역: ${Object.keys(CAT.globals).join(' · ')}   스코프: ${CAT.scope.global}`);
  if (!LIST) console.log('\n(키워드를 주면 속성·메서드 설명까지 검색합니다 — 예: catalog-find.js 체크박스)');
  process.exit(0);
}

/* ── 키워드 검색 ─────────────────────────────────────────────────────────── */
const hit = (s) => s != null && keys.some(k => String(s).toLowerCase().includes(k));

/* 잎(attrs/events/methods/attrValues)에서 매치된 항목을 '어디서 걸렸는지'와 함께 모은다 */
function scanLeaves(group, label, out) {
  for (const [k, v] of Object.entries(group || {})) {
    if (v && typeof v === 'object' && (v.desc !== undefined || v.sig !== undefined || v.attr !== undefined || v.value !== undefined)) {
      if (hit(k) || hit(v.desc) || hit(v.sig) || hit(v.attr) || hit(v.value) || hit(v.prop)) {
        out.push(`      ${label} ${v.sig || v.attr || v.value || v.prop || k} — ${String(v.desc || '').slice(0, 110)}`);
      }
    } else if (v && typeof v === 'object') {
      scanLeaves(v, label, out);   // attrValues 처럼 한 겹 더 들어간 구조
    }
  }
}

let found = 0;

/* 화면 유형(설계서 말 → 무엇으로 짜나) — 맞으면 맨 위에 */
for (const [key, p] of Object.entries(CAT.patterns || {})) {
  if (!(hit(key) || hit(p.title) || (p.aka || []).some(hit))) continue;
  found++;
  console.log(`\n[화면 유형] ${p.title}${p.none ? '  ★ 엔진에 없음 — 프로젝트 CSS class' : ''}`);
  console.log(`      ${p.use}`);
  console.log(`      쓰는 것: ${(p.comps || []).join(', ') || '—'} · 규칙: moca-rules ${p.rule}${p.template ? ' · 템플릿: ' + p.template : ''}`);
}

for (const [name, def] of Object.entries(CAT.components)) {
  const lines = [];
  const nameHit = hit(name) || (def.types || []).some(hit) || (def.aka || []).some(hit);   // aka = 설계서 말(표·드롭다운)
  scanLeaves(def.attrs, '속성', lines);
  scanLeaves(def.attrValues, '값', lines);
  scanLeaves(def.events, '이벤트', lines);
  scanLeaves(def.properties, '프로퍼티', lines);
  scanLeaves(def.methods, '메서드', lines);
  if (nameHit || lines.length) {
    found++;
    console.log(`\n[컴포넌트] ${name}  data-m-type="${(def.types || []).join('" | "')}"`);
    lines.slice(0, 8).forEach(l => console.log(l));
    if (lines.length > 8) console.log(`      … 외 ${lines.length - 8}건`);
  }
}

for (const [ns, def] of Object.entries(CAT.globals)) {
  const lines = [];
  scanLeaves(def.methods, '메서드', lines);
  /* $g/$t 류는 moca.* 하위로 접근하지만 MocaSwiper 처럼 단독 전역도 있다 — 표기를 접근 방식대로 */
  const disp = ns.startsWith('$') ? `moca.${ns}` : ns;
  if (lines.length) { found++; console.log(`\n[전역] ${disp}  (${def.file})`); lines.forEach(l => console.log(l)); }
}

{
  const lines = [];
  scanLeaves(CAT.scope.properties, '속성', lines);
  scanLeaves(CAT.scope.methods, '메서드', lines);
  scanLeaves(CAT.scope.hooks, '훅', lines);
  if (lines.length) { found++; console.log(`\n[스코프] ${CAT.scope.global}`); lines.forEach(l => console.log(l)); }
}

if (!found) {
  console.log(`'${keys.join(', ')}' 에 해당하는 항목이 카탈로그에 없습니다.`);
  console.log('→ 정말 없으면 화면에 직접 만들지 말고 "공통화 대상인지" 부터 판단한다(CLAUDE.md).');
  console.log('→ plugins 래퍼(Ckeditor·Echart·ScheduleCalendar·MocaSwiper)·$g.date 까지 전부 카탈로그에 실려 있다 — 0건이면 엔진에 정말 없는 것이다(2026-08-26 전수 등재 완료).');
} else {
  console.log(`\n${found}건 — 상세 API 는 catalog.js 에서 확인한다(설명까지 데이터로 들어 있음).`);
}
