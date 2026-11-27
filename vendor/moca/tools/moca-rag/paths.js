/*
 * paths.js — moca-rag 키트의 모든 경로를 **한 곳**에서 정한다 (2026-10-05 — websquare-rag/paths.js 와 같은 틀)
 *
 * 읽는 순서(뒤가 앞을 덮는다) — 사본을 만들지 않고 그 자리에서 읽는다
 *   ① paths.json         기본값(저장소에 있다)
 *   ② paths.local.json   이 PC 의 값(git 밖 — 없으면 건너뛴다). profiles.<키> 는 필드 단위로 덮는다
 *   ③ 환경변수            MOCA_PATHS=<json>(②대신) · MOCA_REPO(repo) · MOCA_PROFILE(defaultProfile)
 *
 * 공통 키: repo(저장소 루트) · catalog · guide · rules · defaultProfile
 * 프로젝트 키(profiles.<키>): webRoot · pageDir · comDir · templatesDir · css · config · queryDir · ddlDir · mapper · dbFile · viewUrl
 * 값 안의 ${repo} ${KIT} ${ENGINE}(= vendor/moca) 와 공통 키 이름을 치환한다. `node paths.js` 가 전부를, 있는지까지 보여 준다.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const KIT = __dirname;
const ENGINE = path.resolve(KIT, '..', '..');                      // vendor/moca
const exists = (p) => { try { return fs.existsSync(p); } catch (e) { return false; } };
const slash = (p) => String(p == null ? '' : p).replace(/\\/g, '/').replace(/\/+$/, '');

function readJson(f) {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) {
    if (exists(f)) throw new Error(`경로 설정 파일이 JSON 이 아닙니다: ${f} — ${e.message}`);
    return {};
  }
}

let _cache = null, _sig = '';
function paths() {
  const localFile = process.env.MOCA_PATHS && exists(process.env.MOCA_PATHS) ? path.resolve(process.env.MOCA_PATHS) : path.join(KIT, 'paths.local.json');
  const files = [path.join(KIT, 'paths.json'), localFile];
  const sig = files.map((f) => f + ':' + (exists(f) ? fs.statSync(f).mtimeMs : 0)).join('|') + '|' + (process.env.MOCA_REPO || '') + '|' + (process.env.MOCA_PROFILE || '');
  if (_cache && _sig === sig) return _cache;
  const base = readJson(files[0]), local = readJson(files[1]);
  const raw = Object.assign({}, base, local);
  raw.profiles = {};
  for (const src of [base.profiles || {}, local.profiles || {}]) for (const [k, v] of Object.entries(src)) {
    if (k === '_comment' || !v || typeof v !== 'object') continue;
    raw.profiles[k] = Object.assign({}, raw.profiles[k] || {}, v);
  }
  delete raw._comment;
  if (process.env.MOCA_REPO) raw.repo = process.env.MOCA_REPO;
  if (process.env.MOCA_PROFILE) raw.defaultProfile = process.env.MOCA_PROFILE;
  const v = { KIT: slash(KIT), ENGINE: slash(ENGINE) };
  const sub = (s) => String(s == null ? '' : s).replace(/\$\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));
  const out = { profiles: raw.profiles };
  v.repo = out.repo = slash(path.resolve(sub(raw.repo || path.resolve(ENGINE, '..', '..', '..', '..', '..'))));
  for (const k of ['catalog', 'guide', 'rules']) out[k] = raw[k] ? slash(path.resolve(sub(raw[k]))) : '';
  out.defaultProfile = raw.defaultProfile || 'demo';
  out.files = files.filter(exists);
  _cache = out; _sig = sig;
  return out;
}

/** 치환 변수 — repo · KIT · ENGINE */
function vars() { const P = paths(); return { repo: P.repo, KIT: slash(KIT), ENGINE: slash(ENGINE) }; }

/** 그 프로젝트의 자리(치환 전 원문) */
function profilePaths(key) { return Object.assign({}, (paths().profiles || {})[key] || {}); }

/**
 * 그 프로젝트의 **경로 필드를 이 PC 기준으로 다시 푼 것**(2026-10-09, websquare-rag 와 같은 틀) — profile.json 의 절대경로를 믿지 않는 쪽이 쓴다.
 * profile.json 은 생성물이라 만든 PC 의 repo 가 박혀 있고 git 으로 함께 간다. 경로만 여기서 다시 풀고 규칙(sections)·예제는 profile.json 그대로.
 * 결과 — { key, repo(절대 '/'), webRoot, pageDir, comDir, templatesDir, css[], config, queryDir, ddlDir, mapper, dbFile, viewUrl } (repo 외는 저장소 상대, build-profile 과 같음).
 * paths.json 에 그 프로젝트가 없으면 null.
 */
function resolveProfile(key) {
  const p = profilePaths(key);
  if (!Object.keys(p).length) return null;
  const P = paths();
  const v = vars();
  const sub = (s) => String(s == null ? '' : s).replace(/\$\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));
  v.repo = slash(path.resolve(p.repo ? sub(p.repo) : P.repo));
  const rel = (s) => sub(s || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  return {
    key, repo: v.repo, webRoot: rel(p.webRoot), pageDir: rel(p.pageDir), comDir: rel(p.comDir), templatesDir: rel(p.templatesDir),
    css: (p.css || []).map((c) => sub(c)), config: sub(p.config || ''), queryDir: rel(p.queryDir), ddlDir: rel(p.ddlDir), mapper: sub(p.mapper || ''),
    dbFile: sub(p.dbFile || ''), viewUrl: sub(p.viewUrl || ''),
  };
}

/** 기계용 — `node paths.js --json [키]` 의 본문 */
function toJson(key) {
  const P = paths();
  const out = { files: P.files, repo: P.repo, defaultProfile: P.defaultProfile, profiles: {} };
  for (const k of key ? [key] : Object.keys(P.profiles || {})) { const r = resolveProfile(k); if (r) out.profiles[k] = r; }
  return out;
}

function describe() {
  const P = paths();
  const v = vars();
  const sub = (s) => String(s == null ? '' : s).replace(/\$\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));
  const abs = (s) => { const x = sub(s); return slash(path.isAbsolute(x) ? x : path.join(P.repo, x)); };
  const mark = (p) => (exists(p) ? '' : '  ✗ 없음');
  const out = ['[공통]', `  ${'설정 파일'.padEnd(14)} ${P.files.join(' + ') || '(없음 — 기본값)'}`];
  for (const k of ['repo', 'catalog', 'guide', 'rules']) out.push(`  ${k.padEnd(14)} ${P[k]}${mark(P[k])}`);
  out.push(`  ${'defaultProfile'.padEnd(14)} ${P.defaultProfile}`);
  for (const [key, p] of Object.entries(P.profiles || {})) {
    out.push('', `[프로젝트 ${key}]` + (p.viewUrl ? '  보는 주소 ' + p.viewUrl : ''));
    const web = p.webRoot ? abs(p.webRoot) : '';
    const rows = [['webRoot', web], ['pageDir', web && p.pageDir ? web + '/' + p.pageDir : ''], ['comDir', web && p.comDir ? web + '/' + p.comDir : ''],
      ['templatesDir', web && p.templatesDir ? web + '/' + p.templatesDir : '']].concat((p.css || []).map((c) => ['css', abs(c)]))
      .concat([['config', p.config ? abs(p.config) : ''], ['queryDir', p.queryDir ? abs(p.queryDir) : ''], ['ddlDir', p.ddlDir ? abs(p.ddlDir) : ''],
        ['mapper', p.mapper ? abs(p.mapper) : ''], ['dbFile', p.dbFile ? abs(p.dbFile) : '']]);
    for (const [k, x] of rows) if (x) out.push(`  ${k.padEnd(14)} ${x}${mark(x)}`);
  }
  return out.join('\n');
}

module.exports = { KIT, ENGINE, paths, vars, profilePaths, resolveProfile, toJson, describe, exists, slash };

if (require.main === module) {
  /* `node paths.js` = 사람용 요약 · `node paths.js --json [키]` = 기계용(에이전트 MocaProfiles 가 세션을 열 때 읽는다 — 2026-10-09) */
  const a = process.argv.slice(2), ji = a.indexOf('--json');
  if (ji >= 0) process.stdout.write(JSON.stringify(toJson(a[ji + 1] && !a[ji + 1].startsWith('--') ? a[ji + 1] : ''), null, 1) + '\n');
  else console.log(describe());
}
