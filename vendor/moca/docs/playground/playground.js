/* MOCA 디자인뷰 체험 — 앱 + 자동 시연 (실제 VS Code 화면과 같은 구도)
 * ==========================================================================
 * moca-playground.js(생성물)가 만든 전역을 쓴다: MocaPlayground(순수 API·CSS) · MocaMock(목업) · MocaCanvas(칸 캔버스).
 * 확장의 디자인 모드와 같은 규칙으로 동작한다 — Outline 트리, 클릭 선택, 속성 표, 더블클릭 텍스트 수정, 팔레트 드롭,
 * 비율 드래그, Del·Ctrl+X/C/V·Ctrl+Z/Y, 출력 로그. 서버·엔진 없음. 자동 시연은 같은 함수를 가짜 커서로 순서대로
 * 부르고, 사용자가 손대면 멈춘다.
 */
(function () {
	'use strict';
	const P = window.MocaPlayground, M = window.MocaMock, C = window.MocaCanvas;
	if (!P || !M || !C) { document.body.textContent = 'moca-playground.js 를 읽지 못했습니다.'; return; }
	const style = document.createElement('style');
	style.textContent = P.CSS;
	document.head.appendChild(style);

	const INITIAL = [
		'<div data-m-type="layout" data-m-layout="vfit:5:5" data-m-layout-part="root">',
		'\t<div data-m-layout-part="1">',
		'\t\t<div data-m-type="frame" id="frm_comTitle" data-m-src="/system/demo/ui/presets/COM_TITLE.html" data-m-label="회원관리"></div>',
		'\t\t<div class="moca_table_search">',
		'\t\t\t<div data-m-body="tbody">',
		'\t\t\t\t<div data-m-row="tr">',
		'\t\t\t\t\t<div data-m-cell="th" class="tar">회원ID</div>',
		'\t\t\t\t\t<div data-m-cell="td"><div data-m-type="input" id="ipt_schId" class="moca_input" data-m-placeholder="아이디"></div></div>',
		'\t\t\t\t\t<div data-m-cell="th" class="tar">상태</div>',
		'\t\t\t\t\t<div data-m-cell="td"><div data-m-type="selectbox" id="cmb_schUseYn" class="moca_selectbox" data-m-itemset=\'[{"cd":"","nm":"전체"},{"cd":"Y","nm":"사용"},{"cd":"N","nm":"미사용"}]\'></div></div>',
		'\t\t\t\t\t<div data-m-cell="td"><button data-m-type="button" class="btn_search" onclick="$p.fn_search()">조회</button></div>',
		'\t\t\t\t</div>',
		'\t\t\t</div>',
		'\t\t</div>',
		'\t</div>',
		'\t<div data-m-layout-part="2"></div>',
		'\t<div data-m-layout-part="3" data-m-type="form" id="fom_detail" class="moca_table_form" data-m-label="회원 상세">',
		'\t\t<div data-m-body="tbody">',
		'\t\t\t<div data-m-row="tr">',
		'\t\t\t\t<div data-m-cell="th" class="tar">회원명</div>',
		'\t\t\t\t<div data-m-cell="td"><div data-m-type="input" id="ipt_name" class="moca_input" data-m-ref="USER_NM"></div></div>',
		'\t\t\t\t<div data-m-cell="th" class="tar">가입일</div>',
		'\t\t\t\t<div data-m-cell="td"><div data-m-type="calendar" id="cal_join" data-m-ref="JOIN_DT"></div></div>',
		'\t\t\t</div>',
		'\t\t</div>',
		'\t</div>',
		'</div>'
	].join('\n');

	/* 팔레트 항목 — 실제 확장은 카탈로그에서 읽는다. 체험판은 대표 항목만 */
	const PALETTE = [
		{ type: 'grid', name: 'Grid', glyph: '▤', desc: '그리드(목록/편집/엑셀/정렬/필터)' },
		{ type: 'form', name: 'Form', glyph: '▥', desc: '폼/검색 테이블 래퍼 — form-table-tbody-tr-th-td' },
		{ type: 'input', name: 'Input', glyph: '▭', desc: '입력(텍스트·숫자·비밀번호·키마스크)' },
		{ type: 'selectbox', name: 'Selectbox', glyph: '▾', desc: '선택 콤보(코드/itemset)' },
		{ type: 'combobox', name: 'Combobox', glyph: '⌕', desc: '검색 콤보 — 타이핑으로 항목 찾기' },
		{ type: 'calendar', name: 'Calendar', glyph: '▦', desc: '붙박이 날짜 선택 달력 — 고른 날짜를 달력 위에서 보여준다' },
		{ type: 'button', name: 'Button', glyph: '▬', desc: '버튼(조회·저장·닫기 등 표준 클래스)' },
		{ type: 'buttonGroup', name: 'ButtonGroup', glyph: '⋯', desc: '화면 표준 버튼영역 — 신규/저장/삭제 상태를 엔진이 관리' },
		{ type: 'checkboxGroup', name: 'Checkbox', glyph: '☑', desc: '체크박스(다중선택 그룹 / 단일) — 값은 배열' },
		{ type: 'radioGroup', name: 'RadioGroup', glyph: '◉', desc: '라디오 그룹(단일 선택)' },
		{ type: 'textarea', name: 'Textarea', glyph: '≡', desc: '여러 줄 입력' },
		{ type: 'frame', name: 'Frame', glyph: '▭', desc: '자식 화면(HTML) 로드 컨테이너 — data-m-src 화면을 frame.load 가 연다' },
		{ type: 'tab', name: 'Tab', glyph: '⊟', desc: '탭 — 자식 div 의 data-m-label 이 탭 제목' },
		{ type: 'widget', name: 'Widget', glyph: '▧', desc: '대시보드 카드(제목·본문)' }
	];

	const $ = (id) => document.getElementById(id);
	const pg = $('pg'), stage = $('stage'), srcEl = $('src');
	let src = INITIAL;
	let mode = 'design';
	let selOff = null;
	let roots = [];
	const undoStack = [], redoStack = [];
	let clip = '';

	function log(msg) {
		const el = $('log');
		const t = new Date().toTimeString().slice(0, 8);
		el.textContent += (el.textContent ? '\n' : '') + t + ' ' + msg;
		el.scrollTop = el.scrollHeight;
		$('statusMsg').textContent = msg;
	}

	/* ── 소스 갱신(되돌리기 스택) ── */
	function commit(next) {
		if (next === src) return;
		undoStack.push(src);
		if (undoStack.length > 100) undoStack.shift();
		redoStack.length = 0;
		src = next;
		srcEl.value = src;
		render();
	}
	function doUndo() { if (!undoStack.length) return; redoStack.push(src); src = undoStack.pop(); srcEl.value = src; selOff = null; render(); log('undo'); }
	function doRedo() { if (!redoStack.length) return; undoStack.push(src); src = redoStack.pop(); srcEl.value = src; selOff = null; render(); log('redo'); }

	/* ── 렌더 ── */
	function render() {
		roots = P.buildDesignView(src);
		stage.innerHTML = '';
		const shown = mode === 'design' ? roots : roots.filter((r) => !r.pseudo);
		shown.forEach((r) => {
			const wrap = document.createElement('div');
			wrap.className = 'rootbox';
			wrap.appendChild(box(r, [roots.indexOf(r)]));
			stage.appendChild(wrap);
		});
		if (!shown.length) stage.innerHTML = '<div class="vs-dim" style="padding:20px">data-m-layout 레이아웃이 없는 화면입니다.</div>';
		renderGutter();
		renderOutline();
		markSel();
		refreshProps();
		renderHl();
	}
	function renderGutter() {
		const n = src.split('\n').length;
		let s = '';
		for (let i = 1; i <= n; i++) s += i + '\n';
		$('gutter').textContent = s;
		$('gutter').scrollTop = srcEl.scrollTop;
	}
	srcEl.addEventListener('scroll', () => { $('gutter').scrollTop = srcEl.scrollTop; $('hl').scrollTop = srcEl.scrollTop; $('hl').scrollLeft = srcEl.scrollLeft; });
	/* 소스 강조 — 선택 요소의 여는 태그 구간을 배경층에 색칠한다(실제 확장의 편집기 선택과 같은 자리) */
	const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	function renderHl() {
		const hl = $('hl');
		if (selOff == null || src[selOff] !== '<') { hl.innerHTML = escHtml(src) + '\n'; return; }
		const e = P.openTagEnd(src, selOff);
		hl.innerHTML = escHtml(src.slice(0, selOff)) + '<span class="hl-sel">' + escHtml(src.slice(selOff, e)) + '</span>' + escHtml(src.slice(e)) + '\n';
		hl.scrollTop = srcEl.scrollTop; hl.scrollLeft = srcEl.scrollLeft;
	}
	/* 선택 요소의 줄이 보이게 소스칸 스크롤(가운데쯤) */
	function revealSrc(off) {
		const line = src.slice(0, off).split('\n').length - 1;
		const lh = parseFloat(getComputedStyle(srcEl).lineHeight) || 19;
		const top = line * lh + 8, bottom = top + lh;
		if (top < srcEl.scrollTop || bottom > srcEl.scrollTop + srcEl.clientHeight) srcEl.scrollTop = Math.max(0, top - srcEl.clientHeight / 2);
	}
	/* 소스 커서 → 그 자리의 컴포넌트를 디자인뷰·Outline·속성에서 선택(역방향 동기화) */
	function syncFromSource() {
		if (document.activeElement !== srcEl) return;
		const n = P.nodeAt(src, srcEl.selectionStart);
		const off = n ? n.openStart : null;
		if (off === selOff) return;
		select(off, { fromSource: true });
	}
	srcEl.addEventListener('click', syncFromSource);
	srcEl.addEventListener('keyup', (e) => { if (/^Arrow|^(Home|End|PageUp|PageDown)$/.test(e.key)) syncFromSource(); });
	function box(node, p) {
		const el = document.createElement('div');
		el.style.flex = '1 1 0';
		el.dataset.key = p.join('.');
		if (node.kind === 'split') {
			el.className = 'cell';
			el.style.flexDirection = node.dir === 'h' ? 'row' : 'column';
			el.title = node.label || '';
			node.children.forEach((c, i) => {
				if (i) el.appendChild(C.gutter(node.dir === 'h', i - 1,
					() => node.children.map((_, k) => node.tokens[k] || '1'),
					(toks) => { node.tokens = toks; },
					(toks) => applyRatio(node, toks)));
				const child = box(c, p.concat(i));
				C.applyFlex(child, node.tokens[i] || '1');
				el.appendChild(child);
			});
		} else if (mode === 'design') {
			el.className = 'cell leaf design t-' + node.type;
			el.appendChild(M.render(node.html || ''));
		} else {
			el.className = 'cell leaf t-' + node.type;
			el.textContent = node.label;
			const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = node.type === 'part' ? '' : node.type; el.appendChild(tag);
			el.dataset.off = String(node.range.start);
			el.dataset.container = node.type === 'part' || node.type === 'form' || node.type === 'widget' || node.type === 'tab' ? '1' : '0';
			if (selOff === node.range.start) el.classList.add('sel');
		}
		el.onclick = (e) => {
			e.stopPropagation();
			if (mode === 'design') {
				const m = e.target.closest ? e.target.closest('[data-off]') : null;
				if (m && el.contains(m)) { select(parseInt(m.dataset.off, 10)); return; }
			}
			if (node.kind === 'leaf') select(node.range.start);
		};
		return el;
	}
	function applyRatio(node, toks) {
		if (node.specStart == null) return;
		const spec = node.dir + toks.join(':');
		commit(src.slice(0, node.specStart) + spec + src.slice(node.specEnd));
		log('비율 ' + spec);
	}
	function select(off, opts) {
		selOff = off;
		markSel();
		refreshProps();
		renderHl();
		if (off != null && !(opts && opts.fromSource)) revealSrc(off);   // 디자인뷰·Outline 에서 골랐으면 소스도 그 줄로
	}
	function markSel() {
		stage.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel'));
		$('outline').querySelectorAll('li.sel').forEach((x) => x.classList.remove('sel'));
		if (selOff == null) return;
		const t = mode === 'design' ? stage.querySelector('.mk-root [data-off="' + selOff + '"]') : stage.querySelector('.cell.leaf[data-off="' + selOff + '"]');
		if (t) t.classList.add('sel');
		/* Outline 은 구조 노드만 있으니 selOff 를 감싸는 가장 안쪽 노드를 켠다 */
		const n = P.nodeAt(src, selOff);
		if (n) { const li = $('outline').querySelector('li[data-off="' + n.openStart + '"]'); if (li) li.classList.add('sel'); }
	}

	/* ── Outline 트리 ── */
	const ICON = { layout: '{ }', frame: '▭', grid: '[ ]', form: '▥', widget: '▧', tab: '⊟', selectbox: '▾', input: '▭', button: '▬', calendar: '▦', checkboxgroup: '☑', radiogroup: '◉', part: 'abc' };
	function renderOutline() {
		const ul = $('outline');
		ul.innerHTML = '';
		const st = P.parseStructure(src);
		const walk = (n, depth) => {
			const li = document.createElement('li');
			li.style.paddingLeft = (8 + depth * 14) + 'px';
			li.dataset.off = String(n.openStart);
			const ic = document.createElement('span'); ic.className = 'ic';
			ic.textContent = n.kind === 'part' ? 'abc' : (ICON[String(n.type).toLowerCase()] || '◇');
			const lbl = document.createElement('span'); lbl.className = 'lbl';
			if (n.kind === 'part') lbl.textContent = '칸 ' + (n.part || '');
			else {
				lbl.textContent = n.type + (n.id ? '#' + n.id : '');
				if (n.label || n.detail) { const d = document.createElement('span'); d.className = 'd'; d.textContent = n.label || n.detail; lbl.appendChild(d); }
			}
			li.appendChild(ic); li.appendChild(lbl);
			li.onclick = () => select(n.openStart);
			ul.appendChild(li);
			(n.children || []).forEach((c) => walk(c, depth + 1));
		};
		(st.roots || []).forEach((r) => walk(r, 0));
	}

	/* ── 속성 표(선택 요소) — 기본 / 타입별 속성 ── */
	const PROP_EXTRA = {
		grid: ['data-m-rownum', 'data-m-total', 'data-m-onrowselected'], input: ['data-m-placeholder', 'data-m-width', 'data-m-maxlength', 'data-m-ref'],
		selectbox: ['data-m-width', 'data-m-ref', 'data-m-itemset'], calendar: ['data-m-width', 'data-m-ref', 'data-m-datetype'], button: ['onclick'],
		form: ['data-m-readonly', 'data-m-refgrid'], frame: ['data-m-src'], buttongroup: ['data-m-buttons'], textarea: ['data-m-maxlength', 'data-m-ref']
	};
	function refreshProps() {
		const rows = $('propsRows'), empty = $('propsEmpty');
		rows.innerHTML = '';
		if (selOff == null || src[selOff] !== '<') { empty.hidden = false; return; }
		empty.hidden = true;
		const tag = P.parseOpenTag(src, selOff, P.openTagEnd(src, selOff));
		const by = Object.fromEntries(tag.attrs.map((a) => [a.name.toLowerCase(), a]));
		const type = (by['data-m-type'] && by['data-m-type'].value) || (by['data-m-layout-part'] ? '칸' : tag.tagName);
		const basic = ['data-m-type', 'id', 'class'];
		if (by['data-m-layout-part']) basic.push('data-m-layout-part');
		if (by['data-m-layout']) basic.push('data-m-layout');
		const extra = ['data-m-label'].concat(PROP_EXTRA[String(type).toLowerCase()] || []);
		const group = (title, names) => {
			const h = document.createElement('div'); h.className = 'grp-h'; h.textContent = title; rows.appendChild(h);
			names.forEach((name) => {
				const a = by[name];
				const row = document.createElement('div'); row.className = 'vs-prow' + (a ? ' present' : '');
				const k = document.createElement('span'); k.className = 'k';
				const m = /^(data-m-)(.*)$/.exec(name);
				if (m) { const pre = document.createElement('span'); pre.className = 'pre'; pre.textContent = m[1]; k.appendChild(pre); k.appendChild(document.createTextNode(m[2])); } else k.textContent = name;
				k.title = name;
				const inp = document.createElement('input');
				inp.type = 'text';
				inp.value = a ? P.unescapeAttr(a.value == null ? '' : a.value) : '';
				inp.placeholder = a ? '' : (name === 'data-m-width' ? '예: 120px' : name.indexOf('data-m-on') === 0 || name === 'onclick' ? '예: $p.fn_' + name.replace(/^(data-m-)?on/, '') : name === 'data-m-label' ? '예: 제목' : name === 'data-m-ref' ? '예: USER_ID' : name === 'data-m-rownum' ? '예: true' : '');
				inp.dataset.name = name;
				if (name === 'data-m-type') inp.readOnly = true;
				inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } else if (e.key === 'Escape') { inp.value = a ? a.value : ''; inp.blur(); } };
				inp.onchange = () => setAttr(name, inp.value);
				row.appendChild(k); row.appendChild(inp);
				rows.appendChild(row);
			});
		};
		group('기본', basic);
		group((by['data-m-type'] ? String(type).toUpperCase() : '칸') + ' 속성', extra);
	}
	function setAttr(name, value) {
		if (selOff == null) return;
		const e = P.setAttrEdit(src, selOff, P.openTagEnd(src, selOff), name, value === '' ? null : value);
		if (!e) return;
		commit(src.slice(0, e.start) + e.text + src.slice(e.end));
		log((value === '' ? '삭제 ' : '설정 ') + name + (value === '' ? '' : '="' + value + '"') + ' @' + selOff);
	}

	/* ── 텍스트 수정 모달 ── */
	let editCtx = null;
	function ownText(x) { let s = ''; Array.from(x.childNodes).forEach((c) => { if (c.nodeType === 3) s += c.nodeValue; }); return s.trim().replace(/\s+/g, ' '); }
	function openEdit(off, text, where) {
		editCtx = { off, text };
		$('editWhere').textContent = where || '';
		$('editOld').textContent = text;
		$('editInput').value = text;
		$('editDlg').hidden = false;
		setTimeout(() => { $('editInput').focus(); $('editInput').select(); }, 0);
	}
	function closeEdit(ok) {
		if ($('editDlg').hidden || !editCtx) return;
		const v = $('editInput').value.trim().replace(/\s+/g, ' ');
		$('editDlg').hidden = true;
		const ctx = editCtx; editCtx = null;
		if (!ok || !v || v === ctx.text) return;
		const t = P.locateTextAt(src, ctx.off, ctx.text);
		if (!t) { toast('소스에서 "' + ctx.text + '" 를 찾지 못했습니다'); return; }
		const esc = v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, t.kind === 'attr' ? '&quot;' : '"');
		commit(src.slice(0, t.start) + esc + src.slice(t.end));
		log('edit "' + ctx.text + '" → "' + v + '"');
	}
	$('editOk').onclick = () => closeEdit(true);
	$('editCancel').onclick = () => closeEdit(false);
	$('editDlg').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); closeEdit(true); } else if (e.key === 'Escape') { e.preventDefault(); closeEdit(false); } });
	stage.addEventListener('dblclick', (e) => {
		if (mode !== 'design') return;
		let tEl = e.target.nodeType === 1 ? e.target : e.target.parentElement;
		while (tEl && tEl !== stage && !ownText(tEl)) tEl = tEl.parentElement;
		if (!tEl || tEl === stage || tEl.classList.contains('mk-badge') || tEl.classList.contains('mk-rn')) return;
		const host = tEl.closest('[data-off]');
		if (!host) return;
		e.preventDefault();
		openEdit(parseInt(host.dataset.off, 10), ownText(tEl), host.title || '');
	});

	/* ── hover 윤곽 ── */
	let hoverEl = null;
	stage.addEventListener('mouseover', (e) => {
		if (mode !== 'design') return;
		const m = e.target.closest ? e.target.closest('[data-off]') : null;
		if (hoverEl === m) return;
		if (hoverEl) hoverEl.classList.remove('mk-hover');
		hoverEl = m; if (m) m.classList.add('mk-hover');
	});
	stage.addEventListener('mouseleave', () => { if (hoverEl) { hoverEl.classList.remove('mk-hover'); hoverEl = null; } });

	/* ── 팔레트 ── */
	function renderPalette() {
		const list = $('palette');
		const f = ($('pfilter').value || '').trim().toLowerCase();
		list.innerHTML = '';
		PALETTE.filter((i) => !f || i.type.toLowerCase().includes(f) || i.name.toLowerCase().includes(f) || i.desc.toLowerCase().includes(f)).forEach((i) => {
			const row = document.createElement('div');
			row.className = 'pitem'; row.draggable = true; row.dataset.type = i.type;
			row.title = i.name + ' (data-m-type="' + i.type + '")\n' + i.desc;
			const g = document.createElement('div'); g.className = 'g'; g.textContent = i.glyph;
			const n = document.createElement('div'); n.className = 'n'; n.textContent = i.name;
			const t = document.createElement('span'); t.className = 't'; t.textContent = i.type.toLowerCase(); n.appendChild(t);
			const d = document.createElement('div'); d.className = 'd'; d.textContent = i.desc;
			row.appendChild(g); row.appendChild(n); row.appendChild(d);
			row.addEventListener('dragstart', (e) => { e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', 'moca:' + i.type); row.classList.add('dragging'); });
			row.addEventListener('dragend', () => row.classList.remove('dragging'));
			row.addEventListener('dblclick', () => {
				if (selOff == null) { toast('디자인뷰에서 넣을 자리를 먼저 클릭해 선택하세요'); return; }
				insertType(i.type, selOff, selWhere());
			});
			list.appendChild(row);
		});
	}
	$('pfilter').oninput = renderPalette;
	let dropMark = null;
	function clearDrop() { if (dropMark) { dropMark.classList.remove('drop-before', 'drop-after', 'drop-inside'); dropMark = null; } }
	function dropTarget(x, y, target) {
		if (mode === 'design') {
			let host = target.closest ? target.closest('[data-off]') : null;
			while (host && !host.dataset.kind) host = host.parentElement ? host.parentElement.closest('[data-off]') : null;
			if (!host) {
				const cell = target.closest ? target.closest('.cell.leaf') : null;
				const first = cell ? cell.querySelector('.mk-root > [data-off]') : null;
				return first ? { off: parseInt(first.dataset.off, 10), where: 'inside', el: first } : null;
			}
			if (host.dataset.kind === 'cell') return { off: parseInt(host.dataset.off, 10), where: 'inside', el: host };
			const r = host.getBoundingClientRect();
			return { off: parseInt(host.dataset.off, 10), where: (y - r.top) < r.height / 2 ? 'before' : 'after', el: host };
		}
		const cell = target.closest ? target.closest('.cell.leaf') : null;
		if (!cell || !cell.dataset.off) return null;
		return { off: parseInt(cell.dataset.off, 10), where: cell.dataset.container === '1' ? 'inside' : 'after', el: cell };
	}
	function insertType(type, off, where) {
		const lines = P.snippetFor(type, null, src);
		const ins = P.buildInsert(src, off, where, lines);
		const lead = ins.text.length - ins.text.replace(/^\s+/, '').length;
		commit(src.slice(0, ins.pos) + ins.text + src.slice(ins.pos));
		select(ins.pos + lead);
		log('팔레트 드롭: ' + type + ' ' + where + ' @' + off + ' → 삽입');
	}
	stage.addEventListener('dragover', (e) => {
		const t = dropTarget(e.clientX, e.clientY, e.target);
		clearDrop();
		if (!t) return;
		e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
		t.el.classList.add('drop-' + t.where); dropMark = t.el;
	});
	stage.addEventListener('dragleave', (e) => { if (!e.relatedTarget || !stage.contains(e.relatedTarget)) clearDrop(); });
	stage.addEventListener('drop', (e) => {
		const t = dropTarget(e.clientX, e.clientY, e.target);
		clearDrop();
		if (!t) return;
		const p = e.dataTransfer.getData('text/plain') || '';
		if (p.indexOf('moca:') !== 0) return;
		e.preventDefault();
		insertType(p.slice(5), t.off, t.where);
	});
	/* Outline 노드에 드롭 — 컨테이너면 안, 아니면 뒤 (실제 확장과 같은 규칙) */
	$('outline').addEventListener('dragover', (e) => { const li = e.target.closest ? e.target.closest('li') : null; if (!li) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; $('outline').querySelectorAll('li.drop-inside,li.drop-after').forEach((x) => x.classList.remove('drop-inside', 'drop-after')); li.classList.add('drop-inside'); });
	$('outline').addEventListener('dragleave', () => { $('outline').querySelectorAll('li.drop-inside').forEach((x) => x.classList.remove('drop-inside')); });
	$('outline').addEventListener('drop', (e) => {
		$('outline').querySelectorAll('li.drop-inside').forEach((x) => x.classList.remove('drop-inside'));
		const li = e.target.closest ? e.target.closest('li') : null;
		const p = e.dataTransfer.getData('text/plain') || '';
		if (!li || p.indexOf('moca:') !== 0) return;
		e.preventDefault();
		const off = parseInt(li.dataset.off, 10);
		const n = P.nodeAt(src, off + 1);
		const container = n && (n.kind === 'part' || /^(form|widget|tab)$/i.test(n.type || ''));
		insertType(p.slice(5), off, container ? 'inside' : 'after');
	});

	/* ── 키: Del · Ctrl+X/C/V · Ctrl+Z/Y ── */
	function selWhere() {
		if (selOff == null) return null;
		if (mode === 'design') {
			let host = stage.querySelector('.mk-root [data-off="' + selOff + '"]');
			while (host && !host.dataset.kind) host = host.parentElement ? host.parentElement.closest('[data-off]') : null;
			return host && host.dataset.kind === 'cell' ? 'inside' : 'after';
		}
		const cell = stage.querySelector('.cell.leaf[data-off="' + selOff + '"]');
		return cell && cell.dataset.container === '1' ? 'inside' : 'after';
	}
	document.addEventListener('keydown', (e) => {
		const t = e.target;
		const typing = t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !t.readOnly) || t.tagName === 'SELECT');
		const ctrl = e.ctrlKey || e.metaKey;
		const k = e.key.toLowerCase();
		if (!$('editDlg').hidden) return;
		if (typing) return;
		if (ctrl && k === 'z') { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); return; }
		if (ctrl && k === 'y') { e.preventDefault(); doRedo(); return; }
		if (ctrl && k === 'v') {
			if (!clip) return;
			e.preventDefault();
			if (selOff == null) { toast('붙여넣을 자리를 먼저 클릭해 선택하세요'); return; }
			const lines = P.dedentLines(P.renameDuplicateIds(src, clip));
			const ins = P.buildInsert(src, selOff, selWhere(), lines);
			const lead = ins.text.length - ins.text.replace(/^\s+/, '').length;
			commit(src.slice(0, ins.pos) + ins.text + src.slice(ins.pos));
			select(ins.pos + lead);
			log('paste ' + lines.length + '줄 @' + selOff);
			return;
		}
		if (selOff == null || src[selOff] !== '<') return;
		if (ctrl && k === 'c') { e.preventDefault(); clip = src.slice(selOff, P.elementEnd(src, selOff)); log('copy ' + clip.length + '자 @' + selOff); toast('복사했습니다'); }
		else if (ctrl && k === 'x') { e.preventDefault(); clip = src.slice(selOff, P.elementEnd(src, selOff)); const r = P.deleteRangeFor(src, selOff); const o = selOff; selOff = null; commit(src.slice(0, r.start) + src.slice(r.end)); log('cut ' + clip.length + '자 @' + o); toast('잘라냈습니다'); }
		else if (k === 'delete' || k === 'backspace') { e.preventDefault(); const r = P.deleteRangeFor(src, selOff); const o = selOff; selOff = null; commit(src.slice(0, r.start) + src.slice(r.end)); log('delete @' + o + ' → 삭제'); }
	});

	/* ── 소스 편집칸 → 300ms 뒤 반영 ── */
	let srcTimer = null;
	srcEl.addEventListener('input', () => {
		renderGutter();
		$('hl').innerHTML = escHtml(srcEl.value) + '\n';      // 타이핑 중엔 강조 없이 글자만 맞춘다(300ms 뒤 render 가 다시 칠한다)
		clearTimeout(srcTimer);
		srcTimer = setTimeout(() => { if (srcEl.value !== src) { undoStack.push(src); redoStack.length = 0; src = srcEl.value; selOff = null; render(); } }, 300);
	});

	/* ── 모드·버튼 ── */
	function setMode(m) {
		mode = m;
		$('tabSkel').classList.toggle('on', m === 'skel');
		$('tabDesign').classList.toggle('on', m === 'design');
		$('hint').textContent = m === 'design'
			? '목업(서버 없음) · 클릭 = 선택·소스·속성 뷰 · 더블클릭 = 텍스트 수정 · 팔레트 드롭 · Ctrl+X/C/V·Del · Ctrl+Z/Y'
			: '경계 드래그 = 소스의 data-m-layout 비율 수정 · 칸 클릭 = 선택 · 팔레트 드롭 · Ctrl+X/C/V·Del · Ctrl+Z/Y';
		render();
		log('모드: ' + m);
	}
	$('tabSkel').onclick = () => setMode('skel');
	$('tabDesign').onclick = () => setMode('design');
	$('btnReset').onclick = () => { stopPlay(); undoStack.length = 0; redoStack.length = 0; src = INITIAL; srcEl.value = src; selOff = null; setMode('design'); };
	$('btnPlay').onclick = () => { if (playing) stopPlay(); else play(); };

	function toast(msg, ms) {
		const t = $('toast');
		t.innerHTML = msg;
		t.hidden = false;
		clearTimeout(t._tm);
		t._tm = setTimeout(() => { t.hidden = true; }, ms || 2200);
	}

	/* ══ 자동 시연 — 같은 함수를 가짜 커서로 순서대로 부른다. 사용자가 손대면 즉시 멈춘다 ══ */
	let playing = false, playToken = 0;
	const cursor = $('cursor'), ghost = $('ghost');
	const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
	function stopPlay() {
		if (!playing) return;
		playing = false; playToken++;
		cursor.hidden = true; cursor.classList.remove('press', 'drag');
		clearDrop();
		$('palette').querySelectorAll('.pitem.active').forEach((c) => c.classList.remove('active'));
		$('btnPlay').textContent = '▶ 시연 보기';
		$('toast').hidden = true;
	}
	['mousedown', 'keydown', 'touchstart', 'wheel'].forEach((ev) => pg.addEventListener(ev, (e) => {
		if (!playing) return;
		if (e.target && e.target.id === 'btnPlay') return;
		stopPlay();
		toast('시연을 멈췄습니다 — 직접 해보세요 ✋');
	}, true));
	function center(el) { const r = el.getBoundingClientRect(), b = pg.getBoundingClientRect(); return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2 }; }
	async function moveTo(el, ms) {
		if (!el) return;
		const c = center(el);
		cursor.hidden = false;
		cursor.style.left = c.x + 'px'; cursor.style.top = c.y + 'px';
		await sleep(ms == null ? 650 : ms);
	}
	async function press(ms) { cursor.classList.remove('press'); void cursor.offsetWidth; cursor.classList.add('press'); await sleep(ms == null ? 350 : ms); }
	async function typeInto(inp, text) {
		inp.value = '';
		for (const ch of text) { inp.value += ch; inp.dispatchEvent(new Event('input')); await sleep(70); }
		await sleep(250);
	}
	async function play() {
		if (playing) return;
		playing = true;
		const my = ++playToken;
		const alive = () => playing && playToken === my;
		$('btnPlay').textContent = '■ 시연 멈춤';
		try {
			undoStack.length = 0; redoStack.length = 0; src = INITIAL; srcEl.value = src; selOff = null; setMode('design');
			cursor.style.left = '50%'; cursor.style.top = '50%'; cursor.hidden = false;
			await sleep(400); if (!alive()) return;

			/* 1. 팔레트 → 빈 칸에 그리드 드롭 */
			toast('<b>1</b> 팔레트에서 그리드를 끌어 빈 칸에 놓습니다', 3200);
			const chip = $('palette').querySelector('.pitem[data-type="grid"]');
			await moveTo(chip); if (!alive()) return;
			if (chip) chip.classList.add('active');
			await press();
			ghost.textContent = '▤ Grid'; cursor.classList.add('drag');
			const emptyCell = stage.querySelector('.cell.leaf .mk-root > [data-kind="cell"]:empty, .cell.leaf .mk-root > [data-kind="cell"]');
			await moveTo(emptyCell, 900); if (!alive()) return;
			if (emptyCell) { emptyCell.classList.add('drop-inside'); dropMark = emptyCell; }
			await sleep(500); if (!alive()) return;
			cursor.classList.remove('drag'); if (chip) chip.classList.remove('active'); clearDrop();
			if (emptyCell) insertType('grid', parseInt(emptyCell.dataset.off, 10), 'inside');
			await sleep(1100); if (!alive()) return;

			/* 2. 그리드 제목 더블클릭 → 글자 수정 */
			toast('<b>2</b> 제목을 더블클릭해 글자를 고칩니다', 3200);
			const title = stage.querySelector('.mk-grid .mk-title');
			await moveTo(title); if (!alive()) return;
			await press(150); await press(250);
			const gridEl = title ? title.closest('[data-off]') : null;
			if (gridEl) openEdit(parseInt(gridEl.dataset.off, 10), '목록', gridEl.title);
			await sleep(500); if (!alive()) return;
			await typeInto($('editInput'), '회원 목록'); if (!alive()) return;
			closeEdit(true);
			await sleep(1000); if (!alive()) return;

			/* 3. 요소 클릭 → 속성 편집 */
			toast('<b>3</b> 요소를 클릭하면 왼쪽에 속성이 나오고, 바로 고칩니다', 3400);
			const inputMock = stage.querySelector('.mk-input');
			await moveTo(inputMock); if (!alive()) return;
			await press();
			const inputHost = inputMock ? inputMock.closest('[data-off]') : null;
			if (inputHost) select(parseInt(inputHost.dataset.off, 10));
			await sleep(600); if (!alive()) return;
			const ph = $('propsRows').querySelector('input[data-name="data-m-placeholder"]');
			if (ph) { await moveTo(ph); if (!alive()) return; await press(); await typeInto(ph, '회원 아이디를 입력'); if (!alive()) return; setAttr('data-m-placeholder', ph.value); }
			await sleep(1000); if (!alive()) return;

			/* 4. 칸 비율 드래그 */
			toast('<b>4</b> 칸 경계를 끌면 소스의 비율 토큰이 함께 바뀝니다', 3200);
			const gutters = stage.querySelectorAll('.gutter');
			const g = gutters[gutters.length - 1];
			await moveTo(g); if (!alive()) return;
			await press(200);
			const root = roots.find((r) => r.kind === 'split');
			if (root && root.specStart != null) {
				for (const toks of [['fit', '6', '4'], ['fit', '7', '3']]) {
					const c = center(g); cursor.style.top = (c.y + 22) + 'px';
					applyRatio(root, toks);
					await sleep(450); if (!alive()) return;
				}
			}
			await sleep(700); if (!alive()) return;

			/* 5. 되돌리기 */
			toast('<b>5</b> Ctrl+Z 로 어떤 편집이든 되돌립니다', 2600);
			await moveTo(stage.querySelector('.mk-grid') || stage, 500); if (!alive()) return;
			doUndo(); await sleep(600); if (!alive()) return;
			doRedo(); await sleep(900); if (!alive()) return;

			toast('소스도 함께 바뀌었습니다 — 이제 <b>직접 해보세요</b> ✋', 5000);
			await moveTo(srcEl, 500);
		} finally {
			if (playToken === my) { playing = false; cursor.hidden = true; cursor.classList.remove('press', 'drag'); $('btnPlay').textContent = '▶ 다시 보기'; }
		}
	}

	/* ── 시작 ── */
	srcEl.value = src;
	renderPalette();
	render();
	log('디자인뷰 체험 준비 — 서버 없이 소스만으로 그립니다');
	const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (!reduced && 'IntersectionObserver' in window) {
		let started = false;
		const io = new IntersectionObserver((entries) => {
			if (started) return;
			if (entries.some((en) => en.isIntersecting && en.intersectionRatio >= 0.5)) { started = true; io.disconnect(); setTimeout(() => { if (!playing) play(); }, 700); }
		}, { threshold: [0.5] });
		io.observe(pg);
	}
})();
