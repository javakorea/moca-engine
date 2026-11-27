#!/usr/bin/env node
/*
 * moca-rag 쪽 나누기 검사 — 「자르지 않는다」는 약속을 실제 stdio 왕복으로 확인한다.
 *
 *   node eval/paging-check.js
 *
 * 검사하는 것
 *   ① tools/list — 도구 4개 모두 page 인자를 내놓는가
 *   ② 모든 쪽을 이어 붙인 본문 길이 = 머리말의 「전체 N자」 (쪽 사이에 빠진 글자가 없다)
 *   ③ 쪽 본문이 그 도구의 쪽 크기 × 1.2(꼬리 흡수)를 넘지 않는다 — 명세·규칙 24,000 · 검색 8,000
 *   ⑧ 한 쪽에 드는 것은 쪼개지 않는다 · 검색은 관련도 순(2026-09-26)
 *   ④ 내용이 줄지 않았다
 *      - 컴포넌트·전역·스코프: 카탈로그의 모든 항목이 JSON 전문 그대로 들어 있다(설명 줄이기 없음)
 *      - 1쪽 목차에 모든 항목 이름이 있다
 *      - moca_rules: 이어 붙인 본문 = 규칙 문서(+프로젝트 표준) 원문과 글자까지 같다
 *      - moca_find / moca_docs: 머리의 건수만큼 항목이 전부 들어 있다
 */
'use strict';
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const vm = require('vm');

const SERVER = path.join(__dirname, '..', 'moca-mcp-server.js');
const CATALOG = path.join(__dirname, '..', '..', '..', 'js', 'catalog.js');
const PAGE_SIZE = 8000;          // 검색(moca_find · moca_docs)
const SPEC_PAGE_SIZE = 24000;    // 명세·규칙(moca_component · moca_rules)
const TAIL = 0.2;                // 꼬리 쪽을 삼키려 한 쪽이 늘어날 수 있는 몫
const limitOf = (name) => Math.floor((name === 'moca_component' || name === 'moca_rules' ? SPEC_PAGE_SIZE : PAGE_SIZE) * (1 + TAIL));
const HEAD = /^\[쪽 (\d+)\/(\d+) · 전체 ([\d,]+)자\]$/;

const srv = spawn(process.execPath, [SERVER], { stdio: ['pipe', 'pipe', 'inherit'] });
let buf = '';
const waiting = new Map();
srv.stdout.on('data', (d) => {
  buf += d.toString('utf8');
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    if (!line.trim()) continue;
    const msg = JSON.parse(line);
    const w = waiting.get(msg.id);
    if (w) { waiting.delete(msg.id); w(msg); }
  }
});
let seq = 0;
const rpc = (method, params) => new Promise((res) => {
  const id = ++seq;
  waiting.set(id, res);
  srv.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
});
const call = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result.content[0].text;

let fails = 0, checks = 0;
const ok = (cond, what) => { checks++; if (!cond) { fails++; console.log('  ✗ ' + what); } };

/** 모든 쪽을 받아 머리말·목차·안내를 떼고 본문만 잇는다 */
async function fetchAll(name, args) {
  const first = await call(name, args);
  const h = first.split('\n')[0].match(HEAD);
  if (!h) return { pages: 1, body: first, toc: '', total: first.length };
  const n = Number(h[2]), total = Number(h[3].replace(/,/g, ''));
  let body = '', toc = '';
  for (let p = 1; p <= n; p++) {
    const t = p === 1 ? first : await call(name, Object.assign({}, args, { page: p }));
    const hh = t.split('\n')[0].match(HEAD);
    ok(hh && Number(hh[1]) === p && Number(hh[2]) === n, `${name} ${JSON.stringify(args)} 쪽 ${p} 머리말`);
    let b = t.slice(t.indexOf('\n') + 1);
    if (p === 1 && b.startsWith('── 목차 ──\n')) {
      const e = b.indexOf('\n── 본문 ──\n');
      toc = b.slice(0, e);
      b = b.slice(e + '\n── 본문 ──\n'.length);
    }
    const last = t.split('\n').pop();
    ok(p < n ? last.startsWith('── 다음 쪽: ') : last === '── (끝)', `${name} 쪽 ${p} 꼬리말`);
    b = b.slice(0, b.lastIndexOf('\n'));
    ok(b.length <= limitOf(name), `${name} ${JSON.stringify(args)} 쪽 ${p} 본문 ${b.length}자 > ${limitOf(name)}`);
    ok(p === n || b.length >= limitOf(name) / 1.2 / 4, `${name} ${JSON.stringify(args)} 쪽 ${p} 본문 ${b.length}자 — 마지막이 아닌데 너무 짧다`);
    body += b;
  }
  ok(body.length === total, `${name} ${JSON.stringify(args)} 이어 붙인 길이 ${body.length} ≠ 전체 ${total}`);
  return { pages: n, body, toc, total };
}

/** 카탈로그 항목(잎) 경로와 값 — 서버의 entryBlocks 와 같은 규칙으로 편다 */
function leaves(obj, prefix, out) {
  const isLeaf = (v) => v && typeof v === 'object' && (v.attr || v.desc || v.sig);
  const keys = Object.keys(obj || {});
  if (prefix && !keys.length) { out.push([prefix, {}]); return out; }
  for (const k of keys) {
    const v = obj[k], p = prefix ? prefix + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && !isLeaf(v)) leaves(v, p, out);
    else out.push([p, v]);
  }
  return out;
}

(async () => {
  await rpc('initialize', { protocolVersion: '2025-06-18' });
  const tools = (await rpc('tools/list', {})).result.tools;
  console.log('① tools/list');
  for (const t of tools) ok(t.inputSchema.properties.page, `${t.name} 에 page 인자가 없다`);

  const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(CATALOG, 'utf8'), ctx);
  const CAT = ctx.MOCA_CATALOG;
  const SECTIONS = ['methods', 'attrValues', 'events', 'properties', 'hooks', 'attrs'];

  console.log('② 컴포넌트·전역·스코프 — 전 항목 전문');
  const targets = Object.keys(CAT.components).map((k) => [k, CAT.components[k]])
    .concat(Object.keys(CAT.globals).map((k) => [k, CAT.globals[k]]))
    .concat([[CAT.scope.global, CAT.scope]]);
  let paged = 0;
  for (const [name, def] of targets) {
    const r = await fetchAll('moca_component', { name });
    if (r.pages > 1) paged++;
    for (const sec of SECTIONS) {
      if (!def[sec] || typeof def[sec] !== 'object') continue;
      for (const [p, v] of leaves(def[sec], '', [])) {
        ok(r.body.includes(`${p}: ${JSON.stringify(v, null, 2)}`), `${name}.${sec} 의 ${p} 전문이 없다`);
        if (r.pages > 1) ok(r.toc.includes(p), `${name} 목차에 ${p} 가 없다`);
      }
    }
  }
  console.log(`   ${targets.length}개 중 ${paged}개가 여러 쪽`);

  console.log('③ 좁혀 묻기(grid.attrs · grid.td)');
  for (const name of ['grid.attrs', 'grid.td']) {
    const r = await fetchAll('moca_component', { name });
    ok(r.body.length > 0, `${name} 비어 있다`);
  }

  console.log('④ moca_rules — 원문과 글자까지 같은가');
  {
    const r = await fetchAll('moca_rules', {});
    const rules = fs.readFileSync(path.join(__dirname, '..', 'moca-rules.md'), 'utf8');
    ok(r.body.startsWith(rules), `moca_rules 본문이 규칙 문서 원문으로 시작하지 않는다 (${r.body.length}자 · 쪽 ${r.pages})`);
    console.log(`   ${r.total}자 · ${r.pages}쪽`);
  }

  console.log('⑤ moca_find — 건수만큼 전부');
  for (const keyword of ['select Period MAX_DT', 'grid', '체크박스', 'data']) {
    const r = await fetchAll('moca_find', { keyword });
    const m = r.body.match(/^(\d+)건 검색됨/);
    const got = (r.body.match(/^\[(컴포넌트|전역|화면 스코프|화면 유형|예제 화면)\]/gm) || []).length;   // 예제 화면(moca_example 색인, 2026-10-05)도 한 건
    ok(m && Number(m[1]) === got, `moca_find "${keyword}" 머리 ${m && m[1]}건 ≠ 본문 ${got}건`);
    console.log(`   "${keyword}" → ${got}건 · ${r.total}자 · ${r.pages}쪽`);
  }

  console.log('⑥ moca_docs — 매치된 절 전부');
  for (const keyword of ['레이아웃', 'CSRF', '그리드']) {
    const r = await fetchAll('moca_docs', { keyword });
    const m = r.body.match(/ — 가이드 (\d+)개 절/);
    if (!m) continue;
    const got = (r.body.match(/^## /gm) || []).length;
    ok(Number(m[1]) <= got, `moca_docs "${keyword}" 머리 ${m[1]}절 > 본문 ${got}절`);
    console.log(`   "${keyword}" → ${m[1]}절 · ${r.total}자 · ${r.pages}쪽`);
  }

  console.log('⑦ 없는 쪽');
  ok(/쪽 999 는 없습니다/.test(await call('moca_find', { keyword: 'data', page: 999 })), '없는 쪽 안내가 없다');

  console.log('⑧ 쪼개지 않을 것은 쪼개지 않는다 · 관련도 순');
  for (const name of ['grid', 'dataset', '$g']) {
    const t = await call('moca_component', { name });
    const head = t.split('\n')[0];
    ok(!HEAD.test(head), `${name} 명세가 한 쪽에 들어야 한다 (${head.slice(0, 40)})`);
  }
  for (const [keyword, want] of [['inputMultiCalendar getFrom', 'InputCalendar'], ['grid', 'Grid'], ['$g.date addMonth', 'moca.$g.date']]) {
    const t = await call('moca_find', { keyword });
    const at = t.indexOf('── 본문 ──\n');
    const body = at >= 0 ? t.slice(at) : t;
    const first = (body.match(/^\[(?:컴포넌트|전역|화면 스코프)\] (\S+)/m) || [])[1];
    ok(first === want, `moca_find "${keyword}" 첫 항목 ${first} ≠ ${want}`);
    console.log(`   "${keyword}" → 첫 항목 ${first}`);
  }

  console.log(`\n${fails ? '✗ 실패' : '✓ 통과'} — 검사 ${checks}건 · 실패 ${fails}건`);
  srv.kill();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); srv.kill(); process.exit(2); });
