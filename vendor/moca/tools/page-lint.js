#!/usr/bin/env node
/**
 * page-lint.js — MOCA 화면(HTML)의 data-m-* 속성 정적 검사
 *
 * 엔진은 모르는 data-m-* 속성을 조용히 무시한다(화면은 뜨는데 기능만 빠짐).
 * 이 검사기가 그 구멍을 막는다 — 카탈로그(catalog.js) + 엔진 코드가 실제로 읽는 리터럴을
 * "아는 속성" 집합으로 삼아, 저장된 HTML 에서 없는 속성·없는 data-m-type 을 잡아낸다.
 *
 * 사용:
 *   node page-lint.js <file.html | dir> ...      # 파일/폴더(재귀) 검사. 오류 있으면 exit 1
 *   node page-lint.js --hook                     # 에이전트 훅 모드: stdin 의 JSON(tool_input.file_path)
 *                                                #   을 읽어 .html 이면 검사. 오류 → stderr + exit 2
 *                                                #   (Qwen Code / Claude Code 의 PostToolUse 규격)
 *
 * 판정:
 *   오류  — 카탈로그에도 엔진 코드에도 없는 data-m-* 속성 / 없는 data-m-type 값
 *           화면 스크립트가 둘(엔진은 첫 <script> 에만 $p 를 묶는다) / $p.code 에 엔진이 읽지 않는 옵션 키
 *   경고  — 속성 자체는 있지만 그 data-m-type 의 컴포넌트 속성이 아님(다른 컴포넌트 것)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MOCA_HOME = path.resolve(__dirname, '..');
const CATALOG = path.join(MOCA_HOME, 'js', 'catalog.js');
const ENGINE_DIRS = [path.join(MOCA_HOME, 'js'), path.join(MOCA_HOME, 'plugins')];

// data-m-type 값이지만 컴포넌트가 아닌 것 — 엔진이 셀렉터로 소비한다
const PSEUDO_TYPES = new Set(['thead', 'tfoot', 'button']);
/* 폼 구조의 옛 문법(2026-09-26 폐지) — 폼 자식은 컴포넌트가 아니라 data-m-type 을 쓰지 않는다.
   옛 값 → 새로 적을 것. 일반 「없는 타입」 오류 대신 바꿀 이름을 알려 준다 */
const LEGACY_FORM_TYPES = { tbody: 'data-m-body="tbody"', tr: 'data-m-row="tr"', th: 'data-m-cell="th"', td: 'data-m-cell="td"' };
// 어느 컴포넌트에나 붙을 수 있는 공통 속성(레이아웃 마커·반응형·크기)
const UNIVERSAL = new Set([
	'data-m-type', 'data-m-layout-part', 'data-m-mobilehide', 'data-m-mobileview', 'data-m-mobileheight',
	'data-m-hide', 'data-m-width', 'data-m-height', 'data-m-scopeid',
	'data-m-slot',   // 폼 자식이면 어떤 컴포넌트든 제목줄로 옮긴다(form.js) — 폼 자식 공통 속성
]);

function loadKnowledge() {
	const ctx = {};
	vm.createContext(ctx);
	vm.runInContext(fs.readFileSync(CATALOG, 'utf8'), ctx);
	const C = ctx.MOCA_CATALOG;

	const norm = (a) => { a = String(a).toLowerCase(); return a.startsWith('data-m-') ? a : 'data-m-' + a; };
	const known = new Set();          // 아는 속성 전체(카탈로그 ∪ 엔진)
	const wildcards = [];             // data-m-toolbarbtn* 같은 접두 패턴
	const perComp = {};               // 컴포넌트명 → 그 컴포넌트의 속성 집합(하위 구조·이벤트 포함)
	const typeMap = {};               // data-m-type 값(소문자) → 컴포넌트명
	const attrDesc = {};              // 속성 → "컴포넌트: 설명" (제안 문구용)

	const addAttr = (set, a, comp, desc) => {
		a = norm(a);
		if (a.endsWith('*')) { wildcards.push(a.slice(0, -1)); }
		set.add(a); known.add(a);
		if (comp && desc && !attrDesc[a]) attrDesc[a] = comp + ': ' + String(desc).split(/[—\n]/)[0].trim().slice(0, 60);
	};
	for (const [name, comp] of Object.entries(C.components)) {
		const set = new Set();
		(function walk(o) {
			if (!o || typeof o !== 'object') return;
			if (typeof o.attr === 'string') addAttr(set, o.attr, name, o.desc);
			for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v);
		})(comp);
		perComp[name] = set;
		for (const t of comp.types || []) typeMap[String(t).toLowerCase()] = name;
	}
	// 엔진 코드가 읽는 리터럴 — 카탈로그에 빠진 것을 보완(오탐 방지)
	for (const dir of ENGINE_DIRS) {
		if (!fs.existsSync(dir)) continue;
		for (const f of fs.readdirSync(dir)) {
			if (!/\.js$/.test(f) || f === 'catalog.js') continue;
			const s = fs.readFileSync(path.join(dir, f), 'utf8');
			for (const m of s.matchAll(/data-m-[a-zA-Z0-9-]+/g)) known.add(m[0].toLowerCase());
			for (const m of s.matchAll(/dataset\.m([A-Z][a-zA-Z0-9]*)/g)) known.add('data-m-' + m[1].toLowerCase());
		}
	}
	/* $p.code 가 실제로 읽는 옵션 키 — 카탈로그(scope.methods.code.options)가 원본이다. 여기에 베끼지 않는다 */
	const codeOptions = new Set(Object.keys((((C.scope || {}).methods || {}).code || {}).options || {}));
	return { known, wildcards, perComp, typeMap, attrDesc, codeOptions };
}

/* ── 화면 스크립트 검사 (2026-09-22) ──────────────────────────────────────
 * 위의 검사는 data-m-* 속성만 본다. 그래서 AI 가 만든 화면(SAM0232·SAM0233)이 두 가지로 콤보가 빈 채 나갔는데 통과했다.
 *   ① <body> 끝에 둘째 <script> — 엔진은 첫 script 에만 $p 를 이 화면에 묶어(frame.load 의 scripts[0]) 둘째의 $p 는
 *      정의되지 않은 채 블록째 실패한다(ReferenceError). 거기서 정의한 onpageload·콤보 바인딩이 통째로 사라진다.
 *   ② $p.code({ cmb_x: { table, column } }) — 엔진이 읽지 않는 옵션이라 조회 자체를 안 한다. 오류도 안 난다.
 * 화면인지는 **경로가 아니라 내용**으로 가린다 — 에이전트는 쓰기 전 내용을 임시 파일(moca-lint-*.html)로 넘긴다.
 * 첫 <script> 가 $p 를 쓰면 화면 스크립트다(셸 index.html 의 첫 script 는 엔진 로드라 걸리지 않는다). */
function lintScripts(K, text) {
	const errors = [];
	const src = text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
	const lineOf = (idx) => src.slice(0, idx).split('\n').length;
	const scripts = [...src.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
	if (scripts.length > 1 && /\$p\b/.test(scripts[0][2])) {
		for (const s of scripts.slice(1)) {
			errors.push({ line: lineOf(s.index), msg: '화면 스크립트가 둘입니다 — 엔진은 첫 <script> 에만 $p 를 이 화면에 묶습니다. '
				+ '이 <script> 안의 $p 는 정의되지 않아 블록째 실패합니다(여기서 정의한 onpageload·콤보 바인딩이 사라집니다). 내용을 첫 <script> 로 옮기고 이 태그를 지우세요.' });
		}
	}
	if (!K.codeOptions || !K.codeOptions.size) return errors;
	const allowed = [...K.codeOptions].join(' · ');
	for (const s of scripts) {
		const body = s[2], base = s.index + s[0].indexOf(body);
		/* JS 주석은 같은 길이의 공백으로 — 주석 속 예시(「$p.code({table…}) 는 틀렸다」)를 잡지 않게. 'http://' 는 남긴다 */
		const js = body.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
			.replace(/(^|[^:\\])\/\/[^\n]*/g, (m, p) => p + m.slice(p.length).replace(/./g, ' '));
		for (const call of js.matchAll(/\$p\.code\s*\(/g)) {
			for (const k of codeOptionKeys(js, call.index + call[0].length)) {
				if (K.codeOptions.has(k.key)) continue;
				errors.push({ line: lineOf(base + k.at), msg: "$p.code 옵션 '" + k.key + "' — 엔진이 읽지 않는 키라 콤보가 빈 채로 뜹니다(오류도 안 납니다). "
					+ '쓸 수 있는 키: ' + allowed + ". 예) { cmb_x: { code:'GROUP_CD' } } 또는 { cmb_x: { queryId:'select…Combo', allOption:{ value:'', label:'전체' } } } — moca_component(\"$p\")" });
			}
		}
	}
	return errors;
}

/** $p.code( 뒤 인자에서 **옵션 키**(컴포넌트 id 아래, 중괄호 2단계)만 뽑는다. 인자가 객체 리터럴이 아니면 빈 목록 */
function codeOptionKeys(js, from) {
	const out = [];
	let paren = 1, brace = 0, i = from, q = null, sawObject = false;
	for (; i < js.length && paren > 0; i++) {
		const c = js[i];
		if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
		if (c === '"' || c === "'" || c === '`') {
			if (brace === 2) {
				const end = js.indexOf(c, i + 1);
				if (end > i && /^\s*:/.test(js.slice(end + 1, end + 20))) { out.push({ key: js.slice(i + 1, end), at: i }); i = end; continue; }
			}
			q = c; continue;
		}
		if (c === '(') paren++;
		else if (c === ')') paren--;
		else if (c === '{') { brace++; sawObject = true; }
		else if (c === '}') brace--;
		else if (brace === 2 && /[A-Za-z_$]/.test(c) && !/[\w$]/.test(js[i - 1] || '')) {
			const m = /^([A-Za-z_$][\w$]*)\s*:/.exec(js.slice(i, i + 64));
			if (m && js[i + m[0].length] !== ':') out.push({ key: m[1], at: i });
			if (m) i += m[1].length - 1;
		}
	}
	return sawObject ? out : [];
}

function isKnown(K, a) {
	return K.known.has(a) || K.wildcards.some((w) => a.startsWith(w));
}

function levenshtein(a, b) {
	const m = a.length, n = b.length;
	const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
	for (let j = 1; j <= n; j++) d[0][j] = j;
	for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
		d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
	return d[m][n];
}

// 없는 이름에 가장 가까운 아는 이름 — ① 꼬리 일치(part → layout-part) ② 편집거리
function suggest(a, candidates) {
	const core = a.replace(/^data-m-/, '');
	const list = [...candidates].filter((k) => !k.endsWith('*') && k !== a);
	const tail = list.filter((k) => k.replace(/^data-m-/, '').split('-').pop() === core.split('-').pop());
	if (tail.length === 1) return tail[0];
	let best = null, bestD = Infinity;
	for (const k of list) {
		const d = levenshtein(core, k.replace(/^data-m-/, ''));
		if (d < bestD) { bestD = d; best = k; }
	}
	return bestD <= Math.max(2, Math.floor(core.length * 0.4)) ? best : null;
}

// 화면에 그려지지 않는 선언 컴포넌트 — 레이아웃 안에 두면 칸으로 세어져 뒤 칸의 비율이 밀린다
const DECL_TYPES = new Set(['dataset', 'transaction']);

/* 프로젝트 규칙(선택) — 파일 위치에서 위로 올라가며 moca-project.json 을 찾아 그 안의 "lint" 를 쓴다.
   { "lint": { "required": [ { "files": "<정규식>", "exclude": "<정규식>", "pattern": "<정규식>", "message": "…" } ] } }
   files/exclude 는 저장소 기준 상대경로(슬래시)에, pattern 은 파일 내용에 건다.
   (구 형식 moca-lint.json — 최상위에 required — 도 읽는다) */
function loadProjectRules(file) {
	let dir = path.dirname(path.resolve(file));
	for (let i = 0; i < 12; i++) {
		for (const name of ['moca-project.json', 'moca-lint.json']) {
			const p = path.join(dir, name);
			if (!fs.existsSync(p)) continue;
			try {
				const j = JSON.parse(fs.readFileSync(p, 'utf8'));
				return { root: dir, rules: j.lint || j };
			} catch (e) { return null; }
		}
		const up = path.dirname(dir);
		if (up === dir) break;
		dir = up;
	}
	return null;
}

function lintProjectRules(file, text) {
	const errors = [];
	const pr = loadProjectRules(file);
	if (!pr) return errors;
	const rel = path.relative(pr.root, path.resolve(file)).split(path.sep).join('/');
	for (const r of (Array.isArray(pr.rules.required) ? pr.rules.required : [])) {
		if (!r || !r.files || !r.pattern) continue;
		if (!new RegExp(r.files).test(rel)) continue;
		if (r.exclude && new RegExp(r.exclude).test(rel)) continue;
		if (!new RegExp(r.pattern).test(text)) errors.push({ line: 1, msg: r.message || ('필수 마크업이 없습니다: ' + r.pattern) });
	}
	// rootLayout: 모든 화면은 <body> 아래 첫 컴포넌트가 루트 레이아웃이어야 한다(데이터셋·트랜잭션 선언은 그 앞에 올 수 있다)
	const rl = pr.rules.rootLayout;
	if (rl && rl.files && new RegExp(rl.files).test(rel) && !(rl.exclude && new RegExp(rl.exclude).test(rel))) {
		const bodyM = text.match(/<body[^>]*>/i);
		if (bodyM) {
			const base = bodyM.index + bodyM[0].length;
			// 주석·<script>·<style> 은 내용째 지운다(줄 수 유지) — 화면 골격이 아니다
			const src = text.slice(base)
				.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
				.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (m) => m.replace(/[^\n]/g, ' '));
			let first = null;
			let skipDepth = 0;            // 선언 컴포넌트(dataset·transaction) 안을 건너뛰는 중이면 > 0
			const VOIDS = /^(br|hr|img|input|meta|link|col|area|base|source|track|wbr|embed|param)$/i;
			for (const tag of src.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g)) {
				const closing = tag[1] === '/', name = tag[2], a = tag[3];
				const selfClosing = VOIDS.test(name) || /\/\s*$/.test(a);
				if (skipDepth > 0) {
					if (closing) skipDepth--; else if (!selfClosing) skipDepth++;
					continue;
				}
				if (closing) continue;
				const typeM = a.match(/data-m-type\s*=\s*["']?([^"'\s>]+)/i);
				if (typeM && DECL_TYPES.has(typeM[1].toLowerCase())) { if (!selfClosing) skipDepth = 1; continue; }
				first = { attrs: a, line: text.slice(0, base + tag.index).split('\n').length };
				break;
			}
			if (first && !(/\bdata-m-layout\s*=/.test(first.attrs) && /data-m-layout-part\s*=\s*["']root["']/.test(first.attrs))) {
				errors.push({ line: first.line, msg: rl.message || '화면은 <body> 아래 첫 컴포넌트가 루트 레이아웃이어야 합니다: <div data-m-type="layout" data-m-layout="vfit:fit:auto" data-m-layout-part="root">…</div>(영역 하나 = 칸 하나 — moca-rules §3). 데이터셋·트랜잭션 선언만 그 앞에 둘 수 있습니다.' });
			}
		}
	}
	// searchForm: 조회조건 폼(data-m-variant="search") 안의 th·td 는 style·(tar 외) class 를 가질 수 없다 —
	// 간격은 moca.css 의 표준 토큰(--m-search-gap-label/--m-search-gap-set)이 정하고, 화면이 px 를 적으면 화면마다 갈라진다.
	const sf = pr.rules.searchForm;
	if (sf && sf.files && new RegExp(sf.files).test(rel) && !(sf.exclude && new RegExp(sf.exclude).test(rel))) {
		const clean = text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
		for (const open of clean.matchAll(/<div\b[^>]*data-m-variant\s*=\s*["']search["'][^>]*>/gi)) {
			let depth = 0, end = clean.length;                 // 여는 태그부터 짝 닫힘까지 — div 깊이 세기
			const re = /<(\/?)div\b[^>]*>/gi; re.lastIndex = open.index;
			let t; while ((t = re.exec(clean))) { if (t[1]) { depth--; if (depth === 0) { end = t.index; break; } } else if (!/\/\s*>$/.test(t[0])) depth++; }
			const block = clean.slice(open.index, end);
			for (const cell of block.matchAll(/<div\b[^>]*data-m-cell\s*=\s*["'](th|td)["'][^>]*>/gi)) {
				const a = cell[0], bad = [];
				if (/\bstyle\s*=/i.test(a)) bad.push('style');
				const cm = a.match(/\bclass\s*=\s*["']([^"']*)["']/i);
				if (cm) { const extra = cm[1].split(/\s+/).filter((c) => c && c !== 'tar'); if (extra.length) bad.push('class="' + extra.join(' ') + '"'); }
				if (bad.length) errors.push({ line: clean.slice(0, open.index + cell.index).split('\n').length, msg: (sf.message || '조회조건 폼의 th·td 에는 style·class 를 주지 않습니다 — 간격은 moca.css 의 표준 토큰이 정합니다.') + ' [' + bad.join(', ') + ']' });
			}
		}
	}
	return errors;
}

function lintText(K, text) {
	const errors = [], warns = [];
	// 주석은 같은 길이의 공백으로 치환(줄 번호 유지)
	const src = text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
	const lineOf = (idx) => src.slice(0, idx).split('\n').length;
	const typeNames = Object.keys(K.typeMap).map((t) => 'data-m-' + t);
	// 열림/닫힘 태그를 따라가며 "직계 부모가 레이아웃인가"를 판정하기 위한 스택
	const stack = [];
	const VOID = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'col', 'area', 'base', 'source', 'track', 'wbr', 'embed', 'param']);
	for (const tag of src.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g)) {
		const closing = tag[1] === '/', tagName = tag[2].toLowerCase(), attrsText = tag[3];
		if (closing) { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].tag === tagName) { stack.length = i; break; } continue; }
		const parent = stack[stack.length - 1];
		const selfClosing = VOID.has(tagName) || /\/\s*$/.test(attrsText);
		const isLayout = /\bdata-m-layout\s*=/.test(attrsText);
		if (!selfClosing) stack.push({ tag: tagName, isLayout });
		if (!/data-m-/.test(attrsText)) continue;
		const line = lineOf(tag.index);
		const typeM = attrsText.match(/data-m-type\s*=\s*["']?([^"'\s>]+)/i);
		const typeVal = typeM ? typeM[1].toLowerCase() : null;
		/* 값 필드는 컴포넌트다(2026-09-26) — data-m-ref 는 data-m-type 이 있는 요소에만. 구 보기 폼의 <span data-m-ref> 는
		   컴포넌트가 아니라 표시 가공(쉼표·날짜)을 할 주체가 없었다 → output 컴포넌트로 대체 */
		if (!typeVal && /\bdata-m-ref\s*=/i.test(attrsText)) {
			errors.push({ line, msg: 'data-m-ref 가 컴포넌트가 아닌 요소에 있습니다 — 보기 값은 <div data-m-type="output" data-m-ref="…"></div> 로 적으세요(구 <span data-m-ref> 는 폐지. 금액·날짜는 data-m-datatype="money|date", 그리드에 붙은 폼이면 그리드 컬럼 표시를 물려받는다).' });
		}
		if (typeVal && DECL_TYPES.has(typeVal) && parent && parent.isLayout) {
			warns.push({ line, msg: 'data-m-type="' + typeM[1] + '" 이 레이아웃 안에 있습니다. 레이아웃은 직계 자식을 칸으로 세므로 뒤 칸의 비율이 밀립니다. <body> 바로 뒤, 루트 레이아웃 앞으로 옮기세요.' });
		}
		let comp = null;
		if (typeVal) {
			comp = K.typeMap[typeVal] || null;
			if (!comp && LEGACY_FORM_TYPES[typeVal]) {
				errors.push({ line, msg: 'data-m-type="' + typeM[1] + '" — 폼 구조의 옛 문법입니다. ' + LEGACY_FORM_TYPES[typeVal] + ' 로 적으세요(폼 자식은 컴포넌트가 아니라 data-m-type 을 쓰지 않는다 · tbody→data-m-body · tr→data-m-row · th|td→data-m-cell).' });
			} else if (!comp && !PSEUDO_TYPES.has(typeVal)) {
				const near = suggest('data-m-' + typeVal, typeNames);
				errors.push({ line, msg: 'data-m-type="' + typeM[1] + '" — MOCA 에 없는 컴포넌트 타입입니다.' + (near ? ' 혹시 "' + near.replace(/^data-m-/, '') + '"?' : ' moca_find 로 검색하세요.') });
			}
		}
		/* 폼 변형 누락(2026-09-22) — 「있어야 할 속성이 없는」 경우라 위의 「없는 속성」 검사로는 안 잡힌다.
		   variant 가 없으면 엔진이 클래스를 하나도 안 붙여 th/td 가 맨 div 로 쌓이는데, 경고조차 안 난다.
		   AI 가 만든 상세폼 세 개가 그 상태로 나갔다. 통과 조건 셋 중 하나:
		     ① data-m-variant  ② 구 화면의 class="moca_table_form|search" 직접 지정
		     ③ data-m-refgrid — 그리드에 붙은 폼은 엔진이 form 으로 추론한다(form.js variantClass.infer)
		   셋 다 없는 폼은 무엇인지 아무도 모르는 폼이다 — 오류로 낸다(저장 거부). */
		if (typeVal === 'form'
				&& !/\bdata-m-variant\s*=/i.test(attrsText)
				&& !/\bclass\s*=\s*["'][^"']*\bmoca_table_(form|search)\b/i.test(attrsText)
				&& !/\bdata-m-refgrid\s*=/i.test(attrsText)) {
			errors.push({ line, msg: 'data-m-type="form" 에 data-m-variant 가 없습니다 — "form"(상세 입력) 또는 "search"(조회조건) 을 적으세요. 없으면 th/td 스타일이 통째로 빠집니다(경고 없이). 그리드에 붙는 상세폼이면 data-m-refgrid 만으로도 엔진이 form 으로 봅니다.' });
		}
		/* 기간 달력의 값 키는 두 이름(2026-09-26) — getValue 가 {from, to} 라 폼 getRowJSON·setRowJSON 이
		   "시작키,종료키" 로 나눠 담는다. 이름이 하나면 종료일이 조용히 빠진다(오류 없이 시작일만 간다). */
		if (typeVal === 'inputmulticalendar') {
			for (const an of ['data-m-ref', 'data-m-detailref']) {
				const rm = attrsText.match(new RegExp('(?:^|\\s)' + an + '\\s*=\\s*["\']([^"\']*)["\']', 'i'));
				if (rm && rm[1].split(',').map((s) => s.trim()).filter(Boolean).length !== 2) {
					errors.push({ line, msg: an + '="' + rm[1] + '" — 기간 달력은 이름을 두 개 적습니다: ' + an + '="시작키,종료키"'
						+ ' (예: "REG_DATE_FROM,REG_DATE_TO"). getValue() 가 {from, to} 라 하나만 적으면 종료일이 조용히 빠집니다.' });
				}
			}
		}
		const seen = new Set();
		for (const am of attrsText.matchAll(/(?:^|\s)(data-m-[a-zA-Z0-9-]+)(?=\s*=|\s|$)/g)) {
			const a = am[1].toLowerCase();
			if (seen.has(a)) continue;
			seen.add(a);
			if (!isKnown(K, a)) {
				const near = suggest(a, K.known);
				errors.push({ line, msg: am[1] + ' — MOCA 에 없는 속성입니다. 엔진이 무시하므로 기능이 조용히 빠집니다.' + (near ? ' 혹시 ' + near + '?' + (K.attrDesc[near] ? ' (' + K.attrDesc[near] + ')' : '') : ' moca_find 로 검색해 실제 속성명을 확인하세요.') });
			} else if (comp && !K.perComp[comp].has(a) && !UNIVERSAL.has(a) && !K.wildcards.some((w) => a.startsWith(w))) {
				warns.push({ line, msg: am[1] + ' — ' + comp + '(data-m-type="' + typeM[1] + '") 의 속성이 아닙니다.' + (K.attrDesc[a] ? ' (' + K.attrDesc[a] + ')' : '') + ' moca_component 로 확인하세요.' });
			}
		}
	}
	/* 버튼만 있는 폼 행(2026-09-23, moca-rules §6-3-1) — 빈 th + 버튼만 든 td 가 한 줄을 통째로 먹는다(AIS1200 [생성]).
	   실행 버튼은 폼 제목줄로(data-m-slot="header"). 폼 행(tr)은 폼 안에만 있으므로 tr 블록만 본다. */
	for (const open of src.matchAll(/<div\b[^>]*data-m-row\s*=\s*["']tr["'][^>]*>/gi)) {
		let depth = 0, end = src.length;
		const re = /<(\/?)div\b[^>]*>/gi; re.lastIndex = open.index;
		let t; while ((t = re.exec(src))) { if (t[1]) { depth--; if (depth === 0) { end = t.index; break; } } else if (!/\/\s*>$/.test(t[0])) depth++; }
		const inner = src.slice(open.index + open[0].length, end);
		const thM = inner.match(/<div\b[^>]*data-m-cell\s*=\s*["']th["'][^>]*>([\s\S]*?)<\/div>/i);
		const thText = thM ? thM[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, '').trim() : '';
		if (thText) continue;
		if (!/<button\b/i.test(inner)) continue;
		const rest = inner.replace(/<button\b[\s\S]*?<\/button>/gi, '')
			.replace(/<div\b[^>]*data-m-cell\s*=\s*["'](th|td)["'][^>]*>/gi, '').replace(/<\/div>/gi, '')
			.replace(/<input\b[^>]*type\s*=\s*["']?(file|hidden)[^>]*>/gi, '').replace(/<span\b[^>]*>\s*<\/span>/gi, '').trim();
		if (!rest) warns.push({ line: lineOf(open.index), msg: '버튼만 있는 폼 행입니다 — 한 줄을 통째로 먹고 버튼이 구석에 떠 균형이 깨집니다. 실행 버튼은 폼 제목줄로 옮기세요: 버튼을 폼의 자식으로 두고 data-m-slot="header"(moca-rules §6-3-1).' });
	}
	/* 응답 키를 지어낸 것(2026-09-26 SAM0239) — tran.exe 응답은 queryId 키로 온다(moca-rules §5 「pRes['selectXxxList']」).
	   res.list 는 없는 키라 undefined 이고, 이어지는 .length 에서 화면이 통째로 안 열린다("Cannot read properties of undefined").
	   규칙에 적혀 있었는데도 에이전트가 지어냈다 — 그래서 저장 전에 막는다. 콜백 인자에서 .list 를 읽을 때만 본다
	   (grd.list 처럼 그리드 데이터를 읽는 정당한 쓰임은 콜백 인자가 아니라 걸리지 않는다) */
	const cbParams = new Set();
	for (const m of src.matchAll(/callback\s*:\s*(?:async\s+)?(?:function\s*\(\s*([A-Za-z_$][\w$]*)|\(?\s*([A-Za-z_$][\w$]*)\s*\)?\s*=>)/g)) cbParams.add(m[1] || m[2]);
	for (const p of cbParams) {
		const re = new RegExp('\\b' + p.replace(/\$/g, '\\$') + '\\.list\\b', 'g');
		for (const u of src.matchAll(re)) {
			errors.push({ line: lineOf(u.index), msg: p + '.list — tran.exe 응답에 list 키는 없습니다. 응답은 queryId 키로 옵니다: ' + p + "['selectXxxList'] || [] (moca-rules §5)." });
		}
	}
	/* 라벨 칸 폭을 화면이 적은 것(2026-09-26) — 상세폼 라벨 칸은 엔진이 그 폼의 가장 긴 라벨에 맞춘다(form.js _fitLabelWidth).
	   종전엔 고정 120px 가 맞지 않아 화면마다 width:90~150px 를 적었고(샘플 39곳), 폼마다 라벨 여백이 제각각이었다 */
	for (const m of src.matchAll(/<div\b[^>]*data-m-cell\s*=\s*["']th["'][^>]*\bstyle\s*=\s*["'][^"']*\bwidth\s*:/gi)) {
		errors.push({ line: lineOf(m.index), msg: '라벨 칸(data-m-cell="th")에 폭(style width)을 적지 않습니다 — 엔진이 그 폼에서 가장 긴 라벨에 맞춥니다.' });
	}
	/* 입력형 컴포넌트에 인라인 폭(2026-10-02) — 폭은 data-m-width 가 맡는다("fill"·"200px"·"100%").
	   규칙이 style width 를 허용하던 때 AI 가 「남은 폭 채우기」를 style="width:auto; flex:1" 로 즉석 처방했다(test10) */
	for (const m of src.matchAll(/<div\b[^>]*data-m-type\s*=\s*["'](input|selectbox|inputPop|inputCalendar|inputMultiCalendar|combobox)["'][^>]*>/gi)) {
		const st = /\bstyle\s*=\s*(["'])([^"']*)\1/i.exec(m[0]);
		if (!st || !/(^|;)\s*(width|flex)\s*:/i.test(st[2])) continue;
		const w = /(?:^|;)\s*width\s*:\s*([^;]+)/i.exec(st[2]);
		const flex = /(?:^|;)\s*flex\s*:/i.test(st[2]);
		const sug = flex ? 'fill' : (w ? w[1].trim() : 'fill');
		errors.push({ line: lineOf(m.index), msg: m[1] + ' 에 인라인 폭(style="' + st[2].trim() + '")을 적지 않습니다 — 폭은 data-m-width 로 고릅니다: data-m-width="' + sug + '" ("fill" = 줄의 남은 폭을 채운다). moca-rules §6.' });
	}
	/* data-m-slot 은 폼 안에서만 뜻이 있다(2026-10-02) — 폼이 자기 안의 슬롯을 제목줄로 옮긴다. 폼 밖이면 아무 일도 안 하고 그 자리에 남는다 */
	for (const m of src.matchAll(/<(div|button|span)\b[^>]*\bdata-m-slot\s*=\s*["'](header|header-left)["'][^>]*>/gi)) {
		if (!insideForm(src, m.index)) errors.push({ line: lineOf(m.index), msg: 'data-m-slot="' + m[2] + '" 이 폼 밖에 있습니다 — 슬롯은 폼(data-m-type="form") 안의 노드만 그 폼의 제목줄로 옮겨집니다. 폼 밖이면 아무 일도 하지 않고 그 자리에 남습니다.' });
	}
	/* moca_btn_row 는 버튼 전용 줄(2026-10-02) — 버튼이 아닌 것의 줄은 moca_row. btn_row 는 버튼이 폭을 나눠 갖게 만들어
	   체크박스·콤보를 넣으면 뜻과 모양이 어긋난다(AIS1200 이 옵션 체크 줄로 썼고, AI 는 그 이름을 보고 쓸 수 없었다) */
	for (const m of src.matchAll(/<div\b[^>]*class\s*=\s*["'][^"']*\bmoca_btn_row\b[^"']*["'][^>]*>/gi)) {
		const inner = innerOf(src, m.index + m[0].length);
		const nonBtn = /<div\b[^>]*data-m-type\s*=\s*["'](?!button["'])([A-Za-z]+)["']/i.exec(inner);
		if (nonBtn) warns.push({ line: lineOf(m.index), msg: 'moca_btn_row 는 버튼 전용 줄입니다 — 안에 ' + nonBtn[1] + ' 가 있습니다. 버튼이 아닌 것의 줄은 <div class="moca_row"> 로 감쌉니다(칸 안 줄 나누기, moca-rules §6-3-3).' });
	}
	/* 큰따옴표 속성 안에 큰따옴표 JSON(2026-09-26, SAM1008) — data-m-itemset="[{"cd":"Y",…}]" 는 HTML 이 속성을 `[{` 에서 끊어
	   나머지를 엉뚱한 속성으로 읽는다. 엔진은 그 조각을 JSON.parse 하다 「Expected property name … position 2」로 화면을 통째로 못 연다 */
	for (const m of src.matchAll(/\b(data-m-[a-z0-9-]+)\s*=\s*"(\[?\{)"/gi)) {
		errors.push({ line: lineOf(m.index), msg: m[1] + '="' + m[2] + '"… — 큰따옴표 속성 안에 큰따옴표 JSON 을 넣어 속성이 거기서 끊깁니다(화면이 「Expected property name」으로 안 열립니다). JSON 값은 작은따옴표로 감쌉니다: ' + m[1] + '=\'[{"cd":"Y","nm":"사용"}]\'' });
	}
	layoutTokenCount(src, errors, warns);
	editGridCheck(src, errors);
	masterDetailCheck(src, errors);
	confirmSaveCheck(src, errors);
	quoteBreakCheck(src, errors);
	return { errors, warns };
}

/* 속성 값이 따옴표에서 끊김(2026-11-05, ADM002·SYS001·SYS003) — 큰따옴표 값 안에 큰따옴표가 들어가면 브라우저는 거기서 값을 끝내고
   나머지를 엉터리 속성·글자로 읽어 화면에 「계속하시겠습니까?">」 같은 글자가 샌다. 9-01 「그리드 접기」 일괄 적용이
   data-m-editguardmsg 값 속 <br> 에 data-m-toolbarbtnpc='{"fold":"true"}' 를 붙인 사고다. 위 태그 검사는 [^>]* 로 첫 > 까지만
   읽어 따옴표를 따라가지 않으므로 못 잡았다 — 여기서는 브라우저처럼 따옴표를 따라가며 속성 이름에 따옴표·괄호가 섞이면 낸다.
   `="[{"` 모양은 바로 위 itemset 검사가 더 자세히 알려 주므로 건너뛴다. 스크립트·스타일 본문은 HTML 속성이 아니라 뺀다 */
function quoteBreakCheck(src, errors) {
	const body = src.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi, (m, a, t, inner, b) => a + inner.replace(/[^\n]/g, ' ') + b);
	const lineOf = (idx) => body.slice(0, idx).split('\n').length;
	const re = /<[a-zA-Z][a-zA-Z0-9-]*/g;
	for (let m; (m = re.exec(body));) {
		let i = re.lastIndex, lastVal = null, lastName = null;
		while (i < body.length) {
			while (i < body.length && /\s/.test(body[i])) i++;
			if (body[i] === '>' || i >= body.length) break;
			if (body[i] === '/') { i++; continue; }
			const s = i;
			while (i < body.length && !/[\s=>]/.test(body[i])) i++;
			const name = body.slice(s, i);
			if (/["'<{}]/.test(name)) {
				if (!/^\[?\{$/.test(lastVal || '')) {
					errors.push({ line: lineOf(s), msg: (lastName || '속성') + ' 값이 따옴표에서 끊겼습니다 — 큰따옴표로 감싼 값 안에 큰따옴표(")가 들어 있어, 브라우저가 거기서 값을 끝내고 뒤('
						+ name.slice(0, 30) + '…)를 엉터리 속성으로 읽습니다. 태그 뒤에 남은 글자가 화면에 그대로 보입니다. 값 안의 " 를 지우거나 &quot; 로 쓰고, JSON 값은 작은따옴표로 감쌉니다.' });
				}
				while (i < body.length && body[i] !== '>') i++;
				break;
			}
			lastName = name; lastVal = null;
			while (i < body.length && /\s/.test(body[i])) i++;
			if (body[i] !== '=') continue;
			i++;
			while (i < body.length && /\s/.test(body[i])) i++;
			const q = body[i];
			if (q === '"' || q === "'") {
				const e = body.indexOf(q, i + 1);
				if (e < 0) { i = body.length; break; }
				lastVal = body.slice(i + 1, e); i = e + 1;
			} else {
				const v = i; while (i < body.length && !/[\s>]/.test(body[i])) i++;
				lastVal = body.slice(v, i);
			}
		}
		re.lastIndex = Math.max(re.lastIndex, i);
	}
}

/* 편집 그리드인데 고칠 수 있는 칸이 하나도 없다(2026-09-26, SAM1007) — 툴바에 행추가(addrow)를 줘 C/U/D 저장을 하는 그리드인데
   컬럼이 전부 기본값(input 셀 = readonly)이라, 행은 추가되지만 값을 넣을 수 없어 저장할 것이 없다. 오류도 안 난다.
   설계서가 「CRUD」라고 했는데 에이전트가 수정 칸을 빠뜨린 실사고다. 폼이 data-m-refgrid 로 이 그리드를 편집하면(단건) 해당 없다. */
function editGridCheck(src, errors) {
	const lineOf = (idx) => src.slice(0, idx).split('\n').length;
	const EDIT_TYPES = /^(selectbox|combobox|checkbox|radio|calendar|inputcalendar|textarea)$/i;
	for (const g of src.matchAll(/<div\b([^>]*\bdata-m-type\s*=\s*["']grid["'][^>]*)>/gi)) {
		const attrs = g[1];
		const pc = /data-m-toolbarbtnpc\s*=\s*'([^']*)'/i.exec(attrs) || /data-m-toolbarbtnpc\s*=\s*"([^"]*)"/i.exec(attrs);
		if (!pc || !/["']?addrow["']?\s*:\s*["']true["']/i.test(pc[1])) continue;
		const id = (/\bid\s*=\s*["']([^"']+)["']/i.exec(attrs) || [])[1] || '';
		if (id && new RegExp('data-m-refgrid\\s*=\\s*["\']' + id.replace(/[$]/g, '\\$') + '["\']', 'i').test(src)) continue;
		/* 그리드 블록 — 여는 div 부터 짝이 맞는 닫는 div 까지 */
		let depth = 0, end = src.length;
		const re = /<(\/?)div\b[^>]*>/gi; re.lastIndex = g.index;
		for (let m; (m = re.exec(src));) { depth += m[1] ? -1 : 1; if (depth === 0) { end = re.lastIndex; break; } }
		const block = src.slice(g.index + g[0].length, end);
		let cols = 0, editable = 0;
		for (const c of block.matchAll(/<(?:div|td)\b([^>]*\b(?:data-m-col|id)\s*=[^>]*)>/gi)) {
			const a = c[1]; if (!/data-m-col\s*=|<td/i.test(c[0])) continue;
			cols++;
			const ct = (/data-m-celltype\s*=\s*["']([^"']+)["']/i.exec(a) || [])[1] || 'input';
			const ro = (/data-m-readonly\s*=\s*["']([^"']+)["']/i.exec(a) || [])[1];
			if (ro === 'false' || (EDIT_TYPES.test(ct) && ro !== 'true')) editable++;
		}
		if (cols && !editable) {
			errors.push({ line: lineOf(g.index), msg: 'grid' + (id ? ' "' + id + '"' : '') + ' — 툴바에 행추가(addrow)가 있는 편집 그리드인데 기존 행을 고칠 수 있는 칸이 하나도 없습니다. input 셀은 기본이 읽기전용이고 신규행(C)에서만 풀려서, 추가·삭제는 되지만 조회해 온 행은 수정(U)할 수 없습니다(오류도 안 납니다). '
				+ '수정할 컬럼에 data-m-readonly="false" 를 주세요(코드·사용여부 같은 값은 data-m-celltype="selectbox" + data-m-itemset). 키(PK)는 그대로 두면 신규행에서만 입력되고, 집계·등록일처럼 사람이 안 쓰는 컬럼은 data-m-addroweditable="false" 로 신규행에서도 잠급니다. 조회 전용이면 addrow/delrow 를 빼세요.' });
		}
	}
}

/* 저장 확인창을 moca.$g.confirm 으로 감쌌다(2026-09-28, SAM1016) — 「저장하시겠습니까?」 → 확인 → 그제야 엔진의 필수값 검사가 돌아
   「OO은(는) 필수입력항목입니다」 가 뜬다(확인을 누른 뒤에 막힌다). 저장 요청은 moca.$t.exe({ confirm:'문구', url:'/common/save.do', … }) 로 —
   엔진이 검사 → 확인창 → 전송 순서를 지킨다. 콜백이 곧바로 저장하거나, 저장 함수 이름을 넘기는 두 모양을 잡는다 */
function confirmSaveCheck(src, errors) {
	const lineOf = (idx) => src.slice(0, idx).split('\n').length;
	const SAVE = /(?:moca\.\$t|tran)\.exe\s*\(\s*\{[^]*?\/common\/save\.do/;
	/* 여는 괄호 위치부터 짝이 맞는 닫는 괄호까지(문자열 안 괄호는 무시) — 콜백 몸통만 정확히 본다(범위를 글자 수로 자르면 뒤 함수까지 잡는다) */
	const block = (from) => {
		let d = 0, q = null;
		for (let i = from; i < src.length; i++) {
			const ch = src[i];
			if (q) { if (ch === '\\') i++; else if (ch === q) q = null; continue; }
			if (ch === '"' || ch === "'" || ch === '`') q = ch;
			else if (ch === '(' || ch === '{') d++;
			else if (ch === ')' || ch === '}') { d--; if (d === 0) return src.slice(from, i + 1); }
		}
		return src.slice(from);
	};
	for (const m of src.matchAll(/moca\.\$g\.confirm\s*\(/g)) {
		const call = block(m.index + m[0].length - 1);
		const first = (/^\(\s*('[^']*'|"[^"]*"|[^,]*)/.exec(call) || [])[1] || '';
		if (/삭제|지우|delete/i.test(first)) continue;   // 삭제 확인 — 삭제(D) 행은 필수값 검사를 하지 않으니 순서 문제가 없다
		let hit = SAVE.test(call);
		const after = call;
		if (!hit) {   // confirm('…', _doSave) — 넘긴 함수의 몸통을 본다
			const fn = (/moca\.\$g\.confirm\s*\([^,]+,\s*([\w$.]+)\s*[,)]/.exec(after) || [])[1];
			if (fn && !/^function$/.test(fn)) {
				const name = fn.replace(/^\$p\./, '');
				const at = src.search(new RegExp('(?:var\\s+|\\$p\\.)' + name.replace(/[$]/g, '\\$') + '\\s*=\\s*function'));
				if (at >= 0) hit = SAVE.test(src.slice(at, at + 900));
			}
		}
		if (hit) errors.push({ line: lineOf(m.index), msg: '저장 확인창을 moca.$g.confirm 으로 감쌌습니다 — 그러면 「저장하시겠습니까?」 를 확인한 뒤에야 필수값 검사가 돌아 확인 뒤에 막힙니다. '
			+ 'moca.$t.exe({ confirm: \'변경된 내용을 저장하시겠습니까?\', url: \'/common/save.do\', data: {…} }) 로 쓰세요 — 엔진이 필수값 검사 → 확인창 → 전송 순서를 지킵니다.' });
	}
}

/* 마스터-디테일인데 마스터에 편집 가드(editguard + editguardtarget=디테일)가 없다(2026-09-28, SAM1013) — 행 선택(data-m-onrowselected)으로
   다른 그리드를 채우는 마스터가 있고, 그 옆에 행추가(addrow)가 있는 편집 그리드가 있으면 그것은 디테일이다. 가드가 없으면
   ① 저장 전(C) 마스터에 디테일을 붙여 저장이 FK 위반으로 죽고 ② 디테일을 고치다 마스터 행을 누르면 수정분이 경고 없이 사라진다.
   규칙 문서에 적었는데도 에이전트가 가드 없는 옛 화면을 본떠 빠뜨렸다 — 그래서 문서가 아니라 검사로 막는다 */
function masterDetailCheck(src, errors) {
	const lineOf = (idx) => src.slice(0, idx).split('\n').length;
	const grids = [...src.matchAll(/<div\b([^>]*\bdata-m-type\s*=\s*["']grid["'][^>]*)>/gi)].map((g) => {
		const a = g[1];
		const pc = /data-m-toolbarbtnpc\s*=\s*'([^']*)'/i.exec(a) || /data-m-toolbarbtnpc\s*=\s*"([^"]*)"/i.exec(a);
		return { idx: g.index, id: (/\bid\s*=\s*["']([^"']+)["']/i.exec(a) || [])[1] || '',
			master: /data-m-onrowselected\s*=/i.test(a), edit: !!(pc && /["']?addrow["']?\s*:\s*["']true["']/i.test(pc[1])),
			guard: /data-m-editguard\s*=\s*["']true["']/i.test(a), target: (/data-m-editguardtarget\s*=\s*["']([^"']+)["']/i.exec(a) || [])[1] || '' };
	});
	const master = grids.filter((g) => g.master)[0];
	if (!master) return;
	/* 디테일로 보는 조건을 좁힌다 — 행 선택 핸들러가 조회해 drawGrid 로 채우는 화면만. 셀타입 시연(TPL013)처럼
	   행 선택 핸들러는 있지만 옆 그리드와 무관한 화면을 잡지 않게(오탐) */
	const hName = (/data-m-onrowselected\s*=\s*["']\$p\.([\w$]+)["']/i.exec(src) || [])[1];
	const hAt = hName ? src.search(new RegExp('\\$p\\.' + hName.replace(/[$]/g, '\\$') + '\\s*=\\s*(async\\s+)?function')) : -1;
	const hBody = hAt < 0 ? '' : src.slice(hAt, (src.slice(hAt + 1).search(/\n\$p\.[\w$]+\s*=/) + hAt + 1) || src.length);
	if (!/drawGrid\s*\(/.test(hBody)) return;
	for (const g of grids) {
		if (g.master || !g.edit || (master.guard && master.target === g.id)) continue;
		if (g.id && src.indexOf("'" + g.id + "'") < 0 && src.indexOf('"' + g.id + '"', g.idx + 1) < 0) continue;
		errors.push({ line: lineOf(g.idx), msg: 'grid' + (g.id ? ' "' + g.id + '"' : '') + ' — 마스터 그리드' + (master.id ? ' "' + master.id + '"' : '') + ' 의 행 선택으로 채워지는 디테일 편집 그리드인데 마스터에 편집 가드가 없습니다. '
			+ '없으면 저장 전(신규) 마스터 행에 디테일을 붙여 저장이 FK 위반으로 실패하고, 디테일을 고치다 마스터 행을 누르면 수정분이 경고 없이 사라집니다. '
			+ '마스터 그리드' + (master.id ? ' "' + master.id + '"' : '') + ' 에 data-m-editguard="true" data-m-editguardtarget="' + (g.id || '디테일그리드id') + '" 를 주세요 — 편집 가드와 디테일의 [행추가]·[저장] 잠금을 엔진이 합니다(디테일 쪽·onbeforeaddrow·저장 함수 검사는 따로 짜지 않습니다).' });
	}
}

/* 레이아웃 토큰 수 ↔ 칸 수(2026-09-23, POP_RUNLOG) — 칸 3개에 `vfit:fit:auto:fit`(토큰 4개)를 줬더니 토큰이 한 칸씩 밀려
   `auto`(남는 높이 채움)가 버튼 줄에 걸리고 로그 칸은 내용 높이로 줄어, 팝업 아래가 통째로 비었다.
   엔진(layout.js)은 토큰을 칸 순서대로 붙이고 남는 토큰을 **조용히 버린다** — 오류도 경고도 없다.
   토큰은 layout.js _parseRatios 와 같은 정규식으로 센다. 칸은 직계 자식 요소(선언 컴포넌트 dataset·transaction 제외).
   <script>·<style> 안의 HTML 문자열이 칸으로 세지지 않게 내용을 지운 사본으로 센다(줄 수는 유지). */
/** pos 위치가 어떤 폼(div[data-m-type="form"]) 안에 있는가 — 그 앞의 div 여닫음을 쌓아 본다 */
function insideForm(src, pos) {
	const re = /<(\/?)div\b([^>]*)>/gi;
	const stack = [];
	let m;
	while ((m = re.exec(src)) && m.index < pos) {
		if (m[1]) stack.pop();
		else stack.push(/data-m-type\s*=\s*["']form["']/i.test(m[2]));
	}
	return stack.some(Boolean);
}

/** from(여는 <div> 바로 뒤)부터 그 div 가 닫히기 전까지의 글 — div 깊이만 센다 */
function innerOf(src, from) {
	const re = /<(\/?)div\b[^>]*>/gi;
	re.lastIndex = from;
	let depth = 1, m;
	while ((m = re.exec(src))) {
		depth += m[1] ? -1 : 1;
		if (depth === 0) return src.slice(from, m.index);
	}
	return src.slice(from);
}

function layoutTokenCount(src, errors, warns) {
	const text = src.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (m) => m.replace(/[^\n]/g, ' '));
	const lineOf = (idx) => text.slice(0, idx).split('\n').length;
	const VOID = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'col', 'area', 'base', 'source', 'track', 'wbr', 'embed', 'param']);
	const stack = [];
	const judge = (e) => {
		if (!e.tokens) return;
		const t = e.tokens.length, n = e.kids;
		if (t > n) {
			errors.push({ line: e.line, msg: 'data-m-layout="' + e.spec + '" — 칸은 ' + n + '개인데 토큰이 ' + t + '개입니다. 토큰은 칸 순서대로 붙고 남는 것은 버려져, 뒤 칸의 크기가 한 칸씩 밀립니다(예: auto 가 버튼 줄에 걸려 아래가 빈다). 칸 수만큼만 적으세요.' });
		} else if (t > 1 && t < n) {
			warns.push({ line: e.line, msg: 'data-m-layout="' + e.spec + '" — 칸은 ' + n + '개인데 토큰이 ' + t + '개입니다. 빠진 칸은 균등(1)으로 잡힙니다 — 의도가 아니면 칸 수만큼 적으세요.' });
		}
	};
	for (const tag of text.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g)) {
		const closing = tag[1] === '/', name = tag[2].toLowerCase(), a = tag[3];
		if (closing) {
			for (let i = stack.length - 1; i >= 0; i--) if (stack[i].tag === name) { judge(stack[i]); stack.length = i; break; }
			continue;
		}
		const parent = stack[stack.length - 1];
		const typeM = a.match(/data-m-type\s*=\s*["']?([^"'\s>]+)/i);
		if (parent && parent.tokens && !(typeM && DECL_TYPES.has(typeM[1].toLowerCase()))) parent.kids++;
		if (VOID.has(name) || /\/\s*$/.test(a)) continue;
		const specM = a.match(/\bdata-m-layout\s*=\s*["']([^"']*)["']/i);
		let tokens = null;
		if (specM) {
			const m = specM[1].match(/(?:\d+(?:\.\d+)?px|\d+(?:\.\d+)?|auto|fit)(?::(?:\d+(?:\.\d+)?px|\d+(?:\.\d+)?|auto|fit))*/i);   // layout.js _parseRatios 와 같다(소수 비율 포함)
			tokens = m ? m[0].split(':') : [];
		}
		stack.push({ tag: name, tokens, spec: specM ? specM[1] : '', kids: 0, line: lineOf(tag.index) });
	}
}

function lintFile(K, file) {
	const text = fs.readFileSync(file, 'utf8');
	const r = /data-m-/.test(text) ? lintText(K, text) : { errors: [], warns: [] };
	r.errors = lintProjectRules(file, text).concat(r.errors, lintScripts(K, text), handBuiltFormCheck(file, text));
	return r;
}

/* 맨 div 로 짠 입력 폼(2026-10-02, SAM1031) — 라벨+입력 줄을 화면 class(sam1031_row·_th·_td)로 직접 짜면 엔진 폼의
   채움 사슬(칸 → 폼 → textarea 행)이 걸리지 않아 textarea 가 2줄 높이에서 멈추고, 라벨 폭 맞춤·필수 표시·모바일 쌓기도 빠진다.
   규칙(§3-1 「라벨 + 입력칸 묶음 = form」)에 있었는데도 에이전트가 그림의 카드 모양을 따라 div 로 짰다 — 그래서 저장 전에 막는다.
   업무 화면만 본다(COM_·POP_·WGT_ 는 로그인 칸·팝업 조회줄처럼 폼 밖 입력이 정당하다). 폼 밖 입력이 하나뿐인 것(채팅 입력·패널 헤더 콤보)도 정당하다 */
function handBuiltFormCheck(file, text) {
	const errors = [];
	if (/^(COM_|POP_|WGT_)/i.test(path.basename(file))) return errors;
	const src = text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
		.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (m) => m.replace(/[^\n]/g, ' '));
	const lineOf = (idx) => src.slice(0, idx).split('\n').length;
	const FIELD = /^(input|selectbox|combobox|inputCalendar|inputMultiCalendar|inputPop|textarea|checkboxGroup|checkbox|radio|toggle|ckeditor)$/i;
	const HOME = /data-m-type\s*=\s*["'](form|grid)["']|data-m-cell\s*=/i;   // 폼·그리드·폼 모양 표(td) 안이면 제자리다
	const stack = [], loose = [];
	for (const m of src.matchAll(/<(\/?)div\b([^>]*)>/gi)) {
		if (m[1]) { stack.pop(); continue; }
		const typeM = /data-m-type\s*=\s*["']([A-Za-z]+)["']/i.exec(m[2]);
		if (typeM && FIELD.test(typeM[1]) && !stack.some(Boolean)) loose.push({ type: typeM[1], idx: m.index });
		if (!/\/\s*$/.test(m[2])) stack.push(HOME.test(m[2]));
	}
	if (loose.length >= 2) {
		errors.push({ line: lineOf(loose[0].idx), msg: '입력 컴포넌트 ' + loose.length + '개(' + loose.map((l) => l.type).join('·') + ')가 폼 밖의 맨 div 줄에 있습니다 — 라벨 + 입력 묶음은 화면 class(…_row·…_th·…_td)로 짜지 않고 폼으로 적습니다: '
			+ '<div data-m-type="form" data-m-variant="form" id="fom_x" data-m-label="제목"><div data-m-body="tbody"><div data-m-row="tr"><div data-m-cell="th">라벨</div><div data-m-cell="td">입력</div></div></div></div>. '
			+ '폼이어야 textarea 행이 칸의 남는 높이를 채우고 라벨 폭·필수 표시·모바일 쌓기가 맞습니다(moca-rules §3-2).' });
	}
	for (const m of src.matchAll(/<input\b[^>]*\btype\s*=\s*["']?(checkbox|radio)\b[^>]*>/gi)) {
		errors.push({ line: lineOf(m.index), msg: '<input type="' + m[1] + '"> 를 직접 적지 않습니다 — ' + (m[1].toLowerCase() === 'checkbox'
			? '<div data-m-type="checkboxGroup" id="cbg_x" data-m-itemset=\'[{"value":"Y","label":"라벨"}]\'></div>'
			: '<div data-m-type="radio" id="rdo_x" data-m-itemset=\'[{"value":"A","label":"라벨"}]\'></div>') + ' 로 적습니다(테마·한 줄 균형은 컴포넌트가 맞춥니다).' });
	}
	for (const m of src.matchAll(/<(textarea|select)\b(?![^>]*data-m-type)[^>]*>/gi)) {
		errors.push({ line: lineOf(m.index), msg: '<' + m[1] + '> 를 직접 적지 않습니다 — <div data-m-type="' + (m[1].toLowerCase() === 'select' ? 'selectbox' : 'textarea') + '" id="…"></div> 로 적습니다.' });
	}
	return errors;
}

function format(file, r) {
	const rel = path.relative(process.cwd(), file) || file;
	const out = [];
	if (r.errors.length) out.push('✖ MOCA 화면 검사 — 오류 ' + r.errors.length + '건: ' + rel);
	for (const e of r.errors) out.push('   ' + e.line + '행: ' + e.msg);
	if (r.warns.length) out.push('△ MOCA 화면 검사 — 경고 ' + r.warns.length + '건: ' + rel);
	for (const w of r.warns) out.push('   ' + w.line + '행: ' + w.msg);
	return out.join('\n');
}

function collect(p, acc) {
	const st = fs.statSync(p);
	if (st.isDirectory()) { for (const f of fs.readdirSync(p)) collect(path.join(p, f), acc); }
	else if (/\.html?$/i.test(p)) acc.push(p);
	return acc;
}

let hookRan = false;
function trace(msg) {   // PAGE_LINT_TRACE=<파일> 이면 훅 동작을 기록한다(문제 진단용)
	if (!process.env.PAGE_LINT_TRACE) return;
	try { fs.appendFileSync(process.env.PAGE_LINT_TRACE, new Date().toISOString() + ' ' + msg + '\n'); } catch (e) { /* 무시 */ }
}
function runHook(raw) {
	if (hookRan) return;
	hookRan = true;
	trace('stdin(' + raw.length + '): ' + raw.slice(0, 300).replace(/\s+/g, ' '));
	let file = null, isQwen = false;
	try {
		const j = JSON.parse(raw);
		const ti = j.tool_input || {};
		file = ti.file_path || ti.absolute_path || ti.path || null;
		// Qwen Code 는 도구명이 snake_case(write_file·edit), Claude Code 는 PascalCase(Write·Edit)
		isQwen = /^[a-z_]+$/.test(String(j.tool_name || '')) || /[\\/]\.qwen[\\/]/.test(String(j.transcript_path || ''));
	} catch (e) { process.exit(0); }
	if (!file || !/\.html?$/i.test(file) || !fs.existsSync(file)) { trace('skip file=' + file); process.exit(0); }
	const K = loadKnowledge();
	const r = lintFile(K, file);
	trace('lint ' + file + ' errors=' + r.errors.length + ' warns=' + r.warns.length + ' qwen=' + isQwen);
	const text = format(file, r) + (r.errors.length ? '\n→ 위 속성을 실제 MOCA 속성명으로 고쳐 다시 저장하세요.' : '');
	if (r.errors.length) {
		if (isQwen) {
			// Qwen Code 의 PostToolUse 는 exit 2(stderr) 의 deny 결정을 모델에 전달하지 않는다 —
			// continue:false 만 도구 응답을 오류로 바꿔 모델이 읽는다. 추가 컨텍스트도 함께 싣는다.
			process.stdout.write(JSON.stringify({
				continue: false,
				stopReason: text,
				hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: text },
			}) + '\n');
			process.exit(0);
		}
		// Claude Code: exit 2 + stderr 가 모델에 오류 피드백으로 전달된다
		process.stderr.write(text + '\n');
		process.exit(2);
	}
	if (r.warns.length) {
		if (isQwen) {
			process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: text } }) + '\n');
		} else {
			process.stdout.write(text + '\n');
		}
	}
	process.exit(0);
}

function main() {
	const args = process.argv.slice(2);
	if (args[0] === '--hook') {
		// stdin 은 스트림으로 읽는다 — Windows 에서 셸을 거친 파이프는 readFileSync(0) 이 예외를 낸다
		let raw = '';
		process.stdin.setEncoding('utf8');
		process.stdin.on('data', (d) => { raw += d; });
		process.stdin.on('end', () => runHook(raw));
		process.stdin.on('error', () => process.exit(0));
		setTimeout(() => runHook(raw), 5000).unref();   // stdin 이 안 닫히는 환경 대비
		return;
	}
	if (!args.length) { console.log('usage: node page-lint.js <file.html|dir> ... | --hook'); process.exit(0); }
	const K = loadKnowledge();
	const files = args.reduce((acc, a) => collect(path.resolve(a), acc), []);
	let nErr = 0, nWarn = 0, nFile = 0;
	for (const f of files) {
		const r = lintFile(K, f);
		nErr += r.errors.length; nWarn += r.warns.length; nFile++;
		if (r.errors.length || r.warns.length) console.log(format(f, r));
	}
	console.log(nFile + '개 파일 검사 — 오류 ' + nErr + '건, 경고 ' + nWarn + '건 (아는 속성 ' + K.known.size + '개 기준)');
	process.exit(nErr ? 1 : 0);
}
main();
