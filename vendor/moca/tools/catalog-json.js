#!/usr/bin/env node
/**
 * catalog-json.js — catalog.js 를 기계가 읽는 JSON 으로 내보낸다.
 *
 * 왜 필요한가
 * -----------
 * `js/catalog.js` 는 **JavaScript 파일**이다(주석·홑따옴표·`var MOCA_CATALOG =` 선언).
 * JSON 문법이 아니라서 `JSON.parse` 로는 못 읽고, 지금 도구들은 node 내장 `vm` 으로
 * 평가해서 읽는다 — node 환경이니까 가능한 방법이다.
 *
 * 그런데 **이클립스(Java)** 처럼 node 가 없는 곳에서는 이 방법이 막힌다.
 * Java 15 부터 Nashorn(내장 JS 엔진)이 빠져서, JS 를 평가하려면 GraalJS·Rhino 같은
 * 엔진을 통째로 끼워 넣어야 한다 — 자동완성 하나 때문에 수 MB 의존성을 지는 셈이다.
 * JSON 한 벌이면 어느 언어에서든 표준 라이브러리로 읽는다.
 *
 * 원본은 계속 `catalog.js` 한 곳이다 — 이 파일은 **생성물**이지 사본이 아니다.
 * (moca-api.html 과 같은 지위. 손으로 고치지 말 것 — 다음 생성 때 날아간다)
 *
 * 실행 (보통은 /moca-apidoc 이 같이 돌린다 — 따로 기억할 필요 없음)
 *   node src/main/webapp/vendor/moca/tools/catalog-json.js
 *
 * 산출물
 *   vendor/moca/docs/moca-catalog.json
 *   배포되면 https://teammoca.co.kr/vendor/moca/docs/moca-catalog.json 로 받아 갈 수 있다.
 *
 * ★ 시각(생성 시각 등 매번 달라지는 값)은 넣지 않는다 — 내용이 안 바뀌었는데 파일만
 *   달라지면 커밋마다 잡음이 생기고, "정말 바뀐 건지" 를 diff 로 판단할 수 없게 된다.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* 컴포넌트 골격도 함께 싣는다 — 이클립스 플러그인이 `mgrid` 같은 제안을 이 JSON 만 보고 만든다.
   골격을 이클립스 Templates 로 Import 하게 두면 사람이 그 절차를 빠뜨리거나 반쯤 하다 만다
   (실제로 229개 중 6개만 들어간 채 "mgrid 가 안 나온다" 가 됐다 — 2026-08-23). */
const { buildSkeletons } = require('./skeletons.js');

const MOCA = path.resolve(__dirname, '..');            // vendor/moca
const SRC = path.join(MOCA, 'js', 'catalog.js');
const OUT = path.join(MOCA, 'docs', 'moca-catalog.json');

/* catalog.js 를 평가해 객체를 얻는다 — apidoc-gen.js 와 같은 방식(내장 vm, 의존성 0) */
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(SRC, 'utf8'), ctx);

const cat = ctx.MOCA_CATALOG;
if (!cat || !cat.components) {
	console.error('catalog.js 에서 MOCA_CATALOG 를 읽지 못했습니다: ' + SRC);
	process.exit(1);
}

const skeletons = buildSkeletons(cat);

/* _meta 는 읽는 쪽이 "이게 무엇이고 어디서 왔는지" 알 수 있게 하는 최소 정보다.
   개수를 같이 넣어 두면 받아 간 쪽에서 파일이 잘렸는지 스스로 확인할 수 있다. */
const out = {
	_meta: {
		name: 'MOCA API catalog',
		source: 'vendor/moca/js/catalog.js',
		generator: 'vendor/moca/tools/catalog-json.js',
		note: '생성물입니다. 고치려면 원본 catalog.js 를 고치고 /moca-apidoc 으로 다시 만드세요.',
		counts: {
			components: Object.keys(cat.components).length,
			globals: Object.keys(cat.globals || {}).length,
			scope: Object.keys(cat.scope || {}).length,
			patterns: Object.keys(cat.patterns || {}).length,
			snippets: skeletons.length,
		},
	},
	components: cat.components,
	globals: cat.globals || {},
	scope: cat.scope || {},
	patterns: cat.patterns || {},   // 화면 유형 색인(설계서 말 → 무엇으로 짜나)
	/* 편집기가 그대로 끼워 넣는 골격. ${…} 는 채울 자리이고 ${cursor} 는 커서가 설 곳,
	   $$ 는 리터럴 달러다(이클립스 템플릿 규칙 — 읽는 쪽이 풀어서 쓴다). */
	snippets: skeletons.map((t) => ({ name: t.name, type: t.type, desc: t.desc, body: t.body })),
};

/* 들여쓰기를 준다 — 한 줄로 뽑으면 diff 가 "전체 변경" 으로만 보여 무엇이 바뀌었는지 못 읽는다 */
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n', 'utf8');

/* ★ 이클립스 플러그인의 **오프라인 대비 사본**도 여기서 함께 갱신한다 (2026-09-08).
   플러그인은 VS Code 확장과 같은 방침으로 워크스페이스의 이 파일을 먼저 읽고(경로+수정시각 비교),
   못 찾을 때만 jar 안 사본을 쓴다. 그런데 그 사본은 손으로 복사하는 구조라 조용히 낡는다 —
   실측(2026-09-08) 150KB 대 224KB 로 뒤처져 새 속성(apiUrl·mobileHide 등)이 아예 없었다.
   에러가 안 나고 "자동완성에 안 뜬다" 로만 나타나므로 아무도 알려주지 않는다. 생성 단계에서 같이 쓴다.
   ※ jar 는 빌드 시점에 이 파일을 담는다 — 배포본까지 반영하려면 eclipse-moca 재빌드가 따로 필요하다. */
const ECL_ROOT = path.join(__dirname, "..", "..", "..", "..", "..", "..", "eclipse-moca");
for (const _rel of [["resources"], ["build", "resources"]]) {
	const _p = path.join(ECL_ROOT, ..._rel, "moca-catalog.json");
	try {
		if (!fs.existsSync(path.dirname(_p))) continue;
		fs.copyFileSync(OUT, _p);
		console.log("  \u21b3 이클립스 사본 갱신: " + path.relative(process.cwd(), _p).split(path.sep).join("/"));
	} catch (e) { console.log("  \u21b3 이클립스 사본 갱신 실패: " + e.message); }
}

const size = fs.statSync(OUT).size;
console.log('생성 완료: ' + path.relative(process.cwd(), OUT).replace(/\\/g, '/')
	+ ' (컴포넌트 ' + out._meta.counts.components
	+ ' · globals ' + out._meta.counts.globals
	+ ' · scope ' + out._meta.counts.scope
	+ ', ' + size.toLocaleString() + ' bytes)');
