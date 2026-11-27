#!/usr/bin/env node
/*
 * moca-rag — MOCA 지식 검색 MCP 서버 (stdio · 의존성 0)
 * ==========================================================================
 * AI 코딩 도구(Claude Code·Cursor·Copilot 등 MCP 클라이언트)에 MOCA 지식을
 * 도구(tool)로 꽂아 주는 서버다. LLM 을 품지 않는다 — 검색 결과(원자료)만
 * 돌려주고, 답변·코드 작성은 호출한 AI 가 한다(agentic RAG 의 retrieval 담당).
 *
 * 코퍼스(검색 대상)는 이 서버가 품지 않는다 — 자기 위치 기준으로 엔진 원본을 읽는다:
 *   ../../js/catalog.js         컴포넌트·전역·스코프 API 전체 (단일 소스)
 *   ../../docs/moca-guide.html  사용자·개발자 가이드
 *   ./moca-rules.md             화면 개발 핵심 규칙 (이 번들의 원본 문서)
 *   ./profiles/<키>/project-rules.json  그 프로젝트의 개발표준 원본(화면 자리·ID 접두어·DB·통신·규칙 절) — build-profile.js 가 profile.json 으로 만들고,
 *                                     moca_rules 가 profile.js projectRulesText() 로 글을 만들어 엔진 규칙 뒤에 붙인다(도구 인자 profile · 기본 demo)
 * 그래서 moca 엔진 폴더를 갱신하면 검색 결과도 자동으로 최신이다(mtime 감지 캐시).
 * 사본을 두지 않는 것이 규칙이다 — 사본은 반드시 낡는다.
 *
 * 프로토콜: MCP stdio — 한 줄에 JSON-RPC 2.0 메시지 하나(개행 구분).
 * ⚠ stdout 은 프로토콜 전용이다 — console.log 금지, 디버그는 console.error(stderr).
 *
 * 결과는 자르지 않는다 — 길면 [쪽 1/n] 으로 나누고 도구마다 선택 인자 page 로 이어 받는다(PAGE_SIZE 절).
 *
 * 등록 방법: 같은 폴더의 설치방법.txt
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const readline = require('readline');

const ENGINE = path.resolve(__dirname, '..', '..');            // vendor/moca
/* 자리는 paths.json(+ paths.local.json · 환경변수 MOCA_REPO · MOCA_PROFILE) — 기본은 이 엔진 폴더 기준 그대로(2026-10-05) */
const MP = require('./paths').paths();
const CATALOG_PATH = MP.catalog || path.join(ENGINE, 'js', 'catalog.js');
const GUIDE_PATH   = MP.guide || path.join(ENGINE, 'docs', 'moca-guide.html');
const RULES_PATH   = MP.rules || path.join(__dirname, 'moca-rules.md');
const { loadProfile, projectRulesText } = require('./profile');   // 프로젝트 프로파일(2026-10-05 — websquare-rag 와 같은 틀)
let _profileSel = '';                                              // 이번 호출의 profile 인자(callTool 이 넣고 비운다)
const profile = () => loadProfile(_profileSel || undefined);

/* ── 쪽 나누기 — 자르지 않는다 (2026-09-22) ───────────────────────────────
 * 종전에는 길면 잘랐다(응답 30,000자 · 가이드 상위 5절·절당 1,600자 · 명세는 설명을 70/40/25자로 접기).
 * 받는 쪽 에이전트도 8,000/16,000자에서 앞만 남겼다. 잘린 뒤쪽은 모델에게 **영영 전달되지 않는다** —
 * 그래서 키워드를 바꿔 같은 검색을 되풀이했고, 최악에는 못 받은 명세를 지어냈다(setData() 사고).
 *
 * 이제는 전문을 만든 뒤 PAGE_SIZE 쪽으로 나눈다. 모든 쪽을 이어 붙이면 전문과 글자 하나 다르지 않다
 * (eval/paging-check.js 가 이 불변식을 검사한다). 1쪽의 목차가 「무엇이 있는지」를 전부 알리므로
 * 모델은 필요한 쪽만 page 로 이어 부른다. 같은 입력은 늘 같은 쪽을 만들어 캐시가 필요 없다.
 *
 * ★ 쪽 크기는 도구마다 다르다 (2026-09-26 — 작업 이력 4판 실측)
 *   8,000자 한 값이던 때, 명세는 쪼개 봐야 **결국 끝까지 받았다** — Grid(20,675자·4쪽) 1쪽을 받은 6번 중
 *   4번이 이어 받았고, 한 판은 1~4쪽을 두 번씩 받았다. 쪽을 더 부르는 값은 그 쪽 크기(약 3천 토큰)가 아니라
 *   **대화 전체를 한 번 더 보내는 왕복**(실측 1.5만~6.6만 토큰)이다. 그래서 통째로 읽히는 것은 크게 준다.
 *   반대로 검색 결과는 1쪽만 보고 키워드를 바꾸는 경향이라, 키우면 안 읽을 글만 대화에 쌓인다 — 8,000 을 두고
 *   대신 **관련도 순**으로 줄 세워 1쪽에 답이 오게 한다(relevance).
 *   8,000자 ≈ qwen3.8 토큰 2,700~4,000 (실측). 창 196,608 토큰에서 SPEC 한 쪽은 약 4% 다.
 *
 * ★ 꼬리 쪽을 만들지 않는다 — 남은 글이 한 쪽의 TAIL(20%) 이하면 앞 쪽에 붙인다. 종전에는
 *   8,069자 파일이 69자 때문에 2쪽이 됐고, 6,944자 Dataset 은 목차 몫을 먼저 빼는 바람에 2쪽이 됐다.
 *   에이전트의 Pages.java 도 같은 규칙이다 — 한쪽만 고치면 쪽 모양이 어긋난다.
 * ────────────────────────────────────────────────────────────────────────── */
const PAGE_SIZE = 8000;          // 검색(moca_find · moca_docs) — 1쪽만 보는 결과
const SPEC_PAGE_SIZE = 24000;    // 통째로 읽히는 것(moca_component · moca_rules) — Grid 전문이 한 쪽에 든다
const TAIL = 0.2;                // 쪽 하나가 이만큼 늘어나 꼬리 쪽을 삼킨다
const TOC_START = '── 목차 ──';
const TOC_END = '── 본문 ──';

/** 전문을 쪽 경계로 — 빈 줄(항목 사이) → 줄 → 공백 → 글자 순으로 끊을 자리를 찾는다 */
function cutPages(full, firstCap, size) {
  const cuts = [];
  const slack = Math.floor(size * TAIL);
  let start = 0;
  while (start < full.length) {
    const cap = cuts.length ? size : firstCap;
    if (full.length - start <= cap + slack) { cuts.push({ start, end: full.length }); break; }
    const win = full.slice(start, start + cap);
    const min = Math.floor(cap / 2);
    let at = win.lastIndexOf('\n\n');
    if (at >= min) at += 2;
    else if ((at = win.lastIndexOf('\n')) >= min) at += 1;
    else if ((at = win.lastIndexOf(' ')) >= min) at += 1;
    else at = cap;
    let end = start + at;
    const c = full.charCodeAt(end - 1);
    if (c >= 0xD800 && c <= 0xDBFF) end--;      // 이모지 한 글자를 반으로 가르지 않는다
    cuts.push({ start, end });
    start = end;
  }
  return cuts.length ? cuts : [{ start: 0, end: 0 }];
}

/** 블록들을 빈 줄로 잇고, key 가 달린 블록이 전문 어디서 시작하는지 적어 둔다(목차의 쪽 번호용) */
function joinBlocks(blocks) {
  let full = '';
  const marks = {};
  blocks.forEach((b, i) => {
    if (i) full += '\n\n';
    if (b.key != null && !(b.key in marks)) marks[b.key] = full.length;
    full += b.text;
  });
  return { full, marks };
}

/** 모델이 그대로 따라 부를 호출 모양 */
const callSig = (tool, args, p) => `${tool}(${JSON.stringify(Object.assign({}, args, { page: p }))})`;

/**
 * 전문 → 요청한 쪽. 한 쪽에 다 들어가면 전문 그대로(머리말 없음 — 종전 모양과 같다).
 * 「한 쪽에 드는가」는 목차 몫을 빼기 **전** 크기로 본다 — 한 쪽이면 목차를 달지 않으니까.
 * @param toc  (pageOf) => 목차 글. pageOf(key) 가 그 블록의 쪽 번호를 준다
 * @param size 쪽 크기(기본 PAGE_SIZE)
 */
function paginate({ full, marks = {}, toc, page, call, size = PAGE_SIZE }) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  /* 한 쪽이 전부인 결과 — 끝이라고 밝힌다. 종전엔 머리말도 끝 표시도 없이 전문만 줬고, page=2 를 물어도 같은 전문을 다시 줬다.
     모델은 「길면 쪽으로 나눈다」는 설명만 보고 다음 쪽이 있다고 여겨 grid.attrs(16,237자)를 page 2…19 로 19번 받아
     컨텍스트 창을 넘겼다(2026-10-02 test6). 없는 쪽을 물으면 전문 대신 짧게 「없다」고 답한다 */
  const one = (text) => (p > 1 ? `쪽 ${p} 는 없습니다 — 이 결과는 한 쪽이 전부이고 이미 받았습니다(${call(1)}). 그 내용을 쓰세요.`
    : text + '\n── (끝 — 한 쪽이 전부입니다. 다음 쪽은 없습니다)');
  if (full.length <= size + Math.floor(size * TAIL)) return one(full);
  const tocGuess = toc ? toc(() => 99) : '';
  const cuts = cutPages(full, Math.max(2000, size - tocGuess.length), size);
  const n = cuts.length;
  if (n === 1) return one(full);
  if (p > n) return `쪽 ${p} 는 없습니다 — 전체 ${n}쪽입니다. 처음부터: ${call(1)}`;
  const pageOf = (key) => {
    const at = marks[key];
    if (at == null) return 1;
    for (let i = n - 1; i >= 0; i--) if (at >= cuts[i].start) return i + 1;
    return 1;
  };
  const out = [`[쪽 ${p}/${n} · 전체 ${full.length.toLocaleString('en-US')}자]`];
  if (p === 1 && toc) out.push(TOC_START + '\n' + toc(pageOf) + '\n' + TOC_END);
  out.push(full.slice(cuts[p - 1].start, cuts[p - 1].end));
  out.push(p < n ? `── 다음 쪽: ${call(p + 1)}` : '── (끝)');
  return out.join('\n');
}

/* ── 코퍼스 로더 (mtime 캐시 — 파일이 바뀌면 자동 재로드) ─────────────────── */
function cached(filePath, build) {
  let val = null, mtime = -1;
  return function () {
    const mt = fs.statSync(filePath).mtimeMs;
    if (val === null || mt !== mtime) { val = build(fs.readFileSync(filePath, 'utf8')); mtime = mt; }
    return val;
  };
}

const catalog = cached(CATALOG_PATH, (src) => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  if (!ctx.MOCA_CATALOG) throw new Error('catalog.js 에서 MOCA_CATALOG 를 찾지 못했습니다');
  return ctx.MOCA_CATALOG;
});

/* 가이드를 제목(h1~h4) 단위 절(chunk)로 쪼갠다 — 검색·반환 단위 */
const guideChunks = cached(GUIDE_PATH, (html) => {
  const body = html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ');
  const decode = (s) => s
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const text = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

  const chunks = [];
  const re = /<h([1-4])[^>]*>([\s\S]*?)<\/h\1>/g;
  let m, prevTitle = '(문서 서두)', prevEnd = 0;
  while ((m = re.exec(body)) !== null) {
    const t = text(body.slice(prevEnd, m.index));
    if (t) chunks.push({ title: prevTitle, text: t });
    prevTitle = text(m[2]);
    prevEnd = re.lastIndex;
  }
  const tail = text(body.slice(prevEnd));
  if (tail) chunks.push({ title: prevTitle, text: tail });
  return chunks;
});

const rulesDoc = cached(RULES_PATH, (md) => md);

/* ── 프로젝트 개발표준(2026-10-05 — 프로파일) ──────────────────────────────
   "모카 개발방법 + **그 프로젝트의 개발표준**을 AI 에 장착한다" 가 이 서버의 목적이다. 프로젝트마다 다른 약속
   (화면 자리·화면 ID 접두어·표 접두어·DB 종류·쿼리 표기·화면 배치 관례)은 그 프로젝트 사람이 아니면 알 수 없고,
   AI 도 모르면 매번 되묻거나 틀린다. 원본은 profiles/<키>/project-rules.json 하나(md 문서 없음) — 사본이 없으니 낡을 것도 없다.
   프로파일이 하나도 없으면 조용히 건너뛴다 — 이 서버는 저장소 없는 PC 에서도 엔진 폴더만으로 돌아야 한다. */
function projectRulesDoc() {
  try { return projectRulesText(profile()); } catch (e) { return ''; }
}

/* ── 검색 (catalog-find.js 와 같은 방식 — 소문자 부분문자열 OR 매치) ──────── */
/* 검색에 쓰지 않는 말(2026-10-02 test7) — 한 글자와 「예제·방법」 같은 일반어는 설명문 곳곳에 걸려 결과만 부풀린다.
   "buttonGroup buttons 예" 의 「예」 하나로 44건·9쪽이 나왔고, 원하는 예시는 거기 없는데 결과가 많아 같은 검색을 16번 되풀이했다 */
const STOP_WORDS = new Set(['예', '예제', '예시', '방법', '사용', '사용법', '샘플', '코드', '설명', '방식',
  'example', 'examples', 'sample', 'samples', 'usage', 'how', 'howto', 'code', 'use']);
const makeHit = (keyword) => {
  const all = Array.from(new Set(String(keyword || '').toLowerCase().split(/\s+/).filter(Boolean)));   // 같은 말 두 번("icon icon")은 한 번
  /* 한 글자는 버리되, 카탈로그 이름·별칭과 똑같은 한 글자(「표」 = Grid 의 aka)는 살린다 — 그 말은 **똑같을 때만** 걸린다(「표시」에 걸리면 잡음) */
  const exactOnly = new Set(all.filter((k) => Array.from(k).length === 1 && !STOP_WORDS.has(k) && catalogNames().has(k)));
  const keys = all.filter((k) => !STOP_WORDS.has(k) && (Array.from(k).length > 1 || exactOnly.has(k)));
  const dropped = all.filter((k) => !keys.includes(k));
  return { keys, dropped, hit: (s) => s != null && keys.some((k) => {
    const v = String(s).toLowerCase();
    return exactOnly.has(k) ? v === k : v.includes(k);
  }) };
};

/* 카탈로그의 **이름** 전부(소문자) — 컴포넌트·타입·속성·속성값·이벤트·메서드·훅·전역. 검색어가 이 중 하나와 정확히 같아야 「있다」.
   설명문에 단어가 걸린 것은 그 이름이 있다는 뜻이 아니다 — test7 의 "icon icon" 은 설명에 icon 이 든 5건만 받고 「없다」를 몰라 22번 물었다 */
let _namesFor = null, _names = null;
/** 이름(소문자) → { comp: 컴포넌트·전역 자체인가, owners: 「Grid.itemset」 같은 주인 목록 } */
function catalogNames() {
  const CAT = catalog();
  if (_namesFor === CAT) return _names;
  const map = new Map();
  const put = (x, owner, comp) => {
    if (x == null) return;
    for (let s of [String(x).toLowerCase()]) {
      const keys = s.startsWith('data-m-') ? [s, s.slice(7)] : [s];
      for (const k of keys) {
        const e = map.get(k) || { comp: false, owners: [] };
        if (comp) e.comp = true; else if (owner && !e.owners.includes(owner) && e.owners.length < 6) e.owners.push(owner);
        map.set(k, e);
      }
    }
  };
  const walk = (o, owner) => {
    for (const [k, v] of Object.entries(o || {})) {
      if (v && typeof v === 'object' && (v.attr || v.sig || v.value != null || v.desc != null)) {
        put(k, owner + '.' + k); put(v.attr, owner + '.' + k);
        if (v.value != null) put(v.value, owner + '.' + k);
        if (v.sig) put(String(v.sig).split('(')[0], owner + '.' + k);
      }
      if (v && typeof v === 'object') walk(v, owner);
    }
  };
  for (const [name, def] of Object.entries(CAT.components)) {
    put(name, null, true); (def.types || []).forEach((t) => put(t, null, true));
    (def.aka || []).forEach((a) => put(a, null, true));   // 설계서 말(dropdown·datepicker)을 「없는 이름」으로 판정하지 않게
    ['attrs', 'attrValues', 'events', 'methods'].forEach((g) => walk(def[g], name));
  }
  for (const [ns, def] of Object.entries(CAT.globals)) {
    const disp = ns.startsWith('$') ? 'moca.' + ns : ns;
    put(ns, null, true); put(disp, null, true); walk(def.methods, disp);
  }
  ['properties', 'methods', 'hooks'].forEach((g) => walk(CAT.scope[g], '$p'));
  put('$p', null, true);
  for (const [key, p] of Object.entries(CAT.patterns || {})) { put(key, null, true); (p.aka || []).forEach((a) => put(a, null, true)); }
  _namesFor = CAT; _names = map;
  return map;
}

/* ── 관련도 — 검색 결과를 1쪽에 답이 오도록 줄 세운다 (2026-09-26) ──────────
   종전에는 카탈로그·가이드에 적힌 순서 그대로 냈다. 검색 결과는 8,000자 쪽이라 1쪽만 보는 일이 많은데,
   답이 뒤쪽에 있으면 모델은 다음 쪽을 넘기는 대신 **키워드를 바꿔 다시 검색했다**(한 판에서 button 검색 10여 회).
   그래서 순서만 바꾼다 — 내용은 그대로다. 점수는 아래 순으로 무겁다.
     ① 이름이 키워드와 똑같다(grid · inputMultiCalendar · $g.date)
     ② 키워드를 **몇 개** 담았나 — 여러 개를 준 것은 그걸 다 담은 것을 찾는 뜻이다(OR 검색이라 하나만 걸린 것도 온다)
     ③ 제목·이름에 걸렸나
     ④ 본문에 몇 번 나오나(30 에서 멈춘다 — 긴 절이 짧은 정답을 이기지 않게)
   같은 점수는 원래 순서를 지킨다. */
function relevance(keys, names, title, text) {
  const t = String(title || '').toLowerCase(), b = String(text || '').toLowerCase();
  const exact = (names || []).map((n) => String(n).toLowerCase());
  let s = 0;
  for (const k of keys) {
    if (exact.includes(k)) s += 100000;
    let n = 0;
    for (let at = b.indexOf(k); at >= 0 && n < 30; at = b.indexOf(k, at + k.length)) n++;
    const inTitle = t.includes(k);
    if (inTitle || n) s += 1000;
    if (inTitle) s += 200;
    s += n * 3;
  }
  return s;
}
/** 점수 높은 순 — 같으면 원래 순서 */
const byRelevance = (rows, score) => rows.map((r, i) => ({ r, i, s: score(r) }))
  .sort((a, b) => (b.s - a.s) || (a.i - b.i)).map((x) => x.r);

function scanLeaves(group, label, hit, out) {
  for (const [k, v] of Object.entries(group || {})) {
    if (v && typeof v === 'object' && (v.desc !== undefined || v.sig !== undefined || v.attr !== undefined || v.value !== undefined)) {
      if (hit(k) || hit(v.desc) || hit(v.sig) || hit(v.attr) || hit(v.value)) {
        out.push(`  ${label} ${v.sig || v.attr || v.value || k} — ${String(v.desc || '')}`);
      }
    } else if (v && typeof v === 'object') {
      scanLeaves(v, label, hit, out);
    }
  }
}

function findInCatalog(keyword, page, sem) {
  const { keys, dropped, hit } = makeHit(keyword);
  /* sem = 의미 검색 결과 Map('c:이름'|'p:유형' → 유사도) — MOCA_EMBED_URL 이 없거나 실패하면 null(종전 동작 그대로) */
  const semOf = (k) => (sem && sem.get(k)) || 0;
  const semTag = (k) => (semOf(k) ? `  〔의미 ${semOf(k).toFixed(2)}〕` : '');
  if (!keys.length && !(sem && sem.size)) {
    return dropped.length
      ? `검색어가 일반어·한 글자뿐입니다(${dropped.join(', ')}) — 이런 말은 설명문 곳곳에 걸려 쓰지 않습니다. 컴포넌트·속성 이름으로 찾으세요(예: buttonGroup, itemset).`
      : '검색 키워드를 주세요 (여러 개면 공백 구분 — OR 검색).';
  }
  const CAT = catalog();
  const parts = [];
  const partNames = [];   // parts 와 같은 자리 — 관련도의 「이름이 똑같다」 판정용
  const partSem = [];     // parts 와 같은 자리 — 의미 유사도(꺼져 있으면 전부 0)

  /* 화면 유형 — 설계서 말(「목록상세」「일괄편집」)로 무엇으로 짜는지와 규칙 절을 짚어 준다. 규칙 본문은 moca_rules 에 있다 */
  for (const [key, p] of Object.entries(CAT.patterns || {})) {
    if (!(hit(key) || hit(p.title) || (p.aka || []).some(hit) || semOf('p:' + key))) continue;
    parts.push(`[화면 유형] ${p.title} — ${p.use}${semTag('p:' + key)}`
      + (p.none ? '\n  ★ 엔진에 없다 — 더 검색하지 말고 프로젝트 CSS class 로 만든다' : '')
      + (p.comps && p.comps.length ? `\n  쓰는 것: ${p.comps.join(', ')}` : '')
      + `\n  규칙: moca_rules ${p.rule}` + (p.template ? `\n  시작 템플릿: ${p.template}` : '')
      + `\n  다른 이름: ${(p.aka || []).join(', ')}`);   // 관련도가 본문 글자를 세므로 별칭으로 걸린 것도 점수를 받게
    partNames.push([key, p.title].concat(p.aka || [])); partSem.push(semOf('p:' + key));
  }

  for (const [name, def] of Object.entries(CAT.components)) {
    const lines = [];
    const nameHit = hit(name) || (def.types || []).some(hit) || hit(def.desc) || (def.aka || []).some(hit) || semOf('c:' + name) > 0;
    scanLeaves(def.attrs, '속성', hit, lines);
    scanLeaves(def.attrValues, '값', hit, lines);
    scanLeaves(def.events, '이벤트', hit, lines);
    scanLeaves(def.methods, '메서드', hit, lines);
    if (nameHit || lines.length) {
      parts.push(`[컴포넌트] ${name}  data-m-type="${(def.types || []).join('" | "')}"`
        + (def.desc ? ` — ${def.desc}` : '') + (def.cls ? ` (class: ${def.cls})` : '') + semTag('c:' + name)
        + (lines.length ? '\n' + lines.join('\n') : ''));
      partNames.push([name].concat(def.types || [], def.aka || [])); partSem.push(semOf('c:' + name));   // 별칭과 똑같은 검색어도 이름처럼 맨 위로(「표」 → Grid)
    }
  }

  for (const [ns, def] of Object.entries(CAT.globals)) {
    const lines = [];
    scanLeaves(def.methods, '메서드', hit, lines);
    /* $g/$t 류는 moca.* 하위 접근, MocaSwiper 같은 단독 전역은 그대로 — 표기를 접근 방식대로 */
    const disp = ns.startsWith('$') ? `moca.${ns}` : ns;
    if (hit(ns) || lines.length) {
      parts.push(`[전역] ${disp}  (${def.file})` + (lines.length ? '\n' + lines.join('\n') : ''));
      partNames.push([ns, disp]); partSem.push(0);
    }
  }

  {
    const lines = [];
    scanLeaves(CAT.scope.properties, '속성', hit, lines);
    scanLeaves(CAT.scope.methods, '메서드', hit, lines);
    scanLeaves(CAT.scope.hooks, '훅', hit, lines);
    if (lines.length) {
      parts.push(`[화면 스코프] ${CAT.scope.global}\n` + lines.join('\n'));
      partNames.push([CAT.scope.global, '$p']); partSem.push(0);
    }
  }

  /* 예제(2026-10-05) — 프로파일의 업무 화면 색인(ws_find 의 WRE 예제와 같은 자리). 본문은 moca_example(id) */
  {
    let EX = []; try { EX = profile().examples || []; } catch (e) { EX = []; }
    const exHits = EX.filter((e) => hit(e.id) || hit(e.title) || (e.keyword || []).some(hit) || (e.queries || []).some(hit) || (e.funcs || []).some(hit));
    /* 상위 5건만, 한 줄씩 — 「grid」 같은 컴포넌트 이름은 화면 대부분에 걸려 40건이 목차에 깔렸다(실측 2026-10-05). 더 보려면 moca_example(키워드) */
    const EX_MAX = 5;
    const top = byRelevance(exHits, (e) => relevance(keys, [e.id].concat(e.keyword || []), e.title, [e.title, e.category, e.desc].concat(e.keyword || [], e.queries || [], e.funcs || []).join(' '))).slice(0, EX_MAX);
    top.forEach((e, i) => {
      parts.push(`[예제 화면] ${e.id} — ${e.title} · 쓰는 것: ${(e.components || []).slice(0, 6).join(', ')} · 본문 moca_example(${JSON.stringify({ query: e.id })}) (패턴만 빌린다)`
        + (i === top.length - 1 && exHits.length > EX_MAX ? `\n  예제 화면 ${exHits.length}장 중 ${EX_MAX}장 — 더 보려면 moca_example(${JSON.stringify({ query: keyword })})` : ''));
      partNames.push([e.id, e.title]); partSem.push(0);
    });
  }

  /* 이름이 아닌 검색어 — 설명에 걸린 것은 있어도 그런 컴포넌트·속성은 없다. 맨 위에 밝혀 모델이 「없음」으로 끝맺게 한다 */
  /* 판정은 영문 검색어만 — 이름은 늘 영문이고, 한글(「체크박스」)은 설명으로 찾는 정상 검색이다 */
  const names = catalogNames();
  const of = (k) => names.get(k) || names.get(k.replace(/^data-m-/, ''));
  const ascii = keys.filter((k) => /^[\x21-\x7e]+$/.test(k));
  const compAsked = keys.some((k) => (of(k) || {}).comp);
  const none = ascii.filter((k) => !of(k));
  /* 컴포넌트를 찾는 검색(컴포넌트 이름이 하나도 없음)인데 속성·메서드 이름으로만 있는 말 — 「icon」은 FloatingButton 의 속성일 뿐이다 */
  const partOnly = compAsked ? [] : ascii.filter((k) => of(k) && !of(k).comp);
  const lines = [];
  if (none.length) lines.push(`★ ${none.map((k) => `'${k}'`).join(' · ')} — 이런 이름의 컴포넌트·속성·메서드는 MOCA 에 없습니다`
    + (none.length === keys.length ? '. 아래는 설명 글에 그 단어가 들어간 것뿐입니다.' : '.'));
  for (const k of partOnly) lines.push(`★ '${k}' 라는 컴포넌트는 없습니다 — 속성·메서드 이름으로만 있습니다: ${of(k).owners.join(' · ')}`);
  const absent = lines.length
    ? lines.join('\n') + '\n  같은 뜻을 다른 말로 다시 찾지 마세요. 화면 장식(아이콘·배지·진행 막대·단계·카드 등)이면 프로젝트 CSS 의 class 로 만듭니다(moca_rules §6-7).\n'
    : '';
  if (!parts.length) {
    return `'${keyword}' 에 해당하는 항목이 카탈로그에 없습니다.\n`
      + `— 카탈로그에는 컴포넌트·전역 API·플러그인 래퍼까지 전부 실려 있으므로, 0건이면 엔진에 정말 없는 것입니다.\n`
      + `— 같은 뜻을 다른 말로 다시 찾지 마세요(바꿔 찾아도 없습니다). 화면 장식이면 프로젝트 CSS 의 class 로 만들고(moca_rules §6-7),\n`
      + `  업무 로직이면 화면에 직접 만들되 재사용할 것이면 공통화를 먼저 검토합니다.`;
  }
  /* 의미 유사도는 글자 일치 한 건(1000)보다 무겁고 이름이 똑같은 것(100000)보다 가볍게 — 0.6 이면 1800 */
  const ranked = byRelevance(parts.map((t, i) => ({ t, names: partNames[i], sem: partSem[i] })),
    (r) => relevance(keys, r.names, r.t.split('\n')[0], r.t) + r.sem * EMBED.weight).map((r) => r.t);
  const { full, marks } = joinBlocks([{ text: `${parts.length}건 검색됨(관련도 순) — 상세 API 는 moca_component 로 조회하세요.` }]
    .concat(ranked.map((t, i) => ({ key: 'h' + i, text: t }))));
  const out = paginate({
    full, marks, page,
    call: (p) => callSig('moca_find', { keyword }, p),
    toc: (pageOf) => `검색된 ${parts.length}건(관련도 순) — 항목 · 일치 줄 수 · 쪽\n` + ranked.map((t, i) => {
      const first = t.split('\n')[0];
      const cut = first.indexOf(' — ');
      return `  ${cut > 0 ? first.slice(0, cut) : first} · ${t.split('\n').length - 1}줄 · ${pageOf('h' + i)}쪽`;
    }).join('\n'),
  });
  /* 「없음」 안내는 맨 위에 — 쪽 머리말([쪽 1/n …])이 있으면 그 바로 다음(머리말을 읽는 쪽 도구가 깨지지 않게). 1쪽에만 */
  if (!absent || (parseInt(page, 10) || 1) > 1) return out;
  if (out.startsWith('[쪽 ')) { const nl = out.indexOf('\n'); return out.slice(0, nl + 1) + absent + out.slice(nl + 1); }
  return absent + out;
}

/* ──────────────────────────────────────────────────────────────────────────
 * 상세 조회 — **줄이지 않는다. 길면 쪽으로 나눈다** (2026-09-22)
 *
 * 아래 2026-09-21 기록의 「예산 안에 접어 담기」는 걷어냈다. 접기는 항목을 빼지는 않았지만
 * **설명을 70/40/25자로 줄였다** — 속성 설명에 적힌 조건·주의(「drawGrid 후 …」 같은 것)가 거기서 사라졌다.
 * 이제는 섹션 순서(메서드 → 속성값 → 이벤트 → 속성)만 그대로 두고 **항목 하나를 한 블록**으로 전문을 낸다.
 * 한 쪽을 넘으면 항목 사이에서 쪽을 나누고, 1쪽 목차에 **모든 항목 이름과 섹션이 시작하는 쪽**을 적는다 —
 * 접기가 지키던 「이름은 하나도 빠지지 않는다」는 목차가 이어받는다.
 *
 * (옛 기록 — 왜 우선순위 순서인가)
 *
 * 종전에는 정의를 통째로 JSON.stringify 해서 돌려줬다. 그런데 이 결과를 받는 쪽(에이전트)은
 * 8,000자에서 **앞부터** 자른다. Grid 는 24,234자인데 그중 속성이 14,373자라, 속성만으로
 * 한도를 다 먹고 **이벤트(1,091)와 메서드(4,815·36개)가 통째로 날아갔다.**
 *
 * 그 결과가 조용한 오동작이다 — 메서드 명세가 안 가니 모델이 이름을 지어냈다
 * (2026-09-21 실사고: 없는 `setData()` 를 씀. 진짜 이름 `drawGrid` 는 19,166자 자리라 잘렸고,
 *  우연히 다른 속성 설명문 안에 「drawGrid 후 …」로 적혀 있던 덕에 점검이 겨우 잡았다).
 *
 * **속성은 모르면 안 쓰고 넘어가지만, 메서드는 반드시 뭔가를 불러야 해서 없으면 지어낸다.**
 * 그래서 담는 순서가 곧 우선순위다: 메서드 → 이벤트 → 값 → 속성.
 * 자리가 모자라면 **전문 대신 「이름 + 한 줄」 색인**으로 접어 넣는다 — 하나도 빠뜨리지 않으면서
 * 분량은 1/5 이 된다(Grid 전문 24,234자 → 색인 4,734자). 모델은 「그런 게 있다」까지는 알고,
 * 자세히 필요하면 `grid.colMerge` 처럼 좁혀 다시 묻는다.
 *
 * 한도(BUDGET)는 받는 쪽 상한보다 **낮게** 잡는다. 여기서 맞춰 보내면 중간에서 다시 자를 일이 없다.
 * 16,000 은 실측으로 정했다 — 가장 큰 Grid 가 「메서드·속성값·이벤트 전문 + 속성 색인」으로
 * 약 15,300자다(전문 전체는 24,234자). 나머지 35개는 원래 이 한참 아래다(대개 3,000~7,000).
 * 예제(`예) $p.get('grd_main').drawGrid(res.list)`)를 살리려고 메서드는 전문으로 둔다 —
 * 예제가 인자 지어내기를 막는 가장 센 장치다.
 * ────────────────────────────────────────────────────────────────────────── */
/**
 * 섹션을 항목 블록들로 편다 — 항목 하나 = `경로: JSON`. 중첩 묶음(attrs.td 등)은 경로를 이어 편다.
 * 블록 사이에서 쪽이 나뉘므로 항목 하나가 두 쪽에 걸리는 일이 드물다.
 */
function entryBlocks(obj, prefix, out) {
  const keys = Object.keys(obj || {});
  if (prefix && !keys.length) { out.push(`${prefix}: {}`); return out; }
  for (const k of keys) {
    const v = obj[k];
    const path = prefix ? prefix + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && !isLeafDef(v)) entryBlocks(v, path, out);
    else out.push(`${path}: ${JSON.stringify(v, null, 2)}`);
  }
  return out;
}

/** 목차용 — 항목 경로만(설명 없이) */
function entryNames(obj, prefix, out) {
  for (const [k, v] of Object.entries(obj || {})) {
    const path = prefix ? prefix + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && !isLeafDef(v) && Object.keys(v).length) entryNames(v, path, out);
    else out.push(v && v.attr && v.attr !== k ? `${path}(${v.attr})` : path);
  }
  return out;
}

/** 잎(실제 속성·메서드 하나)인가 — 묶음(attrs.td 처럼 하위를 가진 것)과 가른다 */
function isLeafDef(v) {
  return v && typeof v === 'object' && (v.attr || v.desc || v.sig);
}

/** 중첩까지 세어 진짜 개수를 낸다 — Grid.attrs 는 56개처럼 보이지만 td 안에만 38개가 더 있다 */
function countLeaves(obj) {
  let n = 0;
  for (const v of Object.values(obj || {})) {
    if (isLeafDef(v)) n++;
    else if (v && typeof v === 'object') n += countLeaves(v);
    else n++;
  }
  return n;
}

/**
 * 컴포넌트/전역/스코프 정의 하나 — 전문을 항목 블록으로 펴고, 길면 쪽으로 나눈다.
 *
 * ★ 중첩을 편다(attrs.td 밑 컬럼 속성 38개 — 뭉개면 화면이 매일 쓰는 것이 통째로 사라진다).
 * ★ 메서드는 sig·예제가 든 전문 그대로 — 이름만 주면 인자를 지어낸다.
 */
function renderDef(head, def, call, page) {
  /* 담는 순서 = 우선순위. **없으면 지어내는 것**이 앞이다 — 1쪽에 먼저 온다.
     메서드(이름을 지어냄) → 속성값(값을 지어냄 — celltype 처럼 정확히 적어야 하는 것들)
     → 이벤트 → 속성. 속성은 개수가 많고(Grid 56개) 모르면 안 쓰고 넘어가므로 맨 뒤다. */
  const SECTIONS = [
    ['methods', '메서드'], ['attrValues', '속성값'], ['events', '이벤트'],
    ['properties', '속성'], ['hooks', '훅'], ['attrs', '속성'],
  ];
  const meta = [];
  ['desc', 'cls', 'file', 'global'].forEach((k) => { if (def[k]) meta.push(`${k}: ${def[k]}`); });

  const blocks = [{ text: head + (meta.length ? '\n' + meta.join('\n') : '') }];
  const tocRows = [];
  for (const [key, title] of SECTIONS) {
    const obj = def[key];
    if (!obj || typeof obj !== 'object' || !Object.keys(obj).length) continue;
    blocks.push({ key, text: `## ${title} (${countLeaves(obj)}개)` });
    entryBlocks(obj, '', []).forEach((t) => blocks.push({ text: t }));
    tocRows.push({ key, title, names: entryNames(obj, '', []) });
  }
  const { full, marks } = joinBlocks(blocks);
  return paginate({
    full, marks, page, call, size: SPEC_PAGE_SIZE,
    toc: (pageOf) => tocRows.map((r) => `${r.title} ${r.names.length}개 — ${pageOf(r.key)}쪽부터\n  ${r.names.join(' · ')}`).join('\n'),
  });
}

/** 정의 안에서 섹션 하나 또는 항목 하나만 꺼낸다(`grid.methods` · `grid.colMerge`) */
function pickPart(def, part, head, call, page) {
  const p = String(part).toLowerCase();
  const SEC = { methods: '메서드', events: '이벤트', attrs: '속성', attrvalues: '속성값', properties: '속성', hooks: '훅' };
  /* 섹션이나 묶음(td 등)은 항목 블록으로 펴서 쪽을 나눈다 — 통째로 JSON 한 덩이로 주면 넘칠 때 중간이 갈린다 */
  const paged = (title, obj, prefix) => {
    const names = entryNames(obj, prefix, []);
    const { full, marks } = joinBlocks([{ text: head }, { key: 's', text: `## ${title} (${countLeaves(obj)}개)` }]
      .concat(entryBlocks(obj, prefix, []).map((t) => ({ text: t }))));
    return paginate({ full, marks, page, call, size: SPEC_PAGE_SIZE, toc: () => `${title} ${names.length}개\n  ${names.join(' · ')}` });
  };
  if (SEC[p] && def[p === 'attrvalues' ? 'attrValues' : p]) {
    return paged(SEC[p], def[p === 'attrvalues' ? 'attrValues' : p], '');
  }
  /* 항목 하나 — **중첩까지 뒤진다.** colMerge 는 attrs 바로 밑이 아니라 attrs.td 안에 있다.
     묶음 이름(td·th·col)으로도 찾게 해 둔다 — 「컬럼 속성 전부」를 한 번에 보고 싶을 때 쓴다. */
  const find = (obj, path) => {
    for (const [n, v] of Object.entries(obj || {})) {
      const here = path + '.' + n;
      if (n.toLowerCase() === p || (v && v.attr && String(v.attr).toLowerCase() === p)) {
        if (v && typeof v === 'object' && !Array.isArray(v) && !isLeafDef(v)) return paged(here, v, n);
        return head + '\n' + `## ${here}\n` + JSON.stringify(v, null, 2);
      }
      if (v && typeof v === 'object' && !isLeafDef(v)) {
        const got = find(v, here);
        if (got) return got;
      }
    }
    return null;
  };
  for (const key of ['attrs', 'events', 'methods', 'attrValues', 'properties', 'hooks']) {
    if (!def[key] || typeof def[key] !== 'object') continue;
    const got = find(def[key], key);
    if (got) return got;
  }
  return null;
}

function componentDetail(name, page) {
  let raw = String(name || '').trim();
  if (!raw) return '조회할 이름을 주세요 (컴포넌트명 · data-m-type 값 · 전역명).';
  const CAT = catalog();
  const call = (p) => callSig('moca_component', { name: String(name).trim() }, p);

  /* `grid.methods` · `grid.colMerge` — 점 뒤는 좁히기. 전역($g.date)과 겹치므로 전역을 먼저 본다 */
  let part = '';
  let q = raw.toLowerCase();
  const isGlobal = Object.keys(CAT.globals).some((ns) => ns.toLowerCase() === q || ('moca.' + ns).toLowerCase() === q);
  if (!isGlobal && raw.includes('.')) {
    const at = raw.lastIndexOf('.');
    const head = raw.slice(0, at), tail = raw.slice(at + 1);
    if (head && tail) { q = head.toLowerCase(); part = tail; raw = head; }
  }

  for (const [key, def] of Object.entries(CAT.components)) {
    if (key.toLowerCase() === q || (def.types || []).some((t) => t.toLowerCase() === q)) {
      const head = `[컴포넌트] ${key}  data-m-type="${(def.types || []).join('" | "')}"`;
      if (part) {
        const got = pickPart(def, part, head, call, page);
        return got
          || `${head}\n'${part}' 를 ${key} 에서 찾지 못했습니다. 섹션은 methods·events·attrs·attrValues 이고, 항목은 이름 그대로 씁니다.`;
      }
      return renderDef(head, def, call, page);
    }
  }
  for (const [ns, def] of Object.entries(CAT.globals)) {
    if (ns.toLowerCase() === q || ('moca.' + ns).toLowerCase() === q) {
      const disp = ns.startsWith('$') ? `moca.${ns}` : ns;
      return renderDef(`[전역] ${disp}  (${def.file})`, def, call, page);
    }
  }
  if (q === CAT.scope.global.toLowerCase() || q === 'scope') {
    return renderDef(`[화면 스코프] ${CAT.scope.global}`, CAT.scope, call, page);
  }
  const names = Object.keys(CAT.components).join(', ');
  const globalsList = Object.keys(CAT.globals).join(', ');
  return `'${name}' 를 찾지 못했습니다. 정확한 이름을 모르면 moca_find 로 먼저 검색하세요.\n`
    + `컴포넌트: ${names}\n전역: ${globalsList}\n스코프: ${CAT.scope.global}`;
}

/* ── moca_example — 그 프로젝트의 업무 화면이 곧 예제(2026-10-05, ws_example 과 같은 모양) ──────────
   키워드 → 프로파일 examples 색인(제목·컴포넌트·queryId·함수) 관련도 순 · id(SAM1016) → 그 HTML 전문(저장소에서 그 자리에서 읽는다).
   본문 머리에 「패턴만 빌린다」를 적는다 — 앞 판이 만든 화면의 실수까지 따라오는 사고(SAM1029→1032)가 있었다. */
function exampleTool(query, page) {
  let P; try { P = profile(); } catch (e) { return '프로젝트 프로파일이 없어 예제를 낼 수 없습니다 — profiles/<키>/profile.json(node build-profile.js <키>).'; }
  const EX = P.examples || [];
  const q = String(query || '').trim();
  if (!q) return '예제 화면 id(SAM1016) 또는 키워드를 주세요. 키워드 → 색인 검색, id → HTML 전문.';
  const byId = EX.find((e) => e.id.toLowerCase() === q.toLowerCase());
  if (byId || /^[A-Z]{2,5}\d{3,5}[A-Z0-9_]*$/i.test(q)) {
    const e = byId;
    const id = e ? e.id : q.toUpperCase();
    const head = e
      ? `[예제 화면] ${e.id} — ${e.title} (${e.category} · ${P.name})` + (e.desc ? `\n설명: ${e.desc}` : '') + (e.components && e.components.length ? `\n쓰는 것: ${e.components.join(', ')}` : '')
        + (e.layouts && e.layouts.length ? `\n레이아웃: ${e.layouts.join(' / ')}` : '') + (e.queries && e.queries.length ? `\nqueryId: ${e.queries.join(', ')}` : '') + (e.funcs && e.funcs.length ? `\n함수: ${e.funcs.join(', ')}` : '')
      : `[예제 화면] ${id}`;
    const f = e ? path.join(P.repo, e.file) : '';
    if (!f || !fs.existsSync(f)) return head + `\n\n'${id}' 는 ${P.name} 프로파일의 예제 색인에 ${e ? '있지만 파일이' : ''} 없습니다 — moca_example({query:"<키워드>"}) 로 먼저 찾으세요(${EX.length}장).`;
    const html = fs.readFileSync(f, 'utf8');
    const { full, marks } = joinBlocks([{ text: head }, { key: 'x', text: '## HTML 전문 (' + e.file + ' — 실제 화면이다. 골격·속성 조합·함수 짜임 같은 **패턴만** 빌리고, 화면 ID·queryId·업무 글자까지 통째로 옮기지 않는다)\n' + html }]);
    return paginate({ full, marks, page, call: (p) => callSig('moca_example', { query: id }, p), size: SPEC_PAGE_SIZE, toc: (pageOf) => `HTML 전문 · ${pageOf('x')}쪽부터` });
  }
  const { keys, hit } = makeHit(q);
  if (!keys.length) return '검색 키워드를 주세요.';
  const hits = byRelevance(EX.filter((e) => hit(e.id) || hit(e.title) || hit(e.category) || (e.keyword || []).some(hit) || (e.queries || []).some(hit) || (e.funcs || []).some(hit) || hit(e.desc)),
    (e) => relevance(keys, [e.id].concat(e.keyword || []), e.title, [e.title, e.category, e.desc].concat(e.keyword || [], e.queries || [], e.funcs || []).join(' ')));
  if (!hits.length) return `'${q}' 에 해당하는 예제 화면이 없습니다(${P.name} 프로파일의 화면 ${EX.length}장 색인 기준).`;
  const { full, marks } = joinBlocks([{ text: `${hits.length}건(관련도 순) — 본문은 moca_example({query:"<id>"}). 실제 화면이라 패턴만 빌린다` }]
    .concat(hits.map((e, i) => ({ key: 'e' + i, text: `[예제 화면] ${e.id} — ${e.title} (${e.category})` + (e.components && e.components.length ? `\n  쓰는 것: ${e.components.slice(0, 10).join(', ')}` : '')
      + (e.attrs && e.attrs.length ? `\n  특징: ${e.attrs.join(', ')}` : '') + (e.queries && e.queries.length ? `\n  queryId: ${e.queries.slice(0, 6).join(', ')}` : '') }))));
  return paginate({ full, marks, page, call: (p) => callSig('moca_example', { query: q }, p),
    toc: (pageOf) => hits.map((e, i) => `  ${e.id} ${e.title.slice(0, 40)} · ${pageOf('e' + i)}쪽`).join('\n') });
}

function searchGuide(keyword, page) {
  const { keys, hit } = makeHit(keyword);
  if (!keys.length) return '검색 키워드를 주세요 (여러 개면 공백 구분 — OR 검색).';
  const matched = byRelevance(guideChunks().filter((c) => hit(c.title) || hit(c.text)),
    (c) => relevance(keys, [], c.title, c.title + ' ' + c.text));
  if (!matched.length) return `'${keyword}' 에 해당하는 내용이 가이드에 없습니다. 다른 표현으로 재검색하거나, API 항목이면 moca_find 를 쓰세요.`;
  /* 매치된 절 전부를 전문으로 — 종전의 상위 5절·절당 1,600자 자르기는 걷어냈다 */
  const { full, marks } = joinBlocks([{ text: `'${keyword}' — 가이드 ${matched.length}개 절(관련도 순)` }]
    .concat(matched.map((c, i) => ({ key: 'c' + i, text: `## ${c.title}\n${c.text}` }))));
  return paginate({
    full, marks, page,
    call: (p) => callSig('moca_docs', { keyword }, p),
    toc: (pageOf) => `매치된 절 ${matched.length}개(관련도 순) — 제목 · 쪽\n` + matched.map((c, i) => `  ${c.title} · ${pageOf('c' + i)}쪽`).join('\n'),
  });
}

/** 규칙 문서 + 프로젝트 표준 — 절(# ~ ###) 머리를 목차로 */
function rulesPaged(page) {
  let P = null; try { P = profile(); } catch (e) { P = null; }
  const pr = P ? projectRulesText(P) : '';
  const head = P ? `[이 프로젝트의 개발표준 — ${P.name}] profiles/${P.key}/project-rules.json` : '';
  const full = rulesDoc() + (pr ? '\n\n' + '='.repeat(70) + '\n' + head + '\n' + '='.repeat(70) + '\n\n' + pr : '');
  const marks = {};
  const heads = [];
  const re = /^(#{1,2}) (.+)$|^\[이 프로젝트의 개발표준 — .*$/gm;
  let m;
  while ((m = re.exec(full)) !== null) {
    const key = 'r' + heads.length;
    marks[key] = m.index;
    heads.push({ key, text: m[2] ? (m[1].length > 1 ? '  ' : '') + m[2] : head });
  }
  return paginate({
    full, marks, page,
    call: (p) => callSig('moca_rules', {}, p),
    size: SPEC_PAGE_SIZE,
    toc: (pageOf) => heads.map((h) => `  ${h.text} · ${pageOf(h.key)}쪽`).join('\n'),
  });
}

/* ── MCP 도구 정의 ─────────────────────────────────────────────────────── */
const PAGE_NOTE = ' 결과가 길면 자르지 않고 [쪽 1/n] 으로 나눠 준다 — 1쪽 목차에 전부가 적혀 있으니, 필요한 쪽만 같은 인자에 page 를 붙여 이어 부른다.';
const PAGE_PARAM = { type: 'integer', minimum: 1, description: '쪽 번호(1부터, 기본 1). 앞 결과가 [쪽 1/n] 으로 왔을 때만 쓴다' };
const PROFILE_PARAM = { type: 'string', description: '프로젝트 프로파일 키(demo · erp · aistudio …). 보통 비운다 — 에이전트가 세션의 프로젝트로 채운다' };
const TOOLS = [
  {
    name: 'moca_rules',
    description: 'MOCA 화면 개발 핵심 규칙 + 그 프로젝트의 개발표준(화면 자리·화면 ID·DB·통신·배치 관례)을 반환한다. MOCA 관련 코드를 처음 작성하기 전에 반드시 1회 호출해 규칙(화면 골격, $p 스코프, 필수 class, 레이아웃 원칙 등)을 확인한다.' + PAGE_NOTE,
    inputSchema: { type: 'object', properties: { page: PAGE_PARAM, profile: PROFILE_PARAM }, required: [] },
  },
  {
    name: 'moca_find',
    description: 'MOCA 엔진에서 컴포넌트·전역 API·속성·이벤트·메서드와 화면 유형(목록상세·일괄편집·팝업 같은 설계서 말 → 무엇으로 짜나)을 키워드로 검색한다(한글·영문 모두 가능, 공백 구분 다중 키워드 = OR). UI 요소나 공통 로직(달력·차트·에디터·스와이프·날짜계산 등)을 새로 구현하기 전에 반드시 이 도구로 이미 있는지 확인한다 — 0건이면 엔진에 정말 없는 것이다.' + PAGE_NOTE,
    inputSchema: {
      type: 'object',
      properties: { keyword: { type: 'string', description: '검색 키워드 — 예: "체크박스", "chart 차트", "스와이프"' }, page: PAGE_PARAM, profile: PROFILE_PARAM },
      required: ['keyword'],
    },
  },
  {
    name: 'moca_component',
    description: '이름을 아는 컴포넌트·전역 API 의 상세 명세(속성·이벤트·메서드·필수 class·설명 전체)를 조회한다. 속성이나 메서드를 추측하거나 다른 화면에서 복사하지 말고 반드시 이 결과를 근거로 코딩한다.' + PAGE_NOTE,
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '컴포넌트명(Grid) · data-m-type 값(grid) · 전역명($g, $t, $g.date, MocaSwiper) · 스코프($p). 점으로 이어 좁힐 수 있다 — 섹션만: "grid.methods" · "grid.attrs" · "grid.events", 항목 하나만: "grid.colMerge"' },
        page: PAGE_PARAM, profile: PROFILE_PARAM,
      },
      required: ['name'],
    },
  },
  {
    name: 'moca_docs',
    description: 'MOCA 사용자·개발자 가이드를 전문검색한다(절 단위 반환). 설치·화면 개발 절차·레이아웃 문법·보안 연동처럼 API 단위가 아닌 사용법·개념 질문에 쓴다. API 명세는 moca_find/moca_component 가 더 정확하다.' + PAGE_NOTE,
    inputSchema: {
      type: 'object',
      properties: { keyword: { type: 'string', description: '검색 키워드 — 예: "레이아웃", "설치", "CSRF"' }, page: PAGE_PARAM, profile: PROFILE_PARAM },
      required: ['keyword'],
    },
  },
  {
    name: 'moca_example',
    description: '그 프로젝트의 실제 업무 화면이 곧 예제다(프로파일 examples — demo 는 ui/page 전부). 키워드로 색인(제목·컴포넌트·queryId·함수)을 찾거나, 화면 id(SAM1016)로 HTML 전문을 받는다. 비슷한 화면의 골격·속성 조합·함수 짜임을 볼 때 쓴다 — 패턴만 빌리고 통째로 옮기지 않는다.' + PAGE_NOTE,
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: '키워드(마스터 디테일 · 트리 · 결재) 또는 화면 id(SAM1016)' }, page: PAGE_PARAM, profile: PROFILE_PARAM },
      required: ['query'],
    },
  },
];

/* ── 의미 검색(임베딩) — 선택 기능. MOCA_EMBED_URL 이 있을 때만 켜진다 (2026-10-02) ──────────────
 * 키워드 검색은 글자가 겹쳐야 걸린다. aka(설계서 말)·patterns(화면 유형)로 대부분 메웠지만 「직원 사진을 크게 보기」
 * 「결재 진행 상황」처럼 사전에 없는 풀어 쓴 말은 못 잡는다. 그 빈틈만 임베딩으로 메운다 — **보탬이지 대체가 아니다**:
 * 키워드 결과는 그대로 두고, 의미로 가까운 컴포넌트·화면 유형을 결과에 더하고 순위를 올릴 뿐이다.
 *
 *   MOCA_EMBED_URL    임베딩 서버. 없으면 이 기능 전체가 없다(종전과 글자 하나 다르지 않다).
 *                     Ollama 면 http://호스트:11434 (POST /api/embed), 주소에 /v1 이 있으면 OpenAI 호환(POST …/embeddings)
 *   MOCA_EMBED_MODEL  기본 bge-m3(한국어·영어 다국어)
 *   MOCA_EMBED_MIN    이 유사도 이상만 더한다(기본 0.4)
 *   MOCA_EMBED_WEIGHT 순위에 더하는 무게 = 유사도 × 이 값(기본 4500 — 글자 일치 한 건이 1000, 이름 일치가 100000)
 *
 * 기본값은 eval/embed-eval.js 로 정했다(2026-10-02 · bge-m3 · 사전에 없는 풀어 쓴 설계서 말 20개):
 *   키워드만 1위 4/20 · 3위 안 6/20  →  + 의미(0.4 · 4500) 1위 11/20 · 3위 안 16/20.
 *   대가: 사전에 있는 말 12개 중 1개(「엑셀처럼 입력」)가 일괄 편집 대신 Input 을 1위로 올린다(일괄 편집은 그 아래에 남는다).
 *   모델을 바꾸면 유사도 분포가 달라지니 다시 잰다.
 *
 * 서버가 꺼져 있거나 느리면 **조용히 키워드 검색만** 한다(4초 제한, 실패하면 5분간 다시 부르지 않는다).
 * 「moca 폴더만 넘기면 끝」이 이 서버의 장점이라 의미 검색은 필수가 되면 안 된다.
 * 코퍼스 임베딩은 문장 해시로 OS 임시 폴더에 캐시한다 — 카탈로그가 바뀐 항목만 다시 보낸다. */
const EMBED = {
  url: String(process.env.MOCA_EMBED_URL || '').trim().replace(/\/+$/, ''),
  model: String(process.env.MOCA_EMBED_MODEL || 'bge-m3').trim(),
  min: parseFloat(process.env.MOCA_EMBED_MIN) || 0.4,
  weight: parseFloat(process.env.MOCA_EMBED_WEIGHT) || 4500,   // 순위에 더하는 무게 = 유사도 × weight (글자 일치 한 건 1000 · 이름 일치 100000)
  numGpu: parseInt(process.env.MOCA_EMBED_NUM_GPU, 10) || 0,    // Ollama 의 GPU 층 수 — 기본 0(CPU). 대화 모델과 GPU 를 다투지 않게
  downUntil: 0,
  corpusFor: null, corpus: null,   // 카탈로그 객체가 바뀌면 다시 만든다
  diskFile: null, disk: null,
};

/** 임베딩 서버 호출 — 문장 배열 → 벡터 배열. 실패하면 throw */
async function embedTexts(texts, timeoutMs) {
  const openai = /\/v1(\/|$)/.test(EMBED.url);
  const res = await fetch(openai ? EMBED.url + '/embeddings' : EMBED.url + '/api/embed', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    /* Ollama 는 5분 쉬면 모델을 내린다 — 다시 올리는 첫 호출이 수 초라 제한에 걸렸다(실측: 데운 뒤 13ms). 30분 붙잡아 둔다 */
    /* Ollama 면 기본으로 CPU 에서 돌린다(num_gpu 0 · 컨텍스트 8192 — bge-m3 의 최대치). 2026-10-02 test14: 대화 모델(qwen 27B ·
       컨텍스트 196K)과 같은 GPU PC 에서 임베딩 모델이 GPU 에 함께 올라온 뒤 시스템 메모리 여유가 21.7GB → 2.0GB(스왑 0.37GB)가 되고
       대화 요청 하나가 1.5~15초에서 35초~5분이 됐다. bge-m3 는 작아 CPU 로도 문장 하나 수십 ms 다. GPU 로 돌리려면 MOCA_EMBED_NUM_GPU=99 */
    body: JSON.stringify(openai ? { model: EMBED.model, input: texts } : {
      model: EMBED.model, input: texts, keep_alive: '30m',
      options: { num_gpu: EMBED.numGpu, num_ctx: 8192 },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`임베딩 서버 ${res.status}`);
  const j = await res.json();
  const vecs = openai ? (j.data || []).map((d) => d.embedding) : j.embeddings;
  if (!Array.isArray(vecs) || vecs.length !== texts.length) throw new Error('임베딩 응답 개수가 맞지 않습니다');
  return vecs;
}

const cosine = (a, b) => {
  let d = 0, x = 0, y = 0;
  for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; }
  return x && y ? d / Math.sqrt(x * y) : 0;
};

/** 검색 대상 문장 — 컴포넌트는 이름·한 줄 설명·별칭, 화면 유형은 제목·요지·별칭 */
function embedDocs(CAT) {
  const docs = [];
  for (const [name, d] of Object.entries(CAT.components))
    docs.push({ key: 'c:' + name, text: `${name} ${(d.types || []).join(' ')} — ${d.desc || ''} (${(d.aka || []).join(', ')})` });
  for (const [key, p] of Object.entries(CAT.patterns || {}))
    docs.push({ key: 'p:' + key, text: `${p.title} — ${p.use} (${(p.aka || []).join(', ')})` });
  return docs;
}

/* 예열과 첫 검색이 겹치면 한 번만 보낸다 */
const embedCorpus = () => EMBED.pending || (EMBED.pending = embedCorpusNow().finally(() => { EMBED.pending = null; }));
async function embedCorpusNow() {
  const CAT = catalog();
  if (EMBED.corpusFor === CAT) return EMBED.corpus;
  const crypto = require('crypto'), os = require('os');
  if (!EMBED.disk) {
    EMBED.diskFile = path.join(os.tmpdir(), 'moca-rag-embed-' + EMBED.model.replace(/[^\w.-]/g, '_') + '.json');
    try { EMBED.disk = JSON.parse(fs.readFileSync(EMBED.diskFile, 'utf8')); } catch (e) { EMBED.disk = {}; }
  }
  /* 해시에 서버 주소까지 넣는다 — 같은 모델명이라도 다른 서버(시험용 가짜 서버 등)의 벡터를 섞으면 차원이 달라
     유사도가 NaN 이 되고 의미 검색이 에러 없이 0건이 된다(실제로 그랬다) */
  const docs = embedDocs(CAT).map((d) => Object.assign(d, { h: crypto.createHash('sha1').update(EMBED.url + '\n' + d.text).digest('hex') }));
  const miss = docs.filter((d) => !EMBED.disk[d.h]);
  if (miss.length) {
    const vecs = await embedTexts(miss.map((d) => d.text), 60000);   // 처음 한 번은 전체라 넉넉히
    miss.forEach((d, i) => { EMBED.disk[d.h] = vecs[i]; });
    try { fs.writeFileSync(EMBED.diskFile, JSON.stringify(EMBED.disk)); } catch (e) { /* 캐시 실패는 성능만 손해 */ }
  }
  EMBED.corpus = docs.map((d) => ({ key: d.key, vec: EMBED.disk[d.h] }));
  EMBED.corpusFor = CAT;
  return EMBED.corpus;
}

/** 검색어와 의미로 가까운 항목 — Map('c:Grid' | 'p:listDetail' → 유사도). 꺼져 있거나 실패하면 null */
/* 의미 검색 표지 — 응답 끝 한 줄(2026-10-02). MCP 서버는 별도 프로세스라 부르는 쪽(에이전트)은 의미 검색이
   돌았는지·무엇을 보탰는지·실패했는지 알 길이 없었다. 켜져 있을 때만 붙인다(꺼져 있으면 응답은 종전과 글자 하나 다르지 않다).
   에이전트는 이 줄을 떼어 안쪽 로그에 찍고 모델에게는 넘기지 않는다 — 형식(〔moca-rag 의미 검색: …〕 한 줄)을 바꾸면 두 에이전트도 고친다 */
function semMark(sem) {
  if (!EMBED.url) return '';
  let s;
  if (sem) s = sem.size ? `on · 보탬 ${sem.size}건 — ` + [...sem].map(([k, v]) => `${k.slice(2)} ${v.toFixed(2)}`).join(' · ')
    : `on · 문턱(${EMBED.min}) 넘는 것 0건`;
  else s = Date.now() < EMBED.downUntil ? `쉼 — 임베딩 서버 실패로 5분간 키워드 검색만(${EMBED.lastErr || ''})` : 'on · 검색어 없음';
  return `\n〔moca-rag 의미 검색: ${s}〕`;
}

async function semanticHits(keyword) {
  if (!EMBED.url || !String(keyword || '').trim() || Date.now() < EMBED.downUntil) return null;
  try {
    const corpus = await embedCorpus();
    /* 한 번은 다시 묻는다 — GPU 를 대화 모델과 같이 쓰면 가끔 400·지연이 난다(실측) */
    const q = await embedTexts([String(keyword)], 8000).catch(() => embedTexts([String(keyword)], 8000)).then((v) => v[0]);
    if (corpus.some((d) => !d.vec || d.vec.length !== q.length)) {   // 서버의 모델이 바뀐 경우 — 캐시를 버리고 다시 만든다
      EMBED.disk = {}; EMBED.corpusFor = null;
      return semanticHits(keyword);
    }
    const hits = new Map();
    corpus.map((d) => [d.key, cosine(q, d.vec)]).filter(([, s]) => s >= EMBED.min)
      .sort((a, b) => b[1] - a[1]).slice(0, 5).forEach(([k, s]) => hits.set(k, s));
    return hits;
  } catch (e) {
    EMBED.downUntil = Date.now() + 5 * 60 * 1000;
    EMBED.lastErr = String(e.message || e).slice(0, 80);
    console.error(`[moca-rag] 의미 검색 실패 — 5분간 키워드 검색만 합니다: ${e.message}`);
    return null;
  }
}

async function callTool(name, args) {
  const a = args || {};
  _profileSel = a.profile ? String(a.profile) : '';   // 이 호출 동안만 — 끝나면 비워 기본(MOCA_PROFILE · demo)으로
  try { return await callToolNow(name, a); } finally { _profileSel = ''; }
}
async function callToolNow(name, a) {
  switch (name) {
    case 'moca_rules':     return rulesPaged(a.page);
    case 'moca_find': {
      const sem = await semanticHits(a.keyword);
      return findInCatalog(a.keyword, a.page, sem) + semMark(sem);
    }
    case 'moca_component': return componentDetail(a.name, a.page);
    case 'moca_docs':      return searchGuide(a.keyword, a.page);
    case 'moca_example':   return exampleTool(a.query, a.page);
    default: throw new Error(`알 수 없는 도구: ${name}`);
  }
}

/* ── JSON-RPC 2.0 over stdio (개행 구분) ──────────────────────────────── */
/* ★ 한글 등 비ASCII 는 \uXXXX 로 보낸다 — 받는 쪽 문자셋과 상관없이 깨지지 않게(2026-09-22).
   Java MCP SDK(StdioClientTransport)는 응답을 문자셋 지정 없는 InputStreamReader 로 읽는다. Java 17·Windows 의
   기본은 MS949 라, UTF-8 로 보낸 한글이 「[쪽 1/4」→「[履? 1/4」처럼 깨지고 ? 로 바뀐 글자는 복구되지 않는다.
   에이전트는 이 때문에 규칙·명세의 한글을 **깨진 채로** 받아 왔다. ASCII 만 보내면 어떤 문자셋으로 읽어도 같다. */
const asciiJson = (obj) => JSON.stringify(obj).replace(/[\u007f-￿]/g,
  (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
function send(obj) { process.stdout.write(asciiJson(obj) + '\n'); }
const reply = (id, result) => send({ jsonrpc: '2.0', id, result });
const replyErr = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });

const rl = readline.createInterface({ input: process.stdin, terminal: false });
/* 줄을 순서대로 처리한다 — 의미 검색이 켜지면 moca_find 가 비동기라, 그냥 두면 뒤 요청의 답이 먼저 나간다 */
let lineQueue = Promise.resolve();
rl.on('line', (line) => { lineQueue = lineQueue.then(() => handleLine(line)); });
/* 켜져 있으면 기동하자마자 데운다 — 모델 적재·코퍼스 임베딩을 첫 검색이 떠안지 않게(실패해도 검색 때 다시 시도한다) */
if (EMBED.url) embedCorpus().catch((e) => console.error(`[moca-rag] 의미 검색 예열 실패(검색 때 다시 시도): ${e.message}`));
console.error(EMBED.url ? `[moca-rag] 의미 검색 켜짐 — ${EMBED.url} · ${EMBED.model} · 유사도 ${EMBED.min} 이상`
  : '[moca-rag] 의미 검색 꺼짐(MOCA_EMBED_URL 없음) — 키워드 검색만');
async function handleLine(line) {
  line = line.trim();
  if (!line) return;
  let msg;
  try { msg = JSON.parse(line); } catch (e) { return; }         // 파싱 불가 줄은 무시
  const { id, method, params } = msg;

  try {
    if (method === 'initialize') {
      reply(id, {
        protocolVersion: (params && params.protocolVersion) || '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'moca-rag', version: '1.0.0' },
      });
    } else if (method === 'tools/list') {
      reply(id, { tools: TOOLS });
    } else if (method === 'tools/call') {
      let text;
      try {
        text = String(await callTool(params.name, params.arguments));   // 자르지 않는다 — 길면 도구가 쪽으로 나눠 준다
        reply(id, { content: [{ type: 'text', text }], isError: false });
      } catch (e) {
        reply(id, { content: [{ type: 'text', text: '오류: ' + e.message }], isError: true });
      }
    } else if (method === 'ping') {
      reply(id, {});
    } else if (id === undefined || id === null) {
      /* notifications/initialized 등 알림 — 응답 없음 */
    } else {
      replyErr(id, -32601, `지원하지 않는 메서드: ${method}`);
    }
  } catch (e) {
    if (id !== undefined && id !== null) replyErr(id, -32603, e.message);
    else console.error('[moca-rag]', e.message);
  }
}
