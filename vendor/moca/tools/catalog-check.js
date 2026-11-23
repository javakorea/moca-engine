#!/usr/bin/env node
/*
 * catalog-check — catalog.js ↔ 컴포넌트 소스 정합성 검사
 * ==========================================================================
 * catalog.js 는 런타임에 로드되지 않는 도구용 메타데이터라, 컴포넌트와 어긋나도
 * 화면이 멀쩡히 돌아간다. 즉 "틀려도 아무도 안 알려준다" — 그걸 알려주는 스크립트다.
 *
 *   실행)  node src/main/webapp/vendor/moca/tools/catalog-check.js
 *          node .../catalog-check.js --strict     # 경고도 실패로 취급
 *
 * 종료코드: 0 = 정상(경고는 있을 수 있음) / 1 = 불일치 발견
 *
 * ── 검사 항목 ─────────────────────────────────────────────────────────────
 *  [오류] 1. 클래스 ↔ 카탈로그 엔트리 1:1
 *         2. types ↔ Component.register 타입명 일치
 *         3. methods 에 선언한 메서드가 실제로 구현돼 있는지
 *         4. attrs/events 에 선언한 속성명이 엔진 소스에 실제로 등장하는지(죽은 문서)
 *         5. Grid.defaultValues 의 key(=속성명)가 components.Grid.attrs 에 있는지
 *         7. globals($g/$t) 에 선언한 메서드가 moca.js 에 실제로 구현돼 있는지
 *         8. scope($p) 에 선언한 멤버를 frame.load 가 실제로 붙이는지
 *         9. 한 항목에 API 를 여러 개 묶지 않았는지 (한 항목 = API 하나)
 *  [경고] 6. 화면(HTML)이 쓰는데 카탈로그에 없는 data-m-* (문서 누락 후보)
 *
 * 6번의 판별기준: "화면이 직접 쓰는 속성이면 공개 API → 카탈로그에 있어야 한다."
 * 엔진만 쓰고 화면은 안 쓰는 속성(data-m-grdkey 등)은 내부용으로 보고 넘어간다.
 * 덕분에 내부용 속성 allowlist 를 손으로 관리할 필요가 없다.
 */
const fs = require('fs');
const path = require('path');
const vm   = require('vm');

const STRICT  = process.argv.includes('--strict');
const MOCA_JS      = path.resolve(__dirname, '..', 'js');
const MOCA_PLUGINS = path.resolve(__dirname, '..', 'plugins');   // 써드파티 래퍼 컴포넌트(ckeditor/echart …)
const WEBAPP  = path.resolve(__dirname, '..', '..', '..');   // src/main/webapp
const SCREENS = path.join(WEBAPP, 'system');

const errors = [];
const warns  = [];
const err  = (m) => errors.push(m);
const warn = (m) => warns.push(m);

/* ── 로드 ───────────────────────────────────────────────────────────────── */
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(MOCA_JS, 'catalog.js'), 'utf8'), ctx);
const CAT = ctx.MOCA_CATALOG;
if (!CAT) { console.error('catalog.js 에서 MOCA_CATALOG 를 찾지 못했습니다.'); process.exit(1); }
if (!CAT.components || !CAT.globals || !CAT.scope) {
  console.error('catalog.js 구조가 다릅니다 — components/globals/scope 3분 구조여야 합니다.'); process.exit(1);
}
const COMP = CAT.components;

/* js/(엔진) + plugins/(써드파티 래퍼) 양쪽을 스캔 — 키는 'moca.js'/'plugins/echart.js' 형태 */
const files = [
  ...fs.readdirSync(MOCA_JS).filter(f => f.endsWith('.js') && f !== 'catalog.js'),
  ...(fs.existsSync(MOCA_PLUGINS)
      ? fs.readdirSync(MOCA_PLUGINS).filter(f => f.endsWith('.js')).map(f => 'plugins/' + f)
      : []),
];
const fileAbs = (f) => f.startsWith('plugins/')
  ? path.join(MOCA_PLUGINS, f.slice('plugins/'.length))
  : path.join(MOCA_JS, f);

/* 주석 제거 — 메서드/속성 "실제 사용"을 볼 때 주석 속 언급에 속지 않기 위해 */
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1');

const srcOf = {}, codeOf = {};
for (const f of files) {
  srcOf[f]  = fs.readFileSync(fileAbs(f), 'utf8');
  codeOf[f] = stripComments(srcOf[f]);
}
/* 엔진 CSS 도 함께 본다(2026-09-26) — CSS 선택자로만 소비되는 속성(폼 구조 data-m-body 등)도 살아 있는 속성이다.
   JS 만 보면 [4] 가 그것을 「죽은 문서」로 오판한다 */
const MOCA_CSS = path.resolve(__dirname, '..', 'css');
const CSS_CODE = fs.existsSync(MOCA_CSS)
  ? fs.readdirSync(MOCA_CSS).filter(f => f.endsWith('.css')).map(f => fs.readFileSync(path.join(MOCA_CSS, f), 'utf8')).join('\n')
  : '';
const ALL_CODE = (Object.values(codeOf).join('\n') + '\n' + CSS_CODE).toLowerCase();

/* 컴포넌트 클래스 수집 */
const classes = {};
for (const f of files) {
  const m = srcOf[f].match(/^class\s+(\w+)\s+extends\s+Component\s*\{/m);
  if (!m) continue;
  classes[m[1]] = {
    file: f,
    code: codeOf[f],
    types: [...srcOf[f].matchAll(/^Component\.register\('([^']+)',\s*(\w+)\)/gm)]
             .filter(x => x[2] === m[1]).map(x => x[1]),
  };
}

/* 카탈로그의 잎은 { attr|sig|value|prop, desc } 형태다. 중첩(Grid.attrs.td 등)까지 재귀로 값만 수집 */
const LEAF_FIELDS = ['attr', 'sig', 'value', 'prop'];
const leafValue = (v) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  for (const f of LEAF_FIELDS) if (typeof v[f] === 'string') return v[f];
  return null;
};
function collect(o, out = []) {
  for (const v of Object.values(o || {})) {
    const lv = leafValue(v);
    if (lv !== null) out.push(lv);
    else if (v && typeof v === 'object' && !Array.isArray(v)) collect(v, out);
  }
  return out;
}
const attrNamesOf = (e) => [...new Set([...collect(e.attrs), ...collect(e.events)])];

/* ── 1. 클래스 ↔ 카탈로그 1:1 ──────────────────────────────────────────── */
/* 예외: pseudo 컴포넌트 — Component 클래스가 아니라 엔진 코어가 직접 처리하는 공개 표면(Frame 등).
   `pseudo: 'js/moca.js'` 로 구현 파일을 명시하면 1:1 요건에서 빼되, 그 파일이 실재하고
   types 를 실제로 다루는지(data-m-type="frame" 등장)는 확인한다. */
for (const c of Object.keys(classes)) if (!COMP[c]) err(`[1] 카탈로그 누락: ${c} (${classes[c].file}) — catalog.js 에 엔트리가 없습니다`);
for (const c of Object.keys(COMP)) {
  if (classes[c]) continue;
  const pseudo = COMP[c].pseudo;
  if (!pseudo) { err(`[1] 카탈로그 잉여: ${c} — 대응하는 컴포넌트 클래스가 없습니다(삭제/개명? 코어 처리 표면이면 pseudo: 'js/파일명' 명시)`); continue; }
  const key = String(pseudo).replace(/^js\//, '');
  if (codeOf[key] === undefined) { err(`[1] ${c}.pseudo: '${pseudo}' 파일을 찾지 못했습니다`); continue; }
  for (const t of COMP[c].types || [])
    if (!codeOf[key].toLowerCase().includes(`data-m-type="${String(t).toLowerCase()}"`))
      err(`[1] ${c}: pseudo 파일 ${pseudo} 에서 data-m-type="${t}" 처리를 찾지 못했습니다`);
}

/* ── 2. types ↔ Component.register ─────────────────────────────────────── */
for (const [c, o] of Object.entries(classes)) {
  const e = COMP[c]; if (!e) continue;
  const dec = [...(e.types || [])].sort().join(',');
  const act = [...o.types].sort().join(',');
  if (dec !== act) err(`[2] ${c}: types 불일치 — 카탈로그 [${dec || '없음'}] vs 실제 register [${act || '없음'}]`);
}

/* ── 3. methods 선언 ↔ 구현 ────────────────────────────────────────────── */
for (const [c, o] of Object.entries(classes)) {
  const e = COMP[c]; if (!e || !e.methods) continue;
  for (const m of Object.keys(e.methods)) {
    // 정의 형태: `name(` / `name (` / `name: function` — 앞에 . 이나 단어문자가 오면 호출부이므로 제외
    if (!new RegExp('(^|[^\\w.])' + m + '\\s*[(:]', 'm').test(o.code))
      err(`[3] ${c}.methods.${m}: 카탈로그에 선언됐지만 ${o.file} 에 구현이 없습니다`);
  }
}

/* ── 4. attrs/events 선언 ↔ 엔진에서 실제 사용 ─────────────────────────── */
/* pseudo 컴포넌트(Frame 등)도 포함 — 죽은 문서 검출은 클래스 여부와 무관하다 */
for (const c of Object.keys(COMP)) {
  const e = COMP[c];
  for (const a of attrNamesOf(e)) {
    if (!a.startsWith('data-m-')) continue;             // id/class 등 표준속성은 제외
    const needle = a.replace(/\*$/, '').toLowerCase();  // 'data-m-toolbarbtn*' → 접두어로 확인
    if (!ALL_CODE.includes(needle))
      err(`[4] ${c}: '${a}' 를 카탈로그에 선언했지만 엔진 소스 어디에서도 읽지 않습니다(죽은 문서)`);
  }
}

/* ── 5. Grid.defaultValues key ⊆ Grid.attrs 값 ─────────────────────────── */
if (COMP.Grid && classes.Grid) {
  const known = new Set(collect(COMP.Grid.attrs));
  const dv = srcOf[classes.Grid.file].match(/static defaultValues\s*=\s*\{([\s\S]*?)\n\t\};/);
  if (!dv) err('[5] grid.js 에서 static defaultValues 블록을 찾지 못했습니다');
  else for (const m of dv[1].matchAll(/^\t\t'([^']+)'\s*:/gm))
    if (!known.has(m[1]))
      err(`[5] Grid.defaultValues['${m[1]}'] — 속성명이 catalog.js 의 components.Grid.attrs 에 없습니다(오타/개명?)`);
}

/* ── 6. 화면이 쓰는데 카탈로그에 없는 data-m-* ─────────────────────────── */
/* 업무 화면만 훑는다. system/<프로젝트>/index.html 은 SPA 셸(엔진 부트스트랩)이라 제외 —
   거기서만 쓰는 data-m-scopePath 같은 frame 플러밍 속성은 컴포넌트 API 가 아니고
   업무 화면 개발자가 쓰지도 않는다. (frame 자체는 pseudo 컴포넌트로 카탈로그에 등재 — 2026-08-02) */
const isShell = (p) => /^system[\\/][^\\/]+[\\/]index\.html$/.test(path.relative(WEBAPP, p));
function htmlFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) htmlFiles(p, acc);
    else if (d.name.endsWith('.html') && !isShell(p)) acc.push(p);
  }
  return acc;
}
/* 카탈로그 값에 '*' 를 쓰면 접두어 패턴으로 본다 — data-m-toolbar* 처럼 엔진이 이름을
   접두어로 훑는 속성군(grid _initToolbarItems)은 개별 이름을 나열할 수 없기 때문이다. */
const cataloged = Object.values(COMP).flatMap(e => attrNamesOf(e)).map(a => a.toLowerCase());
const exact  = new Set(cataloged.filter(a => !a.includes('*')));
const prefix = cataloged.filter(a => a.endsWith('*')).map(a => a.slice(0, -1));
const isCataloged = (a) => exact.has(a) || prefix.some(p => a.startsWith(p));

const screenUse = {};
for (const p of htmlFiles(SCREENS)) {
  const html = fs.readFileSync(p, 'utf8');
  for (const m of html.matchAll(/\b(data-m-[a-z0-9]+)\s*=/gi)) {
    const a = m[1].toLowerCase();
    if (!isCataloged(a)) (screenUse[a] = screenUse[a] || new Set()).add(path.relative(WEBAPP, p));
  }
}
for (const a of Object.keys(screenUse).sort()) {
  const f = [...screenUse[a]];
  warn(`[6] '${a}' — 화면 ${f.length}곳에서 쓰는데 카탈로그에 없습니다 (예: ${f[0]})`);
}

/* ── 7. globals 선언 ↔ 구현 ────────────────────────────────────────────── */
/* 카탈로그는 "공개 API 만" 싣는다(내부 배관 제외) → 코드에 있는데 카탈로그에 없는 건 검사하지 않는다.
   반대 방향(카탈로그에 선언했는데 구현이 없다)만 잡는다.
   구현 파일은 각 네임스페이스의 file 로 찾는다($g/$t=moca.js, $g.date=date.js) — 오브젝트 이름이
   네임스페이스 표기와 다르면(예: $g.date 의 실제 리터럴은 dateLib) def.object 로 알려준다. */
const MOCA_CODE = codeOf['moca.js'] || '';
for (const [ns, def] of Object.entries(CAT.globals)) {
  const srcKey = (def.file || 'js/moca.js').replace(/^js\//, '');
  const code   = codeOf[srcKey];
  if (code === undefined) { err(`[7] globals.${ns}.file: '${def.file}' 를 찾지 못했습니다`); continue; }

  // 해당 싱글톤 블록 본문만 잘라서 그 안에 있는지 확인 (다른 오브젝트의 동명 메서드에 속지 않도록)
  // 이름에 '$'($g)가 들어가면 정규식 anchor 로 오해되므로 이스케이프 필수
  const objName = def.object || ns;
  const objEsc  = objName.replace(/\$/g, '\\$');
  /* 싱글톤(const X = {…}) 과 클래스(class X { … }) 둘 다 인정한다 — ViewGrid(2026-08-28)처럼
     인스턴스를 만드는 전역은 class 로 정의된다. 클래스 본문은 "다음 top-level 선언 전까지"로 자른다. */
  let m = code.match(new RegExp('^const ' + objEsc + ' = \\{([\\s\\S]*?)\\n\\};', 'm'));
  if (!m) m = code.match(new RegExp('^class ' + objEsc + '\\b[^{]*\\{([\\s\\S]*?)\\n\\}\\s*$', 'm'));
  if (!m) { err(`[7] ${srcKey} 에서 '${objName}' 싱글톤/클래스 정의를 찾지 못했습니다`); continue; }
  const body = m[1];
  for (const name of Object.keys(def.methods || {})) {
    // 들여쓰기는 파일마다 다르다(moca.js 탭 / date.js 는 탭·스페이스 혼재) → 선행 공백은 묻지 않는다
    // 클래스의 인스턴스 프로퍼티(.list 등)는 생성자에서 this.name = 로 붙는다 — 그 패턴도 구현으로 본다
    const asMethod = new RegExp('^[\\t ]+' + name + '\\s*[(:]', 'm').test(body);
    const asProp   = new RegExp('\\bthis\\.' + name + '\\s*=', 'm').test(body);
    if (!asMethod && !asProp)
      err(`[7] globals.${ns}.methods.${name}: 카탈로그에 선언됐지만 ${srcKey} 의 ${objName} 에 구현이 없습니다`);
  }
}

/* ── 8. scope($p) 선언 ↔ frame.load 구현 ───────────────────────────────── */
/* $p 는 frame.load 가 _scope["get"] = … 형태로 조립한다. 선언한 멤버가 실제로 붙는지 확인. */
for (const kind of ['properties', 'methods']) {
  for (const name of Object.keys(CAT.scope[kind] || {})) {
    const assigned = new RegExp('_scope\\["' + name + '"\\]\\s*=').test(MOCA_CODE);
    const literal  = new RegExp('\\b' + name + '\\s*:', 'm').test(MOCA_CODE);   // top[...] = {parameter:…} 리터럴
    if (!assigned && !literal)
      err(`[8] scope.${kind}.${name}: 카탈로그에 선언됐지만 moca.js frame.load 가 $p 에 붙이지 않습니다`);
  }
}

/* ── 9. 한 항목에 API 를 여러 개 묶지 않았는지 ─────────────────────────── */
/* 'doFilter(el) · filterRemoveAll(grd) · realtimeSearch(el) · doSort(el)' 처럼 한 잎에 여러 개를
   몰아넣으면 문서 표에서 한 칸에 4개가 뭉쳐 나와 읽을 수 없고, 개별 검색도 안 된다.
   **한 항목 = API 하나**. 별칭(setData=setValue)도 각자 항목으로 두고 설명에 '별칭'이라 적는다. */
function walkLeaves(o, path, fn) {
  for (const [k, v] of Object.entries(o || {})) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const lv = leafValue(v);
    if (lv !== null) fn(path + '.' + k, lv);
    else walkLeaves(v, path + '.' + k, fn);
  }
}
walkLeaves(CAT, '', (path, val) => {
  if (val.includes('·') || /\s\/\s/.test(val))
    err(`[9] ${path.replace(/^\./, '')}: 한 항목에 API 를 여러 개 묶었습니다 — '${val}'\n`
      + `      한 항목 = API 하나로 쪼갭니다(문서 표에서 한 칸에 뭉쳐 나와 읽을 수 없음). 별칭도 각자 항목으로.`);
});

/* ── 10. 모든 컴포넌트에 색인 정보(desc/cls)가 있는지 ────────────────────────
   컴포넌트 목록은 예전엔 (지금은 삭제된) SKILL §4 표에 손으로 적혀 있었는데, 컴포넌트를 추가해도 표는 안 고쳐져
   조용히 낡았다 — 21종 중 15종만 실려 있어 checkboxGroup 이 있는데도 못 찾고 화면에서 새로 만든
   사고가 났다(2026-07-26). 그래서 표를 없애고 카탈로그를 단일 소스로 통일했다.
   대신 "카탈로그에 색인 정보가 빠지면" 같은 구멍이 생기므로 그걸 여기서 막는다.
     desc = 한 줄 설명(무엇에 쓰는 컴포넌트인가) · cls = 화면이 붙여야 할 class('자동(...)' / '—' 포함)
   catalog-find.js --list 와 API 문서가 이 두 값을 그대로 보여준다. */
for (const [name, def] of Object.entries(COMP)) {
  if (!def.desc) err(`[10] components.${name}.desc 누락 — 한 줄 설명이 있어야 목록(catalog-find --list)에서 무엇인지 알 수 있습니다`);
  if (!def.cls)  err(`[10] components.${name}.cls 누락 — 화면이 붙일 class 를 적으세요('자동(moca_xxx)' 또는 '—' 도 명시)`);
}

/* ── 11. aka(설계서에 적히는 다른 이름) 형식 ──────────────────────────────
   검색이 별칭을 이름처럼 다루므로(MCP 는 똑같으면 맨 위) 다른 컴포넌트의 진짜 이름과 겹치면 엉뚱한 것이 위로 온다. */
{
  const realNames = new Map();
  for (const [name, def] of Object.entries(COMP)) [name].concat(def.types || []).forEach((n) => realNames.set(String(n).toLowerCase(), name));
  for (const [name, def] of Object.entries(COMP)) {
    if (def.aka === undefined) continue;
    if (!Array.isArray(def.aka)) { err(`[11] components.${name}.aka 는 문자열 배열이어야 합니다`); continue; }
    const seen = new Set();
    for (const a of def.aka) {
      const k = String(a || '').trim().toLowerCase();
      if (typeof a !== 'string' || !k) { err(`[11] components.${name}.aka 에 빈 값이 있습니다`); continue; }
      if (seen.has(k)) err(`[11] components.${name}.aka '${a}' 중복`);
      seen.add(k);
      const owner = realNames.get(k);
      if (owner && owner !== name) err(`[11] components.${name}.aka '${a}' 는 ${owner} 의 실제 이름입니다 — 별칭으로 쓰면 검색이 ${name} 을 그 위에 올립니다`);
    }
  }
}

/* ── 12. patterns(화면 유형 색인) — 가리키는 것이 실제로 있는가 ──────────────
   색인은 규칙 본문 없이 컴포넌트·규칙 절·템플릿을 가리키기만 한다. 가리킨 것이 사라지면 조용히 틀린 안내가 된다. */
{
  const RULES = fs.readFileSync(path.join(__dirname, 'moca-rag', 'moca-rules.md'), 'utf8');
  const TPL_BASE = path.join(SCREENS, 'demo');
  for (const [key, p] of Object.entries(CAT.patterns || {})) {
    for (const f of ['title', 'use', 'rule']) if (!p[f]) err(`[12] patterns.${key}.${f} 누락`);
    if (!Array.isArray(p.aka) || !p.aka.length) err(`[12] patterns.${key}.aka 가 비었습니다 — 설계서 말로 찾는 색인입니다`);
    for (const c of p.comps || []) if (!COMP[c]) err(`[12] patterns.${key}.comps '${c}' — components 에 없는 키입니다`);
    for (const sec of String(p.rule || '').match(/§[\d-]+/g) || [])
      if (!new RegExp('^## ' + sec.slice(1).replace(/-/g, '\\-') + '\\.', 'm').test(RULES)) err(`[12] patterns.${key}.rule ${sec} — moca-rules.md 에 그 절이 없습니다`);
    if (p.template && !fs.existsSync(path.join(TPL_BASE, p.template))) err(`[12] patterns.${key}.template '${p.template}' 파일이 없습니다(system/demo 기준)`);
  }
}

/* ── 리포트 ────────────────────────────────────────────────────────────── */
console.log(`catalog-check — 컴포넌트 ${Object.keys(classes).length}개 / 카탈로그: components ${Object.keys(COMP).length} · `
          + `globals ${Object.keys(CAT.globals).map(g => g + '(' + Object.keys(CAT.globals[g].methods || {}).length + ')').join(' ')} · `
          + `scope(속성 ${Object.keys(CAT.scope.properties).length}/메서드 ${Object.keys(CAT.scope.methods).length})\n`);
if (errors.length) { console.log(`오류 ${errors.length}건`);   errors.forEach(e => console.log('  ✗ ' + e)); console.log(); }
if (warns.length)  { console.log(`경고 ${warns.length}건 (문서 누락 후보)`); warns.forEach(w => console.log('  ! ' + w)); console.log(); }
if (!errors.length && !warns.length) console.log('정합성 이상 없음 ✅');
else if (!errors.length) console.log(`구조적 불일치 없음 ✅ ${STRICT ? '(--strict: 경고를 실패로 취급)' : '(경고는 실패로 치지 않음 — --strict 로 바꿀 수 있음)'}`);

process.exit(errors.length || (STRICT && warns.length) ? 1 : 0);
