#!/usr/bin/env node
/*
 * build-profile.js — MOCA 프로젝트 프로파일 생성기 (2026-10-05 — websquare-rag/build-profile.js 와 같은 틀)
 *
 *   node build-profile.js demo            # profiles/demo/project-rules.json → profiles/demo/profile.json
 *   node build-profile.js --check [키]    # 생성물의 모양·개수만 검사(저장소 없이)
 *   node build-profile.js --rules [키]    # moca_rules 가 AI 에게 주는 「이 프로젝트의 개발표준」 글을 그대로 본다
 *
 * 원본(project-rules.json)의 경로는 ${repo} 치환 — 환경변수 MOCA_REPO, 없으면 이 키트 위치에서 올라간 저장소 루트
 * (src/main/webapp/vendor/moca/tools/moca-rag 의 일곱 단계 위). 생성물에 더하는 것:
 *   classes.known  프로젝트 CSS 의 class 이름 전부(화면이 고를 수 있는 것)
 *   templates      templatesDir 의 *.html 색인(id · 제목)
 *   screens        pageDir 의 화면 수(참고)
 * 그 밖의 필드(webRoot · pageDir · queryDir · db · api · pageIdPrefixes · sections …)는 원본을 그대로 통과한다.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { PROFILES_DIR, resolveProfileDir, loadProfile, projectRulesText } = require('./profile');
const KP = require('./paths');                              // 자리는 paths.json(+ paths.local.json) — 규칙 파일에는 규칙만(2026-10-05)

const KIT = __dirname;
const exists = (p) => { try { return fs.existsSync(p); } catch (e) { return false; } };
const read = (p) => fs.readFileSync(p, 'utf8');
const slash = (p) => String(p || '').replace(/\\/g, '/');

function repoRoot() { return KP.paths().repo; }

function subst(s, vars) { return String(s == null ? '' : s).replace(/\$\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m)); }

/** CSS 파일들에서 class 이름 모으기(.이름 — 숫자로 시작하는 것·가짜 class 는 뺀다) */
function cssClasses(files) {
  const out = new Set();
  for (const f of files) {
    if (!exists(f)) continue;
    const css = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
    const re = /\.([A-Za-z_][\w-]*)/g; let m;
    while ((m = re.exec(css)) !== null) out.add(m[1]);
  }
  return Array.from(out).sort();
}

/** 템플릿 색인 — <title> 또는 첫 주석을 제목으로 */
function templateIndex(dir, repo) {
  if (!dir || !exists(dir) || !fs.statSync(dir).isDirectory()) return [];
  return fs.readdirSync(dir).filter((f) => /\.html$/i.test(f)).sort().map((f) => {
    const html = read(path.join(dir, f));
    const t = (/<title>([^<]*)<\/title>/i.exec(html) || [])[1] || (/<!--\s*([^\n]*?)\s*(?:-->|\n)/.exec(html) || [])[1] || '';
    return { id: f.replace(/\.html$/i, ''), file: slash(path.relative(repo, path.join(dir, f))), title: t.trim() };
  });
}

/**
 * 예제 색인(2026-10-05 — websquare-rag 의 WRE 예제 색인과 같은 자리) — 그 프로젝트의 업무 화면 전부가 예제다.
 * 화면마다 제목·분류(화면 ID 접두어)·쓴 컴포넌트(data-m-type)·레이아웃·queryId·$p 함수를 뽑아 moca_example / moca_find 가 검색한다.
 * 본문은 서버가 그 파일을 그 자리에서 읽는다(사본 없음).
 */
function exampleIndex(pageDir, repo, prefixes) {
  if (!pageDir || !exists(pageDir) || !fs.statSync(pageDir).isDirectory()) return [];
  const groupOf = (id) => { const m = /^([A-Z]+)/.exec(id); const pre = m ? m[1] : ''; const top = Object.keys(prefixes || {}).find((k) => prefixes[k] === pre); return pre ? pre + (top ? '(' + top + ')' : '') : '기타'; };
  const uniq = (a) => Array.from(new Set(a));
  return fs.readdirSync(pageDir).filter((f) => /\.html$/i.test(f)).sort().map((f) => {
    const html = read(path.join(pageDir, f));
    const id = f.replace(/\.html$/i, '');
    const title = ((/<title>([^<]*)<\/title>/i.exec(html) || [])[1] || '').trim();
    const desc = ((/<!--\s*([^\n-][^\n]*?)\s*(?:-->|\n)/.exec(html) || [])[1] || '').trim().slice(0, 120);
    const all = (re) => { const out = []; let m; while ((m = re.exec(html)) !== null) out.push(m[1]); return out; };
    const components = uniq(all(/data-m-type="([^"]+)"/g));
    const layouts = uniq(all(/data-m-layout="([^"]+)"/g));
    const queries = uniq(all(/queryId\s*:\s*['"]([^'"]+)['"]/g).concat(all(/(?:insert|update|delete|select)QueryId\s*:\s*['"]([^'"]+)['"]/g)));
    const funcs = uniq(all(/\$p\.(fn_\w+)\s*=/g));
    const attrs = uniq(all(/(data-m-(?:editguard|refgrid|datatype|variant|preset|toolbar|fill|required|keymask|displayformat)[\w-]*)=/g));
    const keyword = uniq(title.split(/[\s·,()\/]+/).filter((w) => w.length >= 2).concat(components, layouts.length ? ['layout'] : [], attrs));
    return { id, title, category: groupOf(id), file: slash(path.relative(repo, path.join(pageDir, f))), desc, components, layouts, queries, funcs, attrs, keyword, size: html.length };
  });
}

function build(dir) {
  const srcFile = path.join(dir, 'project-rules.json');
  if (!exists(srcFile)) { console.error('✗ 원본이 없습니다: ' + srcFile); process.exit(2); }
  const rules = JSON.parse(read(srcFile));
  const where = KP.profilePaths(path.basename(dir));
  if (!Object.keys(where).length) console.log('  ⚠ paths.json 에 profiles.' + path.basename(dir) + ' 가 없다 — 규칙 파일의 경로 필드를 쓴다(옛 모양)');
  const spec = Object.assign({}, rules, where);
  const repo = slash(spec.repo ? subst(spec.repo, { repo: slash(repoRoot()) }) : repoRoot());
  const vars = Object.assign(KP.vars(), { repo });
  const abs = (rel) => path.join(repo, subst(rel, vars));
  const css = (spec.css || []).map((c) => subst(c, vars));
  const known = cssClasses(css.map(abs));
  const templatesDir = spec.webRoot && spec.templatesDir ? abs(spec.webRoot + '/' + spec.templatesDir) : '';
  const templates = templateIndex(templatesDir, repo);
  const pageDir = spec.webRoot && spec.pageDir ? abs(spec.webRoot + '/' + spec.pageDir) : '';
  const examples = exampleIndex(pageDir, repo, spec.pageIdPrefixes || {});
  const screens = examples.length;
  const example = spec.example && exists(path.join(dir, spec.example)) ? spec.example : '';
  if (spec.example && !example) console.log('  ⚠ 표준 예제 파일이 없다: ' + path.join(dir, spec.example));
  const missing = [spec.webRoot, spec.queryDir, spec.ddlDir, spec.mapper, spec.config].concat(css).filter(Boolean).map((r) => subst(r, vars)).filter((r) => !exists(path.join(repo, r)));

  const profile = {
    key: spec.key || path.basename(dir), name: spec.name || spec.key || path.basename(dir), description: spec.description || '', builtAt: new Date().toISOString().slice(0, 19),
    repo, webRoot: subst(spec.webRoot || '', vars), pageDir: spec.pageDir || '', comDir: spec.comDir || '', templatesDir: spec.templatesDir || '',
    css, config: subst(spec.config || '', vars),
    queryDir: subst(spec.queryDir || '', vars), ddlDir: subst(spec.ddlDir || '', vars), mapper: subst(spec.mapper || '', vars),
    db: spec.db || '', dbFile: spec.dbFile || '', tablePrefix: spec.tablePrefix || '', menuTable: spec.menuTable || '', codeTable: spec.codeTable || '',
    api: spec.api || {}, pageIdPrefixes: spec.pageIdPrefixes || {}, pageIdDefault: spec.pageIdDefault || '', viewUrl: subst(spec.viewUrl || '', vars),
    sections: Array.isArray(spec.sections) ? spec.sections : [], example, exampleTitle: spec.exampleTitle || '',
    classes: { known }, templates, screens, examples,
  };
  fs.writeFileSync(path.join(dir, 'profile.json'), JSON.stringify(profile, null, 1));
  console.log(`✓ ${path.join(dir, 'profile.json')} — ${profile.name}`);
  console.log(`  class ${known.length}개 · 템플릿 ${templates.length} · 화면 ${screens} · 규칙 절 ${profile.sections.length}` + (missing.length ? ` · ⚠ 저장소에 없는 경로: ${missing.join(', ')}` : ''));
}

function check(dir) {
  const problems = [];
  const f = path.join(dir, 'profile.json');
  if (!exists(f)) return ['profile.json 없음 — node build-profile.js ' + path.basename(dir)];
  let p; try { p = JSON.parse(read(f)); } catch (e) { return ['profile.json 이 JSON 이 아니다: ' + e.message]; }
  for (const k of ['key', 'name', 'webRoot']) if (!p[k]) problems.push(k + ' 가 비었다');
  if (!Array.isArray(p.sections)) problems.push('sections 가 배열이 아니다');
  (p.sections || []).forEach((s, i) => { if (!s || !s.title || !Array.isArray(s.lines)) problems.push(`sections[${i}] 는 {title, lines[]} 여야 한다`); });
  if (!p.classes || !Array.isArray(p.classes.known)) problems.push('classes.known 이 없다');
  if (p.example && !exists(path.join(dir, p.example))) problems.push('example 파일이 없다: ' + p.example);
  return problems;
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--rules')) {
    process.stdout.write(projectRulesText(loadProfile(args.filter((a) => a !== '--rules')[0] || undefined)) + '\n');
    return;
  }
  if (args.includes('--check')) {
    const sel = args.filter((a) => a !== '--check')[0];
    const dirs = sel ? [resolveProfileDir(sel)] : fs.readdirSync(PROFILES_DIR).map((k) => path.join(PROFILES_DIR, k));
    let bad = 0;
    for (const d of dirs) { if (!d) { bad++; console.log('✗ 프로파일 없음: ' + sel); continue; } const p = check(d); console.log((p.length ? '✗ ' : '✓ ') + path.basename(d) + (p.length ? '\n  ' + p.join('\n  ') : '')); if (p.length) bad++; }
    process.exit(bad ? 1 : 0);
  }
  const sel = args[0] || 'demo';
  const dir = resolveProfileDir(sel) || (exists(path.join(PROFILES_DIR, sel)) ? path.join(PROFILES_DIR, sel) : null);
  if (!dir) { console.error(`✗ 프로파일 폴더가 없습니다: ${sel} (profiles/<키>/project-rules.json)`); process.exit(2); }
  build(dir);
}

if (require.main === module) main();
module.exports = { build, check, cssClasses, templateIndex };
