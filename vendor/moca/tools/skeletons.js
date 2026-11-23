#!/usr/bin/env node
/**
 * skeletons.js — 컴포넌트 **골격(스니펫)** 을 만드는 한 곳.
 *
 * 왜 따로 두나
 * ------------
 * 골격은 두 곳이 함께 쓴다.
 *   · eclipse-templates-gen.js → 이클립스 Templates 로 Import 하는 XML
 *   · catalog-json.js          → moca-catalog.json 의 `snippets` (이클립스 플러그인이 읽는다)
 * 같은 골격을 두 벌 적어 두면 반드시 갈라진다 — 그래서 생성 규칙을 여기 하나로 둔다.
 *
 * 골격의 원천은 여전히 `js/catalog.js` 다. 이 파일이 더하는 것은
 * "카탈로그에는 표시할 자리가 없는 것" 두 가지뿐이다.
 *   ① 어떤 속성이 없으면 화면이 아예 안 그려지는가(SKELETON 예외)
 *   ② 그 컴포넌트가 화면에서 직접 붙여야 하는 class 는 무엇인가(cls 열 해석)
 */
'use strict';

/* ── 손으로 관리하는 유일한 부분 : 골격 예외 ────────────────────────────────────
   카탈로그에는 "이 속성이 필수" 라는 표시가 없다(항목이 갖는 키는 attr·desc 뿐).
   그래서 자동 골격(type + id + class + label)만으로는 **구조를 잡는 컴포넌트가 못 쓴다** —
   실제로 mlayout 을 불러도 `data-m-layout` 이 없어 칸이 하나도 안 생긴다(2026-08-23 지적).

   아래는 `system/demo/ui/page` 의 실제 화면에서 그대로 가져온 골격이다.
   ★ 규칙 : 여기 넣는 것은 "없으면 화면이 안 그려지는 것" 까지만. 선택 속성은 넣지 않는다
     (자동완성으로 붙이면 된다). 적을수록 카탈로그와 어긋날 여지가 줄어든다.
   ★ 이클립스 템플릿에서 리터럴 달러는 $$ 로 적는다 — `$p.` 는 `$$p.` 가 된다.
   ★ ${…} 안에는 콜론을 못 쓴다(이클립스가 변수 타입 구분자로 읽는다) —
     "vfit:auto" 같은 값은 변수로 만들지 말고 예시값을 그대로 박아 둔다. */
const SKELETON = {
	/* 화면 골격은 반드시 layout 으로 시작한다(CLAUDE.md) — 방향·비율 토큰이 없으면 의미가 없다 */
	layout: '<div data-m-type="layout" data-m-layout="vfit:auto" data-m-layout-part="root">\n'
		+ '\t<div data-m-layout-part="1">${cursor}</div>\n'
		+ '\t<div data-m-layout-part="2"></div>\n'
		+ '</div>',
	/* 그리드는 컬럼 자식이 있어야 목록이 생긴다(§70 data-m-col 단축 선언) */
	grid: '<div data-m-type="grid" id="${id}" data-m-label="${label}">\n'
		+ '\t<div data-m-col="${col}" data-m-label="${title}" data-m-width="120px"></div>\n'
		+ '\t${cursor}\n'
		+ '</div>',
	/* frame 은 불러올 화면(data-m-src)이 없으면 빈 상자다 */
	frame: '<div data-m-type="frame" id="${id}" data-m-src="${src}"></div>',
	/* 버튼은 div 가 아니라 button 태그다(2026-10-02 catalog 등재) — 역할 class 하나(일반 동작은 btn_neutral) */
	button: '<button data-m-type="button" class="${btn_neutral}" onclick="$$p.${fn}()">${label}</button>${cursor}',
	/* selectbox 는 목록(itemset 또는 코드조회)이 없으면 빈 선택칸이다 */
	selectbox: '<div data-m-type="selectbox" id="${id}" data-m-label="${label}"\n'
		+ '\t data-m-itemset=\'[{"cd":"1","nm":"하나"},{"cd":"2","nm":"둘"}]\'></div>${cursor}',
	combobox: '<div data-m-type="combobox" id="${id}"\n'
		+ '\t data-m-itemset=\'[{"cd":"1","nm":"하나"},{"cd":"2","nm":"둘"}]\'></div>${cursor}',
	/* 탭은 헤더 버튼(data-m-target·data-m-src)이 있어야 탭이 생긴다 */
	tab: '<div data-m-type="tab" id="${id}" data-m-ontabchange="$$p.${onTabChange}">\n'
		+ '\t<div class="moca_tab_header">\n'
		+ '\t\t<button class="moca_tab_btn" data-m-target="${panelId}" data-m-src="${src}">${title}</button>\n'
		+ '\t</div>\n'
		+ '\t${cursor}\n'
		+ '</div>',
	/* 검색영역 — th/td 를 tbody·tr 로 감싸는 것이 표준이다 */
	form: '<div data-m-type="form" data-m-variant="search">\n'
		+ '\t<div data-m-body="tbody">\n'
		+ '\t\t<div data-m-row="tr">\n'
		+ '\t\t\t<div data-m-cell="th" class="tar">${label}</div>\n'
		+ '\t\t\t<div data-m-cell="td">${cursor}</div>\n'
		+ '\t\t</div>\n'
		+ '\t</div>\n'
		+ '</div>',
};

const cut = (s, n) => {
	const t = String(s || '').replace(/\s+/g, ' ').trim();
	return t.length > n ? t.slice(0, n - 1) + '…' : t;
};

/* cls 열 해석 — '자동(...)' 은 컴포넌트가 스스로 붙이므로 화면이 쓸 필요가 없고,
   '—' 는 불필요, 'a / b' 는 둘 중 하나를 고르는 것이라 앞의 것을 넣어 준다. */
function screenClass(cls) {
	if (!cls) return '';
	const t = String(cls).trim();
	if (t === '—' || t.startsWith('자동')) return '';
	return t.split('/')[0].trim().split('(')[0].trim();
}

/**
 * 카탈로그의 모든 data-m-type 에 대해 골격을 만든다.
 * @returns [{ id, name, type, desc, body, multiline }] — name 순 정렬
 */
function buildSkeletons(cat) {
	const tags = [];
	for (const [name, c] of Object.entries(cat.components)) {
		const types = c.types || [];
		const cls = screenClass(c.cls);
		const hasLabel = Object.values(c.attrs || {}).some((a) => (a.attr || '') === 'data-m-label');

		for (const type of types) {
			let body = SKELETON[type];
			if (!body) {
				/* 예외가 없으면 자동 골격 — 타입 + id + 화면이 직접 줘야 하는 class + 라벨 */
				const parts = [`data-m-type="${type}"`, 'id="${id}"'];
				if (cls) parts.push(`class="${cls}"`);
				if (hasLabel) parts.push('data-m-label="${label}"');
				body = `<div ${parts.join(' ')}>\${cursor}</div>`;
			}
			const multiline = body.includes('\n');
			tags.push({
				id: 'moca.tag.' + type,
				name: 'm' + type,
				type,
				/* 여러 줄 골격은 이클립스 Templates 로 넣을 때 뒷줄 들여쓰기가 안 맞는다 —
				   고르기 직전에 보이는 이 설명에 정렬 단축키를 적어 둔다.
				   (플러그인 제안은 스스로 들여쓰기를 맞추므로 이 꼬리표가 필요 없다) */
				desc: cut(c.desc || name, 78),
				body,
				multiline,
			});
		}
	}

	/* 손으로 적어 둔 골격이 카탈로그에서 사라진 타입을 가리키고 있으면 알린다 — 조용히 낡지 않게 */
	const known = new Set(tags.map((t) => t.type));
	for (const k of Object.keys(SKELETON)) {
		if (!known.has(k)) console.warn('  ⚠ SKELETON 에 있는 "' + k + '" 이(가) 카탈로그의 data-m-type 에 없습니다 — 확인하세요.');
	}

	tags.sort((a, b) => a.name.localeCompare(b.name));
	return tags;
}

module.exports = { SKELETON, buildSkeletons, screenClass, cut };
