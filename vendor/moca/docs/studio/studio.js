/* MOCA Web Studio(웹 툴) — 앱 셸
 * ==========================================================================
 * moca-studio.js(생성물)가 만든 MocaStudioModules(확장 모듈 + vscode 대체 모듈)를 브라우저 화면에 꽂는다.
 *   - 편집기: Monaco(vendor 동봉). 문서(TextDocument)·편집기(TextEditor)를 vscode 모양으로 감싸 확장 모듈에 준다.
 *   - 뷰: 확장의 WebviewView 는 iframe(srcdoc) 으로, TreeView(Outline)는 DOM 트리로, WebviewPanel(디자인뷰)은 오른쪽 분할창으로.
 *   - 소스: GitHub 저장소(공개는 그대로, 비공개는 브라우저에만 저장하는 토큰) · 로컬 폴더(File System Access API) · 번들 샘플.
 *   - 선택 동기화 허브·자동완성·호버·구조 색 표시는 extension.js 가 하던 배선을 여기서 같은 순서로 한다.
 * 확장 모듈은 한 줄도 고치지 않는다 — 단일 소스는 vscode-moca/src.
 */
(function () {
	'use strict';
	const M = window.MocaStudioModules;
	if (!M) { if (window.MocaStudioBoot) window.MocaStudioBoot.fail('스튜디오 모듈을 읽지 못했습니다. 다시 시도해 주세요.'); else document.body.textContent = 'moca-studio.js 를 읽지 못했습니다.'; return; }
	const vscode = M.vscode, host = vscode.__host, em = vscode.__emitters;
	const $ = (id) => document.getElementById(id);
	const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
	const BASE = location.pathname.replace(/[^/]*$/, '');                // /vendor/moca/docs/studio/
	const VENDOR = BASE.replace(/moca\/docs\/studio\/$/, '');             // /vendor/
	const isScreen = (p) => /\.(html|jsp)$/i.test(p);

	/* ── 상태 ─────────────────────────────────────────────────── */
	const ws = { kind: '', name: '', files: new Map(), root: '', gh: null, dirHandle: null };   // files: path → { path, name, content, sha, handle }
	const docs = new Map();            // uri string → TextDocument
	const editors = new Map();         // doc → TextEditor 래퍼
	let monacoEditor = null, activeDoc = null, tabsOrder = [];
	const outputs = {};                // 채널 → 줄 배열

	/* ── 처음 여는 사람의 기본 환경 ────────────────────────────────────────────
	   **기억해 둔 값이 없을 때만** 쓴다. 한 번이라도 쓴 사람은 자기 설정이 그대로 남는다.
	   운영자가 쓰는 환경을 그대로 첫 화면으로 만들려면 setup.html 로 지금 브라우저의 값을 확인해 여기 옮겨 적는다.
	   (전에는 기본값이 코드 곳곳에 흩어져 있어 한 군데만 고치면 나머지가 어긋났다.) */
	const DEFAULTS = {
		font: 13,        // 뷰 안쪽 글자 크기(px) — 슬라이더의 시작 위치. 배율 1 의 기준(FONT_BASE)과 같은 값으로 둔다(2026-09-18 지시 — 초기화하면 여기로 돌아온다)
		design: 'open',  // 디자인뷰 — 'open' 이면 처음부터 열고, 'closed' 면 닫힌 채로 시작
		/* 데스크톱 배치 — 운영자 PC 의 배치를 그대로 옮긴 것(setup.html 이 보여 주는 layout 값).
		   왼쪽 = 탐색기 · 오른쪽(디자인뷰 옆) = Outline · 아래 = 속성·데이터셋·트랜잭션·팔레트 네 개(2026-09-18 지시). */
		layout: {
			left: '200px', right: '206px', design: '722px', panel: '281px', bottom: '',   // 오른쪽(Outline)은 전 폭의 절반(2026-09-18 지시) — 남은 자리는 편집기·디자인뷰가 가져간다
			secs: {
				changed: { open: true, flex: '' }, explorer: { open: true, flex: '' }, outline: { open: true, flex: '' },
				mocaPalette: { open: true, flex: '' }, mocaProps: { open: true, flex: '' },
				mocaDataset: { open: true, flex: '' }, mocaTransaction: { open: true, flex: '' },
			},
			order: { left: ['changed', 'explorer'], right: ['outline'], bottom: ['mocaProps', 'mocaDataset', 'mocaTransaction', 'mocaPalette'] },
		},
	};
	/* 기본 배치의 폭·높이는 **다른 PC 화면에서 나온 절대값**이다. 그대로 쓰면 작은 화면에서 좌·우·디자인이
	   창을 다 먹고 편집기가 0 이 된다. 그래서 기본값으로 쓸 때만 창에 맞춰 줄인다(같은 비율로 줄여 모양은 지킨다).
	   자기가 저장해 둔 배치는 자기 화면에서 나온 것이므로 손대지 않는다. */
	function fitDefaultLayout(L) {
		if (!L) return L;
		const px = (v) => parseFloat(v) || 0;
		const out = Object.assign({}, L);
		const W0 = window.innerWidth || 1920, H0 = window.innerHeight || 1080;
		const side = px(L.left) + px(L.right) + px(L.design);
		const EDITOR_MIN = 360;                       // 편집기에 반드시 남겨 둘 폭 — 이보다 좁아질 때만 줄인다
		const room = W0 - EDITOR_MIN;                 // 들어갈 자리가 있으면 정해 둔 배치를 **그대로** 쓴다(작은 화면에서만 줄어든다)
		if (side > room && room > 0 && side > 0) {
			const k = room / side;
			out.left = Math.round(px(L.left) * k) + 'px';
			out.right = Math.round(px(L.right) * k) + 'px';
			out.design = Math.round(px(L.design) * k) + 'px';
		}
		if (px(L.panel) > H0 * 0.45) out.panel = Math.round(H0 * 0.45) + 'px';
		return out;
	}

	/* 뷰 안쪽 글자 크기 — 기억해 둔 값(localStorage). 편집기·뷰 iframe 이 만들어질 때 이 값으로 시작한다(applyViewFont 가 갱신) */
	const FONT_KEY = 'moca.studio.viewFont';
	const FONT_BASE = 13;   // 배율 1 의 기준 — 기본값(DEFAULTS.font)과 다른 것이다. 여기를 바꾸면 뷰 확대 비율이 통째로 어긋난다
	let viewFont = (function () { try { return Math.max(11, Math.min(28, parseInt(localStorage.getItem(FONT_KEY) || '', 10) || DEFAULTS.font)); } catch (e) { return DEFAULTS.font; } })();

	/* ── 문서·편집기(vscode 모양) ────────────────────────────────── */
	class TextDocument {
		constructor(fsPath, text) {
			this.uri = vscode.Uri.file(fsPath);
			this.fileName = fsPath;
			this.languageId = /\.jsp$/i.test(fsPath) ? 'jsp' : (/\.js$/i.test(fsPath) ? 'javascript' : (/\.css$/i.test(fsPath) ? 'css' : (/\.(json)$/i.test(fsPath) ? 'json' : 'html')));
			this.version = 1;
			this.isDirty = false;
			this.isClosed = false;
			const lang = this.languageId === 'jsp' ? 'html' : this.languageId;
			this.model = monaco.editor.createModel(text, lang, monaco.Uri.parse('inmemory://moca' + fsPath));
			this.model.onDidChangeContent((e) => {
				this.version++; this.isDirty = true;
				if (window.__mocaMarkChanged) window.__mocaMarkChanged(fsPath);   // 「변경 파일」 칸에도 올린다
				em.changeDoc.fire({ document: this, contentChanges: e.changes });
				plain.sync(this);
				renderTabs();
			});
		}
		getText(range) { return range ? this.model.getValueInRange(toMRange(range)) : this.model.getValue(); }
		offsetAt(pos) { return this.model.getOffsetAt({ lineNumber: pos.line + 1, column: pos.character + 1 }); }
		positionAt(off) { const p = this.model.getPositionAt(off); return new vscode.Position(p.lineNumber - 1, p.column - 1); }
		get lineCount() { return this.model.getLineCount(); }
		lineAt(line) { const n = typeof line === 'number' ? line : line.line; const t = this.model.getLineContent(n + 1); return { lineNumber: n, text: t, range: new vscode.Range(n, 0, n, t.length), isEmptyOrWhitespace: !t.trim() }; }
		getWordRangeAtPosition(pos, re) {
			const t = this.model.getLineContent(pos.line + 1);
			const rx = re ? new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g') : /[\w$-]+/g;
			let m;
			while ((m = rx.exec(t)) !== null) {
				if (m.index <= pos.character && pos.character <= m.index + m[0].length) return new vscode.Range(pos.line, m.index, pos.line, m.index + m[0].length);
				if (!m[0].length) rx.lastIndex++;
			}
			return undefined;
		}
		validateRange(r) { return r; }
		async save() { return saveDoc(this); }
	}
	class TextEditor {
		constructor(doc) { this.document = doc; this.viewColumn = 1; this._decos = {}; }
		get selection() { const s = activeDoc === this.document && monacoEditor ? monacoEditor.getSelection() : null; return s ? fromMSel(s) : new vscode.Selection(0, 0, 0, 0); }
		/* 디자인뷰·Outline·팔레트가 소스의 어느 자리를 고르면 여기로 온다 — 폰 편집기(textarea)가 켜져 있으면 거기 커서도 같이 옮긴다.
		   안 그러면 디자인뷰에서 컴포넌트를 눌러도 소스는 그대로여서 "선택이 안 된다"(2026-09-17 실측). */
		set selection(sel) { if (activeDoc !== this.document) showDoc(this.document); monacoEditor.setSelection(toMRange(sel)); plain.goto(this.document, this.document.offsetAt(sel.active || sel.start)); }
		get selections() { return [this.selection]; }
		set selections(v) { if (v && v[0]) this.selection = v[0]; }
		revealRange(range) { if (activeDoc !== this.document) showDoc(this.document); monacoEditor.revealRangeInCenterIfOutsideViewport(toMRange(range)); plain.goto(this.document, this.document.offsetAt(range.start)); }
		setDecorations(type, ranges) {
			if (activeDoc !== this.document || !monacoEditor) return;
			const key = type.key;
			if (!this._decos[key]) this._decos[key] = monacoEditor.createDecorationsCollection();
			this._decos[key].set((ranges || []).map((r) => ({ range: toMRange(r.range || r), options: { className: decoClass(type), overviewRuler: { color: (type.opts.dark || {}).overviewRulerColor || '#888', position: monaco.editor.OverviewRulerLane.Left } } })));
		}
	}
	const toMRange = (r) => new monaco.Range(r.start.line + 1, r.start.character + 1, r.end.line + 1, r.end.character + 1);
	const fromMSel = (s) => new vscode.Selection(s.selectionStartLineNumber - 1, s.selectionStartColumn - 1, s.positionLineNumber - 1, s.positionColumn - 1);
	const editorOf = (doc) => { let e = editors.get(doc); if (!e) { e = new TextEditor(doc); editors.set(doc, e); } return e; };
	const decoStyles = new Set();
	function decoClass(type) {
		const cls = 'moca-deco-' + type.key;
		if (!decoStyles.has(cls)) {
			decoStyles.add(cls);
			const d = type.opts.dark || {};
			const st = el('style'); st.textContent = '.' + cls + '{background:' + (d.backgroundColor || 'transparent') + ';border-left:3px solid ' + (d.borderColor || 'transparent') + ';border-radius:2px}';
			document.head.appendChild(st);
		}
		return 'moca-deco ' + cls;
	}

	/* ── 호스트 꽂기 — vscode.window/workspace 가 부르는 것 ──────────── */
	/* decorations:false — 확장의 타입별 구조 색(layout·frame·grid·form …)은 스튜디오에서 끈다. 대신 커서가 든 컴포넌트 하나만 강조한다(syncSelection — 2026-09-11 지시) */
	host.config.moca = { enable: true, languages: ['html', 'javascript', 'jsp'], outline: true, decorations: false, previewServerUrl: location.origin };
	host.activeTextEditor = () => (activeDoc ? editorOf(activeDoc) : undefined);
	host.visibleTextEditors = () => (activeDoc ? [editorOf(activeDoc)] : []);
	host.textDocuments = () => Array.from(docs.values());
	host.openTextDocument = async (uri) => {
		const key = typeof uri === 'string' ? vscode.Uri.parse(uri).toString() : uri.toString();
		if (docs.has(key)) return docs.get(key);
		const fsPath = (typeof uri === 'string' ? vscode.Uri.parse(uri) : uri).fsPath;
		const f = ws.files.get(fsPath.replace(/^\//, '').replace(/^gh\/[^/]+\/[^/]+\//, '')) || ws.files.get(fsPath);
		if (!f) throw new Error('파일을 찾을 수 없다: ' + fsPath);
		return openFile(f, false);
	};
	host.showTextDocument = async (doc, opts) => { showDoc(doc); if (!(opts && opts.preserveFocus)) monacoEditor.focus(); return editorOf(doc); };
	host.applyEdit = async (we) => {
		const byDoc = new Map();
		for (const op of we.ops) {
			const key = op.uri.toString();
			const doc = docs.get(key);
			if (!doc) { console.warn('[studio] applyEdit — 열려 있지 않은 문서', key); return false; }
			if (!byDoc.has(doc)) byDoc.set(doc, []);
			byDoc.get(doc).push({ range: toMRange(op.range), text: op.text, forceMoveMarkers: true });
		}
		/* 편집 한 번 = 되돌리기 한 번 — 앞뒤로 경계를 찍는다. 안 찍으면 디자인뷰의 복제·이동·삭제가 한 덩어리로 묶여
		   Ctrl+Z 한 번에 셋이 함께 되돌아갔다(2026-10-16) */
		for (const [doc, ops] of byDoc) { doc.model.pushStackElement(); doc.model.pushEditOperations([], ops, () => null); doc.model.pushStackElement(); }
		return true;
	};
	host.showInputBox = (opts) => dialogInput(opts);
	host.showQuickPick = (items, opts) => dialogPick(items, opts);
	host.showMessage = (kind, msg, opts, items) => {
		if (items && items.length) return dialogButtons(kind, msg, opts && opts.detail, items);
		toast(kind, msg); return Promise.resolve(undefined);
	};
	host.setStatusBarMessage = (text, ms) => { $('stMsg').textContent = String(text).replace(/\$\([a-z-]+\)\s*/g, ''); if (ms) setTimeout(() => { if ($('stMsg').textContent === String(text).replace(/\$\([a-z-]+\)\s*/g, '')) $('stMsg').textContent = ''; }, ms); return new vscode.Disposable(() => { $('stMsg').textContent = ''; }); };
	host.appendOutput = (channel, line) => {
		(outputs[channel] = outputs[channel] || []).push(line);
		if (outputs[channel].length > 500) outputs[channel].shift();
		const sel = $('panelChannel');
		if (!Array.from(sel.options).some((o) => o.value === channel)) { const o = el('option', null, channel); o.value = channel; sel.appendChild(o); }
		if (sel.value === channel) renderPanel();
	};
	host.executeCommand = async (id, ...args) => {
		if (id === 'setContext') return;
		if ((id === 'undo' || id === 'redo') && monacoEditor) { monacoEditor.focus(); monacoEditor.trigger('studio', id, null); return; }
		if (id === 'editor.action.triggerSuggest' && monacoEditor) { monacoEditor.trigger('studio', 'editor.action.triggerSuggest', {}); return; }
		if (id === 'moca.layoutPreview') { openDesign(); return; }
		console.warn('[studio] 명령 없음: ' + id, args);
	};
	host.executeCommandDefault = host.executeCommand;

	/* ── 웹뷰 뷰(사이드바 iframe) ─────────────────────────────────── */
	const viewFrames = {};             // id → { iframe, listeners:[], state }
	function wireFrame(f, iframe) {
		f.ready = false; f.queue = [];
		if (iframe.id !== 'designFrame') iframe.style.zoom = (viewFont / FONT_BASE).toFixed(3);   // 뷰는 나중에 생긴다 — 기억해 둔 크기를 그때 입힌다(디자인뷰는 제외)
		iframe.addEventListener('load', () => { f.ready = true; const q = f.queue; f.queue = []; for (const m of q) iframe.contentWindow.postMessage(m, '*'); });
		f.post = (m) => { if (f.ready && iframe.contentWindow) iframe.contentWindow.postMessage(m, '*'); else f.queue.push(m); return Promise.resolve(true); };
	}
	/* 웹뷰(iframe srcdoc)는 부모 문서의 CSS 변수를 물려받지 않는다 — VS Code 는 --vscode-* 변수를 웹뷰 html 에 직접 심어 주므로
	   여기서도 studio.css 의 :root 규칙을 그대로 넣어 준다. 안 넣으면 뷰의 color: var(--vscode-foreground) 가 풀려 어두운 배경에 검은 글씨가 된다(운영 실측). */
	let themeCssCache = null;
	function themeCss() {
		if (themeCssCache !== null) return themeCssCache;
		let css = '';
		try {
			for (const sheet of Array.from(document.styleSheets)) {
				let rules; try { rules = sheet.cssRules; } catch (e) { continue; }
				for (const r of Array.from(rules || [])) { if (r.selectorText === ':root') { css += r.cssText + '\n'; } }
			}
		} catch (e) { }
		if (!css) css = ':root{--vscode-foreground:#cccccc;--vscode-font-family:"Segoe UI","Malgun Gothic",system-ui,sans-serif;--vscode-sideBar-background:#252526;--vscode-input-background:#3c3c3c;--vscode-input-foreground:#cccccc;--vscode-input-border:#3c3c3c;--vscode-widget-border:#3c3c3c;--vscode-button-background:#0e639c;--vscode-button-foreground:#ffffff;--vscode-descriptionForeground:#9d9d9d;}';
		themeCssCache = css + 'html,body{background:var(--vscode-sideBar-background);color:var(--vscode-foreground);color-scheme:dark;}';
		return themeCssCache;
	}
	function injectApi(html, id) {
		const nonce = (/nonce-([A-Za-z0-9]+)/.exec(html) || [])[1] || '';
		const shim = '<script' + (nonce ? ' nonce="' + nonce + '"' : '') + '>window.acquireVsCodeApi=function(){var s=null;return{postMessage:function(m){parent.postMessage({__mocaFrom:' + JSON.stringify(id) + ',msg:m},"*")},getState:function(){return s},setState:function(v){s=v}}};</script>';
		const theme = '<style>' + themeCss() + '</style>';
		return html.replace(/<head>/i, '<head>' + shim + theme + '<base target="_parent">');
	}
	window.addEventListener('message', (e) => {
		const d = e.data;
		if (!d || !d.__mocaFrom) return;
		const f = viewFrames[d.__mocaFrom];
		if (!f) return;
		/* 뷰가 값을 입력하는 중이라고 알리면 제목줄·상태줄·하단 탭 바를 감춘다(2026-09-17 지시) —
		   폰은 자판이 화면 절반을 먹어서, 남은 절반을 입력 시트가 다 써야 입력칸과 단추가 보인다. */
		if (d.msg && d.msg.cmd === 'editing') { setZen('view', !!d.msg.on); return; }
		for (const fn of f.listeners) { try { const r = fn(d.msg); if (r && r.catch) r.catch((err) => console.error('[studio] view message', err)); } catch (err) { console.error('[studio] view message', err); } }
	});
	host.registerWebviewViewProvider = (id, provider) => {
		const hostEl = $('view-' + id);
		if (!hostEl) { console.warn('[studio] 뷰 호스트 없음: ' + id); return new vscode.Disposable(); }
		const iframe = el('iframe'); iframe.title = id;
		hostEl.innerHTML = ''; hostEl.appendChild(iframe);
		const f = viewFrames[id] = { iframe, listeners: [], visLs: [], html: '' };
		wireFrame(f, iframe);
		const view = {
			viewType: id, visible: true, title: id,
			webview: {
				options: {},
				get html() { return f.html; },
				set html(h) { f.html = h; f.ready = false; iframe.srcdoc = injectApi(h, id); },
				postMessage: (m) => f.post(m),
				onDidReceiveMessage: (fn) => { f.listeners.push(fn); return new vscode.Disposable(() => { const i = f.listeners.indexOf(fn); if (i >= 0) f.listeners.splice(i, 1); }); },
				asWebviewUri: (u) => u, cspSource: location.origin,
			},
			onDidChangeVisibility: (fn) => { f.visLs.push(fn); return new vscode.Disposable(); },
			onDidDispose: () => new vscode.Disposable(),
			show() { },
		};
		provider.resolveWebviewView(view, {}, {});
		return new vscode.Disposable();
	};

	/* ── 트리뷰(Outline) ──────────────────────────────────────────── */
	host.createTreeView = (id, opts) => {
		const hostEl = $('outlineHost');
		const provider = opts.treeDataProvider, dnd = opts.dragAndDropController;
		const rowOf = new Map();          // element → row div
		let selected = null;
		const expanded = new Set();        // 손으로 펼쳐 둔 것 (label path)
		const collapsed = new Set();       // 손으로 접어 둔 것 — 다시 그려도 접힌 채로 둔다(전에는 기본값으로 되돌아갔다)
		const view = {
			visible: true, selection: [],
			async reveal(element, o) {
				selected = element;
				await render();                                  // 기다리지 않으면 갓 비운 rowOf 를 읽어 행을 못 찾는다
				const r = rowOf.get(element);
				if (!r) return;
				r.classList.add('sel');
				if (o && o.expand) openParents(r);
				scrollRowToMiddle(r);
			},
			onDidChangeVisibility: () => new vscode.Disposable(), onDidChangeSelection: () => new vscode.Disposable(), onDidExpandElement: () => new vscode.Disposable(), onDidCollapseElement: () => new vscode.Disposable(),
			dispose() { },
		};
		function openParents(r) { let li = r.parentElement; while (li && li !== hostEl) { if (li.tagName === 'LI') li.classList.remove('closed'); li = li.parentElement; } }
		let timer = null;
		provider.onDidChangeTreeData(() => { clearTimeout(timer); timer = setTimeout(render, 30); });
		async function render() {
			rowOf.clear();
			hostEl.innerHTML = '';
			const roots = await provider.getChildren();
			if (!roots || !roots.length) { hostEl.appendChild(el('div', 'dim', activeDoc ? '골격 컴포넌트가 없습니다.' : '화면 HTML 을 열면 골격이 여기 나옵니다.')); return; }
			const ul = el('ul', 'vtree');
			for (const r of roots) ul.appendChild(await node(r, ''));
			hostEl.appendChild(ul);
			const tail = el('div', 'vtree-drop'); wireDrop(tail, null); hostEl.appendChild(tail);
		}
		async function node(element, pathKey) {
			const item = await provider.getTreeItem(element);
			const li = el('li');
			const key = pathKey + '/' + (item.label || '');
			li.dataset.key = key;
			const kids = item.collapsibleState ? (await provider.getChildren(element)) || [] : [];
			const row = el('div', 'row' + (selected === element ? ' sel' : ''));
			/* 무엇인지(layout·칸·그리드…)를 행에 남긴다 — 색은 CSS 가 정한다(아웃라인에서 골격을 구분) */
			const icoId = (item.iconPath && item.iconPath.id) || '';
			if (icoId) row.dataset.ico = icoId;
			const tw = el('span', 'tw', kids.length ? '▾' : '');
			row.appendChild(tw);
			row.appendChild(el('span', 'icon', iconGlyph(item.iconPath && item.iconPath.id)));
			row.appendChild(el('span', 'label', item.label || ''));
			if (item.description) row.appendChild(el('span', 'desc', item.description));
			row.title = item.tooltip || item.label || '';
			row.onclick = (e) => { if (e.target === tw && kids.length) { li.classList.toggle('closed'); const shut = li.classList.contains('closed'); if (shut) { expanded.delete(key); collapsed.add(key); } else { expanded.add(key); collapsed.delete(key); } return; } selected = element; hostEl.querySelectorAll('.row.sel').forEach((x) => x.classList.remove('sel')); row.classList.add('sel'); if (item.command) vscode.commands.executeCommand(item.command.command, ...(item.command.arguments || [])); };
			wireDrop(row, element);
			li.appendChild(row);
			rowOf.set(element, row);
			if (kids.length) {
				const ul = el('ul');
				for (const k of kids) ul.appendChild(await node(k, key));
				li.appendChild(ul);
				const isExpanded = item.collapsibleState === vscode.TreeItemCollapsibleState.Expanded;
				if (collapsed.has(key) || (!isExpanded && !expanded.has(key))) li.classList.add('closed');
			}
			return li;
		}
		function wireDrop(target, element) {
			if (!dnd) return;
			target.addEventListener('dragover', (e) => { if (hasMocaDrag(e.dataTransfer)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; target.classList.add('drop'); } });
			target.addEventListener('dragleave', () => target.classList.remove('drop'));
			target.addEventListener('drop', async (e) => {
				target.classList.remove('drop');
				if (!hasMocaDrag(e.dataTransfer)) return;
				e.preventDefault();
				const dt = e.dataTransfer;
				await dnd.handleDrop(element, { get: (mime) => { const v = dt.getData(mime); return v ? { asString: async () => v, value: v } : undefined; } });
			});
		}
		/* 모두 접기·펼치기 — 기억까지 함께 바꿔야 다시 그려도 그대로다 */
		function foldAll(shut) {
			hostEl.querySelectorAll('li').forEach((li) => {
				if (!li.querySelector(':scope > ul')) return;       // 자식이 없으면 접을 것도 없다
				li.classList.toggle('closed', shut);
				const k = li.dataset.key || '';
				if (shut) { expanded.delete(k); collapsed.add(k); } else { expanded.add(k); collapsed.delete(k); }
			});
		}
		const fold = $('olFold'), unfold = $('olUnfold');
		if (fold) fold.onclick = (e) => { e.stopPropagation(); foldAll(true); };    // 제목줄 클릭(섹션 접기)과 섞이지 않게
		if (unfold) unfold.onclick = (e) => { e.stopPropagation(); foldAll(false); };

		/* 지금 고른 행을 다시 가운데로 — 폰에서 아웃라인 탭으로 옮겨올 때 setMTab 이 부른다 */
		centerOutlineRow = () => { const r = selected && rowOf.get(selected); if (r) scrollRowToMiddle(r); };

		render();
		return view;
	};
	/* 고른 행을 스크롤되는 칸의 **한가운데**로 옮긴다. 칸이 숨어 있으면(높이 0) 아무 일도 하지 않는다 —
	   그때는 그 탭이 보일 때 centerOutlineRow 로 다시 부른다. */
	function scrollRowToMiddle(row) {
		let box = row.parentElement;
		while (box && box !== document.body) {
			const oy = getComputedStyle(box).overflowY;
			if ((oy === 'auto' || oy === 'scroll') && box.scrollHeight > box.clientHeight + 2) break;
			box = box.parentElement;
		}
		if (!box || box === document.body) { row.scrollIntoView({ block: 'center' }); return; }
		if (!box.clientHeight) return;
		const br = box.getBoundingClientRect(), rr = row.getBoundingClientRect();
		box.scrollTop += (rr.top - br.top) - (box.clientHeight - rr.height) / 2;
	}
	let centerOutlineRow = null;
	const hasMocaDrag = (dt) => dt && Array.from(dt.types || []).some((t) => t === 'application/vnd.moca.component' || t === 'text/plain');
	const ICONS = { 'symbol-key': '▫', 'symbol-field': '▪', 'symbol-structure': '▦', 'symbol-class': '◈', 'layout': '⊞', 'symbol-enum-member': '▾', 'symbol-file': '▤', 'symbol-namespace': '⧉', 'symbol-method': 'ƒ', 'symbol-interface': '⊟', 'symbol-array': '▥', 'window': '▭', 'symbol-event': '⚡', 'symbol-boolean': '☑', 'symbol-string': '≡', 'calendar': '▦', 'symbol-number': '#' };
	const iconGlyph = (id) => ICONS[id] || '▪';

	/* ── 웹뷰 패널(디자인뷰 — 오른쪽 분할창) ───────────────────────── */
	let designPanel = null;
	host.createWebviewPanel = (viewType, title) => {
		const pane = $('designPane'), iframe = $('designFrame');
		const f = viewFrames['__panel'] = { iframe, listeners: [], html: '' };
		wireFrame(f, iframe);
		const disposeLs = [];
		const panel = {
			viewType, title, visible: true, active: true, viewColumn: 2, iconPath: null,
			webview: {
				options: {},
				get html() { return f.html; },
				set html(h) { f.html = h; f.ready = false; iframe.srcdoc = injectApi(h, '__panel'); },
				postMessage: (m) => f.post(m),
				onDidReceiveMessage: (fn) => { f.listeners.push(fn); return new vscode.Disposable(); },
				asWebviewUri: (u) => u, cspSource: location.origin,
			},
			reveal() { pane.hidden = false; fitDesign(); $('btnDesign').classList.add('on'); layoutMonaco(); },
			onDidDispose: (fn) => { disposeLs.push(fn); return new vscode.Disposable(); },
			onDidChangeViewState: () => new vscode.Disposable(),
			dispose() { pane.hidden = true; delete viewFrames['__panel']; designPanel = null; $('btnDesign').classList.remove('on'); for (const fn of disposeLs) fn(); layoutMonaco(); },
		};
		Object.defineProperty(panel, 'title', { get: () => $('designTitle').textContent, set: (v) => { $('designTitle').textContent = v; } });
		panel.title = title;
		pane.hidden = false; fitDesign(); $('btnDesign').classList.add('on');
		designPanel = panel;
		layoutMonaco();
		return panel;
	};
	$('designClose').onclick = () => { try { localStorage.setItem('moca.studio.design', 'closed'); } catch (e) { } if (designPanel) designPanel.dispose(); };   // 닫으면 다음에도 닫힌 채로
	function openDesign() {
		if (!activeDoc) { toast('warn', '화면 HTML 을 먼저 여세요.'); return; }
		try { localStorage.removeItem('moca.studio.design'); } catch (e) { }   // 사용자가 다시 열었으면 「닫힘」 기억을 지운다
		M.layoutPreview.openPreview({ subscriptions: [], extensionPath: '' });
	}

	/* ── 대화상자·토스트 ─────────────────────────────────────────── */
	function openDlg(build) { const m = $('modal'), d = $('dlg'); d.innerHTML = ''; d.className = 'dlg'; build(d); m.hidden = false; }
	function closeDlg() { $('modal').hidden = true; $('dlg').innerHTML = ''; }

	/**
	 * 대화상자를 덮는 진행 표시 — 몇 초 걸리는 일(설계서 업로드 등) 동안 누르지 못하게 하고 무엇을 하는지 알린다.
	 *
	 * <p>덮개가 없으면 사람은 <b>눌렸는지조차 모른다</b> — 버튼을 다시 누르거나 [취소]를 눌러
	 * 올라가던 파일을 끊는다. 막대는 총 크기를 알 때만 채우고, 모를 때는 글자만 바꾼다
	 * (가짜로 움직이는 막대는 남은 시간을 아는 것처럼 보여 더 답답하다).
	 *
	 * @returns {{msg:(t:string,pct?:number)=>void, close:()=>void}}
	 */
	function busy(text) {
		const d = $('dlg');
		const cover = el('div', 'dlg-busy');
		const box = el('div', 'dlg-busy-box');
		const label = el('div', 'dlg-busy-msg', text || '처리 중입니다…');
		const barWrap = el('div', 'dlg-busy-bar'); const bar = el('i'); barWrap.appendChild(bar);
		barWrap.hidden = true;
		box.appendChild(label); box.appendChild(barWrap);
		cover.appendChild(box); d.appendChild(cover);
		return {
			msg(t, pct) {
				label.textContent = t;
				if (typeof pct === 'number' && pct >= 0) { barWrap.hidden = false; bar.style.width = pct + '%'; }
				else barWrap.hidden = true;
			},
			close() { if (cover.parentNode) cover.parentNode.removeChild(cover); },
		};
	}
	function dialogInput(opts) {
		return new Promise((resolve) => {
			openDlg((d) => {
				if (opts.prompt) d.appendChild(el('h4', null, opts.prompt));
				const inp = el('input'); inp.type = opts.password ? 'password' : 'text'; inp.value = opts.value || ''; inp.placeholder = opts.placeHolder || '';
				const err = el('div', 'err');
				const btns = el('div', 'btns'); const ok = el('button', 'tb pri', '확인'), no = el('button', 'tb', '취소');
				const done = (v) => { closeDlg(); resolve(v); };
				const submit = () => { const v = inp.value; const msg = opts.validateInput ? opts.validateInput(v) : null; if (msg) { err.textContent = msg; return; } done(v); };
				ok.onclick = submit; no.onclick = () => done(undefined);
				inp.onkeydown = (e) => { if (e.key === 'Enter') submit(); else if (e.key === 'Escape') done(undefined); };
				inp.oninput = () => { err.textContent = opts.validateInput ? (opts.validateInput(inp.value) || '') : ''; };
				d.appendChild(inp); d.appendChild(err); btns.appendChild(no); btns.appendChild(ok); d.appendChild(btns);
				setTimeout(() => { inp.focus(); if (opts.valueSelection) inp.setSelectionRange(opts.valueSelection[0], opts.valueSelection[1]); else inp.select(); }, 0);
			});
		});
	}
	function dialogPick(items, opts) {
		return new Promise((resolve) => {
			openDlg((d) => {
				if (opts.placeHolder || opts.title) d.appendChild(el('h4', null, opts.title || opts.placeHolder));
				const list = el('div', 'list');
				const done = (v) => { closeDlg(); resolve(v); };
				(items || []).forEach((it) => {
					const label = typeof it === 'string' ? it : it.label;
					const row = el('div', 'item'); row.appendChild(el('span', null, label));
					if (it && it.description) row.appendChild(el('span', 'd', it.description));
					row.onclick = () => done(it);
					list.appendChild(row);
				});
				/* 긴 목록(저장소·브랜치)은 검색칸 — 입력하면 라벨·설명으로 거르고 Enter 는 첫 항목 선택 */
				if (opts.filter) {
					const f = el('input', 'filter'); f.type = 'text'; f.placeholder = '검색…';
					const none = el('div', 'none', '찾는 항목이 없습니다'); none.hidden = true;
					f.oninput = () => { const v = f.value.trim().toLowerCase(); let n = 0; for (const row of list.children) { if (row === none) continue; row.hidden = !!v && !row.textContent.toLowerCase().includes(v); if (!row.hidden) n++; } none.hidden = n > 0; if (!none.parentNode) list.appendChild(none); };
					f.onkeydown = (e) => { if (e.key === 'Enter') { const first = Array.from(list.children).find((r) => !r.hidden && r !== none); if (first) first.click(); } else if (e.key === 'Escape') done(undefined); };
					d.appendChild(f); setTimeout(() => f.focus(), 0);
				}
				d.appendChild(list);
				if (opts.hint) d.appendChild(el('div', 'hint', opts.hint));
				const btns = el('div', 'btns');
				(opts.extra || []).forEach((x) => { const b = el('button', 'tb', x.label); b.onclick = () => { closeDlg(); resolve(undefined); x.onClick(); }; btns.appendChild(b); });
				const no = el('button', 'tb', '취소'); no.onclick = () => done(undefined); btns.appendChild(no); d.appendChild(btns);
				d.onkeydown = (e) => { if (e.key === 'Escape') done(undefined); };
			});
		});
	}
	/* 여러 칸 입력 — fields: [{ key, label, value, placeHolder, required, maxLength }] → { key: 값 } 또는 취소 시 undefined */
	function dialogForm(fields, opts) {
		return new Promise((resolve) => {
			openDlg((d) => {
				/* 설명은 제목 옆 ? 단추로 접어 둔다 — 폰에서는 설명 문단이 입력칸을 화면 밖으로 밀어낸다(2026-09-17 지시) */
				const h = el('h4', null, opts.title || '');
				if (opts.detail) {
					/* 설명은 **떠 있는 팝업**으로 — 대화상자 안에 펼치면 입력칸과 단추를 자판 뒤로 밀어낸다(2026-09-17 지시) */
					const q = el('button', 'help', '?'); q.type = 'button'; q.title = '설명 보기';
					const p = el('div', 'detail'); p.hidden = true;
					p.appendChild(el('div', 'tx', opts.detail));
					const cls = el('button', 'tb', '닫기'); cls.type = 'button';
					const hide = () => { p.hidden = true; q.classList.remove('on'); };
					cls.onclick = hide; p.appendChild(cls);
					q.onclick = () => { p.hidden = !p.hidden; q.classList.toggle('on', !p.hidden); };
					h.appendChild(q); d.appendChild(h); d.appendChild(p);
				} else d.appendChild(h);
				const inputs = {};
				const err = el('div', 'err');
				fields.forEach((f) => {
					const row = el('label', 'frow'); row.appendChild(el('span', 'fl', f.label + (f.required ? ' *' : '')));
					/* parts 가 있으면 한 줄에 여러 칸을 나란히 둔다(접두어·번호·확장자). 값은 순서대로 이어 붙인 것이다 */
					if (f.parts) {
						const wrap = el('div', 'fparts');
						const els = f.parts.map((p) => {
							let e;
							if (p.options) {
								e = el('select');
								p.options.forEach((o) => { const op = el('option', null, typeof o === 'string' ? o : o.label); op.value = typeof o === 'string' ? o : o.value; e.appendChild(op); });
								e.value = p.value != null ? p.value : (typeof p.options[0] === 'string' ? p.options[0] : p.options[0].value);
							} else {
								e = el('input'); e.type = 'text'; e.value = p.value || ''; e.placeholder = p.placeHolder || '';
							}
							if (p.flex) e.style.flex = p.flex;
							e.setAttribute('aria-label', p.label || f.label);
							if (p.onChange) e.addEventListener('change', () => p.onChange(els, e));
							wrap.appendChild(e);
							return e;
						});
						row.appendChild(wrap); d.appendChild(row);
						inputs[f.key] = { get value() { return els.map((e) => e.value.trim()).join(''); }, focus() { (els.find((e) => e.tagName === 'INPUT') || els[0]).focus(); }, parts: els };
						return;
					}
					/* options 가 있으면 고르는 칸 — free 면 직접 입력도 되게 datalist, 아니면 select (값은 문자열 또는 {value,label}) */
					const opts2 = (f.options || []).map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
					let inp;
					if (opts2.length && !f.free) {
						inp = el('select');
						opts2.forEach((o) => { const op = el('option', null, o.label); op.value = o.value; inp.appendChild(op); });
						inp.value = f.value != null ? f.value : (opts2[0] && opts2[0].value);
						inp.setAttribute('aria-label', f.label);
					} else {
						inp = el('input'); inp.type = 'text'; inp.value = f.value || '';
						/* 폰에서는 라벨을 숨기므로(자리 낭비) 자리안내 글씨가 라벨 노릇을 한다 */
						inp.placeholder = f.placeHolder || (f.label + (f.required ? ' *' : ''));
						inp.setAttribute('aria-label', f.label);
						if (f.maxLength) inp.maxLength = f.maxLength;
						if (opts2.length) {
							const dl = el('datalist'); dl.id = 'dl_' + f.key + '_' + Date.now();
							opts2.forEach((o) => { const op = el('option'); op.value = o.value; dl.appendChild(op); });
							d.appendChild(dl); inp.setAttribute('list', dl.id);
						}
					}
					row.appendChild(inp); d.appendChild(row); inputs[f.key] = inp;
				});
				const done = (v) => { closeDlg(); resolve(v); };
				const submit = () => {
					const out = {};
					for (const f of fields) { const v = inputs[f.key].value.trim(); if (f.required && !v) { err.textContent = f.label + '을(를) 입력해 주세요.'; inputs[f.key].focus(); return; } out[f.key] = v; }
					const msg = opts.validate ? opts.validate(out) : null;   // 한 칸씩이 아니라 값 묶음으로 본다(같은 경로에 같은 이름이 있는지 등)
					if (msg) { err.textContent = msg; return; }
					done(out);
				};
				const btns = el('div', 'btns'); const ok = el('button', 'tb pri', opts.ok || '확인'), no = el('button', 'tb', '취소');
				ok.onclick = submit; no.onclick = () => done(undefined);
				d.appendChild(err); btns.appendChild(no); btns.appendChild(ok); d.appendChild(btns);
				d.onkeydown = (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') submit(); else if (e.key === 'Escape') done(undefined); };
				setTimeout(() => { const first = fields.find((f) => f.parts || !(f.value || '').trim()) || fields[0]; const i0 = inputs[first.key]; if (i0 && i0.focus) i0.focus(); }, 0);
			});
		});
	}
	function dialogButtons(kind, msg, detail, items) {
		return new Promise((resolve) => {
			openDlg((d) => {
				d.appendChild(el('h4', null, msg));
				if (detail) d.appendChild(el('p', null, detail));
				const btns = el('div', 'btns');
				const done = (v) => { closeDlg(); resolve(v); };
				const no = el('button', 'tb', '취소'); no.onclick = () => done(undefined); btns.appendChild(no);
				items.forEach((it, i) => { const b = el('button', 'tb' + (i === items.length - 1 ? ' pri' : ''), typeof it === 'string' ? it : it.title); b.onclick = () => done(it); btns.appendChild(b); });
				d.appendChild(btns);
				d.onkeydown = (e) => { if (e.key === 'Escape') done(undefined); };
			});
		});
	}
	/**
	 * AI 가 읽어 낸 사양을 **한눈에** 보여 준다.
	 * 종전엔 줄글을 통째로 한 문단에 쏟아, 시연 화면에서 글 덩어리가 됐다(2026-09-20 지적).
	 * 내용은 하나도 줄이지 않고 배치만 바꾼다 — 틀리면 화면이 통째로 틀어지는 사실(테이블·저장·기간·템플릿)은
	 * 배지로 크게, 조회조건·목록 컬럼은 칸으로, 설계서 원문은 접어 둔다(근거라서 버리지 않는다).
	 * 되돌려 주는 값: 'ok'(이대로 만들기) · 'edit'(고치기) · undefined(취소)
	 */
	function dialogReviewSpec(spec, plan) {
		return new Promise((resolve) => {
			openDlg((d) => {
				d.classList.add('wide');
				const done = (v) => { closeDlg(); resolve(v); };
				d.appendChild(el('h4', null, '설계서를 이렇게 읽었습니다 — 맞습니까?'));

				const b = el('div', 'spec');
				b.appendChild(el('div', 'spec-title', spec.title || plan.name));

				/* 사실 — 이게 틀리면 뒤 단계가 전부 틀어진다. 그래서 맨 위에 크게 둔다 */
				const facts = el('div', 'spec-facts');
				const fact = (k, v, cls) => {
					const f = el('div', 'spec-fact' + (cls ? ' ' + cls : ''));
					if (k) f.appendChild(el('span', 'k', k));
					f.appendChild(el('span', 'v', v));
					facts.appendChild(f);
					return f;
				};
				if (spec.table) {
					const f = fact('테이블', spec.table, 'on');
					f.lastChild.classList.add('mono');
					f.appendChild(el('span', 'tg', spec.newTable ? '새로 만듦' : '기존'));
				} else fact('테이블', '판단 못 함 — 화면 ID 로 짓습니다', 'dim');
				fact('저장', spec.editable ? '추가·수정·삭제' : '조회 전용');
				fact('기간 조회', spec.period === false ? '없음' : '있음');
				if (spec.template) fact('템플릿', spec.template);
				b.appendChild(facts);

				const sec = (title, n) => {
					const s2 = el('div', 'spec-sec');
					const h = el('h5', null, title);
					h.appendChild(el('span', 'n', n + '개'));
					s2.appendChild(h);
					return s2;
				};
				const TY = { input: '입력', selectbox: '선택', inputCalendar: '날짜', checkbox: '체크' };

				const conds = spec.conditions || [];
				const cs = sec('조회조건', conds.length);
				const cg = el('div', 'spec-chips');
				conds.forEach((c) => {
					const it = el('div', 'spec-chip');
					it.appendChild(el('span', 'tg' + (c.type === 'input' ? ' alt' : ''), TY[c.type] || c.type));
					it.appendChild(el('span', 'nm', c.label));
					it.appendChild(el('span', 'cd', c.ref));
					if (c.note) it.title = c.note;
					cg.appendChild(it);
				});
				if (!conds.length) cg.appendChild(el('div', 'spec-none', '(없음)'));
				cs.appendChild(cg); b.appendChild(cs);

				const cols = spec.columns || [];
				const ls = sec('목록 컬럼', cols.length);
				const lg = el('div', 'spec-chips');
				cols.forEach((c) => {
					const it = el('div', 'spec-chip');
					if (c.format === 'comma') it.appendChild(el('span', 'tg alt', '숫자'));
					else if (c.format === 'date') it.appendChild(el('span', 'tg alt', '날짜'));
					it.appendChild(el('span', 'nm', c.label));
					it.appendChild(el('span', 'cd', c.col));
					if (c.note) it.title = c.note;
					lg.appendChild(it);
				});
				ls.appendChild(lg); b.appendChild(ls);

				/* 설계서에서 읽어 온 글 — 판단의 근거라 버리지 않고 접어 둔다(펼치면 원문 그대로) */
				const raw = (t, list) => {
					if (!list || !list.length) return;
					const dt = el('details', 'spec-read');
					const sm = el('summary', null, t);
					sm.appendChild(el('span', 'n', list.length + '줄'));
					dt.appendChild(sm);
					const ul = el('ul');
					list.forEach((x) => ul.appendChild(el('li', null, x)));
					dt.appendChild(ul);
					b.appendChild(dt);
				};
				raw('그림에서 읽은 것', spec.read);
				raw('설계서에 적힌 것', spec.notes);

				d.appendChild(b);
				const btns = el('div', 'btns');
				const no = el('button', 'tb', '취소'); no.onclick = () => done(undefined);
				const ed = el('button', 'tb', '고치기'); ed.onclick = () => done('edit');
				const ok = el('button', 'tb pri', '이대로 만들기'); ok.onclick = () => done('ok');
				btns.appendChild(no); btns.appendChild(ed); btns.appendChild(ok);
				d.appendChild(btns);
				d.onkeydown = (e) => { if (e.key === 'Escape') done(undefined); };
				setTimeout(() => ok.focus(), 0);
			});
		});
	}
	function toast(kind, msg) {
		const t = el('div', 'toast ' + (kind || 'info'), String(msg));
		$('toasts').appendChild(t);
		setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, kind === 'error' ? 6000 : 3500);
	}

	/* ── 출력 패널 ────────────────────────────────────────────── */
	function renderPanel() { const ch = $('panelChannel').value; $('panelBody').textContent = (outputs[ch] || []).join('\n'); $('panelBody').scrollTop = 1e9; }
	$('panelChannel').onchange = renderPanel;
	$('panelClear').onclick = () => { outputs[$('panelChannel').value] = []; renderPanel(); };
	$('panelClose').onclick = () => { $('panel').hidden = true; layoutMonaco(); };
	$('btnPanel').onclick = () => { $('panel').hidden = !$('panel').hidden; renderPanel(); layoutMonaco(); };

	/* ── 사이드바 접기·활동바 ─────────────────────────────────── */
	document.querySelectorAll('.sec').forEach((sec) => { sec.classList.add('open'); sec.querySelector('.sec-h').onclick = () => {
		const opening = !sec.classList.contains('open');
		sec.classList.toggle('open'); sec.style.flex = '';
		/* 폰에서는 아코디언 — 같은 칸의 다른 뷰를 접어 하나가 세로를 다 쓴다. 폰의 접힘 상태는 데스크톱 레이아웃에 저장하지 않는다 */
		if (isMobile()) { if (opening) secsOf(sec.parentElement).forEach((x) => { if (x !== sec) x.classList.remove('open'); }); return; }
		saveLayout();
	}; });
	document.querySelectorAll('.activity .act[data-side]').forEach((b) => { b.onclick = () => { const s = $(b.dataset.side === 'left' ? 'sideLeft' : 'sideRight'); if (!s.querySelector('.sec')) { host.setStatusBarMessage('이 사이드바에 뷰가 없습니다 — 뷰 제목줄을 끌어다 놓으세요', 3000); return; } s.dataset.userHidden = s.hidden ? '' : '1'; relayout(); saveLayout(); }; });   // 접은 상태도 기억한다(2026-09-18 지시)
	function layoutMonaco() { if (monacoEditor) setTimeout(() => monacoEditor.layout(), 0); }
	window.addEventListener('resize', layoutMonaco);

	/* ── 드래그 리사이즈(sash) ───────────────────────────────────
	   VS Code 처럼 사이드바 폭·디자인뷰 폭·출력 패널 높이·사이드바 안 섹션 높이를 손잡이로 끈다.
	   포인터 캡처를 잡아 iframe(Monaco·웹뷰) 위를 지나도 이벤트를 잃지 않고, 드래그 중엔 body.sashing 이 iframe 의 포인터를 끈다.
	   결과는 localStorage(moca.studio.layout)에 남겨 다음에 열 때 그대로 둔다. */
	const LAYOUT_KEY = 'moca.studio.layout';
	const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
	function sash(elm, dir, onStart, onMove) {
		elm.addEventListener('pointerdown', (e) => {
			if (e.button !== 0) return;
			e.preventDefault();
			const ctx = onStart();
			const x0 = e.clientX, y0 = e.clientY;
			elm.setPointerCapture(e.pointerId);
			elm.classList.add('on'); document.body.classList.add('sashing', dir);
			const move = (ev) => { onMove(ctx, dir === 'v' ? ev.clientX - x0 : ev.clientY - y0); if (monacoEditor) monacoEditor.layout(); };
			const up = () => { elm.removeEventListener('pointermove', move); elm.removeEventListener('pointerup', up); elm.removeEventListener('pointercancel', up); elm.classList.remove('on'); document.body.classList.remove('sashing', dir); saveLayout(); layoutMonaco(); };
			elm.addEventListener('pointermove', move); elm.addEventListener('pointerup', up); elm.addEventListener('pointercancel', up);
		});
	}
	/* 좌·우 사이드바 폭, 디자인뷰 폭, 출력 패널 높이 */
	sash($('sashLeft'), 'v', () => $('sideLeft').getBoundingClientRect().width, (w0, dx) => { $('sideLeft').style.width = clamp(w0 + dx, 160, window.innerWidth * 0.5) + 'px'; });
	sash($('sashRight'), 'v', () => $('sideRight').getBoundingClientRect().width, (w0, dx) => { $('sideRight').style.width = clamp(w0 - dx, 160, window.innerWidth * 0.5) + 'px'; });
	/* 디자인뷰 폭 — 손잡이가 편집기와의 왼쪽 경계에 있으므로 오른쪽으로 끌면 편집기가 넓어지고 디자인뷰가 좁아진다. 편집기는 최소 320px 을 지킨다 */
	function designMaxW() { const main = document.querySelector('.main').clientWidth; const sw = (id) => ($(id).hidden ? 0 : $(id).getBoundingClientRect().width); return Math.max(240, main - 44 - sw('sideLeft') - sw('sideRight') - 12 - 320); }
	function fitDesign() { const p = $('designPane'); if (p.hidden || isMobile()) return; const w = p.getBoundingClientRect().width, max = designMaxW(); if (w > max) p.style.width = max + 'px'; }
	sash($('sashDesign'), 'v', () => $('designPane').getBoundingClientRect().width, (w0, dx) => { $('designPane').style.width = clamp(w0 - dx, 240, designMaxW()) + 'px'; });
	window.addEventListener('resize', fitDesign);
	sash($('sashPanel'), 'h', () => $('panel').getBoundingClientRect().height, (h0, dy) => { $('panel').style.height = clamp(h0 - dy, 80, window.innerHeight * 0.7) + 'px'; });
	sash($('sashBottom'), 'h', () => $('bottom').getBoundingClientRect().height, (h0, dy) => { $('bottom').style.height = clamp(h0 - dy, 100, window.innerHeight * 0.7) + 'px'; });

	/* ── 뷰 배치 — 섹션(뷰)의 제목줄을 끌어 왼쪽·오른쪽 사이드바·아래 패널 어디로든 옮긴다(2026-09-11 지시) ──
	   컨테이너: left/right(위아래로 쌓임) · bottom(옆으로 나란히). 옮긴 뒤 컨테이너마다 섹션 사이 손잡이를 다시 깔고, 배치는 localStorage 에 남긴다.
	   웹뷰 iframe 은 DOM 을 옮기면 다시 로드된다 — 뷰가 'ready' 를 다시 보내면 호스트가 모델을 다시 그리므로 상태는 돌아온다. */
	const CONTAINERS = { left: $('sideLeft'), right: $('sideRight'), bottom: $('bottomBody') };
	const secsOf = (c) => Array.from(c.querySelectorAll(':scope > .sec'));
	/* 섹션 사이 손잡이 — 열린 섹션들에 px 크기를 주고(마지막 열린 섹션만 flex 로 남겨 나머지를 채움) 앞·뒤를 주고받는다. dir 'h' = 높이(사이드바), 'v' = 폭(아래 패널) */
	function wireSecSashes(c, dir) {
		c.querySelectorAll(':scope > .sash').forEach((s) => s.remove());
		const secs = secsOf(c);
		const size = (x) => dir === 'h' ? x.getBoundingClientRect().height : x.getBoundingClientRect().width;
		secs.forEach((sec, i) => {
			if (i === secs.length - 1) return;
			const s = el('div', 'sash ' + dir); s.title = dir === 'h' ? '드래그로 높이 조절' : '드래그로 폭 조절';
			sec.after(s);
			sash(s, dir, () => {
				const open = secs.filter((x) => x.classList.contains('open'));
				const sizes = new Map(open.map((x) => [x, size(x)]));
				open.forEach((x, k) => { x.style.flex = k === open.length - 1 ? '1 1 auto' : '0 0 ' + sizes.get(x) + 'px'; });
				const prev = open.filter((x) => secs.indexOf(x) <= i).pop();
				const next = open.find((x) => secs.indexOf(x) > i);
				return { prev, next, sp: prev ? sizes.get(prev) : 0, sn: next ? sizes.get(next) : 0, lastOpen: open[open.length - 1] };
			}, (ctx, d0) => {
				if (!ctx.prev || !ctx.next) return;
				const d = clamp(d0, -(ctx.sp - 120), ctx.sn - 120);   // .sec.open 의 최소 크기 120 과 맞춘다
				ctx.prev.style.flex = '0 0 ' + (ctx.sp + d) + 'px';
				if (ctx.next !== ctx.lastOpen) ctx.next.style.flex = '0 0 ' + (ctx.sn - d) + 'px';
			});
		});
	}
	function relayout() {
		wireSecSashes(CONTAINERS.left, 'h'); wireSecSashes(CONTAINERS.right, 'h'); wireSecSashes(CONTAINERS.bottom, 'v');
		const dragging = document.body.classList.contains('secdrag');
		$('bottom').hidden = dragging ? false : (!secsOf(CONTAINERS.bottom).length || $('bottom').dataset.userHidden === '1');
		const bb = document.querySelector('.activity .act[data-bottom]'); if (bb) bb.classList.toggle('on', !$('bottom').hidden && secsOf(CONTAINERS.bottom).length > 0);
		/* 빈 사이드바는 숨겨서 그 자리를 편집기·디자인뷰가 쓴다(우측 상단 빈 공간과 합침 — 2026-09-11 지시). 끌기 중엔 놓을 수 있게 보인다 */
		['left', 'right'].forEach((k) => {
			const c = CONTAINERS[k]; const empty = secsOf(c).length === 0; c.classList.toggle('none', empty);
			const wasHidden = c.hidden; const w = wasHidden ? 0 : c.getBoundingClientRect().width;
			c.hidden = dragging ? false : (empty || c.dataset.userHidden === '1');
			if (k === 'right') $('sashRight').hidden = c.hidden;
			const ab = document.querySelector('.activity .act[data-side="' + k + '"]'); if (ab) ab.classList.toggle('on', !c.hidden);
			if (k === 'right' && c.hidden && !wasHidden && w && !$('designPane').hidden) $('designPane').style.width = clamp($('designPane').getBoundingClientRect().width + w, 240, designMaxW()) + 'px';   // 비운 오른쪽 폭은 디자인뷰가 가져간다
		});
		fitDesign();
		layoutMonaco();
	}
	let dragSec = null;
	document.querySelectorAll('.sec').forEach((sec) => {
		const h = sec.querySelector('.sec-h'); h.draggable = true; h.title = '클릭 = 접기/펴기 · 끌기 = 다른 사이드바나 아래 패널로 옮기기';
		h.addEventListener('dragstart', (e) => {
			dragSec = sec; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', 'sec:' + sec.dataset.sec); } catch (err) { }
			document.body.classList.add('secdrag'); relayout();   // 끌기 중엔 아래 패널·빈 사이드바도 놓을 수 있게 보인다
		});
		h.addEventListener('dragend', () => {
			dragSec = null; document.body.classList.remove('secdrag'); clearSecDrop();
			relayout(); saveLayout();
		});
	});
	function clearSecDrop() { document.querySelectorAll('.drop-before, .drop-after, .drop-into').forEach((x) => x.classList.remove('drop-before', 'drop-after', 'drop-into')); }
	for (const [k, c] of Object.entries(CONTAINERS)) {
		const horizontal = k === 'bottom';
		c.addEventListener('dragover', (e) => {
			if (!dragSec) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; clearSecDrop();
			const target = e.target.closest ? e.target.closest('.sec') : null;
			if (target && target !== dragSec && target.parentElement === c) {
				const r = target.getBoundingClientRect();
				const before = horizontal ? e.clientX < r.left + r.width / 2 : e.clientY < r.top + r.height / 2;
				target.classList.add(before ? 'drop-before' : 'drop-after');
			} else c.classList.add('drop-into');
		});
		c.addEventListener('dragleave', (e) => { if (!c.contains(e.relatedTarget)) clearSecDrop(); });
		c.addEventListener('drop', (e) => {
			if (!dragSec) return; e.preventDefault();
			const target = e.target.closest ? e.target.closest('.sec') : null;
			const before = !!(target && target.classList.contains('drop-before'));
			clearSecDrop();
			const from = dragSec.parentElement;
			if (target && target !== dragSec && target.parentElement === c) { if (before) target.before(dragSec); else target.after(dragSec); }
			else if (dragSec.parentElement !== c) c.appendChild(dragSec);
			secsOf(c).forEach((x) => { x.style.flex = ''; }); if (from !== c) secsOf(from).forEach((x) => { x.style.flex = ''; });   // 새 배치는 균등에서 시작
			dragSec.classList.add('open');
			const moved = dragSec; dragSec = null; document.body.classList.remove('secdrag');
			if (k !== 'bottom') delete c.dataset.userHidden;   // 뷰를 놓은 사이드바는 다시 보인다
			relayout(); saveLayout();
			host.setStatusBarMessage('뷰 이동: ' + moved.querySelector('.sec-h').textContent.replace(/[▾▸]\s*/g, '').trim() + ' → ' + ({ left: '왼쪽', right: '오른쪽', bottom: '아래 패널' })[k], 2500);
		});
	}
	const bottomBtn = document.querySelector('.activity .act[data-bottom]');
	if (bottomBtn) bottomBtn.onclick = () => {
		if (!secsOf(CONTAINERS.bottom).length) { host.setStatusBarMessage('아래 패널에 뷰가 없습니다 — 뷰 제목줄을 아래로 끌어 놓으세요', 3000); return; }
		const b = $('bottom');
		b.dataset.userHidden = b.hidden ? '' : '1';   // 접은 상태를 남긴다 — relayout 이 이 값을 본다
		relayout(); saveLayout();
	};
	function saveLayout() {
		try {
			const secs = {}; document.querySelectorAll('.sec').forEach((s) => { secs[s.dataset.sec] = { open: s.classList.contains('open'), flex: s.style.flex || '' }; });
			const order = {}; for (const [k, c] of Object.entries(CONTAINERS)) order[k] = secsOf(c).map((s) => s.dataset.sec);
			const hide = { left: $('sideLeft').dataset.userHidden === '1', right: $('sideRight').dataset.userHidden === '1', bottom: $('bottom').dataset.userHidden === '1' };   // 접어 둔 자리(2026-09-18 지시)
			localStorage.setItem(LAYOUT_KEY, JSON.stringify({ left: $('sideLeft').style.width, right: $('sideRight').style.width, design: $('designPane').style.width, panel: $('panel').style.height, bottom: $('bottom').style.height, secs, order, hide }));
		} catch (e) { }
	}
	(function restoreLayout() {
		let L = null; try { L = JSON.parse(localStorage.getItem(LAYOUT_KEY) || 'null'); } catch (e) { }
		if (!L) L = fitDefaultLayout(DEFAULTS.layout);   // 처음 여는 사람 — 기본 배치를 이 창 크기에 맞춰 쓴다
		if (L) {
			if (L.left) $('sideLeft').style.width = L.left;
			if (L.right) $('sideRight').style.width = L.right;
			if (L.design) $('designPane').style.width = L.design;
			if (L.panel) $('panel').style.height = L.panel;
			if (L.bottom) $('bottom').style.height = L.bottom;
			if (L.order) for (const [k, ids] of Object.entries(L.order)) { const c = CONTAINERS[k]; if (!c) continue; for (const id of ids) { const s = document.querySelector('.sec[data-sec="' + id + '"]'); if (s) c.appendChild(s); } }
			document.querySelectorAll('.sec').forEach((s) => { const v = L.secs && L.secs[s.dataset.sec]; if (!v) return; s.classList.toggle('open', v.open !== false); s.style.flex = v.flex || ''; });
			if (L.hide) {   // 접어 둔 사이드바·아래 패널을 그대로 연다(relayout 이 이 값을 읽는다)
				$('sideLeft').dataset.userHidden = L.hide.left ? '1' : '';
				$('sideRight').dataset.userHidden = L.hide.right ? '1' : '';
				$('bottom').dataset.userHidden = L.hide.bottom ? '1' : '';
			}
		}
		relayout();
	})();

	/* ── 폰용 가벼운 편집기(textarea) ───────────────────────────────────────────
	   일부 모바일 자판에서 **Monaco 가 입력을 아예 못 받는다**(2026-09-17 실측: 셸을 다 걷어낸 순수 Monaco 페이지에서도
	   자판은 뜨지만 글자가 안 들어갔다). 폰에서 코드를 고칠 수 있게, 그럴 때 쓰는 맨 textarea 편집기를 둔다.
	   문서의 단일 소스는 여전히 Monaco 모델이다 — textarea 는 모델을 보여 주고, 고치면 모델에 되돌려 넣는다.
	   그래야 저장·디자인뷰·속성·데이터셋 같은 나머지가 종전 그대로 움직인다.
	     ?editor=plain  폰이 아니어도 강제로 쓴다(시험용)
	     ?editor=monaco 폰에서도 Monaco 를 쓴다
	   기본값은 **폰이면 textarea**(모바일에서 Monaco 가 못 쓰는 기기가 있어서 안전한 쪽으로 둔다). */
	const plain = (function () {
		const pick = (new URLSearchParams(location.search).get('editor') || '').toLowerCase();
		let ta = null, doc = null, applying = false, timer = null, curTimer = null, pending = -1;
		/* ── 폰 편집기의 자동완성 ────────────────────────────────────────────────
		   Monaco 를 안 쓰므로 IntelliSense 도 같이 사라진다 — MOCA 의 값어치가 거기 있으니 그대로 살린다.
		   확장의 제공자(vscode.__providers.completion)를 **그대로** 부르고(카탈로그가 단일 소스),
		   결과는 편집기 아래쪽 한 줄에 칩으로 늘어놓는다 — 폰 자판의 추천 줄과 같은 자리라 손가락이 닿기 쉽다.
		   목록 UI 를 새로 만들지 않는 이유: 폰에서 뜨는 목록은 자판에 가리고 스크롤이 어렵다. */
		let sugBox = null, sugTimer = null, sugItems = [];
		const WORD = /[\w$.:\-]*$/;
		function hideSuggest() { if (sugBox) sugBox.hidden = true; sugItems = []; }
		/* ${1:foo} 같은 자리표시자를 사람이 읽을 값으로 풀고, 커서가 갈 자리를 함께 돌려준다 */
		function expand(text) {
			let caret = -1;
			const out = String(text == null ? '' : text).replace(/\$\{(\d+):([^}]*)\}|\$\{(\d+)\}|\$(\d+)/g, (all, n1, val, n2, n3) => {
				const n = n1 || n2 || n3;
				const v = val || '';
				if (caret < 0 && n !== '0') caret = -2;   // 첫 자리표시자 — 아래에서 위치를 잡는다
				return v;
			});
			if (caret === -2) {
				const m = /\$\{(\d+):([^}]*)\}|\$\{(\d+)\}|\$(\d+)/.exec(String(text));
				caret = m ? String(text).slice(0, m.index).replace(/\$\{\d+:([^}]*)\}|\$\{\d+\}|\$\d+/g, '$1').length : -1;
			}
			return { text: out, caret: caret };
		}
		function applyItem(it) {
			if (!ta || !doc) return;
			const v = ta.value, off = ta.selectionStart;
			const label = typeof it.label === 'string' ? it.label : (it.label && it.label.label) || '';
			const raw = it.insertText && it.insertText.value != null ? it.insertText.value : (it.insertText || label);
			const ex = expand(raw);
			let start = off, end = off;
			if (it.range && doc) { try { start = doc.offsetAt(it.range.start); end = doc.offsetAt(it.range.end); } catch (e) { /* 범위가 어긋나면 낱말로 */ } }
			if (start === end) { const w = WORD.exec(v.slice(0, off)); start = off - (w ? w[0].length : 0); }
			ta.value = v.slice(0, start) + ex.text + v.slice(end);
			const caret = start + (ex.caret >= 0 ? ex.caret : ex.text.length);
			ta.selectionStart = ta.selectionEnd = caret;
			ta.focus();
			ta.dispatchEvent(new Event('input', { bubbles: true }));
			updateMark();
			setTimeout(suggestNow, 60);   // 이어지는 후보(속성 → 값)를 바로 보여 준다
		}
		function suggestNow() {
			if (!ta || ta.hidden || !doc || document.activeElement !== ta) { hideSuggest(); return; }
			const provs = (vscode.__providers && vscode.__providers.completion) || [];
			if (!provs.length) { hideSuggest(); return; }
			flush();
			const off = Math.min(ta.selectionStart || 0, doc.model.getValue().length);
			let pos; try { pos = doc.positionAt(off); } catch (e) { hideSuggest(); return; }
			let items = [];
			for (const p of provs) {
				try { const r = p.provider.provideCompletionItems(doc, pos); items = items.concat((r && r.items) || r || []); }
				catch (e) { /* 한 제공자가 실패해도 나머지는 보여 준다 */ }
			}
			const w = (WORD.exec(ta.value.slice(0, off)) || [''])[0].toLowerCase();
			const lbl = (it) => typeof it.label === 'string' ? it.label : (it.label && it.label.label) || '';
			if (w) items = items.filter((it) => (it.filterText || lbl(it)).toLowerCase().indexOf(w) >= 0);
			items = items.slice(0, 30);
			sugItems = items;
			if (!sugBox) { sugBox = el('div', 'plain-suggest'); ta.parentNode.appendChild(sugBox); }
			sugBox.innerHTML = '';
			if (!items.length) { sugBox.hidden = true; return; }
			for (const it of items) {
				const chip = el('button', 'sug', lbl(it));
				chip.type = 'button'; chip.title = it.detail || '';
				chip.addEventListener('mousedown', (e) => e.preventDefault());   // 칩을 눌러도 편집기 포커스를 잃지 않게
				chip.onclick = () => applyItem(it);
				sugBox.appendChild(chip);
			}
			const x = el('button', 'sug close', '✕'); x.type = 'button'; x.onclick = hideSuggest; sugBox.appendChild(x);
			sugBox.hidden = false;
			sugBox.scrollLeft = 0;
			liftSuggest();
		}
		/* 자판이 가린 만큼 칩 줄을 올린다 — viewport 의 interactive-widget=resizes-content 를 모르는 브라우저 대비.
		   **transform 으로** 올린다: bottom 을 주면 top 과 겹쳐 칩 줄이 편집기 높이만큼 늘어난다(실사고). */
		function liftSuggest() {
			if (!sugBox || sugBox.hidden) return;
			const vv = window.visualViewport;
			const covered = vv ? Math.max(0, Math.round(window.innerHeight - (vv.offsetTop + vv.height))) : 0;
			sugBox.style.transform = covered ? 'translateY(-' + covered + 'px)' : '';
		}
		if (window.visualViewport) {
			window.visualViewport.addEventListener('resize', liftSuggest);
			window.visualViewport.addEventListener('scroll', liftSuggest);
		}
		const suggestSoon = () => { clearTimeout(sugTimer); sugTimer = setTimeout(suggestNow, 150); };

		/* 지금 커서가 있는 줄을 띠로 표시한다 — textarea 는 Monaco 처럼 장식을 못 달고, 포커스가 없으면
		   선택 영역도 안 보인다. 그래서 디자인뷰에서 컴포넌트를 골라 소스로 와도 "어디인지" 알 수 없었다(2026-09-17 실측).
		   글자를 가리지 않게 편집기 뒤에 깔고, 스크롤·커서 이동을 따라다닌다. */
		let mark = null;
		function updateMark() {
			if (!ta || ta.hidden) { if (mark) mark.hidden = true; return; }
			if (!mark) { mark = el('div', 'plain-mark'); ta.parentNode.insertBefore(mark, ta); }
			const h = ta.clientHeight;
			if (!h) { mark.hidden = true; return; }
			const cs = getComputedStyle(ta);
			const lh = parseFloat(cs.lineHeight) || 20, padT = parseFloat(cs.paddingTop) || 0;
			const line = ta.value.slice(0, ta.selectionStart || 0).split('\n').length - 1;
			const top = ta.offsetTop + padT + line * lh - ta.scrollTop;
			mark.hidden = (top < ta.offsetTop - lh || top > ta.offsetTop + h);
			mark.style.top = top + 'px';
			mark.style.height = lh + 'px';
		}
		/* 기억해 둔 자리로 스크롤 — 편집기가 화면에 보일 때만 먹는다(높이가 0이면 그대로 두고 다음 기회에) */
		function scrollToPending() {
			if (!ta || ta.hidden || pending < 0) return;
			const h = ta.clientHeight;
			if (!h) return;   // 지금은 화면에 없다(다른 탭) — 소스 탭으로 오면 다시 부른다
			const lh = parseFloat(getComputedStyle(ta).lineHeight) || 20;
			const line = ta.value.slice(0, pending).split('\n').length - 1;
			const want = Math.max(0, line * lh - h / 3);
			if (line * lh < ta.scrollTop || line * lh > ta.scrollTop + h - lh * 2) ta.scrollTop = want;
			pending = -1;
			updateMark();
		}
		const wanted = () => pick === 'plain' || (pick !== 'monaco' && isMobile());
		/* 모델에 즉시 반영 — 저장 직전에도 부른다(모아 두었던 글자가 빠진 채 저장되면 안 된다) */
		function flush() {
			clearTimeout(timer); timer = null;
			if (!ta || !doc || applying || ta.value === doc.model.getValue()) return;
			applying = true;
			try { doc.model.setValue(ta.value); } finally { applying = false; }
		}
		/* textarea 의 커서 위치를 문서 offset 으로 보고 뷰들에 알린다. Monaco 쪽 커서도 같이 옮겨 둔다
		   (팔레트 더블클릭 삽입처럼 편집기 커서를 쓰는 기능이 폰에서도 맞는 자리에 넣도록) */
		function cursorNow() {
			if (!ta || ta.hidden || !doc) return;
			flush();
			const off = Math.min(ta.selectionStart || 0, doc.model.getValue().length);
			try { monacoEditor.setPosition(doc.model.getPositionAt(off)); } catch (e) { /* 모델이 막 바뀐 중이면 건너뛴다 */ }
			updateMark();
			syncAt(doc, off);
		}
		function ensure() {
			if (ta) return ta;
			ta = el('textarea', 'plain-editor');
			ta.spellcheck = false; ta.autocapitalize = 'off'; ta.autocomplete = 'off'; ta.setAttribute('autocorrect', 'off');
			ta.addEventListener('input', () => {
				if (!doc || applying) return;
				clearTimeout(timer);
				timer = setTimeout(() => {   // 모델 반영은 조금 모아서 — 글자마다 전체를 다시 넣으면 폰이 버겁다
					if (!doc) return;
					applying = true;
					try { doc.model.setValue(ta.value); } finally { applying = false; }
				}, 250);
			});
			ta.addEventListener('blur', flush);
			/* 탭 키는 포커스를 옮기지 말고 탭 문자를 넣는다(코드 편집기다). Shift+Tab 은 줄 앞 탭 하나를 지운다 */
			ta.addEventListener('keydown', (e) => {
				if (e.key !== 'Tab') return;
				e.preventDefault();
				const s = ta.selectionStart, t = ta.selectionEnd, v = ta.value;
				if (e.shiftKey) {
					const ls = v.lastIndexOf('\n', s - 1) + 1;
					if (v[ls] === '\t') { ta.value = v.slice(0, ls) + v.slice(ls + 1); ta.selectionStart = ta.selectionEnd = Math.max(ls, s - 1); }
				} else {
					ta.value = v.slice(0, s) + '\t' + v.slice(t);
					ta.selectionStart = ta.selectionEnd = s + 1;
				}
				ta.dispatchEvent(new Event('input', { bubbles: true }));
			});
			/* 커서를 옮기면 그 자리의 컴포넌트를 뷰들이 따라온다 — Monaco 의 커서 동기화와 같은 길(syncAt) */
			const cursor = () => { clearTimeout(curTimer); curTimer = setTimeout(cursorNow, 200); suggestSoon(); };
			['click', 'keyup', 'select'].forEach((n) => ta.addEventListener(n, cursor));
			ta.addEventListener('scroll', updateMark);
			ta.addEventListener('input', () => { updateMark(); suggestSoon(); });
			ta.addEventListener('blur', hideSuggest);
			document.querySelector('.editor-wrap').appendChild(ta);
			$('studio').classList.add('plain');   // Monaco 를 감추고 배경은 편집기 칸이 맡는다(줄 표시 띠가 보이게)
			return ta;
		}
		return {
			get on() { return wanted(); },
			flush: flush,
			syncCursor: cursorNow,
			show(d) {
				if (!wanted()) { if (ta) { ta.hidden = true; if (mark) mark.hidden = true; } $('studio').classList.remove('plain'); return; }
				if (!d) { if (ta) { ta.hidden = true; ta.value = ''; } doc = null; return; }
				doc = d; ensure();
				ta.hidden = false;
				applying = true; try { ta.value = d.model.getValue(); } finally { applying = false; }
				updateMark();
			},
			/* 디자인뷰·Outline 이 고른 자리로 커서를 옮기고 그 줄이 보이게 스크롤한다.
			   포커스는 주지 않는다 — 디자인 탭을 보는 중에 자판이 튀어나오면 화면을 다 가린다. 소스 탭으로 가면 거기 커서가 있다. */
			goto(d, off) {
				if (!ta || ta.hidden || !wanted() || d !== doc || !(off >= 0)) return;
				flush();
				const v = ta.value, at = Math.min(off, v.length);
				ta.selectionStart = ta.selectionEnd = at;
				pending = at;
				scrollToPending();
				updateMark();
			},
			/* 소스 탭으로 돌아왔을 때 미뤄 둔 스크롤을 적용한다 — 폰에서는 디자인 탭을 보는 동안 편집기가 화면에서 빠져 있어
			   그때 scrollTop 을 줘도 먹지 않는다(높이가 0이다). 그래서 자리만 기억해 두고 보일 때 옮긴다(실사고). */
			applyPending: scrollToPending,
			/* 모델이 밖에서 바뀌면(저장·속성 뷰 편집 등) 화면도 맞춘다 */
			sync(d) {
				if (!ta || ta.hidden || !doc || d !== doc || applying) return;
				const v = doc.model.getValue();
				if (ta.value !== v) { applying = true; try { ta.value = v; } finally { applying = false; } }
			}
		};
	})();

	/* ── 작업하던 페이지 기억(2026-09-17 지시) ───────────────────────
	   열려 있던 탭과 보고 있던 파일을 적어 두었다가, 다음에 그 프로젝트를 열면 그대로 되살린다.
	   프로젝트가 바뀌면 다른 파일 목록이므로 작업 공간 이름을 열쇠로 같이 적는다. */
	const DOCS_KEY = 'moca.studio.docs';
	let swapping = false;   // 작업 공간을 바꾸는 중(탭을 다 닫는다) — 그 사이의 빈 목록을 기억하면 안 된다
	const wsKey = () => ws.kind + ':' + ws.name;
	function rememberDocs() {
		if (restoring || swapping || !ws.kind) return;
		try {
			localStorage.setItem(DOCS_KEY, JSON.stringify({
				key: wsKey(),
				open: tabsOrder.map((d) => d.file && d.file.path).filter(Boolean),
				active: activeDoc && activeDoc.file ? activeDoc.file.path : '',
			}));
		} catch (e) { }
	}
	/* 기억해 둔 탭을 되살린다 — 같은 프로젝트일 때만. 연 것이 있으면 true */
	async function restoreDocs() {
		let v = null; try { v = JSON.parse(localStorage.getItem(DOCS_KEY) || 'null'); } catch (e) { }
		if (!v || v.key !== wsKey() || !Array.isArray(v.open) || !v.open.length) return false;
		/* 기본으로 열려 있던 파일(샘플의 첫 화면) 중 기억에 없는 것은 조용히 닫는다 — 아직 고칠 것이 없어 물을 필요가 없다 */
		for (const d of Array.from(docs.values())) {
			if (d.file && v.open.indexOf(d.file.path) >= 0) continue;
			tabsOrder = tabsOrder.filter((x) => x !== d); docs.delete(d.uri.toString());
			if (activeDoc === d) activeDoc = null;
			d.isClosed = true; em.closeDoc.fire(d); d.model.dispose();
		}
		let active = null, opened = 0;
		for (const path of v.open) {
			const f = ws.files.get(path);
			if (!f || !isTextFile(f.name)) continue;   // 지워졌거나 열 수 없는 파일은 건너뛴다
			let doc; try { doc = await openFile(f, false); } catch (e) { continue; }
			if (!tabsOrder.includes(doc)) tabsOrder.push(doc);
			if (path === v.active) active = doc;
			opened++;
		}
		if (!opened) { renderTabs(); return false; }
		showDoc(active || tabsOrder[tabsOrder.length - 1]);
		return true;
	}

	/* ── 탭·문서 열기 ──────────────────────────────────────────── */
	function fsPathOf(f) { return ws.root + f.path; }
	async function openFile(f, activate) {
		if (f.content == null) {
			try { f.content = await f.load(); } catch (e) { toast('error', '파일을 읽지 못했습니다: ' + f.path + ' — ' + (e && e.message)); throw e; }
		}
		const fsPath = fsPathOf(f);
		const key = vscode.Uri.file(fsPath).toString();
		let doc = docs.get(key);
		if (!doc) { doc = new TextDocument(fsPath, f.content); doc.file = f; docs.set(key, doc); em.openDoc.fire(doc); }
		if (activate !== false) { showDoc(doc); if (isMobile()) setMTab('source'); }   // 폰에서는 파일을 열면 소스 탭으로 (디자인뷰 선택 동기화의 showDoc 은 탭을 안 바꾼다)
		return doc;
	}
	function showDoc(doc) {
		if (!tabsOrder.includes(doc)) tabsOrder.push(doc);
		if (activeDoc === doc) { renderTabs(); return; }
		activeDoc = doc;
		curDeco = null;   // 장식 컬렉션은 모델에 매여 있다 — 문서를 바꾸면 새로 만든다
		$('editorEmpty').hidden = true;
		monacoEditor.setModel(doc.model);
		plain.show(doc);
		renderTabs(); renderCrumb();
		em.activeEditor.fire(editorOf(doc));
		syncSelection();
		highlightExplorer();
		if (activeDoc) revealInExplorer(activeDoc.file.path);
		rememberDocs();
	}
	function closeDoc(doc) {
		if (doc.isDirty && !confirm(doc.file.name + ' 의 변경을 버릴까요?')) return;
		tabsOrder = tabsOrder.filter((d) => d !== doc);
		docs.delete(doc.uri.toString());
		doc.isClosed = true;
		em.closeDoc.fire(doc);
		if (activeDoc === doc) {
			activeDoc = null;
			const next = tabsOrder[tabsOrder.length - 1];
			if (next) showDoc(next); else { monacoEditor.setModel(null); plain.show(null); $('editorEmpty').hidden = false; renderTabs(); renderCrumb(); em.activeEditor.fire(undefined); }
		} else renderTabs();
		doc.model.dispose();
		rememberDocs();
	}
	function renderTabs() {
		renderSaveButtons();
		const bar = $('tabs'); bar.innerHTML = '';
		for (const doc of tabsOrder) {
			const t = el('span', 'tab' + (doc === activeDoc ? ' on' : '') + (doc.isDirty ? ' dirty' : ''));
			t.appendChild(el('span', null, doc.file.name));
			const x = el('span', 'x'); x.title = '닫기'; x.onclick = (e) => { e.stopPropagation(); closeDoc(doc); };
			t.appendChild(x);
			t.onclick = () => showDoc(doc);
			t.title = doc.fileName;
			bar.appendChild(t);
		}
		$('stFile').textContent = activeDoc ? activeDoc.file.path + (activeDoc.isDirty ? ' ●' : '') : '';
	}
	function renderCrumb() { $('crumb').textContent = activeDoc ? activeDoc.file.path.split('/').join(' › ') : ''; }


	/* ── 새 파일 만들기(2026-09-17 지시) — 경로 · 템플릿 · 파일명 ────────────────────
	   템플릿은 두 갈래다: ① 작업 공간(또는 번들)의 ui/templates/*.html — 저장소가 정한 업무 화면 템플릿이 단일 소스다
	   ② 레이아웃 골격 — 확장의 「새 화면 만들기」와 같은 scaffold.generate 로 만든다(새 관례를 만들지 않는다).
	   만든 파일은 메모리에 넣고 편집기에 열어 **고친 상태(●)** 로 둔다 — 저장(Ctrl+S)이 로컬 폴더면 파일로,
	   GitHub 면 커밋으로 실제로 만든다(신규 파일은 sha 가 없어 PUT 이 생성이 된다). */
	const TEMPLATE_DIR = /(^|\/)ui\/templates\/[^/]+\.html$/i;
	function templateChoices() {
		const out = [];
		for (const [p, f] of ws.files) if (TEMPLATE_DIR.test(p)) out.push({ id: 'ws:' + p, label: f.name.replace(/\.html$/i, ''), desc: '템플릿 · ' + p, get: () => (f.content != null ? Promise.resolve(f.content) : f.load()) });
		if (!out.length) for (const [n, text] of Object.entries(M.TEMPLATES || {})) out.push({ id: 'bundle:' + n, label: n.replace(/\.html$/i, ''), desc: '템플릿 · 번들', get: () => Promise.resolve(text) });
		const sc = M.scaffold;
		if (sc) for (const [k, p] of Object.entries(sc.PRESETS)) out.push({ id: 'layout:' + k, label: p.label, desc: '레이아웃 골격', tree: p.tree });
		return out;
	}
	/* 템플릿 본문의 자리표시자를 화면 id 로 바꾼다 — tools/newpage.js 와 같은 규칙(쿼리 id 먼저, 그 다음 화면명) */
	function fillTemplate(text, id) {
		return String(text)
			.split('select[화면명]List').join('select' + id + 'List')
			.split('select[화면명]Period').join('select' + id + 'Period')
			.split('save[화면명]').join('save' + id)
			.split('[화면명]').join(id);
	}
	const dirsOf = () => {
		const set = new Set();
		for (const p of ws.files.keys()) { const i = p.lastIndexOf('/'); if (i > 0) set.add(p.slice(0, i)); }
		return Array.from(set).sort();
	};
	async function newFile() {
		if (!ws.files.size) { toast('warn', 'GitHub 저장소·로컬 폴더·샘플 중 하나를 먼저 여세요.'); return; }
		const dirs = dirsOf();
		/* 경로 기본값: ① 탐색기에서 고른 폴더 ② 열려 있는 파일의 폴더 ③ ui/page ④ 아무거나 */
		const pages = pickedDir || (activeDoc ? activeDoc.file.path.replace(/\/[^/]*$/, '') : '') || dirs.find((d) => /\/ui\/page$/.test(d)) || dirs[0] || '';
		const tpls = templateChoices();
		/* 접두어 — 그 폴더에 이미 있는 이름에서 뽑고(실제로 쓰는 것), 표준 접두어를 뒤에 더한다(CLAUDE.md 3절) */
		const inDir = (p) => !pages || p.indexOf(pages + '/') === 0;
		const seen = new Set();
		for (const p of ws.files.keys()) {
			if (!inDir(p)) continue;
			const m = /^([A-Z]{2,4})\d/.exec(p.slice(p.lastIndexOf('/') + 1));
			if (m) seen.add(m[1]);
		}
		for (const p of ['SAM', 'TPL', 'COM', 'SYS', 'ADM', 'PG']) seen.add(p);
		const prefixes = Array.from(seen);
		/* 번호 — 그 폴더의 같은 접두어 중 가장 큰 번호 다음. 자릿수는 그대로 따라간다(TPL077 → 078) */
		const nextNo = (pre) => {
			let max = 0, width = 4;
			const re = new RegExp('^' + pre + '(\\d+)', 'i');
			for (const p of ws.files.keys()) {
				if (!inDir(p)) continue;
				const m = re.exec(p.slice(p.lastIndexOf('/') + 1));
				if (m && Number(m[1]) >= max) { max = Number(m[1]); width = m[1].length; }
			}
			return max ? String(max + 1).padStart(width, '0') : '1000';
		};
		const v = await dialogForm([
			{ key: 'dir', label: '경로', value: pages, options: dirs, free: true, placeHolder: 'system/demo/ui/page' },
			{ key: 'tpl', label: '템플릿', value: tpls[0] && tpls[0].id, options: tpls.map((t) => ({ value: t.id, label: t.label + ' — ' + t.desc })) },
			{ key: 'name', label: '파일명', required: true, parts: [
				{ label: '접두어', options: prefixes, value: prefixes[0], flex: '0 0 auto', onChange: (els) => { els[1].value = nextNo(els[0].value); } },
				{ label: '번호', value: nextNo(prefixes[0]), placeHolder: '번호', flex: '1 1 auto' },
				{ label: '확장자', options: ['.html', '.js'], flex: '0 0 auto' }
			] }
		], {
			title: '새 화면 만들기',
			detail: '고른 템플릿으로 파일을 만들어 편집기에 엽니다. 저장(Ctrl+S)해야 실제로 만들어집니다.',
			validate: (val) => {
				const dir = String(val.dir || '').replace(/^\/+|\/+$/g, '');
				let name = String(val.name || '').trim();
				if (!name) return '파일명을 입력하세요.';
				if (!/\.(html?|jsp)$/i.test(name)) name += '.html';
				if (!/^[A-Za-z0-9가-힣_][A-Za-z0-9가-힣_.-]*$/.test(name)) return '파일명에 쓸 수 없는 글자가 있습니다.';
				if (ws.files.has(dir ? dir + '/' + name : name)) return '같은 이름의 파일이 이미 있습니다.';
				return null;
			}
		});
		if (!v) return;
		const dir = String(v.dir || '').replace(/^\/+|\/+$/g, '');
		let name = String(v.name || '').trim(); if (!/\.(html?|jsp)$/i.test(name)) name += '.html';
		const path = dir ? dir + '/' + name : name;
		const stem = name.replace(/\.[^.]+$/, '');
		const tpl = tpls.find((t) => t.id === v.tpl) || tpls[0];
		let text = '';
		try {
			if (tpl && tpl.tree) text = M.scaffold.generate(tpl.tree, { name: stem, title: stem, project: (/system\/([^/]+)\//.exec(path) || [])[1] || 'demo' });
			else if (tpl) text = fillTemplate(await tpl.get(), stem);
		} catch (e) { toast('error', '템플릿을 읽지 못했습니다 — ' + (e && e.message)); return; }
		const file = { path, name, content: text, load: async () => text };
		ws.files.set(path, file);
		renderExplorer();
		const doc = await openFile(file, true);
		doc.isDirty = true; renderTabs();   // 아직 저장 전 — 탭에 ● 가 뜬다
		markChanged(path, { isNew: true });
		toast('info', '새 화면: ' + path + ' — 저장(Ctrl+S)하면 ' + (ws.kind === 'local' ? '폴더에 파일로' : ws.kind === 'github' ? 'GitHub 에 커밋으로' : '내려받기로') + ' 만들어집니다.');
	}

	/* ── 새 화면(AI) — CLI 의 /newpage 를 스튜디오에서 (2026-09-18 지시) ────────────────────────
	   부모 메뉴·화면명·템플릿·설계서(내 PC 파일 또는 보관함 이력)를 받아
	     ① 메뉴 ID·화면 ID 를 규칙으로 정하고(newpageModel — tools/newpage.js 와 **같은 모듈**)
	     ② 템플릿을 채운 화면 ③ 메뉴 SQL 행 ④ 매퍼 뼈대를 만든 뒤,
	     ⑤ AI 에게 설계서대로 화면 내용을 채우게 한다(규칙·카탈로그 요약을 프롬프트에 같이 보낸다 — 스튜디오에는 MCP 가 없다).
	   만든 것은 **편집기에 열어 ● 로 둔다** — 저장(Ctrl+S)해야 파일·커밋이 된다(사람이 먼저 본다).
	   모델 두 갈래: Sonnet 5 는 서버 중계(/studio/ai/newpage.do)로, Qwen 은 이 PC 의 Ollama 로 브라우저가 직접 부른다.
	   ★ 키는 서버에만 둔다 — 이 파일(정적 js)에 API 키를 넣지 않는다(CLAUDE.md 0절). */
	const AI_KEY = 'moca.studio.ai';
	/* agent* — 「MOCA 에이전트」를 골랐을 때 쓰는 값(서버 주소·출입증). **저장소 경로는 받지 않는다** —
	   에이전트가 연 저장소가 곧 답이다. 브라우저의 작업 공간(GitHub·로컬 폴더)은 에이전트가 볼 수 없다. */
	const AI_DEFAULTS = { model: 'sonnet', ollama: 'http://localhost:11434', qwenModel: 'qwen3:27b', relay: '', designSrc: 'file', steps: null, agent: 'http://localhost:8090', agentToken: '' };
	function aiCfg() { try { return Object.assign({}, AI_DEFAULTS, JSON.parse(localStorage.getItem(AI_KEY) || '{}')); } catch (e) { return Object.assign({}, AI_DEFAULTS); } }
	function saveAiCfg(v) { try { localStorage.setItem(AI_KEY, JSON.stringify(v)); } catch (e) { } }

	/**
	 * 연결 링크 — 에이전트 시작기(start-agent.js)가 찍어 주는 「…/studio/index.html#agent=주소&token=출입증」.
	 * 다른 기기에서 그 링크로 열면 주소·출입증을 저장하고 주소창에서 지운다(2026-09-23).
	 *
	 * 왜 # 뒤인가 — 해시는 서버로 가지 않아 접근 로그·리퍼러에 출입증이 남지 않는다.
	 * 왜 소스에 박지 않나 — 출입증은 그 PC 저장소에 파일을 쓰는 열쇠고, 이 파일은 공개 경로에 있다.
	 * 임시 터널 주소는 켤 때마다 바뀌므로 박아 봐야 다음 날 틀린 값이다. 링크는 매번 새로 받으면 된다.
	 */
	function applyConnectLink() {
		const h = String(location.hash || '').replace(/^#/, '');
		if (!/(^|&)agent=/.test(h)) return;
		const p = new URLSearchParams(h);
		const agent = String(p.get('agent') || '').trim().replace(/\/+$/, '');
		history.replaceState(null, '', location.pathname + location.search);   // 출입증이 주소창·기록에 남지 않게
		if (!/^https?:\/\/[^\s]+$/.test(agent)) { toast('warn', '연결 링크의 에이전트 주소가 올바르지 않습니다: ' + agent); return; }
		const cfg = aiCfg();
		cfg.agent = agent;
		cfg.agentToken = String(p.get('token') || '').trim();   // 비어 있으면 출입증 없음(같은 PC 전용)
		saveAiCfg(cfg);
		toast('info', 'MOCA 에이전트에 연결했습니다 — ' + agent + (cfg.agentToken ? ' (출입증 저장됨)' : ''));
	}
	let progNow = null;                                   // 지금 떠 있는 진행 덮개 — 기록을 여기에도 같이 적는다
	const aiLog = (line) => { host.appendOutput('MOCA 새 화면(AI)', line); if (progNow) progNow.log(line); };

	/* ── 진행 상황 덮개 ───────────────────────────────────────────────────────
	   오래 걸리는 일(새 화면(AI))은 상태표시줄 한 줄로는 「아무 일도 안 일어난다」로 보인다(2026-09-20 지시).
	   그래서 기동 덮개처럼 화면을 덮고 **단계·경과·기록**을 보여 준다. [숨기기]로 걷어도 일은 계속 돈다.
	   steps = [[키, '보일 이름'], …] 순서대로 줄을 만든다. 쓰는 쪽은 begin/done/skip/fail/end 만 부른다. */
	/* 「03분 53초」 — 분을 늘 붙인다(2026-09-21 지시). 종전에는 `233초` 처럼 초로만 찍혀서
	   몇 분짜리인지 읽는 사람이 60으로 나눠야 했다. 한 시간을 넘으면 시간도 붙인다.
	   진행판·AI 구간이 같은 함수를 쓴다 — 같은 화면에서 시간 표기가 갈리면 비교가 안 된다. */
	function mmss(ms) {
		let s = Math.max(0, Math.round((ms || 0) / 1000));
		const h = Math.floor(s / 3600); s -= h * 3600;
		const m = Math.floor(s / 60), r = s % 60;
		const two = (n) => (n < 10 ? '0' + n : '' + n);
		return (h ? h + '시간 ' : '') + two(m) + '분 ' + two(r) + '초';
	}
	/* 총 예상은 **분 단위로만** 말한다 — 초까지 적으면 맞을 리 없는 정밀도를 약속하는 셈이 된다.
	   1분이 안 되게 나와도 「1분」으로 바닥을 둔다(「0분」은 곧 끝난다는 거짓말이다). */
	const mins = (ms) => Math.max(1, Math.round((ms || 0) / 60000)) + '분';

	/**
	 * 단계 모니터 — 만드는 동안 **어디까지 왔는지** 큰 화면으로 보여 준다(2026-09-20 지시).
	 *   · 단계마다 예정·진행중·완료·생략 을 표시하고, 생략은 까닭을 그 자리에 적는다
	 *   · 전체 퍼센트 · 걸린 시간 · 남은 시간 어림(무게 기반 — pipelineModel)
	 *   · [상세] 를 누르면 그 단계의 설명·경과·남긴 말을 팝업으로 본다
	 * steps 는 [key, label] 배열(종전과 같음) 또는 pipelineModel.plan() 의 줄들을 받는다.
	 * opts.onEnd({ ok, msg, lines, startedAt, endedAt, totalMs }) — 끝날 때 한 번(진행 로그를 서버에 남기려고).
	 *   창에 찍힌 줄을 **빠짐없이** 넘긴다 — 닫으면 사라지던 기록이다.
	 */
	function openProgress(title, steps, opts) {
		const PM = M.pipelineModel;
		const allLines = [];
		const cover = el('div', 'prog');
		const card = el('div', 'prog-card big');
		const h = el('h4', null, title);

		/* 머리 — 전체 퍼센트 막대와 시간 */
		const sum = el('div', 'prog-sum');
		const barWrap = el('div', 'prog-bar'); const bar = el('i'); barWrap.appendChild(bar);
		const pct = el('span', 'prog-pct', '0%');
		const head = el('div', 'prog-head');
		head.appendChild(pct); head.appendChild(barWrap); head.appendChild(sum);

		const list = el('div', 'prog-steps');
		const rows = {};
		/* 단계 줄 — [상태][이름][비고][상세] */
		const plan = steps.map((st) => (Array.isArray(st)
			? { key: st[0], label: st[1], state: 'todo', weight: 1, desc: '', why: '' }
			: Object.assign({ state: 'todo', weight: 1 }, st)));
		plan.forEach(function (st) {
			const r = el('div', 'prog-step');
			const ic = el('span', 'ic', (PM && PM.STATE_ICON[st.state]) || '○');
			const tx = el('span', 'tx', st.label);
			const stt = el('span', 'st', (PM && PM.STATE_LABEL[st.state]) || '예정');
			const nt = el('span', 'note', st.why || '');
			const more = el('button', 'tb sm', '상세'); more.type = 'button';
			more.onclick = () => showStep(st.key);
			r.appendChild(ic); r.appendChild(tx); r.appendChild(stt); r.appendChild(nt); r.appendChild(more);
			if (st.state === 'skip') r.classList.add('skip');
			list.appendChild(r);
			rows[st.key] = { row: r, ic: ic, st: stt, note: nt, def: st, lines: [], at: 0, ms: 0 };
		});

		/* 단계 상세 — 그 단계에서 무엇을 하는지와 지금까지 남긴 말 */
		function showStep(key) {
			const r = rows[key]; if (!r) return;
			const bits = [];
			bits.push('상태: ' + ((PM && PM.STATE_LABEL[r.def.state]) || r.def.state) + (r.def.why ? ' — ' + r.def.why : ''));
			if (r.ms) bits.push('걸린 시간: ' + mmss(r.ms));
			if (r.def.desc) { bits.push(''); bits.push(r.def.desc); }
			if (r.lines.length) { bits.push(''); bits.push('— 진행 —'); r.lines.forEach((l) => bits.push(l)); }
			dialogButtons('info', r.def.label, bits.join('\n'), []);
		}
		const logBox = el('div', 'prog-log');
		const nextBox = el('div', 'prog-next'); nextBox.hidden = true;   // 끝난 뒤 「이제 무엇을 하라」 — 저장만으로는 메뉴에 안 뜬다
		const foot = el('div', 'prog-foot');
		const time = el('span', 'prog-time', '0초');
		const hide = el('button', 'tb', '숨기기');
		const closeB = el('button', 'tb pri', '닫기'); closeB.disabled = true;
		foot.appendChild(time); foot.appendChild(hide); foot.appendChild(closeB);
		card.appendChild(h); card.appendChild(head); card.appendChild(list); card.appendChild(logBox); card.appendChild(nextBox); card.appendChild(foot);
		cover.appendChild(card);
		document.body.appendChild(cover);

		const t0 = Date.now();
		let cur = null, curAt = 0;
		const secs = (from) => mmss(Date.now() - from);
		let doneMs = 0;                 // 끝난 단계들이 **실제로** 쓴 시간의 합

		/**
		 * 남은 시간 어림.
		 *
		 * ★ 종전 계산이 틀렸다(2026-09-21 지적 — 「남은 시간? 지나간 시간 아냐?」).
		 *   `eta(plan, 총경과)` 는 무게당 단가를 «총경과 ÷ 끝난 무게» 로 냈다. 그런데 지금 도는 단계의
		 *   시간까지 총경과에 들어 있어서, **그 단계가 길어질수록 남은 시간도 같이 불어났다** —
		 *   저 화면에서는 끝난 무게가 1(저장소 열기)뿐이라 남은 시간 = 남은무게 14 × 경과, 즉
		 *   경과의 14배가 「남은 시간」으로 찍히고 있었다. 사람이 보기엔 지나간 시간이 자라는 것과 같다.
		 *
		 * 그래서 두 가지를 바꾼다.
		 *   ① 단계가 자기 예상(etaMs)을 말하면 그것을 쓴다 — 추정보다 아는 값이 낫다.
		 *   ② 말하지 않으면 **끝난 단계가 실제로 쓴 시간**으로만 단가를 낸다(총경과를 쓰지 않는다).
		 * 어느 쪽이든 지금 도는 단계가 이미 쓴 시간은 빼 준다. 예상을 넘기면 숫자 대신 그 사실을 말한다.
		 */
		function etaLeft() {
			const pr = PM.progress(plan);
			if (pr.totalWeight - pr.doneWeight <= 0) return 0;
			let need = 0, leftW = 0, allKnown = true;
			plan.forEach((st) => {
				if (st.state === 'done' || st.state === 'skip') return;
				leftW += (st.weight || 1);
				if (st.etaMs) need += st.etaMs; else allKnown = false;
			});
			if (!allKnown) {
				const perW = (doneMs > 0 && pr.doneWeight > 0) ? (doneMs / pr.doneWeight) : 20000;
				need = leftW * perW;
			}
			if (cur && curAt) need -= (Date.now() - curAt);
			return Math.round(need);                     // 음수면 「예상 초과」 — 부르는 쪽이 읽는다
		}

		/* 퍼센트·요약·남은시간 — 단계 무게로 잰다(단계 수로 나누면 오래 걸리는 단계가 묻힌다) */
		function repaint() {
			if (!PM) return;
			const pr = PM.progress(plan);
			bar.style.width = pr.percent + '%';
			pct.textContent = pr.percent + '%';
			const spent = Date.now() - t0;
			const left = etaLeft();
			/* 총 예상 = 지금까지 쓴 시간 + 남은 어림. 남은 시간만 보여 주면 「이 일이 원래 몇 분짜리인지」를
			   끝날 때까지 알 수 없다 — 자리를 뜰지 기다릴지는 그 수를 보고 정한다. */
			sum.textContent = PM.summary(plan)
				+ (left > 0 ? '  ·  총 예상 ' + mins(spent + left) + '  ·  남은 시간 약 ' + mmss(left)
					: left < 0 ? '  ·  예상보다 길어지는 중 (' + mmss(-left) + ' 지남)' : '');
		}
		const tick = setInterval(function () {
			time.textContent = '걸린 시간 ' + secs(t0);
			if (cur && rows[cur]) rows[cur].note.textContent = secs(curAt);   // 지금 하는 일은 경과를 계속 보여 준다
			repaint();
		}, 500);
		function mark(key, icon, cls, note, state) {
			const r = rows[key]; if (!r) return;
			r.ic.textContent = icon;
			r.row.className = 'prog-step ' + cls;
			if (state) { r.def.state = state; r.st.textContent = (PM && PM.STATE_LABEL[state]) || state; }
			if (note != null) { r.note.textContent = note; r.note.title = note; if (note) r.def.why = note; }
			if (note) r.lines.push(note);
			repaint();
		}
		hide.onclick = () => { cover.hidden = true; };
		const api = {
			begin(key, note) { if (cur && cur !== key) api.done(cur); cur = key; curAt = Date.now(); if (rows[key]) rows[key].at = curAt; mark(key, '▶', 'on', note || '', 'run'); },
			done(key, note) {
				const k = key || cur;
				/* 실제로 쓴 시간을 모아 둔다 — 남은 시간 단가는 **이 값**으로만 낸다(총경과를 쓰지 않는다) */
				if (rows[k] && rows[k].at) { rows[k].ms = Date.now() - rows[k].at; doneMs += rows[k].ms; }
				mark(k, '✓', 'ok', note == null ? secs(curAt) : note, 'done');
				if (k === cur) cur = null;
			},
			skip(key, note) { mark(key, '–', 'skip', note || '해당 없음', 'skip'); if (key === cur) cur = null; },
			fail(key, msg) { mark(key || cur, '✗', 'bad', msg || '', 'fail'); cur = null; },
			log(line) { allLines.push(String(line)); const d = el('div', null, String(line)); logBox.appendChild(d); logBox.scrollTop = logBox.scrollHeight; if (cur && rows[cur]) rows[cur].lines.push(String(line)); },
			/* 결과를 **눌러서 볼 수 있게** 한다 — 주소를 글로만 적어 두면 사람이 복사해 붙여야 한다 */
			open(label, url) {
				const b = el('button', 'tb pri', label || '열기');
				b.type = 'button';
				b.onclick = () => { try { window.open(url, '_blank', 'noopener'); } catch (e) { } };
				nextBox.appendChild(b);
				nextBox.hidden = false;
			},
			/* 다음에 할 일 — 줄 목록을 눈에 띄는 칸에 건다 */
			next(lines) {
				nextBox.innerHTML = '';
				nextBox.appendChild(el('b', null, '이제 할 일'));
				(lines || []).forEach((t) => nextBox.appendChild(el('div', null, String(t))));
				nextBox.hidden = !(lines && lines.length);
			},
			/* 끝 — 덮개는 남겨 둔다(무엇이 됐는지 읽고 사람이 닫는다). 숨겨 뒀으면 다시 보여 준다 */
			end(msg, ok) {
				clearInterval(tick);
				if (cur) api.done(cur);
				/* 끝났는데 아직 「예정」인 줄이 남아 있으면 그대로 둔다 — 막대가 94% 처럼 멈춰 있고
				   사람은 무엇이 남았는지 모른다(2026-09-21 지적). 실제로 돌지 않은 것이니
				   「안 함」으로 닫아 준다. 숨기는 것이 아니라 <b>돌지 않았다는 사실</b>을 적는 것이다. */
				Object.keys(rows).forEach((k) => {
					if (rows[k] && rows[k].state === 'todo') mark(k, '–', 'skip', '실행되지 않음', 'skip');
				});
				time.textContent = '모두 ' + secs(t0);
				repaint();
				h.textContent = title + ' — ' + (msg || '완료');
				card.classList.toggle('bad', ok === false);
				closeB.disabled = false; cover.hidden = false;
				hide.textContent = '접기';
				/* 기록은 업무가 아니다 — 여기서 깨져도 끝 표시는 이미 됐고, 화면 작업을 막지 않는다 */
				if (opts && typeof opts.onEnd === 'function') {
					const now = Date.now();
					try {
						Promise.resolve(opts.onEnd({ ok: ok !== false, msg: msg || '', lines: allLines.slice(),
							startedAt: new Date(t0).toISOString(), endedAt: new Date(now).toISOString(), totalMs: now - t0 }))
							.catch(() => { });
					} catch (e) { }
				}
			},
			close() { clearInterval(tick); cover.remove(); if (progNow === api) progNow = null; },
		};
		closeB.onclick = () => api.close();
		progNow = api;
		return api;
	}

	/* 작업 공간에서 파일 찾기 — 경로 앞머리가 다르다(로컬 폴더는 루트 폴더 이름이 붙고, GitHub 은 저장소 기준) */
	function wsFind(re) { for (const [p, f] of ws.files) if (re.test(p)) return f; return null; }
	const wsText = async (f) => (f.content != null ? f.content : f.load());

	/** 만든 내용을 작업 공간에 넣고 편집기에 연다 — 저장 전이므로 ● 로 남는다 */
	/* ── 변경 파일 장부 ─────────────────────────────────────────────
	   AI 가 만든 파일이 어디 갔는지, 저장은 됐는지 알 길이 없었다(2026-09-20 지시). 이번 세션에서 만들거나
	   고친 것만 여기 적고 「변경 파일」 칸이 그것만 보여 준다 — 탐색기는 저장소 전체라 새로 만든 것이 묻힌다. */
	const changed = new Map();                 // path → { path, isNew, saved, at, by }
	function markChanged(path, o) {
		const c = changed.get(path) || { path: path, isNew: false, saved: false, by: '' };
		if (o && o.isNew) c.isNew = true;
		if (o && o.by) c.by = o.by;
		c.saved = !!(o && o.saved);
		c.at = Date.now();
		changed.set(path, c);
		renderChanged();
	}
	window.__mocaMarkChanged = (p) => { if (ws.files.has(p)) markChanged(p, {}); };   // 편집기(TextDocument)가 부른다

	async function putFile(path, text, activate) {
		let f = ws.files.get(path);
		const existed = !!f;
		if (!f) { f = { path: path, name: path.split('/').pop(), content: text, load: async () => text }; ws.files.set(path, f); }
		const doc = await openFile(f, activate);
		if (doc.model.getValue() !== text) doc.model.setValue(text);
		doc.isDirty = true; renderTabs();
		markChanged(path, { isNew: !existed, by: 'AI' });
		return doc;
	}

	/* ── 설계서 보관함 ────────────────────────────────────────────
	   설계서를 매번 다시 고르지 않게 **이력에서 골라 쓰고**, 고른 것을 AnyView 로 바로 본다.
	   소스 세 갈래: 내 PC 파일 · 서버 보관함(폴더) · 구글 드라이브.
	   ★ 어느 보관함이 있는지는 **서버가 답한다**(/studio/design/caps.do) — 엔드포인트가 없는 곳(포터블·오프라인·
	     확장 웹뷰)은 404 라 파일 선택만 남는다. 드라이브는 운영 서버에만 있고 자격증명은 그 서버에만 있다
	     (CLAUDE.md 0절 — 이 정적 js 에는 어떤 키도 두지 않는다). */
	const DS = () => M.designStore;
	const design = { caps: null, loaded: false };          // caps: null = 보관함 없음
	const DESIGN_VIEWER = 'design-view.html';              // 같은 폴더의 AnyView 창

	async function loadDesignCaps() {
		if (design.loaded) return design.caps;
		design.loaded = true;
		try { design.caps = await sapi('design/caps.do'); }
		catch (e) { design.caps = null; }                  // 404(없음)·네트워크 없음 — 파일 선택만 쓴다
		return design.caps;
	}
	async function designList(src) {
		const j = await sapi('design/list.do?src=' + encodeURIComponent(src));
		return DS().sortItems(DS().normalize(j, src));
	}
	/** 보관함 파일 한 건을 바이트로 — 모델 첨부(그림)와 설계서 텍스트 읽기가 같이 쓴다 */
	async function designFetch(item) {
		const res = await fetch(DS().fileUrl('', item), { credentials: 'same-origin' });
		if (!res.ok) throw new Error('설계서를 받지 못했습니다 (' + res.status + ')');
		return new Uint8Array(await res.arrayBuffer());
	}
	/** 드라이브에 올린다 — 서버가 대신 구글에 넣는다(브라우저는 구글을 직접 부르지 않는다) */
	async function designUpload(file) {
		const fd = new FormData();
		fd.append('file', file, file.name);
		const res = await fetch('/studio/design/upload.do?src=drive', {
			method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-TOKEN': csrfToken() }, body: fd,
		});
		let j = null; try { j = await res.json(); } catch (e) { }
		if (!res.ok || (j && j.error)) throw new Error((j && (j.message || j.error)) || ('올리지 못했습니다 (' + res.status + ')'));
		return (j && j.item) || null;
	}

	/**
	 * 진행률을 알려 주며 드라이브에 올린다.
	 *
	 * <p>fetch 는 <b>보내는 쪽 진행률을 알려 주지 않는다</b> — 큰 설계서(수 MB)를 올릴 때 화면이
	 * 멈춘 것처럼 보이고, 사람은 눌렸는지조차 모른다. 그래서 이 한 곳만 XHR 을 쓴다.
	 *
	 * @param onPct 0~100 (총 크기를 모를 때는 -1 — 그때는 「올리는 중」만 보여 준다)
	 */
	function designUploadProgress(file, onPct) {
		return new Promise((resolve, reject) => {
			const fd = new FormData();
			fd.append('file', file, file.name);
			const xhr = new XMLHttpRequest();
			xhr.open('POST', '/studio/design/upload.do?src=drive', true);
			xhr.withCredentials = true;
			xhr.setRequestHeader('X-CSRF-TOKEN', csrfToken());
			xhr.upload.onprogress = (e) => {
				if (onPct) onPct(e.lengthComputable ? Math.round((e.loaded / e.total) * 100) : -1);
			};
			/* 다 보낸 뒤가 끝이 아니다 — 서버가 구글로 다시 올리는 시간이 남아 있다.
			   100% 에서 멈춘 것처럼 보이지 않게 그 구간을 따로 알려 준다. */
			xhr.upload.onload = () => { if (onPct) onPct(-2); };
			xhr.onload = () => {
				let j = null; try { j = JSON.parse(xhr.responseText); } catch (e) { }
				if (xhr.status < 200 || xhr.status >= 300 || (j && j.error)) {
					return reject(new Error((j && (j.message || j.error)) || ('올리지 못했습니다 (' + xhr.status + ')')));
				}
				resolve((j && j.item) || null);
			};
			xhr.onerror = () => reject(new Error('서버에 연결하지 못했습니다.'));
			xhr.ontimeout = () => reject(new Error('시간이 너무 오래 걸려 멈췄습니다.'));
			xhr.send(fd);
		});
	}

	/** 바이트 → 모델에 보낼 base64·저장소에 넣을 바이트. 그림이 아니면 attachable=false 로 표시만 한다 */
	function designFromBytes(bytes, name, mime) {
		let bin = '';
		for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
		const ext = (/\.[a-z0-9]+$/i.exec(String(name || '')) || [''])[0].toLowerCase();
		return {
			b64: btoa(bin), bytes: bytes, name: name || '', ext: ext || '.png',
			mime: mime || (/\.jpe?g$/i.test(ext) ? 'image/jpeg' : 'image/png'),
			attachable: DS().attachable(name),
		};
	}
	/** 설계서 그림 — 모델에 보낼 base64 와 저장소에 넣을 바이트를 같이 만든다 */
	async function readDesign(file) {
		return designFromBytes(new Uint8Array(await file.arrayBuffer()), file.name, file.type);
	}
	/** 글자로 읽는 설계서(design-import 가 pptx 도형에서 뽑아 둔 .md 등) — 그림이 아니어도 프롬프트에 실을 수 있다 */
	const DESIGN_TEXT_EXT = ['md', 'txt', 'csv', 'json', 'xml', 'html', 'htm', 'log'];
	const designIsText = (name) => DESIGN_TEXT_EXT.indexOf(DS().extOf(name)) >= 0;
	function designText(bytes) {
		try { return new TextDecoder('utf-8').decode(bytes); } catch (e) { return ''; }
	}

	async function callOllama(cfg, prompt, img) {
		const url = String(cfg.ollama || '').replace(/\/+$/, '') + '/api/chat';
		const msg = { role: 'user', content: prompt };
		if (img) msg.images = [img.b64];
		let res;
		try {
			res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: cfg.qwenModel, stream: false, options: { temperature: 0.2 }, messages: [msg] }) });
		} catch (e) {
			throw new Error('Ollama 에 연결하지 못했습니다(' + url + '). 이 PC 에서 ollama serve 가 떠 있는지, 또 https 로 연 스튜디오에서는 브라우저가 localhost 호출을 막는지 확인하세요.');
		}
		if (!res.ok) throw new Error('Ollama 응답 ' + res.status + ' ' + res.statusText + ' — 모델 이름(' + cfg.qwenModel + ')이 맞는지 보세요(ollama list).');
		const j = await res.json();
		return (j && j.message && j.message.content) || '';
	}
	async function callRelay(cfg, prompt, img) {
		const body = JSON.stringify({ prompt: prompt, image: img ? img.b64 : '', mime: img ? img.mime : '' });
		/* 중계 주소를 적었으면 그 주소로 — 포터블·로컬에는 서버 중계가 없다(tools/ai-relay.js 를 띄워 쓴다) */
		if (cfg.relay) {
			const url = String(cfg.relay).replace(/[/]+$/, '') + '/studio/ai/newpage.do';
			let res;
			try { res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body }); }
			catch (e) { throw new Error('중계에 연결하지 못했습니다(' + url + '). node tools/ai-relay.js 가 떠 있는지 보세요.'); }
			let j = null; try { j = await res.json(); } catch (e) { }
			if (!res.ok) throw new Error('중계(' + url + ') 응답 ' + res.status + (j && j.message ? ' — ' + j.message : ''));
			return (j && j.text) || '';
		}
		/* 이 서버의 중계 — 중계가 없는 서버(포터블·구버전 배포본)면 404 가 「Not Found」 한 마디로만 와서 무엇이 없는지 알 수 없었다(2026-09-19) */
		let j;
		try { j = await sapi('ai/newpage.do', { method: 'POST', body: body }); }
		catch (e) {
			if (e.status === 404) throw new Error('이 서버(' + location.origin + ')에는 AI 중계 /studio/ai/newpage.do 가 없습니다 — 「중계 주소」에 node tools/ai-relay.js 주소를 넣거나 Qwen 을 고르세요.');
			throw new Error('AI 중계(' + location.origin + '/studio/ai/newpage.do) 실패 ' + (e.status || '') + ' — ' + ((e && e.message) || ''));
		}
		return (j && j.text) || '';
	}
	async function askModel(cfg, prompt, img) {
		aiLog('[' + new Date().toLocaleTimeString() + '] ' + (cfg.model === 'qwen' ? 'Qwen(' + cfg.qwenModel + ')' : 'Sonnet 5') + ' 에 요청 — 프롬프트 ' + prompt.length + '자' + (img ? ' + 설계서 그림 ' + Math.round(img.b64.length / 1024) + 'KB(' + img.mime + ')' : ' · 그림 없음'));
		const text = cfg.model === 'qwen' ? await callOllama(cfg, prompt, img) : await callRelay(cfg, prompt, img);
		aiLog('  응답 ' + (text || '').length + '자');
		return text;
	}

	/* ── 에이전트 (2026-09-20 지시) ───────────────────────────────────────────
	   모델을 한 번 부르고 마는 구조로는 「OO 테이블의 주요 컬럼을 표시」 같은 설계서를 풀 수 없었다 —
	   의미는 알아도 그 테이블에 무슨 컬럼이 있는지 **알 길이 없기** 때문이다. 재료를 미리 다 실어 보내는 것은
	   설계서마다 무엇이 필요한지 우리가 미리 알아야 해서 결국 땜질이 된다.
	   그래서 **도구를 쥐여 주고 스스로 찾아보게** 한다(Qwen CLI 가 MCP 로 하던 일의 웹판).
	   도구 실행은 여기(브라우저)가 한다 — 작업 공간 파일·카탈로그·실행 서버가 이미 여기 있다. */
	const AGENT_MAX_TURNS = 8;   // 도구 왕복 상한 — 무한 루프·비용 폭주를 막는다

	/**
	 * DB 창구 — 실행 서버(저장소를 돌리는 서버)에 묻는다.
	 * 스튜디오를 띄운 서버에는 /studio/run 이 없을 수 있다(운영 데모에서 열고 개발 서버로 반영하는 경우).
	 * 그때 404 를 그대로 던지면 모델은 「못 봤다」로만 알고 컬럼을 비운다 — **무엇이 없는지** 말해 준다.
	 */
	async function dbGet(path) {
		try {
			return await runGet(path);
		} catch (e) {
			throw new Error('데이터베이스를 보지 못했습니다 — 이 서버에서 ' + ((e && e.message) || e)
				+ (e && e.status === 401 ? '. 승인된 스튜디오 계정으로 GitHub 로그인이 필요합니다.' : '.'));
		}
	}

	/** DB 를 볼 수 있는지 한 번 두드려 본다 — 안 되면 주소를 물어 고칠 기회를 준다 */
	async function dbReachable() {
		try { await runGet('run/schema.do?prefix=__PING__'); return true; }   // 아무 테이블도 안 맞는 앞머리 — 살아 있는지만 본다
		catch (e) { return false; }
	}

	/** 모델이 쓸 도구들의 실제 조회 — 저장소(작업 공간) · 카탈로그 · 실행 서버(DB) */
	function agentImpl() {
		const T = M.agentTools;
		const root = (() => {                            // 작업 공간 경로 앞머리(로컬 폴더는 루트 이름이 붙는다)
			const f = wsFind(/src\/main\/webapp\/system\//);
			return f ? f.path.replace(/src\/main\/webapp\/system\/[\s\S]*$/, '') : '';
		})();
		const full = (rel) => root + String(rel || '').replace(/^\/+/, '');
		return {
			getSchema: async ({ prefix }) => {
				const j = await dbGet('run/schema.do?prefix=' + encodeURIComponent(prefix || ''));
				return (j.tables || []).map((tb) => tb.name + ': ' + (tb.columns || []).map((c) => c.name + '(' + c.type + ')').join(', ')).join('\n')
					|| '(테이블을 찾지 못했습니다 — 실행 서버가 떠 있는지 보세요)';
			},
			getColumns: async ({ table }) => {
				const j = await dbGet('run/columns.do?table=' + encodeURIComponent(table || ''));
				return j.found ? (j.columns || []).map((c) => c + (j.types && j.types[c] ? '(' + j.types[c] + ')' : '')).join(', ')
					: '그런 테이블이 없습니다: ' + table;
			},
			listFiles: async ({ dir }) => {
				const d = full(dir).replace(/\/+$/, '') + '/';
				const out = [];
				for (const [path] of ws.files) if (path.indexOf(d) === 0 && path.slice(d.length).indexOf('/') < 0) out.push(path.slice(root.length));
				return out.sort().join('\n') || '(그 폴더에 파일이 없습니다: ' + dir + ')';
			},
			readFile: async ({ path }) => {
				const f = ws.files.get(full(path)) || ws.files.get(String(path || ''));
				if (!f) return '그런 파일이 없습니다: ' + path;
				return await wsText(f);
			},
			findComponent: async ({ query }) => {
				if (!store.index) return '카탈로그를 아직 읽지 못했습니다.';
				const hits = M.model.searchCatalog(store.index, query || '');
				if (!hits || !hits.length) return '찾은 것이 없습니다: ' + query;
				return hits.slice(0, 12).map((h) => (h.head || h.title || h.name || '') + (h.line ? ' — ' + h.line : '')).join('\n');
			},
		};
	}

	/**
	 * 도구를 쓰는 대화 — 모델이 도구를 부르면 실행해 결과를 돌려주고, 답이 나올 때까지 잇는다.
	 * @param userContent  첫 사용자 메시지의 content 블록들(그림 + 글)
	 * @param onTool       도구를 부를 때마다 알려 준다(모니터에 진행을 보여 주려고)
	 */
	async function askAgent(cfg, userContent, onTool) {
		const T = M.agentTools;
		const impl = agentImpl();
		const messages = [{ role: 'user', content: userContent }];
		for (let turn = 0; turn < AGENT_MAX_TURNS; turn++) {
			const res = await callModel(cfg, { messages: messages, tools: T.TOOLS });
			const content = res.content || [];
			if (res.stop_reason !== 'tool_use') return T.textOf(content) || res.text || '';
			const say = T.textOf(content);
			if (say) aiLog('  ' + say.slice(0, 200));
			const ran = await T.runAll(content, impl);
			ran.trace.forEach((line) => { aiLog('  🔍 ' + line); if (onTool) onTool(line); });
			messages.push({ role: 'assistant', content: content });
			messages.push({ role: 'user', content: ran.results });
		}
		aiLog('  도구 왕복이 ' + AGENT_MAX_TURNS + '회를 넘어 멈췄습니다 — 지금까지 받은 것으로 진행합니다');
		return '';
	}

	/** 모델 한 번 호출(중계 경유) — 에이전트 루프가 쓰는 얇은 창구. 응답을 그대로 돌려준다 */
	async function callModel(cfg, payload) {
		const body = JSON.stringify(payload);
		if (cfg.relay) {
			const url = String(cfg.relay).replace(/[/]+$/, '') + '/studio/ai/newpage.do';
			const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body });
			let j = null; try { j = await res.json(); } catch (e) { }
			if (!res.ok) throw new Error((j && j.message) || ('중계 응답 ' + res.status));
			return j || {};
		}
		return await sapi('ai/newpage.do', { method: 'POST', body: body });
	}

	/* ══════════════════════════════════════════════════════════════════════════════
	   MOCA 에이전트 길 (moca-agent · 서버)
	   ------------------------------------------------------------------------------
	   위(브라우저 길)와 무엇이 다른가 — **지식의 출처**가 다르다.
	   · 브라우저 길: 스튜디오에는 MCP 가 없어서 규칙·카탈로그를 프롬프트에 **베껴** 싣는다.
	     베낀 것은 낡고, 한 번에 다 실을 수 없어 단계를 잘게 쪼개 여러 번 부른다.
	   · 에이전트 길: 서버가 moca-rag(MCP)로 규칙·컴포넌트 명세를 **그때그때 찾아본다**.
	     저장소 파일도 서버가 직접 읽고 쓰므로 조각을 조립할 필요가 없다.

	   ★ 저장소가 어디인가 — 에이전트는 **자기 PC 의 디스크**를 본다. 브라우저가 연 작업 공간
	     (GitHub·로컬 폴더)은 에이전트가 볼 수 없어서, 그 PC 에서의 절대경로를 따로 받는다.
	     만든 파일은 /agent/file.do 로 되받아 편집기에 ● 로 연다 — 저장(Ctrl+S)은 사람이 한다.
	   ══════════════════════════════════════════════════════════════════════════════ */

	const agentBase = (cfg) => String((cfg && cfg.agent) || AI_DEFAULTS.agent).replace(/\/+$/, '');

	/**
	 * 고를 수 있는 AI 모델 — 에이전트가 답한다(/agent/models.do).
	 *
	 * <p>화면에 박아 두지 않는 까닭: 모델이 하나 늘 때마다 정적 JS 를 배포해야 하고, 무엇보다
	 * **그 서버가 실제로 부를 수 있는 모델인지 화면은 알 길이 없다.** 부를 수 있는 쪽이 답한다.
	 * 못 받아 오면 빈 목록으로 두고 「기본 모델」 하나만 보여 준다 — 없는 것을 고르게 하지 않는다.
	 */
	const agentModels = { list: null, def: '', repo: '' };
	/* 주소가 아직 기본값(localhost)인데 이 페이지가 localhost 가 아니면 — 다른 기기(폰)에서 처음 여는 경우다.
	   그 기기의 localhost 엔 에이전트가 없고, 공개 사이트가 기기 안 주소를 부르면 크롬이 「로컬 네트워크 접근」
	   권한 팝업을 띄운다(2026-09-23 실측). 터널 주소를 넣기 전까지는 부르지 않는다. */
	function agentUnreachableHere(cfg) {
		const base = agentBase(cfg);
		return /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(base) && !/^(localhost|127\.0\.0\.1)$/i.test(location.hostname);
	}
	async function loadAgentModels(cfg) {
		if (agentUnreachableHere(cfg)) {
			agentModels.list = []; agentModels.def = ''; agentModels.repo = '';
			aiLog('에이전트 주소가 아직 이 기기의 localhost 입니다 — 대화상자에서 터널 주소·출입증을 넣으세요.');
			return agentModels;
		}
		try {
			const j = await agentCall(cfg, 'models.do');
			agentModels.list = j.models || [];
			agentModels.def = j.defaultModel || '';
		} catch (e) {
			agentModels.list = [];
			aiLog('모델 목록을 받지 못했습니다(에이전트가 떠 있나요?) — 기본 모델로 돕니다: ' + ((e && e.message) || ''));
		}
		/* 저장소 경로도 **에이전트가 안다**(health.do 의 repo) — 그 PC 에서 실제로 열려 있는 폴더다.
		   사람에게 받아 적게 하면 오타 한 글자로 엉뚱한 곳에 파일이 생긴다(2026-09-21 지시: 묻지 말고 박아라). */
		try {
			const h = await agentCall(cfg, 'health.do');
			if (h && h.repo) agentModels.repo = String(h.repo).replace(/\\/g, '/');
		} catch (e) { /* 위에서 이미 알렸다 — 비워 두면 에이전트가 자기 기본 저장소로 연다 */ }
		return agentModels;
	}

	/**
	 * 에이전트 창구 한 번 — 실패는 사람이 읽을 말로 바꿔 던진다.
	 *
	 * 출입증(X-MOCA-AGENT-TOKEN)은 **에이전트를 터널로 바깥에 내놓았을 때** 필요하다.
	 * 자기 PC 에서만 쓰면 에이전트 쪽이 검사하지 않으므로 칸을 비워 두면 된다.
	 */
	function agentHeaders(cfg, more) {
		const h = Object.assign({}, more || {});
		const tk = (cfg && cfg.agentToken || '').trim();
		if (tk) h['X-MOCA-AGENT-TOKEN'] = tk;
		return h;
	}

	async function agentCall(cfg, path, opt) {
		const base = agentBase(cfg);
		const o = Object.assign({}, opt || {});
		o.headers = agentHeaders(cfg, o.headers);
		let res;
		try { res = await fetch(base + '/agent/' + path, o); }
		catch (e) { throw new Error('에이전트에 연결하지 못했습니다(' + base + '). 띄워져 있는지 확인하세요.'); }
		let j = null; try { j = await res.json(); } catch (e) { }
		if (res.status === 401) throw new Error((j && j.message) || '에이전트 출입증이 맞지 않습니다.');
		if (!res.ok) throw new Error((j && j.message) || ('에이전트 응답 ' + res.status));
		return j || {};
	}

	const agentPost = (cfg, path, body) => agentCall(cfg, path, {
		method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
	});

	/**
	 * 한 판을 **비동기로** 돌린다 (2026-09-23 실사고).
	 *
	 * run.do 는 한 판이 다 끝나야 답하는데(몇 분), Cloudflare 임시 터널은 응답을 100초까지만 기다리고 끊는다.
	 * 그 524 에는 CORS 헤더가 없어 브라우저는 「에이전트에 연결하지 못했습니다」로 읽었고, 정작 판은 그 PC 에서
	 * 계속 돌았다 — 같은 PC 에서는 터널이 없어 드러나지 않던 문제다.
	 * 그래서 run.do?async=1 로 판 번호만 먼저 받고, result.do 를 몇 초마다 물어 끝난 결과를 받아 간다.
	 * async 를 모르는 옛 에이전트는 run.do 가 결과를 그대로 돌려주므로 그것을 쓴다.
	 * 물어보는 길이 잠깐 끊겨도 판은 돌고 있으니 넘기고, 1분 넘게 연속으로 끊기면 그때 포기한다.
	 */
	async function agentRun(cfg, body) {
		const first = await agentPost(cfg, 'run.do?async=1', body);
		if (!first.jobId) return first;
		let miss = 0;
		for (;;) {
			await new Promise((ok) => setTimeout(ok, 3000));
			let j;
			try { j = await agentCall(cfg, 'result.do?jobId=' + encodeURIComponent(first.jobId)); miss = 0; }
			catch (e) { if (++miss >= 20) throw new Error('판은 돌고 있지만 결과를 물어보는 길이 1분 넘게 끊겼습니다 — ' + ((e && e.message) || '')); continue; }
			if (j.state === 'done') return j.run || {};
			if (j.state === 'error') throw new Error((j.error && j.error.message) || '에이전트가 판을 마치지 못했습니다.');
		}
	}

	/** 모델 id → 메뉴에 쓸 이름 조각. claude-sonnet-5 → sonnet5 · claude-haiku-4-5-20251001 → haiku45 */
	function modelSlug(id) {
		return String(id || '').replace(/^claude-/, '').replace(/-\d{6,}$/, '')
			.replace(/[^a-z0-9]/gi, '').toLowerCase();
	}

	/**
	 * 고른 모델이 정하는 부모 메뉴 — 「샘플 › <모델명>」.
	 *
	 * <p>이미 그 자리가 있으면 **그대로 쓴다.** 있는 메뉴를 다른 곳으로 옮기는 것은 사람이 할 일이지
	 * 화면 하나 만들다가 할 일이 아니다(실제로 최상위 「샘플」이 0200·1000 두 개다 — sonnet5 는 0200 밑,
	 * HAIKU 4.5 는 1000 밑에 있다).
	 *
	 * <p>없으면 만들 자리를 고른다 — **화면 ID 접두어를 아는 샘플이 먼저다**(MenuId.PAGE_PREFIX,
	 * 1000 → SAM). 접두어를 모르는 자리에 만들면 화면 ID 가 PG#### 가 돼 규칙에서 벗어난다.
	 */
	function resolveModelParent(modelId, groups, allMenus) {
		const slug = modelSlug(modelId || agentModels.defaultModel || '');
		if (!slug || !M.MenuId) return null;
		const norm = (s) => String(s || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
		/* 최상위 그룹은 groupMenus 가 label 을 ' › ' 로 이어 주므로 label === nm 인 것이 최상위다 */
		const tops = (groups || []).filter((g) => g.label === g.nm && /샘플|sample/i.test(g.nm));
		if (!tops.length) return null;
		const under = (g) => tops.some((t) => g.label.indexOf(t.nm + ' › ') === 0);
		const hit = (groups || []).filter((g) => norm(g.nm) === slug && under(g))[0];
		if (hit) return { id: hit.id, label: hit.label, isNew: false };

		const PFX = M.MenuId.PAGE_PREFIX || {};
		const home = tops.filter((t) => PFX[t.id])[0] || tops[0];
		const id = M.MenuId.next(home.id, (allMenus || []).map((r) => r.id));
		if (!id) return null;
		return {
			id: id, nm: slug, label: home.nm + ' › ' + slug, isNew: true,
			parentId: home.id, depth: (Number(home.depth) || 1) + 1,
		};
	}

	/**
	 * 만들기 전에 **메뉴 번호와 화면 ID 를 먼저 정한다** (2026-09-21).
	 *
	 * <p>종전에는 에이전트가 파일을 다 쓴 **뒤에** 스튜디오가 메뉴 번호를 붙였다. 그래서 에이전트는
	 * 자기 화면의 ID 를 알 길이 없었고, 화면명을 그대로 파일명으로 썼다 — 「a6」이라 적으면 `a6.html`
	 * 이 나왔다. 규칙(화면 ID = 최상위 접두어 + 메뉴 ID, 예 SAM1110)은 menuid.js 와 moca-rules.md 에
	 * 멀쩡히 있었지만 **적용할 재료(메뉴 ID)가 그 시점에 없었다.**
	 *
	 * <p>번호는 MenuId.next 가 정하는 결정값이라 미리 뽑아도 같은 값이 나온다. 미리 뽑아 프롬프트에
	 * 실어 주고, 나중에 메뉴를 넣을 때도 **그때 다시 계산하지 않고 이 값을 쓴다**(둘이 어긋나면
	 * 메뉴는 SAM1110 인데 파일은 SAM1120 이 된다).
	 */
	function planPageId(parentId, parentNew, allMenus) {
		if (!M.MenuId || !parentId) return { menuId: '', pageId: '' };
		const rows = (allMenus || []).slice();
		/* 새로 만들 그룹은 아직 목록에 없다 — 번호를 겹치지 않게, 접두어를 제대로 찾게 미리 끼워 넣는다 */
		if (parentNew) rows.push({ id: parentNew.id, pid: parentNew.parentId, nm: parentNew.nm });
		const menuId = M.MenuId.next(parentId, rows.map((r) => r.id)) || '';
		if (!menuId) return { menuId: '', pageId: '' };
		const menus = rows.map((r) => ({ MENU_ID: r.id, PARENT_ID: r.pid }));
		return { menuId: menuId, pageId: M.MenuId.pageId(menuId, parentId, menus) };
	}

	/**
	 * 대화상자에서 받은 것을 에이전트에게 시킬 한 덩이 말로 만든다.
	 *
	 * <p>규칙을 여기 적지 않는다 — 규칙은 에이전트가 moca_rules 로 원본을 읽는다.
	 * 여기에 베껴 적으면 그 순간부터 저장소의 규칙과 갈라진다(브라우저 길이 겪는 문제다).
	 * ★ 다만 **화면 ID 는 규칙이 아니라 값**이다 — 이 판에서만 정해지는 번호라 스튜디오가 알려 줘야 한다.
	 */
	function agentGoal(v, groups) {
		const g = (groups || []).filter((x) => x.id === v.parent)[0];
		const out = [];
		out.push('MOCA 업무 화면을 하나 새로 만들어 주세요.');
		out.push('');
		out.push('- 화면명: ' + v.name);
		if (v.pageId) {
			out.push('- 화면 ID: ' + v.pageId + '   ★ 파일명·쿼리 id 는 이 값을 씁니다. 화면명으로 짓지 마세요.');
			out.push('  · 화면 파일 = ' + v.pageId + '.html   · 쿼리 파일 = ' + v.pageId + '.xml');
			out.push('  · statement id = select' + v.pageId + 'List · select' + v.pageId + 'Period 처럼 이 ID 를 넣어 짓습니다.');
		}
		/* parentLabel 은 이미 «샘플 › opus5 (0220) — 새로 만듭니다» 꼴이라 번호를 또 붙이지 않는다 */
		if (g) out.push('- 부모 메뉴: ' + g.label + ' (' + g.id + ')');
		else if (v.parentLabel) out.push('- 부모 메뉴: ' + v.parentLabel);
		out.push('- 쓸 테이블: ' + (v.table || '(정해지지 않음 — 저장소와 스키마를 보고 판단하세요)'));
		if (v.note) out.push('- 추가 지시: ' + v.note);
		out.push('');
		/* ★ 자리를 못 박는다(2026-09-21). 종전에는 「메뉴 등록까지 writeFile 로 남기고」라고만 해서
		   에이전트가 db/menu-a4.sql 을 만들었는데 **그 파일을 실행하는 사람이 없었다.** 매퍼도 마찬가지로
		   새 파일을 만들고 application.yml 에 등록했지만, 서버의 매퍼 목록은 기동할 때 고정되므로
		   **재시작 전에는 영원히 안 읽혔다.** 파일을 남길 자리를 정해 주고, 서버에 넣는 일은 스튜디오가 한다. */
		const ID = v.pageId || '<화면ID>';
		out.push('## 파일을 남길 자리 (여기에만 씁니다)');
		out.push('- 화면:   src/main/webapp/system/<프로젝트>/ui/page/' + ID + '.html');
		out.push('- 쿼리:   src/main/resources/db/query/' + ID + '.xml');
		out.push('          <select>·<insert>·<update>·<delete> 조각만 담습니다. 이 파일은 MyBatis 가 읽지 않습니다 —');
		out.push('          스튜디오가 이 조각을 MocaMapper.xml 에 넣고 서버에 즉시 반영합니다(재시작 없이).');
		out.push('- 테이블: src/main/resources/db/ddl/<테이블>.sql  — 없는 테이블을 새로 만들 때만.');
		out.push('          CREATE TABLE IF NOT EXISTS 와 MERGE INTO … KEY(…) 만 씁니다(여러 번 돌려도 같은 결과여야 합니다).');
		out.push('          먼저 스키마를 조회해 테이블이 이미 있으면 이 파일을 만들지 마세요.');
		out.push('');
		out.push('## 절대 하지 말 것');
		out.push('- src/main/resources/mapper/ 아래 파일을 만들거나 고치지 마세요.');
		out.push('  MocaMapper.xml 은 62KB 라 readFile 로 다 읽히지 않습니다 — writeFile 로 덮으면 못 읽은 뒷부분이 사라집니다.');
		out.push('- application.yml 을 고치지 마세요(매퍼 목록에 무엇도 추가하지 않습니다).');
		out.push('- 메뉴를 등록하지 말고 메뉴 SQL 파일도 만들지 마세요 — 메뉴는 스튜디오가 DB 에 직접 넣습니다.');
		out.push('- 화면이 쓰는 queryId 는 db/query/' + ID + '.xml 의 statement id 와 글자까지 같아야 합니다.');
		out.push('- 파일명을 화면명(「' + v.name + '」)으로 짓지 마세요 — 위 화면 ID 가 파일명입니다.');
		out.push('');
		out.push('무엇을 어디에 왜 그렇게 썼는지 마지막에 정리해 주세요.');
		return out.join('\n');
	}

	/** 작업 공간 경로 앞머리 — 로컬 폴더는 루트 폴더 이름이 붙는다(agentImpl 과 같은 규칙) */
	function wsRootPrefix() {
		const f = wsFind(/src\/main\/webapp\/system\//);
		return f ? f.path.replace(/src\/main\/webapp\/system\/[\s\S]*$/, '') : '';
	}

	/* 에이전트가 돌려준 호출 내역을 서버(AI 스튜디오 SQLite TAIS_AI_USAGE)에 적는다.
	   에이전트가 직접 DB 에 쓰지 않는 까닭: 에이전트는 사람 PC 에 뜨고 그 표는 스튜디오를 띄운 서버(8080)의 DB 에 있다.
	   양쪽과 이미 말하고 있는 스튜디오가 한 번 넘기는 편이 접속정보를 퍼뜨리지 않는다. */
	/**
	 * 호출 내역을 돈으로 합친다 — 화면 여러 곳(끝 줄·진행판 뱃지·기록)이 같은 셈을 써야 해서 한 곳에 둔다.
	 * 요금표에 없는 모델은 **0 으로 세지 않고 따로 센다** — 「공짜였다」와 「모른다」는 다르다.
	 */
	function krwSum(calls) {
		let krw = 0, unknown = 0;
		for (const c of (calls || [])) { if (typeof c.krw === 'number') krw += c.krw; else unknown++; }
		return { krw: krw, unknown: unknown, n: (calls || []).length };
	}

	/** 「약 123원」 — 모르는 모델이 섞였으면 그 사실을 붙인다(조용히 빠지면 싸게 든 줄 안다) */
	function krwText(s) {
		return '약 ' + Math.round(s.krw).toLocaleString('ko-KR') + '원'
			+ (s.unknown ? ' (요금표에 없는 모델 ' + s.unknown + '건 제외)' : '');
	}

	const hhmmss = (d) => (d || new Date()).toTimeString().slice(0, 8);

	/** 고른 모델의 보기 이름 — 안 골랐으면 에이전트 설정 기본값으로 간다 */
	function modelLabel(id) {
		if (!id) return '기본 모델';
		const m = (agentModels.list || []).filter((x) => x.id === id)[0];
		return (m && m.label) || id;
	}

	/**
	 * 다음 판의 예상 소요시간 — **그 모델이 최근에 실제로 걸린 시간**을 서버에 물어본다.
	 *
	 * <p>없으면(첫 판·새 모델) 0 을 돌려준다 — 지어내지 않는다. 그때 무엇을 보여 줄지는 부르는 쪽이 정한다.
	 * 못 물어봐도 판은 그대로 돈다: 예상시간 때문에 화면 만들기가 멈추면 본말이 뒤집힌다.
	 */
	async function runEta(model) {
		try {
			const j = await sapi('ai/eta.do?model=' + encodeURIComponent(model || ''));
			return { ms: Number(j && j.etaMs) || 0, runs: Number(j && j.runs) || 0 };
		} catch (e) {
			return { ms: 0, runs: 0 };
		}
	}

	/**
	 * 한 판의 진행 로그 전문 + 요약을 서버에 남긴다(AI 스튜디오 SQLite TAIS_AI_RUN_LOG · ai/runlog.do).
	 * 진행 창은 닫으면 사라져, 무엇을 확인했고 어디서 틀렸는지 되짚을 길이 없었다. 못 적어도 작업은 그대로다.
	 */
	async function recordRunLog(meta, end) {
		try {
			await sapi('ai/runlog.do', {
				method: 'POST',
				body: JSON.stringify({
					source: 'AGENT', sessionId: meta.sid || '', model: meta.model, screenName: meta.screenName,
					pageId: meta.pageId, menuId: meta.menuId, ok: end.ok, message: end.msg,
					passed: meta.passed, rounds: meta.rounds, changed: meta.changed, calls: meta.calls, krw: meta.krw,
					aiMs: meta.aiMs || 0, startedAt: end.startedAt, endedAt: end.endedAt, totalMs: end.totalMs, lines: end.lines,
				}),
			});
			host.appendOutput('MOCA 새 화면(AI)', '  📝 진행 로그 ' + end.lines.length + '줄을 기록했습니다');
		} catch (e) {
			host.appendOutput('MOCA 새 화면(AI)', '  ⚠ 진행 로그를 서버에 적지 못했습니다(작업은 그대로입니다) — ' + (e.message || e));
		}
	}

	async function recordUsage(calls, sid, goal, runMs) {
		calls = calls || [];
		if (!calls.length) return;
		const { unknown } = krwSum(calls);
		try {
			await sapi('ai/usage.do', {
				method: 'POST',
				/* runMs — 이 판이 실제로 걸린 시간. **다음 판의 「남은 시간」이 이 값을 쓴다**(ai/eta.do).
				   판마다 적어 두지 않으면 예상은 영원히 박아 둔 숫자로 남는다. */
				body: JSON.stringify({ source: 'AGENT', sessionId: sid, goal: goal, calls: calls, runMs: runMs || 0 })
			});
			/* 금액 자체는 바로 위 「AI 요청 종료」 줄이 이미 말했다 — 이 줄은 **장부에 들어갔다**는 확인이다
			   (크레딧 사용 현황 화면에서 다시 볼 수 있다는 뜻). 그래서 같은 수를 또 쓰지 않는다. */
			aiLog('  💰 사용 내역 ' + calls.length + '건을 기록했습니다 (크레딧 사용 현황에서 볼 수 있습니다)'
				+ (unknown ? ' — 요금표에 없는 모델 ' + unknown + '건 포함' : ''));
		} catch (e) {
			aiLog('  ⚠ 사용 내역을 서버에 적지 못했습니다(작업은 계속합니다) — ' + (e.message || e));
		}
	}

	/** 에이전트가 쓴 파일 하나를 글로 받아 온다(못 받으면 빈 문자열 — 그 조각만 빠진다) */
	async function agentFile(cfg, sid, path) {
		try {
			const f = await agentCall(cfg, 'file.do?sessionId=' + encodeURIComponent(sid)
				+ '&path=' + encodeURIComponent(path));
			return (f && f.content) || '';
		} catch (e) {
			aiLog('  ' + path + ' 을 읽지 못해 반영에서 빼고 진행합니다 — ' + ((e && e.message) || ''));
			return '';
		}
	}

	/**
	 * 만든 것을 <b>실행 서버에 반영</b>한다 — 쿼리·테이블·메뉴. 여기까지가 「만들었다」다.
	 *
	 * <p><b>왜 필요한가</b>(2026-09-21 지시) — 에이전트는 저장소에 <b>파일만</b> 쓴다. DB 에도
	 * 돌고 있는 서버에도 손이 닿지 않는다. 그래서 종전에는 만들기가 끝나도
	 * ① 쿼리가 없어 화면을 열면 {@code 등록되지 않은 queryId} 로 죽고
	 * ② 메뉴에 없어 <b>열 방법 자체가 없었다.</b>
	 * 서버에는 <b>재시작 없이 쿼리를 다시 읽는 장치가 이미 있는데</b>(run/newpage.do → reloadMappers)
	 * 이 경로가 그걸 부르지 않고 있었다.
	 *
	 * <p><b>왜 한 번만 부르나</b> — 그 창구가 ddl → mapper+재로딩 → menu 순서를 이미 보장하고,
	 * 열 주소와 요약을 한 벌로 돌려준다. 나눠 부르면 순서와 로그가 갈라진다.
	 *
	 * <p><b>★ 쿼리는 왜 에이전트가 만든 파일 그대로 두면 안 되나</b> — 서버의 매퍼 목록은
	 * <b>기동할 때 고정</b>되고 지금 그 값은 와일드카드가 아니라 파일 이름 목록이다. 새 파일을 만들어
	 * 봐야 <b>재시작 전에는 영원히 안 읽힌다.</b> 그래서 statement 만 뽑아 보내고, 서버가 그것을
	 * {@code MocaMapper.xml} 에 id 단위로 병합한 뒤 다시 읽는다(에이전트가 63KB 짜리 그 파일을
	 * 통째로 다시 쓸 필요가 없다 — 그게 애초에 파일을 나눈 까닭이었다).
	 *
	 * <p>반영이 실패해도 <b>화면 만들기를 실패로 만들지 않는다</b> — 파일은 이미 저장소에 있다.
	 *
	 * @returns 열 수 있는 주소(반영하지 못했으면 빈 문자열)
	 */
	async function applyToRunServer(v, changed, allMenus, sid, P) {
		const files = changed || [];
		const norm = (p) => String(p).replace(/\\/g, '/');
		const page = files.filter((p) => /\/system\/[^/]+\/ui\/page\/[^/]+\.html$/i.test(norm(p)))[0];
		if (!page) { P.skip('apply2', '반영할 업무 화면 파일이 없습니다'); return ''; }

		const project = (/\/system\/([^/]+)\//i.exec(norm(page)) || [])[1] || 'demo';
		const webUrl = norm(page).replace(/^.*?(\/system\/)/i, '$1');
		P.begin('apply2', v.name);
		try {
			const body = { project: project };

			/* ⓪ 화면 파일 — **내용을 실어 보낸다**(2026-09-23). 에이전트는 사람 PC 저장소에 쓰고, 실행 서버는
			   스튜디오를 띄운 서버(운영이면 운영)라 디스크가 다르다. 종전에는 같은 디스크로 가정하고 안 보냈다.
			   서버 쪽 자리는 system/<프로젝트>/ui/<폴더>/ 로 제한돼 있다(newpage.do). */
			const pageFiles = files.filter((p) => /\/system\/[^/]+\/ui\/[^/]+\/[^/]+\.(html|jsp)$/i.test(norm(p)));
			const pages = [];
			for (const pf of pageFiles) {
				const text = await agentFile(v.cfg, sid, pf);
				if (!text) continue;
				const rel = norm(pf).replace(/^.*?(src\/main\/webapp\/)/i, '$1');
				pages.push({ path: rel.startsWith('src/main/webapp/') ? rel : 'src/main/webapp' + norm(pf).replace(/^.*?(\/system\/)/i, '$1'), text: text });
			}
			if (pages.length) body.pages = pages;
			else aiLog('  ⚠ 화면 파일을 에이전트에서 받지 못했습니다 — 이 서버에는 화면이 놓이지 않습니다.');

			/* ① 쿼리 — 에이전트가 `db/query/<화면>.xml` 에 남긴 조각에서 statement 만 뽑는다.
			   ★ 파일째 보내지 않는다 — <?xml?>·<mapper> 루트가 MocaMapper.xml 한복판에 박히면
			     파일이 깨진다. statementsOf 는 statement 엘리먼트만 뽑아 그 사고를 구조로 막는다. */
			const queryFiles = files.filter((p) => /\/db\/query\/.*\.xml$/i.test(norm(p)));
			/* 지시를 어기고 mapper/ 를 건드린 경우도 받아는 준다(버리면 쿼리가 통째로 빠진다) */
			const strayMapper = files.filter((p) => /\/mapper\/.*\.xml$/i.test(norm(p))
				&& !/\/MocaMapper\.xml$/i.test(norm(p)));
			const blocks = [], qids = [];
			for (const mf of queryFiles.concat(strayMapper)) {
				const xml = await agentFile(v.cfg, sid, mf);
				if (!xml) continue;
				const re = /<(select|insert|update|delete)\s+id="([^"]+)"/g;
				const ids = [];
				let m;
				while ((m = re.exec(xml))) ids.push(m[2]);
				const block = M.runModel && M.runModel.statementsOf ? M.runModel.statementsOf(xml, ids) : '';
				if (block) { blocks.push(block); ids.forEach((id) => qids.push(id)); }
			}
			if (blocks.length) body.mapper = { block: blocks.join('\n\n') };

			/* 건드리면 안 되는 것을 건드렸으면 **조용히 넘어가지 않는다** — 둘 다 조용히 망가지는 종류다 */
			if (files.some((p) => /\/mapper\/MocaMapper\.xml$/i.test(norm(p)))) {
				aiLog('  ⚠ 에이전트가 MocaMapper.xml 을 직접 썼습니다 — 그 파일은 62KB 라 통째로 다시 쓰면'
					+ ' 못 읽은 뒷부분이 사라집니다. git diff 로 확인하세요.');
			}
			if (files.some((p) => /application\.ya?ml$/i.test(norm(p)))) {
				aiLog('  ⚠ 에이전트가 application.yml 을 고쳤습니다 — 되돌리세요(매퍼 목록은 건드릴 필요가 없습니다).');
			}
			if (!blocks.length) {
				aiLog('  ⚠ 반영할 쿼리를 찾지 못했습니다 — 화면을 열면 「등록되지 않은 queryId」로 죽을 수 있습니다.');
			}

			/* ② 테이블·샘플데이터 — 에이전트가 db/ddl 에 남긴 것 */
			const ddlFiles = files.filter((p) => /\/db\/ddl\/.*\.sql$/i.test(norm(p)));
			const ddls = [];
			for (const df of ddlFiles) {
				const sql = await agentFile(v.cfg, sid, df);
				if (sql) ddls.push(sql);
			}
			if (ddls.length) body.ddl = { sql: ddls.join('\n') };

			/* ③ 메뉴 — 번호는 **대화상자에서 이미 정해 뒀다**(planPageId). 여기서 다시 계산하지 않는다:
			   다시 계산하면 그 사이 메뉴가 늘었을 때 값이 달라져 «메뉴는 SAM1120, 파일은 SAM1110» 이 된다.
			   옛 판(번호 없이 넘어온 것)만 그 자리에서 뽑는다. */
			let mid = '';
			if (M.MenuId) {
				const rows = allMenus || [];
				mid = v.menuId || M.MenuId.next(v.parent, rows.map((r) => r.id)) || '';
				if (mid) {
					const parent = rows.filter((r) => r.id === v.parent)[0];
					const sibs = rows.filter((r) => (r.pid || '') === v.parent);
					/* 모델의 자리(샘플 › <모델명>)가 아직 없으면 **그룹 행을 먼저 넣는다** — 같은 요청에
					   앞에 실어야 한다(자식이 먼저 들어가면 부모 없는 메뉴가 돼 트리에서 사라진다).
					   URL 이 없는 행이 곧 그룹이다(groupMenus 가 그렇게 가른다). */
					const pre = [];
					if (v.parentNew) {
						pre.push({
							MENU_ID: v.parentNew.id,
							MENU_NM: v.parentNew.nm,
							PARENT_ID: v.parentNew.parentId,
							MENU_URL: null,
							SORT_ORDER: rows.filter((r) => (r.pid || '') === v.parentNew.parentId).length + 1,
							DEPTH: v.parentNew.depth,
							DEFAULT_OPEN: 'N',
							USE_YN: 'Y',
						});
						aiLog('  📂 부모 메뉴 「' + v.parentNew.label + '」 (' + v.parentNew.id + ') 를 새로 만듭니다.');
					}
					body.menu = { rows: pre.concat([{
						MENU_ID: mid,
						MENU_NM: v.name,
						PARENT_ID: v.parent,
						MENU_URL: webUrl.charAt(0) === '/' ? webUrl : '/' + webUrl,
						SORT_ORDER: sibs.length + 1,
						/* 부모가 방금 만든 그룹이면 rows 에 없다 — 그때는 그 그룹의 깊이를 쓴다 */
						DEPTH: (v.parentNew ? Number(v.parentNew.depth)
							: (parent && Number(parent.depth) ? Number(parent.depth) : 1)) + 1,
						/* ★ 이 둘을 빼면 NULL 로 들어가 MERGE 가 통째로 실패한다(메뉴 표의 필수 칸이다).
						   조회 쿼리도 USE_YN='Y' 만 보므로, 비어 있으면 넣어도 안 보인다. */
						DEFAULT_OPEN: 'N',
						USE_YN: 'Y',
					}]) };
				} else {
					aiLog('  ⚠ 부모 [' + v.parent + '] 아래에 빈 메뉴 번호가 없어 메뉴는 건너뜁니다.');
				}
			}

			/* ★ 창구는 ddl → mapper+재로딩 → menu 를 한 요청에서 순서대로 한다. 그래서 **앞 단계가 깨지면
			   뒤가 통째로 안 돈다** — 이미 있는 테이블에 CREATE 를 걸어 500 이 나면 쿼리도 메뉴도 못 들어간다.
			   그 경우 테이블만 빼고 한 번 더 부른다(테이블이 이미 있다는 뜻이므로 빼도 되는 것이다). */
			let res;
			try {
				res = await runPost('run/newpage.do', body);
			} catch (e) {
				if (!body.ddl) throw e;
				aiLog('  ⚠ 테이블 SQL 이 실패했습니다(이미 있는 테이블일 수 있습니다) — 테이블만 빼고 다시 반영합니다: '
					+ ((e && e.message) || ''));
				delete body.ddl;
				res = await runPost('run/newpage.do', body);
			}

			/* ── 무엇을 반영했는지 말한다 — 이 줄이 이 단계의 존재 이유다 ── */
			const bits = [];
			if (res.wrote && res.wrote.length) bits.push('화면 ' + res.wrote.length + '장');
			if (res.mapper) bits.push('쿼리 ' + ((res.mapper.ids || []).length) + '건'
				+ (qids.length ? '(' + qids.join(' · ') + ')' : ''));
			if (res.ddl) bits.push('테이블 ' + (res.ddl.statements || 0) + '문');
			if (res.menu) bits.push('메뉴 ' + (res.menu.merged || 0) + '행');
			aiLog('  🔄 이 서버에 반영했습니다 — ' + (bits.join(' · ') || (res.message || '반영')));

			/* 재로딩이 됐는지는 **응답이 말하게 한다** — 숫자를 지어내면 "됐다는데 안 된다"가 된다 */
			if (res.mapper && res.mapper.reloaded === false) {
				aiLog('  ⚠ 쿼리 파일은 넣었으나 다시 읽지 못했습니다 — 서버를 재시작해야 반영됩니다: '
					+ (res.mapper.error || ''));
			} else if (res.mapper) {
				aiLog('     서버 재시작 없이 바로 씁니다 (쿼리 동적 로드 완료 · 등록된 statement '
					+ (res.mapper.statements || '?') + ')');
			}
			if (res.url) aiLog('     화면: ' + res.url);

			P.done('apply2', (M.runModel && M.runModel.newpageSummary ? M.runModel.newpageSummary(res) : '')
				|| (res.message || '반영'));
			return res.url || '';
		} catch (e) {
			/* 여기서 실패해도 화면은 이미 만들어졌다 — 무엇을 손으로 하면 되는지 말해 주고 넘어간다 */
			const why = (e && e.message) || '이 서버에 반영하지 못했습니다';
			aiLog('  ⚠ 서버 반영 실패 — ' + why);
			aiLog('     만든 파일은 에이전트가 연 저장소에 있습니다(' + webUrl + '). 이 서버에는 아직 없습니다 — 까닭을 고치고 다시 만들거나 배포하세요.');
			P.fail('apply2', why);
			return '';
		}
	}

	async function newPageByAgent(v, groups, allMenus) {
		/* etaMs — 그 단계가 대개 얼마나 걸리는지. 무게(weight)로 남은 시간을 추정하면 첫 단계가 2초에
		   끝나는 바람에 「몇 분짜리 AI 판」을 초 단위로 어림잡는다. 아는 값을 적어 두는 편이 정확하다.
		   (실측 기준 — 저장소 열기 몇 초, 에이전트 한 판 3분 안팎, 되받아 열기 10초 안팎) */
		const rows = [
			{ key: 'open', label: '저장소 열기', weight: 1, etaMs: 5000, state: 'todo' },
			/* ★ 이 값은 **고정이 아니다** — 아래에서 그 모델의 최근 기록으로 덮는다(2026-09-21 지시).
			   여기 적힌 520초는 기록이 없을 때(첫 판·새 모델)만 쓰는 첫 짐작이다. 실측 한 판이 9분 15초였다. */
			{ key: 'run', label: '에이전트가 만드는 중 (계획 → 작업 → 점검)', weight: 12, etaMs: 520000, state: 'todo' },
			{ key: 'apply', label: '만든 것 편집기에 열기', weight: 2, etaMs: 10000, state: 'todo' },
			/* ★ 메뉴 등록까지가 「만들었다」다(2026-09-21 지시: 「생성했으면 볼 수 있게 해줘야지」).
			   종전에는 파일만 만들고 끝나서, 메뉴에 없는 화면은 **사람이 열 방법이 없었다.**
			   에이전트가 메뉴 SQL 파일을 써 두기도 했지만 그 파일을 실행하는 사람이 없다. */
			{ key: 'apply2', label: '실행 서버에 반영 — 쿼리·테이블·메뉴', weight: 1, etaMs: 5000, state: 'todo' },
		];
		/* ── 남은 시간의 근거를 **기록에서 가져온다** (2026-09-21 지시) ─────────────────────
		   박아 둔 9분은 첫 판에만 뜻이 있고 그 뒤로는 근거 없는 숫자다 — 모델마다·설계서마다 몇 배씩 다르다.
		   그래서 그 모델이 **최근에 실제로 걸린 시간**(최근 3판 평균)을 물어 예상에 넣는다.
		   ★ 판을 열기 전에 물어본다 — 진행판이 열린 뒤에 바꾸면 이미 첫 예상이 사람 눈에 찍힌 뒤다.
		   기록이 없으면 위의 첫 짐작(520초)을 그대로 두고, **어느 쪽을 쓰는지 로그에 밝힌다.** */
		const eta = await runEta(v.cfg.model);
		const runRow = rows.filter((r) => r.key === 'run')[0];
		if (eta.ms > 0 && runRow) runRow.etaMs = eta.ms;

		/* 이 판의 요약 — 진행 창이 끝날 때 로그 전문과 함께 서버에 남긴다(AI 스튜디오 SQLite TAIS_AI_RUN_LOG).
		   단계마다 알게 되는 대로 채운다 — 도중에 깨진 판은 모르는 칸이 비어 있는 채로 적힌다(그것도 사실이다). */
		const meta = {
			model: v.cfg.model || agentModels.def || '', screenName: v.name || '', pageId: v.pageId || '', menuId: v.menuId || '',
			sid: '', aiMs: 0, rounds: null, passed: null, changed: null, calls: null, krw: null,
		};
		const P = openProgress('새 화면 만들기 (MOCA 에이전트) — ' + v.name, rows, {
			onEnd: (end) => recordRunLog(meta, end),
		});
		aiLog(eta.ms > 0
			? '예상 소요 ' + mmss(eta.ms) + ' — ' + modelLabel(v.cfg.model) + ' 의 최근 ' + eta.runs + '판 평균입니다.'
			: '예상 소요 ' + mmss(runRow ? runRow.etaMs : 520000) + ' — ' + modelLabel(v.cfg.model)
				+ ' 로 만든 기록이 아직 없어 기본값입니다(이 판이 끝나면 그 시간을 기록해 다음부터 씁니다).');
		/* 대화상자에서 부모 메뉴 칸을 없앴으니(모델이 정한다) **어디에 무슨 이름으로 붙는지 여기서 말한다.**
		   안 적으면 사람은 만들고 난 뒤 메뉴를 뒤져 봐야 안다. */
		if (v.parentLabel) aiLog('붙일 자리: ' + v.parentLabel + (v.menuId ? ' · 메뉴 ' + v.menuId : ''));
		if (v.pageId) aiLog('화면 ID: ' + v.pageId + '  (파일 ' + v.pageId + '.html · 쿼리 ' + v.pageId + '.xml)');
		let sid = '';
		let runStart = null;      // AI 구간이 열려 있으면 그 시각. 실패로 끝나도 끝 줄을 남기려고 둔다
		try {
			/* ① 저장소 열기 */
			P.begin('open', agentModels.repo || '에이전트가 연 저장소');
			/* repo 를 보내지 않는다 — 에이전트가 자기가 연 저장소로 연다(경로 칸을 없앤 까닭) */
			const s = await agentPost(v.cfg, 'session.do', { write: true });
			sid = s.sessionId;
			meta.sid = sid;
			const mcp = s.mcpTools || [];
			aiLog('저장소를 열었습니다: ' + s.repo);
			if (s.warning) { aiLog('  ⚠ ' + s.warning); toast('warn', s.warning); }
			if (s.warningMcp) { aiLog('  ⚠ ' + s.warningMcp); toast('warn', s.warningMcp); }
			P.done('open', mcp.length ? 'MCP ' + mcp.join(' · ') : 'MCP 없음 — 규칙 없이 돕니다');

			/* ② 설계서 — 그림을 **글로 옮기지 않고 그대로** 보낸다. 제목·조회조건·컬럼·버튼이 그림에 있고,
			   사람이 받아쓰는 순간 그 화면에서만 맞는 요약이 된다. 모델이 볼 수 있는 것은 PNG·JPG 뿐이라
			   pptx·pdf 는 못 싣는다 — 그때는 못 싣는다고 말해 준다(조용히 빠지면 "그림대로 안 나왔다"가 된다). */
			let design = null;
			if (v.file || v.item) {
				try {
					/* 내 PC 파일이든 보관함(서버 폴더·구글 드라이브)이든 **바이트**로 만들어 보낸다.
					   ★ 에이전트에 구글 링크를 주지 않는 이유: 그러면 에이전트가 드라이브를 직접 부르게 되고,
					     그 PC 에 구글 자격증명을 둬야 한다. 보관함 파일은 서버가 대신 받아다 주므로
					     (design/file.do) 브라우저는 언제나 바이트를 만들 수 있다 — 에이전트는 구글을 몰라도 된다. */
					const d = v.file
						? await readDesign(v.file)
						: designFromBytes(await designFetch(v.item), v.item.name);
					const where = v.file ? '내 PC' : (v.item.src === 'drive' ? '구글 드라이브' : '서버 보관함');
					if (d && d.b64 && (d.mime === 'image/png' || d.mime === 'image/jpeg')) {
						design = d;
						aiLog('  설계서를 함께 보냅니다: ' + ((v.file ? v.file.name : v.item.name) || '그림') + ' (' + where + ')');
					} else {
						/* pptx·pdf 는 모델에 붙일 수 없다 — 조용히 빼면 "그림대로 안 나왔다"가 된다 */
						const why = '이 설계서는 그림이 아니라 모델에 붙일 수 없습니다(PNG·JPG 만 가능). 내용은 「추가 지시」에 글로 적어 주세요.';
						aiLog('  ⚠ ' + why); toast('warn', why);
					}
				} catch (e) {
					aiLog('  ⚠ 설계서를 읽지 못해 빼고 진행합니다 — ' + ((e && e.message) || ''));
				}
			}

			/* ③ 한 판 — 계획·작업·점검은 에이전트가 스스로 돈다 */
			P.begin('run', '규칙·스키마를 스스로 찾아봅니다 (몇 분 걸립니다)');
			host.setStatusBarMessage('MOCA 에이전트 — ' + v.name + ' 만드는 중…');
			const runBody = { sessionId: sid, goal: agentGoal(v, groups) };
			if (v.cfg.model) runBody.model = v.cfg.model;   // 비우면 에이전트 설정 기본값
			if (design) { runBody.image = design.b64; runBody.mime = design.mime; }

			/* AI 에 맡긴 구간을 **시작·종료 두 줄로 감싼다**(2026-09-21 지시). 이 한 번의 호출 안에서
			   모델이 여러 판 돌기 때문에, 감싸 두지 않으면 몇 분짜리 공백이 무엇을 기다리는 시간인지
			   알 수 없다. 끝 줄에는 **그 사이에 나간 돈**을 같이 적는다 — 돈은 늦게 알수록 쓸모가 없다. */
			runStart = new Date();
			aiLog('  ▶ AI 요청 시작  ' + hhmmss(runStart) + ' · 모델 ' + modelLabel(v.cfg.model));

			/* ── 도는 동안 계속 흘려 준다(2026-09-21 지시: 「10분이 넘었는데 소식이 없어」) ──
			   run.do 는 한 판이 **다 끝나야** 답한다. 그래서 에이전트에 진행 창구(progress.do)를 내고
			   여기서 몇 초마다 새 줄만 받아 온다. 번호(from→next)로 이어 받으므로 같은 줄을 두 번 찍지 않는다.
			   ★ 구경이 끊겨도 일은 멈추지 않는다 — 폴링 실패는 조용히 넘긴다. */
			const pump = { on: true, from: 0 };
			try { pump.from = (await agentCall(v.cfg, 'progress.do?from=0')).next || 0; } catch (e) { }
			(async function watch() {
				let quiet = 0;
				while (pump.on) {
					await new Promise((ok) => setTimeout(ok, 2000));
					if (!pump.on) break;
					try {
						const p = await agentCall(v.cfg, 'progress.do?from=' + pump.from);
						if (p.next != null) pump.from = p.next;
						const lines = p.lines || [];
						lines.forEach((l) => aiLog('    ' + l.text));
						/* 모델 한 번이 몇 분 걸릴 때는 새 줄이 안 나온다 — 그 침묵이 「멈춤」으로 읽히지 않게
						   가끔 살아 있다고 말해 준다(30초마다 한 번). */
						quiet = lines.length ? 0 : quiet + 1;
						if (quiet && quiet % 15 === 0) aiLog('    … 모델이 생각 중입니다 (' + mmss(Date.now() - runStart) + ' 경과)');
					} catch (e) { /* 진행 창구가 없는 옛 에이전트거나 잠깐 끊긴 것 — 본 일은 계속 돈다 */ }
				}
			})();

			let r;
			try { r = await agentRun(v.cfg, runBody); }
			finally { pump.on = false; }

			const runEnd = new Date();
			const runMs = runEnd - runStart;                    // 다음 판의 예상 소요시간이 될 값(usage 와 함께 적는다)
			const took = mmss(runMs);
			runStart = null;                                    // 끝 줄을 찍었다 — 아래 catch 가 또 찍지 않게
			const use = krwSum(r.usage);
			aiLog('  ■ AI 요청 종료  ' + hhmmss(runEnd) + ' · ' + took + ' 걸림 · '
				+ use.n + '회 호출 · 예상 과금 ' + krwText(use));
			Object.assign(meta, {
				aiMs: runMs, rounds: r.rounds || 0, passed: !!r.passed, changed: (r.changed || []).length, calls: use.n,
				krw: use.n && use.unknown === use.n ? null : use.krw,   // 전부 요금표 밖이면 「모름」 — 0원과 다르다
			});

			(r.log || []).forEach((line) => aiLog('  ' + line));
			P.done('run', (r.rounds || 0) + '회차 · ' + (r.passed ? '점검 통과' : '지적 남음')
				+ ' · ' + krwText(use));
			if (!r.passed) aiLog('  ⚠ 점검이 통과하지 못한 채 끝났습니다 — 아래 정리를 읽어 보세요.');
			if (r.summary) aiLog(r.summary);

			/* 쓴 값을 적어 둔다 — **파일을 못 썼어도 돈은 나갔다.** 그래서 성공 여부보다 먼저 적는다.
			   실패해도 화면 만들기를 멈추지 않는다: 계량 때문에 업무가 멈추면 사람은 계량을 꺼 버린다. */
			await recordUsage(r.usage, sid, agentGoal(v, groups), runMs);


			/* ③ 만든 것 되받아 열기 — 「바뀐 파일」은 모델의 말이 아니라 실제로 쓴 목록이다 */
			const changed = r.changed || [];
			if (!changed.length) {
				P.skip('apply', '쓴 파일이 없습니다');
				P.end('에이전트가 파일을 쓰지 않았습니다 — 위 기록을 보세요.', false);
				return;
			}
			P.begin('apply', changed.length + '개');
			const prefix = wsRootPrefix();
			let opened = 0;
			for (const p of changed) {
				try {
					const f = await agentCall(v.cfg, 'file.do?sessionId=' + encodeURIComponent(sid) + '&path=' + encodeURIComponent(p));
					await putFile(prefix + p, f.content, opened === 0);
					opened++;
				} catch (e) {
					aiLog('  ' + p + ' 을 가져오지 못했습니다 — ' + ((e && e.message) || ''));
				}
			}
			P.done('apply', opened + '개 열었습니다');

			/* ④ 메뉴 등록 — 여기까지 해야 사람이 **열어 볼 수 있다**(2026-09-21 지시).
			   에이전트는 파일만 쓸 수 있고 운영/개발 DB 에는 손이 닿지 않는다. 실제로 지난 판은
			   `db/menu-a4.sql` 을 써 두고 끝났는데, 그 파일을 실행하는 사람이 없어 메뉴에 안 떴다.
			   메뉴 행을 넣는 창구는 이미 있다(run/newpage.do 의 ④ 메뉴 MERGE) — 부르기만 하면 된다. */
			const openUrl = await applyToRunServer(v, changed, allMenus, sid, P);
			P.next([
				'편집기에서 내용을 확인하고 Ctrl+S 로 저장하세요(저장해야 작업 공간·커밋에 들어갑니다).',
				'에이전트는 이미 ' + s.repo + ' 에 파일을 썼습니다 — 그 저장소를 쓰는 서버는 다시 띄우거나 반영하세요.',
			].concat(openUrl ? ['쿼리·메뉴를 서버에 반영했습니다 — [화면 열기] 로 바로 볼 수 있습니다(재시작 불필요).'] : []));
			if (openUrl) P.open('화면 열기', openUrl);   // 이 서버의 화면(실행 서버 = 이 서버)
			P.end(opened + '개를 열었습니다 — 저장 전에 확인하세요.', true);
		} catch (e) {
			const msg = (e && e.message) || '에이전트 호출에 실패했습니다';
			/* AI 구간 안에서 깨졌으면 **끝 줄을 반드시 남긴다** — 시작만 찍히고 끝이 없으면
			   아직 도는 중인지 끝난 건지 읽는 사람이 알 수 없다. 금액은 알 길이 없다(응답을 못 받았다). */
			if (runStart) {
				const end = new Date();
				meta.aiMs = end - runStart;
				aiLog('  ■ AI 요청 종료(실패)  ' + hhmmss(end) + ' · ' + mmss(end - runStart)
					+ ' 걸림 · 과금액은 응답을 못 받아 알 수 없습니다(쓴 돈은 있을 수 있습니다)');
				runStart = null;
			}
			aiLog('  실패: ' + msg);
			P.fail(null, msg);
			P.end(msg, false);
			toast('error', msg);
		} finally {
			host.setStatusBarMessage('');
			/* 세션은 닫는다 — 파일은 저장소에 그대로 남는다. 실패해도 조용히 넘어간다(이미 보고했다) */
			if (sid) { try { await agentCall(v.cfg, 'session.do?id=' + encodeURIComponent(sid), { method: 'DELETE' }); } catch (e) { } }
		}
	}

	/** 대화상자 — 모델·부모 메뉴·화면명·템플릿·설계서 */
	/* ── 준비 화면 (2026-09-23 지시) ─────────────────────────────────────────────
	   생성 화면을 바로 열면 모델 칸은 「기본 모델」 하나, 설계서 칸은 「없음」으로 떠서 무엇이 안 된 건지
	   알 수 없었다 — 다른 기기에서 처음 열면 주소·출입증이 아직 없어 모델 목록을 받아 오지 못한 것이다.
	   그래서 먼저 **에이전트를 잇고(모델 목록) 보관함을 읽은 뒤** [다음]으로 생성 화면을 연다.
	   돌려주는 값: { designItems } — 읽어 둔 설계서 목록(생성 화면이 다시 읽지 않는다). 취소면 undefined. */
	function dialogAgentPrep(o) {
		return new Promise((resolve) => {
			openDlg((d) => {
				const cfg = aiCfg();
				d.appendChild(el('h4', null, 'AI 화면 — 준비'));
				d.appendChild(el('p', 'dim', '에이전트를 잇고 설계서 보관함을 읽은 뒤 생성 화면을 엽니다.'));
				const row = (label, node) => { const r = el('label', 'frow'); r.appendChild(el('span', 'fl', label)); r.appendChild(node); d.appendChild(r); return node; };

				const aUrl = el('input'); aUrl.type = 'text'; aUrl.value = cfg.agent || AI_DEFAULTS.agent; aUrl.placeholder = 'https://….trycloudflare.com 또는 http://localhost:8090';
				const aTok = el('input'); aTok.type = 'password'; aTok.value = cfg.agentToken || ''; aTok.placeholder = '터널로 열었을 때만 (MOCA_AGENT_TOKEN)';
				row('에이전트 주소', aUrl);
				row('출입증', aTok);
				const conn = el('button', 'tb', '연결 확인'); conn.type = 'button';
				const st1 = el('div', 'prep-st');
				const w1 = el('div', 'fparts'); w1.appendChild(conn); d.appendChild(w1); d.appendChild(st1);

				const reread = el('button', 'tb', '설계서 다시 읽기'); reread.type = 'button';
				const st2 = el('div', 'prep-st');
				const w2 = el('div', 'fparts'); w2.appendChild(reread); d.appendChild(w2); d.appendChild(st2);

				let agentOk = false, designDone = false, designItems = null;
				let auto = false;   // 저장된 주소로 스스로 이은 판 — 둘 다 ✔ 면 사람이 [다음]을 누르기 전에 넘어간다(2026-09-23 지시: 한 번 넣었으면 다음부터 안 넣게)
				const next = el('button', 'tb pri', '다음 →');
				const sync = () => {
					next.disabled = !(agentOk && designDone);
					next.title = next.disabled ? (agentOk ? '설계서 보관함을 읽는 중입니다' : '에이전트에 먼저 연결하세요 — 주소·출입증을 넣고 [연결 확인]') : '';
					if (auto && agentOk && designDone && designItems !== null) { auto = false; setTimeout(() => done({ designItems: designItems }), 250); }
				};

				async function connect() {
					const c = { agent: aUrl.value.trim(), agentToken: aTok.value.trim() };
					agentOk = false; sync();
					if (!c.agent) { st1.textContent = '에이전트 주소를 입력하세요.'; aUrl.focus(); return; }
					if (agentUnreachableHere(c)) { st1.textContent = '이 기기에서는 localhost 를 부를 수 없습니다 — 에이전트 창에 찍힌 터널 주소(https://….trycloudflare.com)와 출입증을 넣으세요.'; aUrl.focus(); return; }
					st1.textContent = '연결 중…'; conn.disabled = true;
					try {
						const j = await agentCall(c, 'models.do');
						agentModels.list = j.models || []; agentModels.def = j.defaultModel || ''; agentModels.repo = '';
						try { const h = await agentCall(c, 'health.do'); if (h && h.repo) agentModels.repo = String(h.repo).replace(/\\/g, '/'); } catch (e) { }
						if (!agentModels.list.length) { st1.textContent = '연결은 됐지만 모델 목록이 비었습니다 — 에이전트 설정(ANTHROPIC_API_KEY)을 확인하세요.'; return; }
						agentOk = true;
						st1.textContent = '✔ 연결됨 — 모델 ' + agentModels.list.length + '개' + (agentModels.repo ? ' · 저장소 ' + agentModels.repo : '');
						saveAiCfg(Object.assign(aiCfg(), c));   // 생성 화면과 다음번 준비 화면이 이 값을 그대로 쓴다
					} catch (e) {
						if (auto) {
							/* 저장된 주소가 죽었다(임시 터널은 에이전트를 다시 띄우면 주소가 바뀐다). 죽은 주소를 칸에 그대로 두면
							   「새로 넣어야 한다」를 사람이 못 알아챈다(2026-09-23 지시) — 칸을 비우고 옛 주소는 안내에만 남긴다. */
							auto = false;
							st1.textContent = '✖ 저장된 주소(' + c.agent + ')로 연결되지 않습니다 — 에이전트 창에 찍힌 새 터널 주소를 넣고 [연결 확인]을 누르세요.';
							aUrl.value = '';
							aUrl.placeholder = '새 에이전트 주소 (https://….trycloudflare.com)';
							setTimeout(() => aUrl.focus(), 0);
						} else {
							st1.textContent = '✖ ' + ((e && e.message) || '연결 실패');
						}
					} finally { conn.disabled = false; sync(); }
				}
				async function readDesign() {
					designDone = false; sync();
					if (!(o.caps && o.caps.drive)) {
						designItems = []; designDone = true;
						st2.textContent = '보관함 없음 — 생성 화면에서 [파일찾기]로 이 PC 의 파일을 씁니다.';
						sync(); return;
					}
					st2.textContent = '구글 드라이브 보관함을 읽는 중…'; reread.disabled = true;
					try {
						designItems = await designList('drive');
						st2.textContent = designItems.length ? '✔ 설계서 ' + designItems.length + '건' : '보관함이 비어 있습니다 — 생성 화면에서 [파일찾기]로 올릴 수 있습니다.';
					} catch (e) {
						designItems = null;
						st2.textContent = '✖ 보관함을 읽지 못했습니다 — ' + ((e && e.message) || '');
					} finally { designDone = true; reread.disabled = false; sync(); }
				}
				conn.onclick = connect;
				reread.onclick = readDesign;

				const done = (v) => { closeDlg(); resolve(v); };
				const btns = el('div', 'btns');
				const no = el('button', 'tb', '취소'); no.onclick = () => done(undefined);
				next.onclick = () => done({ designItems: designItems });
				btns.appendChild(no); btns.appendChild(next);
				d.appendChild(btns);
				sync();
				d.onkeydown = (e) => { if (e.key === 'Escape') done(undefined); else if (e.key === 'Enter' && e.target.tagName === 'INPUT') connect(); };

				readDesign();
				/* 주소가 이미 맞춰져 있으면 바로 이어 본다 — 매번 [연결 확인]을 누르게 하지 않는다.
				   다른 기기에서 처음이면(localhost 기본값) 부르지 않고 무엇을 넣을지만 말한다. */
				if (aUrl.value.trim() && !agentUnreachableHere({ agent: aUrl.value.trim() })) { auto = true; connect(); }
				else { st1.textContent = '에이전트 창에 찍힌 터널 주소와 출입증을 넣고 [연결 확인]을 누르세요.'; setTimeout(() => aUrl.focus(), 0); }
			});
		});
	}

	function dialogNewPageAi(o) {
		return new Promise((resolve) => {
			openDlg((d) => {
				const cfg = aiCfg();
				d.appendChild(el('h4', null, '새 화면 만들기 (AI)'));
				const err = el('div', 'err');
				const row = (label, node) => { const r = el('label', 'frow'); r.appendChild(el('span', 'fl', label)); r.appendChild(node); d.appendChild(r); return node; };

				const mdl = el('select');
				/* ── 모델 칸 = **에이전트가 쓸 AI 모델** (2026-09-21 지시) ──────────────────────
				   종전에는 이 칸이 「어느 경로로 만들까」였다(브라우저 파이프라인 / 에이전트). 그 구조는
				   **MOCA 를 모르는 경로를 고를 수 있게** 만들어 놨던 것이 문제였다 — 실제로 브라우저 경로로
				   만든 SAM1201 이 <select data-m-type="selectbox"> 처럼 네이티브 태그에 컴포넌트를 선언했다
				   (MCP 가 없어 명세를 못 봤다). **에이전트는 이제 필수**이고, 사람이 고르는 것은 그 안에서
				   쓸 모델뿐이다. 목록은 서버가 답한다(/agent/models.do) — 화면에 박아 두면 모델이 늘 때마다
				   배포해야 하고, 그 서버가 정말 부를 수 있는 모델인지 화면은 알 길이 없다. */
				const opts = (agentModels.list || []).map((m) => ({ v: m.id, t: m.label + (m.note ? ' — ' + m.note : '') }));
				if (!opts.length) opts.push({ v: '', t: '기본 모델 (에이전트 설정값)' });
				opts.forEach((x) => { const op = el('option', null, x.t); op.value = x.v; mdl.appendChild(op); });
				mdl.value = opts.some((x) => x.v === cfg.model) ? cfg.model : opts[0].v;
				row('모델', mdl);

				/* ★ 에이전트 주소·출입증 칸은 **맨 아래**에 만든다 (2026-09-21 지시) — 아래쪽 「이어서
				   에이전트 칸」 주석을 보라. 여기서는 값만 먼저 만들어 둔다(위쪽 코드가 읽지 않으므로
				   자리만 잡아 두면 된다). 한 번 맞춰 놓으면 다시 볼 일이 없는 설정이라 위에 있을 이유가 없다. */
				const aUrl = el('input'); aUrl.type = 'text'; aUrl.value = cfg.agent || AI_DEFAULTS.agent; aUrl.placeholder = 'http://localhost:8090';
				const aTok = el('input'); aTok.type = 'password'; aTok.value = cfg.agentToken || ''; aTok.placeholder = '터널로 열었을 때만 (MOCA_AGENT_TOKEN)';

				/* ── 부모 메뉴는 **화면에서 없앴다** — 모델이 정한다 (2026-09-21 지시) ──────────────
				   「샘플 › <모델명>」이 언제나 답이다. 사람이 고를 수 있게 두면 모델은 Opus 인데 부모는
				   sonnet5 인 판이 섞여 나중에 무엇이 무엇인지 알 수 없다. 고를 것도 아니고 바꿀 것도 아니라
				   **줄 자체를 두지 않는다**(라벨까지 — 2026-09-21 지시). 어디에 붙었는지는 만든 뒤
				   진행판 로그와 메뉴에 그대로 보인다.
				   그 자리가 아직 없으면 만든다(parentNew → 메뉴 등록 때 그룹 행을 같이 넣는다). */
				const par = { value: '' };            // 뒤쪽 코드가 읽는 자리를 유지(칸만 없앴다)
				let parNew = null;
				let parLabel = '';
				const syncParent = () => {
					const r = resolveModelParent(mdl.value, o.groups, o.allMenus);
					if (!r) { par.value = ''; parNew = null; parLabel = ''; return; }
					par.value = r.id; parNew = r.isNew ? r : null;
					parLabel = r.label + ' (' + r.id + ')' + (r.isNew ? ' — 새로 만듭니다' : '');
				};

				/* 모델을 바꿔도 **다른 칸은 그대로 있어야 한다**(2026-09-21 지시: 「오푸스나 하이쿠를 골라도
				   똑같이 동작해야 하는데 상태 체크하는 것들이 다 사라진다」).
				   ★ 원인: 종전 syncModel 이 lateSync.fn(**true**) 로 불러 「만들 단계」를 늘 숨겨 버렸다.
				     열 때는 lateSync.fn(mdl.value === 'agent') = false 라 보였으므로, **한 번이라도 모델을
				     건드리면 그때부터 사라지는** 모양이었다. 브라우저 길이 없어진 지금 숨길 까닭도 없다 —
				     모델 바꾸기가 건드리는 것은 부모 메뉴 하나뿐이다. */
				mdl.onchange = syncParent;
				syncParent();

				const nm = el('input'); nm.type = 'text'; nm.placeholder = '화면명 (메뉴에 그대로 보입니다)';
				row('화면명', nm);

				/* 템플릿은 **선택**이다 — 기본은 「자동」이고, 설계서를 본 AI 가 ui/templates 에서 고른다(2026-09-20 지시).
				   사람이 굳이 골격을 정하고 싶을 때만 직접 고른다. */
				const tpl = el('select');
				const tplAuto = el('option', null, '자동 — 설계서를 보고 AI 가 고릅니다'); tplAuto.value = ''; tpl.appendChild(tplAuto);
				o.templates.forEach((t) => { const op = el('option', null, t.label); op.value = t.id; tpl.appendChild(op); });
				tpl.value = '';   // 기본은 자동
				const tplRow = row('템플릿', tpl);

				/* ── 설계서 — 한 줄로 끝낸다 (2026-09-21 지시) ───────────────────────────
				   종전에는 「어디서 가져올지(소스)」 + 「내 PC 파일」 + 「이력에서 고르기」 세 줄이었다.
				   설계서는 **구글 드라이브 한 곳**에만 모으기로 해서(cafe24 디스크를 쓰지 않는다) 고를 이유가 없어졌다.
				     · 고르는 칸  — 드라이브에 있는 설계서 목록(원본 파일명 그대로)
				     · [파일찾기] — 고르는 즉시 드라이브로 올라가 목록 맨 위에 붙고 선택된다
				     · [미리보기] — 고른 것을 AnyView 창으로
				   ★ 드라이브가 없는 곳(포터블·오프라인)에서는 고른 파일을 **올리지 않고 그 자리에서** 쓴다.
				      그런 곳까지 못 쓰게 만들 이유는 없어서, 목록에 「(이 PC)」 항목으로 넣어 같은 칸에서 고르게 한다. */
				const driveOn = !!(o.caps && o.caps.drive);
				const dsrc = { value: driveOn ? 'drive' : 'file' };   // 종전 코드가 읽는 자리를 유지(고르는 칸은 없앴다)

				const histWrap = el('div', 'fparts');
				const hist = el('select'); hist.style.flex = '1';
				const pick = el('button', 'tb', '파일찾기'); pick.type = 'button';
				const histView = el('button', 'tb', '미리보기'); histView.type = 'button'; histView.disabled = true;
				const file = el('input'); file.type = 'file'; file.accept = DS().acceptAttr(); file.hidden = true;
				histWrap.appendChild(hist); histWrap.appendChild(pick); histWrap.appendChild(histView); histWrap.appendChild(file);
				const histRow = row('설계서', histWrap);
				histRow.parentElement.title = driveOn
					? '고른 파일은 바로 구글 드라이브 보관함에 올라갑니다.'
					: '이 서버에는 보관함이 없어, 고른 파일을 올리지 않고 그대로 씁니다.';

				let items = [];                                    // 고를 수 있는 설계서(드라이브 + 이 PC 에서 고른 것)
				let blobUrl = '';                                  // 이 PC 파일 미리보기용
				const curItem = () => (hist.value === '' ? null : items[Number(hist.value)] || null);
				const openView = (url) => { const w = window.open(url, 'mocaDesignView'); if (!w) toast('warn', '팝업이 막혀 설계서를 열지 못했습니다 — 이 사이트의 팝업을 허용하세요.'); };

				/** 목록을 다시 그린다. sel 은 선택해 둘 항목(없으면 선택 안 함) */
				function drawItems(sel) {
					hist.innerHTML = '';
					const none = el('option', null, items.length ? '- 설계서를 고르세요 -' : '- 보관된 설계서 없음 -');
					none.value = ''; hist.appendChild(none);
					items.forEach((it, i) => {
						const op = el('option', null, it.localFile ? it.name + '  (이 PC)' : DS().label(it));
						op.value = String(i); hist.appendChild(op);
					});
					const at = sel ? items.indexOf(sel) : -1;
					hist.value = at >= 0 ? String(at) : '';
					histView.disabled = !curItem();
				}

				histView.onclick = () => {
					const it = curItem(); if (!it) return;
					if (it.localFile) {
						if (!blobUrl) blobUrl = URL.createObjectURL(it.localFile);
						openView(DS().viewUrlRaw(DESIGN_VIEWER, blobUrl, it.name));
					} else openView(DS().viewUrl(DESIGN_VIEWER, '', it));
				};
				hist.onchange = () => { histView.disabled = !curItem(); };

				/* [파일찾기] — 고르는 즉시 올린다. 「만들기」까지 미루면 그때서야 실패를 알게 되고,
				   목록에도 안 보여서 방금 고른 것이 어디 있는지 사람이 알 수 없다. */
				pick.onclick = () => { file.value = ''; file.click(); };
				file.onchange = async () => {
					const f = file.files && file.files[0];
					if (!f) return;
					blobUrl = '';
					if (!driveOn) {                               // 보관함이 없는 곳 — 올리지 않고 그대로 쓴다
						const local = { name: f.name, src: 'file', localFile: f };
						items = [local].concat(items.filter((it) => !it.localFile));
						drawItems(local);
						return;
					}
					const done = busy('「' + f.name + '」 올리는 중…');
					try {
						const it = await designUploadProgress(f, (pct) => {
							if (pct === -2) done.msg('구글 드라이브에 저장하는 중…');
							else if (pct < 0) done.msg('올리는 중…');
							else done.msg('올리는 중… ' + pct + '%', pct);
						});
						done.msg('목록을 다시 읽는 중…');
						await fillHistory(it ? it.name : f.name);
						toast('info', '설계서를 드라이브에 올렸습니다: ' + ((it && it.name) || f.name));
					} catch (e) {
						toast('error', '드라이브에 올리지 못했습니다 — ' + ((e && e.message) || ''));
						aiLog('설계서 업로드 실패 — ' + ((e && e.message) || ''));
					} finally { done.close(); }
				};

				async function fillHistory(keepName) {
					if (!driveOn) { drawItems(items.filter((it) => it.localFile)[0]); return; }
					hist.innerHTML = ''; const wait = el('option', null, '불러오는 중…'); wait.value = ''; hist.appendChild(wait);
					let list = [];
					try { list = await designList('drive'); }
					catch (e) {
						/* 오류 문구를 고르는 칸에 박지 않는다 — 고를 것이 없다는 말만 하고, 까닭은 툴팁·AI 기록에 남긴다(2026-09-19 지시) */
						items = [];
						drawItems(null);
						hist.title = '보관함을 읽지 못했습니다 — ' + ((e && e.message) || '');
						aiLog('설계서 보관함(구글 드라이브)을 읽지 못해 목록을 비웠습니다 — ' + ((e && e.message) || ''));
						return;
					}
					hist.title = '';
					items = list;
					drawItems(keepName ? items.filter((it) => it.name === keepName)[0] : null);
				}
				/* 준비 화면이 읽어 둔 목록이 있으면 그대로 쓴다 — 같은 것을 두 번 읽지 않는다 */
				if (o.designItems) { items = o.designItems; drawItems(null); }
				else fillHistory('');

				/* 어디까지 만들지 — 풀스택이 기본이고, 일부는 사람이 만들거나 이미 있는 것을 연결한다(2026-09-20 지시) */
				/* ── 만들 단계 — **전부 켜진 것이 풀스택**이고, 한두 개 끄면 그것만 빼고 만든다(2026-09-20 지시).
				   이 프로젝트가 애초에 만들지 않는 것(컨트롤러·서비스·DAO)은 끌 수 없는 「생략」으로 두고 까닭을 적는다 —
				   "안 만든다" 가 아니라 "공통을 쓴다" 는 사실이 보여야 한다. */
				const PMD = M.pipelineModel;
				const sel = Object.assign(PMD.defaultSelection(), cfg.steps || {});
				const stepsBox = el('div', 'stepsel');
				/* 체크 상자 자체가 무엇을 만드는지 보여 준다 — 그 아래 「모든 단계를 만듭니다」 안내는 없앴다(2026-09-21 지시).
				   테이블 칸도 없어져 여기서 보이고 숨길 것이 남지 않았다. 훅은 남겨 둔다(단계를 다시 늘릴 때 쓸 자리). */
				const syncSteps = () => { };
				PMD.STEPS.forEach((s) => {
					const lab = el('label', 'stepsel-it');
					const cb = el('input'); cb.type = 'checkbox';
					cb.checked = s.fixed === 'skip' ? false : sel[s.key] !== false;
					cb.disabled = !!s.fixed;                      // 필수·고정생략은 끄고 켤 수 없다
					cb.onchange = () => { sel[s.key] = cb.checked; syncSteps(); };
					lab.appendChild(cb);
					lab.appendChild(el('span', 'nm', s.label));
					if (s.fixed === 'skip') { lab.classList.add('off'); lab.appendChild(el('span', 'why', '생략 — ' + s.why)); }
					else if (s.fixed === 'on') lab.appendChild(el('span', 'why', '필수'));
					lab.title = s.desc + (s.why ? '\n' + s.why : '');
					stepsBox.appendChild(lab);
				});
				/* 「설계서·테이블 없이 뼈대만」 체크와 「모든 단계를 만듭니다」 안내는 없앴다 (2026-09-21 지시).
				   테이블 칸이 사라지고 지시문이 주인공이 되면서 둘 다 뜻이 흐려졌다 —
				   근거는 설계서 또는 지시문으로 충분하고(basisCheck), 단계는 체크 상자가 이미 보여 준다. */
				const stepWrap = el('div');
				stepWrap.appendChild(stepsBox);
				row('만들 단계', stepWrap);

				/* 테이블 칸은 없앴다 (2026-09-21 지시) — 쓸 표는 설계서나 아래 지시문에서 읽으면 되고,
				   칸을 따로 두면 「여기 적은 것」과 「설계서에 적힌 것」이 어긋날 때 무엇이 이기는지 사람이 알 수 없다.
				   값은 빈 문자열로 남겨 둔다 — 뒤쪽(tableNameFor)은 그대로 「설계서에서 읽기」로 흐른다. */
				const tbl = { value: '' };
				syncSteps();

				/* 템플릿은 늘 숨긴다 (2026-09-21 지시). 기본값 「자동」이면 설계서를 본 AI 가 고르고,
				   에이전트는 아예 스스로 정한다 — 사람이 고를 일이 없는데 칸만 남아 있었다.
				   「만들 단계」는 **늘 보인다** — 모델을 바꿨다고 사라지지 않는다(위 syncParent 주석 참조). */
				tplRow.parentElement.hidden = true;
				stepWrap.parentElement.hidden = false;

				/* 지시문 — 라벨 없이 줄 전체를 쓴다(2026-09-21 지시). 테이블·템플릿 칸을 없앤 만큼
				   필요한 것은 전부 여기 적는다. 좁은 칸에 라벨까지 달면 길게 쓰지 못한다. */
				const note = el('textarea'); note.rows = 4; note.className = 'note-wide';
				note.placeholder = '무엇을 만들지 적습니다 — 쓸 테이블, 조회조건, 목록 컬럼, 특별히 다르게 할 것.\n예) TDEMO_AI_NEWS 목록. 저장 없이 조회만 · 분류는 selectbox · 발행일 기간 조건';
				d.appendChild(note);

				/* ── 이어서 에이전트 칸 — 맨 아래다 (2026-09-21 지시) ───────────────────────────
				   주소·출입증은 **한 번 맞춰 두면 다시 볼 일이 없는 설정**이다. 매번 적는 화면명·설계서·
				   지시문보다 위에 있으면 눈이 먼저 거기에 걸려, 정작 매번 정해야 할 것이 아래로 밀린다.
				   그렇다고 접어 숨기지는 않는다 — 에이전트가 안 떠 있을 때 여기부터 봐야 하기 때문이다. */
				const aRow = row('에이전트 주소', aUrl);
				aRow.parentElement.title = 'moca-agent 를 띄운 주소입니다(java -jar moca-agent/target/moca-agent-0.1.0.jar).';
				/* 저장소 경로 칸은 없앴다(2026-09-21 지시) — **에이전트가 연 저장소가 곧 답**이라
				   사람이 적을 것이 없다. 받아 적게 하면 오타 한 글자로 엉뚱한 곳에 파일이 생긴다.
				   어디에 쓰는지는 [생성] 뒤 진행판 「저장소 열기」 줄에 그대로 보인다. */
				/* 출입증 — 에이전트를 터널로 바깥에 내놓았을 때만 필요하다(자기 PC 에서만 쓰면 비워 둔다) */
				const aTokRow = row('출입증', aTok);
				aTokRow.parentElement.title = '에이전트를 인터넷에 내놓았다면 그 서버의 MOCA_AGENT_TOKEN 과 같은 값을 넣으세요. 자기 PC 에서만 쓰면 비워 둡니다.';

				const done = (v) => { closeDlg(); resolve(v); };
				const btns = el('div', 'btns');
				const no = el('button', 'tb', '취소'); no.onclick = () => done(undefined);
				const okb = el('button', 'tb pri', '생성');
				okb.onclick = () => {
					const name = nm.value.trim();
					if (!name) { err.textContent = '화면명을 입력하세요.'; nm.focus(); return; }
					/* 설계서 또는 쓸 테이블 중 하나는 있어야 한다 — 없으면 여기서 멈춘다(예외를 켜면 통과) */
					const basis = M.aiPageModel.basisCheck({
						hasDesign: !!curItem(),   // 고르는 칸 하나로 합쳤다 — 드라이브 것이든 이 PC 것이든 여기 담긴다
						table: tbl.value, note: note.value, skeleton: false,
					});
					if (basis) { err.textContent = basis; return; }
					{
						if (!aUrl.value.trim()) { err.textContent = '에이전트 주소를 입력하세요(예: http://localhost:8090).'; aUrl.focus(); return; }
					}
					/* 부모 메뉴 칸은 없앴지만 **못 정했으면 여기서 멈춘다** — 그냥 만들면 메뉴에 안 붙어
					   사람이 열 방법이 없는 화면이 나온다. 까닭까지 말해 준다(「샘플」 그룹이 없다). */
					if (!par.value) { err.textContent = '부모 메뉴를 정하지 못했습니다 — 메뉴에 「샘플」 그룹을 먼저 만드세요.'; return; }
					const cfg2 = { model: mdl.value, parent: par.value, designSrc: dsrc.value, steps: sel, agent: aUrl.value.trim(), agentToken: aTok.value.trim() };
					saveAiCfg(cfg2);
					/* 메뉴 번호·화면 ID 를 **여기서** 정한다 — 에이전트가 파일명을 짓기 전에 알아야 한다 */
					const plan = planPageId(par.value, parNew, o.allMenus);
					done({
						cfg: cfg2, parent: par.value, parentNew: parNew, parentLabel: parLabel,
						menuId: plan.menuId, pageId: plan.pageId,
						name: name, tpl: tpl.value, note: note.value.trim(),
						designSrc: dsrc.value, steps: sel, table: tbl.value.trim().toUpperCase(), skeleton: false,
						/* 고른 것 한 개를 아래 두 칸으로 나눠 넘긴다 — 뒤쪽 코드는 종전 그대로 쓴다.
						   · item — 보관함(드라이브)에 있는 것. 이미 올라가 있으니 [만들기] 때 올릴 일이 없다
						   · file — 보관함이 없는 곳에서 고른 이 PC 파일. 종전처럼 그 자리에서 읽어 쓴다 */
						file: (curItem() && curItem().localFile) || null,
						item: (curItem() && !curItem().localFile) ? curItem() : null,
					});
				};
				btns.appendChild(no); btns.appendChild(okb);
				d.appendChild(err); d.appendChild(btns);
				d.onkeydown = (e) => { if (e.key === 'Escape') done(undefined); else if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'file') okb.click(); };
				setTimeout(() => nm.focus(), 0);
			});
		});
	}

	/**
	 * AI 가 설계서에서 읽어 낸 사양을 보여 주고 확인받는다.
	 * 설계서 양식은 프로젝트마다 달라 코드가 규칙으로 맞출 수 없다 — **판단은 모델이 하고, 사람이 한 번 본다.**
	 * 고칠 것이 있으면 JSON 을 그 자리에서 고친다(뒤 단계는 고친 사양을 그대로 따른다).
	 */
	async function reviewSpec(spec, plan) {
		const pick = await dialogReviewSpec(spec, plan);
		if (!pick) return null;                                   // 취소 — 만들지 않는다
		if (pick === 'ok') return spec;
		const edited = await dialogInput({
			prompt: '사양 고치기 (JSON)',
			value: JSON.stringify(spec, null, 1),
			multiline: true,
			validateInput: (s) => { try { JSON.parse(s); return null; } catch (e) { return 'JSON 형식이 아닙니다: ' + e.message; } },
		});
		if (edited === undefined) return null;
		const re = M.aiPageModel.parseSpec(edited);
		if (!re) { toast('warn', '고친 사양을 읽지 못해 원래 사양으로 진행합니다.'); return spec; }
		return re;
	}

	async function aiNewPage() {
		/* 이 작업 공간이 MOCA 저장소인지 — 메뉴 SQL·매퍼·템플릿이 있어야 /newpage 와 같은 결과를 낼 수 있다 */
		const menuF = wsFind(/db\/sync\/040-tdemo_menu\.sql$/i);
		const mapF = wsFind(/mapper\/MocaMapper\.xml$/i);
		const NPM = M.newpageModel, AIM = M.aiPageModel;
		if (!NPM || !AIM || !M.MenuId || !M.designStore) { toast('error', '번들(moca-studio.js)이 낡았습니다 — Ctrl+F5 로 새로 받아 보세요.'); return; }

		let menuSql = '', mapperXml = '';
		if (menuF) { try { menuSql = await wsText(menuF); } catch (e) { } }
		if (mapF) { try { mapperXml = await wsText(mapF); } catch (e) { } }

		/* ── 부모 메뉴 목록을 어디서 얻나 ──────────────────────────────────────
		   ① 작업 공간의 메뉴 SQL(db/sync/040-tdemo_menu.sql) — 포터블 저장소의 구조
		   ② 없으면 **실행 서버의 DB**(/studio/run/menus.do) — 이 저장소는 메뉴 원본이 DB 다
		   둘 다 없을 때만 멈춘다. 종전에는 ①만 보고 바로 멈춰서, 파일이 없는 저장소에서는
		   메뉴가 멀쩡히 있는데도 「새 화면(AI)」이 아예 열리지 않았다(2026-09-21). */
		let groups = [], allMenus = [];
		if (menuSql) {
			try { allMenus = NPM.menuRows(NPM.parseMenuSql(menuSql)); groups = NPM.groupMenus(allMenus); }
			catch (e) { aiLog('메뉴 SQL 을 읽지 못해 실행 서버에서 가져옵니다 — ' + ((e && e.message) || '')); }
		}
		if (!groups.length) {
			/* menuRows 는 {rows:[{MENU_ID,…}]} 를 받는다 — 서버 응답이 그 모양 그대로다.
			   ★ 이 서버(스튜디오를 띄운 서버)의 DB 에서 읽는다 — 운영이면 운영 메뉴다. 다른 서버를 묻지 않는다(2026-09-23). */
			try {
				const j = await runGet('run/menus.do?project=demo');
				allMenus = NPM.menuRows({ rows: j.rows || [] });
				groups = NPM.groupMenus(allMenus);
				aiLog('부모 메뉴를 이 서버에서 읽었습니다(' + (j.table || 'DB') + ') — ' + groups.length + '개');
			} catch (e) {
				/* 운영이면 대개 로그인(승인 계정) 문제, 로컬이면 서버가 꺼진 것 — 서버가 말한 까닭을 그대로 보여 준다 */
				const why = (e && e.message) || '응답 없음';
				aiLog('메뉴 조회 실패 — ' + why);
				toast('warn', '부모 메뉴를 읽지 못했습니다 — ' + why
					+ (e && e.status === 401 ? ' (오른쪽 위에서 GitHub 로그인 후 다시 누르세요)' : ''));
				return;
			}
		}
		if (!groups.length) { toast('warn', '화면을 붙일 그룹 메뉴가 없습니다.'); return; }

		/* 템플릿 — 작업 공간의 ui/templates 가 단일 소스, 없으면 번들 사본 */
		const tplList = [];
		for (const [p, f] of ws.files) if (/\/ui\/templates\/(LIST|LIST_DETAIL)\.html$/i.test(p)) tplList.push({ id: p, key: (p.split('/').pop() || '').replace(/\.html$/i, '').toUpperCase(), label: /LIST_DETAIL/i.test(p) ? '목록+상세 (LIST_DETAIL)' : '목록 (LIST)', get: () => wsText(f) });
		if (!tplList.length) for (const [n, t] of Object.entries(M.TEMPLATES || {})) tplList.push({ id: 'bundle:' + n, key: (n.split('/').pop() || '').replace(/\.html$/i, '').toUpperCase(), label: (/LIST_DETAIL/i.test(n) ? '목록+상세 (LIST_DETAIL)' : '목록 (LIST)') + ' · 번들', get: async () => t });
		if (!tplList.length) { toast('warn', 'ui/templates 의 템플릿(LIST·LIST_DETAIL)을 찾지 못했습니다.'); return; }
		tplList.sort((a, b) => (a.label < b.label ? -1 : 1));

		const caps = await loadDesignCaps();
		/* 준비 화면 먼저 — 에이전트를 잇고(모델 목록) 보관함을 읽은 뒤에야 생성 화면을 연다(2026-09-23 지시).
		   종전에는 loadAgentModels 로 조용히 받아 오다 실패하면 「기본 모델」 하나만 보여서 무엇이 안 된 건지 알 수 없었다. */
		const prep = await dialogAgentPrep({ caps: caps });
		if (!prep) return;
		/* allMenus 도 넘긴다 — 부모(샘플 › 모델명)와 메뉴 번호·화면 ID 를 대화상자에서 정하기 때문이다 */
		const v = await dialogNewPageAi({ groups: groups, allMenus: allMenus, templates: tplList, caps: caps, designItems: prep.designItems });
		if (!v) return;

		/* ── 에이전트 길 ── 여기서 갈린다.
		   아래(브라우저 길)는 단계를 나눠 모델을 여러 번 부르고 조각을 조립한다 — 스튜디오에 MCP 가 없어
		   규칙·카탈로그를 프롬프트에 베껴 싣기 때문에 단계를 잘게 쪼개야 한다.
		   에이전트 길은 서버가 MCP 로 규칙·명세를 직접 찾아보고 저장소에 직접 쓴다 — 조립이 필요 없다. */
		/* 에이전트가 필수다(2026-09-21 지시) — 브라우저 파이프라인으로 가는 갈림길을 없앴다.
		   그 길은 MCP 가 없어 MOCA 명세를 못 보고, 실제로 네이티브 태그에 컴포넌트를 선언하는 사고를 냈다. */
		await newPageByAgent(v, groups, allMenus); return;

		const tpl = tplList.filter((t) => t.id === v.tpl)[0] || tplList[0];   // 자동이면 일단 첫 템플릿으로 뼈대를 잡고, 사양을 받은 뒤 AI 가 고른 것으로 바꾼다

		/* 여기서부터는 몇 분이 걸린다 — 무엇을 하고 있는지 덮개로 계속 보여 준다 */
		/* 단계 계획 — 고른 것 + 상황(설계서 유무)을 반영해 모니터에 그대로 넘긴다.
		   생략은 처음부터 「생략」으로 뜨고 까닭이 옆에 붙는다. */
		const PMD = M.pipelineModel;
		const planRows = PMD.plan(v.steps, { designPicked: !!(v.file || v.item), hasOwnDesign: !!v.file });
		const P = openProgress('새 화면 만들기 (AI) — ' + v.name, planRows);
		const stepOn = (k) => { const r = planRows.filter((x) => x.key === k)[0]; return !r || r.state !== 'skip'; };
		const quit = (step, msg) => { P.fail(step, msg); P.end(msg, false); };   // 멈출 때 — 덮개에 까닭을 남긴다

		/* ── 고른 설계서 ──
		   내 PC 파일은 종전대로 저장소에 같이 넣고, 보관함(폴더·드라이브)에서 고른 것은 **이미 거기 있으므로 옮기지 않는다**.
		   모델에 그림으로 붙일 수 있는 것은 PNG·JPG 뿐이라(멀티모달 입력), pptx·pdf 는 [보기] 로 사람이 보고
		   .md·.txt 처럼 글자로 된 설계서는 프롬프트에 글로 싣는다(design-import 가 pptx 도형에서 뽑아 둔 것). */
		let img = null, designRel = '', designNote = '', designSaved = '';
		P.begin('design');
		if (v.file) {
			try { img = await readDesign(v.file); }
			catch (e) { toast('error', '설계서 파일을 읽지 못했습니다 — ' + (e && e.message)); quit('design', '설계서 파일을 읽지 못했습니다 — ' + (e && e.message)); return; }
			/* 보관함(드라이브)을 골랐으면 [만들기] 한 번으로 보관까지 끝낸다 — 다음부터 이력에서 고를 수 있다.
			   보관에 실패해도 화면은 그대로 만든다(설계서는 이미 읽어 두어 모델에 붙이는 데 지장이 없다). */
			P.done('design', v.file.name);
			if (v.designSrc === 'drive') {
				P.begin('store', '구글 드라이브에 올리는 중…');
				try {
					const it = await designUpload(v.file);
					designSaved = 'drive';
					aiLog('설계서를 구글 드라이브 보관함에 올렸습니다: ' + ((it && it.name) || v.file.name));
					P.done('store', '구글 드라이브');
				} catch (e) {
					aiLog('구글 드라이브 보관함에 올리지 못했습니다 — ' + ((e && e.message) || ''));
					toast('warn', '설계서를 드라이브에 보관하지 못했습니다(화면은 그대로 만듭니다) — ' + ((e && e.message) || ''));
					P.fail('store', (e && e.message) || '올리지 못했습니다 (화면은 계속 만듭니다)');
				}
			} else P.skip('store', '보관함을 고르지 않았습니다');
		} else if (v.item) {
			try { img = designFromBytes(await designFetch(v.item), v.item.name); }
			catch (e) { toast('error', '보관함에서 설계서를 받지 못했습니다 — ' + (e && e.message)); quit('design', '보관함에서 설계서를 받지 못했습니다 — ' + (e && e.message)); return; }
			designRel = DS().designRel(caps, v.item);   // 폴더 보관함일 때만 — 머리 주석에 그 경로를 적는다
			P.done('design', v.item.name + ' (이력)');
			P.skip('store', '이미 보관함에 있습니다');
		} else {
			P.skip('design', '설계서 없이 만듭니다');
			P.skip('store', '해당 없음');
		}
		const designName = v.file ? v.file.name : v.item ? v.item.name : '';
		if (img && !img.attachable) {
			if (designIsText(designName)) designNote = designText(img.bytes).slice(0, 8000);
			else toast('warn', designName + ' 은(는) 그림이 아니라 모델에 붙이지 못합니다 — [보기]로 확인하고 필요한 내용은 「추가 지시」에 적어 주세요.');
		}
		const attach = img && img.attachable ? img : null;   // 모델에 그림으로 보낼 것만
		if (designName) aiLog('설계서: ' + designName + ' (' + (v.item ? (v.item.src === 'drive' ? '구글 드라이브' : '서버 보관함') : '내 PC') + ')'
			+ (attach ? ' — 그림으로 첨부' : designNote ? ' — 글로 첨부 ' + designNote.length + '자' : ' — 모델 첨부 없음'));
		const note = [v.note, designNote ? '설계서 원문(' + designName + '):\n' + designNote : ''].filter(Boolean).join('\n');

		/* 경로 앞머리 — 로컬 폴더는 루트 폴더 이름이 앞에 붙는다. 메뉴 SQL 경로에서 그대로 떼어 쓴다 */
		const base = menuF.path.replace(/src\/main\/resources\/db\/sync\/040-tdemo_menu\.sql$/i, '');
		const DESIGN_DIR = base + 'src/main/webapp/system/demo/ui/design/';

		let plan;
		P.begin('plan');
		/* 템플릿을 사람이 안 골랐으면(자동) AI 가 고른다 — 목록·설명은 저장소의 ui/templates 에서 온다.
		   프로젝트가 템플릿을 늘리면 그대로 선택지가 된다(코드에 이름을 박지 않는다). */
		const autoTpl = !v.tpl;
		const tplHints = tplList.map((x) => ({ key: x.key, desc: x.label }));
		let tplText = await tpl.get();   // 자동이면 사양을 받은 뒤 AI 가 고른 템플릿으로 바뀐다
		/* 「템플릿 선택」 줄 — 사람이 직접 골랐으면 여기서 끝난다. 「자동」이면 사양을 읽은 뒤
		   AI 가 고르므로 그때 다시 적는다(아래 autoTpl 블록). 어느 쪽이든 무엇을 골랐는지 보이게 한다. */
		let tplPicked = false;
		const pickTpl = (note) => { tplPicked = true; P.done('tpl', note); };
		if (!autoTpl) pickTpl('템플릿 ' + tpl.label + ' 를 선택하였습니다 (직접 고름)');
		else P.begin('tpl', '설계서를 보고 AI 가 고릅니다…');
		const makePlan = (forceId) => NPM.planPage({
			menuSql: menuSql, mapperXml: mapperXml, template: tplText,
			parent: v.parent, name: v.name, MenuId: M.MenuId, by: 'Web Studio(AI)', id: forceId || undefined,
			/* 머리 주석의 설계서 경로 — 저장소에 실제로 들어갈 때만 적는다. 드라이브에 보관한 것은 저장소에 없으므로 적지 않는다 */
			design: (pid) => (designRel ? { designRel: designRel }
				: v.file && img && (ws.kind === 'local' || designSaved !== 'drive')
					? { designRel: 'src/main/webapp/system/demo/ui/design/' + pid + img.ext } : {}),
		});
		try { plan = makePlan(); }
		catch (e) { toast('error', (e && e.message) || '화면을 만들지 못했습니다'); quit('plan', (e && e.message) || '화면을 만들지 못했습니다'); return; }

		let pagePath = base + 'src/main/webapp/system/demo/ui/page/' + plan.pid + '.html';
		if (ws.files.has(pagePath)) {
			/* 전에 만들다 만 화면이 남아 있는 경우다(화면만 저장하고 메뉴 SQL 을 안 저장하면 같은 번호가 다시 나온다).
			   멈춰 버리면 사람이 할 수 있는 게 없어서, 어떻게 할지 물어보고 이어 간다(2026-09-20 지시). */
			const pick = await dialogButtons('warning', '화면 파일이 이미 있습니다',
				pagePath + '\n\n덮어쓰면 그 파일의 지금 내용은 사라집니다. 다음 번호로 만들면 새 메뉴 ID 로 따로 만듭니다.',
				[{ title: '덮어쓰기', act: 'over' }, { title: '다음 번호로 만들기', act: 'next' }]);
			if (!pick) { quit('plan', '이미 있는 화면이라 멈췄습니다 — ' + pagePath); return; }
			if (pick.act === 'next') {
				/* 메뉴 SQL 의 번호 + 저장소에 파일이 있는 번호를 모두 건너뛴다 */
				const taken = NPM.menuRows(NPM.parseMenuSql(menuSql)).map((r) => r.id);
				let found = false;
				for (let i = 0; i < 20; i++) {
					taken.push(plan.id);
					const nid = M.MenuId.next(v.parent, taken);
					if (!nid) break;
					try { plan = makePlan(nid); }
					catch (e) { quit('plan', (e && e.message) || '다음 번호를 잡지 못했습니다'); return; }
					pagePath = base + 'src/main/webapp/system/demo/ui/page/' + plan.pid + '.html';
					if (!ws.files.has(pagePath)) { found = true; break; }
				}
				if (!found) { quit('plan', '빈 메뉴 번호를 찾지 못했습니다 — 부모 메뉴를 바꾸거나 기존 화면을 지우세요.'); return; }
				aiLog('  같은 번호가 이미 있어 다음 번호로 잡았습니다 → ' + plan.pid + ' · 메뉴 [' + plan.id + ']');
			} else {
				aiLog('  이미 있는 화면을 덮어씁니다 — ' + pagePath);
			}
		}
		P.done('plan', plan.pid + ' · 메뉴 [' + plan.id + ']');

		/* ── AI 에게 화면 채우기 ── */
		let html = '', problems = [], spec = null;   // spec 은 ⑥ 쿼리·⑦ 테이블 단계도 쓴다(try 밖에서 선언)
		const stop = host.setStatusBarMessage('새 화면 ' + plan.pid + ' — 모델에 요청 중…');
		/* 모델이 할 일을 **작게 나눠** 시킨다(2026-09-20 지시) — 한 번에 화면 전체를 받으면 몇 분 동안 아무것도
		   안 보이고, 틀려도 어디서 틀렸는지 모른다. ① 사양(JSON) ② 조회조건 조각 ③ 컬럼 조각 으로 나눠 받고
		   조립은 템플릿 구조를 아는 이쪽이 한다. 사양을 못 읽으면 예전처럼 한 번에 받는 길로 되돌아간다. */
		try {
			const catalog = store.index ? AIM.catalogSummary(store.index, { max: 8000 }) : '';
			const modelNm = v.cfg.model === 'qwen' ? 'Qwen(' + v.cfg.qwenModel + ')' : 'Sonnet 5';

			/* ① 사양 — 설계서를 보고 조건·컬럼 목록만 받는다(응답이 작아 금방 온다) */
			/* ★ 단계 문구는 **실제로 무엇을 보냈는지** 그대로 적는다 — 아무것도 안 보냈는데 「설계서를 읽는 중」이라고
			   띄우면, 결과가 엉뚱해도 사람은 모델이 못 읽었다고 오해한다(2026-09-20 지적). */
			P.begin('spec', attach ? (modelNm + ' 이 설계서 그림(' + designName + ')을 읽는 중…')
				: designNote ? (modelNm + ' 이 설계서 글(' + designName + ')을 읽는 중…')
				: (modelNm + ' 이 화면명만 보고 사양을 잡는 중… (설계서 없음)'));
			/* ★ 사양 뽑기는 **에이전트로** 한다(2026-09-20 지시) — 설계서가 「OO 테이블의 주요 컬럼」이라고만 적어도
			   모델이 get_schema·read_file 로 스스로 찾아보고 한 번에 채운다. 우리가 재료를 미리 짐작해 실어 보내지 않는다. */
			const specText0 = AIM.specPrompt({ plan: plan, hasImage: !!attach, note: note, templates: autoTpl ? tplHints : null });
			/* ★ 에이전트가 DB 를 볼 수 있는지 **먼저** 본다 — 여기가 막혀 있으면 설계서가 테이블을 가리켜도
			   모델은 컬럼을 확인할 길이 없어 결국 빈 채로 답한다(2026-09-20 실사고: 운영 스튜디오에는 /studio/run 이 없다). */
			if (!(await dbReachable())) {
				/* 실행 서버는 이 서버로 고정이다 — 다른 주소를 묻지 않는다. 운영이면 로그인(승인 계정) 문제다 */
				aiLog('  데이터베이스를 보지 못합니다(이 서버의 /studio/run) — 컬럼을 스스로 확인하지 못할 수 있습니다. 운영이면 승인된 계정으로 로그인했는지 보세요.');
			}
			const userContent = [];
			if (attach) userContent.push({ type: 'image', source: { type: 'base64', media_type: attach.mime, data: attach.b64 } });
			userContent.push({ type: 'text', text: M.agentTools.TOOL_GUIDE + '\n\n' + specText0 });
			let specText = await askAgent(v.cfg, userContent, (line) => P.begin('spec', '찾아보는 중 — ' + line.slice(0, 60)));
			spec = AIM.parseSpec(specText);
			if (!spec) {
				/* 설명으로 흘렀을 뿐인 경우가 많다 — 까닭을 남기고 **JSON 만** 달라고 한 번 더 묻는다(한 방에 다시 만드는 것보다 싸다) */
				const why1 = AIM.specFailure(specText);
				aiLog('  사양(JSON)을 읽지 못했습니다 — ' + why1);
				aiLog('  모델이 보낸 답(그대로): ' + (String(specText || '').trim().slice(0, 500) || '(빈 응답)'));
				P.begin('spec', 'JSON 이 아니라 다시 묻는 중… (' + why1.split('→')[0].trim() + ')');
				specText = await askModel(v.cfg, AIM.specRetryPrompt(specText), attach);
				spec = AIM.parseSpec(specText);
				if (spec) aiLog('  다시 물어 사양을 받았습니다.');
			}
			/* ★ 그림을 보냈는데 읽은 글이 없으면 **그림을 안 본 것**이다 — 그대로 두면 근거 없는 사양으로 화면이 만들어진다.
			   한 번은 「그림부터 읽어라」로 다시 묻는다(2026-09-20 실사고: 그림을 보냈는데 일반 컬럼이 나왔다). */
			const readBad = spec && AIM.readFailure(spec, !!attach);
			if (readBad) {
				aiLog('  ' + readBad + ' — 그림부터 읽으라고 다시 묻습니다');
				P.begin('spec', '그림을 안 본 것 같아 다시 묻는 중…');
				const again = AIM.parseSpec(await askModel(v.cfg, AIM.specPrompt({ plan: plan, hasImage: true, note: note, templates: autoTpl ? tplHints : null }), attach));
				if (again && (again.read || []).length) { spec = again; aiLog('  다시 물으니 그림에서 ' + spec.read.length + '줄을 읽었습니다.'); }
				else aiLog('  다시 물어도 그림을 읽지 못했습니다 — 사양을 사람이 확인해 주세요.');
			}


			if (spec) {
				P.done('spec', (attach ? ('그림에서 ' + (spec.read || []).length + '줄 읽고 ') : designNote ? '글 보고 ' : '설계서 없이 ') + '조건 ' + spec.conditions.length + '개 · 컬럼 ' + spec.columns.length + '개'
					+ (spec.period ? ' · 기간조회' : '') + (spec.editable ? ' · 저장' : ' · 조회전용')
					+ (spec.table ? ' · ' + spec.table + (spec.newTable ? '(새로)' : '(기존)') : ''));

				/* 읽어 낸 사양을 사람이 한 번 본다 — 설계서 양식은 프로젝트마다 달라 모델 판단이 흔들릴 수 있다.
				   그 자리를 코드 규칙으로 메우는 대신 **보고 고치는 지점**을 둔다. 고치면 뒤 단계가 그대로 따른다. */
				const okSpec = await reviewSpec(spec, plan);
				if (!okSpec) { quit('spec', '사양 확인에서 멈췄습니다'); return; }
				spec = okSpec;

				/* AI 가 고른 템플릿이 지금 쓰는 것과 다르면 **같은 화면 ID 로 뼈대를 다시 만든다**.
				   (템플릿은 골격이라 나중에 바꿀 수 없다 — 조각을 끼우기 전에 갈아야 한다) */
				if (autoTpl && spec.template) {
					const want = tplList.filter((x) => x.key === String(spec.template).toUpperCase())[0];
					if (want && want.id !== tpl.id) {
						try {
							tplText = await want.get();
							plan = makePlan(plan.id);
							aiLog('  템플릿: ' + want.label + ' (AI 가 설계서를 보고 고름)');
							pickTpl('템플릿 ' + want.label + ' 를 선택하였습니다 (AI 가 설계서를 보고 고름)');
						} catch (e) {
							aiLog('  템플릿을 바꾸지 못했습니다 — ' + ((e && e.message) || ''));
							pickTpl('템플릿 ' + tpl.label + ' 를 선택하였습니다 (바꾸지 못해 그대로)');
						}
					} else if (want) {
						aiLog('  템플릿: ' + want.label + ' (AI 선택 — 지금 것과 같음)');
						pickTpl('템플릿 ' + want.label + ' 를 선택하였습니다 (AI 선택)');
					} else {
						pickTpl('템플릿 ' + tpl.label + ' 를 선택하였습니다 (AI 가 고른 것이 목록에 없어 기본값)');
					}
				}
				aiLog('  사양: ' + (spec.title || plan.name) + ' — 조건 ' + spec.conditions.map((c) => c.label).join('·')
					+ ' / 컬럼 ' + spec.columns.map((c) => c.label).join('·'));

				/* ② 조회조건 한 줄 */
				let conds = '';
				if (!stepOn('cond')) {
					P.skip('cond', '이번에는 만들지 않음 — 템플릿의 기본 조건을 그대로 둡니다');
				} else {
					P.begin('cond', modelNm + ' 이 조회조건을 만드는 중…');
					conds = AIM.extractFragment(await askModel(v.cfg, AIM.condPrompt({ spec: spec, catalog: catalog }), null));
					P.done('cond', conds ? conds.length.toLocaleString() + '자' : '못 받아 템플릿 그대로');
				}

				/* ③ 목록 컬럼 줄들 */
				let cols = '';
				if (!stepOn('cols')) {
					P.skip('cols', '이번에는 만들지 않음 — 템플릿의 예시 컬럼을 그대로 둡니다');
				} else {
					P.begin('cols', modelNm + ' 이 목록 컬럼을 만드는 중…');
					cols = AIM.extractFragment(await askModel(v.cfg, AIM.colsPrompt({ spec: spec, catalog: catalog }), null));
					P.done('cols', cols ? (cols.match(/data-m-col=/g) || []).length + '개' : '못 받아 템플릿 그대로');
				}

				/* ④ 조립 — 골격은 손대지 않는다(모델에게 다시 쓰게 하면 그때마다 새로 틀릴 기회만 준다) */
				P.begin('build');
				const built = AIM.assemble(plan.page, { conds: conds, cols: cols, spec: spec });
				html = built.html;
				built.notes.forEach((n) => aiLog('  ' + n));
				P.done('build', built.notes.length ? '손볼 곳 ' + built.notes.length + '건 (기록 참고)' : '완료');
			} else {
				/* 사양을 못 읽었다 — **왜**인지 보여 주고(2026-09-20 지시), 안전망으로 화면 전체를 한 번에 받는다 */
				const why = AIM.specFailure(specText);
				P.fail('spec', why);
				aiLog('  다시 물어도 사양을 못 읽었습니다 — ' + why);
				aiLog('  모델이 보낸 답(그대로): ' + (String(specText || '').trim().slice(0, 500) || '(빈 응답)'));
				aiLog('  → 한 번에 만드는 길로 갑니다.');
				P.skip('cond', '한 번에 만드는 길'); P.skip('cols', '한 번에 만드는 길');
				let rules = '';
				const rulesF = wsFind(/moca-rules\.md$/i);
				if (rulesF) { try { rules = await wsText(rulesF); } catch (e) { aiLog('  규칙 원문을 읽지 못해 핵심 규칙만 싣습니다 — ' + ((e && e.message) || '')); } }
				P.begin('build', modelNm + ' 이 화면 전체를 만드는 중…');
				const prompt = AIM.buildPrompt({
					plan: plan, template: plan.page, rules: rules, hasImage: !!attach, note: note, catalog: catalog,
				});
				html = AIM.extractPage(await askModel(v.cfg, prompt, attach));
				P.done('build', html ? html.length.toLocaleString() + '자' : '화면을 받지 못했습니다');
			}

			/* 「스크립트 작성」 줄을 여기서 닫는다 — 조회·저장 함수($p.fn_search 등)는 템플릿이 갖고 있고
			   조립 단계에서 화면에 들어간다. 따로 만드는 단계가 없다 보니 표시도 없어 「예정」으로 남아 있었다
			   (막대가 94% 에서 멈추던 까닭의 나머지 절반 · 2026-09-21). */
			/* 사양을 못 읽었거나 AI 가 템플릿을 고르지 않은 길로 왔으면 「템플릿 선택」 줄이 열린 채 남는다 —
			   무엇으로 만들었는지는 이미 정해져 있으니(지금 쓰는 템플릿) 여기서 닫는다. */
			if (!tplPicked) pickTpl('템플릿 ' + tpl.label + ' 를 선택하였습니다');

			if (!stepOn('script')) P.skip('script', '이번에는 만들지 않음');
			else P.done('script', '템플릿 함수 사용 — 화면 조립에 포함');

			P.begin('check');
			problems = AIM.checkPage(html, plan);
			if (html && problems.length) {
				aiLog('  규칙 위반 ' + problems.length + '건 — 한 번 고치게 한다');
				problems.forEach((p) => aiLog('   · ' + p));
				host.setStatusBarMessage('새 화면 ' + plan.pid + ' — 규칙 위반을 고치는 중…');
				P.begin('check', '규칙 위반 ' + problems.length + '건 — 모델에게 고치게 하는 중…');
				const again = AIM.extractPage(await askModel(v.cfg, AIM.fixPrompt(problems, html), null));
				if (again) { const p2 = AIM.checkPage(again, plan); if (p2.length <= problems.length) { html = again; problems = p2; } }
			}
			P.done('check', problems.length ? '남은 확인거리 ' + problems.length + '건' : '이상 없음');
		} catch (e) {
			aiLog('  실패: ' + (e && e.message));
			P.fail(null, (e && e.message) || '실패');
			const go = await dialogButtons('warning', 'AI 호출에 실패했습니다.', (e && e.message) + '\n\n뼈대만 만들까요? (조회조건·컬럼은 사람이 채웁니다)', ['뼈대만 만들기']);
			if (!go) { stop.dispose(); P.end('취소했습니다', false); return; }
			P.log('AI 없이 뼈대만 만듭니다.');
		}
		stop.dispose();

		/* ── ⑥ 쿼리 · ⑦ 테이블 — 풀스택(2026-09-20 지시). 모델이 SQL 을 쓰고, 코드가 검사해서 매퍼·db/ddl 에 넣는다.
		   단계를 끄면 그 단계는 「생략」으로 남는다 — 사람이 만든 것·이미 있는 테이블을 연결하는 길이다(2026-09-20). */
		const wantSql = stepOn('sql') && !!spec;
		/* 설계서를 읽은 모델이 **이미 있는 테이블**이라고 판단했으면 만들지 않는다 —
		   그대로 만들면 남의 테이블에 CREATE·INSERT 를 하게 된다(예: TDEMO_BIGDATA). */
		const existingByDesign = !!(spec && spec.table && spec.newTable === false);
		const wantDdl = stepOn('ddl') && !!spec && !existingByDesign;
		const table = AIM.tableNameFor(plan, v.table, spec);   // 칸에 적은 것 > 설계서에서 읽은 것 > 화면 ID
		let ddlSql = '', tableCols = [];
		if (wantSql && !wantDdl && !v.table && !(spec && spec.table)) {
			toast('warn', '쓸 테이블을 못 찾았습니다 — 칸도 비었고 설계서에서도 못 읽었습니다. ' + table + ' 로 잡으니, 없는 테이블이면 조회가 안 됩니다.');
		}

		/* ⑦ 테이블을 **먼저** 만든다 — 그래야 쿼리를 그 테이블의 실제 컬럼으로 쓸 수 있다.
		   종전에는 쿼리가 먼저라 사양(REG_DT)과 테이블(REG_DATE)이 갈라져도 아무도 몰랐고,
		   화면을 열어 조회할 때서야 "Column T.REG_DT not found" 로 죽었다(2026-09-20 실사고). */
		if (!wantDdl) P.skip('ddl', !spec ? '사양이 없어 건너뜁니다' : existingByDesign ? '설계서가 가리키는 기존 테이블입니다(' + table + ')' : '이미 있는 테이블을 씁니다(' + table + ')');
		else {
			P.begin('ddl', table + ' 을 만드는 중…');
			try {
				const text = await askModel(v.cfg, AIM.ddlPrompt({ plan: plan, spec: spec, table: table, note: v.note }), null);
				const sql = AIM.extractFragment(text) || String(text || '').trim();
				const bad = AIM.checkDdl(sql, plan, spec, table);
				if (bad.length) {
					bad.forEach((b) => aiLog('  테이블 문제: ' + b));
					P.fail('ddl', bad[0] + (bad.length > 1 ? ' 외 ' + (bad.length - 1) + '건' : '') + ' — 테이블은 사람이 만드세요');
				} else {
					ddlSql = sql;
					tableCols = AIM.columnsOfDdl(sql);
					P.done('ddl', table + ' (' + tableCols.length + '컬럼) + 샘플 데이터');
				}
			} catch (e) { aiLog('  테이블 만들기 실패 — ' + ((e && e.message) || '')); P.fail('ddl', (e && e.message) || '실패'); }
		}

		/* 이미 있는 테이블을 쓸 때는 **그 테이블의 실제 컬럼**을 찾아 둔다 — 모델이 짐작하면 없는 컬럼으로 쿼리가 나간다.
		   ① 저장소의 db/ddl/<테이블>.sql  ② 실행 서버에 물어보기(/studio/run/columns.do)  순서로 본다. */
		if (wantSql && !wantDdl && !tableCols.length) {
			const ddlF = wsFind(new RegExp('db/ddl/' + table + '\\.sql$', 'i'));
			if (ddlF) {
				try { tableCols = AIM.columnsOfDdl(await wsText(ddlF)); } catch (e) { /* 못 읽으면 서버에 물어본다 */ }
				if (tableCols.length) aiLog('  테이블 컬럼(db/ddl): ' + tableCols.join(', '));
			}
			if (!tableCols.length) {
				try {
					const j = await runGet('run/columns.do?table=' + encodeURIComponent(table));
					if (j && j.found) { tableCols = j.columns || []; aiLog('  테이블 컬럼(실행 서버): ' + tableCols.join(', ')); }
					else aiLog('  실행 서버에 ' + table + ' 이 없습니다 — 컬럼을 확인하지 못했습니다');
				} catch (e) { aiLog('  테이블 컬럼을 물어보지 못했습니다 — ' + ((e && e.message) || '')); }
			}
			if (!tableCols.length) toast('warn', table + ' 의 컬럼을 확인하지 못했습니다 — 쿼리가 없는 컬럼을 쓸 수 있습니다. db/ddl 에 정의를 두거나 실행 서버를 띄워 주세요.');
		}

		/* ⑥ 쿼리 — 테이블의 컬럼 목록을 모델에 주고, 받은 뒤에도 그 목록과 대조한다 */
		if (!wantSql) P.skip('sql', stepOn('sql') ? '사양이 없어 건너뜁니다' : '이번에는 만들지 않음');
		else {
			P.begin('sql', '테이블 ' + table + ' 기준으로 쿼리를 쓰는 중…');
			try {
				const ask = { plan: plan, spec: spec, table: table, existing: !wantDdl, note: v.note, columns: tableCols };
				const sqlText = await askModel(v.cfg, AIM.sqlPrompt(ask), null);
				const sqls = AIM.parseSql(sqlText);
				const bad = sqls ? AIM.checkSql(sqls, plan, spec, tableCols) : ['목록 SQL 을 받지 못했습니다.'];
				if (bad.length) {
					bad.forEach((b) => aiLog('  쿼리 문제: ' + b));
					aiLog('  모델이 보낸 SQL(그대로): ' + String(sqlText || '').trim().slice(0, 500));
					P.fail('sql', bad[0] + (bad.length > 1 ? ' 외 ' + (bad.length - 1) + '건' : '') + ' — 뼈대를 그대로 둡니다');
				} else {
					const applied = NPM.applyMapperSql(plan.mapper, plan, sqls);
					plan.mapper = applied.xml;
					applied.notes.forEach((n) => aiLog('  ' + n));
					const crudN = ['insert', 'update', 'del'].filter((k) => sqls[k]).length;
					P.done('sql', plan.queryList + (sqls.period ? ' · ' + plan.queryPeriod : '') + (crudN ? ' · 저장 CRUD ' + crudN + '개' : ''));
				}
			} catch (e) { aiLog('  쿼리 만들기 실패 — ' + ((e && e.message) || '')); P.fail('sql', (e && e.message) || '실패 — 뼈대를 그대로 둡니다'); }
		}

		P.begin('write');

		/* ── 만든 것을 작업 공간에 넣고 편집기에 연다(저장 전 ●) ── */
		/* 메뉴 — **있던 파일만 고친다**. 없는 저장소에 새로 만들지 않는다(2026-09-21).
		   그 파일을 읽어 DB 에 맞추는 장치(db/sync)가 없는 저장소에서는 아무도 읽지 않는 파일이 생기고,
		   그 안에는 「목록에 없는 메뉴를 지우는」 DELETE 가 들어 있어 나중에 누가 실행하면 위험하다.
		   그런 저장소에서는 메뉴가 실행 서버로 이미 등록된다(run/newpage.do 가 행 단위 MERGE). */
		if (menuF) {
			await putFile(base + 'src/main/resources/db/sync/040-tdemo_menu.sql', plan.menuSql, false);
			P.done('menu', '메뉴 [' + plan.id + '] — 040-tdemo_menu.sql');
		} else {
			P.done('menu', '메뉴 [' + plan.id + '] — 실행 서버 DB 에 등록');
			aiLog('  메뉴 SQL 파일이 없는 저장소라 파일은 만들지 않았습니다 — 메뉴는 실행 서버가 DB 에 넣습니다.');
		}
		if (mapF) await putFile(mapF.path, plan.mapper, false);
		else aiLog('  MocaMapper.xml 이 작업 공간에 없어 매퍼 파일은 건너뜁니다 — 쿼리는 실행 서버에 반영합니다.');
		const doc = await putFile(pagePath, html || plan.page, true);
		if (ddlSql) {
			/* 기동할 때마다 도는 자리다(SchemaBootstrap) — 파일 이름은 테이블 이름과 같게 둔다 */
			const head = '-- ' + table + ' — [' + plan.id + '] ' + v.name + ' (Web Studio(AI) 생성). 기동할 때마다 실행된다 — 여러 번 돌려도 같은 결과여야 한다.' + '\n';
			await putFile(base + 'src/main/resources/db/ddl/' + table + '.sql', head + ddlSql + '\n', false);
		}
		/* 내 PC 에서 고른 설계서만 저장소에 같이 넣는다 — 보관함에서 고른 것은 이미 서버·드라이브에 있고
		   머리 주석이 그 자리를 가리킨다(designRel). 같은 파일을 저장소에 또 복사하지 않는다. */
		if (v.file && img) {
			if (ws.kind === 'local' && ws.dirHandle) {
				try {
					const h = await createLocalHandle(DESIGN_DIR + plan.pid + img.ext);
					const w = await h.createWritable(); await w.write(img.bytes); await w.close();
					aiLog('  설계서 보관: ' + DESIGN_DIR + plan.pid + img.ext);
				} catch (e) { toast('warn', '설계서를 폴더에 넣지 못했습니다 — ' + (e && e.message)); }
			} else if (designSaved === 'drive') {
				aiLog('  설계서는 구글 드라이브 보관함에 있습니다 — 저장소에는 넣지 않습니다.');
			} else if (caps && caps.drive) {
				toast('warn', '설계서 파일은 이 저장 방식(GitHub)에서는 함께 커밋되지 않습니다 — 설계서 출처를 「구글 드라이브」로 고르면 만들 때 자동으로 보관됩니다.');
			} else {
				toast('warn', '설계서 파일은 이 저장 방식(GitHub)에서는 함께 커밋되지 않습니다 — 서버 보관함 폴더에 넣어 두면 다음부터 이력에서 고를 수 있습니다.');
			}
		}
		renderExplorer();

		const how = ws.kind === 'local' ? '폴더에 파일로' : ws.kind === 'github' ? 'GitHub 에 커밋으로' : '내려받기로';
		aiLog('  완료: ' + pagePath + ' · 메뉴 [' + plan.id + '] · 쿼리 ' + plan.queryList + ' / ' + plan.queryPeriod);
		P.done('write', pagePath);

		/* ── ⑨ 실행 서버에 반영 — **만들면 바로 쓸 수 있어야 한다** (2026-09-20 지시) ──────────────
		   종전에는 여기서 끝나고 「저장 → pull → 재기동」을 사람이 해야 메뉴가 나왔다. 그건 만든 것을
		   쓸 수 없는 상태로 넘기는 것이라, 만들기의 마지막 단계로 **서버에 그대로 넣고 그 메뉴를 연다**.
		   작업 공간의 저장소와 실행 서버의 저장소가 달라도 된다 — 파일이 아니라 만든 조각을 보낸다. */
		let applied = null, applyErr = '';
		const RM2 = M.runModel;
		if (!stepOn('apply')) P.skip('apply', '이번에는 반영하지 않음');
		else if (!RM2 || !RM2.newpagePayload) P.skip('apply', '번들(moca-studio.js)이 낡았습니다 — Ctrl+F5 로 새로 받아 보세요.');
		else {
			P.begin('apply', '실행 서버에 넣는 중…');
			try {
				let menuRows = [];
				try { menuRows = NPM.parseMenuSql(plan.menuSql).rows; } catch (e) { /* 메뉴를 못 읽으면 화면·쿼리만 보낸다 */ }
				const payload = RM2.newpagePayload({
					project: RM2.projectOf(pagePath), pagePath: pagePath, html: html || plan.page,
					mapperXml: plan.mapper, menuRows: menuRows, menuId: plan.id, ddlSql: ddlSql,
					queryIds: [plan.queryList, plan.queryPeriod, plan.queryInsert, plan.queryUpdate, plan.queryDelete, plan.querySave],
				});
				applied = await runPost('run/newpage.do', payload);
				aiLog('  실행 서버 반영: ' + (applied.message || RM2.newpageSummary(applied)));
				P.done('apply', RM2.newpageSummary(applied));
				if (applied.url) openRun(applied.url, v.name + ' — 메뉴 [' + plan.id + ']');
			} catch (e) {
				applyErr = RM2.applyError(e && e.status, e && e.message);
				aiLog('  실행 서버 반영 실패: ' + applyErr);
				P.fail('apply', applyErr);
			}
		}

		if (problems.length) {
			toast('warn', plan.pid + ' — AI 화면에 확인할 것이 ' + problems.length + '건 있습니다(출력 패널 참고). 저장 전에 보세요.');
			$('panel').hidden = false; $('panelChannel').value = 'MOCA 새 화면(AI)'; renderPanel();
		} else if (applied) {
			toast('info', '새 화면 ' + plan.pid + ' (' + v.name + ') — 서버에 반영했습니다. 저장(Ctrl+S)하면 ' + how + ' 형상에도 남습니다.');
		} else {
			toast('info', '새 화면 ' + plan.pid + ' (' + v.name + ') — 저장(Ctrl+S)하면 ' + how + ' 만들어집니다. 메뉴에 보이려면 서버를 재기동하세요.');
		}

		/* 할 일 — **반영이 됐으면 남는 것은 형상관리뿐**이다. 안 됐을 때만 종전의 수동 절차를 안내한다. */
		const next = [];
		if (applied) {
			next.push('① 열린 화면에서 확인 — 메뉴 [' + plan.id + '] ' + v.name);
			next.push('② MocaMapper.xml 의 ' + plan.queryList + ' 훑어보기(모델이 썼습니다 — 테이블·컬럼이 맞는지)');
			next.push('③ Ctrl+S 로 저장 — ' + how + ' 남겨야 다른 PC·다음 배포에 따라갑니다');
		} else {
			if (applyErr) next.push('① 실행 서버에 반영하지 못했습니다 — ' + applyErr);
			next.push((applyErr ? '②' : '①') + ' Ctrl+S 로 세 파일 저장 — 화면 HTML · 메뉴 SQL(040-tdemo_menu.sql) · 매퍼(MocaMapper.xml)');
			if (ws.kind === 'github') next.push('② 커밋한 것을 서버가 있는 PC 에서 git pull');
			if (wantSql) next.push('③ MocaMapper.xml 의 ' + plan.queryList + ' 를 훑어보기(모델이 썼습니다 — 테이블·컬럼이 맞는지)');
			else next.push('③ MocaMapper.xml 의 ' + plan.queryList + ' · ' + plan.queryPeriod + ' 에 실제 SQL 채우기(뼈대만 만들어 뒀습니다)');
			if (ddlSql) next.push('③-2 db/ddl/' + table + '.sql — 테이블·샘플 데이터(기동할 때 만들어집니다)');
			next.push('④ 서버 재기동 — 메뉴 SQL 은 기동할 때 DB 에 반영되고(ReferenceDataSync) 매퍼 XML 도 재기동해야 읽힙니다');
			next.push('⑤ 데모에서 메뉴 [' + plan.id + '] ' + v.name + ' 열어 확인');
		}
		aiLog('  ── 다음에 할 일 ──');
		next.forEach((n) => aiLog('  ' + n));

		P.next(next);
		P.end(problems.length ? '만들었습니다 — 확인할 것 ' + problems.length + '건'
			: applied ? '만들어서 바로 띄웠습니다 — 메뉴 [' + plan.id + '] ' + v.name
			: '만들었습니다 — 저장(Ctrl+S) 뒤 서버를 재기동해야 메뉴에 보입니다');
		return doc;
	}

	/* ── ▶ 실행 — 만든 한 벌을 개발 서버에 반영하고 실제로 띄운다 (2026-09-20 지시) ────────────
	   AI 가 만드는 한 벌은 화면 HTML + 매퍼 쿼리 + 메뉴 SQL 이다. 화면은 정적 파일이라 새로고침이면 되지만
	   매퍼·기준데이터는 서버가 기동할 때 한 번 읽으므로 종전에는 서버를 내렸다 올려야 확인할 수 있었다.
	   그래서 개발 서버에 창구(/studio/run/apply.do)를 두고 ① 받아오기 ② 자원 갱신 ③ 매퍼 다시 읽기
	   ④ 기준데이터 동기화까지 시킨 뒤, 그 화면을 winpop 셸로 띄운다(엔진·테마·실데이터 그대로).
	   ★ 서버는 **저장소에 올라간 파일**을 읽는다 — 저장(커밋) 전 편집기 내용은 반영되지 않는다.
	     화면만 고치는 중이라면 커밋 없이 디자인뷰의 「렌더링」 모드가 더 빠르다(편집기 버퍼를 그대로 그린다). */
	const runLog = (line) => host.appendOutput('MOCA 실행', line);

	/* ★ 실행 서버 = 스튜디오를 띄운 서버, 고정(2026-09-23 지시).
	   종전에는 「실행 서버 주소」를 따로 두고 사람에게 물었다(스튜디오는 운영에서 열고 저장소는 개발 PC 가 돌린다는 전제).
	   그 전제가 틀렸다 — 운영 스튜디오는 운영이, 로컬 스튜디오는 로컬이 반영한다. 터널로 내보내는 것은 에이전트뿐이다.
	   같은 출처라 sapi 가 세션 쿠키와 X-CSRF-TOKEN 을 그대로 싣는다(운영은 승인된 스튜디오 계정만 쓸 수 있다). */
	try { localStorage.removeItem('moca.studio.runServer'); } catch (e) { }   // 옛 설정이 남아 개발 PC 를 가리키지 않게

	/** 실행 반영 — 이 서버에 */
	function runApply() {
		return sapi('run/apply.do', { method: 'POST' });
	}

	/** 실행 창구에 POST — 「새 화면(AI)」의 마지막 단계가 만든 조각을 이 길로 보낸다(run/newpage.do) */
	function runPost(path, body) {
		return sapi(path, { method: 'POST', body: JSON.stringify(body) });
	}

	/** 실행 창구에 GET */
	function runGet(path) {
		return sapi(path);
	}

	async function runPage() {
		const RM = M.runModel;
		if (!RM) { toast('error', '번들(moca-studio.js)이 낡았습니다 — Ctrl+F5 로 새로 받아 보세요.'); return; }
		/* ▶ 는 「지금 편집 중인 화면」을 연다. 그런데 화면을 만들고 나면 대개 **쿼리 XML 이나 규칙 문서**를
		   보고 있어서, 정작 실행하려는 순간 활성 문서가 업무 화면이 아니다 — 그때 종전에는
		   「업무 화면을 먼저 여세요」만 띄우고 끝났다. 무엇이 열려 있는지도, 어느 화면을 열라는 것인지도
		   말해 주지 않아 사람이 막혔다(2026-09-21).
		   그래서 ① 활성 문서가 아니면 **이미 열려 있는 탭 중 가장 최근 업무 화면**으로 넘겨주고
		         ② 그런 탭도 없을 때만 막되, **지금 무엇이 열려 있는지**를 함께 말한다. */
		let doc = activeDoc;
		if (!doc || !RM.isRunnable(doc.file.path)) {
			const fallback = tabsOrder.filter((d) => d && d.file && RM.isRunnable(d.file.path)).pop();
			if (fallback) {
				doc = fallback;
				toast('info', '열려 있는 화면 ' + fallback.file.name + ' 을 실행합니다'
					+ (activeDoc && activeDoc.file ? ' (지금 보고 있는 ' + activeDoc.file.name + ' 은 업무 화면이 아닙니다)' : ''));
			} else {
				toast('warn', activeDoc && activeDoc.file
					? activeDoc.file.name + ' 은 업무 화면이 아닙니다 — ui/page/*.html 을 열고 다시 누르세요.'
					: '실행할 업무 화면(ui/page/*.html)을 먼저 여세요.');
				return;
			}
		}
		/* 어디로 열 것인가 — **메뉴가 있으면 정식 메뉴(SPA)** 로 들어간다. 좌측 메뉴·탭·권한이 그대로 걸린,
		   실제로 쓰는 것과 같은 상태에서 보게 된다(2026-09-20 지시). 메뉴에 없는 화면(팝업·조각)만
		   winpop 셸로 하나만 띄운다. */
		let target = { url: '' }, viaMenu = '';
		const menuF2 = wsFind(/db\/sync\/040-tdemo_menu\.sql$/i);
		if (menuF2 && M.newpageModel) {
			try {
				const rows = M.newpageModel.menuRows(M.newpageModel.parseMenuSql(await wsText(menuF2)));
				viaMenu = RM.menuIdFor(rows, doc.file.path);
			} catch (e) { /* 메뉴 SQL 을 못 읽으면 화면만 띄운다 */ }
		}
		target = viaMenu ? { url: RM.spaUrl(viaMenu, RM.projectOf(doc.file.path)) }
			: RM.runUrl(doc.file.path, (p) => ws.files.has(p));
		if (!target.url) { toast('warn', target.reason); return; }

		const dirty = Array.from(docs.values()).filter((d) => d.isDirty);
		if (dirty.length) {
			const go = await dialogButtons('warning', '저장하지 않은 파일이 ' + dirty.length + '개 있습니다.',
				'서버는 저장소에 올라간 파일을 읽습니다 — 먼저 ' + (ws.kind === 'github' ? '커밋' : '저장') + '해야 실행에 반영됩니다.',
				['저장하고 실행', '그냥 실행']);
			if (!go) return;
			if ((go.title || go) === '저장하고 실행') await saveAll();
		}

		/* 운영 스튜디오 — ▶ 는 서버에 있는 그 화면을 연다. 고친 내용이 서버 파일과 다르면 배포하고 열지 묻는다
		   (2026-10-16 「배포 안 했는데 ▶ 로 어떻게 보여 주냐」 — 시연에서 단추 하나로 「배포 → 반영된 화면」) */
		if (publish && !publish.enabled && publish.selfDeploy && /^src\/main\/webapp\//.test(doc.file.path) && !doc.isDirty) {
			try {
				const rel = doc.file.path.replace(/^src\/main\/webapp/, '');
				const served = await (await fetch(rel + '?_ts=' + Date.now(), { cache: 'no-store' })).text();
				const norm = (t) => String(t).replace(/\r\n/g, '\n');
				if (norm(served) !== norm(doc.model.getValue())) {
					const go = await dialogButtons('info', '운영 서버의 ' + doc.file.name + ' 이 고친 내용과 다릅니다.',
						'▶ 는 서버에 있는 화면을 엽니다 — 배포해야 고친 내용이 보입니다.', ['배포하고 실행', '그냥 실행']);
					if (!go) return;
					if ((go.title || go) === '배포하고 실행') {
						const content = doc.file.crlf ? doc.model.getValue().replace(/\r?\n/g, '\r\n') : doc.model.getValue();
						const r = await sapi('publish/selfdeploy.do', { method: 'POST', body: JSON.stringify({ files: [{ path: doc.file.path, content }] }) });
						const f = (r.files || [])[0] || {};
						if (!f.ok) { toast('error', '배포 실패 — ' + (f.reason || r.result)); return; }
						toast('info', doc.file.name + ' 을 ' + location.host + ' 에 배포했습니다 — 반영된 화면을 엽니다.');
					}
				}
			} catch (e) { toast('warn', '운영 파일과 비교하지 못했습니다 — ' + e.message); }
		}
		const stop = host.setStatusBarMessage('실행 준비 — 서버에 반영하는 중…');
		let sum = null;
		try {
			const j = await runApply();
			sum = RM.applySummary(j);
			RM.applyLines(j).forEach(runLog);
			toast(sum.restart ? 'warn' : 'info', '반영: ' + sum.text + (sum.restart ? ' — 서버 재시작이 필요합니다' : ''));
		} catch (e) {
			stop.dispose();
			const msg = RM.applyError(e && e.status, e && e.message);
			runLog('실패: ' + msg);
			/* 창구가 없거나 못 닿는 서버다 — 저장소를 돌리는 다른 서버를 가리킬 수 있게 주소를 묻는다.
			   (스튜디오를 운영 데모에서 열고, 저장소는 내 PC 개발 서버가 돌리는 경우가 실제로 있다) */
			/* 이 서버가 곧 실행 서버다 — 다른 주소를 물을 것이 없다. 운영이면 대개 로그인·승인 문제라 그 말을 그대로 보여 준다 */
			const pick = await dialogButtons('warning', '서버에 반영하지 못했습니다.', msg, ['화면만 열기']);
			if (!pick) return;
			openRun(target.url, doc.file.name + (viaMenu ? ' — 메뉴 [' + viaMenu + ']' : ' — 화면만'));
			return;
		}
		stop.dispose();
		openRun(target.url, doc.file.name + (viaMenu ? ' — 메뉴 [' + viaMenu + ']' : ' — 화면만'));
	}

	/** 실행 창 — 같은 이름의 창을 다시 쓰므로 누를 때마다 창이 쌓이지 않는다 */
	function openRun(url, name) {
		const full = url;   // 이 서버의 화면을 연다(실행 서버 = 이 서버)
		runLog('실행: ' + full);
		const w = window.open(full, 'mocaRun');
		if (!w) toast('warn', '팝업이 막혀 화면을 열지 못했습니다 — 이 사이트의 팝업을 허용하세요.');
		else host.setStatusBarMessage('실행: ' + name, 4000);
	}

	/* ── 저장 ───────────────────────────────────────────────────── */
	/** 저장 전(●)인 문서를 한꺼번에 — 파일마다 단계를 덮개로 보여 준다(AI 로 만들면 세 파일이라 하나씩 누르기 번거롭다) */
	async function saveAll() {
		const dirty = Array.from(docs.values()).filter((d) => d.isDirty);
		if (!dirty.length) { toast('info', '저장할 것이 없습니다 — 모두 저장돼 있습니다.'); return; }
		const P = openProgress(ws.kind === 'github' ? '모두 커밋' : '모두 저장', dirty.map((d) => [d.file.path, d.file.name]));
		let okCnt = 0, bad = 0;
		for (const d of dirty) {
			P.begin(d.file.path, d.file.path);
			const ok = await saveDoc(d, true);
			if (ok) { okCnt++; P.done(d.file.path, '완료'); }
			else { bad++; P.fail(d.file.path, '실패 — 출력 패널을 보세요'); }
		}
		P.end(bad ? okCnt + '개 저장 · ' + bad + '개 실패' : okCnt + '개 모두 ' + (ws.kind === 'github' ? '커밋했습니다' : '저장했습니다'), !bad);
		renderChanged();
	}

	/* ── 커밋·푸시 · 운영 배포(2026-10-16 지시 「Claude 가 없어도 스튜디오에서 끝나게」) ──
	   서버(/studio/publish/*)가 git·FTP 를 돌린다 — 이 PC 의 개발 서버(localhost)에서만 열린다. 커밋 메시지는 비우면 qwen 이 쓰고,
	   qwen 이 없으면 「스튜디오: 파일명 수정」. 배포는 커밋된 화면 파일만 올리고 운영에서 받아 크기를 대조한다 */
	var publish = { enabled: null };   // var — renderSaveButtons 가 선언 줄보다 먼저 불릴 수 있다(TDZ 방지)
	async function refreshPublish() {
		try { publish = await sapi('publish/status.do'); } catch (e) { publish = { enabled: false, reason: e.message }; }
		renderChanged();
	}
	function savedPaths() { return Array.from(changed.values()).filter((r) => r.saved).map((r) => r.path); }
	/* 파일 고르기 창 — 체크 목록 + (선택) 한 줄 입력. 누르면 늘 무언가 뜬다(2026-10-16 「배포 눌러도 아무 반응이 없다」).
	   items: [{ path, note, checked }] → { paths, text } | undefined(취소) */
	function pickFilesDlg(title, detail, items, opts) {
		opts = opts || {};
		return new Promise((resolve) => {
			openDlg((d) => {
				d.appendChild(el('h4', null, title));
				if (detail) d.appendChild(el('p', null, detail));
				const list = el('div', 'list pub-list');
				const boxes = [];
				if (!items.length) list.appendChild(el('div', 'none', opts.empty || '고를 파일이 없습니다.'));
				items.forEach((it) => {
					const row = el('label', 'item pub-item');
					const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!it.checked; cb.value = it.path;
					row.appendChild(cb);
					const tx = el('span', 'pub-path', it.path.replace(/^src\/main\/webapp\//, ''));
					tx.title = it.path;
					row.appendChild(tx);
					if (it.note) row.appendChild(el('span', 'd', it.note));
					list.appendChild(row);
					boxes.push(cb);
				});
				d.appendChild(list);
				let inp = null;
				if (opts.input) {
					d.appendChild(el('label', null, opts.input.label));
					inp = el('input'); inp.type = 'text'; inp.placeholder = opts.input.placeholder || ''; inp.value = opts.input.value || '';
					d.appendChild(inp);
				}
				const err = el('div', 'err');
				d.appendChild(err);
				const btns = el('div', 'btns');
				const all = el('button', 'tb', '모두 선택'); all.type = 'button';
				all.onclick = () => { const on = boxes.some((b) => !b.checked); boxes.forEach((b) => { b.checked = on; }); all.textContent = on ? '모두 해제' : '모두 선택'; };
				const no = el('button', 'tb', '취소'), ok = el('button', 'tb pri', opts.okLabel || '확인');
				no.onclick = () => { closeDlg(); resolve(undefined); };
				ok.onclick = () => {
					const paths = boxes.filter((b) => b.checked).map((b) => b.value);
					if (!paths.length) { err.textContent = '파일을 하나 이상 고르세요.'; return; }
					closeDlg(); resolve({ paths, text: inp ? inp.value.trim() : '' });
				};
				if (items.length > 1) btns.appendChild(all);
				btns.appendChild(no); btns.appendChild(ok);
				d.appendChild(btns);
				d.onkeydown = (e) => { if (e.key === 'Escape') { closeDlg(); resolve(undefined); } };
				setTimeout(() => (inp || ok).focus(), 0);
			});
		});
	}
	async function publishStatus() {
		const fx = saveFx('목록 읽기', '바뀐 파일');
		try { const s = await sapi('publish/status.do'); publish = s; fx.ok('목록을 읽었습니다'); return s; }
		catch (e) { fx.fail(e.message); toast('error', '커밋·배포 창구를 부르지 못했습니다 — ' + e.message); return null; }
	}
	async function commitPush() {
		const st = await publishStatus();
		if (!st) return;
		if (!st.enabled) { toast('warn', st.reason || '이 서버에서는 커밋할 수 없습니다.'); return; }
		const mine = new Set(savedPaths());
		const items = (st.changed || []).map((c) => ({ path: c.path, note: (c.status === '??' ? '새 파일' : c.status === 'D' ? '삭제' : '수정') + (mine.has(c.path) ? ' · 이번에 저장' : ''), checked: mine.has(c.path) }));
		if (!items.some((i) => i.checked)) items.forEach((i) => { i.checked = true; });
		const pick = await pickFilesDlg('커밋·푸시', '고른 파일을 커밋하고 푸시합니다(DB·실키 파일은 목록에서 뺐습니다).', items,
			{ empty: '커밋할 것이 없습니다 — 이 저장소에 바뀐 파일이 없습니다(이미 커밋된 내용과 같다).', okLabel: '커밋·푸시', input: { label: '커밋 메시지 — 비워 두면 qwen 이 바뀐 내용을 보고 씁니다', placeholder: '예) 공고 목록 머리글 그룹으로 묶음' } });
		if (!pick) return;
		const fx = saveFx('커밋·푸시', pick.paths.length + '개 파일');
		try {
			const r = await sapi('publish/commit.do', { method: 'POST', body: JSON.stringify({ paths: pick.paths, message: pick.text }) });
			if (r.result === 'NOTHING') { fx.ok('바뀐 것이 없습니다 — 이미 커밋된 내용과 같습니다'); return; }
			const pushNote = r.pushed ? '푸시 완료' : '푸시 실패 — ' + (r.pushError || '');
			fx.ok('커밋 ' + r.hash + ' · ' + pushNote);
			toast(r.pushed ? 'info' : 'warn', '커밋 ' + r.hash + ' (' + (r.by === 'qwen' ? 'qwen 이 쓴 메시지' : r.by === '직접' ? '직접 쓴 메시지' : '기본 메시지') + '): ' + r.message
				+ ' · ' + pushNote + (r.sync && r.sync.merged ? ' · 원격 ' + r.sync.behind + '커밋을 병합해 합침' : '') + (r.sync && r.sync.error ? ' · ' + r.sync.error : ''));
		} catch (e) { fx.fail(e.message); toast('error', '커밋 실패 — ' + e.message); }
	}
	/* 운영 스튜디오 배포 — 이 서버(운영)가 자기 웹앱 폴더의 그 화면 파일을 덮어쓴다(selfdeploy.do). 보내는 것은 저장한 파일의 내용뿐이다.
	   후보 = 이번에 저장한 파일 + 지금 열려 있는 탭 중 저장된 화면 파일. 저장 전(●)은 고를 수 없다 */
	async function selfDeployOps() {
		const cand = new Map();
		Array.from(changed.values()).filter((r) => r.saved).forEach((r) => cand.set(r.path, '이번에 저장'));
		Array.from(docs.values()).forEach((d) => { if (d.file && !cand.has(d.file.path)) cand.set(d.file.path, d.isDirty ? '● 저장 전 — 먼저 Ctrl+S' : '열려 있는 탭'); });
		const items = Array.from(cand.entries()).filter(([p]) => /^src\/main\/webapp\//.test(p))
			.map(([p, note]) => ({ path: p, note, checked: note === '이번에 저장' }));
		const pick = await pickFilesDlg('운영 배포 — ' + location.host, '고른 화면 파일을 이 운영 서버에 바로 반영합니다(그 파일만 덮어씀). 저장한 내용이 올라갑니다' + (ws.kind === 'github' ? ' — GitHub 모드라 커밋된 내용과 같습니다.' : '.'), items,
			{ empty: '배포할 화면 파일이 없습니다 — 화면 파일(src/main/webapp/…)을 열어 고치고 Ctrl+S 로 저장하세요.', okLabel: '배포' });
		if (!pick) return;
		const files = [];
		for (const p of pick.paths) {
			const d = Array.from(docs.values()).find((x) => x.file && x.file.path === p);
			if (d && d.isDirty) { toast('warn', p.split('/').pop() + ' — 저장 전(●)이라 뺐습니다. Ctrl+S 뒤 다시 배포하세요.'); continue; }
			const f = ws.files.get(p);
			let content = d ? d.model.getValue() : (f && f.content);
			if (content == null && f) { try { content = await f.load(); } catch (e) { } }
			if (content == null) { toast('warn', p + ' — 내용을 읽지 못해 뺐습니다.'); continue; }
			if (f && f.crlf) content = content.replace(/\r?\n/g, '\r\n');
			files.push({ path: p, content });
		}
		if (!files.length) return;
		const P = openProgress('운영 배포 — ' + location.host, files.map((x) => [x.path, x.path.split('/').pop()]));
		files.forEach((x) => P.begin(x.path, '반영하는 중…'));
		try {
			const r = await sapi('publish/selfdeploy.do', { method: 'POST', body: JSON.stringify({ files }) });
			let ok = 0;
			(r.files || []).forEach((f) => { if (f.ok) { ok++; P.done(f.path, '반영됨 · ' + f.size + 'B'); } else P.fail(f.path, f.reason || '실패'); });
			P.end(ok + '/' + (r.files || []).length + '개 운영 반영' + ((r.restart || []).length ? ' · ⚠ Java·매퍼는 서버 재시작이 필요합니다' : ''), ok === (r.files || []).length);
			/* 바로 확인 — 반영된 화면을 새 창으로 연다(업무 화면은 엔진 공용 셸로) */
			const first = (r.files || []).find((f) => f.ok && /\.html$/i.test(f.path));
			if (first) {
				const rel = first.path.replace(/^src\/main\/webapp/, '');
				const url = /\/ui\//.test(rel) ? '/vendor/moca/winpop.html?src=' + encodeURIComponent(rel) + '&title=' + encodeURIComponent(rel.split('/').pop()) + '&_ts=' + Date.now() : rel + '?_ts=' + Date.now();
				const go = await dialogButtons('info', '배포했습니다 — 운영에서 확인해 보세요', ok + '개 파일이 ' + location.host + ' 에 반영됐습니다.\n' + rel, ['화면 열기']);
				if (go) window.open(url, '_blank');
			}
		} catch (e) { files.forEach((x) => P.fail(x.path, e.message)); P.end('배포 실패 — ' + e.message, false); }
	}
	async function deployOps() {
		const st = await publishStatus();
		if (!st) return;
		if (!st.enabled && st.selfDeploy) return selfDeployOps();
		if (!st.enabled) { toast('warn', '운영 배포는 승인된 스튜디오 계정으로 로그인해야 합니다 — 오른쪽 위에서 GitHub 로그인하세요.'); return; }
		const mine = savedPaths().filter((p) => /^src\/main\/webapp\//.test(p));
		const dirty = new Set((st.changed || []).map((c) => c.path));
		const seen = new Set();
		const items = [];
		mine.forEach((p) => { seen.add(p); items.push({ path: p, note: dirty.has(p) ? '이번에 저장 · ⚠ 커밋 전(먼저 커밋하세요)' : '이번에 저장', checked: !dirty.has(p) }); });
		(st.recent || []).forEach((r) => { if (seen.has(r.path)) return; seen.add(r.path); items.push({ path: r.path, note: r.hash + ' · ' + r.when + ' · ' + r.subject, checked: false }); });
		const pick = await pickFilesDlg('운영 배포 — teammoca.co.kr', '고른 화면 파일을 운영에 올리고, 운영에서 받아 크기를 대조합니다. 커밋된 내용만 올립니다. 아래는 이번에 저장한 파일과 최근 커밋에서 바뀐 화면 파일입니다.', items,
			{ empty: '배포할 화면 파일이 없습니다 — 최근 커밋에 바뀐 화면 파일(src/main/webapp)이 없습니다.', okLabel: '배포' });
		if (!pick) return;
		const P = openProgress('운영 배포', pick.paths.map((p) => [p, p.split('/').pop()]));
		pick.paths.forEach((p) => P.begin(p, '올리는 중…'));
		try {
			const r = await sapi('publish/deploy.do', { method: 'POST', body: JSON.stringify({ paths: pick.paths }) });
			let ok = 0;
			(r.files || []).forEach((f) => { if (f.ok) { ok++; P.done(f.path, '반영됨 · ' + f.size + 'B'); } else P.fail(f.path, f.reason || '실패'); });
			const restart = (r.restart || []).length ? ' · ⚠ 운영 톰캣 재시작 필요(' + r.restart.length + '개)' : '';
			P.end(ok + '/' + (r.files || []).length + '개 운영 반영' + restart + (r.sync && r.sync.merged ? ' · 원격 커밋을 받아 합침' : ''), ok === (r.files || []).length);
		} catch (e) { pick.paths.forEach((p) => P.fail(p, e.message)); P.end('배포 실패 — ' + e.message, false); }
	}


	/** 「변경 파일」 칸 — 이번 세션에서 만들거나 고친 것만 보여 준다 */
	/** 제목줄의 저장 단추 두 개 — 저장할 것이 몇 개인지 숫자로 보여 주고, 없으면 흐리게 한다 */
	function renderSaveButtons() {
		const n = Array.from(docs.values()).filter((d) => d.isDirty).length;
		const one = $('btnSave'), all = $('btnSaveAll');
		if (one) {
			const dirty = !!(activeDoc && activeDoc.isDirty);
			one.textContent = dirty ? '● 저장' : '저장';
			one.classList.toggle('pri', dirty);
			one.disabled = !activeDoc;
		}
		if (all) {
			all.textContent = n > 1 ? '모두 저장 (' + n + ')' : '모두 저장';
			all.disabled = n === 0;
			all.classList.toggle('pri', n > 1);
		}
		/* 제목줄 커밋·푸시 · 배포(2026-10-16 「어디?」 — 「변경 파일」 칸 안에만 있어 못 찾았다). 저장(✓)한 파일이 있어야 눌린다 */
		const cm = $('btnCommit'), dp = $('btnDeploy');
		const savedN = Array.from(changed.values()).filter((r) => r.saved).length;
		if (cm) { cm.hidden = !(publish.enabled && ws.kind === 'local'); cm.textContent = '⤴ 커밋·푸시' + (savedN ? ' (' + savedN + ')' : ''); }
		if (dp) { dp.hidden = !(publish.enabled || publish.selfDeploy); dp.textContent = '🚀 배포' + (savedN ? ' (' + savedN + ')' : ''); }
	}

	function renderChanged() {
		renderSaveButtons();
		const box = $('changed'); if (!box) return;
		const rows = Array.from(changed.values()).sort((a, b) => b.at - a.at);
		const dirtyN = rows.filter((r) => !r.saved).length;
		const sub = $('changedSub'); if (sub) sub.textContent = rows.length ? (dirtyN ? '저장 전 ' + dirtyN + ' / ' + rows.length : rows.length + ' 파일') : '';
		box.innerHTML = '';
		if (!rows.length) { box.appendChild(el('div', 'dim', '만들거나 고친 파일이 여기 쌓입니다.')); return; }
		const tools = el('div', 'ex-tools');
		const all = el('button', 'tb', (ws.kind === 'github' ? '⤴ 모두 커밋' : '💾 모두 저장') + (dirtyN ? ' (' + dirtyN + ')' : ''));
		all.type = 'button'; all.disabled = !dirtyN; all.title = '저장 전(●)인 파일을 한꺼번에 저장합니다 (Ctrl+Shift+S)';
		all.onclick = saveAll; tools.appendChild(all);
		/* 커밋·푸시(로컬 폴더) · 운영 배포 — 이 PC 의 개발 서버에서만(publish.enabled) */
		if (publish.enabled || publish.selfDeploy) {
			const anySaved = rows.some((r) => r.saved);
			if (publish.enabled && ws.kind === 'local') {
				const cp = el('button', 'tb', '⤴ 커밋·푸시'); cp.type = 'button';
				cp.title = '저장한 파일을 이 저장소에 커밋하고 푸시합니다 — 메시지를 비우면 qwen 이 씁니다';
				cp.onclick = commitPush; tools.appendChild(cp);
			}
			const dp = el('button', 'tb', '🚀 운영 배포'); dp.type = 'button';
			dp.title = '저장·커밋한 화면 파일을 운영(teammoca.co.kr)에 올리고 반영됐는지 확인합니다';
			dp.onclick = deployOps; tools.appendChild(dp);
		}
		const clr = el('button', 'tb', '목록 비우기'); clr.type = 'button'; clr.title = '저장이 끝난 것만 목록에서 지웁니다 — 파일은 그대로입니다';
		clr.onclick = () => { for (const [k, c] of Array.from(changed)) if (c.saved) changed.delete(k); renderChanged(); };
		tools.appendChild(clr);
		box.appendChild(tools);
		const list = el('div', 'chg-list');
		rows.forEach((r) => {
			const row = el('div', 'chg' + (r.saved ? ' ok' : ' dirty'));
			row.appendChild(el('span', 'ic', r.saved ? '✓' : '●'));
			const nm = el('span', 'nm', r.path.split('/').pop());
			row.appendChild(nm);
			row.appendChild(el('span', 'tag', (r.isNew ? '새 파일' : '수정') + (r.by ? ' · ' + r.by : '')));
			row.title = r.path + (r.saved ? ' — 저장됨' : ' — 저장 전');
			row.onclick = () => {
				const file = ws.files.get(r.path);
				if (!file) { toast('warn', '작업 공간에서 찾지 못했습니다: ' + r.path); return; }
				openFile(file, true).then(() => revealInExplorer(r.path)).catch(() => { });
			};
			list.appendChild(row);
		});
		box.appendChild(list);
	}

	/* ── GitHub 커밋 한 번 · 충돌 병합 ─────────────────────────────
	   sha 는 「내가 읽은 그 내용」을 가리킨다. 남이 먼저 고치면 sha 가 달라져 GitHub 이 409/422 로 거절하는데,
	   종전에는 거기서 끝나 AI 가 만들어 둔 편집이 브라우저 안에 갇혔다(2026-09-20 MocaMapper.xml 실사고). */
	function isShaConflict(e) {
		const s = e && e.status, m = String((e && e.message) || '');
		return s === 409 || s === 422 || /sha|conflict|does not match|최신이 아닙/i.test(m);
	}

	/** 한 번 커밋하고 새 sha 를 f 에 담는다. 커밋한 내용을 그대로 돌려준다 */
	async function ghCommit(f, text) {
		if (ws.gh.relay) {
			const res = await sapi('gh/commit.do', { method: 'POST', body: JSON.stringify({ repo: ws.gh.owner + '/' + ws.gh.repo, path: f.path, branch: ws.gh.branch, content: text, sha: f.sha || '', message: 'MOCA Web Studio: ' + f.path }) });
			f.sha = res.sha || f.sha;
		} else {
			const res = await ghFetch('/repos/' + ws.gh.owner + '/' + ws.gh.repo + '/contents/' + encodePath(f.path), {
				method: 'PUT', body: JSON.stringify({ message: 'MOCA Web Studio: ' + f.path, content: b64utf8(text), sha: f.sha, branch: ws.gh.branch })
			});
			f.sha = (res.content && res.content.sha) || f.sha;
		}
		return text;
	}

	/** 원격을 다시 읽어 base(내가 연 내용) · 내 편집 · 원격을 합친다. 합칠 수 없으면 무엇이 부딪혔는지 알리고 멈춘다 */
	async function ghMergeRemote(f, text) {
		const M3 = M.merge3;
		if (!M3) throw new Error('번들(moca-studio.js)이 낡아 병합할 수 없습니다 — Ctrl+F5 로 새로 받아 보세요.');
		let remote, sha;
		if (ws.gh.relay) {
			/* 중계에는 경로로 읽는 창구가 없다 — 나무(tree)에서 이 파일의 최신 sha 를 찾고 그 sha 로 내용을 받는다.
			   (GitHub 의 blob sha 는 contents API 가 요구하는 sha 와 같은 값이라 그대로 커밋에 쓴다) */
			const full = ws.gh.owner + '/' + ws.gh.repo;
			const tree = await sapi('gh/tree.do?repo=' + encodeURIComponent(full) + '&ref=' + encodeURIComponent(ws.gh.branch));
			const hit = (tree.files || tree.tree || []).find((it) => it.path === f.path);
			if (!hit) throw new Error('원격에서 ' + f.path + ' 을 찾지 못했습니다.');
			sha = hit.sha;
			remote = (await sapi('gh/file.do?repo=' + encodeURIComponent(full) + '&sha=' + encodeURIComponent(sha))).content;
		} else {
			const j = await ghFetch('/repos/' + ws.gh.owner + '/' + ws.gh.repo + '/contents/' + encodePath(f.path) + '?ref=' + encodeURIComponent(ws.gh.branch));
			remote = utf8b64(j.content); sha = j.sha;
		}
		const r = M3.merge3(f.content == null ? remote : f.content, text, remote);
		if (!r.ok) {
			M3.conflictLines(r).forEach((l) => host.appendOutput('MOCA 저장', l));
			throw new Error('원격이 먼저 바뀌었고 같은 줄을 서로 다르게 고쳐 합치지 못했습니다 — 출력 패널의 「MOCA 저장」 에 부딪힌 줄이 있습니다.');
		}
		f.sha = sha;   // 이제 원격의 최신 sha 로 커밋한다
		host.appendOutput('MOCA 저장', f.path + ' — 원격이 먼저 바뀌어 합쳤습니다(변경 ' + r.merged + '곳).');
		return r.text;
	}

	/**
	 * 저장 표시 — 화면 위 가운데에 크게 「저장 중 → ✓ 저장됨」 (2026-10-16 「웹이라 저장됐는지 불안 — 진행바로 눈에 띄게」).
	 * 진행 중에는 막대가 흐르고, 끝나면 초록 ✓ 로 바뀌어 잠깐 머문 뒤 사라진다. 실패는 빨갛게 오래 남는다.
	 */
	function saveFx(label, path) {
		let box = $('saveFx');
		if (!box) {
			box = el('div'); box.id = 'saveFx';
			box.innerHTML = '<div class="sfx-row"><span class="sfx-ic"></span><span class="sfx-tx"></span></div><div class="sfx-bar"><i></i></div>';
			document.body.appendChild(box);
		}
		clearTimeout(box._t);
		box.className = 'on busy';
		box.querySelector('.sfx-ic').textContent = '';
		box.querySelector('.sfx-tx').textContent = label + ' 중… ' + path.split('/').pop();
		const hide = (ms) => { box._t = setTimeout(() => { box.className = ''; }, ms); };
		const t0 = Date.now();   // 로컬 저장은 수 ms 라 진행 막대가 안 보이고 지나간다 — 최소 0.45초는 보인다
		return {
			ok(msg) {
				box._t = setTimeout(() => {
					box.className = 'on ok'; box.querySelector('.sfx-ic').textContent = '✓';
					box.querySelector('.sfx-tx').textContent = msg || (label + ' 완료 — ' + path.split('/').pop());
					hide(1600);
				}, Math.max(0, 450 - (Date.now() - t0)));
			},
			fail(msg) { box.className = 'on bad'; box.querySelector('.sfx-ic').textContent = '✕'; box.querySelector('.sfx-tx').textContent = label + ' 실패 — ' + (msg || path.split('/').pop()); hide(5000); }
		};
	}

	/** quiet=true 면 토스트를 내지 않는다(모두 저장은 덮개가 진행을 보여 준다) */
	async function saveDoc(doc, quiet) {
		if (!doc) return false;
		plain.flush();   // 폰 편집기는 모아서 반영한다 — 저장에는 방금 친 글자까지 들어가야 한다
		const f = doc.file;
		let text = doc.model.getValue();   // 병합이 일어나면 합친 내용으로 바뀐다
		/* 「Ctrl+S 를 눌러도 아무 반응이 없다」 — 누르는 순간부터 끝날 때까지 상태를 건다(2026-09-20 지시) */
		const busy = host.setStatusBarMessage((ws.kind === 'github' ? '커밋 중… ' : '저장 중… ') + f.path);
		const fx = quiet ? null : saveFx(ws.kind === 'github' ? '커밋' : '저장', f.path);
		try {
			if (ws.kind === 'local' && (f.handle || ws.dirHandle)) {
				if (!f.handle) f.handle = await createLocalHandle(f.path);   // 새로 만든 파일 — 이때 실제 파일이 생긴다
				/* 줄끝 유지 — 편집기(Monaco)는 줄끝을 LF 로 바꿔 들고 있어 그대로 쓰면 CRLF 파일 전체가 LF 로 바뀌었다(2026-10-16 실측).
				   처음 읽은 내용이 CRLF 면 CRLF 로 되돌려 쓴다(한 번 정하면 기억 — 저장 뒤 f.content 는 LF 라 다시 못 잰다) */
				if (f.crlf == null) f.crlf = /\r\n/.test(f.content || '');
				const out = f.crlf ? text.replace(/\r?\n/g, '\r\n') : text;
				const w = await f.handle.createWritable(); await w.write(out); await w.close();
			} else if (ws.kind === 'github' && (ws.gh.relay || ws.gh.token)) {
				/* 내가 이 파일을 연 뒤 남이 같은 파일을 고쳐 놨으면 GitHub 이 sha 가 다르다며 거절한다.
				   그때 원격을 다시 읽어 **3-way 병합**을 시도한다 — 서로 다른 곳을 고쳤으면 둘 다 살아난다.
				   같은 줄을 다르게 고쳤을 때만 사람에게 돌린다(섞어서 조용히 틀리는 것보다 낫다). */
				try {
					text = await ghCommit(f, text);
				} catch (e) {
					if (!isShaConflict(e)) throw e;
					const merged = await ghMergeRemote(f, text);
					text = await ghCommit(f, merged);
					doc.model.setValue(text);   // 합친 결과를 편집기에도 반영한다(다음 저장의 기준이 된다)
					toast('warn', f.name + ' — 원격이 먼저 바뀌어 합쳤습니다. 합친 내용으로 커밋했습니다.');
				}
			} else {
				download(f.name, text);
				toast('info', ws.kind === 'github' ? '토큰이 없어 커밋 대신 내려받았습니다 — GitHub 저장소 열기에서 토큰을 넣으면 커밋됩니다.' : '파일을 내려받았습니다.');
			}
			f.content = text; doc.isDirty = false; renderTabs();
			em.saveDoc.fire(doc);
			markChanged(f.path, { saved: true });
			host.setStatusBarMessage('저장: ' + f.path, 3000);
			if (fx) fx.ok((ws.kind === 'github' ? 'GitHub 에 커밋됨 — ' : ws.kind === 'local' ? '파일에 저장됨 — ' : '내려받음 — ') + f.name);
			/* 고친 쿼리를 서버에도 반영한다 — 저장만으로는 돌고 있는 서버가 옛 쿼리를 계속 쓴다.
			   저장이 끝난 뒤에 부른다(실패해도 저장은 이미 성공이다). */
			await applySavedQuery(f.path, text, quiet);
			return true;
		} catch (e) { if (fx) fx.fail(f.name + ' — ' + (e && e.message)); toast('error', '저장 실패: ' + f.path + ' — ' + (e && e.message)); return false; }
		finally { busy.dispose(); }
	}
	/**
	 * 방금 저장한 것이 <b>쿼리 조각</b>이면 실행 서버에도 반영한다 — 재시작 없이.
	 *
	 * <p><b>왜 필요한가</b>(2026-09-21 지시) — 「새 화면(AI)」는 만들 때 <b>한 번</b> 반영한다.
	 * 그 뒤 사람이 쿼리를 고쳐 저장·커밋하면 파일만 바뀌고 <b>돌고 있는 서버는 옛 쿼리를 계속 쓴다</b>.
	 * 고친 것이 안 먹으니 결국 서버를 재시작하게 된다 — 동적 로드를 만들어 둔 뜻이 없어진다.
	 *
	 * <p>저장·커밋·Ctrl+S 가 전부 {@code saveDoc} 으로 모이므로 여기 한 곳에 붙이면 세 길이 다 덮인다.
	 *
	 * <p><b>메뉴·테이블은 보내지 않는다</b> — 「새 화면」 경로와 달리 여기서 메뉴를 함께 보내면
	 * <b>저장할 때마다 메뉴가 새로 생긴다</b>. 보내는 것은 매퍼 조각 하나뿐이다.
	 *
	 * @param quiet 「모두 저장」처럼 조용한 저장이면 토스트를 띄우지 않는다(기록은 남긴다)
	 */
	async function applySavedQuery(path, text, quiet) {
		const p = String(path || '').replace(/\\/g, '/');
		/* MocaMapper.xml 을 직접 고친 경우는 반영하지 않는다 — statement 115개를 통째로 재구성하게 되어
		   폭발 반경이 너무 크다. 무엇을 하면 되는지만 알려 준다. */
		if (/\/mapper\/MocaMapper\.xml$/i.test(p)) {
			host.appendOutput('MOCA 저장', '⚠ MocaMapper.xml 은 저장해도 서버에 자동 반영하지 않습니다 — '
				+ '「▶ 실행 반영」을 누르거나 서버를 재시작하세요.');
			return;
		}
		if (!/\/db\/query\/[^/]+\.xml$/i.test(p)) return;          // 쿼리 조각이 아니면 할 일이 없다
		if (!M.runModel || !M.runModel.statementsOf) return;        // 번들이 낡았으면 조용히 건너뛴다

		/* 파일째 보내지 않는다 — <?xml?>·<mapper> 루트가 MocaMapper.xml 한복판에 박히면 파일이 깨진다.
		   statementsOf 는 statement 엘리먼트만 뽑아 그 사고를 구조로 막는다. */
		const ids = [];
		const re = /<(select|insert|update|delete)\s+id="([^"]+)"/g;
		let m;
		while ((m = re.exec(text))) ids.push(m[2]);
		const block = ids.length ? M.runModel.statementsOf(text, ids) : '';
		if (!block) {
			host.appendOutput('MOCA 저장', '⚠ ' + p + ' 에서 statement 를 찾지 못해 서버에 반영하지 않았습니다.');
			return;
		}

		try {
			const res = await runPost('run/newpage.do', { mapper: { block: block } });
			const n = (res && res.mapper && (res.mapper.ids || []).length) || ids.length;
			const line = '🔄 쿼리 ' + n + '건을 서버에 반영했습니다 (' + ids.join(' · ') + ')'
				+ (res && res.mapper && res.mapper.reloaded === false
					? ' — ⚠ 다시 읽지 못했습니다. 서버를 재시작해야 합니다: ' + (res.mapper.error || '')
					: ' — 재시작 없이 바로 씁니다');
			host.appendOutput('MOCA 저장', line);
			host.setStatusBarMessage('쿼리 ' + n + '건 반영', 4000);
			if (!quiet) toast('info', line.replace(/^🔄 /, ''));
		} catch (e) {
			/* 저장은 이미 성공했다 — 여기서 실패해도 되돌리지 않고, 무엇을 하면 되는지만 남긴다.
			   (서버가 안 떠 있거나, 넣으면 매퍼가 깨진다고 서버가 거절한 경우다) */
			const why = (e && e.message) || '실행 서버에 반영하지 못했습니다';
			host.appendOutput('MOCA 저장', '⚠ 파일은 저장했지만 서버 반영은 실패했습니다 — ' + why);
			if (!quiet) toast('warn', '저장은 됐지만 서버 반영 실패 — ' + why);
		}
	}

	/* 로컬 폴더 작업 공간에서 새 파일의 자리를 만든다(중간 폴더도 없으면 만든다) */
	async function createLocalHandle(p) {
		let dir = ws.dirHandle;
		const parts = p.split('/');
		const rootName = ws.dirHandle.name;
		let i = 0;
		if (parts[0] === rootName) i = 1;   // 경로는 루트 폴더 이름으로 시작한다(walk 가 그렇게 넣는다)
		for (; i < parts.length - 1; i++) dir = await dir.getDirectoryHandle(parts[i], { create: true });
		return dir.getFileHandle(parts[parts.length - 1], { create: true });
	}
	function download(name, text) { const a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
	const b64utf8 = (s) => btoa(unescape(encodeURIComponent(s)));
	const utf8b64 = (b) => decodeURIComponent(escape(atob(b.replace(/\n/g, ''))));
	const encodePath = (p) => p.split('/').map(encodeURIComponent).join('/');

	/* ── 마지막에 연 프로젝트를 기억한다(2026-09-17 지시) ───────────────
	   새로고침하거나 브라우저를 새로 열어도 마지막 프로젝트로 돌아온다.
	   · GitHub — {repo,branch} 만 적어 두고 다시 읽는다(중계는 서버 세션, PAT 는 moca.studio.gh 의 토큰을 쓴다).
	   · 로컬 폴더 — 핸들 자체를 IndexedDB 에 둔다(localStorage 는 객체를 못 담는다). 권한이 남아 있으면 바로 열고,
	     브라우저가 다시 물어야 하면 탐색기에 「다시 열기」 버튼을 낸다(권한 요청은 클릭 안에서만 된다). */
	const WS_KEY = 'moca.studio.ws';
	let restoring = false;   // 복원 중에는 기억을 덮어쓰지 않는다(샘플을 먼저 띄우므로)
	function rememberWs(v) { try { if (restoring) return; v ? localStorage.setItem(WS_KEY, JSON.stringify(v)) : localStorage.removeItem(WS_KEY); } catch (e) { } }
	function lastWs() { try { return JSON.parse(localStorage.getItem(WS_KEY) || 'null'); } catch (e) { return null; } }
	function idb() { return new Promise((res, rej) => { const r = indexedDB.open('moca-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('handles'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
	async function idbPut(k, v) { try { const db = await idb(); await new Promise((res, rej) => { const t = db.transaction('handles', 'readwrite'); t.objectStore('handles').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); } catch (e) { } }
	async function idbGet(k) { try { const db = await idb(); return await new Promise((res) => { const t = db.transaction('handles', 'readonly'); const q = t.objectStore('handles').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } }
	let pendingLocal = null;   // 권한을 다시 물어야 하는 마지막 폴더 { handle, name } — 탐색기가 「다시 열기」 버튼을 낸다

	/* ── 작업 공간: GitHub · 로컬 폴더 · 샘플 ─────────────────────── */
	function setWorkspace(kind, name, root, files) {
		swapping = true;
		for (const d of Array.from(docs.values())) { tabsOrder = tabsOrder.filter((x) => x !== d); docs.delete(d.uri.toString()); d.model.dispose(); em.closeDoc.fire(d); }
		activeDoc = null; monacoEditor.setModel(null); plain.show(null); $('editorEmpty').hidden = false; renderTabs(); renderCrumb(); em.activeEditor.fire(undefined);
		ws.kind = kind; ws.name = name; ws.root = root; ws.files = files;
		/* 어디를 열었는지 제목줄에 꼬리표로 — 「localhost 에서 열었으니 로컬 저장이겠지」 하고 헷갈렸다(2026-10-16).
		   저장이 GitHub 커밋인지 · 내 PC 파일인지 · 내려받기인지는 이 꼬리표가 정한다 */
		const WS_TAG = { github: ['GitHub', '저장 = GitHub 에 커밋'], local: ['로컬 폴더', '저장 = 이 PC 의 파일에 씀'], sample: ['샘플', '저장 = 파일 내려받기'] };
		const tag = WS_TAG[kind] || [kind, ''];
		const wn = $('wsName');
		wn.innerHTML = '';
		const b = el('span', 'ws-kind ws-kind-' + kind, tag[0]); b.title = tag[1];
		wn.appendChild(b); wn.appendChild(document.createTextNode(' ' + name));
		wn.title = tag[1];
		$('stWs').textContent = (kind === 'github' ? '⎇ ' : kind === 'local' ? '📁 ' : '') + name + ' · ' + tag[1];
		renderExplorer();
		refreshPresets();
		swapping = false;
		rememberWs(kind === 'github' && ws.gh ? { kind: 'github', relay: !!ws.gh.relay, repo: ws.gh.owner + '/' + ws.gh.repo, branch: ws.gh.branch || '' }
			: kind === 'local' ? { kind: 'local', name: name } : { kind: 'sample' });
	}
	/* 팔레트에 실을 프리셋 — 연 작업 공간에 ui/presets/*.html 이 있으면 그것이 단일 소스이고(그 저장소의 프리셋),
	   없으면 번들에 실린 것을 쓴다(샘플·오프라인). 파싱·치환은 presetModel 이 한다 */
	const PRESET_PATH = /(^|\/)ui\/presets\/[^/]+\.html$/i;
	async function refreshPresets() {
		const pm = M.presetModel;
		if (!pm || !M.paletteView || !M.paletteView.setPresets) return;
		const map = {};
		for (const [p, f] of ws.files) {
			if (!PRESET_PATH.test(p)) continue;
			try { map[p] = f.content != null ? f.content : await f.load(); } catch (e) { /* 못 읽은 프리셋은 건너뛴다 */ }
		}
		M.paletteView.setPresets(pm.list(Object.keys(map).length ? map : (M.PRESETS || {})));
	}
	let pickedDir = '';   // 탐색기에서 고른 폴더(경로). 새 화면 만들기의 기본 경로가 된다
	/* 탐색기를 처음 그릴 때 펼쳐 둘 경로(2026-09-17 지시) — 이 경로로 가는 길만 펼치고 나머지는 전부 접는다.
	   이름으로 고르면(system·ui 처럼) 다른 가지의 같은 이름까지 펼쳐져 트리가 길어졌다. 없는 경로면 그냥 다 접힌다. */
	const OPEN_DIR = 'src/main/webapp/system/demo/ui';
	function renderExplorer() {
		const box = $('explorer'); box.innerHTML = '';
		const paths = Array.from(ws.files.keys()).sort();
		$('explorerSub').textContent = paths.length ? paths.length + ' 파일' : '';
		const tools = el('div', 'ex-tools');
		const filter = el('input'); filter.type = 'text'; filter.placeholder = '파일 이름 검색 (/ 를 넣으면 경로)';
		filter.title = '파일 이름으로 거릅니다. ui/page 처럼 / 를 넣으면 경로로 찾습니다';
		tools.appendChild(filter);
		/* 「새 화면·AI 화면·실행」은 활동 막대로 옮겼다(2026-09-20 지시 — index.html actNew·actAi·actRun).
		   여기(탐색기)에는 파일을 찾는 것만 남긴다. */
		if (pendingLocal) {   /* 마지막에 연 로컬 폴더 — 브라우저가 권한을 다시 물어야 해서 클릭이 필요하다 */
			const re = el('button', 'tb', '📂 ' + pendingLocal.name + ' 다시 열기'); re.type = 'button';
			re.title = '마지막에 연 폴더입니다. 브라우저가 권한을 물으면 허용하세요.';
			re.onclick = async () => {
				const h = pendingLocal.handle;
				try { if ((await h.requestPermission({ mode: 'readwrite' })) !== 'granted') { toast('warn', '폴더 권한을 얻지 못해 열지 못했습니다.'); return; } }
				catch (e) { toast('warn', '폴더를 열지 못했습니다: ' + e.message); return; }
				pendingLocal = null; await openLocalDir(h);
			};
			tools.appendChild(re);
		}
		box.appendChild(tools);
		const treeBox = el('div', 'ex-tree'); box.appendChild(treeBox);   // 가로·세로 스크롤은 이 안쪽에서만 — 위 도구줄은 같이 밀리지 않는다(studio.css)
		const draw = () => {
			treeBox.innerHTML = '';
			const q = filter.value.trim().toLowerCase();
			const rootNode = { dirs: new Map(), files: [] };
			for (const p of paths) {
				/* **파일 이름**으로 거른다 — 경로까지 보면 폴더 이름에 걸려 다 남는다(SYS 가 system 에 걸리던 실사고).
				   슬래시를 넣으면 경로 검색으로 본다(ui/page 처럼). */
				if (q) {
					const hay = q.indexOf('/') >= 0 ? p.toLowerCase() : p.slice(p.lastIndexOf('/') + 1).toLowerCase();
					if (!hay.includes(q)) continue;
				}
				const parts = p.split('/'); let cur = rootNode;
				for (let i = 0; i < parts.length - 1; i++) { if (!cur.dirs.has(parts[i])) cur.dirs.set(parts[i], { dirs: new Map(), files: [] }); cur = cur.dirs.get(parts[i]); }
				cur.files.push(ws.files.get(p));
			}
			const ul = el('ul', 'ftree');
			const build = (node, into, depth, prefix) => {
				for (const [name, sub] of Array.from(node.dirs.entries()).sort()) {
					const dirPath = (prefix ? prefix + '/' : '') + name;
					/* 거르는 중에는(q) 걸린 파일을 보여줘야 하니 다 펼친다 */
					const li = el('li'); if (!q && !(OPEN_DIR === dirPath || OPEN_DIR.startsWith(dirPath + '/'))) li.classList.add('closed');
					const row = el('div', 'row dir'); row.appendChild(el('span', 'ic', '▸')); row.appendChild(el('span', 'nm', name));
					row.dataset.dir = dirPath;
					row.title = dirPath;
					row.onclick = () => {
						li.classList.toggle('closed'); row.querySelector('.ic').textContent = li.classList.contains('closed') ? '▸' : '▾';
						pickedDir = dirPath;                                    // 고른 폴더 — 새 화면의 경로가 된다
						treeBox.querySelectorAll('.row.dir.pick').forEach((x) => x.classList.remove('pick'));
						row.classList.add('pick');
						host.setStatusBarMessage('폴더: ' + dirPath, 2500);
					};
					if (!li.classList.contains('closed')) row.querySelector('.ic').textContent = '▾';
					if (dirPath === pickedDir) row.classList.add('pick');
					li.appendChild(row); const cul = el('ul'); build(sub, cul, depth + 1, dirPath); li.appendChild(cul); into.appendChild(li);
				}
				for (const f of node.files.sort((a, b) => a.name.localeCompare(b.name))) {
					const li = el('li'); const row = el('div', 'row'); row.dataset.path = f.path;
					row.appendChild(el('span', 'ic', isScreen(f.name) ? '<>' : '·'));
					const nm = el('span', 'nm' + (isScreen(f.name) ? ' moca' : ''), f.name); row.appendChild(nm);
					row.title = f.path;
					row.onclick = () => {
						pickedDir = f.path.replace(/\/[^/]*$/, '');            // 파일을 고르면 그 폴더가 고른 폴더다
						if (!isTextFile(f.name)) { toast('warn', '텍스트 파일만 엽니다: ' + f.name); return; }
						openFile(f, true).catch(() => { });
					};
					li.appendChild(row); into.appendChild(li);
				}
			};
			build(rootNode, ul, 0, '');
			treeBox.appendChild(ul);
			highlightExplorer();
		};
		filter.oninput = draw;
		draw();
	}
	/** 탐색기에서 그 파일 줄을 펼쳐 표시하고 **보이는 자리로 굴린다** — 목록이 길면 표시만 해서는 못 찾는다(2026-09-20 지시) */
	function revealInExplorer(path) {
		const row = document.querySelector('.ftree .row[data-path="' + CSS.escape(path) + '"]');
		if (!row) return;
		let li = row.parentElement;
		while (li) {   // 닫힌 가지 안이면 펼친다
			if (li.tagName === 'LI') { li.classList.remove('closed'); const ic = li.querySelector(':scope > .row.dir > .ic'); if (ic) ic.textContent = '▾'; }
			li = li.parentElement;
		}
		document.querySelectorAll('.ftree .row.on').forEach((r) => r.classList.remove('on'));
		row.classList.add('on');
		try { row.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { row.scrollIntoView(false); }
	}

	function highlightExplorer() {
		document.querySelectorAll('.ftree .row.on').forEach((r) => r.classList.remove('on'));
		if (activeDoc) { const r = document.querySelector('.ftree .row[data-path="' + CSS.escape(activeDoc.file.path) + '"]'); if (r) { r.classList.add('on'); let li = r.parentElement; while (li) { if (li.tagName === 'LI') { li.classList.remove('closed'); const ic = li.querySelector(':scope > .row.dir > .ic'); if (ic) ic.textContent = '▾'; } li = li.parentElement; } } }   /* 펼친 가지는 펼침표도 ▾ 로 — 안 바꾸면 열려 있는데 ▸ 로 남는다 */
	}
	const isTextFile = (n) => /\.(html?|jsp|js|css|json|xml|md|txt|properties|yml|yaml|sql|svg|ts|java|csv)$/i.test(n);

	/* ── GitHub ─────────────────────────────────────────────────
	   두 가지 길.
	   ① 서버 중계(/studio/*) — teammoca.co.kr 처럼 GitHub 로그인·관리자 승인이 있는 곳. 토큰은 서버 세션에만 있고,
	      브라우저는 저장소 목록(repos.do)에서 골라 tree/file/commit 을 중계로 부른다. 승인 전(PENDING)·차단(BLOCKED)은 서버가 거절한다.
	   ② 개인 액세스 토큰(PAT) — 중계 엔드포인트가 없는 곳(포터블·오프라인)의 종전 방식(openGithubToken). */
	const auth = { available: null, configured: false, user: null, loginUsable: true, loginHost: '' };   // available: null=아직 모름 · false=중계 없음
	/* loginUsable — GitHub OAuth 콜백 주소(운영 도메인)와 지금 보고 있는 주소가 다르면 로그인을 시작해선 안 된다.
	   로컬(localhost)에서 시작하면 GitHub 이 콜백 도메인(운영)으로 돌려보내 브라우저가 통째로 운영 사이트로 넘어갔다(2026-09-19). */
	const csrfToken = () => (document.cookie.match(/(?:^|;\s*)MOCA-CSRF-TOKEN=([^;]+)/) || [])[1] || '';
	/* ── 로그인 유지(2026-09-17 지시) ───────────────────────────────
	   로그인 상태는 서버 세션에만 있어 30분이 지나거나 브라우저를 새로 열면 풀렸다. 토큰을 어디에 더 두지 않고,
	   「전에 로그인했었다」는 사실(계정·권한범위)만 이 브라우저에 적어 둔다. 세션이 없으면 기동 때 GitHub 로 한 번
	   다녀와 세션을 다시 만든다 — 이미 승인한 앱이라 GitHub 는 클릭 없이 되돌려보낸다(GitHub 로그인까지 풀렸을 때만 로그인 화면).
	   되돌아왔는데도 로그인이 아니면 그 기억을 지운다 — 무한 왕복을 막는다. 로그아웃할 때도 지운다. */
	const SEEN_KEY = 'moca.studio.auth';
	const AUTO_KEY = 'moca.studio.autoLogin';   // 이 탭에서 자동 재로그인을 이미 해 봤는지(sessionStorage)
	function seenAuth() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || 'null'); } catch (e) { return null; } }
	function rememberAuth(v) { try { v ? localStorage.setItem(SEEN_KEY, JSON.stringify(v)) : localStorage.removeItem(SEEN_KEY); } catch (e) { } }
	async function sapi(path, init) {
		const headers = Object.assign({ Accept: 'application/json' }, (init && init.headers) || {});
		if (init && init.method && init.method !== 'GET') { headers['Content-Type'] = 'application/json'; headers['X-CSRF-TOKEN'] = csrfToken(); }
		const res = await fetch('/studio/' + path, Object.assign({ credentials: 'same-origin' }, init, { headers }));
		let j = null; try { j = await res.json(); } catch (e) { }
		if (!res.ok) { const err = new Error((j && (j.message || j.error)) || (res.status + ' ' + res.statusText)); err.status = res.status; err.code = j && j.error; throw err; }
		return j;
	}
	async function refreshAuth() {
		try {
			const j = await sapi('auth/me.do');
			auth.available = true; auth.configured = !!j.configured; auth.user = j.login ? j.user : null;
			auth.serverLogin = !!j.serverLogin;   // 서버 토큰이 있다 — moca 계정으로 들어오면 서버가 대신 저장소를 연다(터널 주소용)
			/* 로그인을 시작해도 되는 주소인가 — 콜백이 등록된 도메인(서버가 알려 준다)과 지금 보고 있는 주소가 같아야 한다.
			   다른데 시작하면 GitHub 이 그 도메인으로 돌려보내 브라우저가 통째로 넘어간다(로컬에서 열었는데 운영 사이트가 뜨던 일).
			   서버가 아니라 여기서 보는 이유 — 운영은 프록시 뒤라 서버가 보는 호스트는 프록시 설정에 좌우된다. 브라우저는 정확히 안다.
			   구버전 서버는 loginHost 를 주지 않으므로 종전처럼 된다고 본다. */
			auth.loginHost = j.loginHost || '';
			auth.loginUsable = !auth.loginHost || auth.loginHost.toLowerCase() === location.hostname.toLowerCase();
			if (auth.user) {
				rememberAuth({ login: auth.user.GH_LOGIN, scope: (seenAuth() || {}).scope || 'repo' });   // 세션이 없어지면 이 범위로 조용히 다시 로그인한다
				/* ★ 자동 재로그인 자물쇠를 푼다 — 로그인에 성공했으므로 「왕복이 실패했다」는 표시가 남아 있으면 안 된다.
				   종전에는 한 번 잠그고 안 풀어서, 같은 탭을 계속 쓰는 중에 서버가 재시작되거나 세션이 만료되면
				   다시 이어 붙이지 못하고 로그인 화면이 떴다(2026-09-20 지적: "계속 쓰는 중인데 왜 자꾸 떠"). */
				try { sessionStorage.removeItem(AUTO_KEY); } catch (e) { }
			}
		} catch (e) {
			if (e.status === 404 || !e.status) auth.available = false;   // 엔드포인트 없음(포터블) 또는 서버 없음(file://)
			auth.user = null;
		}
		renderAuth();
		return auth;
	}
	function renderAuth() {
		renderGate();
		const b = $('btnUser'); if (!b) return;
		b.hidden = !auth.available; b.innerHTML = ''; b.classList.remove('on');
		if (!auth.available) return;
		if (!auth.user) {
			/* 터널 주소(GitHub 로그인 불가 + 서버 토큰 있음)에서는 이 버튼이 moca 로그인을 연다 — 이름도 그렇게 */
			if (auth.serverLogin && !auth.loginUsable) { b.textContent = 'moca 로그인'; b.title = 'moca 계정으로 로그인하면 서버에 등록된 저장소를 엽니다'; return; }
			b.textContent = 'GitHub 로그인'; b.title = 'GitHub 계정으로 로그인하면 내 저장소를 바로 골라 열 수 있습니다'; return;
		}
		if (auth.user.GH_AVATAR) { const img = el('img'); img.src = auth.user.GH_AVATAR; img.alt = ''; img.referrerPolicy = 'no-referrer'; b.appendChild(img); }
		b.appendChild(el('span', null, auth.user.GH_LOGIN));
		const st = auth.user.STATUS;
		if (st !== 'APPROVED') b.appendChild(el('span', 'pill ' + (st === 'BLOCKED' ? 'bad' : 'wait'), st === 'BLOCKED' ? '차단' : '승인 대기'));
		b.title = (auth.user.GH_NAME || auth.user.GH_LOGIN) + ' — ' + (st === 'APPROVED' ? '승인됨' : st === 'BLOCKED' ? '사용 차단' : '관리자 승인 대기 중') + ' (누르면 로그아웃)';
		b.classList.add('on');
	}
	const statusText = () => !auth.user ? '' : auth.user.STATUS === 'APPROVED' ? '승인된 계정입니다. 「GitHub 저장소」로 내 저장소를 여세요.'
		: auth.user.STATUS === 'BLOCKED' ? '관리자가 사용을 차단한 계정입니다.'
		: '관리자 승인 대기 중입니다. 승인되면 이 계정으로 바로 저장소를 열 수 있고, 그동안 샘플·로컬 폴더는 쓸 수 있습니다.';
	async function startLogin(scope) {
		if (!auth.configured) { toast('warn', '이 서버에는 GitHub 로그인이 설정되어 있지 않습니다.'); return; }
		if (!auth.loginUsable) {
			const where = auth.loginHost ? auth.loginHost + ' 에서만' : '다른 주소에서만';
			const go = await dialogButtons('info', '이 주소에서는 GitHub 로그인을 쓸 수 없습니다',
				'GitHub 로그인은 ' + where + ' 됩니다(콜백 주소가 그쪽으로 등록돼 있어, 여기서 시작하면 브라우저가 그 사이트로 넘어갑니다). 대신 개인 액세스 토큰으로 저장소를 열 수 있습니다.',
				['토큰으로 저장소 열기']);
			if (go) openGithubToken();
			return;
		}
		if (!scope) {
			const pick = await dialogButtons('info', 'GitHub 로그인', '어떤 범위의 저장소를 열까요? 처음 로그인하면 관리자 승인 뒤에 저장소를 열 수 있습니다.',
				[{ title: '공개 저장소만', scope: 'public_repo' }, { title: '비공개 포함', scope: 'repo' }]);
			if (!pick) return;
			scope = pick.scope;
		}
		rememberAuth(Object.assign({}, seenAuth(), { scope: scope }));
		location.href = '/studio/auth/login.do?scope=' + encodeURIComponent(scope);
	}

	/* ── 시작 화면(게이트) ─────────────────────────────────────
	   홈페이지에서 들어오면 곧바로 로그인 화면이 보여야 한다(작은 버튼을 찾아 눌러야 한다는 걸 아무도 모른다 — 2026-09-11 지시).
	   중계가 있는 곳에서 ① 로그인 전 → GitHub 로그인 카드, ② 로그인했지만 승인 전/차단 → 상태 카드, ③ 승인 → 안 뜸.
	   「로그인 없이 둘러보기」를 누르면 이 창이 살아 있는 동안(sessionStorage)만 숨긴다. */
	const GATE_SKIP = 'moca.studio.gateSkip';
	function gateSkipped() { try { return sessionStorage.getItem(GATE_SKIP) === '1'; } catch (e) { return false; } }
	function skipGate(v) { try { if (v) sessionStorage.setItem(GATE_SKIP, '1'); else sessionStorage.removeItem(GATE_SKIP); } catch (e) { } }
	function renderGate() {
		const g = $('gate'), card = $('gateCard'); if (!g) return;
		const u = auth.user;
		const show = auth.available && (!u || u.STATUS !== 'APPROVED') && !gateSkipped();
		g.hidden = !show; if (!show) return;
		card.innerHTML = '';
		card.appendChild(el('div', 'brand-big', 'MOCA Web Studio'));
		const steps = el('div', 'steps');
		const st = [['GitHub 로그인', u ? 'done' : 'on'], ['사용자 정보', u ? (u.PROFILE_DONE ? 'done' : 'on') : ''], ['관리자 승인', u ? (u.STATUS === 'APPROVED' ? 'done' : (u.PROFILE_DONE ? 'on' : '')) : ''], ['저장소 열기', '']];
		st.forEach(([t, c], i) => steps.appendChild(el('span', c, (i + 1) + '. ' + t)));
		card.appendChild(steps);
		const actions = el('div', 'actions'), foot = el('div', 'foot');
		if (!u) {
			card.appendChild(el('h2', null, 'GitHub 계정으로 시작하세요'));
			card.appendChild(el('p', null, '내 GitHub 저장소를 열어 MOCA 화면을 편집하고 바로 커밋합니다. 처음 로그인하면 사용자 정보를 적고, 관리자가 승인하면 그 계정으로 언제든 바로 들어옵니다.'));
			const b1 = el('button', 'tb pri'); b1.innerHTML = 'GitHub 로그인 — 비공개 저장소 포함<small>회사·개인 비공개 저장소까지 열고 커밋합니다 (권한 repo)</small>'; b1.onclick = () => startLogin('repo');
			const b2 = el('button', 'tb'); b2.innerHTML = 'GitHub 로그인 — 공개 저장소만<small>공개 저장소만 열고 커밋합니다 (권한 public_repo)</small>'; b2.onclick = () => startLogin('public_repo');
			actions.appendChild(b1); actions.appendChild(b2);
			/* moca 계정 — 토큰은 서버가 들고 있다. GitHub 로그인을 못 쓰는 터널 주소에서 시연할 때의 길(2026-09-29) */
			if (auth.serverLogin) {
				const b3 = el('button', 'tb' + (auth.loginUsable ? '' : ' pri')); b3.innerHTML = 'moca 계정으로 로그인<small>서버에 등록된 저장소를 GitHub 로그인 없이 엽니다</small>'; b3.onclick = () => mocaLogin();
				if (auth.loginUsable) actions.appendChild(b3); else actions.insertBefore(b3, actions.firstChild);
			}
			/* 「로그인 없이 둘러보기」 — **개발(localhost)에서만** 둔다 (2026-09-21).
			   운영에서 없애는 까닭: 홈페이지 버튼을 「체험하기」에서 「시연하기」로 바꿨다. 체험이던 시절에는
			   아무나 샘플을 만져 보는 문이 맞았지만, 지금은 승인된 계정만 들어오는 것이 뜻이다 —
			   문을 남겨 두면 버튼 이름만 바뀌고 실제로는 아무나 들어온다.
			   ★ 로컬에 남기는 까닭: GitHub OAuth 콜백이 **운영 주소로 고정**돼 있어 localhost 에서는
			     로그인 자체가 안 된다. 문까지 막으면 개발·검증이 통째로 막힌다(실제로 막혔다). */
			/* 개발 PC 를 터널로 내보내 폰에서 열 때도 같다(2026-09-23) — 그 주소에서는 로그인을 시작할 수 없어(콜백이 다른 도메인)
			   문을 안 두면 관문이 막다른 곳이 된다. 운영은 콜백 도메인과 주소가 같아 loginUsable 이라 이 문이 뜨지 않는다. */
			if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || !auth.loginUsable) {
				const skip = el('button', 'lnk', '로그인 없이 둘러보기 (개발 PC 전용)');
				skip.onclick = () => { skipGate(true); renderGate(); };
				foot.appendChild(skip);
			}
			const guide = el('a', null, '가이드'); guide.href = '../moca-guide.html#d-intellisense'; guide.target = '_blank'; guide.rel = 'noopener'; foot.appendChild(guide);
		} else {
			const blocked = u.STATUS === 'BLOCKED';
			card.appendChild(el('h2', null, blocked ? '사용이 차단된 계정입니다' : (u.PROFILE_DONE ? '관리자 승인을 기다리는 중입니다' : '사용자 정보를 알려 주세요')));
			const who = el('div', 'who'); if (u.GH_AVATAR) { const img = el('img'); img.src = u.GH_AVATAR; img.alt = ''; img.referrerPolicy = 'no-referrer'; who.appendChild(img); }
			const wt = el('div'); wt.appendChild(el('div', 'nm', u.GH_LOGIN + (u.USER_NAME ? ' · ' + u.USER_NAME : ''))); wt.appendChild(el('div', 'st', [u.COMPANY, u.PHONE, u.USER_EMAIL].filter(Boolean).join(' · ') || '사용자 정보 없음')); who.appendChild(wt);
			card.appendChild(who);
			card.appendChild(el('p', null, blocked ? '관리자가 이 계정의 사용을 막았습니다. 문의가 필요하면 관리자에게 연락해 주세요.'
				: u.PROFILE_DONE ? '관리자가 확인한 뒤 승인합니다. 승인되면 이 화면이 사라지고 바로 저장소를 고를 수 있습니다 — 잠시 뒤 「다시 확인」을 눌러 보세요.'
				: '관리자가 승인할 때 보는 정보입니다. 이름·회사명·전화·이메일을 적어 주세요.'));
			if (!blocked) {
				const bp = el('button', 'tb' + (u.PROFILE_DONE ? '' : ' pri')); bp.innerHTML = (u.PROFILE_DONE ? '사용자 정보 수정' : '사용자 정보 입력') + '<small>이름 · 회사명 · 전화번호 · 이메일</small>'; bp.onclick = () => editProfile(!u.PROFILE_DONE);
				actions.appendChild(bp);
				if (u.PROFILE_DONE) { const br = el('button', 'tb pri'); br.innerHTML = '다시 확인<small>승인됐는지 지금 확인합니다</small>'; br.onclick = async () => { await refreshAuth(); if (auth.user && auth.user.STATUS === 'APPROVED') { toast('info', '승인되었습니다 — 저장소를 고르세요.'); openGithub(); } else toast('info', '아직 승인 전입니다.'); }; actions.appendChild(br); }
			}
			const skip = el('button', 'lnk', '둘러보기 (샘플 화면·로컬 폴더)'); skip.onclick = () => { skipGate(true); renderGate(); }; foot.appendChild(skip);
			const out = el('button', 'lnk', '로그아웃'); out.onclick = async () => { try { await sapi('auth/logout.do', { method: 'POST', body: '{}' }); } catch (e) { } skipGate(false); await refreshAuth(); }; foot.appendChild(out);
		}
		card.appendChild(actions); card.appendChild(foot);
	}
	/* moca 계정 로그인 — AI 스튜디오와 같은 창구(/studio/ai/login.do). 통과한 세션은 서버 토큰으로 저장소 중계를 쓴다.
	   비밀번호 칸은 AI 스튜디오 로그인처럼 일반 입력이다(크롬이 터널 주소의 비밀번호를 저장·유출 검사하지 않게) */
	async function mocaLogin() {
		const v = await dialogForm([
			{ key: 'id', label: '아이디', value: 'moca', required: true, maxLength: 50 },
			{ key: 'pw', label: '비밀번호', required: true, maxLength: 100 },
		], { title: 'moca 계정으로 로그인', ok: '로그인' });
		if (!v) return;
		try {
			const r = await sapi('ai/login.do', { method: 'POST', body: JSON.stringify(v) });
			if (!r || r.result !== 'OK') { toast('warn', (r && r.message) || '로그인하지 못했습니다.'); return; }
		} catch (e) { toast('error', e.message); return; }
		await refreshAuth();
		if (auth.user && auth.user.SERVER) { toast('info', '로그인했습니다 — 저장소를 고르세요.'); openGithub(); }
		else toast('warn', '로그인은 됐지만 서버 토큰이 설정돼 있지 않습니다.');
	}
	async function onUserClick() {
		if (!auth.user) return auth.serverLogin && !auth.loginUsable ? mocaLogin() : startLogin();
		if (auth.user.SERVER) {   // moca 계정 — 프로필이 없다(GitHub 계정이 아니므로)
			const r = await dialogButtons('info', 'moca', '서버 토큰으로 저장소를 여는 중입니다.', [{ title: '로그아웃', act: 'logout' }]);
			if (!r) return;
			try { await sapi('auth/logout.do', { method: 'POST', body: '{}' }); } catch (e) { }
			await refreshAuth(); toast('info', '로그아웃했습니다.'); return;
		}
		const r = await dialogButtons('info', auth.user.GH_LOGIN, statusText(), [{ title: '프로필 수정', act: 'profile' }, { title: '로그아웃', act: 'logout' }]);
		if (!r) return;
		if (r.act === 'profile') return editProfile(false);
		try { await sapi('auth/logout.do', { method: 'POST', body: '{}' }); } catch (e) { }
		rememberAuth(null);   // 자동 재로그인 기억도 지운다 — 안 지우면 다음에 열 때 다시 로그인된다
		try { sessionStorage.setItem(AUTO_KEY, '1'); } catch (e) { }   // 이 탭에서는 더 시도하지 않는다
		await refreshAuth(); toast('info', '로그아웃했습니다.');
	}
	/* 프로필(이름·회사명·전화·이메일) — 첫 로그인 뒤 비어 있으면 묻고(승인 심사용), 언제든 사용자 버튼에서 고친다. 관리자도 ERP 에서 고칠 수 있다 */
	async function editProfile(first) {
		const u = auth.user; if (!u) return false;
		const v = await dialogForm([
			{ key: 'USER_NAME', label: '이름', value: u.USER_NAME || u.GH_NAME || '', required: true, maxLength: 100 },
			{ key: 'COMPANY', label: '회사명', value: u.COMPANY || '', maxLength: 200 },
			{ key: 'PHONE', label: '전화번호', value: u.PHONE || '', placeHolder: '010-0000-0000', maxLength: 30 },
			{ key: 'USER_EMAIL', label: '이메일', value: u.USER_EMAIL || '', placeHolder: 'name@company.com', maxLength: 300 },
		], { title: first ? '사용자 정보를 알려 주세요' : '프로필 수정', detail: first ? '관리자가 승인할 때 보는 정보입니다. 나중에 사용자 버튼에서 고칠 수 있습니다.' : '', ok: '저장' });
		if (!v) return false;
		try { const r = await sapi('auth/profile.do', { method: 'POST', body: JSON.stringify(v) }); if (r && r.user) auth.user = r.user; renderAuth(); toast('info', '프로필을 저장했습니다.'); return true; }
		catch (e) { relayError(e); return false; }
	}
	function relayError(e) {
		if (e.code === 'STUDIO_LOGIN_REQUIRED' || e.code === 'GITHUB_TOKEN_INVALID') { auth.user = null; renderAuth(); toast('warn', e.message + ' 다시 로그인해 주세요.'); }
		else if (e.code === 'STUDIO_NOT_APPROVED' || e.code === 'STUDIO_BLOCKED') { refreshAuth(); toast('warn', e.message); }
		else toast('error', e.message);
	}
	async function openGithub() {
		if (auth.available === null) await refreshAuth();
		if (!auth.available) return openGithubToken();
		if (!auth.user) { const r = await dialogButtons('info', 'GitHub 로그인이 필요합니다', 'GitHub 계정으로 로그인하면 내 저장소 목록에서 골라 바로 편집·커밋할 수 있습니다.', ['로그인']); if (r) startLogin(); return; }
		if (auth.user.STATUS !== 'APPROVED') { await dialogButtons('info', auth.user.STATUS === 'BLOCKED' ? '사용이 차단된 계정입니다' : '승인 대기 중입니다', statusText(), ['확인']); return; }
		const last = JSON.parse(localStorage.getItem('moca.studio.gh') || '{}');
		host.setStatusBarMessage('저장소 목록을 읽는 중…');
		let repos;
		try { repos = await sapi('gh/repos.do'); } catch (e) { host.setStatusBarMessage('', 0); return relayError(e); }
		host.setStatusBarMessage('', 0);
		if (!repos.length) { toast('warn', '이 계정으로 열 수 있는 저장소가 없습니다.'); return; }
		repos.sort((a, b) => (a.full_name === last.repo ? -1 : b.full_name === last.repo ? 1 : 0));   // 마지막에 연 저장소를 맨 위로
		const items = repos.map((r) => ({ label: r.full_name + (r.private ? ' 🔒' : ''), description: [r.push ? '' : '읽기 전용', r.pushed_at ? r.pushed_at.slice(0, 10) : '', r.description || ''].filter(Boolean).join(' · '), repo: r }));
		/* 비공개가 하나도 없으면 「공개 저장소만」(public_repo)으로 로그인한 것이다 — 비공개 저장소가 왜 없는지 모른 채 목록만 뒤지게 된다(2026-10-16) */
		const noPriv = !repos.some((r) => r.private);
		const pick = await dialogPick(items, { title: '저장소 선택 (' + repos.length + ')', filter: true,
			hint: noPriv ? '비공개 저장소가 안 보이면 「공개 저장소만」 권한으로 로그인한 것입니다 — [비공개 포함으로 다시 로그인]을 누르세요.' : '',
			extra: noPriv ? [{ label: '비공개 포함으로 다시 로그인', onClick: () => startLogin('repo') }] : [] });
		if (!pick) return;
		let branch = pick.repo.default_branch || 'master';
		try {
			const brs = await sapi('gh/branches.do?repo=' + encodeURIComponent(pick.repo.full_name));
			if (brs.length > 1) {
				brs.sort((a, b) => (a.name === branch ? -1 : b.name === branch ? 1 : 0));
				const bp = await dialogPick(brs.map((b) => ({ label: b.name, description: b.name === branch ? '기본' : '' })), { title: '브랜치 선택 — ' + pick.repo.full_name, filter: brs.length > 8 });
				if (!bp) return;
				branch = bp.label;
			}
		} catch (e) { return relayError(e); }
		await openGithubRelay(pick.repo.full_name, branch);
	}
	async function openGithubRelay(fullName, branch) {
		const [owner, repo] = fullName.split('/');
		host.setStatusBarMessage('GitHub 저장소를 읽는 중…');
		try {
			if (!branch) { const r = (await sapi('gh/repos.do')).find((x) => x.full_name === fullName); branch = (r && r.default_branch) || 'master'; }
			ws.gh = { owner, repo, branch, relay: true, token: '' };
			localStorage.setItem('moca.studio.gh', JSON.stringify({ repo: fullName, branch }));
			const tree = await sapi('gh/tree.do?repo=' + encodeURIComponent(fullName) + '&ref=' + encodeURIComponent(branch));
			const files = new Map();
			for (const it of tree.tree || []) {
				if (/(^|\/)(node_modules|\.git|target|dist)\//.test(it.path)) continue;
				const f = { path: it.path, name: it.path.split('/').pop(), sha: it.sha, content: null };
				f.load = async () => (await sapi('gh/file.do?repo=' + encodeURIComponent(fullName) + '&sha=' + f.sha)).content;
				files.set(it.path, f);
			}
			setWorkspace('github', fullName + '@' + branch, '/gh/' + fullName + '/', files);
			host.setStatusBarMessage((tree.truncated ? '(일부만) ' : '') + files.size + ' 파일', 4000);
		} catch (e) { host.setStatusBarMessage('', 0); relayError(e); }
	}

	/* 개인 액세스 토큰(PAT) 방식 — 중계가 없는 곳(포터블·오프라인). 토큰은 이 브라우저(localStorage)에만 남는다 */
	async function ghFetch(pathname, init) {
		const headers = Object.assign({ Accept: 'application/vnd.github+json' }, (init && init.headers) || {});
		if (ws.gh && ws.gh.token) headers.Authorization = 'Bearer ' + ws.gh.token;
		const res = await fetch('https://api.github.com' + pathname, Object.assign({}, init, { headers }));
		if (!res.ok) { let msg = res.status + ' ' + res.statusText; try { const j = await res.json(); if (j.message) msg += ' — ' + j.message; } catch (e) { } throw new Error('GitHub ' + msg); }
		return res.json();
	}
	async function openGithubToken() {
		const last = JSON.parse(localStorage.getItem('moca.studio.gh') || '{}');
		const repo = await dialogInput({ prompt: 'GitHub 저장소 — owner/repo 또는 owner/repo@branch (예: javakorea/moca2026ai)', value: last.repo || '', placeHolder: 'owner/repo@branch' });
		if (!repo) return;
		const m = /^\s*([\w.-]+)\/([\w.-]+)(?:@([\w./-]+))?\s*$/.exec(repo);
		if (!m) { toast('warn', 'owner/repo 형식으로 적으세요.'); return; }
		const token = await dialogInput({ prompt: '개인 액세스 토큰 (비공개 저장소·커밋에 필요, 공개 저장소 읽기만이면 비워 두세요). 이 브라우저에만 저장됩니다.', value: last.token || '', password: true, placeHolder: 'ghp_… (선택)' });
		if (token === undefined) return;
		ws.gh = { owner: m[1], repo: m[2], branch: m[3] || '', token: (token || '').trim() };
		localStorage.setItem('moca.studio.gh', JSON.stringify({ repo: repo.trim(), token: ws.gh.token }));
		await loadGhByToken();
	}
	/* ws.gh(PAT 방식)로 트리를 읽어 작업 공간을 연다 — 저장소를 물어보는 부분과 나눠 두어 복원에서도 쓴다 */
	async function loadGhByToken() {
		host.setStatusBarMessage('GitHub 저장소를 읽는 중…');
		try {
			if (!ws.gh.branch) { const info = await ghFetch('/repos/' + ws.gh.owner + '/' + ws.gh.repo); ws.gh.branch = info.default_branch; }
			const tree = await ghFetch('/repos/' + ws.gh.owner + '/' + ws.gh.repo + '/git/trees/' + encodeURIComponent(ws.gh.branch) + '?recursive=1');
			const files = new Map();
			for (const it of tree.tree || []) {
				if (it.type !== 'blob') continue;
				if (/(^|\/)(node_modules|\.git|target|dist)\//.test(it.path)) continue;
				const name = it.path.split('/').pop();
				files.set(it.path, { path: it.path, name, sha: it.sha, content: null, load: () => ghLoad(it.path, it.sha) });
			}
			setWorkspace('github', ws.gh.owner + '/' + ws.gh.repo + '@' + ws.gh.branch, '/gh/' + ws.gh.owner + '/' + ws.gh.repo + '/', files);
			host.setStatusBarMessage((tree.truncated ? '(일부만) ' : '') + files.size + ' 파일', 4000);
		} catch (e) { toast('error', e.message); host.setStatusBarMessage('', 0); }
	}
	async function ghLoad(p, sha) {
		if (ws.gh.token) { const j = await ghFetch('/repos/' + ws.gh.owner + '/' + ws.gh.repo + '/contents/' + encodePath(p) + '?ref=' + encodeURIComponent(ws.gh.branch)); return utf8b64(j.content); }
		const res = await fetch('https://raw.githubusercontent.com/' + ws.gh.owner + '/' + ws.gh.repo + '/' + ws.gh.branch + '/' + encodePath(p));
		if (!res.ok) throw new Error('raw ' + res.status);
		return res.text();
	}

	/* 로컬 폴더 (File System Access API — Chrome·Edge) */
	async function openLocal() {
		if (!window.showDirectoryPicker) { toast('warn', '이 브라우저는 폴더 열기를 지원하지 않습니다 (Chrome·Edge 에서 되고, 파일은 GitHub 저장소나 샘플로 여세요).'); return; }
		let dir;
		try { dir = await window.showDirectoryPicker({ mode: 'readwrite' }); } catch (e) { return; }
		await openLocalDir(dir);
	}
	/* 고른(또는 기억해 둔) 폴더 핸들로 연다 */
	async function openLocalDir(dir) {
		const files = new Map();
		async function walk(handle, prefix, depth) {
			if (depth > 12) return;
			for await (const [name, h] of handle.entries()) {
				if (/^(node_modules|\.git|target|dist|\.idea|\.vscode)$/.test(name)) continue;
				const p = prefix ? prefix + '/' + name : name;
				if (h.kind === 'directory') await walk(h, p, depth + 1);
				else files.set(p, { path: p, name, handle: h, content: null, load: async () => (await h.getFile()).text() });
			}
		}
		host.setStatusBarMessage('폴더를 읽는 중…');
		await walk(dir, '', 0);
		ws.dirHandle = dir;
		pendingLocal = null;
		await idbPut('lastDir', dir);   // 다음에 열 때 이 폴더로 돌아온다
		setWorkspace('local', dir.name, '/local/' + dir.name + '/', files);
		host.setStatusBarMessage(files.size + ' 파일', 4000);
	}

	/* 마지막에 연 프로젝트로 돌아간다 — 열었으면 true. 못 열면 조용히 샘플로 남는다 */
	async function restoreWs(last) {
		if (!last || !last.kind || last.kind === 'sample') { restoring = false; return false; }
		try {
			if (last.kind === 'github' && last.repo) {
				const m = /^([\w.-]+)\/([\w.-]+)$/.exec(last.repo);
				if (!m) return false;
				if (last.relay) {
					if (!(auth.available && auth.user && auth.user.STATUS === 'APPROVED')) return false;   // 로그인·승인 전이면 그대로 둔다
					await openGithubRelay(last.repo, last.branch || '');
				} else {
					const saved = JSON.parse(localStorage.getItem('moca.studio.gh') || '{}');
					ws.gh = { owner: m[1], repo: m[2], branch: last.branch || '', token: saved.token || '' };
					await loadGhByToken();
				}
				return ws.kind === 'github';
			}
			if (last.kind === 'local') {
				const h = await idbGet('lastDir');
				if (!h) return false;
				let perm = 'prompt';
				try { perm = await h.queryPermission({ mode: 'readwrite' }); } catch (e) { return false; }
				if (perm === 'granted') { await openLocalDir(h); return ws.kind === 'local'; }
				if (perm !== 'denied') { pendingLocal = { handle: h, name: h.name }; renderExplorer(); }   // 클릭해야 권한을 물을 수 있다
				return false;
			}
		} catch (e) { host.setStatusBarMessage('', 0); }
		finally { restoring = false; }
		return false;
	}

	/* 샘플(번들) */
	function openSample() {
		const files = new Map();
		for (const [p, text] of Object.entries(M.SAMPLES || {})) files.set(p, { path: p, name: p.split('/').pop(), content: text, load: async () => text });
		setWorkspace('sample', 'MOCA 샘플', '/sample/', files);
		const first = Array.from(files.values()).find((f) => /TPL077/.test(f.name)) || files.values().next().value;
		if (first) openFile(first, true);
	}
	$('btnGithub').onclick = openGithub;
	$('btnUser').onclick = onUserClick;
	$('btnLocal').onclick = openLocal;
	$('btnSample').onclick = openSample;
	$('btnSample2').onclick = openSample;
	/* 활동 막대의 작업 버튼 — 종전에는 탐색기 도구줄에 있었다(2026-09-20 지시). 동작은 여기 한 곳뿐이고,
	   폰 폭에서는 활동 막대가 숨으므로 「더보기」 시트가 이 버튼들을 대신 누른다(index.html data-act).
	   캐시된 옛 index.html 에는 없을 수 있어 확인하고 건다. */
	if ($('actNew')) $('actNew').onclick = newFile;
	if ($('actAi')) $('actAi').onclick = aiNewPage;
	if ($('actRun')) $('actRun').onclick = runPage;
	$('btnDesign').onclick = () => { if (designPanel) { try { localStorage.setItem('moca.studio.design', 'closed'); } catch (e) { } designPanel.dispose(); } else openDesign(); };   // 토글 — 열려 있으면 닫는다(제목줄이 없어졌으므로)
	$('btnSave').onclick = () => saveDoc(activeDoc);
	if ($('btnSaveAll')) $('btnSaveAll').onclick = saveAll;   // 캐시된 옛 index.html 에는 없을 수 있다
	if ($('btnCommit')) $('btnCommit').onclick = commitPush;
	if ($('btnDeploy')) $('btnDeploy').onclick = deployOps;

	/* 화면 배치 초기화(2026-09-18 지시) — 이 브라우저가 기억한 배치를 지우고 기본값(DEFAULTS)으로 다시 연다.
	   지우는 것은 **화면 배치뿐**이다: 사이드바·디자인뷰 폭, 뷰가 놓인 자리와 접힘, 출력 패널 높이, 뷰 글자 크기, 디자인뷰 열림/닫힘.
	   작업 공간·GitHub 로그인·토큰·열어 둔 탭은 그대로 둔다 — 그것까지 지우면 다시 로그인하고 파일을 다시 찾아야 한다.
	   기억을 지운 뒤 다시 읽어야 한다(배치는 여는 순간 restoreLayout 이 한 번 세운다). */
	const RESET_KEYS = [LAYOUT_KEY, FONT_KEY, 'moca.studio.design'];
	async function resetLayout() {
		const dirty = Array.from(docs.values()).some((d) => d.isDirty);
		const detail = '사이드바·디자인뷰 폭, 뷰를 옮겨 놓은 자리, 접힘, 뷰 글자 크기를 지우고 기본 배치로 다시 엽니다.'
			+ ' 작업 공간·GitHub 로그인은 그대로 둡니다.'
			+ (dirty ? ' 저장하지 않은 편집이 있습니다 — 다시 열면 사라집니다.' : '');
		const pick = await dialogButtons('warning', '화면 배치를 기본값으로 되돌릴까요?', detail, ['되돌리고 다시 열기']);
		if (!pick) return;
		try { RESET_KEYS.forEach((k) => localStorage.removeItem(k)); } catch (e) { }
		location.reload();
	}
	$('btnReset').onclick = resetLayout;
	window.addEventListener('keydown', (e) => {
		if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
		e.preventDefault();
		if (e.shiftKey) saveAll(); else saveDoc(activeDoc);   // Ctrl+Shift+S = 모두 저장
	});
	window.addEventListener('beforeunload', (e) => { if (Array.from(docs.values()).some((d) => d.isDirty)) { e.preventDefault(); e.returnValue = ''; } });

	/* ── 모바일(폰 폭 900px 미만) — 하단 탭 바로 한 번에 한 화면(2026-09-17 지시, A안) ──
	   body.mobile + body[data-mtab=explorer|source|design|props] 를 CSS 가 읽어 그 하나만 보인다. 활동바·손잡이·제목줄 버튼은 CSS 가 숨기고,
	   제목줄 버튼(GitHub·로컬·샘플·저장·출력·계정)은 「더보기」 시트가 대신 누른다(data-act = 버튼 id) — 동작은 원래 버튼 한 곳에만 둔다.
	   데스크톱 배치·localStorage 레이아웃은 손대지 않는다(폰에서 relayout 이 hidden 을 바꿔도 CSS !important 가 탭을 우선한다). */
	const mq = window.matchMedia('(max-width: 899px)');
	function isMobile() { return mq.matches; }

	/* 소스뷰의 스와이프·탭 판정(터치 가로채기 + 스와이프 때 포커스 놓기)은 2026-09-17 **제거**했다 —
	   탭이 한 번에 안 먹고 자판이 깜박이는 등 입력이 더 나빠져서, 원인을 가리려고 손대지 않은 상태로 되돌렸다.
	   필요하면 커밋 95bea0a 의 swipeVsTap 을 참조한다(문턱 16px·touchend preventDefault·-monaco-gesturetap 차단·포커스 해제). */
	function setMTab(id) {
		if (id === 'more') { openMore(); return; }
		if (id === 'design' && !designPanel) { if (!activeDoc) { toast('warn', '화면 HTML 을 먼저 여세요.'); return; } openDesign(); }
		document.body.dataset.mtab = id;
		/* 뷰 탭(탭 id = 섹션 data-sec: explorer·outline·mocaProps·mocaDataset·mocaTransaction·mocaPalette)은 그 섹션 하나만 보이므로 접혀 있으면 편다 — 뷰마다 독립 탭(2026-09-17 지시) */
		const s = document.querySelector('.sec[data-sec="' + id + '"]'); if (s) { s.classList.add('open'); s.style.flex = ''; }
		document.querySelectorAll('.mtabs .mt').forEach((b) => b.classList.toggle('on', b.dataset.mtab === id));
		layoutMonaco();
		if (id === 'source') setTimeout(plain.applyPending, 0);   // 디자인뷰·Outline 이 고른 자리로 스크롤 — 소스 탭이 보일 때 적용한다
		if (id === 'outline' && centerOutlineRow) setTimeout(centerOutlineRow, 0);   // 숨어 있는 동안은 스크롤이 먹지 않는다 — 보일 때 맞춘다
	}
	document.querySelectorAll('.mtabs .mt').forEach((b) => {
		/* 작업 탭(data-act)은 뷰를 바꾸지 않고 활동 막대의 원래 버튼을 대신 누른다 — 더보기 시트와 같은 방식 */
		b.onclick = () => { if (b.dataset.act) { const t = $(b.dataset.act); if (t) t.click(); } else setMTab(b.dataset.mtab); };
	});
	function openMore() {
		const u = $('shUser'), src = $('btnUser');
		u.hidden = src.hidden;
		u.textContent = '';
		if (!src.hidden) { u.append(!auth.user ? 'GitHub 로그인' : 'GitHub 계정 — ' + auth.user.GH_LOGIN); if (auth.user) u.appendChild(el('small', null, (auth.user.STATUS === 'APPROVED' ? '승인됨' : auth.user.STATUS === 'BLOCKED' ? '사용 차단' : '관리자 승인 대기 중') + ' · 누르면 로그아웃')); }
		$('moreSheet').hidden = false;
	}
	function closeMore() { $('moreSheet').hidden = true; }
	$('btnMore').onclick = openMore;
	$('moreScrim').onclick = closeMore;
	$('moreClose').onclick = closeMore;
	$('moreSheet').querySelector('.sheet-grip').onclick = closeMore;   // 그리기를 눌러도 닫힌다
	window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('moreSheet').hidden) closeMore(); });
	document.querySelectorAll('#moreSheet [data-act]').forEach((b) => { b.onclick = () => { closeMore(); const t = $(b.dataset.act); if (t) t.click(); }; });
	$('moreSheet').querySelector('a.sh').addEventListener('click', closeMore);
	/* ── 입력 중에는 헤더·푸터를 감춘다 — **전체 표준**(2026-09-17 지시) ─────────────────
	   폰은 자판이 화면의 절반을 먹는다. 무엇을 입력하든(탐색기 검색·대화상자·편집기·뷰의 값)
	   제목줄·상태줄·하단 탭 바를 감춰 남은 절반을 입력에 다 쓴다. 입력이 끝나면 되돌린다.
	   갈래가 둘이라(셸의 포커스 · 뷰가 보낸 알림) 서로 덮지 않게 따로 세고 하나라도 켜져 있으면 감춘다. */
	const zenOn = { focus: false, view: false };
	function setZen(kind, on) {
		zenOn[kind] = !!on;
		const any = (zenOn.focus || zenOn.view) && isMobile();   // 폰 폭에서만 — PC 는 자판이 없다(편집기를 누를 때마다 제목줄이 사라지던 것을 막는다)
		const el0 = $('studio');
		if (el0.classList.contains('zen') === any) return;
		el0.classList.toggle('zen', any);
		layoutMonaco();
	}
	const isTextEntry = (el) => !!el && (el.tagName === 'TEXTAREA' || el.isContentEditable
		|| (el.tagName === 'INPUT' && /^(text|search|url|email|number|password|tel|)$/i.test(el.getAttribute('type') || '')));
	document.addEventListener('focusin', (e) => { if (isTextEntry(e.target)) setZen('focus', true); });
	document.addEventListener('focusout', () => setTimeout(() => { if (!isTextEntry(document.activeElement)) setZen('focus', false); }, 0));
	window.addEventListener('resize', () => setZen('focus', zenOn.focus));   // 폰↔PC 폭이 바뀌면 다시 판단한다 — 폭이 넓어졌는데 감춘 채로 남지 않게

	/* ── 입력 진단(?diag=1) ─────────────────────────────────────────────────
	   폰에서 "자판은 떠 있는데 글자가 안 찍힌다"를 기기에서 눈으로 보려고 둔다. 주소에 ?diag=1 을 붙이면
	   화면 위에 최근 이벤트가 쌓인다 — 어디서 끊기는지 한 줄로 드러난다:
	     · keydown/beforeinput 이 아예 없다 → 자판이 우리 페이지로 안 보낸다(포커스가 편집기 밖)
	     · 이벤트는 오는데 model 버전이 그대로 → Monaco 입력 파이프라인에서 막힌다
	     · 탭 직후 focusout → 누군가 포커스를 뺏는다
	   평소에는 아무것도 하지 않는다(주소에 붙였을 때만). */
	(function inputDiag() {
		if (new URLSearchParams(location.search).get('diag') !== '1') return;
		const box = el('div'); box.id = 'diagBox';
		box.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99;max-height:38vh;overflow:auto;background:rgba(0,0,0,.88);color:#8f8;font:11px/1.45 Consolas,monospace;padding:6px 8px;white-space:pre-wrap;';
		const lines = [];
		const who = (t) => !t ? '-' : (t.id ? '#' + t.id : (t.className ? '.' + String(t.className).split(' ')[0] : t.tagName || '?'));
		const add = (s) => {
			lines.push(s); if (lines.length > 14) lines.shift();
			const v = monacoEditor && monacoEditor.getModel() ? monacoEditor.getModel().getVersionId() : '-';
			box.textContent = 'MOCA 입력 진단 · model v' + v + ' · 포커스 ' + who(document.activeElement) + '\n' + lines.join('\n');
		};
		document.addEventListener('DOMContentLoaded', () => document.body.appendChild(box));
		if (document.body) document.body.appendChild(box);
		const t = () => new Date().toISOString().slice(14, 22);
		['focusin', 'focusout'].forEach((n) => document.addEventListener(n, (e) => add(t() + ' ' + n + ' → ' + who(e.target)), true));
		['keydown', 'keyup'].forEach((n) => document.addEventListener(n, (e) => add(t() + ' ' + n + ' key=' + e.key + ' @' + who(e.target)), true));
		['beforeinput', 'input'].forEach((n) => document.addEventListener(n, (e) => add(t() + ' ' + n + ' type=' + (e.inputType || '-') + ' data=' + JSON.stringify(e.data) + ' 조합중=' + !!e.isComposing + ' @' + who(e.target)), true));
		['compositionstart', 'compositionupdate', 'compositionend'].forEach((n) => document.addEventListener(n, (e) => add(t() + ' ' + n + ' data=' + JSON.stringify(e.data) + ' @' + who(e.target)), true));
		['touchstart', 'touchend'].forEach((n) => document.addEventListener(n, (e) => add(t() + ' ' + n + ' @' + who(e.target)), true));
		add(t() + ' 진단 시작 — 편집기를 누르고 글자를 쳐 보세요');
	})();

	/* ── 뷰 안쪽 글자 크기(상단 헤더 슬라이더, 2026-09-17 지시 "노안이라 힘들다") ──────────────
	   **도구 자체는 그대로 두고 뷰 안쪽만** 키운다 — 브라우저 확대는 도구까지 같이 커져 화면이 좁아지고,
	   좁아진 만큼 폰에서는 오히려 덜 보인다(사용자 실측). 그래서
	     · 편집기(폰 편집기 textarea·Monaco)와 탐색기·Outline 은 CSS 변수 --m-view-font 로,
	     · 뷰 웹뷰(속성·데이터셋·트랜잭션·팔레트)와 디자인뷰는 iframe zoom 으로 키운다(웹뷰는 다른 문서라 변수가 안 넘어간다).
	   고른 값은 다음에 열 때도 그대로 쓴다. */
	function applyViewFont(px) {
		const v = Math.max(11, Math.min(28, Math.round(px || FONT_BASE)));
		viewFont = v;
		document.documentElement.style.setProperty('--m-view-font', v + 'px');
		if (monacoEditor) {
			const had = monacoEditor.hasTextFocus && monacoEditor.hasTextFocus();
			monacoEditor.updateOptions({ fontSize: v });
			if (had) monacoEditor.focus();   // updateOptions 는 포커스를 뺏을 수 있다(updateOptions 는 뷰를 다시 만들면서 숨은 textarea 를 날린다 — 실측)
		}
		const z = (v / FONT_BASE).toFixed(3);
		/* 디자인뷰(#designFrame)는 뺀다 — 화면을 뷰포트 크기로 그린 뒤 스스로 축소해 보여 주므로
		   여기서 zoom 을 겹치면 좌표·축소율이 어긋나 다 깨진다(2026-09-17 실측). 사이드 뷰만 키운다. */
		document.querySelectorAll('.view-host iframe').forEach((f) => { f.style.zoom = z; });
		/* 뷰 안의 **대화상자**(속성 편집 시트 등)는 이 배율에서 빼야 한다 — 내용이 아니라 도구다.
		   배율을 알려 주면 뷰가 그 역수로 되돌린다(iframe 경계를 넘는 CSS 변수가 없어 메시지로 준다). */
		for (const k of Object.keys(viewFrames)) { try { viewFrames[k].post && viewFrames[k].post({ cmd: 'viewzoom', z: Number(z), font: v }); } catch (e) { } }
		const df = $('designFrame'); if (df && df.style.zoom) df.style.zoom = '';   // 예전 값이 남아 있으면 되돌린다
		const s = $('fontSize'); if (s && String(s.value) !== String(v)) s.value = v;
		try { localStorage.setItem(FONT_KEY, String(v)); } catch (e) { }
		layoutMonaco();
	}
	(function wireFontSize() {
		const s = $('fontSize'); if (!s) return;
		s.value = viewFont;
		s.addEventListener('input', () => applyViewFont(parseInt(s.value, 10)));
		applyViewFont(viewFont);
	})();

	function applyMobile() {
		const m = isMobile();
		document.body.classList.toggle('mobile', m);
		if (m && !document.body.dataset.mtab) setMTab('source');
		document.querySelectorAll('.sec-h').forEach((h) => { h.draggable = !m; });   // 폰에서 제목줄 끌기(뷰 배치)는 끈다 — 터치 스크롤과 겹친다
		layoutMonaco();
	}
	if (mq.addEventListener) mq.addEventListener('change', applyMobile); else mq.addListener(applyMobile);
	window.addEventListener('resize', applyMobile);   // 가려진 탭·iframe 에서는 matchMedia change 가 안 오는 경우가 있어 resize 로도 맞춘다(실측)
	applyMobile();

	/* ── 카탈로그 → 스토어 ───────────────────────────────────────── */
	const storeEm = new vscode.EventEmitter();
	const store = { ready: false, index: null, error: '', origin: '', onDidChange: storeEm.event, checkForUpdate() { }, reload() { return loadCatalog(); } };
	async function loadCatalog() {
		const url = VENDOR + 'moca/js/catalog.js';
		try {
			const text = await (await fetch(url, { cache: 'no-cache' })).text();
			store.index = M.model.buildIndex(M.model.parseCatalog(text));
			store.ready = true; store.origin = url;
			$('stCatalog').textContent = 'MOCA ' + store.index.types.length;
			storeEm.fire();
		} catch (e) { store.error = e.message; $('stCatalog').textContent = 'MOCA ✗'; toast('error', 'catalog.js 를 읽지 못했습니다: ' + e.message); }
	}

	/* ── 선택 동기화 허브 (extension.js 와 같은 순서) ─────────────── */
	let selTimer = null;
	/* 현재 컴포넌트 강조 — 커서가 든 가장 안쪽 MOCA 노드의 여는 태그를 한 가지 색으로만 칠한다(구조 색은 껐다) */
	let curDeco = null;
	function highlightCurrent(doc, offset) {
		if (!monacoEditor || activeDoc !== doc) return;
		if (!curDeco) curDeco = monacoEditor.createDecorationsCollection();
		let node = null;
		try {
			if (isScreen(doc.file.path)) {
				const { nodes } = M.structure.parseStructure(doc.getText());
				for (const n of nodes) { const end = n.end != null ? n.end : n.openEnd; if (n.openStart <= offset && offset <= end && (!node || n.openStart >= node.openStart)) node = n; }
			}
		} catch (e) { node = null; }
		if (!node) { curDeco.clear(); return; }
		const s = doc.positionAt(node.openStart), e = doc.positionAt(node.openEnd);
		curDeco.set([{ range: new monaco.Range(s.line + 1, s.character + 1, e.line + 1, e.character + 1), options: { className: 'moca-cur', isWholeLine: false, overviewRuler: { color: '#4C8DFF', position: monaco.editor.OverviewRulerLane.Left } } }]);
	}
	/* 커서가 있는 곳(offset)을 다섯 뷰에 알린다 — Monaco 커서와 폰 편집기(textarea) 커서가 같은 길을 쓴다 */
	function syncAt(doc, offset) {
		if (!doc) return;
		highlightCurrent(doc, offset);
		M.layoutPreview.selectAt(doc, offset);
		M.outlineView.revealAt(doc, offset);
		M.propertyView.selectAt(doc, offset);
		M.datasetView.selectAt(doc, offset);
		M.transactionView.selectAt(doc, offset);
	}
	function syncSelection() {
		if (!activeDoc) return;
		clearTimeout(selTimer);
		selTimer = setTimeout(() => {
			const doc = activeDoc; if (!doc) return;
			if (plain.on) { plain.syncCursor(); return; }   // 폰 편집기가 켜져 있으면 커서의 출처는 textarea 다
			const ed = editorOf(doc);
			syncAt(doc, doc.offsetAt(ed.selection.active));
		}, 150);
	}

	/* ── Monaco 자동완성·호버 다리 ────────────────────────────────── */
	function bridgeProviders() {
		const KIND = {}; for (const [k, v] of Object.entries(vscode.CompletionItemKind)) KIND[v] = monaco.languages.CompletionItemKind[k] != null ? monaco.languages.CompletionItemKind[k] : monaco.languages.CompletionItemKind.Text;
		const docOf = (model) => Array.from(docs.values()).find((d) => d.model === model);
		for (const { provider, triggers } of vscode.__providers.completion) {
			monaco.languages.registerCompletionItemProvider(['html', 'javascript'], {
				triggerCharacters: triggers,
				provideCompletionItems(model, position) {
					const doc = docOf(model); if (!doc) return { suggestions: [] };
					const pos = new vscode.Position(position.lineNumber - 1, position.column - 1);
					let items = [];
					try { items = provider.provideCompletionItems(doc, pos) || []; } catch (e) { console.error('[studio] completion', e); }
					const word = model.getWordUntilPosition(position);
					const defRange = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);
					return { suggestions: items.map((it) => ({
						label: typeof it.label === 'string' ? it.label : (it.label && it.label.label) || '',
						kind: KIND[it.kind] != null ? KIND[it.kind] : monaco.languages.CompletionItemKind.Text,
						insertText: it.insertText instanceof vscode.SnippetString ? it.insertText.value : (it.insertText || (typeof it.label === 'string' ? it.label : it.label.label)),
						insertTextRules: it.insertText instanceof vscode.SnippetString ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : 0,
						detail: it.detail || '', documentation: it.documentation ? { value: it.documentation.value || String(it.documentation) } : undefined,
						range: it.range ? toMRange(it.range) : defRange, sortText: it.sortText, filterText: it.filterText,
						command: it.command && it.command.command === 'editor.action.triggerSuggest' ? { id: 'editor.action.triggerSuggest', title: '' } : undefined,
					})) };
				}
			});
		}
		for (const { provider } of vscode.__providers.hover) {
			monaco.languages.registerHoverProvider(['html', 'javascript'], {
				provideHover(model, position) {
					const doc = docOf(model); if (!doc) return null;
					let h = null;
					try { h = provider.provideHover(doc, new vscode.Position(position.lineNumber - 1, position.column - 1)); } catch (e) { console.error('[studio] hover', e); }
					if (!h) return null;
					return { range: h.range ? toMRange(h.range) : undefined, contents: h.contents.map((c) => ({ value: c && c.value != null ? c.value : String(c) })) };
				}
			});
		}
	}

	/* 세션만 끊긴 경우의 조용한 재로그인. true 면 페이지가 곧 GitHub 로 떠나므로 기동을 멈춘다. */
	function autoRelogin(login) {
		const seen = seenAuth();
		if (login) {   // 방금 로그인하고 돌아온 길 — 결과에 따라 기억을 정리한다
			if (login !== 'ok' || !auth.user) rememberAuth(null);
			try { sessionStorage.setItem(AUTO_KEY, '1'); } catch (e) { }
			return false;
		}
		if (!auth.available || !auth.configured || auth.user || !seen) return false;
		if (!auth.loginUsable) return false;   // 콜백이 다른 도메인이다 — 떠나면 돌아오지 못한다
		try { if (sessionStorage.getItem(AUTO_KEY) === '1') return false; sessionStorage.setItem(AUTO_KEY, '1'); } catch (e) { return false; }
		host.setStatusBarMessage('GitHub 로그인을 이어가는 중… (' + seen.login + ')');
		bootMsg('GitHub 로그인을 이어가는 중… (' + seen.login + ')');   // 덮개를 쓴 채로 떠난다 — 돌아오면 다시 처음부터다
		location.href = '/studio/auth/login.do?scope=' + encodeURIComponent(seen.scope === 'public_repo' ? 'public_repo' : 'repo');
		return true;
	}

	const LOGIN_ERRORS = {
		denied: 'GitHub 로그인을 취소했습니다.',
		not_configured: '이 서버에는 GitHub 로그인이 설정되어 있지 않습니다.',
		host_mismatch: '이 주소에서는 GitHub 로그인을 쓸 수 없습니다 — 콜백이 다른 도메인으로 등록돼 있습니다. 개인 액세스 토큰으로 저장소를 여세요.',
		state_mismatch: '로그인 요청이 만료되었습니다. 다시 시도해 주세요.',
		token_exchange_failed: 'GitHub 인증에 실패했습니다. 다시 시도해 주세요.',
		userinfo_failed: 'GitHub 사용자 정보를 읽지 못했습니다.',
		db_error: '사용자 등록 중 오류가 났습니다. 관리자에게 알려 주세요.',
	};

	/* 기동 애니메이션은 studio-boot.js가 먼저 시작한다. 단계는 실제 준비 과정에서만 갱신한다. */
	function bootMsg(t, value) {
		if (window.MocaStudioBoot) window.MocaStudioBoot.progress(value, t);
		else { const e = $('bootMsg'); if (e) e.textContent = t; }
	}
	function bootDone() {
		if (window.MocaStudioBoot) window.MocaStudioBoot.finish();
		else { const b = $('boot'); if (b) b.hidden = true; }
	}
	function bootFailed() {
		if (window.MocaStudioBoot) window.MocaStudioBoot.fail('에디터 초기화에 실패했습니다. 다시 시도해 주세요.');
		else { const b = $('boot'); if (b) b.hidden = true; }
	}

	/* ── 시작 ───────────────────────────────────────────────────── */
	/* 워커는 절대 URL 이어야 한다(상대 경로면 WorkerGlobalScope 의 fetch 가 URL 을 못 푼다 — 실측) */
	const VS = location.origin + VENDOR + 'monaco-editor_0.52.2/min/vs';
	window.MonacoEnvironment = { getWorkerUrl: () => URL.createObjectURL(new Blob(['self.MonacoEnvironment={baseUrl:' + JSON.stringify(VS.replace(/\/vs$/, '/')) + '};importScripts(' + JSON.stringify(VS + '/base/worker/workerMain.js') + ');'], { type: 'text/javascript' })) };
	if (typeof require !== 'function' || !require.config) { bootFailed(); return; }
	bootMsg('에디터 모듈을 불러오는 중…', 18);
	require.config({ paths: { vs: VS }, 'vs/nls': { availableLanguages: { '*': 'ko' } } });
	require(['vs/editor/editor.main'], async function () {
		try {
		bootMsg('에디터를 초기화하는 중…', 34);
		/* 단색 테마 — 문법 색을 전부 빼고(체험 페이지와 같은 밝은 회색 한 가지) 커서가 든 MOCA 컴포넌트만 파란 띠로 강조한다(.moca-cur — 2026-09-11 지시) */
		monaco.editor.defineTheme('moca-plain', { base: 'vs-dark', inherit: false, rules: [{ token: '', foreground: 'd4d4d4' }, { token: 'comment', foreground: '8a8a8a' }, { token: 'comment.html', foreground: '8a8a8a' }, { token: 'comment.js', foreground: '8a8a8a' }],
			colors: { 'editor.background': '#1e1e1e', 'editor.foreground': '#d4d4d4', 'editorLineNumber.foreground': '#6e6e6e', 'editorLineNumber.activeForeground': '#c6c6c6', 'editor.selectionBackground': '#264f78', 'editor.inactiveSelectionBackground': '#3a3d41', 'editor.lineHighlightBackground': '#282828', 'editorCursor.foreground': '#aeafad', 'editorIndentGuide.background': '#404040', 'editorIndentGuide.activeBackground': '#707070', 'editorWidget.background': '#252526', 'editorSuggestWidget.background': '#252526', 'editorSuggestWidget.selectedBackground': '#094771', 'editorHoverWidget.background': '#252526', 'minimap.background': '#1e1e1e', 'scrollbarSlider.background': '#79797966' } });
		/* 미니맵(오른쪽에 붙던 축소 지도)은 쓰지 않는다(2026-09-17 지시) — 소스 폭만 먹는다 */
		monacoEditor = monaco.editor.create($('monaco'), { theme: 'moca-plain', automaticLayout: false, fontSize: viewFont, minimap: { enabled: false }, tabSize: 4, insertSpaces: false, wordWrap: 'off', scrollBeyondLastLine: false, model: null, fixedOverflowWidgets: true });
		monacoEditor.onDidChangeCursorSelection((e) => { if (!activeDoc) return; const p = e.selection.getPosition(); $('stPos').textContent = 'Ln ' + p.lineNumber + ', Col ' + p.column; em.selection.fire({ textEditor: editorOf(activeDoc), selections: [fromMSel(e.selection)], kind: e.source }); syncSelection(); });

		const context = { subscriptions: [], extensionPath: '', globalStorageUri: null };
		bootMsg('MOCA 컴포넌트를 연결하는 중…', 48);
		await loadCatalog();
		/* extension.js activate 와 같은 배선 — 제공자 등록 → 뷰 활성화.
		   ?off= 로 골라서 끌 수 있다(2026-09-17) — 폰에서 편집이 안 되는 원인을 좁히려고 둔 스위치다.
		   Monaco 단독(bare.html)은 폰에서 멀쩡하므로 범인은 이 배선 중에 있다.
		     ?off=all         전부 끔(편집기만 남는다 — bare.html 에 가장 가깝다)
		     ?off=providers   자동완성·호버(입력마다 도는 제공자)
		     ?off=views       Outline·속성·팔레트·데이터셋·트랜잭션 뷰(웹뷰 iframe·문서 변경 구독)
		     ?off=deco        커서 위치 컴포넌트 강조(장식)
		     ?off=design      디자인뷰 자동 열기
		   쉼표로 여러 개: ?off=views,design */
		const OFF = (function () {
			const v = (new URLSearchParams(location.search).get('off') || '').toLowerCase();
			const set = new Set(v ? v.split(',').map((x) => x.trim()) : []);
			return (name) => set.has('all') || set.has(name);
		})();
		if (OFF('providers')) host.setStatusBarMessage('자동완성·호버 끔(?off=providers)', 5000);
		else {
			vscode.languages.registerCompletionItemProvider(['html', 'javascript', 'jsp'], new M.completion.MocaCompletionProvider(store), ...M.completion.TRIGGERS);
			vscode.languages.registerHoverProvider(['html', 'javascript', 'jsp'], new M.hover.MocaHoverProvider(store));
			bridgeProviders();
		}
		if (!OFF('deco')) M.decorations.activate(context);
		if (!OFF('views')) {
			M.outlineView.activate(context);
			M.propertyView.activate(context, store);
			M.paletteView.activate(context, store);
			M.datasetView.activate(context, store);
			M.transactionView.activate(context, store);
		}
		window.__mocaOff = OFF;

		/* 시작 소스: 샘플을 먼저 열고, GitHub 로그인 복귀(?login=)면 저장소 선택으로, ?repo=owner/repo@branch 면 그 저장소로 */
		const q = new URLSearchParams(location.search);
		/* ?open= 은 조용한 재로그인(로그인 화면을 거쳐 돌아옴)에서 주소가 바뀌어 사라진다 — 이 탭 기억에 먼저 옮겨 둔다(2026-10-06 실측) */
		try { if (q.get('open')) sessionStorage.setItem('moca.studio.open', q.get('open')); } catch (e) { }
		applyConnectLink();           // #agent=…&token=… 로 열었으면 에이전트 연결값을 먼저 저장한다
		const login = q.get('login');
		if (login) skipGate(false);   // 로그인하고 돌아왔으면 게이트를 다시 판단한다
		bootMsg('로그인 상태를 확인하는 중…', 68);
		await refreshAuth();
		/* 세션만 끊긴 것인지 본다 — 전에 로그인한 적이 있으면 조용히 다시 로그인하고 돌아온다(이 탭에서 한 번만) */
		if (autoRelogin(login)) return;
		/* 마지막에 연 프로젝트를 먼저 읽어 둔다 — 아래 openSample() 이 기억을 「샘플」로 덮어쓰면 안 된다(restoring 이 그동안 기억을 막는다) */
		restoring = true;
		const remembered = lastWs();
		bootMsg(remembered && remembered.kind === 'github' ? '저장소를 여는 중…' : '프로젝트를 여는 중…', 76);
		openSample();   // 먼저 샘플을 띄워 빈 화면을 안 보이게 한다 — 기억해 둔 프로젝트가 있으면 아래에서 그것으로 바꾼다
		const restored = await restoreWs(remembered);
		refreshPublish();   // 커밋·푸시·운영 배포 단추를 쓸 수 있는 서버인가(이 PC 의 개발 서버만)
		restoring = true;   // 탭을 되살리는 동안에도 기억을 덮어쓰지 않는다
		bootMsg('작업하던 화면을 여는 중…', 84);
		try { await restoreDocs(); } catch (e) { }
		/* ?open=<경로> — AI 스튜디오 작업 이력 [화면 편집]이 그 화면 파일을 바로 연다(2026-10-06). 작업 공간 안에서 경로 끝이 같은 파일을 찾는다
		   (로컬 폴더면 src/main/webapp/system/…, 저장소면 그 저장소 기준 — 어느 쪽이든 「system/demo/ui/page/X.html」 로 끝난다) */
		let openQ = q.get('open') || '';
		try { openQ = openQ || sessionStorage.getItem('moca.studio.open') || ''; sessionStorage.removeItem('moca.studio.open'); } catch (e) { }
		openQ = openQ.replace(/^\/+/, '');
		if (openQ) {
			if (/(^|[?&])open=/.test(location.search)) history.replaceState(null, '', location.pathname);   // 새로고침해도 다시 열리지 않게
			const hit = ws.files.get(openQ) || Array.from(ws.files.values()).find((f) => f.path === openQ || f.path.endsWith('/' + openQ));
			if (hit) { try { await openFile(hit, true); revealInExplorer(hit.path); } catch (e) { toast('warn', openQ + ' 를 열지 못했습니다: ' + e.message); } }
			else toast('warn', '지금 작업 공간(' + (ws.name || ws.kind || '샘플') + ')에 ' + openQ + ' 가 없습니다 — 그 화면이 든 저장소·폴더를 열고 다시 누르세요.');
		}
		restoring = false;
		applyViewFont(viewFont);   // 뷰·편집기가 다 생긴 뒤 기억해 둔 크기를 한 번 더 입힌다(늦게 만들어진 iframe 까지)
		/* 디자인뷰는 기본으로 편집기 옆에 항상 띄운다(2026-09-11 지시) — 사용자가 ✕ 로 닫았으면 그 선택을 기억해 두고 「디자인뷰」 버튼으로 다시 연다 */
		bootMsg('화면을 배치하는 중…', 94);
		setTimeout(() => {
			let closed = OFF('design');
			try {
				const v = localStorage.getItem('moca.studio.design');
				closed = closed || (v === null ? DEFAULTS.design === 'closed' : v === 'closed');   // 기억이 없으면 기본값을 따른다
			} catch (e) { }
			if (activeDoc && !closed && !designPanel) openDesign();
			/* 디자인뷰까지 붙은 다음 한 번 더 재보고(그때 편집기 폭이 확정된다) 덮개를 걷는다 */
			setTimeout(() => { layoutMonaco(); requestAnimationFrame(bootDone); }, 260);
		}, 400);
		if (login) {
			history.replaceState(null, '', location.pathname);   // 새로고침해도 다시 안 뜨게
			if (login === 'ok') toast('info', !auth.user ? 'GitHub 로그인' : auth.user.STATUS === 'APPROVED' ? 'GitHub 로그인 — ' + auth.user.GH_LOGIN : 'GitHub 로그인 — 관리자 승인 대기 중입니다. 승인되면 이 계정으로 바로 저장소를 열 수 있습니다.');
			else toast('error', LOGIN_ERRORS[login] || ('GitHub 로그인 실패: ' + login));
		}
		/* 로그인 직후 프로필이 비어 있으면 먼저 묻는다(승인 심사용 — 이름·회사명·전화·이메일) */
		if (login === 'ok' && auth.user && !auth.user.PROFILE_DONE) await editProfile(true);
		const repoQ = q.get('repo') && /^([\w.-]+\/[\w.-]+)(?:@([\w./-]+))?$/.exec(q.get('repo'));
		if (repoQ && auth.available) { if (auth.user && auth.user.STATUS === 'APPROVED') openGithubRelay(repoQ[1], repoQ[2] || ''); else openGithub(); }
		else if (repoQ) { localStorage.setItem('moca.studio.gh', JSON.stringify({ repo: q.get('repo'), token: (JSON.parse(localStorage.getItem('moca.studio.gh') || '{}')).token || '' })); openGithubToken(); }
		else if (login === 'ok' && auth.user && auth.user.STATUS === 'APPROVED' && !restored) openGithub();   // 복원했으면 저장소를 다시 묻지 않는다
		} catch (e) { bootFailed(); }
	}, bootFailed);
})();
