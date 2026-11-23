#!/usr/bin/env node
/**
 * page-links.js — 화면 하나의 연결 관계(누가 이 화면을 열고, 이 화면은 무엇을 여는가)
 *
 * 왜(2026-10-23): 작품 팝업의 대본 안내 문구를 고치고 그 문구가 흘러가는 다음 단계(대본 확대 창)는
 * 열어 보지 않아 「하나를 고치면 연관 기능 점검은 못 하냐」는 지적을 받았다. 고친 화면의 앞뒤 화면을
 * 기억에 맡기지 않고 기계가 뽑아 주면, 그 목록을 하나씩 열어 보는 것이 점검이 된다(CLAUDE.md 0-0-2).
 *
 * 사용:
 *   node page-links.js <화면.html>              # 그 화면 기준 양방향 연결 + 같은 쿼리를 쓰는 화면
 *   node page-links.js <화면.html> --json       # 기계용
 *
 * 찾는 것(정적 — 파일에 적힌 글자만 본다):
 *   여는 화면   : $p.openPop / openWin / openTab / frame.load 의 url 리터럴, data-m-url, data-m-src
 *   여는 곳     : 같은 프로젝트(system/<키>/) 안에서 이 화면 경로·파일명을 적은 화면
 *   같은 쿼리   : queryId 리터럴(selectXxx·insertXxx…)을 함께 쓰는 화면 — 쿼리를 바꾸면 같이 흔들린다
 *   넘기는 값   : openPop 의 data:{…} 키 이름 — 받는 쪽 $p.getParameter() 와 짝인지 눈으로 본다
 * 못 찾는 것: 변수로 조립한 url(`'/system/' + prj + '/…'`), 메뉴 표(DB)에서 여는 화면. 그건 사람이 본다.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const target = args.find(a => !a.startsWith('--'));
if (!target) { console.error('사용: node page-links.js <화면.html> [--json]'); process.exit(2); }

const abs = path.resolve(target);
if (!fs.existsSync(abs)) { console.error('✖ 파일 없음: ' + abs); process.exit(2); }
const norm = p => p.replace(/\\/g, '/');
const absN = norm(abs);
const m = absN.match(/(.*\/system\/[^/]+)\//);
if (!m) { console.error('✖ system/<프로젝트>/ 아래 화면만 본다: ' + absN); process.exit(2); }
const projRoot = m[1];                                   // …/system/<키>
const webRoot = projRoot.replace(/\/system\/[^/]+$/, ''); // …/webapp
const relWeb = absN.slice(webRoot.length);               // /system/<키>/ui/page/X.html
const base = path.basename(absN);

function walk(dir, out) {
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) walk(p, out);
		else if (/\.(html|js)$/i.test(e.name)) out.push(norm(p));
	}
	return out;
}
const files = walk(projRoot, []);
const read = p => fs.readFileSync(p, 'utf8');
const src = read(absN);

/* ① 이 화면이 여는 것 */
const URL_RE = /(?:openPop|openWin|openTab|load)\s*\(\s*(?:\{[^}]*?url\s*:\s*)?['"]([^'"]+\.html)['"]/g;
const ATTR_RE = /data-m-(?:url|src)\s*=\s*"([^"]+\.html)"/g;
const opens = new Set();
let r;
while ((r = URL_RE.exec(src))) opens.add(r[1]);
while ((r = ATTR_RE.exec(src))) opens.add(r[1]);

/* 넘기는 값 — openPop({ url:'X', data:{ a:…, b:… } }) 의 키 */
const DATA_RE = /openPop\s*\(\s*\{[^}]*?url\s*:\s*['"]([^'"]+)['"][^}]*?data\s*:\s*\{([^}]*)\}/g;
const passes = {};
while ((r = DATA_RE.exec(src))) {
	const keys = r[2].split(',').map(s => s.trim().split(':')[0].trim()).filter(Boolean);
	passes[r[1]] = Array.from(new Set((passes[r[1]] || []).concat(keys)));
}

/* ② 이 화면을 여는 것 */
const openedBy = files.filter(f => f !== absN && (() => { const t = read(f); return t.includes(relWeb) || t.includes(base); })())
	.map(f => f.slice(webRoot.length));

/* ③ 같은 쿼리 */
const Q_RE = /\b((?:select|insert|update|delete|upsert|merge)[A-Z][A-Za-z0-9_]+)\b/g;
const myQ = new Set();
while ((r = Q_RE.exec(src))) if (!/QueryId$/.test(r[1])) myQ.add(r[1]);   // insertQueryId 같은 매개변수 이름은 쿼리가 아니다
const sharedQ = {};
if (myQ.size) {
	for (const f of files) {
		if (f === absN || !/\.html$/i.test(f)) continue;
		const t = read(f);
		const hit = [...myQ].filter(q => t.includes(q));
		if (hit.length) sharedQ[f.slice(webRoot.length)] = hit;
	}
}

/* ④ 받는 값 — 이 화면이 getParameter 로 읽는 키 */
const PRM_RE = /_prm\.([A-Za-z_$][\w$]*)|getParameter\(\)\s*(?:\|\|\s*\{\s*\})?\s*\)?\.([A-Za-z_$][\w$]*)/g;
const receives = new Set();
while ((r = PRM_RE.exec(src))) receives.add(r[1] || r[2]);

const out = { screen: relWeb, opens: [...opens], passes, openedBy, sharedQueries: sharedQ, receives: [...receives] };
if (asJson) { console.log(JSON.stringify(out, null, 2)); process.exit(0); }

console.log('화면: ' + relWeb);
console.log('\n▶ 이 화면이 여는 화면 (' + out.opens.length + ') — 고친 것이 흘러가는 곳. 하나씩 열어 본다');
for (const u of out.opens) console.log('  → ' + u + (passes[u] ? '   넘기는 값 { ' + passes[u].join(', ') + ' }' : ''));
console.log('\n▶ 이 화면을 여는 화면 (' + openedBy.length + ') — 고친 것이 들어오는 곳');
for (const u of openedBy) console.log('  ← ' + u);
if (receives.size) console.log('\n▶ 이 화면이 받는 값: { ' + [...receives].join(', ') + ' } — 여는 쪽이 넘기는 값과 짝인지 본다');
const sq = Object.keys(sharedQ);
console.log('\n▶ 같은 쿼리를 쓰는 화면 (' + sq.length + ')');
for (const f of sq) console.log('  ≡ ' + f + '   ' + sharedQ[f].join(', '));
console.log('\n(변수로 조립한 주소·메뉴 표에서 여는 화면은 못 본다 — 그건 사람이)');
