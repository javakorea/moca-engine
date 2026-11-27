/*
 * MOCA MCP 시험대 — 실행기 (2026-09-09 지시)
 * --------------------------------------------------------------------------
 * "이 모델이 우리 표준대로 개발하는가"를 통과율로 답한다. OpenAI 호환 엔드포인트면
 * 무엇이든 붙는다 — Ollama(:11434/v1) · LM Studio(:1234/v1) · vLLM · llama.cpp server.
 *
 *   node run-eval.js --base http://localhost:11434/v1 --model qwen2.5-coder:14b
 *   node run-eval.js --base http://localhost:1234/v1  --model exaone-3.5-32b --task T2
 *
 * 옵션: --key(API 키) --task(하나만) --turns(도구 왕복 상한, 기본 8) --out(생성물 저장 폴더)
 *       --no-tools(도구 없이 — MCP 유무 비교용)
 *
 * ★ 실제 MCP 서버(moca-mcp-server.js)를 그대로 띄워 stdio 로 부른다. 도구 설명·응답 크기까지
 *   현장과 같아야 재는 의미가 있다(사본을 만들어 재면 문턱이 낮게 나온다).
 * ★ 의존성 0 — node 내장만 쓴다(엔진 도구 공통 방침).
 */
'use strict';

const fs   = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const tasks = require('./tasks');
const { score } = require('./score');

/* ── 인자 ─────────────────────────────────────────────────────────────── */
const arg = (k, d) => {
	const i = process.argv.indexOf('--' + k);
	return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : d;
};
const has = (k) => process.argv.includes('--' + k);

const BASE   = (arg('base', 'http://localhost:11434/v1')).replace(/\/$/, '');
const MODEL  = arg('model', '');
/* API 키 — 명령행에 적지 않는 길을 먼저 본다. 명령행은 셸 기록·작업표시줄·로그에 그대로 남는다.
   ① --key  ② 환경변수 LLM_API_KEY / OPENROUTER_API_KEY  ③ .claude/llm-api.key.local (첫 줄) */
function readKey() {
	const fromArg = arg('key', '');
	if (fromArg) return fromArg;
	if (process.env.LLM_API_KEY) return process.env.LLM_API_KEY;
	if (process.env.OPENROUTER_API_KEY) return process.env.OPENROUTER_API_KEY;
	const f = path.resolve(__dirname, '..', '..', '..', '..', '..', '..', '..', '..', '.claude', 'llm-api.key.local');
	try { return fs.readFileSync(f, 'utf8').trim().split(/\r?\n/)[0]; } catch (e) { return 'not-needed'; }
}
const KEY    = readKey();
const ONLY   = (arg('task', '') || '').toUpperCase();
const TURNS  = Number(arg('turns', 8));
const OUTDIR = arg('out', path.join(__dirname, 'out'));
const USE_TOOLS = !has('no-tools');

/* ── 채점기 자가검증(--selftest) ──────────────────────────────────────────
   모델 없이, **우리 손으로 쓴 정상 화면**을 같은 채점기에 넣어 본다. 여기서 감점이 나오면
   모델이 아니라 채점기가 틀린 것이다 — 실제로 첫 판에서 폼 구조 태그(td/th/tr)를 "없는 타입"으로
   잡아 정상 화면이 60점을 받았다. 엔진이 바뀔 때마다 이 검증을 먼저 돌린다.
   기준: 도구 점수(30)를 뺀 70점 만점에서 70점이어야 한다(도구는 모델이 부르는 것이라 0). */
if (has('selftest')) {
	const PAGES = path.resolve(__dirname, '..', '..', '..', '..', '..', 'system', 'demo', 'ui', 'page');
	const PAIRS = [['T1', 'TPL069'], ['T2', 'COM001'], ['T3', 'TPL014'], ['T4', 'COM002'], ['T5', 'TPL077']];
	let bad = 0;
	console.log('채점기 자가검증 — 우리 정상 화면이 만점(70/70)을 받는가');
	for (const [id, file] of PAIRS) {
		const p = path.join(PAGES, file + '.html');
		if (!fs.existsSync(p)) { console.log(`  ✗ ${id} ${file} — 화면을 찾지 못했다(경로 확인): ${p}`); bad++; continue; }
		const t = tasks.find(x => x.id === id);
		const r = score(fs.readFileSync(p, 'utf8'), t, []);
		const got = r.spec + r.task;
		if (got < 70) bad++;
		console.log(`  ${got === 70 ? '✓' : '✗'} ${id} ${file}: ${got}/70 (규격 ${r.spec}/40 · 과제 ${r.task}/30)`
			+ (r.violations.length ? ' — ' + r.violations.join(' / ') : '')
			+ (r.musts.filter(m => !m.ok).length ? ' — 못함: ' + r.musts.filter(m => !m.ok).map(m => m.desc).join(', ') : ''));
	}
	console.log(bad ? `\n⚠ ${bad}건이 만점이 아니다 — 채점 기준이나 과제 조건을 고쳐야 한다(모델 탓이 아니다).`
	                : '\n채점기 정상 — 이 기준으로 모델을 재도 된다.');
	process.exit(bad ? 1 : 0);
}

if (!MODEL) { console.error('모델을 지정하세요: --model <이름>   (채점기만 확인하려면 --selftest)'); process.exit(1); }

/* ── MCP 클라이언트 (stdio) ───────────────────────────────────────────── */
class Mcp {
	constructor() {
		this.proc = spawn(process.execPath, [path.join(__dirname, '..', 'moca-mcp-server.js')], { stdio: ['pipe', 'pipe', 'inherit'] });
		this.buf = '';
		this.waiting = new Map();
		this.seq = 0;
		this.proc.stdout.on('data', (d) => {
			this.buf += d.toString();
			let i;
			while ((i = this.buf.indexOf('\n')) >= 0) {
				const line = this.buf.slice(0, i).trim();
				this.buf = this.buf.slice(i + 1);
				if (!line) continue;
				let msg; try { msg = JSON.parse(line); } catch (e) { continue; }
				const w = this.waiting.get(msg.id);
				if (w) { this.waiting.delete(msg.id); w(msg); }
			}
		});
	}
	send(method, params) {
		const id = ++this.seq;
		return new Promise((res) => {
			this.waiting.set(id, res);
			this.proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
		});
	}
	async init() {
		await this.send('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'moca-eval', version: '1.0' } });
		const r = await this.send('tools/list', {});
		return (r.result && r.result.tools) || [];
	}
	async call(name, args) {
		const r = await this.send('tools/call', { name, arguments: args || {} });
		const c = r.result && r.result.content;
		return c ? c.map(x => x.text || '').join('') : ('오류: ' + JSON.stringify(r.error || {}));
	}
	close() { try { this.proc.kill(); } catch (e) {} }
}

/* ── 모델 호출 ────────────────────────────────────────────────────────── */
async function chat(messages, tools) {
	const body = { model: MODEL, messages, temperature: 0.2, stream: false };
	if (tools && tools.length) { body.tools = tools; body.tool_choice = 'auto'; }
	const res = await fetch(BASE + '/chat/completions', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + KEY },
		body: JSON.stringify(body),
	});
	if (!res.ok) throw new Error('HTTP ' + res.status + ' — ' + (await res.text()).slice(0, 300));
	const j = await res.json();
	return { msg: j.choices[0].message, usage: j.usage || {} };
}

const SYSTEM = [
	'너는 MOCA 프레임워크로 업무 화면을 만드는 개발자다.',
	'MOCA 규격(컴포넌트·속성·이벤트·메서드)은 반드시 제공된 도구로 조회해서 확인하고, 추측하거나 지어내지 마라.',
	'코드를 쓰기 전에 moca_rules 로 개발 규칙을 먼저 확인한다.',
	'모르는 UI 요소는 moca_find 로 이미 있는지 찾고, 쓸 컴포넌트는 moca_component 로 속성을 확인한다.',
	'최종 답변은 완성된 화면 HTML 한 벌을 ```html 코드블록 하나로만 출력한다.',
].join('\n');

const codeOf = (text) => {
	const m = String(text || '').match(/```(?:html)?\s*([\s\S]*?)```/i);
	return m ? m[1].trim() : String(text || '').trim();
};

/* ── 한 과제 ──────────────────────────────────────────────────────────── */
async function runTask(task, toolSpecs, mcp) {
	const messages = [{ role: 'system', content: SYSTEM }, { role: 'user', content: task.prompt }];
	const toolLog = [];
	let usage = { prompt_tokens: 0, completion_tokens: 0 };
	let answer = '';

	for (let turn = 0; turn < TURNS; turn++) {
		const { msg, usage: u } = await chat(messages, USE_TOOLS ? toolSpecs : null);
		usage.prompt_tokens += u.prompt_tokens || 0;
		usage.completion_tokens += u.completion_tokens || 0;
		messages.push(msg);

		const calls = msg.tool_calls || [];
		if (!calls.length) { answer = msg.content || ''; break; }

		for (const c of calls) {
			let args = {};
			try { args = JSON.parse(c.function.arguments || '{}'); } catch (e) {}
			const text = await mcp.call(c.function.name, args);
			toolLog.push({ name: c.function.name, args, bytes: text.length });
			messages.push({ role: 'tool', tool_call_id: c.id, content: text });
		}
	}

	const html = codeOf(answer);
	const r = score(html, task, toolLog);
	r.usage = usage;
	r.html = html;
	return r;
}

/* ── 실행 ─────────────────────────────────────────────────────────────── */
(async () => {
	const mcp = new Mcp();
	const mcpTools = await mcp.init();
	const toolSpecs = mcpTools.map(t => ({
		type: 'function',
		function: { name: t.name, description: t.description, parameters: t.inputSchema },
	}));

	/* --probe : 본 시험 전 30초 점검. 이 엔드포인트에서 **도구 호출이 실제로 되는가**만 본다.
	   안 되는 모델을 5과제 돌리면 도구 30점이 통째로 0으로 나와, 모델 실력이 아니라 배선 문제를
	   "표준 미준수"로 오판하게 된다. 컨텍스트 상한도 함께 확인한다(그리드 조회 하나가 1만 토큰). */
	if (has('probe')) {
		try {
			const r = await chat([
				{ role: 'system', content: 'MOCA 규격은 반드시 도구로 조회한다.' },
				{ role: 'user', content: 'MOCA 화면 개발 규칙을 확인해 줘.' },
			], toolSpecs);
			const calls = r.msg.tool_calls || [];
			console.log(calls.length
				? `✓ 도구 호출 정상 — ${calls.map(c => c.function.name).join(', ')} (본 시험 진행 가능)`
				: `✗ 도구를 부르지 않았다 — 응답: ${String(r.msg.content || '').slice(0, 120)}
  이 모델/제공사는 tool calling 이 안 되거나 무시한다. 재도 도구 점수는 0 이다.`);
		} catch (e) { console.log('✗ 호출 실패 — ' + e.message); }
		mcp.close(); return;
	}

	const list = ONLY ? tasks.filter(t => t.id === ONLY) : tasks;
	fs.mkdirSync(OUTDIR, { recursive: true });

	console.log('모델 ' + MODEL + '  ·  엔드포인트 ' + BASE + (USE_TOOLS ? '  ·  MCP 도구 ' + toolSpecs.length + '종' : '  ·  도구 없음'));
	console.log('─'.repeat(96));
	console.log('과제           총점  도구  규격  과제  호출  규칙  위반');

	const results = [];
	for (const t of list) {
		let r;
		try { r = await runTask(t, toolSpecs, mcp); }
		catch (e) { console.log(`${t.id} ${t.title.padEnd(10)} 실패 — ${e.message}`); continue; }
		results.push(r);
		fs.writeFileSync(path.join(OUTDIR, `${MODEL.replace(/[^\w.-]/g, '_')}_${t.id}.html`), r.html);
		console.log(
			`${r.id} ${t.title.padEnd(10)} ${String(r.total).padStart(4)}  ${String(r.tool).padStart(3)}  `
			+ `${String(r.spec).padStart(3)}  ${String(r.task).padStart(3)}  ${String(r.toolCalls).padStart(3)}  `
			+ `${r.calledRules ? ' O ' : ' X '}  ${r.violations.length ? r.violations[0].slice(0, 40) : '-'}`);
	}

	if (results.length) {
		const avg = Math.round(results.reduce((s, r) => s + r.total, 0) / results.length);
		const tok = results.reduce((s, r) => s + (r.usage.prompt_tokens || 0), 0);
		console.log('─'.repeat(96));
		console.log(`평균 ${avg}점 / 100  ·  규칙 조회 ${results.filter(r => r.calledRules).length}/${results.length}과제  ·  입력 토큰 합계 ${tok.toLocaleString()}`);
		console.log(avg >= 80 ? '→ 실무 투입 가능' : avg >= 60 ? '→ 사람 검수 전제로 보조 가능' : '→ 이 모델로는 표준 준수가 어렵다');
		console.log('생성물: ' + OUTDIR);
		/* 과제별 미달 항목 — 어디서 무너졌는지 한눈에 */
		for (const r of results) {
			const fail = r.musts.filter(m => !m.ok).map(m => m.desc);
			if (fail.length || r.violations.length)
				console.log(`  ${r.id}: ` + [...r.violations, ...fail.map(f => '못함 — ' + f)].join(' / '));
		}
	}
	mcp.close();
})().catch(e => { console.error(e); process.exit(1); });
