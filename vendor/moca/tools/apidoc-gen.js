#!/usr/bin/env node
/*
 * apidoc-gen — catalog.js → docs/moca-api.html 전량 생성
 * ==========================================================================
 * 문서는 **카탈로그만 보고** 만든다. 손으로 쓴 내용을 섞지 않는다 —
 * 섞으면 생성할 때마다 날아가거나, 생성기를 못 돌리게 되기 때문.
 * 설명·시그니처를 고치려면 catalog.js 를 고치고 다시 생성한다.
 *
 *   실행)  node src/main/webapp/vendor/moca/tools/apidoc-gen.js
 *
 * 카탈로그의 잎은 { attr|sig|value|prop, desc } 형태(순수 데이터)라 vm 로드만으로 충분하다.
 * 반응형: 표는 좁은 화면에서 카드로 접히고(가로 스크롤 안 씀), 고정 px 폭을 쓰지 않는다.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MOCA = path.resolve(__dirname, '..');
const OUT = path.join(MOCA, 'docs', 'moca-api.html');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(MOCA, 'js', 'catalog.js'), 'utf8'), ctx);
const CAT = ctx.MOCA_CATALOG;
if (!CAT || !CAT.components) { console.error('catalog.js 를 읽지 못했습니다.'); process.exit(1); }

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* 설명을 「설명문」 + 「예제 코드」로 쪼갠다.
   카탈로그 desc 는 '…설명… 예) 코드' 형태(112건, 예) 는 항상 1개).
   한 줄로 이어붙이면 설명과 코드가 구분이 안 돼 읽기 어렵다 → 코드는 아래 코드박스로 뺀다. */
/* 카탈로그 desc 의 **강조** 표기를 굵게 렌더한다 — 종전엔 별표가 그대로 노출됐다(14곳, 2026-08-28 발견).
   이스케이프 뒤에 적용하므로 주입 위험이 없고, 예제 코드에는 적용하지 않는다. */
const bold = (s) => s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

const fmtDesc = (d) => {
  if (!d) return '';
  const m = String(d).match(/^([\s\S]*?)\s*예\)\s*([\s\S]+)$/);
  if (!m) return bold(esc(d));
  const text = m[1].trim();
  const code = m[2].trim();
  return (text ? `<span class="dt">${bold(esc(text))}</span>` : '')
       + `<pre class="ex"><code>${esc(code)}</code><button class="cp" type="button" aria-label="예제 복사">복사</button></pre>`;
};

const LEAF = ['attr', 'sig', 'value', 'prop'];
const leafOf = (v) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  for (const f of LEAF) if (typeof v[f] === 'string') return { val: v[f], desc: v.desc, opts: v.options };
  return null;
};

/* 메서드가 받는 옵션 키 목록(catalog 잎의 options) — 설명문에만 두면 무엇이 허용되는지 한눈에 안 보인다.
   $p.code 가 첫 사례: 옵션을 모르는 채 table·column 을 지어내 빈 콤보가 나갔다(2026-09-22) */
const optsHtml = (o) => (o && typeof o === 'object' && Object.keys(o).length)
  ? `<dl class="opts">` + Object.entries(o).map(([k, d]) => `<dt><code>${esc(k)}</code></dt><dd>${esc(d)}</dd>`).join('') + `</dl>`
  : '';

/* {key:{attr,desc}} → 표. 중첩(td/th/col …)이면 하위 표를 재귀로 */
function renderGroup(obj, title) {
  if (!obj) return '';
  const rows = [], subs = [];
  for (const [k, v] of Object.entries(obj)) {
    const lf = leafOf(v);
    if (lf) rows.push({ k, ...lf });
    else if (v && typeof v === 'object' && !Array.isArray(v)) subs.push([k, v]);
  }
  let h = '';
  if (rows.length) {
    h += `<div class="tbl">`;
    for (const r of rows) {
      /* 카탈로그의 key 는 표시하지 않는다 — 문서를 보는 사람은 HTML 에 '속성명'을, JS 에 '시그니처'를
         쓰지 key 를 쓰지 않는다. 메서드는 key 가 시그니처에 그대로 들어 있어(153/153) 완전 중복이고
         (openPop(option) 아래 openPop), 속성/이벤트의 key(rowSelected)도 카탈로그 내부 식별자다. */
      h += `
<div class="row"><div class="k"><code>${esc(r.val)}</code></div><div class="d">${fmtDesc(r.desc)}${optsHtml(r.opts)}</div></div>`;
    }
    h += `</div>`;
  }
  for (const [k, v] of subs) h += `<h5>${esc(title)}.<span class="sub">${esc(k)}</span></h5>` + renderGroup(v, title + '.' + k);
  return h;
}

const SECT = { attrs: '속성', attrValues: '속성값', events: '이벤트', properties: '프로퍼티', methods: '메서드' };

/* ── 본문 ── */
let toc = '', body = '';

/* components */
toc += `<div class="toc-g">컴포넌트</div>`;
body += `<section id="components"><h2>컴포넌트</h2>
<p class="lead">화면 HTML 에 <code>data-m-type="…"</code> 으로 배치하고, 스크립트에서 <code>$p.get('id')</code> 로 인스턴스를 얻어 메서드를 호출합니다.</p>`;
for (const [cls, e] of Object.entries(CAT.components)) {
  const id = 'c-' + cls;
  toc += `<a href="#${id}">${esc(cls)}</a>`;
  body += `<article id="${id}" class="card"><h3>${esc(cls)}</h3><div class="types">`;
  for (const t of e.types || []) body += `<code>data-m-type="${esc(t)}"</code>`;
  body += `</div>`;
  /* 한 줄 설명 + 화면이 붙일 class — 카탈로그가 컴포넌트 목록의 단일 소스라 여기에도 그대로 싣는다 */
  if (e.desc) body += `<p class="cdesc">${esc(e.desc)}</p>`;
  if (e.cls)  body += `<p class="ccls">class <code>${esc(e.cls)}</code></p>`;
  if (e.aka && e.aka.length) body += `<p class="ccls">다른 이름 ${e.aka.map(esc).join(', ')}</p>`;
  for (const s of ['attrs', 'attrValues', 'events', 'properties', 'methods']) {
    if (!e[s]) continue;
    body += `<h4>${SECT[s]}</h4>` + renderGroup(e[s], s);
  }
  body += `</article>
`;
}
body += `</section>`;

/* globals */
toc += `<div class="toc-g">전역</div>`;
body += `<section id="globals"><h2>전역 오브젝트</h2>
<p class="lead">어느 화면에서나 바로 쓰는 싱글톤입니다. 공개 API 만 싣습니다(엔진 내부 배관 제외).</p>`;
for (const [ns, def] of Object.entries(CAT.globals)) {
  toc += `<a href="#g-${ns}">${esc(ns)}</a>`;
  body += `<article id="g-${ns}" class="card"><h3>${esc(ns)}</h3>`;
  if (def.file) body += `<div class="types"><code>${esc(def.file)}</code></div>`;
  body += renderGroup(def.methods, 'methods') + `</article>`;
}
body += `</section>`;

/* scope */
toc += `<div class="toc-g">스코프</div><a href="#scope">$p</a>`;
body += `<section id="scope"><h2>화면 스코프 <code>${esc(CAT.scope.global || '$p')}</code></h2>
<p class="lead">화면마다 하나씩 생기는 스코프입니다. <b>화면의 모든 함수·변수는 <code>$p</code> 하위에 붙입니다.</b></p><article class="card">`;
for (const [k, label] of [['properties', '속성'], ['methods', '메서드'], ['hooks', '훅']]) {
  if (!CAT.scope[k]) continue;
  body += `<h4>${label}</h4>` + renderGroup(CAT.scope[k], k);
}
body += `</article></section>`;

/* patterns — 화면 유형 색인(설계서 말 → 무엇으로 짜나). 만드는 법의 원본은 moca-rules.md 라 절만 가리킨다 */
if (CAT.patterns) {
  toc += `<div class="toc-g">화면 유형</div><a href="#patterns">유형 색인</a>`;
  body += `<section id="patterns"><h2>화면 유형</h2>
<p class="lead">설계서에 적히는 화면 유형별로 무엇으로 짜는지 정리한 색인입니다. 자세한 규칙은 <code>moca-rules.md</code> 의 해당 절에 있습니다.</p><article class="card">`;
  for (const [key, p] of Object.entries(CAT.patterns)) {
    body += `<h4 id="p-${esc(key)}">${esc(p.title)}${p.none ? ' — 엔진에 없음' : ''}</h4><p class="cdesc">${esc(p.use)}</p>`
      + `<p class="ccls">${(p.comps || []).length ? '쓰는 것 ' + p.comps.map((c) => `<a href="#c-${esc(c)}">${esc(c)}</a>`).join(', ') + ' · ' : ''}규칙 ${esc(p.rule)}${p.template ? ' · 템플릿 <code>' + esc(p.template) + '</code>' : ''}</p>`
      + `<p class="ccls">다른 이름 ${(p.aka || []).map(esc).join(', ')}</p>`;
  }
  body += `</article></section>`;
}

const now = new Date();
const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>MOCA API</title>
<link rel="icon" type="image/svg+xml" href="../images/bl_mark.svg">
<style>
/* 이 파일은 tools/apidoc-gen.js 가 catalog.js 로부터 생성합니다. 직접 수정하지 마세요. */
*{box-sizing:border-box;margin:0;padding:0}
:root{
  --bg:#0b1016; --bg2:#111823; --card:#151d2a; --line:#243040;
  --tx:#dfe7f0; --tx2:#93a3b8; --acc:#4d9dff; --code:#0d1420; --codetx:#8fd6ff;
  /* 헤더 높이 단일 소스 — 헤더는 "내용만큼 높아지는" 게 아니라 이 값으로 고정(항상 한 줄).
     sticky 제목(h3)·목차(top)·앵커 여백(scroll-margin)·스크롤스파이(JS)가 전부 이 변수를 참조하므로,
     예전처럼 기기 폭마다 헤더가 1줄/2줄(60px/92px)로 달라져 실측해 하드코딩할 일이 없다. */
  --hd-h:56px;
}
html{-webkit-text-size-adjust:100%}
body{background:var(--bg);color:var(--tx);font:15px/1.7 -apple-system,"Segoe UI","Malgun Gothic",sans-serif;
     word-break:keep-all;overflow-wrap:anywhere}
code{font-family:ui-monospace,"Cascadia Mono",Consolas,monospace;font-size:.88em;
     background:var(--code);color:var(--codetx);padding:.12em .4em;border-radius:4px}
/* 헤더 — 높이는 --hd-h 로 고정하고 절대 줄바꿈하지 않는다(한 줄 통일).
   좁은 화면에서 meta 가 길면 두 줄로 접히는 대신 말줄임(…)으로 잘린다. */
.hd{position:sticky;top:0;z-index:10;background:rgba(11,16,22,.92);backdrop-filter:blur(8px);
    border-bottom:1px solid var(--line);height:var(--hd-h);padding:0 20px;
    display:flex;gap:12px;align-items:center;flex-wrap:nowrap;overflow:hidden}
.hd h1{font-size:18px;letter-spacing:.3px;flex-shrink:0}
/* ← 돌아가기 — 문서는 홈페이지에서 팝업(PC)/같은 탭(모바일)으로 열린다.
   특히 모바일에서 "홈페이지로 돌아갈 길"을 헤더에 명시적으로 둔다(뒤로가기와 같은 동작). */
.hd-back{flex-shrink:0;width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;
         border:1px solid var(--line);border-radius:8px;background:var(--bg2);color:var(--tx);
         font-size:16px;line-height:1;cursor:pointer;padding:0}
.hd-back:hover{border-color:var(--acc);color:var(--acc)}
.hd .meta{color:var(--tx2);font-size:12px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wrap{display:flex;gap:28px;max-width:1180px;margin:0 auto;padding:24px 20px 80px}
/* 목차 — 데스크톱은 사이드 고정, 모바일은 상단 가로 스크롤 */
.toc{position:sticky;top:calc(var(--hd-h) + 14px);align-self:start;flex:0 0 190px;max-height:calc(100vh - var(--hd-h) - 40px);overflow:auto;
     border-right:1px solid var(--line);padding-right:14px}
.toc a{display:block;color:var(--tx2);text-decoration:none;padding:4px 6px;border-radius:5px;font-size:13px;
       border-left:3px solid transparent}
.toc a:hover{background:var(--bg2);color:var(--tx)}
/* 현재 보고 있는 항목 — 스크롤을 따라 JS 가 .on 을 옮긴다.
   색만으로 구분하지 않는다(색각 이상 대응): 좌측 바 + 굵기 + 배경을 함께 준다. */
.toc a.on{background:var(--acc);color:#04121f;font-weight:700;border-left-color:#04121f}
.toc-g{color:var(--acc);font-size:11px;font-weight:700;letter-spacing:.8px;margin:14px 0 4px;text-transform:uppercase}
/* 마지막 항목이 스크롤 영역 바닥에 붙지 않도록 실제 콘텐츠 뒤에 여유 공간을 둔다. */
.toc-list::after{content:'';display:block;grid-column:1/-1;height:28px}
main{flex:1;min-width:0}
h2{font-size:22px;margin:28px 0 6px;padding-bottom:8px;border-bottom:2px solid var(--acc)}
.lead{color:var(--tx2);font-size:14px;margin-bottom:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px 18px;margin:14px 0}
/* 컴포넌트 이름은 sticky — 카드가 길어서(Grid 는 7,700px, 화면 10개 분량) 스크롤하면 제목이
   사라지고 "지금 보는 게 어느 컴포넌트인지" 알 수 없었다. 페이지 헤더(60px) 바로 아래에 붙인다.
   ※ 각 행에 컴포넌트명을 반복해 넣는 방법도 있지만 같은 단어가 411번 나와 잡음이 된다.
   좌우 마진은 카드 padding(18px) 만큼 음수로 빼서 배경이 카드 폭을 꽉 채우게 한다
   (안 그러면 스크롤되는 내용이 제목 좌우로 비쳐 보인다). */
h3{position:sticky;top:var(--hd-h);z-index:5;
   background:var(--card);border-bottom:1px solid var(--line);
   margin:-16px -18px 0;padding:11px 18px 9px;
   border-radius:9px 9px 0 0;
   font-size:17px;color:var(--acc)}
.types{padding-top:8px}
h4{font-size:13px;color:var(--tx2);text-transform:uppercase;letter-spacing:.8px;margin:16px 0 6px}
h5{font-size:12px;color:var(--tx2);margin:12px 0 4px}
h5 .sub{color:var(--acc)}
.types{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 4px}
.cdesc{margin:6px 0 2px;color:var(--ink);font-size:14px}
.ccls{margin:0 0 6px;color:var(--muted);font-size:12.5px}
/* 표 — <table> 대신 grid. 좁아지면 자동으로 카드처럼 접힌다(가로 스크롤 없음) */
.tbl{border:1px solid var(--line);border-radius:8px;overflow:hidden}
.row{display:grid;grid-template-columns:minmax(180px,34%) 1fr;gap:0;border-top:1px solid var(--line)}
.row:first-child{border-top:0}
.k{padding:9px 12px;background:var(--bg2);border-right:1px solid var(--line);min-width:0}
.d{padding:9px 12px;color:var(--tx);font-size:13.5px;min-width:0}
.d .dt{display:block}
/* 예제 코드박스 — 설명 아래에 별도 블록으로. 좌측 액센트 바로 "예제"임을 표시.
   가장 긴 예제가 122자라 좁은 화면에서 넘친다 → 박스 안에서 줄바꿈시킨다(가로 스크롤 금지).
   body 의 overflow-wrap:anywhere 를 그대로 두면 식별자 중간이 잘리므로 break-word 로 덮는다. */
.d .opts{display:grid;grid-template-columns:max-content 1fr;gap:3px 12px;margin:8px 0 2px}
.d .opts dt,.d .opts dd{margin:0}
.d .ex{position:relative;display:block;margin:7px 0 1px;padding:8px 10px;
       background:var(--code);border:1px solid var(--line);border-left:3px solid var(--acc);
       border-radius:5px;overflow:hidden}
/* 복사 버튼 — 평소엔 은은하게, 박스에 hover/focus 하면 또렷하게.
   코드가 버튼에 가리지 않도록 code 쪽에 우측 여백을 준다(모바일은 항상 보이므로 특히 필요). */
.d .ex code{padding-right:46px}
.d .ex .cp{position:absolute;top:5px;right:5px;z-index:1;
           background:var(--bg2);color:var(--tx2);border:1px solid var(--line);
           border-radius:4px;padding:3px 8px;font-size:11px;line-height:1.4;cursor:pointer;
           opacity:.45;transition:opacity .12s,color .12s,border-color .12s}
.d .ex:hover .cp, .d .ex .cp:focus-visible{opacity:1}
.d .ex .cp:hover{color:var(--acc);border-color:var(--acc)}
.d .ex .cp.ok{opacity:1;color:#04121f;background:var(--acc);border-color:var(--acc);font-weight:700}
@media (hover:none){ .d .ex .cp{opacity:.9} }   /* 터치기기는 hover 가 없으니 항상 보이게 */
.d .ex code{background:transparent;padding:0;color:var(--codetx);
            font-size:12.5px;line-height:1.6;
            white-space:pre-wrap;overflow-wrap:break-word;word-break:normal;display:block}
/* 앵커 점프 시 sticky 헤더가 제목을 가리지 않도록 */
section, article{scroll-margin-top:calc(var(--hd-h) + 14px)}

/* 목차 버튼 — 데스크톱에선 숨김(사이드바가 항상 보이므로) */
.toc-btn, .toc-dim{display:none}

@media (max-width:860px){
  /* 헤더 meta 는 날짜만 — 집계 문구(컴포넌트/전역/스코프)는 좁은 화면에서 잘려 반쪽만 보이느니 숨긴다 */
  .meta-x{display:none}
  .wrap{flex-direction:column;gap:0;padding:16px 14px 80px}

  /* ── 목차: 가로스크롤 칩 금지 ──────────────────────────────────
     칩을 가로로 늘어놓으면 "가로로 훑어야 원하는 항목을 찾는" 구조가 된다.
     대신 평소엔 접어두고, 버튼으로 전체 목록을 덮어 띄운다.
     이 버튼은 화면 어디서나 떠 있으므로 **섹션으로 점프한 뒤 돌아오는 길**도 된다. */
  .toc-btn{display:flex;align-items:center;gap:6px;position:fixed;right:14px;bottom:14px;z-index:30;
           background:var(--acc);color:#04121f;border:0;border-radius:24px;
           padding:11px 18px;font-size:14px;font-weight:700;cursor:pointer;
           box-shadow:0 4px 16px rgba(0,0,0,.5)}
  .toc-dim{display:none;position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:31}
  .toc{position:fixed;inset:auto 0 0 0;z-index:32;
       max-height:78vh;overflow-y:auto;overflow-x:hidden;   /* 세로로만 스크롤 */
       background:var(--card);border:0;border-top:2px solid var(--acc);
       border-radius:14px 14px 0 0;padding:8px 14px 20px;margin:0;
       transform:translateY(101%);transition:transform .18s ease-out;
       box-shadow:0 -8px 24px rgba(0,0,0,.5)}
  /* 목록은 2열로 감싼다 — 세로로 길어지는 것보다 훑기 쉽고, 가로스크롤이 없다 */
  .toc-list{display:grid;grid-template-columns:1fr 1fr;gap:4px}
  .toc a{display:block;background:var(--bg2);border:1px solid var(--line);border-radius:6px;
         border-left-width:1px;
         padding:10px 8px;font-size:13px;text-align:center;
         white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  /* 패널을 열었을 때 "지금 어디인지" 바로 보이도록 — 데스크톱과 같은 .on 을 쓴다.
     「맨 위로」(.toc-top)와 같은 액센트색이라 테두리로 구분한다. */
  .toc a.on{background:var(--acc);color:#04121f;border-color:#04121f}
  .toc-g{display:block;grid-column:1/-1;margin:10px 0 2px}
  .toc-top{grid-column:1/-1;background:var(--acc) !important;color:#04121f !important;
           border-color:var(--acc) !important;font-weight:700}

  /* 열림 상태 — 체크박스 해킹(JS 없이도 동작) */
  #tocOpen:checked ~ .toc{transform:translateY(0)}
  #tocOpen:checked ~ .toc-dim{display:block}
  #tocOpen:checked ~ .toc-btn{display:none}

  /* 표 → 카드: 이름 위 / 설명 아래 */
  .row{grid-template-columns:1fr}
  .k{border-right:0;border-bottom:1px solid var(--line)}
  .card{padding:12px 12px}
  h2{font-size:19px}
  /* sticky 제목 top 은 데스크톱과 같은 var(--hd-h) — 헤더가 한 줄 고정이라 기기별 실측이 필요 없다.
     카드 padding 이 12px 이라 음수 마진만 그에 맞춰 다시 준다. */
  h3{margin:-12px -12px 0;padding:9px 12px 8px;font-size:16px}
}
@media (min-width:861px){ .toc-list{display:block} }
</style>
</head>
<body>
<div class="hd">
  <button type="button" class="hd-back" id="hdBack" title="돌아가기" aria-label="돌아가기">←</button>
  <h1>MOCA API</h1>
  <!-- 생성 출처(catalog.js/apidoc-gen)는 문서를 보는 사람에게 필요없는 내부 사정이라 노출하지 않는다.
       개발자용 안내는 아래 <style> 첫 줄 주석에 있다(화면엔 안 보임). -->
  <!-- 집계(컴포넌트/전역/스코프)는 별도 태그 — 모바일에선 날짜만 남기고 숨긴다(.meta-x) -->
  <span class="meta">업데이트 ${stamp}<span class="meta-x"> · 컴포넌트 ${Object.keys(CAT.components).length} · 전역 ${Object.keys(CAT.globals).length} · 스코프 1</span></span>
</div>
<div class="wrap">
  <!-- 목차 — 모바일에선 접이식 오버레이(아래 .toc-btn 으로 염). 체크박스 해킹이라 JS 없이도 열고 닫힌다 -->
  <input type="checkbox" id="tocOpen" hidden>
  <label class="toc-dim" for="tocOpen" aria-hidden="true"></label>
  <nav class="toc" aria-label="목차">
    <div class="toc-list">
      <a class="toc-top" href="#top">↑ 맨 위로</a>
      ${toc}
    </div>
  </nav>
  <label class="toc-btn" for="tocOpen" role="button" tabindex="0">☰ 목차</label>
  <main>${body}</main>
</div>
<script>
/* ← 돌아가기 — 문서가 어떻게 열렸든 "왔던 곳"으로 돌아간다.
   PC 팝업(window.open, opener 있음) → 창 닫기 / 같은 탭 이동(모바일) → 뒤로가기 /
   직접 링크·새 탭 첫 진입(히스토리 없음) → 홈페이지로. */
(function(){
  document.getElementById('hdBack').addEventListener('click', function(){
    if (window.opener && !window.opener.closed) { window.close(); return; }
    if (history.length > 1) { history.back(); return; }
    location.href = '/system/homepage/index.html';
  });
})();

/* 목차 동작 — CSS 체크박스 해킹만으로 안 되는 두 가지만 JS 로 처리한다. */
(function(){
  var cb = document.getElementById('tocOpen');
  document.querySelector('.toc').addEventListener('click', function(e){
    var a = e.target.closest('a');
    if (!a) return;
    /* ① 항목을 고르면 패널을 닫는다 — 안 닫으면 점프 결과가 패널에 가려 안 보인다 */
    cb.checked = false;
    /* ② "맨 위로"는 앵커로 안 된다. #top 을 sticky 헤더에 걸면 브라우저가
          "이미 뷰포트 상단에 있다"고 보고 스크롤하지 않는다(실제로 겪음).
          문서 최상단으로 직접 스크롤한다. */
    if (a.classList.contains('toc-top')) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      history.replaceState(null, '', location.pathname);
    }
  });
  /* 뒤로가기로 패널이 열린 채 남지 않도록 */
  window.addEventListener('hashchange', function(){ cb.checked = false; });
})();

/* 목차 현재위치 표시 — 클릭뿐 아니라 스크롤을 따라 움직인다.
   (클릭 시점에만 표시하면 스크롤하는 순간 실제 위치와 어긋난다) */
(function(){
  var toc = document.querySelector('.toc');
  var links = {};
  toc.querySelectorAll('a[href^="#"]').forEach(function(a){
    var id = a.getAttribute('href').slice(1);
    if (id) links[id] = a;
  });
  var targets = [].slice.call(document.querySelectorAll('article[id], section[id]'))
                  .filter(function(t){ return links[t.id]; });
  if (!targets.length) return;

  var cur = null;
  var tocScrollLock = null;
  function activate(target, keepTocScroll){
    if (!target || !links[target.id] || target === cur) return;
    if (cur && links[cur.id]) links[cur.id].classList.remove('on');
    cur = target;
    var a = links[cur.id];
    a.classList.add('on');

    /* 목차(사이드바)가 스크롤되므로, 표시된 항목이 목차 밖에 있으면 표시해도 안 보인다.
       → 목차 안에서만 스크롤해 보이게 한다. scrollIntoView 는 페이지까지 움직이므로 쓰지 않는다. */
    if (!keepTocScroll && toc.scrollHeight > toc.clientHeight) {
      var t = a.offsetTop - toc.offsetTop;
      if (t < toc.scrollTop) toc.scrollTop = t - 8;
      else if (t + a.offsetHeight > toc.scrollTop + toc.clientHeight) toc.scrollTop = t + a.offsetHeight - toc.clientHeight + 8;
    }
  }
  /* 문서 끝쪽 항목은 남은 본문이 짧아 제목이 헤더 기준선까지 올라오지 못할 수 있다.
     해시 이동은 사용자가 고른 항목을 정확히 알고 있으므로 즉시 선택 표시한다.
     이후 실제 스크롤이 발생하면 spy 가 다시 현재 읽는 구간을 추적한다. */
  function activateHash(){
    var id = decodeURIComponent(location.hash.slice(1));
    var target = id && document.getElementById(id);
    if (target && links[id]) activate(target);
  }
  function activateLink(e){
    var a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains('toc-top')) return;
    var id = decodeURIComponent(a.getAttribute('href').slice(1));
    var target = id && document.getElementById(id);
    if (!target || !links[id]) return;
    /* 브라우저 기본 해시 점프와 선택상태 갱신을 따로 실행하면 일부 환경에서 문서 맨 위로 튄다.
       기본 이동을 막고 sticky 헤더 높이를 뺀 실제 섹션 위치로 한 번만 이동한다.
       클릭한 링크는 이미 목차 안에 보이므로 왼쪽 목차의 현재 스크롤 위치는 그대로 보존한다. */
    e.preventDefault();
    var tocTop = toc.scrollTop;
    tocScrollLock = tocTop;
    activate(target, true);
    var top = Math.max(0, window.scrollY + target.getBoundingClientRect().top - (hdH + 14));
    history.pushState(null, '', '#' + id);
    window.scrollTo({ top: top });
    toc.scrollTop = tocTop;
    /* window scroll 이벤트의 requestAnimationFrame 추적까지 끝난 뒤 잠금을 푼다.
       한 프레임만 복원하면 두 번째 클릭부터 뒤늦은 spy 가 목차를 다시 맨 위로 움직인다. */
    requestAnimationFrame(function(){
      toc.scrollTop = tocTop;
      requestAnimationFrame(function(){
        toc.scrollTop = tocTop;
        if (tocScrollLock === tocTop) tocScrollLock = null;
      });
    });
  }
  /* 헤더 높이는 CSS 변수(--hd-h)가 단일 소스 — JS 도 그 값을 읽어 쓴다(하드코딩 금지) */
  var hdH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hd-h')) || 60;
  function spy(){
    /* 헤더 아래로 지나간 것 중 마지막 = 지금 보고 있는 구간.
       IntersectionObserver 대신 이 방식을 쓴 이유: 대상이 22개뿐이라 비용이 무시할 수준이고,
       "헤더 바로 아래에 뭐가 있나"를 그대로 계산해서 sticky 제목과 항상 일치한다. */
    var found = targets[0];
    for (var i = 0; i < targets.length; i++) {
      if (targets[i].getBoundingClientRect().top - (hdH + 14) <= 0) found = targets[i];
    }
    if (tocScrollLock !== null) {
      toc.scrollTop = tocScrollLock;
      return;
    }
    activate(found);
  }
  var tick = false;
  addEventListener('scroll', function(){
    if (tick) return;
    tick = true;
    requestAnimationFrame(function(){ spy(); tick = false; });
  }, { passive: true });
  addEventListener('resize', spy, { passive: true });
  spy();
  activateHash();
  toc.addEventListener('click', activateLink);
  addEventListener('hashchange', activateHash);
})();

/* 예제 코드박스 '복사' — 개발자가 샘플을 바로 가져다 쓰도록. */
(function(){
  /* navigator.clipboard 는 보안 컨텍스트(https/localhost)에서만 존재한다.
     운영은 https(https://teammoca.co.kr)라 정상 경로를 타지만, 사내망 http 미러·
     file:// 로 직접 열기·구형 브라우저에서는 없을 수 있으므로 execCommand 폴백을 함께 둔다. */
  function copyText(t){
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function(res, rej){
      var ta = document.createElement('textarea');
      ta.value = t;
      ta.setAttribute('readonly','');
      ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);   // iOS
      var ok = false;
      try { ok = document.execCommand('copy'); } catch(e) {}
      document.body.removeChild(ta);
      ok ? res() : rej(new Error('copy failed'));
    });
  }
  document.addEventListener('click', function(e){
    var btn = e.target.closest('.ex .cp');
    if (!btn) return;
    var code = btn.parentElement.querySelector('code');
    copyText(code.innerText).then(function(){
      btn.textContent = '복사됨';
      btn.classList.add('ok');
    }).catch(function(){
      btn.textContent = '실패';        // 조용히 넘어가지 않는다 — 안 됐으면 안 됐다고 알린다
    }).then(function(){
      setTimeout(function(){ btn.textContent = '복사'; btn.classList.remove('ok'); }, 1200);
    });
  });
})();
</script>
</body>
</html>
`;

/* ── 자체 검사 — 규칙을 글로만 두면 생성기를 고칠 때 조용히 깨진다 ─────────
   moca-apidoc.md 에 적힌 규칙을 여기서 실제로 강제한다. 하나라도 어기면 쓰지 않고 실패.
   (카탈로그의 catalog-check 와 같은 원칙: 규칙은 문서가 아니라 검사로 지킨다) */
const exPected = (() => {   // '예)' 를 가진 desc 수 = 나와야 할 코드박스 수
  let n = 0;
  (function w(o){ for (const v of Object.values(o || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v)) { if (typeof v.desc === 'string' && v.desc.includes('예)')) n++; w(v); }
  }})(CAT);
  return n;
})();
/* 설명문(예제 코드 앞부분)에 HTML 태그를 쓴 desc — 문서는 desc 를 escape 해서 넣으므로
   <b>강조</b> 라고 적으면 화면에 태그가 그대로 보인다(2026-07-31 getToday 실측).
   카탈로그 desc 는 **순수 텍스트**여야 한다 — 코드어시스트 툴팁 등 HTML 이 아닌 소비자도 있기 때문.
   강조가 필요하면 ★ · 「」 처럼 글자로 한다. 예제 코드 안의 태그는 정상(그대로 보여야 한다). */
const htmlInDesc = (() => {
  const bad = [];
  (function w(o, path) { for (const [k, v] of Object.entries(o || {})) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    if (typeof v.desc === 'string') {
      const text = v.desc.split(/\s*예\)\s*/)[0];          // 설명문만 검사(예제 코드는 제외)
      /* 실제 HTML 태그 이름만 본다 — `wdash_layout_<pageId>` 같은 자리표시자를 태그로 오인하지 않도록
         (모든 <…> 를 잡으면 오탐이 난다: 실제로 Widget.pageId 설명이 걸렸다) */
      if (/<\/?(b|i|em|strong|u|br|hr|p|div|span|code|pre|small|a|img)\b[^>]*>/i.test(text)) bad.push(path + '.' + k);
    }
    w(v, path + '.' + k);
  }})(CAT, '');
  return bad;
})();
const cnt = (re) => (html.match(re) || []).length;
const RULES = [
  ['설명문에 HTML 태그 금지',             () => htmlInDesc.length === 0,
                                          () => '문서에 태그가 그대로 보인다 — ' + htmlInDesc.join(', ')],
  ['예제는 코드박스로 낸다',              () => cnt(/class="ex"/g) === exPected,
                                          () => `코드박스 ${cnt(/class="ex"/g)} ≠ 예제 있는 설명 ${exPected}`],
  ['코드박스마다 복사 버튼',              () => cnt(/class="cp"/g) === cnt(/class="ex"/g),
                                          () => `복사버튼 ${cnt(/class="cp"/g)} ≠ 코드박스 ${cnt(/class="ex"/g)}`],
  ['복사 폴백(execCommand) 유지',         () => /execCommand\('copy'\)/.test(html), () => '보안 컨텍스트가 아닌 환경에서 복사가 죽는다'],
  ['모바일 목차: 플로팅 버튼',            () => /class="toc-btn"/.test(html),       () => '점프 후 돌아올 길이 사라진다'],
  ['모바일 목차: 가로스크롤 칩 금지',     () => !/\.toc\{[^}]*white-space:nowrap[^}]*\}/.test(html.split('@media')[0]),
                                          () => '데스크톱 목차에 nowrap — 가로로 훑게 된다'],
  ['「맨 위로」는 앵커가 아닌 scrollTo',  () => /scrollTo\(\{\s*top:\s*0/.test(html), () => 'sticky 헤더 때문에 앵커로는 안 움직인다'],
  ['컴포넌트명 sticky',                   () => /h3\{position:sticky/.test(html),    () => '긴 카드에서 어느 API 인지 알 수 없다'],
  /* 표시(CSS)와 추적(JS) 둘 다 봐야 한다. 한쪽만 보면 반쪽이 사라져도 통과한다.
     CSS 는 @media 앞(=데스크톱 기본)에 있는지까지 확인 — 모바일 규칙만 남아도 PC 에선 표시가 없다. */
  ['목차 현재위치 표시(PC)',              () => /\.toc a\.on\{/.test(html.split('@media')[0]), () => 'PC 목차에서 현재 위치를 알 수 없다'],
  ['목차 선택 즉시 표시',                 () => /function activateHash\(\)/.test(html) && /toc\.addEventListener\('click', activateLink\)/.test(html) && /addEventListener\('hashchange', activateHash\)/.test(html), () => '문서 끝 항목이나 같은 항목을 다시 눌렀을 때 선택 표시가 안 된다'],
  ['목차 클릭 위치 이동',                 () => /e\.preventDefault\(\);[\s\S]*?target\.getBoundingClientRect\(\)\.top[\s\S]*?window\.scrollTo\(\{ top: top/.test(html), () => '기본 해시 점프와 직접 선택이 충돌해 문서 맨 위로 튈 수 있다'],
  ['목차 클릭 스크롤 보존',               () => /var tocTop = toc\.scrollTop;[\s\S]*?activate\(target, true\);[\s\S]*?toc\.scrollTop = tocTop;/.test(html), () => '오른쪽 본문을 이동할 때 왼쪽 목차 스크롤바가 맨 위로 튄다'],
  ['목차 후속 스크롤 보존',               () => /var tocScrollLock = null;[\s\S]*?if \(tocScrollLock !== null\) \{[\s\S]*?toc\.scrollTop = tocScrollLock;[\s\S]*?return;[\s\S]*?activate\(found\);/.test(html), () => '두 번째 메뉴 클릭부터 비동기 scroll spy 가 왼쪽 목차를 다시 맨 위로 움직인다'],
  ['목차 마지막 여백',                    () => /\.toc-list::after\{[^}]*height:28px/.test(html), () => '마지막 메뉴가 스크롤 영역 바닥에 붙어 선택하기 불편하다'],
  ['목차 현재위치 추적(JS)',              () => /classList\.add\('on'\)/.test(html),  () => '표시가 스크롤을 따라오지 않는다'],
  ['카탈로그 key 를 노출하지 않는다',     () => !/class="kn"/.test(html),            () => 'openPop(option) 아래 openPop 중복'],
  ['한 칸에 API 하나',                    () => !(html.match(/<div class="k"><code>[^<]*<\/code>/g) || []).some(s => s.includes('·')),
                                          () => '이름 칸에 여러 API 가 묶여 있다'],
  ['표에 고정 px 폭 금지',                () => !/<(th|td)[^>]*style="[^"]*width:\s*\d+px/.test(html), () => '모바일에서 깨진다'],
  ['생성 출처를 화면에 노출하지 않는다',  () => !/catalog\.js 에서 자동 생성/.test(html), () => '문서를 보는 사람에게 불필요'],
];
const broken = RULES.filter(([, ok]) => !ok());
if (broken.length) {
  console.error('생성 중단 — 문서 규칙 위반 ' + broken.length + '건 (규칙: .claude/commands/moca-apidoc.md)');
  broken.forEach(([name, , why]) => console.error('  ✗ ' + name + ' — ' + why()));
  process.exit(1);
}

fs.writeFileSync(OUT, html);
const n = (s) => Object.keys(s).length;
console.log('생성 완료:', path.relative(process.cwd(), OUT));
console.log(`  컴포넌트 ${n(CAT.components)} · 전역 ${Object.keys(CAT.globals).map(g => g + '(' + n(CAT.globals[g].methods || {}) + ')').join(' ')} · 스코프(속성 ${n(CAT.scope.properties)}/메서드 ${n(CAT.scope.methods)})`);
console.log('  ' + html.split('\n').length + '줄');
