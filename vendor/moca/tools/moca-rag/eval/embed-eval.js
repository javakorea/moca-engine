#!/usr/bin/env node
/*
 * 의미 검색(임베딩)이 값어치가 있는가 — 키워드만 vs 키워드+의미 를 같은 질문으로 잰다 (2026-10-02)
 * --------------------------------------------------------------------------
 * moca_find 의 의미 검색은 선택 기능이다(MOCA_EMBED_URL 이 있을 때만). 켤지 말지·유사도 문턱을 몇으로 둘지를
 * 추측이 아니라 이 표로 정한다. 질문은 **aka·patterns 사전에 없는 풀어 쓴 설계서 말**만 골랐다 —
 * 사전에 있는 말은 키워드가 이미 잡으므로 재 봐야 의미 검색의 몫이 드러나지 않는다.
 *
 *   node eval/embed-eval.js                                       # 키워드만(기준선)
 *   node eval/embed-eval.js --url http://172.30.1.82:11434        # + 의미 검색(bge-m3)
 *   node eval/embed-eval.js --url … --model bge-m3 --min 0.45     # 모델·문턱 바꿔 재기
 *
 * 채점: 정답(컴포넌트 또는 화면 유형)이 결과 몇 번째에 오는가 — 1위 / 3위 안 / 없음.
 * 실제 moca-mcp-server.js 를 띄워 묻는다(현장과 같은 순위 계산을 재야 의미가 있다).
 */
'use strict';
const { spawn } = require('child_process');
const path = require('path');

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const URL_ = arg('--url'), MODEL = arg('--model'), MIN = arg('--min');

/* [질문, 정답 — 'Grid' 같은 컴포넌트 이름이나 '화면 유형' 제목의 앞부분] */
const CASES = [
	['직원 사진을 크게 확대해서 보기', 'Imageviewer'],
	['매출 추이를 시각적으로 보여줘', 'Echart'],
	['증빙 서류를 올려 두는 칸', 'FileUpload'],
	['여러 항목 중 몇 개를 체크해서 고르기', 'Checkbox'],
	['부서 계층 구조를 펼쳐 보기', 'Treeview'],
	['휴가 일정을 월별로 한눈에', 'ScheduleCalendar'],
	['거래처 이름을 치면 후보가 아래 뜨는 칸', 'Combobox'],
	['예 아니오를 눌러서 켜고 끄기', 'Toggle'],
	['긴 설명을 적는 큰 상자', 'Textarea'],
	['금액을 고칠 수 없게 글자로만 표시', 'Output'],
	['시작 날짜부터 끝 날짜까지 고르기', 'InputCalendar'],
	['글자 크기와 굵기를 바꿔 가며 본문 작성', 'Ckeditor'],
	['사원을 찾아서 골라 오는 작은 창', '팝업'],
	['위쪽 목록에서 고른 행의 세부 내용을 아래에서 고치기', '목록 + 상세'],
	['결재가 어디까지 진행됐는지 단계로 보여주기', '진행 단계'],
	['여러 행을 한꺼번에 고치고 한 번에 저장', '그리드 일괄 편집'],
	['핸드폰에서 열면 상세가 화면을 덮게', '모바일에서'],
	['배치 작업이 돌면서 남긴 메시지를 쭉 보여주기', '기록·로그 출력'],
	['압축 파일 안에 뭐가 들었는지 풀지 않고 보기', 'Zipviewer'],
	['한글로 작성된 공문서 열람', 'Hwpviewer'],
];

const env = Object.assign({}, process.env);
delete env.MOCA_EMBED_URL;
if (URL_) env.MOCA_EMBED_URL = URL_;
if (MODEL) env.MOCA_EMBED_MODEL = MODEL;
if (MIN) env.MOCA_EMBED_MIN = MIN;

const srv = spawn(process.execPath, [path.join(__dirname, '..', 'moca-mcp-server.js')], { env, stdio: ['pipe', 'pipe', 'pipe'] });
let buf = '', errs = '';
const waiting = new Map();
srv.stdout.on('data', (c) => {
	buf += c;
	let i;
	while ((i = buf.indexOf('\n')) >= 0) {
		const line = buf.slice(0, i); buf = buf.slice(i + 1);
		const j = JSON.parse(line);
		if (waiting.has(j.id)) { waiting.get(j.id)(j); waiting.delete(j.id); }
	}
});
srv.stderr.on('data', (c) => { errs += c; });
let seq = 0;
const call = (method, params) => new Promise((ok) => { const id = ++seq; waiting.set(id, ok); srv.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });

(async () => {
	await call('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'embed-eval', version: '1' } });
	let top1 = 0, top3 = 0;
	const rows = [];
	for (const [q, want] of CASES) {
		const t0 = Date.now();
		const r = await call('tools/call', { name: 'moca_find', arguments: { keyword: q } });
		const ms = Date.now() - t0;
		const items = r.result.content[0].text.split('\n')
			.filter((l) => /^\[(컴포넌트|화면 유형|전역|화면 스코프)\]/.test(l))
			.map((l) => l.replace(/^\[[^\]]+\]\s*/, ''));
		const rank = items.findIndex((l) => l.startsWith(want)) + 1;
		if (rank === 1) top1++;
		if (rank >= 1 && rank <= 3) top3++;
		rows.push(`  ${rank === 1 ? '◎' : rank && rank <= 3 ? '○' : '✗'} ${String(rank || '-').padStart(2)}위  ${q}  → ${want}`
			+ (rank === 1 ? '' : `   (1위: ${(items[0] || '없음').slice(0, 30)})`) + `  ${ms}ms`);
	}
	srv.kill();
	console.log(`moca_find — ${URL_ ? `키워드 + 의미(${MODEL || 'bge-m3'}, 문턱 ${MIN || '0.4(기본)'})` : '키워드만'}\n`);
	console.log(rows.join('\n'));
	console.log(`\n1위 ${top1}/${CASES.length} · 3위 안 ${top3}/${CASES.length}`);
	const fail = errs.split('\n').find((l) => l.includes('실패'));
	if (fail) console.log('\n⚠ ' + fail.trim() + ' — 이 판은 키워드만으로 잰 것과 같다');
})();
