#!/usr/bin/env node
/**
 * eclipse-templates-gen.js — 카탈로그에서 **이클립스 HTML 템플릿 XML** 을 만든다.
 *
 * 왜 필요한가
 * -----------
 * 대부분의 SI 프로젝트가 이클립스를 쓰는데(전자정부표준프레임워크가 이클립스 기반),
 * MOCA 의 자동완성(IntelliSense)은 VS Code 확장이라 그쪽에서는 쓸 수 없다.
 * 이클립스에 완전한 자동완성을 만들려면 Java + OSGi + WTP 플러그인이라 비용이 크다.
 *
 * 그 전에, **이클립스가 원래 갖고 있는 Templates 기능**으로 가장 아픈 부분만 덜어낸다:
 * 26종 컴포넌트의 골격·필수 class·속성 이름을 외워서 손으로 치는 일.
 *
 *   Preferences → Web → HTML Files → Editor → Templates → [Import...]
 *   편집기에서  mgrid  + Ctrl+Space  →  그리드 골격이 통째로 들어온다
 *   태그 안에서  data-m-  + Ctrl+Space  →  그 자리에 쓸 수 있는 속성 목록
 *
 * ★ XML 을 손으로 관리하면 반드시 카탈로그와 어긋난다 — 그래서 생성물로 둔다.
 *   원본은 계속 `js/catalog.js` 한 곳이고, /moca-apidoc 이 이 생성기도 함께 돌린다.
 *
 * 실행
 *   node src/main/webapp/vendor/moca/tools/eclipse-templates-gen.js
 * 산출물
 *   vendor/moca/docs/moca-eclipse-templates.xml
 *   배포되면 https://teammoca.co.kr/vendor/moca/docs/moca-eclipse-templates.xml 로 받아 간다.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
/* 골격은 skeletons.js 한 곳에서 만든다 — 플러그인이 읽는 moca-catalog.json 과 같은 것을 쓰기 위해서다 */
const { buildSkeletons } = require('./skeletons.js');

const MOCA = path.resolve(__dirname, '..');
const SRC = path.join(MOCA, 'js', 'catalog.js');
const OUT = path.join(MOCA, 'docs', 'moca-eclipse-templates.xml');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(SRC, 'utf8'), ctx);
const cat = ctx.MOCA_CATALOG;
if (!cat || !cat.components) {
	console.error('catalog.js 에서 MOCA_CATALOG 를 읽지 못했습니다: ' + SRC);
	process.exit(1);
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* 이클립스 템플릿은 ${…} 를 변수로 읽는다 — 본문의 ${id}·${cursor} 는 **그대로 두어야**
   Tab 으로 옮겨 다니며 채우는 자리가 된다. 처음에 $ 를 $$ 로 일괄 이스케이프했다가
   그 변수까지 $${id} 로 죽었다(2026-08-23). 리터럴 달러가 필요해지면 그때만 $$ 로 적는다. */
const cut = (s, n) => {
	const t = String(s || '').replace(/\s+/g, ' ').trim();
	return t.length > n ? t.slice(0, n - 1) + '…' : t;
};

/* ── 새 파일 마법사(New → HTML File)에 뜨는 화면 뼈대 ────────────────────────
   context="html_new" 로 넣으면 **New HTML File 마법사의 템플릿 목록**에 나타난다
   ("New HTML File (5)" 옆에 함께). 그 전에는 화면 뼈대를 손으로 복사·붙여넣기 해야 했다.
   내용은 CLAUDE.md 5-2 의 ui/page 화면 표준이다 —
     · 화면 함수는 모두 $p. 아래(SPA 스코프)   · <script src> 를 넣지 않는다(엔진은 index.html 이 로드)
   ${encoding} 은 이클립스가 프로젝트 인코딩으로 채워 준다(내장 템플릿과 같은 방식). */
const NEW_FILE = [
	{
		id: 'moca.new.screen',
		name: 'MOCA 업무화면',
		desc: 'MOCA ui/page 화면 표준 뼈대 ($p 스코프 · onpageload)',
		body: '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="${encoding}">\n<title>${title}</title>\n</head>\n'
			+ '<script>\n'
			+ '/* 화면 함수는 모두 $$p. 아래에 붙인다(SPA 스코프). <script src> 는 넣지 않는다 */\n'
			+ '$$p.onpageload = function() {\n\t${cursor}\n}\n'
			+ '</script>\n<body onpageload="onpageload">\n\n</body>\n</html>',
	},
	{
		id: 'moca.new.screen.layout',
		name: 'MOCA 업무화면 (레이아웃 포함)',
		desc: 'MOCA ui/page 화면 표준 뼈대 + 레이아웃 골격(검색영역 fit / 본문 auto)',
		body: '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="${encoding}">\n<title>${title}</title>\n</head>\n'
			+ '<script>\n'
			+ '/* 화면 함수는 모두 $$p. 아래에 붙인다(SPA 스코프). <script src> 는 넣지 않는다 */\n'
			+ '$$p.onpageload = function() {\n\t${cursor}\n}\n'
			+ '</script>\n<body onpageload="onpageload">\n'
			+ '\t<div data-m-type="layout" data-m-layout="vfit:auto" data-m-layout-part="root">\n'
			+ '\t\t<div data-m-layout-part="1">\n'
			+ '\t\t\t<!-- 검색영역 : mform + Ctrl+Space -->\n'
			+ '\t\t</div>\n'
			+ '\t\t<div data-m-layout-part="2">\n'
			+ '\t\t\t<!-- 본문 : mgrid + Ctrl+Space -->\n'
			+ '\t\t</div>\n'
			+ '\t</div>\n'
			+ '</body>\n</html>',
	},
];

/* 컴포넌트 골격 — skeletons.js 가 만든다(카탈로그 + 손으로 관리하는 필수속성 예외) */
const tags = buildSkeletons(cat).map((t) => ({
	id: t.id,
	name: t.name,
	/* 여러 줄 템플릿은 넣은 자리의 들여쓰기가 뒷줄에 붙지 않는다(이클립스 Templates 동작) —
	   제안 목록 설명에 정렬 단축키를 적어 둔다. 화면 파일에 주석을 남기지 않으면서
	   필요한 순간(고르기 직전)에 보이는 자리가 여기다. */
	desc: t.desc + (t.multiline ? '  · 넣은 뒤 Ctrl+Shift+F 로 정렬' : ''),
	body: t.body,
}));

const attrMap = new Map();  // 속성명 → { desc, comps:Set }

for (const [name, c] of Object.entries(cat.components)) {
	const types = c.types || [];

/* 속성 + 이벤트를 한 묶음으로 — 편집기에서는 둘 다 "태그 안에 쓰는 것" 이다.
   ★ attrs 는 평탄하지 않다. grid 처럼 자식 태그를 갖는 컴포넌트는 attrs 아래에
     colDiv·col·th·td 같은 **묶음**을 두고 그 안에 속성을 넣는다. 한 겹만 훑으면
     data-m-sortable·data-m-width·data-m-displayfunction 처럼 **가장 많이 치는
     컬럼 속성이 통째로 빠진다**(2026-08-23 실측으로 발견). 그래서 재귀로 모은다. */
const collect = (node, where) => {
	for (const [key, a] of Object.entries(node || {})) {
		if (!a || typeof a !== 'object') continue;
		if (typeof a.attr === 'string') {
			const attr = a.attr;
			if (!/^data-m-/i.test(attr)) continue;   // id 같은 표준 속성은 이클립스가 이미 안다
			if (attr === 'data-m-type') continue;     // 골격 템플릿이 이미 넣어 준다
			/* HTML 속성명은 대소문자를 가리지 않는다 — 카탈로그에 data-m-scopeid / data-m-scopeId 처럼
			   두 표기가 섞여 있어도 편집기에는 하나로만 보여야 한다(소문자 기준으로 합친다). */
			const kk = attr.toLowerCase();
			if (!attrMap.has(kk)) attrMap.set(kk, { desc: a.desc || '', comps: new Set() });
			const e = attrMap.get(kk);
			if (!e.desc && a.desc) e.desc = a.desc;
			e.comps.add(where);
		} else {
			/* attr 가 없으면 묶음이다 — 어느 자식 태그의 속성인지 이름을 붙여 내려간다 */
			collect(a, where + ' ' + key);
		}
	}
};
collect(c.attrs, types[0] || name);
collect(c.events, types[0] || name);
}

tags.sort((a, b) => a.name.localeCompare(b.name));
const attrs = [...attrMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));

const out = [];
out.push('<?xml version="1.0" encoding="UTF-8" standalone="no"?>');
out.push('<!-- MOCA 이클립스 HTML 템플릿 — vendor/moca/js/catalog.js 에서 자동 생성된 파일입니다.');
out.push('     손으로 고치지 마세요(다음 생성 때 사라집니다). 규격을 고치려면 catalog.js 를 고치고');
out.push('     /moca-apidoc 으로 다시 만드세요.');
out.push('');
out.push('     쓰는 법 : Preferences → Web → HTML Files → Editor → Templates → [Import...] 로 이 파일을 읽습니다.');
out.push('       · 컴포넌트 골격 : 편집기에서  m + 컴포넌트이름  (예: mgrid) 뒤 Ctrl+Space');
out.push('       · 속성          : 태그 안에서  data-m-  뒤 Ctrl+Space -->');
out.push('<templates>');

for (const t of NEW_FILE) {
	out.push(`  <template autoinsert="true" context="html_new" deleted="false" description="${esc(t.desc)}" enabled="true" id="${t.id}" name="${t.name}">${esc(t.body)}</template>`);
}
for (const t of tags) {
	out.push(`  <template autoinsert="true" context="html_tag" deleted="false" description="${esc(t.desc)}" enabled="true" id="${t.id}" name="${t.name}">${esc(t.body)}</template>`);
}
for (const [attr, e] of attrs) {
	const where = [...e.comps].slice(0, 6).join(', ') + (e.comps.size > 6 ? ' 외' : '');
	const desc = cut(e.desc, 110) + (e.desc ? '  ' : '') + '[' + where + ']';
	out.push(`  <template autoinsert="true" context="html_attribute" deleted="false" description="${esc(desc)}" enabled="true" id="moca.attr.${attr}" name="${attr}">${esc(attr + '="${value}"')}</template>`);
}

out.push('</templates>');
fs.writeFileSync(OUT, out.join('\n') + '\n', 'utf8');

console.log('생성 완료: ' + path.relative(process.cwd(), OUT).replace(/\\/g, '/')
	+ ' (컴포넌트 골격 ' + tags.length + ' · 속성 ' + attrs.length
	+ ', ' + fs.statSync(OUT).size.toLocaleString() + ' bytes)');
