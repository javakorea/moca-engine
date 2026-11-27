/*
 * profile.js — MOCA 프로젝트 프로파일 로더 (2026-10-05 — websquare-rag/profile.js 와 같은 틀)
 *
 * MOCA 지식 키트도 두 층이다.
 *   엔진(공통)  ../../js/catalog.js · ../../docs/moca-guide.html · moca-rules.md — MOCA 자체. 프로젝트와 무관하다.
 *   프로파일    profiles/<키>/ — 그 프로젝트의 개발표준: 화면 자리 · 화면 ID 접두어 · 쿼리·DDL 자리 · DB 종류·표 접두어 ·
 *               서버 통신 주소 · 프로젝트 CSS(class 목록) · 템플릿 · 규칙 절(sections). build-profile.js 가 만든다.
 *               ★ 원본은 profiles/<키>/project-rules.json 하나다 — md 문서를 따로 두지 않는다(두 곳에 적으면 갈라진다).
 *               moca_rules 가 projectRulesText() 로 그 자리에서 글을 만들어 엔진 규칙 뒤에 붙인다.
 *
 * 고르기 — 환경변수 MOCA_PROFILE 에 키(demo · erp · aistudio …) 또는 프로파일 폴더 경로. 없으면 'demo'.
 * 서버(moca-mcp-server.js)·교정(eval/*)이 이 하나를 통해 읽는다 — 프로파일 모양이 바뀌면 여기만 고친다.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const KIT = __dirname;
const PROFILES_DIR = path.join(KIT, 'profiles');
const defaultKey = () => { try { return require('./paths').paths().defaultProfile || 'demo'; } catch (e) { return 'demo'; } };   // paths.json · MOCA_PROFILE
const exists = (p) => { try { return fs.existsSync(p); } catch (e) { return false; } };

/** 키 또는 폴더 경로 → 프로파일 폴더(절대). 없으면 null */
function resolveProfileDir(sel) {
  const s = String(sel || defaultKey()).trim();
  if (!s) return null;
  if (/[\\/]/.test(s) || exists(path.join(s, 'profile.json'))) {
    const d = path.resolve(s);
    return exists(path.join(d, 'profile.json')) || exists(path.join(d, 'project-rules.json')) ? d : null;
  }
  const d = path.join(PROFILES_DIR, s);
  return exists(d) ? d : null;
}

/** 프로파일 폴더들의 키 목록(생성물이 있는 것만) */
function listProfiles() {
  if (!exists(PROFILES_DIR)) return [];
  return fs.readdirSync(PROFILES_DIR).filter((k) => exists(path.join(PROFILES_DIR, k, 'profile.json')));
}

let _cache = { dir: null, mtime: -1, val: null };
/** 프로파일 읽기(mtime 캐시). 결과: profile.json 내용 + { dir, key } */
function loadProfile(sel) {
  const dir = resolveProfileDir(sel);
  if (!dir) throw new Error(`프로파일을 찾지 못했습니다: ${sel || defaultKey()} — profiles/ 에 ${listProfiles().join(', ') || '(없음)'} 이 있습니다. node build-profile.js <키> 로 만드세요`);
  const f = path.join(dir, 'profile.json');
  if (!exists(f)) throw new Error(`프로파일 생성물이 없습니다: ${f} — node build-profile.js ${path.basename(dir)} 를 먼저 돌리세요`);
  /* 캐시 열쇠에 paths.json·paths.local.json 의 mtime 도 넣는다 — 아래 경로 덮어쓰기가 그 파일에서 오기 때문 */
  const mt = fs.statSync(f).mtimeMs + '|' + pathsSig();
  if (_cache.dir === dir && _cache.mtime === mt) return _cache.val;
  const json = JSON.parse(fs.readFileSync(f, 'utf8'));
  const val = Object.assign({ dir, key: json.key || path.basename(dir) }, json);
  val.sections = Array.isArray(val.sections) ? val.sections : [];
  val.templates = Array.isArray(val.templates) ? val.templates : [];
  val.classes = val.classes || { known: [] };
  overlayPaths(val);
  _cache = { dir, mtime: mt, val };
  return val;
}

function pathsSig() {
  try { return require('./paths').paths().files.map((x) => fs.statSync(x).mtimeMs).join(','); } catch (e) { return ''; }
}

/**
 * profile.json 의 경로 필드를 **이 PC 의 paths.json(+local·환경변수) 기준으로 덮어쓴다**(2026-10-09, websquare-rag 와 같은 틀).
 * 생성물은 만든 PC 의 repo 가 박혀 있고 git 으로 함께 간다 — 저장소가 다른 자리에 있는 PC 에서도 규칙 글의 자리가 맞게.
 * 규칙(sections)·예제·템플릿 색인은 그대로. paths.json 에 그 프로젝트가 없으면 profile.json 값으로 간다.
 */
function overlayPaths(val) {
  let r = null;
  try { r = require('./paths').resolveProfile(val.key); } catch (e) { return; }
  if (!r || !r.repo) return;
  for (const k of ['repo', 'webRoot', 'pageDir', 'comDir', 'templatesDir', 'config', 'queryDir', 'ddlDir', 'mapper', 'dbFile', 'viewUrl']) if (r[k]) val[k] = r[k];
  if (r.css && r.css.length) val.css = r.css;
}

/** 표준 예제 전문(profile.example — 프로파일 폴더 기준). 없으면 '' */
function exampleText(profile) {
  if (!profile || !profile.example) return '';
  try { return fs.readFileSync(path.join(profile.dir, profile.example), 'utf8').replace(/\r\n/g, '\n'); } catch (e) { return ''; }
}

const code = (s) => '`' + s + '`';

/**
 * 프로젝트 개발표준 글 — profile.json 의 데이터로 그 자리에서 만든다(사본 없음). moca_rules 가 엔진 규칙 뒤에 붙이고,
 * 사람은 node build-profile.js --rules <키> 로 같은 글을 본다. 1절은 자리·ID·DB·통신(데이터), 2절부터는 sections 그대로.
 */
function projectRulesText(p) {
  if (!p) return '';
  const L = [];
  const ID = '{화면ID}';
  const web = (p.webRoot || '').replace(/\/+$/, '');
  L.push(`# 이 프로젝트의 개발표준 — ${p.name || p.key}${p.description ? ' (' + p.description + ')' : ''}`);
  L.push(`> 원본은 profiles/${p.key}/project-rules.json 하나다. 고친 뒤 node build-profile.js ${p.key} 를 돌리면 다음 호출부터 반영된다. MOCA 엔진 규칙(앞부분)이 아니라 **이 프로젝트에서만 통하는 약속**이다.`);
  L.push('', '## 1. 자리와 이름 — 화면 · 화면 ID · 쿼리 · DB · 서버 통신', '');
  if (web) {
    L.push('| 무엇 | 자리 |', '|---|---|');
    if (p.pageDir) L.push(`| 업무 화면 | ${code(web + '/' + p.pageDir + '/' + ID + '.html')} |`);
    if (p.comDir) L.push(`| 공통 화면(타이틀·메뉴·로그인·공용 팝업) | ${code(web + '/' + p.comDir + '/')} |`);
    if (p.templatesDir) L.push(`| 시작 템플릿 | ${code(web + '/' + p.templatesDir + '/')}${p.templates.length ? ' — ' + p.templates.map((t) => t.id + '(' + (t.title || '') + ')').join(' · ') : ''} |`);
    if (p.css && p.css.length) L.push(`| 프로젝트 CSS(화면 모양은 여기 class 로) | ${p.css.map(code).join(' · ')}${p.classes && p.classes.known && p.classes.known.length ? ' — class ' + p.classes.known.length + '개' : ''} |`);
    if (p.config) L.push(`| 프로젝트 설정(mconfig) | ${code(p.config)} |`);
    if (p.queryDir) L.push(`| 쿼리 조각 | ${code(p.queryDir + '/' + ID + '.xml')} — <select>·<insert>·<update>·<delete> 만. 스튜디오가 매퍼에 넣어 반영한다 |`);
    if (p.ddlDir) L.push(`| 새 표 DDL | ${code(p.ddlDir + '/<표>.sql')} — 없는 표를 새로 만들 때만 |`);
    if (p.mapper) L.push(`| 매퍼(직접 고치지 않는다) | ${code(p.mapper)} |`);
    L.push('');
  }
  const pre = p.pageIdPrefixes && Object.keys(p.pageIdPrefixes).length ? p.pageIdPrefixes : null;
  if (pre) {
    L.push(`- **화면 ID = 최상위 그룹 접두어 + 메뉴 ID** (${Object.entries(pre).map(([k, v]) => code(k) + '→' + code(v)).join(' · ')}${p.pageIdDefault ? ' · 그 밖은 ' + code(p.pageIdDefault) : ''}). 예) 「샘플」(1000) 아래 메뉴 ${code('1110')} → **${code((pre['1000'] || 'SAM') + '1110')}** → 파일 ${code((pre['1000'] || 'SAM') + '1110.html')}.`);
    L.push('- 쿼리 statement id 도 이 ID 로 짓는다 — ' + code('select' + (pre['1000'] || 'SAM') + '1110List') + ' · ' + code('select' + (pre['1000'] || 'SAM') + '1110Period') + '.');
    L.push('- 메뉴에 보이는 이름(화면명)은 사람이 읽는 말이고 **파일명이 아니다.** **화면 ID 를 지어내지 않는다** — 메뉴 ID 는 부르는 쪽(스튜디오)이 정해서 알려 준다. 못 받았으면 받아야 한다고 말한다.');
  }
  if (p.db || p.tablePrefix) {
    L.push(`- DB: **${p.db || '?'}**${p.dbFile ? '(' + code(p.dbFile) + ')' : ''}${p.tablePrefix ? ' · 표 접두어 ' + code(p.tablePrefix) : ''}${p.menuTable ? ' · 메뉴 표 ' + code(p.menuTable) : ''}${p.codeTable ? ' · 공통코드 표 ' + code(p.codeTable) : ''}`);
  }
  if (p.api && Object.keys(p.api).length) {
    L.push(`- 서버 통신: ${Object.entries(p.api).map(([k, v]) => k + ' ' + code(v)).join(' · ')} — 이 주소들은 **이 프로젝트가 정한 것**이지 MOCA 규격이 아니다(엔진이 스스로 부르는 주소는 ${code('mconfig.api')}).`);
  }
  if (p.viewUrl) L.push(`- 화면 확인 주소: ${code(String(p.viewUrl).replace('{id}', ID))}`);
  let n = 2;
  for (const s of p.sections) {
    if (!s || !s.title) continue;
    L.push('', `## ${n++}. ${s.title}`, '');
    for (const line of (s.lines || [])) L.push(line);
  }
  const ex = exampleText(p);
  if (ex) L.push('', `## ${n++}. 표준 예제${p.exampleTitle ? ' (' + p.exampleTitle + ')' : ''}`, '', '```html', ex.replace(/\n$/, ''), '```');
  return L.join('\n');
}

module.exports = { KIT, PROFILES_DIR, defaultKey, resolveProfileDir, listProfiles, loadProfile, exampleText, projectRulesText };
