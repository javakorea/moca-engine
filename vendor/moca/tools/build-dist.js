#!/usr/bin/env node
/* ═══ MOCA 엔진 배포본(dist) 빌드 — minify ═══════════════════════════════════════════════
   목적: 원본(js/·plugins/)은 git 에 읽기 좋게 두고, 서버에는 이 스크립트가 만든 dist/ 산출물을
         같은 경로(/vendor/moca/js/·/plugins/)로 올려 전송량을 줄인다(MIT 공개 — 원본은 저장소에 그대로 있다).

   처리:
     · js/*.js (catalog.js 제외) → terser 로 minify.
       ★ 지역변수만 mangle 한다(toplevel:false, keep_classnames·keep_fnames). 엔진은 Grid·frame·
         Component 등 최상위 식별자를 파일 간 전역으로 참조하므로 최상위 이름을 바꾸면 깨진다.
     · plugins/*.js → terser 로 minify.
     · catalog.js → 제외(런타임 미로드 도구 파일).
   모든 산출물 최상단에 저작권 배너 주석을 실어 배포 아티팩트에 고지를 남긴다.

   실행: node src/main/webapp/vendor/moca/tools/build-dist.js  (또는 npm run dist)
   산출: src/main/webapp/vendor/moca/dist/{js,plugins}/  (gitignore, FTP 로만 업로드) */
'use strict';

const fs = require('fs');
const path = require('path');
const { minify } = require('terser');

const MOCA = path.resolve(__dirname, '..');          // .../vendor/moca
const SRC_CSS = path.join(MOCA, 'css');
const SRC_JS = path.join(MOCA, 'js');
const SRC_PLUGINS = path.join(MOCA, 'plugins');
const DIST = path.join(MOCA, 'dist');
const DIST_JS = path.join(DIST, 'js');
const DIST_PLUGINS = path.join(DIST, 'plugins');
const DIST_CSS = path.join(DIST, 'css');

const BANNER = '/*! MOCA Engine © teammoca (https://teammoca.co.kr) · MIT License */\n';
const EXCLUDE = new Set(['catalog.js']);             // 런타임 미로드 도구 파일 — dist 에서 제외

function rmrf(dir) { if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true }); }
function ensure(dir) { fs.mkdirSync(dir, { recursive: true }); }
function kb(n) { return (n / 1024).toFixed(1) + 'KB'; }

async function minifyEngine(code) {
	const r = await minify(code, {
		compress: { defaults: true, drop_console: false },
		mangle: { toplevel: false, keep_classnames: true, keep_fnames: true },
		format: { comments: false },
		keep_classnames: true,
		keep_fnames: true,
	});
	if (r.error) throw r.error;
	return r.code;
}

async function buildDir(srcDir, outDir, label) {
	if (!fs.existsSync(srcDir)) return [];
	ensure(outDir);
	const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.js') && !EXCLUDE.has(f));
	const rows = [];
	for (const f of files) {
		const src = fs.readFileSync(path.join(srcDir, f), 'utf8');
		const mode = 'minify';
		const out = BANNER + await minifyEngine(src) + '\n';
		fs.writeFileSync(path.join(outDir, f), out, 'utf8');
		rows.push({ f: label + '/' + f, mode, from: src.length, to: out.length });
	}
	return rows;
}

/* ═══ CSS 최소화 ══════════════════════════════════════════════════════════════
   엔진 CSS 는 「왜 이렇게 했는지」를 긴 주석으로 남기는 규칙이라(사고 이력 포함) 파일의 절반 이상이 주석이다.
   개발에는 그게 자산이지만 **브라우저는 한 글자도 쓰지 않는다** — 실측 gzip 110KB → 43KB(61% 감소).
   덤으로 내부 설계 메모가 공개 경로에 나가지 않는다(JS 를 minify 하는 이유와 같다).

   ★ 하는 일은 딱 둘 — **주석 제거 + 줄 앞뒤 공백/빈 줄 제거**. 그 이상(선택자 병합·값 축약·줄 합치기)은 하지 않는다.
     CSS 최소화는 조용히 깨지기 쉬운 작업이고(:has(> .x)·문자열·url·커스텀 속성), 이 엔진은
     "에러 없이 잘못 도는 것"을 가장 경계한다. 두 가지만으로 이미 61% 를 얻는다.
   ★ 전제 검사: 문자열·url() 안에 주석기호가 있으면 중단한다 — 그때는 주석 제거가 내용을 먹는다. */
const CSS_STR = /(['"])(?:\\.|(?!\1)[^\\])*\1/g;
function minifyCss(code, name) {
	const risky = (code.match(CSS_STR) || []).concat(code.match(/url\([^)]*\)/g) || [])
		.filter(v => v.includes('/*') || v.includes('*/'));
	if (risky.length) throw new Error(name + ' — 문자열/url 안에 주석기호가 있어 최소화를 중단한다: ' + risky[0]);
	return code.replace(/\/\*[\s\S]*?\*\//g, '')
	           .split('\n').map(l => l.trim()).filter(l => l).join('\n') + '\n';
}

function buildCss(srcDir, outDir) {
	ensure(outDir);
	const rows = [];
	for (const f of fs.readdirSync(srcDir).filter(f => f.endsWith('.css'))) {
		const src = fs.readFileSync(path.join(srcDir, f), 'utf8');
		const out = minifyCss(src, f);
		fs.writeFileSync(path.join(outDir, f), out, 'utf8');
		rows.push({ f: 'css/' + f, mode: 'minify(css)', from: src.length, to: out.length });
	}
	return rows;
}

(async function main() {
	console.log('MOCA dist 빌드 시작 —', DIST);
	rmrf(DIST);
	ensure(DIST);
	const rows = [
		...(await buildDir(SRC_JS, DIST_JS, 'js')),
		...(await buildDir(SRC_PLUGINS, DIST_PLUGINS, 'plugins')),
		...buildCss(SRC_CSS, DIST_CSS),
	];
	let from = 0, to = 0;
	for (const r of rows) {
		from += r.from; to += r.to;
		console.log('  ' + r.f.padEnd(26) + r.mode.padEnd(24) + kb(r.from).padStart(9) + ' → ' + kb(r.to).padStart(9));
	}
	console.log('  ' + '─'.repeat(70));
	console.log('  ' + `합계 ${rows.length}개`.padEnd(50) + kb(from).padStart(9) + ' → ' + kb(to).padStart(9)
		+ '  (' + (100 - (to / from * 100)).toFixed(0) + '% 감소)');
	console.log('완료. 배포 시 dist/js/·dist/plugins/·dist/css/ 를 서버 /vendor/moca/js/·/plugins/·/css/ 로 올린다.');
})().catch(e => { console.error('빌드 실패:', e); process.exit(1); });
