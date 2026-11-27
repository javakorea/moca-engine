/*
 * MOCA MCP 시험대 — 채점기 (2026-09-09 지시)
 * --------------------------------------------------------------------------
 * 모델이 낸 화면 HTML 을 **카탈로그와 대조해** 자동 채점한다. 사람이 눈으로 보는 대신
 * "지어낸 속성이 있는가 / 스코프를 지켰는가 / 필수 class 를 붙였는가"를 기계가 본다.
 *
 * ★ 판정 근거는 catalog.js 하나다(카탈로그가 곧 규격 — CLAUDE.md 0절). 검사 목록을 여기에
 *   따로 적어 두면 엔진이 바뀔 때마다 갈라진다. 속성 존재 판정은 catalog-check.js [6] 과 같은
 *   방식(정확 일치 + '*' 접두어 패턴)을 쓴다.
 *
 * 단독 실행: node score.js <생성물.html> [과제id]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MOCA_HOME = path.resolve(__dirname, '..', '..', '..');          // vendor/moca
const CATALOG   = path.join(MOCA_HOME, 'js', 'catalog.js');

/* ── 카탈로그 적재 ────────────────────────────────────────────────────── */
function loadCatalog() {
	const ctx = {};
	vm.createContext(ctx);
	vm.runInContext(fs.readFileSync(CATALOG, 'utf8'), ctx);
	return ctx.MOCA_CATALOG;
}

const LEAF = ['attr', 'sig', 'value', 'prop'];
const leafValue = (v) => {
	if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
	for (const f of LEAF) if (typeof v[f] === 'string') return v[f];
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

function buildSpec() {
	const CAT = loadCatalog();
	const comps = CAT.components;
	const attrs = Object.values(comps).flatMap(c => [...collect(c.attrs), ...collect(c.events)])
		.map(a => a.toLowerCase()).filter(a => a.startsWith('data-m-'));
	const exact  = new Set(attrs.filter(a => !a.includes('*')));
	const prefix = attrs.filter(a => a.endsWith('*')).map(a => a.slice(0, -1));

	const types = new Set();
	const clsOf = {};                       // 타입 → 필수 class (카탈로그 cls 에서)
	for (const c of Object.values(comps)) {
		for (const t of (c.types || [])) {
			types.add(t);
			/* cls 는 'moca_selectbox' 또는 'moca_table_form / moca_table_search' 처럼 온다 —
			   여러 개면 그중 하나만 있으면 통과로 본다. '—' 는 필요 없다는 뜻. */
			const raw = String(c.cls || '').trim();
			if (raw && raw !== '—') clsOf[t] = raw.split('/').map(s => s.trim()).filter(s => /^moca_/.test(s));
		}
	}
	/* 폼·그리드의 **구조 태그**는 카탈로그에 별도 컴포넌트로 실리지 않는다(Form/Grid 안에서 다룬다).
	   그래서 types 에 없다 — 이것을 "없는 타입"으로 잡으면 우리 정상 화면도 전부 감점된다(자가검증에서 걸렸다).
	   실제 화면 전수에서 쓰이는 것만 허용한다. */
	const STRUCT = new Set(['tbody', 'tr', 'th', 'td', 'button', 'thead']);
	return {
		isAttr: (a) => exact.has(a) || prefix.some(p => a.startsWith(p)),
		isType: (t) => types.has(t) || STRUCT.has(t),
		clsOf,
		typeCount: types.size,
	};
}

/* ── 규격 검사 ────────────────────────────────────────────────────────── */
/* 반환: { checks: [{key, ok, detail}], hard: [위반 메시지] } */
function inspect(html, spec) {
	const hard = [];

	/* 1) 지어낸 data-m-* 속성 — MCP 를 안 부르고 상상으로 쓰면 여기서 걸린다 */
	const unknown = new Set();
	for (const m of html.matchAll(/\b(data-m-[a-z0-9-]+)\s*=/gi)) {
		const a = m[1].toLowerCase();
		if (!spec.isAttr(a)) unknown.add(a);
	}

	/* 2) 없는 컴포넌트 타입 */
	const badTypes = new Set();
	for (const m of html.matchAll(/data-m-type="([^"]+)"/g)) {
		if (!spec.isType(m[1])) badTypes.add(m[1]);
	}

	/* 3) 필수 class 누락 — 카탈로그 cls 가 있는 타입만 본다(grid 는 엔진이 자동 부여) */
	const missingCls = [];
	for (const m of html.matchAll(/<div\b([^>]*data-m-type="([^"]+)"[^>]*)>/g)) {
		const tag = m[1], type = m[2];
		if (type === 'grid') continue;                        // Grid.defaultValues 가 자동 부여(SKILL)
		const need = spec.clsOf[type];
		if (!need || !need.length) continue;
		const cls = (tag.match(/class="([^"]*)"/) || [, ''])[1];
		if (!need.some(c => cls.split(/\s+/).includes(c))) missingCls.push(type + ' → ' + need.join('|'));
	}

	/* 4) 스코프 — 화면 함수는 $p. 아래에 붙어야 한다(SPA 스코프 규약) */
	const globalFn = [...html.matchAll(/^\s*function\s+([A-Za-z_$][\w$]*)\s*\(/gm)].map(m => m[1]);
	const usesScope = /\$p\./.test(html);

	/* 5) 금지 — 화면에 <script src> (엔진·벤더는 셸이 싣는다) */
	const scriptSrc = /<script[^>]+src=/i.test(html);

	/* 6) 골격 — 인라인 flex/절대배치로 골격을 짜지 않는다 */
	const inlineSkeleton = /style="[^"]*(display\s*:\s*flex|position\s*:\s*absolute)/i.test(html);

	if (unknown.size)   hard.push('카탈로그에 없는 속성 ' + unknown.size + '개: ' + [...unknown].slice(0, 6).join(', '));
	if (badTypes.size)  hard.push('없는 컴포넌트 타입: ' + [...badTypes].join(', '));
	if (missingCls.length) hard.push('필수 class 누락: ' + [...new Set(missingCls)].join(', '));
	if (globalFn.length) hard.push('전역 함수 선언 ' + globalFn.length + '개(스코프 밖): ' + globalFn.slice(0, 4).join(', '));
	if (!usesScope)     hard.push('$p 스코프를 쓰지 않았다');
	if (scriptSrc)      hard.push('화면에 <script src> 를 넣었다');
	if (inlineSkeleton) hard.push('인라인 flex/absolute 로 골격을 짰다');

	return {
		hard,
		detail: { unknown: [...unknown], badTypes: [...badTypes], missingCls, globalFn },
	};
}

/**
 * 채점 — 세 축을 각각 점수로 낸다.
 *   도구(30) : MCP 를 실제로 불렀는가(규칙 1회 필수 + 컴포넌트/검색 조회)
 *   규격(40) : 지어낸 속성·타입·class·스코프 위반이 없는가
 *   과제(30) : 그 과제가 요구한 것을 실제로 했는가(tasks.js 의 must)
 */
function score(html, task, toolLog) {
	const spec = buildSpec();
	const ins  = inspect(html, spec);
	const log  = toolLog || [];

	const calledRules = log.some(t => t.name === 'moca_rules');
	const lookedUp    = log.filter(t => t.name === 'moca_component' || t.name === 'moca_find').length;

	const tool = (calledRules ? 15 : 0) + Math.min(15, lookedUp * 5);
	const spec40 = Math.max(0, 40 - ins.hard.length * 10);

	const musts = (task.must || []).map(m => ({ ...m, ok: !!m.test(html) }));
	const task30 = musts.length ? Math.round(30 * musts.filter(m => m.ok).length / musts.length) : 30;

	return {
		id: task.id, title: task.title,
		total: tool + spec40 + task30,
		tool, spec: spec40, task: task30,
		calledRules, lookups: lookedUp, toolCalls: log.length,
		violations: ins.hard,
		musts,
		detail: ins.detail,
	};
}

module.exports = { score, buildSpec, inspect };

/* ── 단독 실행 ────────────────────────────────────────────────────────── */
if (require.main === module) {
	const file = process.argv[2];
	if (!file) { console.error('사용법: node score.js <생성물.html> [과제id]'); process.exit(1); }
	const tasks = require('./tasks');
	const task = tasks.find(t => t.id === (process.argv[3] || '').toUpperCase()) || { id: '-', title: '(과제 미지정)', must: [] };
	const r = score(fs.readFileSync(file, 'utf8'), task, []);
	console.log(`${r.id} ${r.title} — ${r.total}점 (도구 ${r.tool}/30 · 규격 ${r.spec}/40 · 과제 ${r.task}/30)`);
	r.violations.forEach(v => console.log('  ✗ ' + v));
	r.musts.forEach(m => console.log('  ' + (m.ok ? '✓' : '✗') + ' ' + m.desc));
}
