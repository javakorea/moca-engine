/* ============================================================
 * guide-check.js — MOCA 가이드 문서(moca-guide.html/.pdf) 정합성 검사
 *
 * 검사 항목
 *   [1] (오류) PDF 짝 신선도 — moca-guide.pdf 가 없거나 moca-guide.html 보다
 *       오래됐으면 실패. HTML 만 고치고 PDF 재생성을 잊는 드리프트를 잡는다.
 *       → 해결: /moca-guide 커맨드로 PDF 재생성
 *   [2] (오류) data-m-type 실재 — 가이드 본문에 등장하는 data-m-type="X" 의
 *       X 가 catalog.js 의 컴포넌트 types 에 실제로 존재하는지
 *   [3] (경고) data-m-* 속성 실재 — 본문에 등장하는 data-m-xxx 속성명이
 *       catalog.js 의 어느 컴포넌트 attrs 에도 없으면 경고(오탈자 의심)
 *
 * 사용:  node src/main/webapp/vendor/moca/tools/guide-check.js [--strict]
 *        (--strict: 경고도 실패로 취급)
 * ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DOCS = path.join(__dirname, '..', 'docs');
const HTML = path.join(DOCS, 'moca-guide.html');
const PDF  = path.join(DOCS, 'moca-guide.pdf');
const CATALOG = path.join(__dirname, '..', 'js', 'catalog.js');

const strict = process.argv.includes('--strict');
const errors = [];
const warns = [];

/* ── [1] PDF 짝 신선도 ─────────────────────────────── */
if (!fs.existsSync(HTML)) {
	errors.push('moca-guide.html 이 없습니다: ' + HTML);
} else if (!fs.existsSync(PDF)) {
	errors.push('moca-guide.pdf 가 없습니다 — /moca-guide 로 생성하세요.');
} else {
	const htmlM = fs.statSync(HTML).mtimeMs;
	const pdfM = fs.statSync(PDF).mtimeMs;
	if (pdfM < htmlM) {
		errors.push('moca-guide.pdf 가 HTML 보다 오래됐습니다(HTML 수정 후 재생성 누락) — /moca-guide 로 재생성하세요.');
	}
}

/* ── 카탈로그 로드 (catalog-check.js 와 동일 방식) ──── */
let catalog = null;
try {
	const ctx = {};
	vm.createContext(ctx);
	vm.runInContext(fs.readFileSync(CATALOG, 'utf8'), ctx);
	catalog = ctx.MOCA_CATALOG;
} catch (e) {
	errors.push('catalog.js 로드 실패: ' + e.message);
}

if (catalog && fs.existsSync(HTML)) {
	const html = fs.readFileSync(HTML, 'utf8');

	/* 카탈로그의 전체 타입/속성 집합 수집 */
	const knownTypes = new Set();
	const knownAttrs = new Set(['data-m-type', 'data-m-layout', 'data-m-layout-part']);
	for (const compName of Object.keys(catalog.components || {})) {
		const comp = catalog.components[compName];
		(comp.types || []).forEach((t) => knownTypes.add(t));
		/* 카탈로그 attrs/events 항목은 { 키: { attr: 'data-m-xxx', desc: … } } 구조 —
		   실제 속성명은 .attr 에 있다. Grid 의 col/th/td 하위 그룹은 재귀로 수집. */
		const collectAttrs = (obj) => {
			if (!obj || typeof obj !== 'object') return;
			for (const k of Object.keys(obj)) {
				const v = obj[k];
				if (v && typeof v === 'object') {
					if (typeof v.attr === 'string' && v.attr.indexOf('data-m-') === 0) {
						// 접두어 패턴('data-m-toolbarbtn*')은 * 제거해 접두 매칭용으로 저장
						knownAttrs.add(v.attr.replace(/\*$/, ''));
					} else if (!v.attr) {
						collectAttrs(v);
					}
				}
			}
		};
		collectAttrs(comp.attrs);
		collectAttrs(comp.events);
	}

	/* ── [2] data-m-type 값 실재 ── */
	const typeRe = /data-m-type="([a-zA-Z]+)"/g;
	let m;
	const badTypes = new Set();
	while ((m = typeRe.exec(html)) !== null) {
		// 문서 예제의 tbody/tr/th/td/table/frame/layout 등 구조 타입은 카탈로그 비대상
		const structural = ['tbody', 'tr', 'th', 'td', 'table', 'frame', 'layout'];
		if (!knownTypes.has(m[1]) && structural.indexOf(m[1]) === -1) badTypes.add(m[1]);
	}
	badTypes.forEach((t) => errors.push('가이드에 등장하는 data-m-type="' + t + '" 가 catalog.js 컴포넌트 types 에 없습니다.'));

	/* ── [3] data-m-* 속성명 실재(경고) ── */
	const attrRe = /data-m-[a-z][a-z0-9-]*/g;
	const seen = new Set();
	while ((m = attrRe.exec(html)) !== null) seen.add(m[0]);
	seen.forEach((attr) => {
		if (attr === 'data-m-type') return;
		let ok = false;
		for (const known of knownAttrs) {
			if (attr === known || attr.indexOf(known) === 0) { ok = true; break; }
		}
		if (!ok) warns.push('가이드의 속성 ' + attr + ' 이(가) catalog.js 어느 컴포넌트 attrs 에도 없습니다(오탈자 또는 카탈로그 누락 의심).');
	});
}

/* ── 결과 출력 ─────────────────────────────────────── */
console.log('guide-check — moca-guide.html ↔ moca-guide.pdf ↔ catalog.js');
if (errors.length === 0 && warns.length === 0) {
	console.log('정합성 이상 없음 ✅');
	process.exit(0);
}
errors.forEach((e) => console.log('  [오류] ' + e));
warns.forEach((w) => console.log('  [경고] ' + w));
process.exit(errors.length > 0 || (strict && warns.length > 0) ? 1 : 0);
