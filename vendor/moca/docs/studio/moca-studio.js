/*! MOCA studio bundle — 원본은 이 파일이다(2026-09-21). 종전에는 vscode-moca/tools/build-studio.js 가
    MOCA2026PORTABLE 의 확장 모듈에서 생성했으나, 그 저장소를 없애면서 생성기도 사라졌다 — 이제 손으로 고친다.
    마지막 생성 inputs=682218e0f95dc4e9 */
(function (global) {
"use strict";
const __mods = {}, __cache = {};
function __require(name) { name = name.replace(/^\.\//, "").replace(/\.js$/, ""); if (__cache[name]) return __cache[name].exports; if (!__mods[name]) throw new Error("모듈 없음: " + name); const m = { exports: {} }; __cache[name] = m; __mods[name](m, m.exports, __require); return m.exports; }
__mods["menuid"] = function (module, exports, require) {
/**
 * menuid.js — 메뉴 ID 자동 부여 규칙 (한 곳에서만 정의한다)
 *
 * 메뉴관리(운영·데모) 화면의 [신규] 버튼과 tools/newpage.js(화면 생성 스크립트)가 **같은 함수**를 쓴다.
 * 그래서 화면에서 등록하든 스크립트로 만들든 같은 ID 가 나오고, 파일명도 같은 규칙으로 정해진다.
 *
 * 화면 ID(파일명·쿼리 id) = 최상위 그룹 접두어 + MENU_ID   예) 샘플(1000) 아래 1110 → SAM1110.html, selectSAM1110List
 *   · 파일명이 숫자로 시작하지 않게 하고, 어느 영역의 화면인지 이름만 봐도 알게 한다(2026-09-16 결정)
 *   · 접두어는 아래 PAGE_PREFIX 한 곳에서만 정한다. 최상위 그룹을 새로 만들면 여기에 한 줄 추가한다(없으면 'PG')
 *
 * 규칙 — 4자리 숫자, 부모의 블록 안에서 비어 있는 가장 작은 번호
 *   · 최상위(부모 없음)        : 1000, 2000, … 9000 중 빈 것 (천 단위)
 *   · 부모 3000 (끝 0 세 개)   : 블록 3001~3999. 먼저 3100, 3200 … 3900 중 빈 것, 다 차면 3001~3999 중 가장 작은 빈 번호
 *   · 부모 0100 (끝 0 두 개)   : 블록 0101~0199. 먼저 0110, 0120 … 0190, 다 차면 0101~0199 중 가장 작은 빈 번호
 *   · 부모 0110 (끝 0 한 개)   : 블록 0111~0119 중 가장 작은 빈 번호
 *   · 부모가 끝이 0 이 아니거나(0111) 블록이 다 찼으면 : 1000~9999 전체에서 가장 작은 빈 번호
 *   · 이미 있는 ID(숫자가 아닌 011A 같은 것 포함)와는 절대 겹치지 않는다
 *
 * 브라우저: index.html 이 로드해 전역 MocaMenuId 로 쓴다.   node: require('.../menuid.js')
 */
(function (root, factory) {
	if (typeof module === 'object' && module.exports) module.exports = factory();
	else root.MocaMenuId = factory();
}(typeof self !== 'undefined' ? self : this, function () {
	'use strict';

	function pad4(n) { return String(n).padStart(4, '0'); }

	/** 최상위 그룹(MENU_ID) → 화면 ID 접두어. 여기 한 곳에서만 정한다 */
	var PAGE_PREFIX = {
		'0100': 'TPL',   // 컴포넌트 (기존 TPL### 화면들)
		/* ★ 최상위 「샘플」이 두 개다 — 0200·1000 (2026-09-21 확인).
		   sonnet5 는 0200 밑, HAIKU 4.5 는 1000 밑에 있다. 둘 다 적어 두지 않으면 0200 쪽 화면만
		   접두어를 못 찾아 PG0214.html 이 되고, 같은 샘플인데 파일명 규칙이 갈린다.
		   메뉴를 한쪽으로 합치는 것은 사람이 정할 일이라 여기서는 둘 다 SAM 으로 읽기만 한다. */
		'0200': 'SAM',   // 샘플 — 모델별 시험장
		'1000': 'SAM',   // 샘플 — 모델별 시험장(QWEN3.8 27B 등)
		'3000': 'SYS',   // 시스템관리
		'9000': 'ADM'    // 관리자
	};
	var DEFAULT_PREFIX = 'PG';

	/**
	 * 메뉴의 최상위 그룹 ID. menus 는 전체 메뉴 행({MENU_ID, PARENT_ID} 또는 {id, pid}).
	 * parentId 가 비어 있으면 자기 자신이 최상위.
	 */
	function topLevelOf(menuId, parentId, menus) {
		var pidOf = {};
		(menus || []).forEach(function (m) {
			var mid = String(m.MENU_ID !== undefined ? m.MENU_ID : m.id).trim();
			var pp = m.PARENT_ID !== undefined ? m.PARENT_ID : m.pid;
			pidOf[mid] = pp === null || pp === undefined ? '' : String(pp).trim();
		});
		var cur = String(parentId || '').trim();
		var top = cur || String(menuId || '').trim();
		for (var guard = 0; cur && guard < 20; guard++) { top = cur; cur = pidOf[cur] || ''; }
		return top;
	}

	/** 화면 ID = 접두어 + MENU_ID.  예) pageId('1110', '1100', 전체메뉴) → 'SAM1110' */
	function pageId(menuId, parentId, menus) {
		var top = topLevelOf(menuId, parentId, menus);
		return (PAGE_PREFIX[top] || DEFAULT_PREFIX) + String(menuId || '').trim();
	}

	/** 부모 ID 로 [lo, hi, step] 블록을 구한다. 블록이 없으면 null. */
	function block(parentId) {
		var p = String(parentId || '').trim();
		if (!p) return [1000, 9999, 1000];
		if (!/^\d{4}$/.test(p)) return null;
		var n = parseInt(p, 10), z = 0, t = n;
		while (t > 0 && t % 10 === 0) { t = t / 10; z++; }
		if (z === 0) return null;
		var size = Math.pow(10, z);
		return [n + 1, n + size - 1, size / 10];
	}

	/**
	 * 다음 메뉴 ID.
	 * @param parentId  부모 MENU_ID ('' 또는 null 이면 최상위)
	 * @param existingIds  현재 존재하는 MENU_ID 전부(문자열 배열). 필터된 목록이 아니라 **전체**여야 한다
	 * @returns {string} 4자리 ID. 정말 빈 자리가 없으면 null
	 */
	function next(parentId, existingIds) {
		var used = {};
		(existingIds || []).forEach(function (id) { used[String(id).trim().toUpperCase()] = true; });
		var free = function (n) { return !used[pad4(n)]; };

		var p = String(parentId || '').trim();
		if (!p) {
			// 최상위: 1000, 2000, … 9000 중 빈 것. (3차에서 1000~9999 전체를 훑는다)
			for (var t = 1000; t <= 9000; t += 1000) if (free(t)) return pad4(t);
		}
		var b = p ? block(p) : null;
		if (b) {
			var lo = b[0], hi = b[1], step = b[2];
			// 1차: 둥근 번호(부모 + step 배수) — 3000 → 3100, 3200 … / 0100 → 0110, 0120 …
			for (var n = lo - 1 + step; n <= hi; n += step) if (free(n)) return pad4(n);
			// 2차: 블록 안 가장 작은 빈 번호
			for (var m = lo; m <= hi; m++) if (free(m)) return pad4(m);
		}
		// 3차: 전체에서 가장 작은 빈 번호
		for (var k = 1000; k <= 9999; k++) if (free(k)) return pad4(k);
		return null;
	}

	return { next: next, block: block, pad4: pad4, pageId: pageId, topLevelOf: topLevelOf, PAGE_PREFIX: PAGE_PREFIX, DEFAULT_PREFIX: DEFAULT_PREFIX };
}));

};
__mods["vscode"] = function (module, exports, require) {
/*
 * vscode-shim.js — 브라우저용 `vscode` 모듈 대체 (MOCA Web Studio 웹 툴)
 * ==========================================================================
 * 확장의 뷰·제공자 모듈(outlineView·propertyView·paletteView·datasetView·transactionView·layoutPreview·
 * completion·hover·decorations·insertOps)을 **고치지 않고** 브라우저에서 돌리기 위한 얇은 대체물이다.
 * 데이터 타입(Position·Range·Selection·Uri·EventEmitter·WorkspaceEdit·TreeItem…)은 여기서 구현하고,
 * 편집기·트리뷰·웹뷰·대화상자처럼 화면이 필요한 것은 `vscode.__host` 에 스튜디오 앱(studio.js)이 꽂아 준다.
 * test/vscode-stub.js 와 같은 발상 — 거기서 뷰가 돌아갔으니 여기서도 돈다.
 *
 * 단일 소스는 vscode-moca/src 다. 이 파일은 그 모듈들이 부르는 API 만큼만 구현한다(없는 것을 부르면 콘솔에 남긴다).
 */

class Position {
	constructor(line, character) { this.line = line; this.character = character; }
	translate(dl, dc) { return new Position(this.line + (dl || 0), this.character + (dc || 0)); }
	with(line, character) { return new Position(line == null ? this.line : line, character == null ? this.character : character); }
	isBefore(o) { return this.line < o.line || (this.line === o.line && this.character < o.character); }
	isEqual(o) { return this.line === o.line && this.character === o.character; }
	compareTo(o) { return this.isEqual(o) ? 0 : (this.isBefore(o) ? -1 : 1); }
}
class Range {
	constructor(a, b, c, d) {
		if (a instanceof Position) { this.start = a; this.end = b; }
		else { this.start = new Position(a, b); this.end = new Position(c, d); }
		if (this.end.isBefore(this.start)) { const t = this.start; this.start = this.end; this.end = t; }
	}
	get isEmpty() { return this.start.isEqual(this.end); }
	get isSingleLine() { return this.start.line === this.end.line; }
	contains(p) { if (p instanceof Range) return this.contains(p.start) && this.contains(p.end); return !p.isBefore(this.start) && !this.end.isBefore(p); }
	with(start, end) { return new Range(start || this.start, end || this.end); }
}
class Selection extends Range {
	constructor(a, b, c, d) {
		super(a, b, c, d);
		if (a instanceof Position) { this.anchor = a; this.active = b; }
		else { this.anchor = new Position(a, b); this.active = new Position(c, d); }
	}
}
class Uri {
	constructor(scheme, path) { this.scheme = scheme; this.path = path; this.fsPath = path; }
	toString() { return this.scheme + '://' + (this.scheme === 'file' ? '/' : '') + this.path.replace(/^\/+/, ''); }
	with(o) { return new Uri(o.scheme || this.scheme, o.path || this.path); }
	static file(p) { return new Uri('file', String(p).replace(/\\/g, '/')); }
	static parse(s) {
		const m = /^([a-z][a-z0-9+.-]*):\/\/(.*)$/i.exec(String(s));
		if (!m) return new Uri('file', String(s));
		return new Uri(m[1], m[1] === 'file' ? '/' + m[2].replace(/^\/+/, '') : m[2]);
	}
}
class Disposable { constructor(fn) { this._fn = fn; } dispose() { if (this._fn) { const f = this._fn; this._fn = null; f(); } } }
class EventEmitter {
	constructor() { this._ls = []; this.event = (fn) => { this._ls.push(fn); return new Disposable(() => { const i = this._ls.indexOf(fn); if (i >= 0) this._ls.splice(i, 1); }); }; }
	fire(e) { for (const fn of this._ls.slice()) { try { fn(e); } catch (err) { console.error('[vscode-shim] event handler', err); } } }
	dispose() { this._ls = []; }
}
class WorkspaceEdit {
	constructor() { this.ops = []; }
	replace(uri, range, text) { this.ops.push({ uri, range, text }); }
	insert(uri, pos, text) { this.ops.push({ uri, range: new Range(pos, pos), text }); }
	delete(uri, range) { this.ops.push({ uri, range, text: '' }); }
	size() { return this.ops.length; }
}
class MarkdownString {
	constructor(value) { this.value = value || ''; this.isTrusted = false; this.supportHtml = false; }
	appendText(t) { this.value += t; return this; }
	appendMarkdown(md) { this.value += md; return this; }
	appendCodeblock(code, lang) { this.value += '\n```' + (lang || '') + '\n' + code + '\n```\n'; return this; }
}
class SnippetString { constructor(value) { this.value = value || ''; } appendText(t) { this.value += t; return this; } }
class CompletionItem { constructor(label, kind) { this.label = label; this.kind = kind; } }
class Hover { constructor(contents, range) { this.contents = Array.isArray(contents) ? contents : [contents]; this.range = range; } }
class DocumentSymbol { constructor(name, detail, kind, range, selectionRange) { Object.assign(this, { name, detail, kind, range, selectionRange, children: [] }); } }
class TreeItem { constructor(label, collapsibleState) { this.label = label; this.collapsibleState = collapsibleState || 0; } }
class ThemeIcon { constructor(id) { this.id = id; } }
class RelativePattern { constructor(base, pattern) { this.base = base; this.pattern = pattern; } }

const CompletionItemKind = { Text: 0, Method: 1, Function: 2, Constructor: 3, Field: 4, Variable: 5, Class: 6, Interface: 7, Module: 8, Property: 9, Unit: 10, Value: 11, Enum: 12, Keyword: 13, Snippet: 14, Color: 15, File: 16, Reference: 17, Folder: 18, EnumMember: 19, Constant: 20, Struct: 21, Event: 22, Operator: 23, TypeParameter: 24 };
const SymbolKind = { File: 0, Module: 1, Namespace: 2, Package: 3, Class: 4, Method: 5, Property: 6, Field: 7, Constructor: 8, Enum: 9, Interface: 10, Function: 11, Variable: 12, Constant: 13, String: 14, Number: 15, Boolean: 16, Array: 17, Object: 18, Key: 19, Null: 20, EnumMember: 21, Struct: 22, Event: 23, Operator: 24, TypeParameter: 25 };
const TreeItemCollapsibleState = { None: 0, Collapsed: 1, Expanded: 2 };
const ViewColumn = { Active: -1, Beside: -2, One: 1, Two: 2 };
const TextEditorRevealType = { Default: 0, InCenter: 1, InCenterIfOutsideViewport: 2, AtTop: 3 };
const StatusBarAlignment = { Left: 1, Right: 2 };
const ConfigurationTarget = { Global: 1, Workspace: 2 };
const OverviewRulerLane = { Left: 1, Center: 2, Right: 4, Full: 7 };

/* 앱이 꽂아 주는 것 — 없으면 조용히 기본 동작 */
const host = {
	config: { moca: {} },                                    // getConfiguration('moca').get(key)
	activeTextEditor: () => undefined,
	visibleTextEditors: () => [],
	textDocuments: () => [],
	openTextDocument: async (uri) => { throw new Error('openTextDocument 미구현: ' + uri); },
	showTextDocument: async (doc) => host.activeTextEditor(),
	applyEdit: async () => false,
	createTreeView: () => ({ reveal: async () => { }, dispose() { } }),
	registerWebviewViewProvider: () => new Disposable(),
	createWebviewPanel: () => { throw new Error('createWebviewPanel 미구현'); },
	showInputBox: async () => undefined,
	showQuickPick: async () => undefined,
	showMessage: async (kind, msg, opts, items) => undefined,
	setStatusBarMessage: () => new Disposable(),
	appendOutput: (channel, line) => console.log('[' + channel + '] ' + line),
	executeCommand: async (id) => { console.warn('[vscode-shim] 알 수 없는 명령 ' + id); },
	clipboard: { readText: async () => (navigator.clipboard ? navigator.clipboard.readText() : ''), writeText: async (t) => (navigator.clipboard ? navigator.clipboard.writeText(t) : undefined) },
	openExternal: async (uri) => { window.open(String(uri), '_blank'); return true; },
};

const commands = {};
const emitters = {
	activeEditor: new EventEmitter(), selection: new EventEmitter(), windowState: new EventEmitter(),
	changeDoc: new EventEmitter(), closeDoc: new EventEmitter(), saveDoc: new EventEmitter(), openDoc: new EventEmitter(),
	config: new EventEmitter(), folders: new EventEmitter(),
};
const providers = { completion: [], hover: [], symbol: [] };

const vscode = {
	Position, Range, Selection, Uri, Disposable, EventEmitter, WorkspaceEdit, MarkdownString, SnippetString, CompletionItem, Hover, DocumentSymbol,
	TreeItem, ThemeIcon, RelativePattern, CompletionItemKind, SymbolKind, TreeItemCollapsibleState, ViewColumn, TextEditorRevealType,
	StatusBarAlignment, ConfigurationTarget, OverviewRulerLane,
	__host: host, __emitters: emitters, __providers: providers, __commands: commands,
	version: 'moca-studio-web',
	env: {
		appName: 'MOCA Web Studio (web)', language: 'ko',
		clipboard: { readText: () => host.clipboard.readText(), writeText: (t) => host.clipboard.writeText(t) },
		openExternal: (uri) => host.openExternal(uri),
	},
	workspace: {
		get workspaceFolders() { return []; },
		get textDocuments() { return host.textDocuments(); },
		getConfiguration(section) {
			const bag = (host.config[section] = host.config[section] || {});
			return { get: (key, def) => (key in bag ? bag[key] : def), update: async (key, value) => { bag[key] = value; emitters.config.fire({ affectsConfiguration: (s) => s === section + '.' + key || s === section }); }, has: (key) => key in bag };
		},
		onDidChangeConfiguration: emitters.config.event,
		onDidChangeWorkspaceFolders: emitters.folders.event,
		onDidChangeTextDocument: emitters.changeDoc.event,
		onDidCloseTextDocument: emitters.closeDoc.event,
		onDidSaveTextDocument: emitters.saveDoc.event,
		onDidOpenTextDocument: emitters.openDoc.event,
		openTextDocument: (uri) => host.openTextDocument(uri),
		applyEdit: (we) => host.applyEdit(we),
		asRelativePath: (p) => String(p && p.fsPath ? p.fsPath : p),
		findFiles: async () => [],
		createFileSystemWatcher: () => ({ onDidChange: () => new Disposable(), onDidCreate: () => new Disposable(), onDidDelete: () => new Disposable(), dispose() { } }),
	},
	window: {
		get activeTextEditor() { return host.activeTextEditor(); },
		get visibleTextEditors() { return host.visibleTextEditors(); },
		onDidChangeActiveTextEditor: emitters.activeEditor.event,
		onDidChangeTextEditorSelection: emitters.selection.event,
		onDidChangeWindowState: emitters.windowState.event,
		createOutputChannel: (name) => ({ name, appendLine: (l) => host.appendOutput(name, l), append: (l) => host.appendOutput(name, l), show() { }, clear() { }, dispose() { } }),
		registerWebviewViewProvider: (id, provider) => host.registerWebviewViewProvider(id, provider),
		createTreeView: (id, opts) => host.createTreeView(id, opts),
		createWebviewPanel: (viewType, title, showOptions, options) => host.createWebviewPanel(viewType, title, showOptions, options),
		registerWebviewPanelSerializer: () => new Disposable(),
		showTextDocument: (doc, opts) => host.showTextDocument(doc, opts),
		showInputBox: (opts) => host.showInputBox(opts || {}),
		showQuickPick: (items, opts) => host.showQuickPick(items, opts || {}),
		showInformationMessage: (msg, ...rest) => host.showMessage('info', msg, isOpts(rest[0]) ? rest.shift() : null, rest),
		showWarningMessage: (msg, ...rest) => host.showMessage('warn', msg, isOpts(rest[0]) ? rest.shift() : null, rest),
		showErrorMessage: (msg, ...rest) => host.showMessage('error', msg, isOpts(rest[0]) ? rest.shift() : null, rest),
		setStatusBarMessage: (text, ms) => host.setStatusBarMessage(text, ms),
		createStatusBarItem: () => ({ text: '', tooltip: '', command: '', show() { }, hide() { }, dispose() { } }),
		createTextEditorDecorationType: (opts) => ({ key: 'deco' + (++decoSeq), opts, dispose() { } }),
		createQuickPick: () => { throw new Error('createQuickPick 미구현'); },
		showOpenDialog: async () => undefined,
	},
	commands: {
		registerCommand: (id, fn) => { commands[id] = fn; return new Disposable(() => { delete commands[id]; }); },
		executeCommand: async (id, ...args) => { if (commands[id]) return commands[id](...args); return host.executeCommand(id, ...args); },
	},
	languages: {
		registerCompletionItemProvider: (selector, provider, ...triggers) => { providers.completion.push({ selector, provider, triggers }); return new Disposable(); },
		registerHoverProvider: (selector, provider) => { providers.hover.push({ selector, provider }); return new Disposable(); },
		registerDocumentSymbolProvider: (selector, provider) => { providers.symbol.push({ selector, provider }); return new Disposable(); },
	},
};
let decoSeq = 0;
function isOpts(x) { return x && typeof x === 'object' && !Array.isArray(x) && ('modal' in x || 'detail' in x); }

module.exports = vscode;

};
__mods["__node"] = function (module, exports, require) {
/*
 * node-shims.js — 브라우저 번들용 `path` · `fs` 대체 (MOCA Web Studio 웹 툴)
 * 확장 모듈이 부르는 것만: path.basename/join/dirname/extname/resolve, fs.existsSync(항상 false)·readFileSync(예외).
 */
const path = {
	sep: '/',
	basename(p, ext) { const b = String(p || '').replace(/[\\/]+$/, '').split(/[\\/]/).pop() || ''; return ext && b.endsWith(ext) ? b.slice(0, -ext.length) : b; },
	dirname(p) { const s = String(p || '').replace(/[\\/]+$/, ''); const i = Math.max(s.lastIndexOf('/'), s.lastIndexOf('\\')); return i < 0 ? '.' : (i === 0 ? '/' : s.slice(0, i)); },
	extname(p) { const b = path.basename(p); const i = b.lastIndexOf('.'); return i <= 0 ? '' : b.slice(i); },
	join(...parts) { return parts.filter(Boolean).join('/').replace(/\\/g, '/').replace(/\/{2,}/g, '/'); },
	resolve(...parts) { return path.join(...parts); },
	relative(from, to) { return String(to).startsWith(String(from)) ? String(to).slice(String(from).length).replace(/^[\\/]/, '') : String(to); },
	isAbsolute(p) { return /^([a-zA-Z]:)?[\\/]/.test(String(p)); },
	normalize(p) { return String(p).replace(/\\/g, '/'); },
};
const fs = {
	existsSync() { return false; },
	readFileSync(p) { throw new Error('브라우저에서는 파일을 읽을 수 없다: ' + p); },
	writeFileSync() { throw new Error('브라우저에서는 파일을 쓸 수 없다'); },
	readdirSync() { return []; },
	mkdirSync() { },
	statSync() { throw new Error('브라우저에서는 파일 정보를 볼 수 없다'); },
};
/* vm — model.parseCatalog 가 catalog.js 를 샌드박스에서 실행할 때. 브라우저에선 함수 스코프 + with 로 흉내 낸다 */
const vm = {
	createContext(o) { return o || {}; },
	runInContext(code, ctx) {
		const fn = new Function('__ctx', 'with (__ctx) {\n' + code + '\n}\ntry { __ctx.MOCA_CATALOG = MOCA_CATALOG; } catch (e) { }');
		fn(ctx);
		return undefined;
	},
};
module.exports = { path, fs, vm };

};
__mods["path"] = function (module) { module.exports = __require("__node").path; };
__mods["fs"] = function (module) { module.exports = __require("__node").fs; };
__mods["vm"] = function (module) { module.exports = __require("__node").vm; };
__mods["structure"] = function (module, exports, require) {
/*
 * structure.js — 화면 HTML → MOCA 컴포넌트 트리 (순수 로직, vscode 미사용)
 * ==========================================================================
 * div 숲에서 "이 화면이 layout › 검색폼 + grid + 상세form 구조구나" 를 뽑아낸다.
 * 아웃라인(outline.js)과 데코레이션(decorations.js)이 이 트리 하나를 같이 쓴다.
 *
 * 노드가 되는 것:
 *   - data-m-type 을 가진 엘리먼트 (단, tbody/tr/th/td/col/option 은 표 배관이라 제외)
 *   - data-m-layout 만 있는 태그 (엔진 하위호환 — layout 으로 취급)
 *   - data-m-layout-part 칸 (레이아웃 골격을 아웃라인에서 읽기 위해)
 *
 * 반환 노드: { kind:'component'|'part', type, id, label, detail,
 *             start, end,            ← 엘리먼트 전체(여는 태그 시작~닫는 태그 끝) offset
 *             openStart, openEnd,    ← 여는 태그 구간 (데코레이션·selectionRange 용)
 *             children:[…] }
 */

/* HTML 파서가 스스로 닫는 태그 — 스택에 쌓지 않는다 */
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

/* data-m-type 이 있어도 노드로 잡지 않는 표 배관 타입(form/grid 마크업 골격) */
const PLUMBING_TYPES = new Set(['tbody', 'tr', 'th', 'td', 'col', 'option']);

const attrOf = (body, name) => {
	const m = new RegExp('\\b' + name + '\\s*=\\s*(["\'])([^"\']*)\\1', 'i').exec(body);
	return m ? m[2] : null;
};

/**
 * text → { roots:[node…], nodes:[node…](평탄, 문서순) }
 * 닫는 태그가 어긋난 마크업도 죽지 않고 감싸는 범위를 최대한 보존한다(편집 중 문서가 대상이라).
 */
function parseStructure(text) {
	const roots = [];
	const flat = [];
	/* stack 항목: { tag, node|null } — node 없는 항목도 쌓아야 닫는 태그 짝이 맞는다 */
	const stack = [];

	const nearestNode = () => {
		for (let i = stack.length - 1; i >= 0; i--) if (stack[i].node) return stack[i].node;
		return null;
	};
	const closeNode = (node, endOffset) => { node.end = endOffset; };

	const TOKEN = /<!--[\s\S]*?-->|<\/\s*([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
	let m;
	while ((m = TOKEN.exec(text)) !== null) {
		if (m[0][1] === '!') continue;                                   // 주석

		/* 닫는 태그 */
		if (m[1]) {
			const tag = m[1].toLowerCase();
			for (let i = stack.length - 1; i >= 0; i--) {
				if (stack[i].tag !== tag) continue;
				/* i 위쪽(닫는 태그가 없던 자식들)까지 함께 정리 */
				for (let j = stack.length - 1; j >= i; j--) {
					const ent = stack[j];
					if (ent.node) closeNode(ent.node, j === i ? m.index + m[0].length : m.index);
				}
				stack.length = i;
				break;
			}
			continue;
		}

		/* 여는 태그 */
		const tag = m[2].toLowerCase();
		const body = m[3] || '';
		const selfClosed = m[4] === '/' || VOID_TAGS.has(tag);

		/* script/style 본문은 태그 검색에서 통째로 건너뛴다 */
		if (!selfClosed && (tag === 'script' || tag === 'style')) {
			const close = text.toLowerCase().indexOf('</' + tag, TOKEN.lastIndex);
			if (close < 0) break;
			const gt = text.indexOf('>', close);
			TOKEN.lastIndex = gt < 0 ? text.length : gt + 1;
			continue;
		}

		const node = toNode(tag, body, m.index, m.index + m[0].length);
		if (node) {
			const parent = nearestNode();
			(parent ? parent.children : roots).push(node);
			flat.push(node);
		}
		if (!selfClosed) stack.push({ tag, node });
		else if (node) node.end = node.openEnd;
	}

	/* 닫히지 않은 채 문서가 끝난 노드 정리 */
	for (const ent of stack) if (ent.node && ent.node.end == null) ent.node.end = text.length;
	return { roots, nodes: flat };
}

/** 여는 태그 하나 → 노드 (MOCA 와 무관한 태그면 null) */
function toNode(tag, body, openStart, openEnd) {
	const type = attrOf(body, 'data-m-type');
	const layout = attrOf(body, 'data-m-layout');
	const part = attrOf(body, 'data-m-layout-part');

	let kind = null, resolvedType = null;
	if (type && !PLUMBING_TYPES.has(type.toLowerCase())) { kind = 'component'; resolvedType = type; }
	else if (!type && layout != null) { kind = 'component'; resolvedType = 'layout'; }   // 하위호환 선언
	else if (!type && part != null) { kind = 'part'; }
	/* 그리드·데이터셋의 열 — 단축 선언 <div data-m-col="키"> · table 문법 <col data-m-columnkey="키"> (2026-10-16 「grid 하위 col 들이 outline 에 안 나타남」) */
	if (!kind) {
		const colKey = attrOf(body, 'data-m-col') || (tag === 'col' ? attrOf(body, 'data-m-columnkey') : null);
		if (colKey) {
			const w = attrOf(body, 'data-m-width') || ((/width\s*:\s*([^;]+)/i.exec(attrOf(body, 'style') || '') || [])[1] || '').trim();
			const lbl = attrOf(body, 'data-m-label');
			return { kind: 'component', type: 'col', id: colKey, label: lbl, detail: [lbl, w, attrOf(body, 'data-m-group') ? '그룹 ' + attrOf(body, 'data-m-group') : ''].filter(Boolean).join(' · '),
				part: null, tag, start: openStart, openStart, openEnd, end: null, children: [] };
		}
	}
	if (!kind) return null;

	const src = attrOf(body, 'data-m-src');
	return {
		kind,
		type: resolvedType,
		id: attrOf(body, 'id'),
		label: attrOf(body, 'data-m-label'),
		/* 아웃라인 보조 표기 — 있으면 그대로 보여줄 값 하나만 고른다 */
		detail: kind === 'part'
			? null
			: (attrOf(body, 'data-m-label') || layout || (src ? src.split('/').pop() : null)),
		part,
		tag,
		start: openStart,
		end: null,
		openStart,
		openEnd,
		children: []
	};
}

module.exports = { parseStructure, PLUMBING_TYPES };

};
__mods["outline"] = function (module, exports, require) {
/*
 * outline.js — MOCA 컴포넌트 아웃라인 (DocumentSymbolProvider)
 * ==========================================================================
 * div 숲 화면에서 아웃라인 패널·breadcrumb·sticky scroll 에
 *   layout › frame#frm_comTitle · grid#grd_main(목록) · form#fom_detail(상세)
 * 컴포넌트 트리가 뜨게 한다. 등록 시 label 메타데이터('MOCA')를 줘서
 * VS Code 기본 HTML 아웃라인(전체 태그 트리)과 별도 트리로 나란히 보인다.
 * 트리 원본은 structure.js(순수 파서) — 데코레이션과 같은 결과를 공유한다.
 */
const vscode = require('vscode');
const { parseStructure } = require('./structure');

/* 타입 → 아이콘(SymbolKind). 구조 컴포넌트는 서로 다른 아이콘으로 눈에 띄게, 나머지는 잎 취급 */
const KIND = {
	layout: vscode.SymbolKind.Namespace,
	frame: vscode.SymbolKind.Module,
	grid: vscode.SymbolKind.Array,
	form: vscode.SymbolKind.Struct,
	widget: vscode.SymbolKind.Interface,
	tab: vscode.SymbolKind.Enum,
	mdi: vscode.SymbolKind.Class,
	buttongroup: vscode.SymbolKind.Event,
	combo: vscode.SymbolKind.EnumMember,
	searchcombo: vscode.SymbolKind.EnumMember,
	fileupload: vscode.SymbolKind.File
};

const structCache = new Map();   // uri → { version, tree }

class MocaOutlineProvider {
	provideDocumentSymbols(document) {
		const key = document.uri.toString();
		const hit = structCache.get(key);
		let tree;
		if (hit && hit.version === document.version) tree = hit.tree;
		else {
			tree = parseStructure(document.getText());
			structCache.set(key, { version: document.version, tree });
		}
		if (!tree.roots.length) return undefined;
		return tree.roots.map(n => toSymbol(n, document));
	}
}

function toSymbol(node, document) {
	let name, kind, detail;
	if (node.kind === 'part') {
		name = '칸 ' + (node.part || '');
		kind = vscode.SymbolKind.Key;
		detail = '';
	} else {
		/* 칸을 겸하는 컴포넌트는 칸 번호를 앞에(「칸 2.1 · grid#grd_job」 — MOCA Outline 뷰와 같은 규칙) */
		const partTag = node.part != null && node.part !== '' && node.part !== 'root' ? '칸 ' + node.part + ' · ' : '';
		name = partTag + node.type + (node.id ? '#' + node.id : '');
		kind = KIND[String(node.type).toLowerCase()] || vscode.SymbolKind.Field;
		detail = node.detail || '';
	}
	const range = new vscode.Range(document.positionAt(node.start), document.positionAt(node.end == null ? node.openEnd : node.end));
	const selection = new vscode.Range(document.positionAt(node.openStart), document.positionAt(node.openEnd));
	const sym = new vscode.DocumentSymbol(name, detail, kind, range, selection);
	sym.children = node.children.map(c => toSymbol(c, document));
	return sym;
}

/** 문서가 닫힐 때 캐시 정리 (docCache 와 같은 수명) */
function drop(document) {
	structCache.delete(document.uri.toString());
}

/** decorations.js 가 같은 트리를 재사용한다 */
function getTree(document) {
	const key = document.uri.toString();
	const hit = structCache.get(key);
	if (hit && hit.version === document.version) return hit.tree;
	const tree = parseStructure(document.getText());
	structCache.set(key, { version: document.version, tree });
	return tree;
}

module.exports = { MocaOutlineProvider, drop, getTree };

};
__mods["model"] = function (module, exports, require) {
/*
 * model.js — catalog.js 를 읽어 자동완성이 쓸 수 있는 형태로 다루는 순수 로직
 * ==========================================================================
 * vscode API 를 쓰지 않는다(= node 로 그대로 테스트 가능, test/smoke.js).
 * catalog.js 가 단일 소스이므로 이 파일에는 컴포넌트·API 목록을 절대 복사해 두지 않는다 —
 * 전부 런타임에 catalog.js 에서 읽는다(CLAUDE.md "컴포넌트 목록은 catalog.js 한 곳에만 둔다").
 */
const vm = require('vm');

/* ── 카탈로그 로드 ───────────────────────────────────────────────────────── */

/** catalog.js 소스 문자열 → MOCA_CATALOG 객체 (var 선언이라 sandbox 전역에 잡힌다) */
function parseCatalog(source) {
	const sandbox = {};
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox, { timeout: 5000, filename: 'catalog.js' });
	const cat = sandbox.MOCA_CATALOG;
	if (!cat || !cat.components) throw new Error('catalog.js 에서 MOCA_CATALOG 를 찾지 못했습니다.');
	return cat;
}

/** data-m-type ↔ 컴포넌트 정의 색인 */
function buildIndex(catalog) {
	const byType = new Map();
	const types = [];
	for (const [name, def] of Object.entries(catalog.components || {})) {
		for (const t of def.types || []) {
			const entry = { type: String(t), name, def, desc: def.desc || '', cls: def.cls || '' };
			byType.set(String(t).toLowerCase(), entry);
			types.push(entry);
		}
	}
	return { catalog, byType, types };
}

function componentByType(index, type) {
	if (!index || !type) return null;
	return index.byType.get(String(type).toLowerCase()) || null;
}

/**
 * 설정 moca.catalogPath 의 변수 치환.
 * PC 마다 사용자명·저장소 위치가 달라도 같은 설정 문자열을 공유할 수 있게 한다.
 *   ${userHome} · ~/ · ${workspaceFolder} · ${env:NAME}
 */
function expandPath(input, ctx) {
	if (!input) return '';
	const home = (ctx && ctx.home) || '';
	const ws = (ctx && ctx.workspaceFolder) || '';
	const env = (ctx && ctx.env) || {};
	let s = String(input).trim();
	if (s.startsWith('~/') || s.startsWith('~\\')) s = home + s.slice(1);
	s = s.replace(/\$\{userHome\}/g, home)
		.replace(/\$\{workspaceFolder\}/g, ws)
		.replace(/\$\{env:([A-Za-z_][\w]*)\}/g, (_, name) => env[name] || '');
	return s;
}

/* ── 속성(attrs / events) ────────────────────────────────────────────────── */

/* 잎 = 실제 속성 하나. {attr:'data-m-x', desc} 또는 'data-m-x' 문자열(설명 없는 축약형) */
function isLeaf(v) {
	return typeof v === 'string' || (v && typeof v === 'object' && typeof v.attr === 'string');
}

/** 그룹(attrs 또는 attrs.td 같은 하위 그룹) → 속성 잎 목록 */
function attrLeaves(group, keyPath) {
	const base = keyPath || [];
	const out = [];
	for (const [k, v] of Object.entries(group || {})) {
		if (!isLeaf(v)) continue;
		out.push({
			key: k,
			attr: typeof v === 'string' ? v : v.attr,
			desc: typeof v === 'string' ? '' : (v.desc || ''),
			keyPath: base.concat(k)
		});
	}
	return out;
}

/** Grid 처럼 attrs 아래 한 겹 더 있는 하위 그룹 이름들(col/th/td …) */
function subGroupNames(def) {
	const out = [];
	for (const [k, v] of Object.entries((def && def.attrs) || {})) {
		if (!isLeaf(v) && v && typeof v === 'object') out.push(k);
	}
	return out;
}

/**
 * scope: 'root' | 'td' | 'th' | 'col' …  (Grid 하위 그룹명)
 * 없는 그룹을 요청하면 null.
 */
function attrGroup(def, scope) {
	if (!def) return null;
	if (!scope || scope === 'root') return def.attrs || {};
	const sub = (def.attrs || {})[scope];
	return sub && !isLeaf(sub) ? sub : null;
}

/** 자동완성 목록용 — 해당 scope 에서 쓸 수 있는 속성 + (root 일 때) 이벤트 */
function listAttrs(def, scope) {
	const out = [];
	const group = attrGroup(def, scope);
	if (group) {
		const prefix = !scope || scope === 'root' ? [] : [scope];
		for (const leaf of attrLeaves(group, prefix)) out.push(Object.assign({ isEvent: false }, leaf));
	}
	if (!scope || scope === 'root') {
		for (const leaf of attrLeaves(def && def.events, [])) out.push(Object.assign({ isEvent: true }, leaf));
	}
	return out;
}

/** HTML 에 쓰인 속성명 → 카탈로그 잎 (대소문자 무시, 'data-m-toolbarbtn*' 접두어 패턴 지원) */
function findAttr(def, attrName, scope) {
	if (!def || !attrName) return null;
	const lower = String(attrName).toLowerCase();
	const match = (a) => {
		const la = String(a).toLowerCase();
		return la.endsWith('*') ? lower.startsWith(la.slice(0, -1)) : la === lower;
	};
	for (const leaf of listAttrs(def, scope)) {
		if (match(leaf.attr)) return leaf;
	}
	return null;
}

/* ── 속성값(attrValues) ──────────────────────────────────────────────────── */

/*
 * attrValues 는 세 가지 모양이 섞여 있다 — 셋 다 받아 {value, desc} 로 normalize 한다.
 *   ① {bottom:{value:'true', desc:'…'}}      (Grid.total)
 *   ② {all:'전체 펼침(기본)'}                 (VirtualTree.defaultExpand — key 가 곧 값)
 *   ③ ['yyyyMMdd(기본·일자 격자)', …]          (Calendar.dateType — 앞 토큰이 값)
 */
function normalizeValues(node) {
	if (!node) return [];
	const out = [];
	if (Array.isArray(node)) {
		for (const s of node) {
			const m = /^([A-Za-z0-9_$/.\-]+)/.exec(String(s).trim());
			if (m) out.push({ value: m[1], desc: String(s) });   // 값으로 시작하지 않는 줄(별칭 안내 등)은 설명일 뿐이라 뺀다
		}
		return out;
	}
	for (const [k, v] of Object.entries(node)) {
		if (v && typeof v === 'object' && v.value !== undefined) out.push({ value: String(v.value), desc: v.desc || '', name: k });
		else if (typeof v === 'string') out.push({ value: k, desc: v });
	}
	return out;
}

/** 속성 잎의 keyPath 로 attrValues 를 찾아 값 후보 반환 */
function valuesFor(def, keyPath) {
	if (!def || !keyPath) return [];
	let node = def.attrValues;
	for (const k of keyPath) {
		if (!node || typeof node !== 'object') return [];
		node = node[k];
	}
	return normalizeValues(node);
}

/** cls('moca_table_form / moca_table_search', '자동(moca_cal)', '—') → 화면이 직접 써야 하는 class 후보 */
function classCandidates(cls) {
	if (!cls) return [];
	const s = String(cls).trim();
	if (!s || s === '—' || s.startsWith('자동')) return [];
	return s.split('/').map(v => v.trim()).filter(Boolean);
}

/* ── 메서드 시그니처 ─────────────────────────────────────────────────────── */

/** 'confirm(msg, callback[, cancelCallback])' → ['msg','callback'] (선택 인자는 스니펫에서 뺀다) */
function requiredParams(sig) {
	if (!sig) return [];
	const m = /\(([\s\S]*)\)/.exec(String(sig));
	if (!m) return [];
	let body = m[1];
	const opt = body.indexOf('[');
	if (opt >= 0) body = body.slice(0, opt);
	return body.split(',').map(v => v.trim()).filter(Boolean);
}

/* ── JS 멤버 해석 ────────────────────────────────────────────────────────── */

/**
 * 커서 앞 텍스트에서 '.' 왼쪽의 기준식(base expression)만 잘라낸다.
 *   "  var x = $p.get('grd_main')." → "$p.get('grd_main')"
 */
function extractBase(textBeforeDot) {
	let i = textBeforeDot.length - 1;
	let depth = 0;
	while (i >= 0) {
		const ch = textBeforeDot[i];
		if (ch === ')') { depth++; i--; continue; }
		if (ch === '(') {
			if (depth === 0) break;
			depth--; i--; continue;
		}
		if (depth > 0) { i--; continue; }
		if (/[\w$.]/.test(ch)) { i--; continue; }
		break;
	}
	return textBeforeDot.slice(i + 1).trim();
}

function methodItems(methods, ownerLabel, kind) {
	const out = [];
	let i = 0;
	for (const [name, m] of Object.entries(methods || {})) {
		out.push({
			label: name,
			sig: (m && m.sig) || name + '()',
			desc: (m && m.desc) || '',
			kind: kind || 'method',
			owner: ownerLabel,
			order: i++
		});
	}
	return out;
}

/**
 * base 식 → 자동완성 멤버 목록.
 *   index : buildIndex 결과
 *   base  : '$p' | 'moca' | 'moca.$g' | 'moca.$g.date' | 'moca.$t' | 'tran' | "$p.get('id')" | '$p.별칭' | '지역변수'
 *   doc   : docIndex.indexDocument 결과(없어도 됨) — 화면에 선언된 id·별칭·$p 함수 해석용
 * 반환   : {owner, items:[{label,sig,desc,kind,owner}]} | null
 */
function resolveMembers(index, base, doc) {
	if (!index || !base) return null;
	const cat = index.catalog;
	const g = (cat.globals || {})['$g'] || {};
	const gdate = (cat.globals || {})['$g.date'] || {};
	const t = (cat.globals || {})['$t'] || {};
	const scope = cat.scope || {};

	const expr = base.replace(/\s+/g, '');

	/* 전역 */
	if (expr === 'moca') {
		return {
			owner: 'moca',
			items: [
				{ label: '$g', sig: 'moca.$g.*', desc: '엔진 공통 유틸 네임스페이스', kind: 'namespace', owner: 'moca', order: 0 },
				{ label: '$t', sig: 'moca.$t.*', desc: '공통 통신(Ajax) 네임스페이스', kind: 'namespace', owner: 'moca', order: 1 }
			]
		};
	}
	if (expr === 'moca.$g' || expr === '$g') {
		const items = methodItems(g.methods, 'moca.$g');
		for (const it of items) if (it.label === 'date') it.kind = 'namespace';
		return { owner: 'moca.$g', items };
	}
	if (expr === 'moca.$g.date' || expr === '$g.date') {
		return { owner: 'moca.$g.date', items: methodItems(gdate.methods, 'moca.$g.date') };
	}
	if (expr === 'moca.$t' || expr === '$t' || expr === 'tran') {
		return { owner: expr === 'tran' ? 'tran' : 'moca.$t', items: methodItems(t.methods, 'moca.$t') };
	}

	/* 화면 스코프 $p */
	if (expr === '$p') {
		const items = []
			.concat(methodItems(scope.properties, '$p', 'property'))
			.concat(methodItems(scope.methods, '$p', 'method'))
			.concat(methodItems(scope.hooks, '$p', 'hook'));
		let order = items.length;
		for (const sym of (doc && doc.scopeSymbols) || []) {
			items.push({
				label: sym.name,
				sig: sym.isFunction ? sym.name + '()' : sym.name,
				desc: '이 화면에서 선언' + (sym.isFunction ? '한 함수' : '한 값') + (sym.line != null ? ` (${sym.line + 1}행)` : ''),
				kind: sym.isFunction ? 'localFunction' : 'localValue',
				owner: '$p',
				order: order++
			});
		}
		return { owner: '$p', items };
	}

	/* 컴포넌트 인스턴스 */
	const comp = resolveComponent(index, expr, doc);
	if (comp) {
		return {
			owner: comp.id ? `$p.get('${comp.id}') · ${comp.name}` : comp.name,
			items: methodItems(comp.def.methods, comp.name)
		};
	}
	return null;
}

/**
 * base 식이 가리키는 컴포넌트를 찾는다.
 *   $p.get('grd_main')  /  $p.mainGrid(별칭)  /  grd(지역변수 별칭)
 * 반환: {id, type, name, def} | null
 */
function resolveComponent(index, expr, doc) {
	if (!index) return null;
	const e = String(expr).replace(/\s+/g, '');
	let id = null;

	const direct = /^\$p\.get\((['"])([^'"]+)\1\)$/.exec(e);
	if (direct) id = direct[2];

	if (!id && doc) {
		const alias = /^(?:\$p\.)?([A-Za-z_$][\w$]*)$/.exec(e);
		if (alias) id = doc.aliases.get(e) || doc.aliases.get(alias[1]) || null;
	}
	if (!id) return null;

	const info = doc && doc.byId.get(id);
	if (!info || !info.type) return null;
	const comp = componentByType(index, info.type);
	if (!comp) return null;
	return { id, type: info.type, name: comp.name, def: comp.def };
}

/* ── 전문 검색(카탈로그 탐색 — catalog-find.js 와 같은 목적) ─────────────── */

function searchCatalog(index, keyword) {
	const key = String(keyword || '').toLowerCase();
	const hit = (s) => s != null && String(s).toLowerCase().includes(key);
	const out = [];
	const cat = index.catalog;

	for (const [name, def] of Object.entries(cat.components || {})) {
		const typeStr = (def.types || []).join(' | ');
		if (!key || hit(name) || hit(typeStr) || hit(def.desc)) {
			out.push({ kind: 'component', label: typeStr, detail: name, desc: def.desc || '', insert: `data-m-type="${(def.types || [])[0] || ''}"` });
		}
		for (const scope of ['root'].concat(subGroupNames(def))) {
			for (const leaf of listAttrs(def, scope)) {
				if (!key || hit(leaf.attr) || hit(leaf.desc) || hit(leaf.key)) {
					out.push({
						kind: leaf.isEvent ? 'event' : 'attr',
						label: leaf.attr,
						detail: `${name}${scope === 'root' ? '' : ' › ' + scope}`,
						desc: leaf.desc,
						insert: `${leaf.attr.replace(/\*$/, '1')}="$0"`
					});
				}
			}
		}
		for (const [mname, m] of Object.entries(def.methods || {})) {
			if (!key || hit(mname) || hit(m.desc) || hit(m.sig)) {
				out.push({ kind: 'method', label: m.sig || mname, detail: name, desc: m.desc || '', insert: mname + '(' });
			}
		}
	}
	for (const [ns, def] of Object.entries(cat.globals || {})) {
		for (const [mname, m] of Object.entries(def.methods || {})) {
			if (!key || hit(mname) || hit(m.desc) || hit(m.sig)) {
				out.push({ kind: 'global', label: `moca.${ns === '$g.date' ? '$g.date' : ns}.${mname}`, detail: def.file || '', desc: m.desc || '', insert: `moca.${ns}.${mname}(` });
			}
		}
	}
	for (const grp of ['properties', 'methods', 'hooks']) {
		for (const [mname, m] of Object.entries((cat.scope || {})[grp] || {})) {
			if (!key || hit(mname) || hit(m.desc) || hit(m.sig)) {
				out.push({ kind: 'scope', label: `$p.${mname}`, detail: `스코프 ${grp}`, desc: m.desc || '', insert: `$p.${mname}` });
			}
		}
	}
	return out;
}

module.exports = {
	parseCatalog,
	buildIndex,
	expandPath,
	componentByType,
	attrGroup,
	attrLeaves,
	subGroupNames,
	listAttrs,
	findAttr,
	normalizeValues,
	valuesFor,
	classCandidates,
	requiredParams,
	extractBase,
	resolveMembers,
	resolveComponent,
	searchCatalog
};

};
__mods["layoutTree"] = function (module, exports, require) {
/*
 * layoutTree.js — 화면 HTML → 레이아웃 미리보기 트리 (순수 로직, vscode 미사용)
 * ==========================================================================
 * structure.js 의 컴포넌트 트리에서 data-m-layout 골격만 뽑아,
 * 미리보기 웹뷰가 그릴 수 있는 모양으로 바꾼다. 경계 드래그로 비율을 고칠 때
 * 소스의 data-m-layout 속성값을 정확히 치환할 수 있게 값의 offset 범위를 같이 담는다.
 *
 * split = { kind:'split', dir:'v'|'h', tokens:[…], spec, specStart, specEnd,
 *           label, reveal:{start,end}, children:[…] }
 * leaf  = { kind:'leaf', type, label, reveal:{start,end} }
 */
const { parseStructure } = require('./structure');

const LAYOUT_ATTR = /\bdata-m-layout\s*=\s*(["'])([^"']*)\1/i;

/** 여는 태그 안 data-m-layout 값과 그 값의 문서 offset 범위 */
function specOf(text, node) {
	const open = text.slice(node.openStart, node.openEnd);
	const m = LAYOUT_ATTR.exec(open);
	if (!m) return null;
	const quote = m[0].indexOf(m[1]);                       // 속성명엔 따옴표가 없어 첫 따옴표 = 값 시작 직전
	const start = node.openStart + m.index + quote + 1;
	return { spec: m[2], start, end: start + m[2].length };
}

/** "vfit:auto" → { dir:'v', tokens:['fit','auto'] } (방향 생략 시 v) */
function parseSpec(spec) {
	const m = /^([vh])(.*)$/.exec(spec || '');
	const rest = m ? m[2] : (spec || '');
	return { dir: m ? m[1] : 'v', tokens: rest ? rest.split(':') : [] };
}

const isLayout = (node) => node.kind === 'component' && String(node.type).toLowerCase() === 'layout';

/** text → 루트 split 배열 (레이아웃이 없는 화면이면 []) */
function buildLayoutView(text) {
	const { roots } = parseStructure(text);
	const out = [];
	const walk = (nodes) => {
		for (const n of nodes) {
			if (isLayout(n)) out.push(toSplit(text, n));
			else walk(n.children);
		}
	};
	walk(roots);
	return out;
}

function toSplit(text, node) {
	const s = specOf(text, node) || { spec: '', start: node.openEnd, end: node.openEnd };
	const { dir, tokens } = parseSpec(s.spec);
	/* 칸 = data-m-layout-part 를 가진 직계 노드(컴포넌트든 bare 칸이든) */
	const panes = node.children.filter(c => c.part != null || c.kind === 'part');
	return {
		kind: 'split',
		dir,
		tokens: panes.map((_, i) => tokens[i] || '1'),
		spec: s.spec,
		specStart: s.start,
		specEnd: s.end,
		label: 'layout' + (node.id ? '#' + node.id : '') + (s.spec ? ' [' + s.spec + ']' : ''),
		reveal: { start: node.openStart, end: node.openEnd },
		range: { start: node.openStart, end: node.end == null ? node.openEnd : node.end },
		children: panes.map(p => isLayout(p) ? toSplit(text, p) : toLeaf(p))
	};
}

function toLeaf(node) {
	let label;
	if (node.kind === 'component') {
		label = node.type + (node.id ? '#' + node.id : '');
		if (node.label) label += ' (' + node.label + ')';
		else if (node.detail && node.detail !== node.label) label += ' ' + node.detail;
	} else {
		/* bare 칸 — 안에 든 컴포넌트로 이름 붙인다 */
		const kids = node.children.filter(c => c.kind === 'component')
			.map(c => c.type + (c.id ? '#' + c.id : '')).slice(0, 3);
		label = kids.length ? kids.join(' · ') : '칸 ' + (node.part || '');
	}
	return {
		kind: 'leaf',
		type: node.kind === 'component' ? String(node.type).toLowerCase() : 'part',
		label,
		reveal: { start: node.openStart, end: node.openEnd },
		range: { start: node.openStart, end: node.end == null ? node.openEnd : node.end }
	};
}

/** path([rootIdx, childIdx, …]) 로 split 을 찾는다 — 못 찾거나 잎이면 null */
function findSplit(view, path) {
	let node = view[path[0]];
	for (let i = 1; i < path.length; i++) node = node && node.children && node.children[path[i]];
	return node && node.kind === 'split' ? node : null;
}

/** 문서 offset → 그 위치를 감싸는 가장 깊은 노드의 path (소스 커서 → 미리보기 칸 동기화) */
function pathAt(view, offset) {
	const inRange = (n) => n.range && offset >= n.range.start && offset < n.range.end;
	for (let i = 0; i < view.length; i++) {
		if (!inRange(view[i])) continue;
		const path = [i];
		let node = view[i];
		let descended = true;
		while (descended && node.children) {
			descended = false;
			for (let j = 0; j < node.children.length; j++) {
				if (inRange(node.children[j])) { path.push(j); node = node.children[j]; descended = true; break; }
			}
		}
		return path;
	}
	return null;
}

module.exports = { buildLayoutView, findSplit, parseSpec, pathAt };

};
__mods["designModel"] = function (module, exports, require) {
/*
 * designModel.js — 「디자인」 모드(서버 없이 소스만으로 목업 렌더)의 모델 (순수 모듈)
 * ==========================================================================
 *   buildDesignView(text) → buildLayoutView 와 같은 트리에 잎(칸)마다 html(소스 조각, 오프셋 주석 포함)을 붙인다.
 *                          레이아웃이 없는 화면은 body 전체를 잎 하나(pseudo)로 준다.
 *   annotate(text, from, to) → 그 구간의 여는 태그마다 data-m-off="절대 오프셋" 을 심고 script·on* 핸들러를 뺀 조각.
 *                          웹뷰 목업의 클릭·더블클릭이 이 오프셋으로 소스 위치를 찾는다.
 *   locateTextAt(text, off, label) → off 의 엘리먼트 안(텍스트 노드 → 속성값 → 첫 등장)에서 label 의 위치 {start,end,kind}
 *   openTagEnd(text, off) → off 에서 시작하는 여는 태그의 끝(> 다음 오프셋)
 * vscode 에 의존하지 않는다 — test/designModel.js 가 검증한다.
 */
const { buildLayoutView } = require('./layoutTree');

/** 여는 태그의 끝 — 따옴표 안의 > 는 무시 */
function openTagEnd(text, off) {
	let i = off + 1, q = '';
	while (i < text.length) {
		const c = text[i];
		if (q) { if (c === q) q = ''; }
		else if (c === '"' || c === "'") q = c;
		else if (c === '>') return i + 1;
		i++;
	}
	return text.length;
}

/** [from,to) 구간의 소스 → 오프셋 주석이 달린 조각. script/style 블록과 on* 핸들러는 뺀다. */
function annotate(text, from, to) {
	const seg = text.slice(from, to);
	let out = '';
	let i = 0;
	while (i < seg.length) {
		const lt = seg.indexOf('<', i);
		if (lt < 0) { out += seg.slice(i); break; }
		out += seg.slice(i, lt);
		/* 주석 */
		if (seg.startsWith('<!--', lt)) {
			const ce = seg.indexOf('-->', lt);
			i = ce < 0 ? seg.length : ce + 3;
			continue;
		}
		/* 닫는 태그 · 선언 */
		if (seg[lt + 1] === '/' || seg[lt + 1] === '!' || seg[lt + 1] === '?') {
			const gt = seg.indexOf('>', lt);
			const end = gt < 0 ? seg.length : gt + 1;
			out += seg.slice(lt, end);
			i = end;
			continue;
		}
		const m = /^<([A-Za-z][^\s/>]*)/.exec(seg.slice(lt));
		if (!m) { out += '<'; i = lt + 1; continue; }
		const tag = m[1].toLowerCase();
		const end = openTagEnd(seg, lt);
		if (tag === 'script' || tag === 'style') {          // 블록 통째로 제거
			const close = seg.toLowerCase().indexOf('</' + tag, end);
			i = close < 0 ? seg.length : (seg.indexOf('>', close) < 0 ? seg.length : seg.indexOf('>', close) + 1);
			continue;
		}
		let open = seg.slice(lt, end);
		open = open.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');   // on* 핸들러 제거
		out += '<' + m[1] + ' data-m-off="' + (from + lt) + '"' + open.slice(1 + m[1].length);
		i = end;
	}
	return out;
}

/** 잎(칸)마다 html 을 붙인 디자인 트리 */
function buildDesignView(text) {
	const roots = buildLayoutView(text);
	const walk = (n) => {
		if (n.kind === 'leaf') { n.html = annotate(text, n.range.start, n.range.end); return; }
		n.children.forEach(walk);
	};
	roots.forEach(walk);
	if (!roots.length) {                                   // 레이아웃 없는 화면 — body 전체를 잎 하나로
		const bm = /<body[^>]*>/i.exec(text);
		const from = bm ? bm.index + bm[0].length : 0;
		const be = text.toLowerCase().lastIndexOf('</body>');
		const to = be < 0 ? text.length : be;
		roots.push({
			kind: 'leaf', type: 'part', pseudo: true, label: '화면 전체 (data-m-layout 없음)',
			reveal: { start: from, end: from }, range: { start: from, end: to },
			html: '<div data-m-off="' + from + '" class="mk-body">' + annotate(text, from, to) + '</div>'
		});
	}
	return roots;
}

/** off 엘리먼트 안에서 label 찾기 — 텍스트 노드 → 여는 태그 속성값 → 첫 등장(엘리먼트 뒤 3000자 안) */
function locateTextAt(text, off, label) {
	label = String(label || '').replace(/\s+/g, ' ').trim();
	if (!label || off == null || off < 0 || off >= text.length) return null;
	const oe = openTagEnd(text, off);
	const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
	const after = text.slice(oe, oe + 3000);
	let m = new RegExp('^\\s*(' + esc + ')\\s*<').exec(after);                   // ① 바로 뒤 텍스트 노드
	if (m) { const s = oe + m[0].indexOf(m[1]); return { start: s, end: s + m[1].length, kind: 'text' }; }
	const open = text.slice(off, oe);
	m = new RegExp('=\\s*["\'](' + esc + ')["\']').exec(open);                  // ② 여는 태그 속성값
	if (m) { const s = off + m.index + m[0].indexOf(m[1]); return { start: s, end: s + m[1].length, kind: 'attr' }; }
	m = new RegExp('>\\s*(' + esc + ')\\s*<').exec(after);                       // ③ 자손 텍스트 노드
	if (m) { const s = oe + m.index + m[0].indexOf(m[1]); return { start: s, end: s + m[1].length, kind: 'text' }; }
	m = new RegExp('(' + esc + ')').exec(after);                                 // ④ 첫 등장
	if (m) { const s = oe + m.index; return { start: s, end: s + m[1].length, kind: 'plain' }; }
	return null;
}

module.exports = { buildDesignView, annotate, locateTextAt, openTagEnd };

};
__mods["presetModel"] = function (module, exports, require) {
/*
 * presetModel.js — ui/presets/*.preset.html 파싱·치환 (순수 로직, vscode 미사용)
 * ==========================================================================
 * 프리셋 파일의 모양(저장소 ui/presets/):
 *
 *   <!-- @preset name="조회조건 폼" desc="타이틀바 아래 조회조건. …" required="page" -->
 *   <div data-m-type="form" data-m-variant="search" id="fom_search" …>
 *     … ${label} · ${Field} · ${FIELD} 를 자리표시자로 쓴다
 *   </div>
 *
 * 프리셋은 "화면을 시작하는 조립 부품"이라 팔레트가 컴포넌트와 함께 보여 주고 끌어다 놓게 한다.
 * 파일이 단일 소스이므로 여기에 마크업을 복사해 두지 않는다 — 읽어 온 텍스트를 파싱만 한다
 * (확장은 작업 폴더에서 읽고, 웹 툴은 build-studio.js 가 번들에 싣는다).
 */

const HEADER = /^\s*<!--\s*@preset\b([\s\S]*?)-->\s*\n?/;

/** 머리 주석에서 key="값" 하나 — 값 안의 \" 는 따옴표로 되돌린다(desc 에 마크업 예시가 들어온다) */
function attr(head, key) {
	const m = new RegExp('\\b' + key + '\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)"').exec(head || '');
	return m ? m[1].replace(/\\(["\\])/g, '$1') : '';
}

/** 파일 경로 → 프리셋 id (basename 에서 .preset.html · .html 을 뗀다) */
function idOf(pathOrName) {
	const base = String(pathOrName || '').split('/').pop();
	return base.replace(/\.preset\.html$/i, '').replace(/\.html$/i, '');
}

/** 한 파일 → { id, name, desc, required, body } */
function parse(pathOrName, text) {
	const raw = String(text == null ? '' : text).replace(/\r\n/g, '\n');
	const m = HEADER.exec(raw);
	const head = m ? m[1] : '';
	const body = (m ? raw.slice(m[0].length) : raw).replace(/\s+$/, '');
	const id = idOf(pathOrName);
	return { id: id, name: attr(head, 'name') || id, desc: attr(head, 'desc'), required: attr(head, 'required'), body: body };
}

/**
 * { 경로: 텍스트 } → 프리셋 목록(이름순).
 * COM_TITLE.html 처럼 @preset 머리가 없는 파일은 프리셋이 아니라 **프레임이 불러 쓰는 화면**이므로 뺀다.
 */
function list(map) {
	const out = [];
	for (const p of Object.keys(map || {})) {
		const text = map[p];
		if (!HEADER.test(String(text == null ? '' : text).replace(/\r\n/g, '\n'))) continue;
		out.push(parse(p, text));
	}
	out.sort((a, b) => a.name.localeCompare(b.name));
	return out;
}

/** ${label} · ${Field} · ${FIELD} 치환. 값이 없는 자리표시자는 그대로 둔다(지우면 무엇을 채워야 할지 사라진다) */
function fill(body, vars) {
	const v = vars || {};
	return String(body == null ? '' : body).replace(/\$\{(\w+)\}/g, (all, k) => (v[k] == null ? all : String(v[k])));
}

/** 화면 문서 텍스트에서 화면명 — <title> 이 템플릿 자리표시자([화면명])면 없는 것으로 본다 */
function titleOf(text) {
	const m = /<title>([^<]*)<\/title>/i.exec(String(text || ''));
	const t = m ? m[1].trim() : '';
	return (!t || /^\[.*\]$/.test(t)) ? '' : t;
}

/** 팔레트·삽입이 쓰는 기본 치환값 — 문서의 화면명을 label 로 쓰고, 필드는 사람이 고칠 자리표시자를 남긴다 */
function varsFor(text) {
	return { label: titleOf(text) || '항목', Field: 'Item', FIELD: 'ITEM' };
}

module.exports = { parse, list, fill, idOf, titleOf, varsFor, HEADER };

};
__mods["insertModel"] = function (module, exports, require) {
/*
 * insertModel.js — 팔레트에서 끌어다 놓은 컴포넌트를 소스에 넣는 계산 (순수 모듈)
 * ==========================================================================
 *   snippetFor(type, def)                → 그 타입의 최소 골격 HTML(여러 줄, 탭 들여쓰기). def 는 카탈로그 컴포넌트 정의(없어도 됨)
 *   uniqueId(text, base)                 → 문서에 없는 id (base, base2, base3 …)
 *   elementEnd(text, off)                → off 에서 시작하는 엘리먼트의 끝(닫는 태그 뒤) — 같은 태그명 깊이로 짝을 찾는다
 *   insertionFor(text, off, where)       → where('before'|'after'|'inside') 에 맞는 { pos, indent }
 *   buildInsert(text, off, where, html)  → { pos, text } (들여쓰기·개행까지 맞춘 삽입 문자열)
 * vscode 에 의존하지 않는다 — test/insertModel.js 가 검증한다.
 */
const { openTagEnd } = require('./designModel');
const presetModel = require('./presetModel');

/* ── 프리셋 등록부 ──────────────────────────────────────────────────────────
   팔레트는 컴포넌트와 함께 **프리셋**(ui/presets/*.preset.html — 조회조건 폼·목록 그리드·타이틀바)도
   끌어다 놓게 한다. 끌기 데이터는 컴포넌트와 같은 칸(application/vnd.moca.component)에 `preset:<id>` 로 실어
   놓는 쪽(디자인뷰·Outline·팔레트 더블클릭)은 고치지 않아도 되게 했다 — 해석은 snippetFor 한 곳이 한다.
   프리셋 본문은 파일이 단일 소스라 여기 복사하지 않고, 호스트(확장·웹 툴)가 읽어서 setPresets 로 넣어 준다. */
let _presets = [];
function setPresets(list) { _presets = Array.isArray(list) ? list.slice() : []; }
function presets() { return _presets.slice(); }
function presetById(id) { return _presets.find((p) => p.id === id) || null; }
/** 끌기 데이터 문자열 → { preset } | { type } */
const PRESET_PREFIX = 'preset:';
function isPresetRef(type) { return String(type || '').slice(0, PRESET_PREFIX.length) === PRESET_PREFIX; }
function presetIdOf(type) { return String(type || '').slice(PRESET_PREFIX.length); }

/** 프리셋 → 삽입할 줄 목록(자리표시자 치환 + 문서에 이미 있는 id 는 번호를 붙여 피한다) */
function presetLines(id, text) {
	const p = presetById(id);
	if (!p) return ['<!-- 프리셋을 찾지 못했습니다: ' + id + ' -->'];
	const filled = presetModel.fill(p.body, presetModel.varsFor(text));
	return dedentLines(renameDuplicateIds(text || '', filled));
}

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

/* id 접두어 관례(demo 화면) */
const ID_PREFIX = {
	grid: 'grd', form: 'fom', input: 'ipt', number: 'ipt', password: 'ipt', combo: 'cmb', searchcombo: 'scm',
	button: 'btn', buttongroup: 'bgp', calendar: 'cal', inputcalendar: 'cal', checkbox: 'chk', checkboxgroup: 'chg',
	radiogroup: 'rdo', radio: 'rdo', textarea: 'txa', ckeditor: 'edt', frame: 'frm', tab: 'tab', widget: 'wgt',
	layout: 'lay', fileupload: 'upl', label: 'lbl', tree: 'tre', virtualtree: 'tre', pdfviewer: 'pdf', textviewer: 'txv',
	chart: 'cht', mdi: 'mdi', dataset: 'ds'
};

/** 카탈로그 cls('moca_table_form / moca_table_search', '자동(moca_cal)', '—') → 화면이 붙일 첫 class 후보 */
function firstClass(cls) {
	const s = String(cls || '').trim();
	if (!s || /^(자동|—|-|없음)/.test(s)) return '';
	const m = /[A-Za-z_][\w-]*/.exec(s.split(/[\/·,]/)[0]);
	return m ? m[0] : '';
}

function uniqueId(text, base) {
	const has = (id) => new RegExp('\\bid\\s*=\\s*["\']' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '["\']').test(text);
	if (!has(base)) return base;
	for (let i = 2; i < 1000; i++) if (!has(base + i)) return base + i;
	return base + Date.now();
}

/** 타입별 최소 골격 — 줄 배열. 들여쓰기는 buildInsert 가 붙인다. */
function snippetFor(type, def, text) {
	if (isPresetRef(type)) return presetLines(presetIdOf(type), text);   // 프리셋은 파일 본문 그대로(치환·id 중복 회피만)
	const t = String(type || '').toLowerCase();
	const cls = firstClass(def && def.cls);
	const id = uniqueId(text || '', (ID_PREFIX[t] || t.slice(0, 3)) + '_new');
	const c = cls ? ' class="' + cls + '"' : '';
	switch (t) {
		case 'grid': return [
			'<div data-m-type="grid" id="' + id + '" data-m-label="목록">',
			'\t<div data-m-col="COL1" data-m-width="120px" data-m-label="컬럼1" data-m-sortable="true" class="tal"></div>',
			'\t<div data-m-col="COL2" data-m-label="컬럼2" class="tal"></div>',
			'</div>'];
		case 'form': return [
			'<div data-m-type="form" id="' + id + '" class="' + (cls || 'moca_table_form') + '" data-m-label="상세">',
			'\t<div data-m-body="tbody">',
			'\t\t<div data-m-row="tr">',
			'\t\t\t<div data-m-cell="th" class="tar">필드1</div>',
			'\t\t\t<div data-m-cell="td"><div data-m-type="input" id="' + id + '_field1" class="moca_input" data-m-ref="FIELD1" data-m-maxlength="100"></div></div>',
			'\t\t</div>',
			'\t</div>',
			'</div>'];
		case 'input': return ['<div data-m-type="input" id="' + id + '" class="' + (cls || 'moca_input') + '" data-m-maxlength="100"></div>'];
		case 'number': return ['<div data-m-type="number" id="' + id + '" class="' + (cls || 'moca_input') + '" data-m-value="0"></div>'];
		case 'password': return ['<div data-m-type="password" id="' + id + '" class="' + (cls || 'moca_input') + '"></div>'];
		case 'combo': return ['<div data-m-type="combo" id="' + id + '" class="' + (cls || 'moca_combo') + '" data-m-label="선택" data-m-itemset=\'[{"cd":"","nm":"전체"},{"cd":"1","nm":"항목1"}]\'></div>'];
		case 'searchcombo': return ['<div data-m-type="searchCombo" id="' + id + '"' + c + ' data-m-label="검색"></div>'];
		case 'button': return ['<button data-m-type="button" id="' + id + '" class="' + (cls || 'btn_search') + '" onclick="$p.fn_' + id + '()">버튼</button>'];
		case 'buttongroup': return ['<div data-m-type="buttonGroup" id="' + id + '"' + c + ' data-m-buttons="조회|$p.fn_search,저장|$p.fn_save"></div>'];
		case 'calendar': return ['<div data-m-type="calendar" id="' + id + '"' + c + '></div>'];
		case 'inputcalendar': return ['<div data-m-type="inputCalendar" id="' + id + '" class="' + (cls || 'moca_input') + '" data-m-datetype="yyyyMMdd"></div>'];
		case 'checkbox': return ['<div data-m-type="checkbox" id="' + id + '"' + c + ' data-m-label="선택"></div>'];
		case 'checkboxgroup': return ['<div data-m-type="checkboxGroup" id="' + id + '"' + c + ' data-m-itemset=\'[{"cd":"A","nm":"항목A"},{"cd":"B","nm":"항목B"}]\'></div>'];
		case 'radiogroup': return ['<div data-m-type="radioGroup" id="' + id + '"' + c + ' data-m-itemset=\'[{"cd":"Y","nm":"예"},{"cd":"N","nm":"아니오"}]\'></div>'];
		case 'textarea': return ['<div data-m-type="textarea" id="' + id + '" class="' + (cls || 'moca_textarea') + '" data-m-maxlength="1000"></div>'];
		case 'frame': return ['<div data-m-type="frame" id="' + id + '" data-m-src="/system/demo/ui/com/COM_TITLE.html" data-m-label="제목"></div>'];
		case 'tab': return [
			'<div data-m-type="tab" id="' + id + '"' + c + '>',
			'\t<div data-m-label="탭1"></div>',
			'\t<div data-m-label="탭2"></div>',
			'</div>'];
		case 'widget': return [
			'<div data-m-type="widget" id="' + id + '"' + c + ' data-m-label="위젯">',
			'\t<div>내용</div>',
			'</div>'];
		case 'layout': return [
			'<div data-m-type="layout" data-m-layout="v5:5">',
			'\t<div data-m-layout-part="1"></div>',
			'\t<div data-m-layout-part="2"></div>',
			'</div>'];
		/* 데이터셋(넥사크로식) — 데이터 구조만 선언한다. 그리드 컬럼과는 id 가 같으면 매칭된다(§75) */
		case 'dataset': return [
			'<div data-m-type="dataset" id="' + id + '">',
			'	<div data-m-col="COL1" data-m-label="컬럼1"></div>',
			'	<div data-m-col="COL2" data-m-label="컬럼2" data-m-coltype="number" data-m-default="0"></div>',
			'</div>'];
		default: {
			const declared = (def && def.types && def.types[0]) || type;   // 카탈로그 표기(대소문자) 그대로
			return ['<div data-m-type="' + declared + '" id="' + id + '"' + c + '></div>'];
		}
	}
}

/** off 엘리먼트의 끝 — 닫는 태그 뒤 오프셋. void/self-closing 은 여는 태그 끝. 짝을 못 찾으면 text.length */
function elementEnd(text, off) {
	const m = /^<([A-Za-z][^\s/>]*)/.exec(text.slice(off, off + 64));
	if (!m) return openTagEnd(text, off);
	const tag = m[1].toLowerCase();
	const oe = openTagEnd(text, off);
	if (VOID.has(tag) || text[oe - 2] === '/') return oe;
	const re = new RegExp('<(/?)' + tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=[\\s/>])', 'gi');
	re.lastIndex = oe;
	let depth = 1, mm;
	while ((mm = re.exec(text))) {
		if (mm[1] === '/') { depth--; if (depth === 0) return text.indexOf('>', mm.index) + 1; }
		else {
			const e = openTagEnd(text, mm.index);
			if (text[e - 2] !== '/') depth++;
			re.lastIndex = e;
		}
	}
	return text.length;
}

function lineIndent(text, pos) {
	const ls = text.lastIndexOf('\n', pos - 1) + 1;
	const m = /^[ \t]*/.exec(text.slice(ls, pos));
	return m ? m[0] : '';
}

/**
 * 삽입 자리 — before: 여는 태그 앞 / after: 닫는 태그 뒤 / inside: 닫는 태그 앞(마지막 자식)
 * indent 는 새 조각의 기준 들여쓰기(inside 면 한 단계 더)
 */
function insertionFor(text, off, where) {
	const base = lineIndent(text, off);
	if (where === 'before') return { pos: off, indent: base };
	const end = elementEnd(text, off);
	if (where === 'inside') {
		const m = /^<([A-Za-z][^\s/>]*)/.exec(text.slice(off, off + 64));
		const tag = m ? m[1] : 'div';
		const close = text.lastIndexOf('</' + tag, end);
		if (close > off) {
			/* 닫는 태그가 자기 줄에 있으면 그 줄 들여쓰기 앞, 같은 줄이면 태그 바로 앞 */
			const ls = text.lastIndexOf('\n', close - 1) + 1;
			const ownLine = /^[ \t]*$/.test(text.slice(ls, close));
			return { pos: ownLine ? ls : close, indent: base + '\t', ownLine };
		}
		return { pos: end, indent: base + '\t', ownLine: false };
	}
	return { pos: end, indent: base };
}

/** 최종 삽입 문자열 — 줄 단위 들여쓰기 + 앞뒤 개행 */
function buildInsert(text, off, where, lines) {
	const at = insertionFor(text, off, where);
	const body = lines.map((l) => at.indent + l).join('\n');
	if (where === 'before') return { pos: at.pos, text: body + '\n' + at.indent };
	if (where === 'inside') return { pos: at.pos, text: at.ownLine ? body + '\n' : '\n' + body + '\n' + at.indent.slice(0, -1) };
	return { pos: at.pos, text: '\n' + body };
}

/** off 엘리먼트를 잘라내는 범위 — 자기 줄만 차지하면 줄 전체(앞 들여쓰기 + 뒤 개행)까지 */
function deleteRangeFor(text, off) {
	const end = elementEnd(text, off);
	const ls = text.lastIndexOf('\n', off - 1) + 1;
	const onlyWsBefore = /^[ \t]*$/.test(text.slice(ls, off));
	let le = text.indexOf('\n', end);
	if (le < 0) le = text.length; else le += 1;
	const onlyWsAfter = /^[ \t]*\r?\n?$/.test(text.slice(end, le));
	if (onlyWsBefore && onlyWsAfter) return { start: ls, end: le };
	return { start: off, end };
}

/** 여러 줄 조각의 공통 들여쓰기를 걷어낸다(붙여넣기 전 정규화) — 빈 줄은 무시 */
function dedentLines(fragment) {
	const lines = String(fragment || '').replace(/\r\n/g, '\n').split('\n');
	while (lines.length && !lines[0].trim()) lines.shift();
	while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
	let common = null;
	for (const l of lines) {
		if (!l.trim()) continue;
		const ind = (/^[ \t]*/.exec(l) || [''])[0];
		if (common == null || ind.length < common.length) common = ind;
	}
	const n = common ? common.length : 0;
	return lines.map((l) => l.slice(Math.min(n, (/^[ \t]*/.exec(l) || [''])[0].length)));
}

/** 붙여넣을 조각의 id 가 문서에 이미 있으면 번호를 붙여 바꾼다(같은 id 두 개 → 엔진이 alert 로 멈춘다) */
function renameDuplicateIds(text, fragment) {
	const taken = new Set();
	const re = /\bid\s*=\s*["']([^"']+)["']/g;
	let m;
	while ((m = re.exec(text))) taken.add(m[1]);
	const renamed = {};
	return String(fragment).replace(/\bid\s*=\s*(["'])([^"']+)\1/g, (all, q, id) => {
		if (!taken.has(id)) { taken.add(id); return all; }
		let i = 2;
		const base = id.replace(/\d+$/, '');
		while (taken.has(base + i)) i++;
		taken.add(base + i);
		renamed[id] = base + i;
		return 'id=' + q + base + i + q;
	});
}

module.exports = { snippetFor, setPresets, presets, presetById, isPresetRef, presetIdOf, presetLines, PRESET_PREFIX, uniqueId, elementEnd, insertionFor, buildInsert, firstClass, ID_PREFIX, deleteRangeFor, dedentLines, renameDuplicateIds };

};
__mods["attrEdit"] = function (module, exports, require) {
/*
 * attrEdit.js — 여는 태그의 속성 읽기/고치기 (순수 모듈, 「MOCA 속성」 뷰가 쓴다)
 * ==========================================================================
 *   parseOpenTag(text, openStart, openEnd) → { tagName, attrs:[{name, value, quote, start, end, nameEnd, valueStart, valueEnd}] }
 *   setAttrEdit(text, openStart, openEnd, name, value) → { start, end, text }   value === null 이면 삭제
 *   nodeAt(text, offset) → 커서를 감싸는 가장 안쪽 컴포넌트/칸 노드(structure.js) 또는 null
 * vscode 에 의존하지 않는다 — test/attrEdit.js 가 검증한다.
 */
const { parseStructure } = require('./structure');

function unescapeAttr(v) {
	return String(v == null ? '' : v)
		.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
function escapeAttr(v) {
	return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

/** 여는 태그 구간의 속성 토큰 — 이름·값과 각 위치(offset) */
function parseOpenTag(text, openStart, openEnd) {
	const seg = text.slice(openStart, openEnd);
	const m = /^<\s*([A-Za-z][^\s/>]*)/.exec(seg);
	if (!m) return { tagName: '', attrs: [] };
	const tagName = m[1].toLowerCase();
	let i = m[0].length;
	const attrs = [];
	const n = seg.length;
	while (i < n) {
		while (i < n && /\s/.test(seg[i])) i++;
		if (i >= n || seg[i] === '>' || (seg[i] === '/' && seg[i + 1] === '>')) break;
		const ns = i;
		while (i < n && !/[\s=\/>]/.test(seg[i])) i++;
		if (i === ns) { i++; continue; }                // 이상 문자 — 건너뛴다
		const name = seg.slice(ns, i);
		const nameEnd = i;
		let j = i;
		while (j < n && /\s/.test(seg[j])) j++;
		let value = null, quote = '', valueStart = -1, valueEnd = -1, end = nameEnd;
		if (seg[j] === '=') {
			j++;
			while (j < n && /\s/.test(seg[j])) j++;
			if (seg[j] === '"' || seg[j] === "'") {
				quote = seg[j];
				valueStart = j + 1;
				let k = seg.indexOf(quote, valueStart);
				if (k < 0) k = n;
				valueEnd = k;
				value = seg.slice(valueStart, valueEnd);
				end = Math.min(k + 1, n);
			} else {
				valueStart = j;
				let k = j;
				while (k < n && !/[\s>]/.test(seg[k]) && !(seg[k] === '/' && seg[k + 1] === '>')) k++;
				valueEnd = k;
				value = seg.slice(valueStart, valueEnd);
				end = k;
			}
			i = end;
		}
		attrs.push({
			name, value, quote,
			start: openStart + ns, nameEnd: openStart + nameEnd, end: openStart + end,
			valueStart: valueStart < 0 ? -1 : openStart + valueStart,
			valueEnd: valueEnd < 0 ? -1 : openStart + valueEnd
		});
	}
	return { tagName, attrs };
}

/**
 * 속성 하나를 바꾸는 편집 — 있으면 값 교체, 없으면 닫는 > 앞에 추가, value === null 이면 삭제.
 * 반환 { start, end, text } (text 로 [start,end) 를 대체) — 바꿀 것이 없으면 null.
 */
function setAttrEdit(text, openStart, openEnd, name, value) {
	const { attrs } = parseOpenTag(text, openStart, openEnd);
	const lower = String(name).toLowerCase();
	const cur = attrs.find((a) => a.name.toLowerCase() === lower);
	if (value === null) {
		if (!cur) return null;
		let s = cur.start;
		while (s > openStart && /\s/.test(text[s - 1])) s--;   // 앞 공백까지 함께 지운다
		return { start: s, end: cur.end, text: '' };
	}
	const esc = escapeAttr(value);
	if (cur) {
		if (cur.quote === '"' && cur.valueStart >= 0) return { start: cur.valueStart, end: cur.valueEnd, text: esc };
		return { start: cur.nameEnd, end: cur.end, text: '="' + esc + '"' };   // 값 없음·홑따옴표·따옴표 없음 → 정규형으로
	}
	/* 추가 — 닫는 > (또는 />) 바로 앞의 마지막 비공백 문자 뒤에 */
	let close = openEnd - 1;                                  // '>'
	if (text[close - 1] === '/') close--;
	let p = close;
	while (p > openStart && /\s/.test(text[p - 1])) p--;
	return { start: p, end: p, text: ' ' + name + '="' + esc + '"' };
}

/** 커서(offset)를 감싸는 가장 안쪽 컴포넌트/칸 노드 — pickMatch.pickAt 과 같은 규칙 */
function nodeAt(text, offset) {
	const { nodes } = parseStructure(text);
	let best = null;
	for (const n of nodes) {
		const end = n.end == null ? n.openEnd : n.end;
		if (n.start <= offset && offset <= end) best = n;   // 문서순 — 마지막 포함 노드가 가장 안쪽
	}
	return best;
}

module.exports = { parseOpenTag, setAttrEdit, nodeAt, escapeAttr, unescapeAttr };

};
__mods["cellOps"] = function (module, exports, require) {
/*
 * cellOps.js — 칸 편집 소스 계산 (순수 — vscode 없이 시험할 수 있다) (2026-10-16 — WebSquare 디자이너의 칸 편집을 MOCA 에)
 * ==========================================================================
 *   plan(text, ownerStart, kind, op, cells) → { edits:[{start,end,text}], msg } | { error }
 *     ownerStart  폼·그리드 여는 태그의 오프셋(디자인뷰가 picks → nodeFromPicks 로 찾는다)
 *     kind        'form' | 'grid'
 *     cells       폼: [{ r, c }] — 그 폼 소유 행(data-m-row) 순번 · 행 안 칸(data-m-cell) 순번(렌더 화면과 소스의 순서가 같다)
 *                 그리드: [{ key }] — 열 키(col data-m-columnkey · th id="H_키" · td id="키")
 *   op  폼:     merge(병합) · split(병합 풀기) · colL/colR(열 넣기) · delCol · rowU/rowD(행 넣기) · delRow
 *       그리드: colL/colR · delCol · moveL/moveR · colmerge(같은 값 세로 병합 켜기/끄기)
 *   cellAt(text, ownerStart, kind, cell) → 그 칸 여는 태그 오프셋(소스로 이동)
 *
 * MOCA 폼 칸은 div 라 rowspan 이 없다 — 병합은 같은 줄 가로(colspan)만. 그리드는 칸 병합 개념이 없고
 * (머리글 한 줄 · 본문은 행 틀) 같은 값 세로 병합(data-m-colmerge, §49)이 그 자리를 맡는다.
 */
const { elementEnd, deleteRangeFor } = require('./insertModel');

function openEnd(text, start) {
	let q = null;
	for (let i = start + 1; i < text.length; i++) {
		const ch = text[i];
		if (q) { if (ch === q) q = null; continue; }
		if (ch === '"' || ch === "'") q = ch; else if (ch === '>') return i + 1;
	}
	return text.length;
}
function skipRaw(text, i) {
	if (text.startsWith('<!--', i)) { const e = text.indexOf('-->', i + 4); return e < 0 ? text.length : e + 3; }
	const m = /^<(script|style)\b/i.exec(text.slice(i, i + 8));
	if (m) { const e = text.toLowerCase().indexOf('</' + m[1].toLowerCase(), i); const g = e < 0 ? -1 : text.indexOf('>', e); return g < 0 ? text.length : g + 1; }
	return -1;
}
/** 바로 아래 자식 엘리먼트 [{start,end,open,tag}] */
function children(text, start) {
	const s = openEnd(text, start), e = elementEnd(text, start), list = [];
	let i = s;
	while (i < e) {
		const lt = text.indexOf('<', i);
		if (lt < 0 || lt >= e) break;
		const raw = skipRaw(text, lt);
		if (raw >= 0) { i = raw; continue; }
		if (text[lt + 1] === '/') break;
		const ee = elementEnd(text, lt);
		if (!(ee > lt)) break;
		const oe = openEnd(text, lt);
		list.push({ start: lt, end: ee, openEnd: oe, open: text.slice(lt, oe), tag: (/^<([\w:-]+)/.exec(text.slice(lt, lt + 40)) || [, ''])[1].toLowerCase() });
		i = ee;
	}
	return list;
}
function attr(open, name) {
	const m = new RegExp('\\s' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i').exec(open);
	return m ? (m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]) : null;
}
/** 여는 태그의 속성 값 바꾸기(null = 지우기) */
function setAttr(open, name, value) {
	const re = new RegExp('\\s' + name + '\\s*=\\s*(?:"[^"]*"|\'[^\']*\'|[^\\s>]+)', 'i');
	if (re.test(open)) return value == null ? open.replace(re, '') : open.replace(re, ' ' + name + '="' + value + '"');
	if (value == null) return open;
	const tail = /\s*\/?>$/.exec(open)[0];
	return open.slice(0, open.length - tail.length) + ' ' + name + '="' + value + '"' + tail;
}
function lineIndent(text, pos) {
	const ls = text.lastIndexOf('\n', pos - 1) + 1;
	const pre = text.slice(ls, pos);
	return /^[ \t]*$/.test(pre) ? pre : null;          // null = 줄 첫 엘리먼트가 아니다(한 줄에 여러 개)
}
/** el 앞·뒤에 형제 조각 넣기 — 자기 줄이면 새 줄로, 아니면 그 자리에 */
function insertNear(text, el, where, piece) {
	const ind = lineIndent(text, el.start);
	if (ind == null) return where === 'before' ? { start: el.start, end: el.start, text: piece } : { start: el.end, end: el.end, text: piece };
	if (where === 'before') return { start: el.start - ind.length, end: el.start - ind.length, text: ind + piece + '\n' };
	return { start: el.end, end: el.end, text: '\n' + ind + piece };
}
function innerOf(text, el) { const ce = text.lastIndexOf('</', el.end - 1); return { s: el.openEnd, e: ce < el.openEnd ? el.openEnd : ce }; }

/* ── 폼 ── */
const isRow = (c) => attr(c.open, 'data-m-row') != null;
const isCell = (c) => attr(c.open, 'data-m-cell') != null;
const isForm = (c) => /^form$/i.test(attr(c.open, 'data-m-type') || '');
function formRows(text, fStart) {
	const rows = [];
	(function walk(st) { for (const c of children(text, st)) { if (isRow(c)) rows.push(c); else if (!isForm(c)) walk(c.start); } })(fStart);
	return rows;
}
function rowCells(text, row) {
	let s = 0;
	return children(text, row.start).filter(isCell).map((c) => { const sp = Math.max(1, parseInt(attr(c.open, 'colspan'), 10) || 1); const o = Object.assign(c, { span: sp, col: s }); s += sp; return o; });
}
function emptyCell(tag) { return '<' + tag + ' data-m-cell="td"></' + tag + '>'; }

function planForm(text, fStart, op, cells) {
	const rows = formRows(text, fStart);
	const sel = [];
	for (const p of cells || []) {
		const row = rows[p.r];
		const cs = row ? rowCells(text, row) : null;
		if (!cs || !cs[p.c]) return { error: '소스에서 그 칸을 찾지 못했습니다(화면과 소스의 칸 순서가 다릅니다)' };
		sel.push({ r: p.r, c: p.c, row, cell: cs[p.c], cells: cs });
	}
	if (!sel.length) return { error: '칸을 먼저 고르세요' };
	const edits = [];
	if (op === 'merge') {
		if (sel.length < 2) return { error: '병합할 칸을 두 개 이상 고르세요 (Shift·Ctrl+클릭)' };
		if (sel.some((x) => x.r !== sel[0].r)) return { error: '같은 줄의 칸만 병합할 수 있습니다 — MOCA 폼 칸은 세로 병합(rowspan)이 없습니다' };
		sel.sort((a, b) => a.c - b.c);
		for (let i = 1; i < sel.length; i++) if (sel[i].c !== sel[i - 1].c + 1) return { error: '붙어 있는 칸만 병합할 수 있습니다' };
		const first = sel[0].cell;
		const span = sel.reduce((n, x) => n + x.cell.span, 0);
		edits.push({ start: first.start, end: first.openEnd, text: setAttr(first.open, 'colspan', String(span)) });
		/* 뒤 칸의 내용(컴포넌트·글자)은 버리지 않고 첫 칸 끝으로 옮긴다 */
		const fi = innerOf(text, first);
		const fInner = text.slice(fi.s, fi.e);
		const tail = /\s*$/.exec(fInner)[0];
		let body = fInner.slice(0, fInner.length - tail.length);
		for (let i = 1; i < sel.length; i++) {
			const ci = innerOf(text, sel[i].cell);
			const piece = text.slice(ci.s, ci.e).replace(/\s+$/, '');
			if (!piece.trim()) continue;
			body += (body && !/\s$/.test(body) && !/^\s/.test(piece)) ? ' ' + piece : piece;
		}
		if (body !== fInner.slice(0, fInner.length - tail.length)) {
			const t2 = /\n/.test(body) && !/\n/.test(tail) ? '\n' + (lineIndent(text, first.start) || '') : tail;   // 여러 줄이 됐으면 닫는 태그를 제 줄로
			edits.push({ start: fi.s, end: fi.e, text: body + t2 });
		}
		for (let i = 1; i < sel.length; i++) { const d = deleteRangeFor(text, sel[i].cell.start); edits.push({ start: d.start, end: d.end, text: '' }); }
		return { edits, msg: sel.length + '칸 병합 (colspan=' + span + ')', focus: first.start };
	}
	if (op === 'split') {
		const targets = sel.filter((x) => x.cell.span > 1);
		if (!targets.length) return { error: '병합된 칸(colspan)이 아닙니다' };
		for (const x of targets) {
			const c = x.cell;
			edits.push({ start: c.start, end: c.openEnd, text: setAttr(c.open, 'colspan', null) });
			for (let k = 1; k < c.span; k++) edits.push(insertNear(text, c, 'after', emptyCell(c.tag)));
		}
		return { edits, msg: targets.length + '칸 병합 풀기', focus: targets[0].cell.start };
	}
	if (op === 'colL' || op === 'colR' || op === 'delCol') {
		const lo = Math.min.apply(null, sel.map((x) => x.cell.col));
		const hi = Math.max.apply(null, sel.map((x) => x.cell.col + x.cell.span));      // 끝(제외)
		for (const row of rows) {
			const cs = rowCells(text, row);
			if (!cs.length) continue;
			const width = cs[cs.length - 1].col + cs[cs.length - 1].span;
			if (op === 'delCol') {
				let left = 0;
				const rowEdits = [];
				for (const c of cs) {
					const ov = Math.max(0, Math.min(c.col + c.span, hi) - Math.max(c.col, lo));
					if (!ov) { left++; continue; }
					const ns = c.span - ov;
					if (ns <= 0) { const d = deleteRangeFor(text, c.start); rowEdits.push({ start: d.start, end: d.end, text: '' }); }
					else { left++; rowEdits.push({ start: c.start, end: c.openEnd, text: setAttr(c.open, 'colspan', ns > 1 ? String(ns) : null) }); }
				}
				if (left) edits.push.apply(edits, rowEdits);
				else { const d = deleteRangeFor(text, row.start); edits.push({ start: d.start, end: d.end, text: '' }); }   // 칸이 다 없어진 줄은 줄째
				continue;
			}
			const pos = op === 'colL' ? lo : hi;
			if (pos > width) continue;
			const at = cs.find((c) => c.col === pos);
			const span = cs.find((c) => c.col < pos && pos < c.col + c.span);
			if (span) edits.push({ start: span.start, end: span.openEnd, text: setAttr(span.open, 'colspan', String(span.span + 1)) });
			else if (at) edits.push(insertNear(text, at, 'before', emptyCell(at.tag)));
			else edits.push(insertNear(text, cs[cs.length - 1], 'after', emptyCell(cs[cs.length - 1].tag)));
		}
		return { edits, msg: op === 'delCol' ? '열 지우기' : '열 넣기(' + (op === 'colL' ? '왼쪽' : '오른쪽') + ')', focus: sel[0].cell.start };
	}
	if (op === 'rowU' || op === 'rowD') {
		const base = op === 'rowU' ? sel.reduce((a, x) => (x.r < a.r ? x : a)) : sel.reduce((a, x) => (x.r > a.r ? x : a));
		const row = base.row;
		const ind = lineIndent(text, row.start) || '';
		const cs = rowCells(text, row);
		const ci = cs.length ? (lineIndent(text, cs[0].start) || ind + '\t') : ind + '\t';
		const close = '</' + row.tag + '>';
		const piece = setAttr(row.open, 'id', null) + cs.map((c) => '\n' + ci + setAttr(c.open, 'id', null) + '</' + c.tag + '>').join('') + '\n' + ind + close;
		edits.push(insertNear(text, row, op === 'rowU' ? 'before' : 'after', piece));
		return { edits, msg: '행 넣기(' + (op === 'rowU' ? '위' : '아래') + ')', focus: row.start };
	}
	if (op === 'delRow') {
		const seen = new Set();
		for (const x of sel) { if (seen.has(x.r)) continue; seen.add(x.r); const d = deleteRangeFor(text, x.row.start); edits.push({ start: d.start, end: d.end, text: '' }); }
		return { edits, msg: seen.size + '행 지우기' };
	}
	return { error: '폼에서 할 수 없는 칸 편집입니다: ' + op };
}

/* ── 그리드 ── */
function findTag(text, from, to, re) {
	re.lastIndex = from;
	const m = re.exec(text);
	if (!m || m.index >= to) return null;
	const oe = openEnd(text, m.index);
	return { start: m.index, openEnd: oe, end: elementEnd(text, m.index), open: text.slice(m.index, oe), tag: m[1].toLowerCase() };
}
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function gridParts(text, gStart, key) {
	const gEnd = elementEnd(text, gStart);
	const k = esc(key);
	return {
		col: findTag(text, gStart, gEnd, new RegExp('<(col)\\b[^>]*\\sdata-m-columnkey\\s*=\\s*["\']' + k + '["\']', 'gi')),
		th: findTag(text, gStart, gEnd, new RegExp('<(th)\\b[^>]*\\sid\\s*=\\s*["\']H_' + k + '["\']', 'gi')),
		td: findTag(text, gStart, gEnd, new RegExp('<(td)\\b[^>]*\\sid\\s*=\\s*["\']' + k + '["\']', 'gi')),
		/* 단축 선언(§70) — <div data-m-col="키" data-m-width data-m-label> 하나가 col·th·td 를 대신한다 */
		short: findTag(text, gStart, gEnd, new RegExp('<(div)\\b[^>]*\\sdata-m-col\\s*=\\s*["\']' + k + '["\']', 'gi'))
	};
}
function newKey(text, gStart) {
	const g = text.slice(gStart, elementEnd(text, gStart));
	for (let n = 1; ; n++) if (g.indexOf('"COL' + n + '"') < 0 && g.indexOf('"H_COL' + n + '"') < 0) return 'COL' + n;
}
function swapWithSibling(text, el, parentStart, dir, edits) {
	const sibs = children(text, parentStart);
	const k = sibs.findIndex((s) => s.start === el.start);
	const j = k + dir;
	if (k < 0 || j < 0 || j >= sibs.length) return false;
	const a = sibs[Math.min(k, j)], b = sibs[Math.max(k, j)];
	edits.push({ start: b.start, end: b.end, text: text.slice(a.start, a.end) });
	edits.push({ start: a.start, end: a.end, text: text.slice(b.start, b.end) });
	return true;
}
function parentStartOf(text, gStart, el) {
	/* el 을 바로 품은 엘리먼트 — 그리드 안을 내려가며 찾는다 */
	let cur = gStart;
	for (;;) {
		const c = children(text, cur).find((x) => x.start <= el.start && el.end <= x.end);
		if (!c) return null;
		if (c.start === el.start) return cur;
		cur = c.start;
	}
}

/* ── 그리드 머리글 병합(그룹 머리글, 2026-10-16) — thead 를 모형(줄 × 칸)으로 읽어 바꾼 뒤 thead 줄들을 통째로 다시 쓴다.
   머리글은 2줄까지: 위 줄 = 그룹(colspan) + 묶이지 않은 열(rowspan="2") / 아래 줄 = 그룹에 든 열.
   엔진은 특수 컬럼(번호·상태·삭제선택) th 에 줄 수만큼 rowspan 을 준다(grid.js) */
function theadModel(text, gStart) {
	const gEnd = elementEnd(text, gStart);
	const th = findTag(text, gStart, gEnd, /<(thead)\b/gi);
	if (!th) return null;
	const rows = children(text, th.start).filter((r) => r.tag === 'tr').map((r) => ({
		el: r, open: r.open,
		cells: children(text, r.start).filter((c) => c.tag === 'th').map((c) => ({ text: text.slice(c.start, c.end), open: c.open, start: c.start }))
	}));
	return rows.length ? { rows, start: rows[0].el.start, end: rows[rows.length - 1].el.end } : null;
}
const spanAttr = (cell, n) => Math.max(1, parseInt(attr(cell.open, n), 10) || 1);
function withAttr(cell, name, value) { const o = setAttr(cell.open, name, value); return { text: o + cell.text.slice(cell.open.length), open: o }; }
function headCols(m) {                                  // 위 줄 칸마다 열 범위, 아래 줄 칸은 위 줄 rowspan 이 안 덮은 열을 차례로 채운다
	const top = m.rows[0].cells; let p = 0; const free = [];
	top.forEach((c) => { c.s = p; c.e = p + spanAttr(c, 'colspan'); if (spanAttr(c, 'rowspan') < 2) for (let k = c.s; k < c.e; k++) free.push(k); p = c.e; });
	if (m.rows[1]) { let i = 0; m.rows[1].cells.forEach((c) => { c.s = free[i]; i += spanAttr(c, 'colspan'); c.e = c.s + spanAttr(c, 'colspan'); }); }
}
function writeThead(text, m) {
	const rInd = lineIndent(text, m.start) || '';
	const first = m.rows[0].cells[0];
	const cInd = (first && lineIndent(text, first.start)) || rInd + '\t';
	return m.rows.filter((r) => r.cells.length).map((r, i) => (i ? '\n' + rInd : '') + r.open + r.cells.map((c) => '\n' + cInd + c.text).join('') + '\n' + rInd + '</tr>').join('');
}
function planHeader(text, gStart, op, cells) {
	const m = theadModel(text, gStart);
	if (!m) return { error: '이 그리드는 머리글(thead)이 없는 단축 선언(data-m-col)입니다 — 머리글 병합은 table 문법 그리드에서 됩니다' };
	if (m.rows.length > 2) return { error: '머리글이 3줄 이상인 그리드는 아직 병합을 지원하지 않습니다' };
	const sel = (cells || []).filter((c) => c.hr != null);
	if (!sel.length) return { error: '머리글 칸(제목)을 고르세요' };
	for (const c of sel) if (!m.rows[c.hr] || !m.rows[c.hr].cells[c.hc]) return { error: '소스에서 그 머리글 칸을 찾지 못했습니다' };
	headCols(m);
	if (op === 'merge') {
		if (sel.length < 2) return { error: '병합할 머리글 칸을 두 개 이상 고르세요 (Shift·Ctrl+클릭)' };
		if (sel.some((c) => c.hr !== sel[0].hr)) return { error: '같은 줄의 머리글 칸만 병합합니다' };
		const idx = sel.map((c) => c.hc).sort((a, b) => a - b);
		for (let i = 1; i < idx.length; i++) if (idx[i] !== idx[i - 1] + 1) return { error: '붙어 있는 머리글 칸만 병합합니다' };
		const hr = sel[0].hr;
		if (m.rows.length === 2 && hr === 1) return { error: '머리글은 2줄까지입니다 — 위 줄(그룹) 칸을 고르세요' };
		const top = m.rows[0].cells;
		const picked = idx.map((i) => top[i]);
		const s = picked[0].s, e = picked[picked.length - 1].e;
		const grp = picked.find((c) => spanAttr(c, 'rowspan') < 2 && m.rows.length === 2);
		const label = grp ? grp.text.slice(grp.open.length, grp.text.lastIndexOf('</')) : '그룹';
		const newGrp = { text: '<th colspan="' + (e - s) + '">' + label + '</th>', open: '<th colspan="' + (e - s) + '">' };
		/* 아래 줄: 기존 아래 줄 칸 + 그룹에 새로 든 열(위 줄에 rowspan 으로 있던 칸 → rowspan 떼고 내린다), 열 순서대로 */
		const down = m.rows.length === 2 ? m.rows[1].cells.slice() : [];
		picked.forEach((c) => { if (m.rows.length === 1 || spanAttr(c, 'rowspan') >= 2) { const d = withAttr(c, 'rowspan', null); d.s = c.s; down.push(d); } });
		down.sort((a, b) => a.s - b.s);
		const newTop = [];
		top.forEach((c, i) => {
			if (i === idx[0]) newTop.push(newGrp);
			if (idx.indexOf(i) >= 0) return;
			newTop.push(m.rows.length === 1 ? withAttr(c, 'rowspan', '2') : c);
		});
		const bottomOpen = m.rows.length === 2 ? m.rows[1].open : setAttr(m.rows[0].open, 'id', null);
		const out = { rows: [{ open: m.rows[0].open, cells: newTop }, { open: bottomOpen, cells: down }], start: m.start, end: m.end };
		return { edits: [{ start: m.start, end: m.end, text: writeThead(text, out) }], msg: '머리글 병합 — 그룹 칸 「' + label.trim() + '」(colspan=' + (e - s) + ') 글자는 더블클릭으로 바꾸세요', focus: m.start };
	}
	if (op === 'split') {
		if (m.rows.length < 2) return { error: '병합된 머리글(그룹 칸)이 아닙니다' };
		const top = m.rows[0].cells, down = m.rows[1].cells;
		const groups = sel.filter((c) => c.hr === 0).map((c) => top[c.hc]).filter((c) => spanAttr(c, 'rowspan') < 2);
		if (!groups.length) return { error: '위 줄의 그룹 칸을 고르세요' };
		let newTop = [], left = down.slice();
		top.forEach((c) => {
			if (groups.indexOf(c) < 0) { newTop.push(c); return; }
			const kids = left.filter((d) => d.s >= c.s && d.s < c.e);
			left = left.filter((d) => kids.indexOf(d) < 0);
			kids.forEach((d) => newTop.push(withAttr(d, 'rowspan', '2')));
		});
		/* 아래 줄이 비면 한 줄 머리글로 되돌린다(rowspan 떼기) */
		if (!left.length) newTop = newTop.map((c) => withAttr(c, 'rowspan', null));
		const out = { rows: [{ open: m.rows[0].open, cells: newTop }, { open: m.rows[1].open, cells: left }], start: m.start, end: m.end };
		return { edits: [{ start: m.start, end: m.end, text: writeThead(text, out) }], msg: '머리글 병합 풀기', focus: m.start };
	}
	return null;
}

/* ── 단축 선언(data-m-col) 그리드 — 머리글 그룹은 열마다 data-m-group 으로 적는다(엔진 _expandColShorthand 가 2줄로 펼친다) ── */
function shortCols(text, gStart) {
	return children(text, gStart).filter((c) => attr(c.open, 'data-m-col') != null)
		.map((c) => Object.assign(c, { key: attr(c.open, 'data-m-col'), group: attr(c.open, 'data-m-group') || '' }));
}
function shortHead(cols) {                               // 엔진이 펼치는 머리글 모양 — 화면이 보낸 줄·칸 순번을 열로 되읽는다
	const top = [], bottom = [];
	if (!cols.some((c) => c.group)) { cols.forEach((c) => top.push({ keys: [c.key] })); return { top, bottom }; }
	for (let i = 0; i < cols.length; i++) {
		const c = cols[i];
		if (!c.group) { top.push({ keys: [c.key] }); continue; }
		const run = [];
		while (i < cols.length && cols[i].group === c.group) { run.push(cols[i]); bottom.push(cols[i]); i++; }
		i--;
		top.push({ keys: run.map((x) => x.key), group: c.group, run });
	}
	return { top, bottom };
}
function shortKeys(cols, cells) {
	const h = shortHead(cols), keys = new Set();
	for (const c of cells || []) {
		if (c.hr === 0 && h.top[c.hc]) h.top[c.hc].keys.forEach((k) => keys.add(k));
		else if (c.hr === 1 && h.bottom[c.hc]) keys.add(h.bottom[c.hc].key);
		else if (c.key) keys.add(c.key);
	}
	return keys;
}
function groupRuns(cols) {                               // 같은 이름이 이어진 묶음들
	const runs = [];
	cols.forEach((c, i) => { if (!c.group) return; const last = runs[runs.length - 1]; if (last && last.name === c.group && last.end === i) { last.cols.push(c); last.end = i + 1; } else runs.push({ name: c.group, cols: [c], end: i + 1 }); });
	return runs;
}
function planShortHeader(text, gStart, op, cells, name) {
	const cols = shortCols(text, gStart);
	if (!cols.length) return { error: '그리드 열 선언을 찾지 못했습니다' };
	const keys = shortKeys(cols, cells);
	const idx = cols.map((c, i) => (keys.has(c.key) ? i : -1)).filter((i) => i >= 0);
	if (!idx.length) return { error: '열을 먼저 고르세요' };
	const edits = [];
	const runsHit = groupRuns(cols).filter((r) => r.cols.some((c) => keys.has(c.key)));
	if (op === 'merge') {
		if (idx.length < 2) return { error: '묶을 열을 두 개 이상 고르세요 (Shift·Ctrl+클릭)' };
		for (let i = 1; i < idx.length; i++) if (idx[i] !== idx[i - 1] + 1) return { error: '붙어 있는 열만 묶을 수 있습니다' };
		const sel = idx.map((i) => cols[i]);
		const nm = (sel.find((c) => c.group) || {}).group || '그룹';
		/* 고른 열 + 그 열들이 걸친 기존 그룹 전체가 한 그룹이 된다 */
		const all = new Set(sel);
		runsHit.forEach((r) => r.cols.forEach((c) => all.add(c)));
		for (const c of all) if (c.group !== nm) edits.push({ start: c.start, end: c.openEnd, text: setAttr(c.open, 'data-m-group', nm) });
		if (!edits.length) return { error: '이미 한 그룹입니다' };
		return { edits, msg: '머리글 병합 — 그룹 「' + nm + '」 (이름은 그룹 칸 더블클릭으로 바꾸세요)', focus: sel[0].start };
	}
	if (op === 'split') {
		if (!runsHit.length) return { error: '고른 열은 그룹에 들어 있지 않습니다' };
		runsHit.forEach((r) => r.cols.forEach((c) => edits.push({ start: c.start, end: c.openEnd, text: setAttr(c.open, 'data-m-group', null) })));
		return { edits, msg: '머리글 병합 풀기', focus: runsHit[0].cols[0].start };
	}
	if (op === 'rename') {
		if (!runsHit.length) return { error: '그룹 칸이 아닙니다' };
		const nm = String(name || '').replace(/"/g, '').trim();
		if (!nm) return { error: '빈 이름은 넣을 수 없습니다' };
		runsHit.forEach((r) => r.cols.forEach((c) => edits.push({ start: c.start, end: c.openEnd, text: setAttr(c.open, 'data-m-group', nm) })));
		return { edits, msg: '그룹 이름 → ' + nm };
	}
	return null;
}

/* ── 옛 table 문법 → 단축 선언(§70) 변환 (2026-10-16) ──
   col 폭·숨김 → data-m-width/hide/mobilehide · th 글자·정렬·필터·전체선택 → data-m-label/sortable/filterable/checkall ·
   2줄 머리글의 그룹 칸 → data-m-group · td 의 class·data-m-* 는 그대로(단축 선언의 기본값과 같은 celltype="input"·readonly="true" 는 뺀다).
   옮길 자리가 없는 것(td·th 의 style 등)이 있으면 바꾸지 않고 알린다 — 조용히 잃지 않게 */
function toShorthand(text, gStart) {
	const gEnd = elementEnd(text, gStart);
	const tbl = findTag(text, gStart, gEnd, /<(table)\b/gi);
	if (!tbl) return { error: '이미 단축 선언입니다(table 이 없습니다)' };
	const cols = [], lost = [];
	const cg = findTag(text, tbl.start, tbl.end, /<(colgroup)\b/gi);
	if (cg) for (const c of children(text, cg.start)) if (c.tag === 'col') cols.push(c);
	const tb = findTag(text, tbl.start, tbl.end, /<(tbody)\b/gi);
	const tr = tb && children(text, tb.start).find((r) => r.tag === 'tr');
	const tds = tr ? children(text, tr.start).filter((c) => c.tag === 'td') : [];
	if (!tds.length) return { error: '본문 칸(tbody td)을 찾지 못했습니다' };
	const m = theadModel(text, gStart);
	const groupOf = {}, thOf = {};
	if (m) {
		headCols(m);
		m.rows.forEach((r) => r.cells.forEach((c) => { const id = attr(c.open, 'id') || ''; if (id.indexOf('H_') === 0) thOf[id.slice(2)] = c; }));
		if (m.rows.length === 2) m.rows[1].cells.forEach((leaf) => {
			const g = m.rows[0].cells.find((x) => spanAttr(x, 'rowspan') < 2 && leaf.s >= x.s && leaf.s < x.e);
			const id = attr(leaf.open, 'id') || '';
			if (g && id.indexOf('H_') === 0) groupOf[id.slice(2)] = g.text.slice(g.open.length, g.text.lastIndexOf('</')).replace(/<[^>]*>/g, '').trim();
		});
		if (m.rows.length > 2) return { error: '머리글이 3줄 이상이라 단축 선언으로 옮길 수 없습니다' };
	}
	const colOf = {};
	cols.forEach((c) => { colOf[attr(c.open, 'data-m-columnkey')] = c; });
	const q = (v) => '"' + String(v).replace(/"/g, '&quot;') + '"';
	const lines = [];
	for (const td of tds) {
		const key = attr(td.open, 'id');
		if (!key) { lost.push('id 없는 td'); continue; }
		const c = colOf[key], th = thOf[key];
		const a = ['data-m-col=' + q(key)];
		if (c) {
			if (attr(c.open, 'data-m-hide') === 'true') a.push('data-m-hide="true"');
			const w = /width\s*:\s*([^;"']+)/i.exec(attr(c.open, 'style') || '');
			if (w && !(attr(c.open, 'data-m-hide') === 'true' && /^0(px)?$/.test(w[1].trim()))) a.push('data-m-width=' + q(w[1].trim()));
			if (attr(c.open, 'data-m-mobilehide') === 'true') a.push('data-m-mobilehide="true"');
		}
		if (th) {
			const lbl = th.text.slice(th.open.length, th.text.lastIndexOf('</')).trim();
			if (/</.test(lbl)) lost.push(key + ' 제목의 HTML');
			if (lbl && lbl !== key) a.push('data-m-label=' + q(lbl.replace(/<[^>]*>/g, '').trim()));
			if (attr(th.open, 'data-m-sortable') === 'true') a.push('data-m-sortable="true"');
			if (attr(th.open, 'data-m-filterable') === 'true') { a.push('data-m-filterable="true"'); const fid = attr(th.open, 'data-m-filterableid'); if (fid && fid !== key) a.push('data-m-filterableid=' + q(fid)); }
			if (attr(th.open, 'data-m-celltype') === 'checkbox') a.push('data-m-checkall="true"');
			(th.open.match(/\s([\w:-]+)\s*=/g) || []).map((x) => x.trim().replace(/\s*=$/, '')).forEach((n) => {
				if (!/^(id|scope|rowspan|colspan|data-m-sortable|data-m-filterable|data-m-filterableid|data-m-celltype)$/i.test(n)) lost.push(key + ' 제목의 ' + n);
			});
		}
		if (groupOf[key]) a.push('data-m-group=' + q(groupOf[key]));
		const ct = attr(td.open, 'data-m-celltype');
		const isInput = !ct || ct === 'input';
		(td.open.match(/\s([\w:-]+)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/g) || []).forEach((raw) => {
			const n = raw.trim().replace(/\s*=[\s\S]*$/, '');
			const v = attr(td.open, n);
			if (n === 'id') return;
			if (n === 'data-m-celltype' && v === 'input') return;
			if (n === 'data-m-readonly' && v === 'true' && isInput) return;
			if (n === 'class' || n.indexOf('data-m-') === 0) { a.push(raw.trim()); return; }
			lost.push(key + ' 칸의 ' + n);
		});
		if (isInput && attr(td.open, 'data-m-readonly') == null) a.push('data-m-readonly="false"');   // table 문법은 미지정 = 편집 — 단축 선언 기본(읽기전용)과 다르다
		lines.push('<div ' + a.join(' ') + '></div>');
	}
	if (lost.length) return { error: '옮길 자리가 없는 것이 있어 바꾸지 않았습니다 — ' + lost.join(', ') };
	const ind = lineIndent(text, tbl.start) || '';
	return { edits: [{ start: tbl.start, end: tbl.end, text: lines.join('\n' + ind) }], msg: '그리드를 단축 선언(data-m-col)으로 바꿨습니다 — 열 ' + lines.length + '개', focus: gStart };
}

/* ── 본문 칸 가로 병합(2026-10-16) — 본문 틀 칸(단축 선언 div · table 의 tbody td)에 data-m-colspan="n" ── */
function bodyCells(text, gStart) {
	const sc = shortCols(text, gStart);
	if (sc.length) return sc;
	const gEnd = elementEnd(text, gStart);
	const tb = findTag(text, gStart, gEnd, /<(tbody)\b/gi);
	const tr = tb && children(text, tb.start).find((r) => r.tag === 'tr');
	return tr ? children(text, tr.start).filter((c) => c.tag === 'td').map((c) => Object.assign(c, { key: attr(c.open, 'id') })) : [];
}
function planBodyMerge(text, gStart, op, cells) {
	const bc = bodyCells(text, gStart);
	const short = shortCols(text, gStart).length > 0;
	const keys = new Set((cells || []).filter((c) => c.hr == null && c.key).map((c) => c.key));
	const idx = bc.map((c, i) => (keys.has(c.key) ? i : -1)).filter((i) => i >= 0);
	if (!idx.length) return { error: '본문 칸을 고르세요' };
	const edits = [];
	if (op === 'hmerge') {
		if (idx.length < 2) return { error: '병합할 본문 칸을 두 개 이상 고르세요 (Shift·Ctrl+클릭)' };
		/* 이미 병합된 칸이 덮는 자리는 화면에 칸이 없다 — 고른 범위를 그 덮임까지 넓혀 본다 */
		const lo = idx[0];
		let hi = idx[idx.length - 1];
		hi = hi + (parseInt(attr(bc[hi].open, 'data-m-colspan'), 10) || 1) - 1;
		for (let i = lo; i <= hi; i++) if (!keys.has(bc[i].key)) {
			const cover = bc.slice(lo, i).some((c, k) => lo + k + (parseInt(attr(c.open, 'data-m-colspan'), 10) || 1) - 1 >= i);
			if (!cover) return { error: '붙어 있는 칸만 병합할 수 있습니다' };
		}
		const first = bc[lo];
		const ct = attr(first.open, 'data-m-celltype');
		const ro = attr(first.open, 'data-m-readonly');
		if ((ct && ct !== 'input') || ro === 'false' || (!short && ro !== 'true')) return { error: '읽기전용 입력 칸(data-m-readonly="true")만 병합할 수 있습니다 — 편집 칸은 칸 좌표가 엇갈린다' };
		edits.push({ start: first.start, end: first.openEnd, text: setAttr(first.open, 'data-m-colspan', String(hi - lo + 1)) });
		for (let i = lo + 1; i <= hi; i++) if (attr(bc[i].open, 'data-m-colspan') != null) edits.push({ start: bc[i].start, end: bc[i].openEnd, text: setAttr(bc[i].open, 'data-m-colspan', null) });
		return { edits, msg: '본문 칸 병합 — 「' + first.key + '」 가 ' + (hi - lo + 1) + '칸 자리를 차지합니다(값은 ' + first.key + ' — 여러 값을 보이려면 displayfunction)', focus: first.start };
	}
	if (op === 'hsplit') {
		for (const i of idx) if (attr(bc[i].open, 'data-m-colspan') != null) edits.push({ start: bc[i].start, end: bc[i].openEnd, text: setAttr(bc[i].open, 'data-m-colspan', null) });
		if (!edits.length) return { error: '병합된 본문 칸이 아닙니다' };
		return { edits, msg: '본문 칸 병합 풀기' };
	}
	return null;
}

function planGrid(text, gStart, op, cells, name) {
	if (op === 'toShort') return toShorthand(text, gStart);
	if (op === 'width') {                                 // 열 폭(디자인뷰에서 경계를 끈 결과) — 단축 선언은 data-m-width, table 은 col style width
		const ws = name || {};
		const edits = [], done = [];
		for (const key of Object.keys(ws)) {
			const w = String(ws[key]).replace(/[^0-9.px%]/g, '');
			if (!/^[0-9.]+(px|%)$/.test(w)) continue;
			const p = gridParts(text, gStart, key);
			if (p.short) { edits.push({ start: p.short.start, end: p.short.openEnd, text: setAttr(p.short.open, 'data-m-width', w) }); done.push(key + '=' + w); }
			else if (p.col) {
				const st = attr(p.col.open, 'style') || '';
				const ns = /width\s*:/i.test(st) ? st.replace(/width\s*:\s*[^;]+/i, 'width:' + w) : (st ? st.replace(/;?\s*$/, ';') + 'width:' + w : 'width:' + w);
				edits.push({ start: p.col.start, end: p.col.openEnd, text: setAttr(p.col.open, 'style', ns) }); done.push(key + '=' + w);
			}
		}
		if (!edits.length) return { error: '바꿀 열 폭을 찾지 못했습니다' };
		return { edits, msg: '열 폭 → ' + done.join(', ') };
	}
	if (op === 'label') {                                 // 열 제목 바꾸기(빈 글자 허용) — 단축 선언은 data-m-label, table 은 th 글자
		const key = ((cells || []).find((c) => c.key) || {}).key;
		if (!key) return { error: '열 제목 칸을 고르세요' };
		const nm = String(name == null ? '' : name).replace(/[<>]/g, '').trim();
		const p = gridParts(text, gStart, key);
		if (p.short) return { edits: [{ start: p.short.start, end: p.short.openEnd, text: setAttr(p.short.open, 'data-m-label', nm.replace(/"/g, '&quot;')) }], msg: '열 제목 → ' + (nm || '(빈 머리글)') };
		if (p.th) { const s = p.th.openEnd, e = text.lastIndexOf('</', p.th.end - 1); return { edits: [{ start: s, end: e, text: nm }], msg: '열 제목 → ' + (nm || '(빈 머리글)') }; }
		return { error: '소스에서 열 「' + key + '」 제목을 찾지 못했습니다' };
	}
	if (op === 'hmerge' || op === 'hsplit') return planBodyMerge(text, gStart, op, cells);
	/* 단축 선언 그리드의 머리글 병합·풀기·그룹 이름 — data-m-group 으로 */
	if ((op === 'merge' || op === 'split' || op === 'rename') && !theadModel(text, gStart) && shortCols(text, gStart).length) return planShortHeader(text, gStart, op, cells, name);
	if (op === 'rename') {
		const h = (cells || []).find((c) => c.hr != null);
		const m = theadModel(text, gStart);
		const c = h && m && m.rows[h.hr] && m.rows[h.hr].cells[h.hc];
		if (!c) return { error: '그룹 칸을 찾지 못했습니다' };
		const nm = String(name || '').replace(/[<>]/g, '').trim();
		if (!nm) return { error: '빈 이름은 넣을 수 없습니다' };
		const s = c.start + c.open.length, e = c.start + c.text.lastIndexOf('</');
		return { edits: [{ start: s, end: e, text: nm }], msg: '그룹 이름 → ' + nm };
	}
	if (op === 'merge' || op === 'split') {
		let hc = (cells || []).filter((c) => c.hr != null);
		/* 본문 칸을 골랐으면 그 열들의 제목 칸으로 바꿔 읽는다(2026-10-16 「본문 칸 골라 머리글 병합 — 아무 반응 없다」) */
		if (!hc.length) {
			const m = theadModel(text, gStart);
			if (!m) return { error: '이 그리드는 머리글(thead)이 없는 단축 선언(data-m-col)입니다 — 머리글 병합은 table 문법 그리드에서 됩니다' };
			for (const c of cells || []) {
				if (!c.key) continue;
				m.rows.forEach((r, ri) => r.cells.forEach((x, ci) => { if (attr(x.open, 'id') === 'H_' + c.key) hc.push({ hr: ri, hc: ci, key: c.key }); }));
			}
			if (op === 'split') {
				/* 본문 칸 → 그 열을 품은 그룹 칸 */
				if (m.rows.length < 2) return { error: '병합된 머리글(그룹 칸)이 없습니다' };
				headCols(m);
				const gs = new Set();
				hc.filter((h) => h.hr === 1).forEach((h) => { const leaf = m.rows[1].cells[h.hc]; m.rows[0].cells.forEach((g, gi) => { if (spanAttr(g, 'rowspan') < 2 && leaf.s >= g.s && leaf.s < g.e) gs.add(gi); }); });
				hc = [...gs].map((gi) => ({ hr: 0, hc: gi }));
			}
			if (!hc.length) return { error: op === 'merge' ? '고른 칸의 열 제목(th id="H_키")을 소스에서 찾지 못했습니다' : '고른 열은 그룹에 들어 있지 않습니다' };
		}
		return planHeader(text, gStart, op, hc);
	}
	const keys = (cells || []).map((c) => c.key).filter(Boolean);
	if (!keys.length) return { error: '열(제목이 있는 칸이나 본문 칸)을 고르세요 — 그룹 머리글 칸은 열이 아닙니다' };
	const parts = keys.map((k) => Object.assign({ key: k }, gridParts(text, gStart, k)));
	for (const p of parts) {
		if (!p.th && !p.td && !p.col && !p.short) return { error: '소스에서 열 「' + p.key + '」 를 찾지 못했습니다' };
		if (!p.td && p.short) p.td = p.short;           // 단축 선언은 그 div 가 td 몫(속성이 td 로 넘어간다)
	}
	const edits = [];
	if (op === 'colmerge') {
		const on = !parts.every((p) => p.td && attr(p.td.open, 'data-m-colmerge') === 'true');
		for (const p of parts) if (p.td) edits.push({ start: p.td.start, end: p.td.openEnd, text: setAttr(p.td.open, 'data-m-colmerge', on ? 'true' : null) });
		return { edits, msg: '같은 값 세로 병합 ' + (on ? '켬' : '끔') + (on ? ' — 읽기전용(data-m-readonly="true") input 열에서만 동작합니다' : ''), focus: (parts[0].td || parts[0].th).start };
	}
	if (op === 'colL' || op === 'colR') {
		const base = op === 'colL' ? parts[0] : parts[parts.length - 1];
		const where = op === 'colL' ? 'before' : 'after';
		const nk = newKey(text, gStart);
		if (base.short) {
			/* 그룹 안(양옆이 같은 그룹)에 넣으면 새 열도 그 그룹에 든다 */
			const sc = shortCols(text, gStart), bi = sc.findIndex((c) => c.start === base.short.start);
			const nb = sc[bi + (where === 'before' ? -1 : 1)];
			const grp = sc[bi] && sc[bi].group && nb && nb.group === sc[bi].group ? ' data-m-group="' + sc[bi].group + '"' : '';
			edits.push(insertNear(text, base.short, where, '<div data-m-col="' + nk + '" data-m-width="100px" data-m-label="새 열"' + grp + '></div>'));
			return { edits, msg: '열 넣기 — ' + nk + ' (키·제목은 소스에서 바꾸세요)', focus: base.short.start };
		}
		if (base.col) edits.push(insertNear(text, base.col, where, '<col style="width:100px" data-m-columnkey="' + nk + '">'));
		/* 2줄 머리글 — 묶이지 않은 열 옆이면 새 th 도 두 줄에 걸치고, 그룹 안 열 옆이면 그 그룹 colspan 을 하나 늘린다 */
		let rs = '';
		const hm = base.th ? theadModel(text, gStart) : null;
		if (hm && hm.rows.length === 2) {
			headCols(hm);
			if (spanAttr(base.th, 'rowspan') >= 2) rs = ' rowspan="2"';
			else {
				const leaf = hm.rows[1].cells.find((c) => c.start === base.th.start);
				const g = leaf && hm.rows[0].cells.find((c) => spanAttr(c, 'rowspan') < 2 && leaf.s >= c.s && leaf.s < c.e);
				if (g) edits.push({ start: g.start, end: g.start + g.open.length, text: setAttr(g.open, 'colspan', String(spanAttr(g, 'colspan') + 1)) });
			}
		}
		if (base.th) edits.push(insertNear(text, base.th, where, '<th id="H_' + nk + '"' + rs + '>새 열</th>'));
		if (base.td) edits.push(insertNear(text, base.td, where, '<td id="' + nk + '" data-m-celltype="input"></td>'));
		return { edits, msg: '열 넣기 — ' + nk + ' (키·제목은 소스에서 바꾸세요)', focus: (base.th || base.td || base.col).start };
	}
	if (op === 'delCol') {
		for (const p of parts) for (const el of [p.col, p.th, p.td]) if (el) { const d = deleteRangeFor(text, el.start); edits.push({ start: d.start, end: d.end, text: '' }); }
		/* 2줄 머리글 — 그룹 안 열을 지우면 그 그룹 colspan 을 줄인다(다 지워지면 그룹째) */
		const hm = theadModel(text, gStart);
		if (hm && hm.rows.length === 2) {
			headCols(hm);
			const cut = new Map();
			for (const p of parts) {
				const leaf = p.th && hm.rows[1].cells.find((c) => c.start === p.th.start);
				const g = leaf && hm.rows[0].cells.find((c) => spanAttr(c, 'rowspan') < 2 && leaf.s >= c.s && leaf.s < c.e);
				if (g) cut.set(g, (cut.get(g) || 0) + 1);
			}
			for (const [g, n] of cut) {
				const left = spanAttr(g, 'colspan') - n;
				if (left > 0) edits.push({ start: g.start, end: g.start + g.open.length, text: setAttr(g.open, 'colspan', left > 1 ? String(left) : null) });
				else { const d = deleteRangeFor(text, g.start); edits.push({ start: d.start, end: d.end, text: '' }); }
			}
		}
		return { edits, msg: parts.length + '열 지우기' };
	}
	if (op === 'moveL' || op === 'moveR') {
		if (parts.length !== 1) return { error: '옮길 열을 하나만 고르세요' };
		const dir = op === 'moveL' ? -1 : 1;
		const p = parts[0];
		let any = false;
		for (const el of [p.col, p.th, p.td]) { if (!el) continue; const ps = parentStartOf(text, gStart, el); if (ps != null && swapWithSibling(text, el, ps, dir, edits)) any = true; }
		if (!any) return { error: '더 옮길 곳이 없습니다' };
		return { edits, msg: '열 ' + (dir < 0 ? '왼쪽' : '오른쪽') + '으로', focus: (p.th || p.td || p.col).start };
	}
	return { error: '그리드에서 할 수 없는 칸 편집입니다: ' + op };
}

function plan(text, ownerStart, kind, op, cells, name) {
	return kind === 'grid' ? planGrid(text, ownerStart, op, cells, name) : planForm(text, ownerStart, op, cells);
}

function cellAt(text, ownerStart, kind, cell) {
	if (kind === 'grid') {
		if (cell.hr != null) { const m = theadModel(text, ownerStart); const c = m && m.rows[cell.hr] && m.rows[cell.hr].cells[cell.hc]; if (c) return c.start; }
		if (!cell.key) return -1;
		const p = gridParts(text, ownerStart, cell.key); const el = (cell.hr != null ? p.th : p.td) || p.th || p.td || p.short || p.col; return el ? el.start : -1;
	}
	const row = formRows(text, ownerStart)[cell.r];
	const c = row ? rowCells(text, row)[cell.c] : null;
	return c ? c.start : -1;
}

module.exports = { plan, cellAt, formRows, rowCells, children, setAttr };

};
__mods["insertOps"] = function (module, exports, require) {
/*
 * insertOps.js — 컴포넌트 삽입 실행 (vscode 의존) — 팔레트 드롭(디자인뷰·Outline·골격)과 더블클릭 삽입이 공유
 * ==========================================================================
 *   init(store)                                  카탈로그(컴포넌트 cls·표기)를 쓰기 위해
 *   insertComponent(doc, type, off, where)       off 엘리먼트 기준 before/after/inside 에 골격 삽입 → 커서를 새 컴포넌트로
 *   insertAtCursor(type)                         활성 화면 문서의 커서 위치 컴포넌트 기준(칸·컨테이너면 안, 아니면 뒤)
 * 계산은 insertModel(순수) 이 한다. 저장하지 않는다 — 편집기 버퍼만(디자인뷰가 바로 다시 그린다).
 */
const vscode = require('vscode');
const model = require('./model');
const { snippetFor, buildInsert, elementEnd, deleteRangeFor, dedentLines, renameDuplicateIds } = require('./insertModel');
const { nodeAt } = require('./attrEdit');

let _store = null;
const isScreenDoc = (doc) => doc && doc.uri.scheme === 'file' && /\.(html|jsp)$/i.test(doc.fileName);

/* 안에 넣을 수 있는 것 — 칸·폼·위젯·탭·td */
const CONTAINER_TYPES = new Set(['form', 'widget', 'tab', 'td', 'tbody', 'mdi']);
function isContainer(node) {
	if (!node) return false;
	if (node.kind === 'part') return true;
	return CONTAINER_TYPES.has(String(node.type || '').toLowerCase());
}

function init(store) { _store = store; }

async function insertComponent(doc, type, off, where) {
	if (!doc || !type) return false;
	const text = doc.getText();
	if (off == null || off < 0 || off >= text.length) return false;
	const comp = (_store && _store.ready) ? model.componentByType(_store.index, type) : null;
	const lines = snippetFor(type, comp ? comp.def : null, text);
	const ins = buildInsert(text, off, where, lines);
	const we = new vscode.WorkspaceEdit();
	we.insert(doc.uri, doc.positionAt(ins.pos), ins.text);
	const ok = await vscode.workspace.applyEdit(we);
	if (!ok) return false;
	/* 커서를 새 컴포넌트의 여는 태그로 — 선택 동기화 허브가 속성 뷰·Outline·디자인뷰를 따라오게 한다 */
	const lead = ins.text.length - ins.text.replace(/^\s+/, '').length;
	const s = ins.pos + lead;
	const editor = vscode.window.visibleTextEditors.find((x) => x.document === doc)
		|| await vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.One, preserveFocus: true });
	const pos = doc.positionAt(s + 1);
	editor.selection = new vscode.Selection(pos, pos);
	editor.revealRange(new vscode.Range(pos, doc.positionAt(ins.pos + ins.text.length)), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
	return true;
}

async function insertAtCursor(type) {
	const ed = vscode.window.activeTextEditor
		|| vscode.window.visibleTextEditors.find((x) => isScreenDoc(x.document));
	if (!ed || !isScreenDoc(ed.document)) {
		vscode.window.showInformationMessage('MOCA 팔레트: 화면 HTML 편집기에 커서를 두고 더블클릭하거나, 디자인뷰·Outline 에 끌어다 놓으세요.');
		return false;
	}
	const doc = ed.document;
	const text = doc.getText();
	const cur = doc.offsetAt(ed.selection.active);
	const node = nodeAt(text, cur);
	if (node) return insertComponent(doc, type, node.openStart, isContainer(node) ? 'inside' : 'after');
	/* 컴포넌트 밖 — 커서 줄 앞에 그 줄 들여쓰기로 */
	const ls = text.lastIndexOf('\n', cur - 1) + 1;
	const ind = (/^[ \t]*/.exec(text.slice(ls, cur + 200)) || [''])[0];
	const comp = (_store && _store.ready) ? model.componentByType(_store.index, type) : null;
	const lines = snippetFor(type, comp ? comp.def : null, text);
	const body = lines.map((l) => ind + l).join('\n') + '\n';
	const we = new vscode.WorkspaceEdit();
	we.insert(doc.uri, doc.positionAt(ls), body);
	const ok = await vscode.workspace.applyEdit(we);
	if (ok) { const p = doc.positionAt(ls + ind.length + 1); ed.selection = new vscode.Selection(p, p); }
	return ok;
}

/** off 엘리먼트의 소스 조각(여는 태그 ~ 닫는 태그) — 복사·잘라내기용 */
function elementSource(text, off) {
	if (off == null || off < 0 || off >= text.length || text[off] !== '<') return '';
	return text.slice(off, elementEnd(text, off));
}

/** off 엘리먼트 삭제(자기 줄이면 줄째) — 잘라내기·Delete */
async function deleteElement(doc, off) {
	const text = doc.getText();
	if (!elementSource(text, off)) return false;
	const r = deleteRangeFor(text, off);
	const we = new vscode.WorkspaceEdit();
	we.delete(doc.uri, new vscode.Range(doc.positionAt(r.start), doc.positionAt(r.end)));
	return vscode.workspace.applyEdit(we);
}

/** 조각 붙여넣기 — 들여쓰기 정규화 + 문서와 겹치는 id 번호 변경 + 드롭과 같은 자리 규칙 */
async function pasteFragment(doc, off, where, fragment) {
	const text = doc.getText();
	const lines = dedentLines(renameDuplicateIds(text, fragment));
	if (!lines.length) return false;
	const ins = buildInsert(text, off, where, lines);
	const we = new vscode.WorkspaceEdit();
	we.insert(doc.uri, doc.positionAt(ins.pos), ins.text);
	const ok = await vscode.workspace.applyEdit(we);
	if (!ok) return false;
	const lead = ins.text.length - ins.text.replace(/^\s+/, '').length;
	const editor = vscode.window.visibleTextEditors.find((x) => x.document === doc);
	if (editor) {
		const pos = doc.positionAt(ins.pos + lead + 1);
		editor.selection = new vscode.Selection(pos, pos);
		editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
	}
	return true;
}

/* ── 형제 찾기 — 위로·아래로(2026-10-16, WebSquare 디자이너와 같은 편집) ──
   off 앞쪽을 훑어 부모 여는 태그를 찾고(스택), 부모 안의 바로 아래 엘리먼트들을 elementEnd 로 차례로 건넌다.
   script·style·주석 안의 '<' 는 태그로 보지 않는다. 못 찾으면 null */
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
function skipRaw(text, i) {
	if (text.startsWith('<!--', i)) { const e = text.indexOf('-->', i + 4); return e < 0 ? text.length : e + 3; }
	const m = /^<(script|style)\b/i.exec(text.slice(i, i + 8));
	if (m) { const e = text.toLowerCase().indexOf('</' + m[1].toLowerCase(), i); const g = e < 0 ? -1 : text.indexOf('>', e); return g < 0 ? text.length : g + 1; }
	return -1;
}
function parentOpenOf(text, off) {
	const stack = [];
	let i = 0;
	while (i < off) {
		const lt = text.indexOf('<', i);
		if (lt < 0 || lt >= off) break;
		const raw = skipRaw(text, lt);
		if (raw >= 0) { i = raw; continue; }
		const gt = text.indexOf('>', lt);
		if (gt < 0) break;
		const tag = text.slice(lt, gt + 1);
		const m = /^<\/?([A-Za-z][\w:-]*)/.exec(tag);
		if (m) {
			const name = m[1].toLowerCase();
			if (tag[1] === '/') { for (let k = stack.length - 1; k >= 0; k--) if (stack[k].name === name) { stack.length = k; break; } }
			else if (!VOID_TAGS.has(name) && !/\/>$/.test(tag) && name !== '!doctype') stack.push({ name, start: lt, end: gt + 1 });
		}
		i = gt + 1;
	}
	return stack.length ? stack[stack.length - 1] : null;
}
function siblingsOf(text, off) {
	const p = parentOpenOf(text, off);
	if (!p) return null;
	const pEnd = elementEnd(text, p.start);
	const list = [];
	let i = p.end;
	while (i < pEnd) {
		const lt = text.indexOf('<', i);
		if (lt < 0 || lt >= pEnd) break;
		if (text.startsWith('<!--', lt)) { i = skipRaw(text, lt); continue; }
		if (text[lt + 1] === '/') break;                   // 부모의 닫는 태그
		const e = elementEnd(text, lt);
		if (!(e > lt)) break;
		list.push({ start: lt, end: e });
		i = e;
	}
	return list;
}

/** off 엘리먼트를 앞(dir=-1)·뒤(dir=1) 형제와 자리 바꿈 — 한 번의 편집(undo 한 번에 되돌아간다) */
async function moveElement(doc, off, dir) {
	const text = doc.getText();
	const sibs = siblingsOf(text, off);
	const k = sibs ? sibs.findIndex((s) => s.start === off) : -1;
	const j = k + (dir < 0 ? -1 : 1);
	if (k < 0 || j < 0 || j >= sibs.length) return false;
	const a = sibs[Math.min(k, j)], b = sibs[Math.max(k, j)];
	/* a 와 b 의 원문을 맞바꾼다 — 사이 공백·들여쓰기는 그대로 두므로 줄 모양이 유지된다 */
	const we = new vscode.WorkspaceEdit();
	we.replace(doc.uri, new vscode.Range(doc.positionAt(b.start), doc.positionAt(b.end)), text.slice(a.start, a.end));
	we.replace(doc.uri, new vscode.Range(doc.positionAt(a.start), doc.positionAt(a.end)), text.slice(b.start, b.end));
	const ok = await vscode.workspace.applyEdit(we);
	if (!ok) return false;
	/* 옮긴 엘리먼트로 커서를 — 앞으로 갔으면 a 자리, 뒤로 갔으면 b 자리(길이 차이만큼 보정) */
	const newStart = dir < 0 ? a.start : b.start + ((b.end - b.start) - (a.end - a.start));
	const ed = vscode.window.visibleTextEditors.find((x) => x.document === doc);
	if (ed) { const pos = doc.positionAt(newStart + 1); ed.selection = new vscode.Selection(pos, pos); }
	return true;
}

/** off 엘리먼트 복제 — 바로 뒤에, 겹치는 id 는 번호를 바꿔 */
async function duplicateElement(doc, off) {
	const frag = elementSource(doc.getText(), off);
	if (!frag) return false;
	return pasteFragment(doc, off, 'after', frag);
}

module.exports = { init, insertComponent, insertAtCursor, isContainer, elementSource, deleteElement, pasteFragment, moveElement, duplicateElement, siblingsOf };

};
__mods["outlineView"] = function (module, exports, require) {
/*
 * outlineView.js — 탐색기 사이드바 「MOCA Outline」 트리 뷰
 * ==========================================================================
 * 내장 Outline 뷰는 활성 "편집기"를 따라가서, 레이아웃 미리보기(웹뷰)를 클릭하면
 * 비어 버린다(플랫폼 동작). 이 뷰는 마지막 화면 문서를 계속 들고 있어서
 * 미리보기에 포커스가 있어도 MOCA 컴포넌트 트리가 사라지지 않는다.
 * 트리 원본은 아웃라인과 동일한 structure.js(outline.getTree) — 결과가 항상 같다.
 */
const vscode = require('vscode');
const path = require('path');
const outline = require('./outline');

const isScreenDoc = (doc) => doc && doc.uri.scheme === 'file' && /\.(html|jsp)$/i.test(doc.fileName);

/* 타입 → 아이콘(ThemeIcon) — outline.js 의 SymbolKind 매핑과 같은 취지 */
const ICON = {
	layout: 'symbol-namespace', frame: 'symbol-module', grid: 'symbol-array', form: 'symbol-struct',
	widget: 'symbol-interface', tab: 'symbol-enum', mdi: 'symbol-class', buttongroup: 'symbol-event',
	combo: 'symbol-enum-member', searchcombo: 'symbol-enum-member', fileupload: 'symbol-file'
};

class MocaOutlineTree {
	constructor() {
		this._em = new vscode.EventEmitter();
		this.onDidChangeTreeData = this._em.event;
		this.doc = null;
		this._wraps = new WeakMap();    // node → 래퍼 (reveal 이 요소 동일성을 요구한다)
		this._parents = new WeakMap();  // node → 부모 node (getParent 용)
		this._lastTree = null;
	}

	setDoc(doc) {
		if (doc === this.doc) return;
		this.doc = doc;
		vscode.commands.executeCommand('setContext', 'moca.hasScreenDoc', !!doc);
		this._em.fire();
	}

	refresh() { this._em.fire(); }

	/* outline.getTree 는 문서 버전별로 캐시돼 같은 버전이면 노드 객체가 안정적이다 */
	_tree() {
		const tree = outline.getTree(this.doc);
		if (tree !== this._lastTree) {
			this._lastTree = tree;
			const walk = (n, p) => { this._parents.set(n, p); n.children.forEach(c => walk(c, n)); };
			tree.roots.forEach(r => walk(r, null));
		}
		return tree;
	}

	_wrap(node) {
		let w = this._wraps.get(node);
		if (!w) { w = { node }; this._wraps.set(node, w); }
		return w;
	}

	getChildren(item) {
		if (!this.doc) return [];
		if (item) return item.node.children.map(n => this._wrap(n));
		return this._tree().roots.map(n => this._wrap(n));
	}

	/* TreeView.reveal 필수 구현 */
	getParent(item) {
		if (this.doc) this._tree();
		const p = this._parents.get(item.node);
		return p ? this._wrap(p) : null;
	}

	/** 문서 offset 을 감싸는 가장 깊은 노드 (미리보기 칸 클릭 → 트리 동기화) */
	nodeAt(offset) {
		if (!this.doc) return null;
		const find = (nodes) => {
			for (const n of nodes) {
				if (offset >= n.openStart && offset < (n.end == null ? n.openEnd : n.end)) {
					return find(n.children) || n;
				}
			}
			return null;
		};
		return find(this._tree().roots);
	}

	getTreeItem(item) {
		const n = item.node;
		const isPart = n.kind === 'part';
		/* 칸을 겸하는 컴포넌트(data-m-layout-part 와 data-m-type 을 같은 div 에)는 칸 번호를 앞에 붙인다 —
		   「칸 2.1 · grid#grd_job」. 안 붙이면 레이아웃 아래가 「그리드 + 칸」으로 보여 칸 수가 헷갈렸다(2026-10-16). 루트는 빼고 */
		const partTag = !isPart && n.part != null && n.part !== '' && n.part !== 'root' ? '칸 ' + n.part + ' · ' : '';
		const label = isPart ? '칸 ' + (n.part || '') : partTag + n.type + (n.id ? '#' + n.id : '');
		const t = new vscode.TreeItem(label, n.children.length
			? vscode.TreeItemCollapsibleState.Expanded
			: vscode.TreeItemCollapsibleState.None);
		t.description = isPart ? '' : (n.detail || '');
		t.iconPath = new vscode.ThemeIcon(isPart ? 'symbol-key' : (ICON[String(n.type).toLowerCase()] || 'symbol-field'));
		t.command = {
			command: 'moca.revealInSource',
			title: '소스로 이동',
			arguments: [this.doc.uri.toString(), n.openStart, n.openEnd]
		};
		return t;
	}
}

let _provider = null;
let _view = null;

/** 미리보기 칸 클릭 → 「MOCA Outline」 뷰에서도 그 노드를 선택·펼침 (layoutPreview 가 호출) */
async function revealAt(doc, offset) {
	if (!_provider || !_view) return;
	_provider.setDoc(doc);
	/* ★ 뷰가 보여주는 트리가 문서의 현재 버전과 다르면(방금 편집돼 300ms 뒤 refresh 예정) reveal 하지 않는다.
	   그 상태에서 새 트리의 노드를 reveal 하면 트리뷰가 아직 없는 요소를 펼치려다 VS Code 창(렌더러)이 수십 초
	   멈춘다 — 미리보기 텍스트 편집(applyEdit 직후 reveal)에서 실제로 났다(2026-09-10). 갱신은 타이머가 한다. */
	if (outline.getTree(doc) !== _provider._lastTree) return;
	const node = _provider.nodeAt(offset);
	if (!node) return;
	try { await _view.reveal(_provider._wrap(node), { select: true, expand: true, focus: false }); }
	catch (e) { /* 뷰가 접혀 있는 등 reveal 불가 상태 — 조용히 무시 */ }
}

/* ── 팔레트 드롭 — 노드에 놓으면 컨테이너(칸·form·widget·tab·td)는 그 안 마지막 자식으로, 아니면 바로 뒤에 ──
   드래그 데이터는 팔레트 웹뷰가 application/vnd.moca.component(타입) 와 text/plain("moca:타입") 둘 다 싣는다 —
   VS Code 가 웹뷰 → 트리 드롭에서 어느 mime 을 넘겨주든 읽을 수 있게. */
function dndController(provider) {
	const insertOps = require('./insertOps');
	return {
		dropMimeTypes: ['application/vnd.moca.component', 'text/plain'],
		dragMimeTypes: [],
		async handleDrop(target, dataTransfer) {
			let type = null;
			const a = dataTransfer.get('application/vnd.moca.component');
			if (a) type = (await a.asString()).trim();
			if (!type) {
				const p = dataTransfer.get('text/plain');
				if (p) { const s = (await p.asString()).trim(); if (s.startsWith('moca:')) type = s.slice(5); }
			}
			if (!type || !provider.doc) return;
			const node = target ? target.node : null;
			if (!node) {                                        // 빈 자리(루트) — 마지막 루트 뒤
				const roots = outline.getTree(provider.doc).roots;
				if (roots.length) await insertOps.insertComponent(provider.doc, type, roots[roots.length - 1].openStart, 'after');
				return;
			}
			await insertOps.insertComponent(provider.doc, type, node.openStart, insertOps.isContainer(node) ? 'inside' : 'after');
		},
		handleDrag() { /* 트리에서 끌어내기는 없다 */ }
	};
}

function activate(context) {
	const provider = new MocaOutlineTree();
	const view = vscode.window.createTreeView('mocaOutline', { treeDataProvider: provider, showCollapseAll: true, dragAndDropController: dndController(provider) });
	_provider = provider;
	_view = view;

	let timer = null;
	context.subscriptions.push(
		view,
		vscode.commands.registerCommand('moca.revealInSource', async (uriStr, start, end) => {
			const doc = vscode.workspace.textDocuments.find(d => d.uri.toString() === uriStr)
				|| await vscode.workspace.openTextDocument(vscode.Uri.parse(uriStr));
			const range = new vscode.Range(doc.positionAt(start), doc.positionAt(end));
			const visible = vscode.window.visibleTextEditors.find(e => e.document === doc);
			const ed = visible || await vscode.window.showTextDocument(doc, { preserveFocus: false });
			ed.selection = new vscode.Selection(range.start, range.end);
			ed.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
		}),
		/* 활성 편집기가 화면 문서면 그걸 보여주고, 웹뷰 등으로 넘어가 편집기가 없어져도 마지막 문서를 유지 */
		vscode.window.onDidChangeActiveTextEditor((ed) => {
			if (ed && isScreenDoc(ed.document)) provider.setDoc(ed.document);
		}),
		vscode.workspace.onDidChangeTextDocument((e) => {
			if (e.document !== provider.doc) return;
			clearTimeout(timer);
			timer = setTimeout(() => provider.refresh(), 300);
		}),
		vscode.workspace.onDidCloseTextDocument((doc) => {
			if (doc === provider.doc) provider.setDoc(null);
		})
	);

	const active = vscode.window.activeTextEditor;
	if (active && isScreenDoc(active.document)) provider.setDoc(active.document);
}

module.exports = { activate, revealAt };

};
__mods["viewStyle"] = function (module, exports, require) {
/*
 * viewStyle.js — MOCA 뷰(속성·데이터셋·트랜잭션·팔레트) 공통 스타일 — 2026-09-11 UI 표준
 * ==========================================================================
 * 네 뷰가 같은 문법으로 보이게 한 벌로 둔다. 각 뷰의 html() 이 <style> 첫머리에 CSS 를 넣고, 뷰 고유 규칙만 뒤에 덧붙인다.
 *
 *  · 글자 크기 세 층 — 값·입력·버튼 12px / 라벨·표 머리 11px / 설명·상태 10.5px 흐림(.hint). 설명이 라벨과 같은 크기면 라벨처럼 읽힌다.
 *  · 문구 — 화면 문구는 한글 풀네임(아이디·컬럼 아이디·데이터 타입·기본값·필수 …), 코드 식별자(속성명·id 값·타입 값)만 영문 고정폭(.mono).
 *  · 색 — 배경색·색 테두리·왼쪽 색 띠를 쓰지 않는다. 박스(.box)는 얇은 한 가지 선과 여백으로만 나누고, 색은 선택(파란 띠)에만.
 *  · 라벨은 라벨(글자만), 버튼은 버튼(테두리 있는 모양). 입력칸에 「예: …」 안내를 두지 않는다 — 값이 없으면 빈 칸.
 *  · 표(.sheet) — 스프레드시트 문법: 칸 자체가 입력, 머리행 고정, 맨 앞 ✕(행 삭제), 행 번호(클릭 = 행 선택 · 끌기 = 순서), 왼쪽 위 모서리 = 전체 선택.
 */
const CSS = `
	:root {
	/* ── 팝업 표준색 — 떠 있는 것은 **밝게**, 뒤는 **확실히 어둡게**. 팝업마다 색을 따로 정하지 않는다(2026-09-17 표준) ── */
	--m-pop-bg: #34373d;                          /* 본문(#1e1e1e)·패널(#252526)보다 한 단 밝다 — 떠 있음이 색으로 보인다 */
	--m-pop-bd: #6a707b;                          /* 테두리도 또렷하게 */
	--m-pop-sd: 0 18px 50px rgba(0,0,0,.75);      /* 그림자로 높이를 준다 */
	--m-pop-in: #212327;                          /* 팝업 안 입력칸 — 팝업보다 어두워야 칸으로 보인다 */
	--m-scrim: rgba(0,0,0,.74);                   /* 딤은 팝업과 헷갈리지 않을 만큼 어둡게 */
	}
	body { font-family: var(--vscode-font-family); font-size: 12px; color: var(--vscode-foreground); margin: 0; padding: 8px 10px; line-height: 1.45; }
	[hidden] { display: none !important; }
	.mono { font-family: var(--vscode-editor-font-family, Consolas, "D2Coding", monospace); }
	.k { font-size: 11px; opacity: .8; }
	.hint { font-size: 10.5px; opacity: .55; line-height: 1.5; }
	.hint kbd { font-family: var(--vscode-editor-font-family, Consolas, monospace); font-size: 9.5px; border: 1px solid currentColor; border-radius: 3px; padding: 0 3px; opacity: .9; }
	.empty { opacity: .65; padding: 12px 2px; line-height: 1.6; }
	button { font-family: inherit; font-size: 12px; height: 24px; padding: 0 10px; border-radius: 3px; cursor: pointer; white-space: nowrap;
		background: var(--vscode-button-secondaryBackground, rgba(128,128,128,.25)); color: var(--vscode-button-secondaryForeground, inherit);
		border: 1px solid var(--vscode-widget-border, rgba(128,128,128,.35)); }
	button:hover { background: var(--vscode-button-secondaryHoverBackground, rgba(128,128,128,.4)); }
	button.pri { background: var(--vscode-button-background); color: var(--vscode-button-foreground); border-color: transparent; }
	button.pri:hover { background: var(--vscode-button-hoverBackground); }
	button.sm { height: 20px; font-size: 11px; padding: 0 7px; }
	button.ic { padding: 0 5px; min-width: 22px; opacity: .75; background: transparent; border-color: transparent; }
	button.ic:hover { opacity: 1; background: rgba(128,128,128,.25); }
	button.ic.danger:hover { color: var(--vscode-errorForeground); }
	button:disabled { opacity: .45; cursor: default; }
	input, select, textarea { box-sizing: border-box; width: 100%; font-family: inherit; font-size: 12px; padding: 2px 6px; height: 24px;
		background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border, transparent); border-radius: 3px; outline: none; }
	input:focus, select:focus, textarea:focus { border-color: var(--vscode-focusBorder); }
	input[type=checkbox] { width: auto; height: auto; margin: 0; vertical-align: middle; }
	select option { background: var(--vscode-dropdown-background, #252526); color: var(--vscode-dropdown-foreground, #ccc); }
	.row1 { display: flex; align-items: center; gap: 8px; margin: 8px 0; }
	.row1 .k { flex: 0 0 auto; }
	.row1 .grow { flex: 1; min-width: 0; }
	.box { border: 1px solid var(--vscode-widget-border, rgba(128,128,128,.35)); border-radius: 4px; overflow: hidden; margin: 8px 0; }
	.box-h { display: flex; align-items: center; gap: 8px; padding: 5px 10px; border-bottom: 1px solid var(--vscode-widget-border, rgba(128,128,128,.35));
		font-size: 11px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; background: color-mix(in srgb, var(--vscode-foreground) 5%, transparent); }
	.box-h .n { font-family: var(--vscode-editor-font-family, Consolas, monospace); font-weight: 500; font-size: 10.5px; opacity: .7; text-transform: none; letter-spacing: 0; }
	.box-h .sp { flex: 1; }
	.box-h .st { font-size: 10.5px; font-weight: 400; text-transform: none; letter-spacing: 0; opacity: .7; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.box-h .st.ok { color: var(--vscode-charts-green, #7cc48f); opacity: .9; }
	.box-b { padding: 8px 10px; }
	.note { padding: 6px 10px; font-size: 11px; opacity: .8; line-height: 1.5; border-bottom: 1px solid var(--vscode-widget-border, rgba(128,128,128,.35)); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
	/* 표(스프레드시트) */
	.sheet { overflow: auto; max-height: 62vh; }
	.sheet table { border-collapse: separate; border-spacing: 0; width: 100%; min-width: 440px; font-size: 12px; }
	.sheet th { position: sticky; top: 0; z-index: 1; text-align: left; font-weight: 500; font-size: 11px; opacity: .85; padding: 4px 8px; white-space: nowrap;
		background: var(--vscode-sideBar-background, #252526); border-bottom: 1px solid var(--vscode-widget-border, rgba(128,128,128,.35)); border-right: 1px solid color-mix(in srgb, var(--vscode-widget-border, rgba(128,128,128,.35)) 55%, transparent); }
	.sheet th:last-child, .sheet td:last-child { border-right: none; }
	.sheet th.c, .sheet td.c { text-align: center; }
	.sheet td { padding: 0; height: 26px; border-bottom: 1px solid color-mix(in srgb, var(--vscode-widget-border, rgba(128,128,128,.35)) 55%, transparent);
		border-right: 1px solid color-mix(in srgb, var(--vscode-widget-border, rgba(128,128,128,.35)) 55%, transparent); vertical-align: middle; }
	.sheet td.x { width: 22px; text-align: center; opacity: .5; cursor: pointer; background: rgba(128,128,128,.07); font-size: 11px; user-select: none; }
	.sheet td.x:hover { opacity: 1; color: var(--vscode-errorForeground); }
	.sheet th.corner, .sheet td.num { width: 26px; text-align: center; font-size: 11px; opacity: .65; background: rgba(128,128,128,.07); cursor: pointer; user-select: none; outline: none; }
	.sheet th.corner { font-size: 10px; padding: 4px 0; }
	.sheet th.corner:hover, .sheet td.num:hover { opacity: 1; }
	.sheet th.corner.on, .sheet td.num.on { background: var(--vscode-list-activeSelectionBackground); color: var(--vscode-list-activeSelectionForeground); opacity: 1; }
	.sheet td.num[draggable=true] { cursor: grab; }
	.sheet tr.sel td { background: color-mix(in srgb, var(--vscode-list-activeSelectionBackground) 45%, transparent); }
	.sheet tr.drop-before td { box-shadow: inset 0 2px 0 var(--vscode-focusBorder); }
	.sheet tr.drop-after td { box-shadow: inset 0 -2px 0 var(--vscode-focusBorder); }
	.sheet td .cell { display: block; width: 100%; height: 26px; box-sizing: border-box; padding: 0 8px; margin: 0; background: transparent; color: inherit;
		font: inherit; border: 1px solid transparent; border-radius: 0; outline: none; }
	.sheet td .cell.mono { font-family: var(--vscode-editor-font-family, Consolas, monospace); font-weight: 600; }
	.sheet td .cell:hover { border-color: color-mix(in srgb, var(--vscode-foreground) 28%, transparent); }
	.sheet td .cell:focus { border-color: var(--vscode-focusBorder); background: var(--vscode-input-background); }
	.sheet td select.cell { padding: 0 4px; }
	.sheet td .cell[readonly], .sheet td .cell:disabled { opacity: .6; }
	.sheet tr.new td { background: rgba(128,128,128,.05); }
	.sheet tr.new td.num { opacity: .5; cursor: default; }
	.sheet td.c .tick { opacity: .9; color: var(--vscode-charts-green, #7cc48f); }
	.sheet td.c .miss { opacity: .4; }
	/* 안내문은 접어 두고 오른쪽 위 ? 로 — 긴 문장이 폰에서 화면을 먹는다(2026-09-17 표준) */
	.helpbtn { position: fixed; right: 6px; top: 6px; z-index: 30; width: 26px; height: 26px; border-radius: 13px;
		font: inherit; font-size: 13px; line-height: 1; cursor: pointer; padding: 0;
		background: transparent; color: var(--vscode-foreground); border: 1px solid var(--vscode-widget-border, rgba(128,128,128,.4)); }
	.helpbtn.on { background: var(--vscode-button-background, #0e639c); color: var(--vscode-button-foreground, #fff); border-color: transparent; }
	.helppop { position: fixed; left: 8px; right: 8px; top: 38px; z-index: 29; box-sizing: border-box; padding: 12px 14px;
		border-radius: 12px; background: var(--m-pop-bg); border: 1px solid var(--m-pop-bd); box-shadow: var(--m-pop-sd);
		max-height: 70%; overflow: auto; }
	.helppop[hidden] { display: none; }
`;

/* 입력 중에는 호스트(웹 툴 셸)가 제목줄·상태줄·하단 탭 바를 감춘다 — 네 뷰가 같은 규칙을 지키도록 여기 한 벌만 둔다.
   VS Code 확장에서는 모르는 cmd 라 무시되므로 데스크톱 동작은 그대로다(2026-09-17 지시). */
const EDIT_NOTIFY = `
	(function () {
		var api = typeof vscode !== 'undefined' ? vscode : null;
		if (!api || !api.postMessage) return;
		var on = false;
		function is(el) { return !!el && (el.tagName === 'TEXTAREA' || el.isContentEditable
			|| (el.tagName === 'INPUT' && /^(text|search|url|email|number|password|tel|)$/i.test(el.getAttribute('type') || ''))); }
		function tell(v) { if (on === v) return; on = v; try { api.postMessage({ cmd: 'editing', on: v }); } catch (e) { } }
		document.addEventListener('focusin', function (e) { if (is(e.target)) tell(true); });
		document.addEventListener('focusout', function () { setTimeout(function () { if (!is(document.activeElement)) tell(false); }, 0); });
	})();

`;


/* 안내문(.hint)을 오른쪽 위 ? 아이콘 하나로 모은다 — 네 뷰가 같은 규칙을 지키도록 여기 한 벌만 둔다(2026-09-17 표준).
   뷰가 그리는 안내문이 여러 개면 모아서 한 팝업에 담는다. 안내문이 없으면 아무 일도 하지 않는다. */
const HELP_ICON = `
	(function () {
		var POP = '__helppop';
		function build() {
			var pop = document.getElementById(POP);
			/* 팝업 **안의** 복제본은 세지 않는다 — 그것까지 안내문으로 보면 복제가 복제를 낳아 화면이 멈춘다(실사고) */
			var hints = Array.prototype.slice.call(document.querySelectorAll('.hint, #hint')).filter(function (h) {
				return h.id !== 'flow' && !(pop && pop.contains(h)) && (h.textContent || '').trim().length > 12;
			});
			if (!hints.length) return;
			if (!pop) {
				pop = document.createElement('div'); pop.id = POP; pop.className = 'helppop'; pop.hidden = true;
				document.body.appendChild(pop);
				var btn = document.createElement('button'); btn.className = 'helpbtn'; btn.type = 'button';
				btn.textContent = '?'; btn.title = '설명 보기';
				btn.onclick = function () { pop.hidden = !pop.hidden; btn.classList.toggle('on', !pop.hidden); };
				document.body.appendChild(btn);
				document.addEventListener('click', function (e) {
					if (pop.hidden || pop.contains(e.target) || e.target === btn) return;
					pop.hidden = true; btn.classList.remove('on');
				});
			}
			pop.innerHTML = '';
			hints.forEach(function (h) {
				var c = h.cloneNode(true); c.hidden = false; c.removeAttribute('id'); c.style.display = ''; c.style.margin = '0 0 8px';
				pop.appendChild(c);
				h.style.display = 'none';   // 본문에서는 감춘다 — 자리는 ? 하나면 된다
			});
		}
		/* 관찰(MutationObserver)은 쓰지 않는다 — build 가 DOM 을 고치므로 제 변화에 다시 불린다.
		   뷰는 호스트 메시지를 받을 때 다시 그리므로 그때와 처음에만 손보면 된다. */
		var t = null;
		function soon() { clearTimeout(t); t = setTimeout(build, 200); }
		soon();
		window.addEventListener('message', soon);
	})();
`;

module.exports = { CSS, EDIT_NOTIFY, HELP_ICON };

};
__mods["attrHints"] = function (module, exports, require) {
/*
 * attrHints.js — 카탈로그 설명문에서 허용값 목록·예시값을 끌어낸다 (순수 모듈, 「MOCA 속성」 뷰가 쓴다)
 * ==========================================================================
 * 카탈로그의 attrValues 는 432개 속성 중 17개에만 있고, 나머지는 desc 문장 안에 이렇게 들어 있다:
 *   "true" 면 …                              → true/false 선택
 *   "auto"(기본) · "text" · "xml"(…)          → 열거 선택
 *   "fit"(폭맞춤, 기본) · "page" · 숫자("1.5") → 열거 + 자유 입력(숫자) → 제안 목록(datalist)
 *   예) data-m-onloaded="$p.fn_pdfLoaded"     → 예시값
 *   (기본 1) / 기본 cd                        → 예시값(기본값)
 *
 *   inferValues(desc, isEvent) → { values:[{value, desc}], free:boolean } | null
 *   inferExample(name, desc, values, isEvent) → string
 * 추측이므로 "정답"이 아니라 입력 도움이다 — 자유 입력은 항상 열어 둔다(free 면 datalist, 아니면 select 지만 소스 직접 편집은 언제나 가능).
 */

const SIMPLE = /^[A-Za-z0-9_.\-%#]+$/;

/** 설명문 속 큰따옴표 토큰 — 순서 유지, 중복 제거 */
function quotedTokens(desc) {
	const out = [];
	const re = /"([^"\n]{1,40})"/g;
	let m;
	while ((m = re.exec(desc))) if (!out.includes(m[1])) out.push(m[1]);
	return out;
}

/** 열거 후보 — 없으면 null */
function inferValues(desc, isEvent) {
	desc = String(desc || '');
	if (isEvent || !desc) return null;
	const toks = quotedTokens(desc).filter((t) => SIMPLE.test(t));
	if (!toks.length) return null;

	const hasTrue = toks.includes('true'), hasFalse = toks.includes('false');
	/* "true" 면 … / "false" 면 … — 불리언 */
	if ((hasTrue || hasFalse) && toks.every((t) => t === 'true' || t === 'false')) {
		return { values: [{ value: 'true', desc: '' }, { value: 'false', desc: '' }], free: false };
	}
	/* 두 개 이상의 단순 토큰이 열거 구분자(· / | ,)로 이어진 문맥 — 열거 */
	if (toks.length >= 2) {
		const enumCtx = /"[^"\n]{1,40}"[^"\n]{0,40}[·/|,][^"\n]{0,40}"[^"\n]{1,40}"/.test(desc);
		if (enumCtx) {
			const free = /숫자|임의|자유|직접|또는 값|px|%/.test(desc);
			return { values: toks.map((t) => ({ value: t, desc: '' })), free };
		}
	}
	return null;
}

/** 이름 규칙으로 만드는 예시 — 설명에서 못 뽑았을 때의 마지막 수단 */
function exampleByName(name) {
	const n = String(name || '').toLowerCase();
	if (n === 'id') return 'grd_main';
	if (n === 'class') return 'moca_input';
	if (/^data-m-on[a-z]+$/.test(n)) return '$p.fn_' + n.slice('data-m-on'.length);
	if (/width$/.test(n)) return '120px';
	if (/height$/.test(n)) return '300px';
	if (/label$/.test(n)) return '제목';
	if (/src$/.test(n)) return '/system/demo/ui/com/COM_TITLE.html';
	if (/(ref|col|key)$/.test(n)) return 'USER_ID';
	if (/(placeholder)$/.test(n)) return '입력하세요';
	if (/maxlength$/.test(n)) return '100';
	if (/(date|datemin|datemax|defaultdate)$/.test(n)) return '20260101';
	if (/format$/.test(n)) return 'yyyyMMdd';
	if (/(readonly|disabled|required|sortable|filterable|hidden|visible)$/.test(n)) return 'true';
	return '';
}

/** 입력칸에 보여줄 예시값 */
function inferExample(name, desc, values, isEvent) {
	desc = String(desc || '');
	let m;
	/* 예) data-m-x="값" / 예: "값" / 예: 값 */
	if ((m = /예[):]\s*[a-z-]+="([^"\n]{1,60})"/i.exec(desc))) return m[1];
	if ((m = /예[):]\s*"([^"\n]{1,60})"/.exec(desc))) return m[1];
	if ((m = /예[):]\s*([^\s,).·—]{1,40})/.exec(desc))) return m[1];
	/* 값 목록이 있으면 그중 기본(기본 표시가 붙은 것) 아니면 첫 값 */
	if (values && values.length) {
		const def = values.find((v) => /기본/.test(v.desc || ''));
		return (def || values[0]).value;
	}
	/* 이벤트 — 첫 따옴표 토큰이 함수 예시인 경우가 많다 */
	const toks = quotedTokens(desc);
	if (isEvent) return toks.find((t) => /^\$p\./.test(t)) || exampleByName(name);
	/* (기본 X) / 기본(X) / 기본 X */
	if ((m = /\(기본\s+([^)\s]{1,30})\)/.exec(desc))) return m[1];
	if ((m = /기본\(([^)\s]{1,30})\)/.exec(desc))) return m[1];
	if ((m = /기본(?:값)?\s*[:은는]?\s*([A-Za-z0-9_.\-/]{1,30})(?![가-힣])/.exec(desc))) return m[1];
	/* 따옴표 토큰 중 단순한 것 */
	const simple = toks.find((t) => SIMPLE.test(t));
	if (simple) return simple;
	if (toks.length) return toks[0];
	return exampleByName(name);
}

module.exports = { inferValues, inferExample, quotedTokens };

};
__mods["datasetModel"] = function (module, exports, require) {
/*
 * datasetModel.js — 「MOCA 데이터셋」 뷰의 순수 로직 (vscode 미사용, test/datasetModel.js 가 검증)
 * ==========================================================================
 * 화면 HTML 에서 <div data-m-type="dataset"> 을 찾아 컬럼 선언(자식 data-m-col div 또는 data-m-columns JSON)과
 * 붙은 컴포넌트(data-m-dataset="id")를 읽고, 컬럼 추가·수정·삭제·이동, 데이터셋 생성, 컴포넌트 붙이기를
 * 소스 편집(offset 범위 치환)으로 계산한다. 실제 적용은 datasetView.js 가 WorkspaceEdit 로 한다.
 *
 *   listDatasets(text)                          → { datasets:[ds…], bindable:[node…] }
 *   setColumnAttr(text, col, name, value|null)  → [edit]
 *   addColumn(text, ds, def, afterCol|null)     → [edit]      def = { 'data-m-col': 'ID', 'data-m-label': '…', … }
 *   deleteColumn(text, col)                     → [edit]
 *   moveColumn(text, ds, col, dir)              → [edit, edit]  dir = -1 | 1
 *   convertJsonToDivs(text, ds)                 → [edit…]     data-m-columns JSON → 자식 div 선언
 *   newDataset(text, id, cols)                  → [edit]      <body> 뒤(이미 데이터셋이 있으면 마지막 데이터셋 뒤) — 문서 앞쪽에 모아 두는 관례
 *   matchGrid(ds, grid)                         → { matched, datasetOnly, gridOnly }   컬럼 id 매칭 결과
 *   parseColumnText(text)                       → [def…]     붙여넣은 텍스트(한 줄 = 컬럼, 탭·공백 구분, 엑셀 TSV) → 컬럼 정의
 *   columnsToText(ds)                           → string     컬럼 정의 → 탭 구분 텍스트(복사용, 엑셀에 그대로 붙는다)
 *   addColumns(text, ds, defs, afterCol|null)   → [edit]      여러 컬럼을 한 번에
 *   setDatasetAttr(text, ds, name, value|null)  → [edit…]     id 를 바꾸면 붙은 컴포넌트의 data-m-dataset 도 따라간다
 *   bind(text, node, dsId) / unbind(text, node) → [edit]
 *
 * edit = { start, end, text } — [start,end) 를 text 로 대체. 한 번에 여러 개를 돌려주면 서로 겹치지 않는다.
 */
const { parseStructure } = require('./structure');
const { parseOpenTag, setAttrEdit, escapeAttr, unescapeAttr } = require('./attrEdit');
const { elementEnd, deleteRangeFor, uniqueId } = require('./insertModel');

/* 표의 열 — 데이터셋 컬럼은 **데이터 구조**만 말한다(카탈로그 Dataset.attrs.colDiv 와 같다).
   폭·정렬·편집 가능 여부 같은 표시 속성은 그리드 컬럼의 몫이라 여기 없다. 그 밖의 data-m-* 는 「기타」로 보존한다 */
const COL_FIELDS = [
	{ name: 'data-m-col',      label: '컬럼 아이디', kind: 'text', key: true },
	{ name: 'data-m-label',    label: '라벨',       kind: 'text' },
	{ name: 'data-m-coltype',  label: '데이터 타입', kind: 'select', values: ['', 'string', 'number', 'date'] },
	{ name: 'data-m-default',  label: '기본값',     kind: 'text' },
	{ name: 'data-m-required', label: '필수',       kind: 'bool' },
];
const FIELD_NAMES = new Set(COL_FIELDS.map((f) => f.name));
const BINDABLE_TYPES = new Set(['grid', 'form', 'combo']);
const NL = '\n';

const lower = (s) => String(s == null ? '' : s).toLowerCase();

function lineIndent(text, pos) {
	const ls = text.lastIndexOf('\n', pos - 1) + 1;
	const m = /^[ \t]*/.exec(text.slice(ls, pos));
	return m ? m[0] : '';
}

/** 여는 태그 → { name(lower) → value(unescaped) } */
function attrMapOf(text, openStart, openEnd) {
	const { attrs } = parseOpenTag(text, openStart, openEnd);
	const map = {};
	for (const a of attrs) map[lower(a.name)] = unescapeAttr(a.value == null ? '' : a.value);
	return map;
}

/* ── 읽기 ──────────────────────────────────────────────────────── */

/**
 * 데이터셋 엘리먼트의 직계 자식 중 data-m-col 을 가진 것 — 컬럼 선언 순서대로.
 * 자식 안의 자식(깊이 1 이상)은 세지 않는다.
 */
function parseColumns(text, ds) {
	const out = [];
	if (ds.end == null || ds.end <= ds.openEnd) return out;
	const closeAt = text.lastIndexOf('</', ds.end);
	const innerEnd = closeAt > ds.openEnd ? closeAt : ds.end;
	const TOKEN = /<!--[\s\S]*?-->|<\/\s*([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
	TOKEN.lastIndex = ds.openEnd;
	let depth = 0, m;
	while ((m = TOKEN.exec(text)) !== null && m.index < innerEnd) {
		if (m[0][1] === '!') continue;
		if (m[1]) { depth = Math.max(0, depth - 1); continue; }
		const selfClosed = m[4] === '/';
		if (depth === 0) {
			const openStart = m.index, openEnd = m.index + m[0].length;
			const attrs = attrMapOf(text, openStart, openEnd);
			if (attrs['data-m-col'] != null) {
				const end = selfClosed ? openEnd : elementEnd(text, openStart);
				const extra = {};
				for (const k of Object.keys(attrs)) if (!FIELD_NAMES.has(k) && k !== 'class') extra[k] = attrs[k];
				out.push({ openStart, openEnd, end, attrs, extra, cls: attrs['class'] || '' });
			}
		}
		if (!selfClosed) depth++;
	}
	return out;
}

/** data-m-columns JSON → 자식 div 와 같은 모양의 속성 맵 배열 */
function jsonColumnsOf(raw) {
	if (!raw) return null;
	let arr;
	try { arr = JSON.parse(raw); } catch (e) { return { error: e.message }; }
	if (!Array.isArray(arr)) return { error: '배열이 아닙니다' };
	const ALIGN = { left: 'tal', center: 'tac', right: 'tar' };
	const cols = [];
	for (const j of arr) {
		if (!j || j.id == null) continue;
		const a = { 'data-m-col': String(j.id) };
		if (j.label != null) a['data-m-label'] = String(j.label);
		if (j.type != null) a['data-m-coltype'] = String(j.type);
		if (j['default'] != null) a['data-m-default'] = String(j['default']);
		if (j.required != null) a['data-m-required'] = String(j.required);
		let cls = j['class'] || ALIGN[j.align] || '';
		for (const k of Object.keys(j)) {
			if (['id', 'label', 'type', 'default', 'required', 'class', 'align'].includes(k) || j[k] == null) continue;
			a['data-m-' + k.toLowerCase()] = String(j[k]);
		}
		cols.push({ attrs: a, cls });
	}
	return { cols };
}

/**
 * text → { datasets, bindable }
 *   datasets[i] = { id, openStart, openEnd, start, end, attrs, columns, mode:'div'|'json'|'none', json:{cols|error}, consumers:[{type,id,openStart,openEnd}] }
 *   bindable     = 그리드·폼·콤보 노드 [{ type, id, openStart, openEnd, dataset }]   — 붙이기 후보
 */
function listDatasets(text) {
	const { nodes } = parseStructure(text);
	const withAttrs = nodes.filter((n) => n.kind === 'component').map((n) => ({ n, a: attrMapOf(text, n.openStart, n.openEnd) }));
	const datasets = [];
	for (const { n, a } of withAttrs) {
		if (lower(n.type) !== 'dataset') continue;
		const columns = parseColumns(text, n);
		const json = columns.length ? null : jsonColumnsOf(a['data-m-columns']);
		const gridColsOf = (node) => parseColumns(text, { openEnd: node.openEnd, end: node.end == null ? elementEnd(text, node.openStart) : node.end }).map((c) => c.attrs['data-m-col']);
		const id = a.id || '';
		datasets.push({
			id, openStart: n.openStart, openEnd: n.openEnd, start: n.start, end: n.end == null ? n.openEnd : n.end,
			attrs: a, columns, json,
			mode: columns.length ? 'div' : (json && json.cols && json.cols.length ? 'json' : 'none'),
			consumers: withAttrs
				.filter((o) => o.n !== n && id && o.a['data-m-dataset'] === id)
				.map((o) => ({ type: o.n.type, id: o.a.id || '', openStart: o.n.openStart, openEnd: o.n.openEnd,
					columns: lower(o.n.type) === 'grid' ? gridColsOf(o.n) : undefined }))
		});
	}
	const bindable = withAttrs
		.filter((o) => BINDABLE_TYPES.has(lower(o.n.type)))
		.map((o) => ({ type: o.n.type, id: o.a.id || '', openStart: o.n.openStart, openEnd: o.n.openEnd, dataset: o.a['data-m-dataset'] || '',
			columns: lower(o.n.type) === 'grid' ? parseColumns(text, { openEnd: o.n.openEnd, end: o.n.end == null ? elementEnd(text, o.n.openStart) : o.n.end }).map((c) => c.attrs['data-m-col']) : undefined }));
	return { datasets, bindable };
}

/** 커서(offset)가 든 데이터셋, 또는 커서가 든 컴포넌트가 붙어 있는 데이터셋 — 없으면 null */
function datasetAt(text, offset, listed) {
	const { datasets, bindable } = listed || listDatasets(text);
	for (const ds of datasets) if (ds.start <= offset && offset <= ds.end) return ds;
	let best = null;
	for (const b of bindable) {
		const end = elementEnd(text, b.openStart);
		if (b.dataset && b.openStart <= offset && offset <= end) best = b;
	}
	return best ? datasets.find((d) => d.id === best.dataset) || null : null;
}

/* ── 쓰기 ──────────────────────────────────────────────────────── */

/** 컬럼 선언 한 줄 — 속성은 COL_FIELDS 순서, 그 밖은 뒤에 */
function columnLine(attrs, cls) {
	let s = '<div';
	const done = new Set();
	for (const f of COL_FIELDS) {
		const v = attrs[f.name];
		if (v == null || v === '') continue;
		s += ' ' + f.name + '="' + escapeAttr(v) + '"';
		done.add(f.name);
	}
	if (cls) s += ' class="' + escapeAttr(cls) + '"';
	for (const k of Object.keys(attrs)) {
		if (done.has(k) || k === 'class' || attrs[k] == null || attrs[k] === '') continue;
		s += ' ' + k + '="' + escapeAttr(attrs[k]) + '"';
	}
	return s + '></div>';
}

function setColumnAttr(text, col, name, value) {
	const e = setAttrEdit(text, col.openStart, col.openEnd, name, value === '' ? null : value);
	return e ? [e] : [];
}

/** 새 컬럼 — afterCol 뒤(없으면 마지막 컬럼 뒤, 컬럼이 없으면 데이터셋 안) */
function addColumn(text, ds, def, afterCol) {
	const attrs = Object.assign({}, def || {});
	if (!attrs['data-m-col']) attrs['data-m-col'] = nextColId(ds);
	const line = columnLine(attrs, attrs['class']);
	const anchor = afterCol || (ds.columns.length ? ds.columns[ds.columns.length - 1] : null);
	if (anchor) {
		const ind = lineIndent(text, anchor.openStart);
		return [{ start: anchor.end, end: anchor.end, text: NL + ind + line }];
	}
	const ind = lineIndent(text, ds.openStart);
	const closeAt = text.lastIndexOf('</', ds.end);
	if (closeAt > ds.openEnd) {
		const ls = text.lastIndexOf('\n', closeAt - 1) + 1;
		const ownLine = /^[ \t]*$/.test(text.slice(ls, closeAt));
		if (ownLine) return [{ start: ls, end: ls, text: ind + '\t' + line + NL }];
		return [{ start: ds.openEnd, end: closeAt, text: NL + ind + '\t' + line + NL + ind }];
	}
	/* 자식 없이 스스로 닫힌 <div … /> 는 여는 태그를 정규형으로 바꾸고 안에 넣는다 */
	if (text[ds.openEnd - 2] === '/') {
		return [{ start: ds.openEnd - 2, end: ds.openEnd, text: '>' + NL + ind + '\t' + line + NL + ind + '</div>' }];
	}
	return [{ start: ds.openEnd, end: ds.openEnd, text: NL + ind + '\t' + line + NL + ind }];
}

function nextColId(ds) {
	const has = new Set(ds.columns.map((c) => lower(c.attrs['data-m-col'])));
	for (let i = ds.columns.length + 1; i < 1000; i++) if (!has.has('col' + i)) return 'COL' + i;
	return 'COL' + Date.now();
}

function deleteColumn(text, col) {
	const r = deleteRangeFor(text, col.openStart);
	return [{ start: r.start, end: r.end, text: '' }];
}

/** 이웃과 자리 바꾸기 — 두 엘리먼트 소스를 서로 치환(들여쓰기는 줄 것을 유지) */
function moveColumn(text, ds, col, dir) {
	const i = ds.columns.findIndex((c) => c.openStart === col.openStart);
	const j = i + (dir < 0 ? -1 : 1);
	if (i < 0 || j < 0 || j >= ds.columns.length) return [];
	const a = ds.columns[Math.min(i, j)], b = ds.columns[Math.max(i, j)];
	const sa = text.slice(a.openStart, a.end), sb = text.slice(b.openStart, b.end);
	return [
		{ start: a.openStart, end: a.end, text: sb },
		{ start: b.openStart, end: b.end, text: sa },
	];
}

/** data-m-columns JSON → 자식 div 선언 (속성 제거 + 자식 삽입) */
function convertJsonToDivs(text, ds) {
	if (!ds.json || !ds.json.cols || !ds.json.cols.length) return [];
	const edits = [];
	const rm = setAttrEdit(text, ds.openStart, ds.openEnd, 'data-m-columns', null);
	if (rm) edits.push(rm);
	const ind = lineIndent(text, ds.openStart);
	const lines = ds.json.cols.map((c) => ind + '\t' + columnLine(c.attrs, c.cls)).join(NL);
	const closeAt = text.lastIndexOf('</', ds.end);
	if (closeAt > ds.openEnd) {
		const ls = text.lastIndexOf('\n', closeAt - 1) + 1;
		const ownLine = /^[ \t]*$/.test(text.slice(ls, closeAt));
		if (ownLine) edits.push({ start: ls, end: ls, text: lines + NL });
		else edits.push({ start: ds.openEnd, end: closeAt, text: NL + lines + NL + ind });
	} else if (text[ds.openEnd - 2] === '/') {
		edits.push({ start: ds.openEnd - 2, end: ds.openEnd, text: '>' + NL + lines + NL + ind + '</div>' });
	} else {
		edits.push({ start: ds.openEnd, end: ds.openEnd, text: NL + lines + NL + ind });
	}
	return edits;
}

/**
 * 새 데이터셋 — 이미 데이터셋이 있으면 마지막 데이터셋 뒤, 없으면 <body> 여는 태그 바로 뒤(데이터 선언을 문서 앞쪽에 모아 두는 관례).
 * cols = [{ 'data-m-col': …, … }] — 비우면 예시 컬럼 하나
 */
function newDataset(text, id, cols) {
	const { datasets } = listDatasets(text);
	const dsId = uniqueId(text, id || 'ds_new');
	const defs = (cols && cols.length) ? cols : [{ 'data-m-col': 'COL1', 'data-m-label': '컬럼1' }];
	let pos, ind;
	if (datasets.length) {
		const last = datasets[datasets.length - 1];
		pos = last.end; ind = lineIndent(text, last.openStart);
	} else {
		const m = /<body\b[^>]*>/i.exec(text);
		if (m) { pos = m.index + m[0].length; ind = lineIndent(text, m.index) + '\t'; }
		else { pos = 0; ind = ''; }
	}
	const lines = [ind + '<div data-m-type="dataset" id="' + escapeAttr(dsId) + '">']
		.concat(defs.map((d) => ind + '\t' + columnLine(d, d['class'])))
		.concat([ind + '</div>']);
	return [{ start: pos, end: pos, text: NL + lines.join(NL), id: dsId }];
}

/** 데이터셋 여는 태그 속성 — id 를 바꾸면 붙은 컴포넌트의 data-m-dataset 도 같이 바꾼다 */
function setDatasetAttr(text, ds, name, value) {
	const v = value === '' ? null : value;
	const edits = [];
	const e = setAttrEdit(text, ds.openStart, ds.openEnd, name, v);
	if (e) edits.push(e);
	if (lower(name) === 'id' && v) {
		for (const c of ds.consumers) {
			const ce = setAttrEdit(text, c.openStart, c.openEnd, 'data-m-dataset', v);
			if (ce) edits.push(ce);
		}
	}
	return edits;
}

function bind(text, node, dsId) {
	const e = setAttrEdit(text, node.openStart, node.openEnd, 'data-m-dataset', dsId);
	return e ? [e] : [];
}
function unbind(text, node) {
	const e = setAttrEdit(text, node.openStart, node.openEnd, 'data-m-dataset', null);
	return e ? [e] : [];
}

/* ── 붙여넣기 · 복사 ───────────────────────────────────────────── */

const TYPE_WORDS = { string: 'string', str: 'string', text: 'string', '문자': 'string', number: 'number', num: 'number', int: 'number', '숫자': 'number', date: 'date', '날짜': 'date' };
const REQ_WORDS = new Set(['required', 'req', 'y', '*', '필수', 'true']);

/**
 * 붙여넣은 텍스트 → 컬럼 정의 배열.
 *   한 줄 = 컬럼 하나. 탭이 있으면 탭으로, 없으면 공백(연속)으로 나눈다 — 텍스트 편집기에서 대충 적어도, 엑셀에서 복사해도 된다.
 *   1열 = 컬럼 id(필수) · 2열 = 라벨 · 그 뒤는 순서 상관없이: 타입(string/number/date · 문자/숫자/날짜) · 필수(required/필수/Y/*) · 나머지 = 기본값.
 *   머리글 줄(id + 라벨 같은 제목)과 빈 줄·'#' 주석은 건너뛴다. id 는 영문·숫자·_ 만 남기고 대문자로, 겹치면 뒤의 것을 버린다.
 */
function parseColumnText(raw) {
	const out = [], seen = new Set();
	const lines = String(raw || '').replace(/\r\n?/g, '\n').split('\n');
	for (let line of lines) {
		line = line.replace(/\s+$/, '');
		if (!line.trim() || /^\s*#/.test(line)) continue;
		const cells = (line.includes('\t') ? line.split('\t') : line.trim().split(/\s+/)).map((c) => c.trim());
		const id = (cells[0] || '').replace(/[^A-Za-z0-9_]/g, '').toUpperCase();
		if (!id) continue;
		if (out.length === 0 && cells.length > 1 && /^(ID|컬럼|컬럼ID|COLUMN|COL|COLID)$/i.test(id) && /^(라벨|label|name|이름|컬럼명)$/i.test(cells[1] || '')) continue;   // 머리글
		if (seen.has(id)) continue;
		seen.add(id);
		const def = { 'data-m-col': id };
		if (cells[1]) def['data-m-label'] = cells[1];
		for (const c of cells.slice(2)) {
			if (!c) continue;
			const k = c.toLowerCase();
			if (TYPE_WORDS[k]) { if (!def['data-m-coltype']) def['data-m-coltype'] = TYPE_WORDS[k]; }
			else if (REQ_WORDS.has(k)) def['data-m-required'] = 'true';
			else if (def['data-m-default'] == null) def['data-m-default'] = c;
		}
		out.push(def);
	}
	return out;
}

/** 컬럼 정의 → 탭 구분 텍스트(id·라벨·타입·기본값·필수). 엑셀·텍스트 편집기에 그대로 붙는다 */
function columnsToText(ds) {
	const cols = ds.mode === 'json' ? ds.json.cols : ds.columns;
	return cols.map((c) => {
		const a = c.attrs;
		return [a['data-m-col'] || '', a['data-m-label'] || '', a['data-m-coltype'] || '', a['data-m-default'] || '', String(a['data-m-required']) === 'true' ? '필수' : '']
			.join('\t').replace(/\t+$/, '');
	}).join('\n');
}

/** 여러 컬럼을 한 번에 — addColumn 과 같은 자리 규칙, 편집은 하나 */
function addColumns(text, ds, defs, afterCol) {
	const list = (defs || []).filter((d) => d && d['data-m-col']);
	if (!list.length) return [];
	const first = addColumn(text, ds, list[0], afterCol);
	if (!first.length) return [];
	const e = first[0];
	const anchor = afterCol || (ds.columns.length ? ds.columns[ds.columns.length - 1] : null);
	const ind = anchor ? lineIndent(text, anchor.openStart) : lineIndent(text, ds.openStart) + '\t';
	const rest = list.slice(1).map((d) => NL + ind + columnLine(d, d['class'])).join('');
	/* 첫 컬럼 편집 텍스트 안의 첫 줄(컬럼 줄) 바로 뒤에 나머지를 끼운다 */
	const firstLine = columnLine(list[0], list[0]['class']);
	const at = e.text.indexOf(firstLine);
	if (at < 0) return first;
	const cut = at + firstLine.length;
	return [{ start: e.start, end: e.end, text: e.text.slice(0, cut) + rest + e.text.slice(cut) }];
}

/** 데이터셋 컬럼 ↔ 그리드 컬럼 id 매칭 — 뷰가 ✓ 표시와 「그리드에만 있는 컬럼」 안내에 쓴다 */
function matchGrid(ds, grid) {
	const dsIds = (ds.mode === 'json' ? ds.json.cols.map((c) => c.attrs['data-m-col']) : ds.columns.map((c) => c.attrs['data-m-col']));
	const gIds = (grid && grid.columns) || [];
	const gset = new Set(gIds), dset = new Set(dsIds);
	return { matched: dsIds.filter((id) => gset.has(id)), datasetOnly: dsIds.filter((id) => !gset.has(id)), gridOnly: gIds.filter((id) => !dset.has(id)) };
}

/** 편집 목록을 문자열에 적용(테스트·미리보기용) — 뒤에서부터 적용해 앞 offset 이 안 흔들리게 */
function applyEdits(text, edits) {
	const list = edits.slice().sort((a, b) => b.start - a.start || b.end - a.end);
	for (const e of list) text = text.slice(0, e.start) + e.text + text.slice(e.end);
	return text;
}

module.exports = {
	COL_FIELDS, BINDABLE_TYPES,
	listDatasets, datasetAt, parseColumns, jsonColumnsOf, columnLine,
	setColumnAttr, addColumn, addColumns, deleteColumn, moveColumn, convertJsonToDivs, newDataset, setDatasetAttr, bind, unbind, matchGrid,
	parseColumnText, columnsToText,
	applyEdits,
};

};
__mods["renderTarget"] = function (module, exports, require) {
/*
 * renderTarget.js — 화면 파일 경로 → 전체 렌더링 URL 변환 (순수 모듈)
 * ==========================================================================
 * 「레이아웃 미리보기」의 렌더링 모드가 iframe 에 띄울 서버 경로를 정한다.
 *   - ui/ 하위 화면($p 스코프 필요)은 그 프로젝트의 winpop.html 셸을 통해 연다
 *     (엔진 winpop.js 가 새 창 팝업에 쓰는 것과 같은 셸 — frame.load + 프로젝트 CSS/테마).
 *   - 그 외(독립 실행 화면·index.html 등)는 파일의 웹 경로를 그대로 연다.
 * vscode 에 의존하지 않는다 — 파일 존재 확인은 existsFn 으로 주입받는다(테스트용).
 */

/**
 * @param {string} fsPath   화면 파일의 절대 경로
 * @param {(p: string) => boolean} existsFn  파일 존재 확인 (fs.existsSync 주입)
 * @returns {{url: string} | {reason: string}}  url 은 서버 기준 상대 경로 (예: /system/demo/winpop.html?src=…)
 */
function resolveRenderTarget(fsPath, existsFn) {
	const norm = String(fsPath || '').replace(/\\/g, '/');
	/* 웹 루트 탐지 — src/main/webapp 우선, 없으면 마지막 /webapp/ */
	let idx = norm.lastIndexOf('/src/main/webapp/');
	let rootEnd = idx >= 0 ? idx + '/src/main/webapp'.length : -1;
	if (rootEnd < 0) {
		idx = norm.lastIndexOf('/webapp/');
		rootEnd = idx >= 0 ? idx + '/webapp'.length : -1;
	}
	if (rootEnd < 0) return { reason: '이 파일은 웹 루트(src/main/webapp) 밖이라 서버 경로를 알 수 없습니다.' };

	const webRoot = norm.slice(0, rootEnd);
	const webPath = norm.slice(rootEnd);          // '/system/demo/ui/page/TPL043.html'

	/* ui/ 하위 화면은 $p 스코프가 필요하다 — 셸로 frame.load 한다.
	   ★ 엔진 공용 셸(/vendor/moca/winpop.html)이 기본이다(2026-10-16 「프로젝트마다 셸을 기억해 세팅하기 어렵다」) —
	   그 셸이 프로젝트 index.html 머리의 CSS·스크립트를 따라 싣는다. 엔진이 옛 판이라 공용 셸이 없을 때만 프로젝트 winpop.html 을 쓴다 */
	const m = webPath.match(/^\/system\/([^/]+)\/ui\//);
	if (m) {
		const name = webPath.slice(webPath.lastIndexOf('/') + 1);
		const q = '?src=' + encodeURIComponent(webPath) + '&title=' + encodeURIComponent(name);
		const engineShell = '/vendor/moca/winpop.html';
		if (existsFn(webRoot + engineShell)) return { url: engineShell + q };
		const shell = '/system/' + m[1] + '/winpop.html';
		if (!existsFn(webRoot + shell)) return { reason: '화면 셸이 없습니다 — 엔진(vendor/moca)을 최신으로 바꾸면 공용 셸(winpop.html)이 들어 있습니다.' };
		return { url: shell + q };
	}
	return { url: encodeURI(webPath) };
}

module.exports = { resolveRenderTarget };

};
__mods["pickMatch"] = function (module, exports, require) {
/*
 * pickMatch.js — 렌더링 미리보기의 클릭(pick) ↔ 소스 위치 대응 (순수 모듈)
 * ==========================================================================
 * 렌더링 모드 iframe(엔진 preview.js 브리지)이 보내는 식별정보 사슬(깊은 것부터)을
 * 소스의 컴포넌트 트리(structure.js)와 대조해 해당 노드를 찾는다.
 *   우선순위: id 일치 → 타입+순번(ord) → 레이아웃 칸(part)
 * 역방향(소스 커서 → 렌더 화면 하이라이트)의 pick 계산도 여기 — 양쪽이 같은 규칙을 쓴다.
 * pick 모양: { type, id, part, ord } (전부 선택적 — 브리지가 아는 만큼 채운다)
 */
const { parseStructure } = require('./structure');

/** 렌더 화면의 pick 사슬(깊은 것부터) → 소스의 해당 노드 (없으면 null) */
function nodeFromPicks(text, picks) {
	const { nodes } = parseStructure(text);
	for (const p of picks || []) {
		if (p.id) {
			const n = nodes.find((n) => n.id === p.id);
			if (n) return n;
		}
		if (p.type) {
			const same = nodes.filter((n) => n.kind === 'component' && n.type === p.type);
			if (same.length === 1) return same[0];
			if (p.ord != null && same[p.ord]) return same[p.ord];
		}
		if (p.part != null) {
			const n = nodes.find((n) => n.kind === 'part' && n.part === p.part);
			if (n) return n;
		}
	}
	return null;
}

/** 소스 offset → 렌더 화면에 보낼 pick (offset 을 감싸는 가장 안쪽 컴포넌트/칸) */
function pickAt(text, offset) {
	const { nodes } = parseStructure(text);
	let best = null;
	for (const n of nodes) {
		const end = n.end == null ? n.openEnd : n.end;
		if (n.start <= offset && offset <= end) best = n;   // flat 은 문서순 — 마지막 포함 노드가 가장 안쪽
	}
	if (!best) return null;
	const pick = {
		type: best.kind === 'part' ? null : best.type,
		id: best.id || null,
		part: best.part != null ? best.part : null,
		ord: null
	};
	if (pick.type) {
		pick.ord = nodes.filter((n) => n.kind === 'component' && n.type === pick.type).indexOf(best);
	}
	return pick;
}

/**
 * 클릭한 텍스트(라벨·헤더 등) → 컴포넌트 소스 구간 안의 그 문자열 위치 { start, end } (없으면 null).
 * 렌더 화면의 텍스트는 소스에서 두 모양으로 존재한다:
 *   ① 텍스트 노드  <div data-m-cell="th">사용자명</div>
 *   ② 속성값       <div data-m-col="USER_NM" data-m-label="사용자명">   (그리드 헤더는 엔진이 속성으로 그린다)
 * 그 순서로 찾고, 둘 다 없으면 구간 안의 첫 등장 위치로 — 같은 글자가 여러 컴포넌트에 있어도(검색조건의
 * "사용자ID" 와 그리드 컬럼의 "사용자ID") 클릭한 컴포넌트 구간으로 좁히므로 엉뚱한 곳으로 가지 않는다.
 */
function locateText(text, node, label) {
	label = String(label || '').replace(/\s+/g, ' ').trim();
	if (!node || !label) return null;
	const from = node.start, to = node.end == null ? node.openEnd : node.end;
	const seg = text.slice(from, to);
	const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
	const tries = [
		['text',  new RegExp('>\\s*(' + esc + ')\\s*<')],            // ① 텍스트 노드
		['attr',  new RegExp('=\\s*["\'](' + esc + ')["\']')],       // ② 속성값
		['plain', new RegExp('(' + esc + ')')]                       // ③ 그 밖의 첫 등장
	];
	for (const [kind, re] of tries) {
		const m = re.exec(seg);
		if (m) {
			const s = from + m.index + m[0].indexOf(m[1]);
			return { start: s, end: s + m[1].length, kind };
		}
	}
	return null;
}

/**
 * 렌더 화면에서 입력한 새 텍스트 → 소스에 넣을 문자열 (자리 종류에 맞춰 HTML 이스케이프).
 * 텍스트 노드는 & < > 를, 속성값은 거기에 큰따옴표까지 — 사용자가 "<b>" 를 치면 태그가 아니라 글자로 들어간다.
 */
function textForSource(kind, value) {
	let v = String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	if (kind === 'attr') v = v.replace(/"/g, '&quot;');
	return v;
}

module.exports = { nodeFromPicks, pickAt, locateText, textForSource };

};
__mods["canvasShared"] = function (module, exports, require) {
/*
 * canvasShared.js — 웹뷰 캔버스 공용 스크립트 (문자열로 주입)
 * ==========================================================================
 * 「새 화면 만들기」 디자이너(newScreen.js)와 「레이아웃 미리보기」(layoutPreview.js)가
 * 같은 칸 그리기/경계 드래그 로직을 쓴다 — 두 웹뷰에 복사해 두지 않는다(중복 금지).
 * String.raw 라 정규식 백슬래시를 이스케이프하지 않는다. `${` 를 본문에 쓰지 말 것.
 *
 * 주입: <script nonce="…">${CANVAS_JS}</script>  →  전역 MocaCanvas 가 생긴다.
 *   MocaCanvas.applyFlex(el, tok)                          토큰 → flex 스타일
 *   MocaCanvas.gutter(horiz, i, getToks, onLive, onCommit) 경계 드래그 핸들 엘리먼트
 *     - 드래그 규칙: 숫자/auto 는 두 칸 가중치 합 보존 재배분(칸 둘이면 합10·0.5단위 표기),
 *       px 는 px 값 갱신, fit 은 px 로 전환. 양옆 칸만 바뀌고 다른 칸 크기는 불변.
 */
const CANVAS_JS = String.raw`
const MocaCanvas = (() => {
	function applyFlex(el, tok) {
		if (/^\d+(?:\.\d+)?px$/.test(tok)) el.style.flex = '0 0 ' + tok;
		else if (tok === 'fit') el.style.flex = '0 0 auto';
		else if (tok === 'auto') el.style.flex = '1 1 0';
		else el.style.flex = (parseFloat(tok) || 1) + ' 1 0';
	}

	function resizePair(tA, tB, pxA, pxB, onlyTwo) {
		const isPx = (t) => /^\d+(?:\.\d+)?px$/.test(t);
		const w = (t) => t === 'auto' ? 1 : parseFloat(t) || 1;
		const fmt = (n) => { n = Math.round(n * 10) / 10; return String(n % 1 ? n : Math.round(n)); };
		if (isPx(tA)) return [Math.round(pxA) + 'px', tB];
		if (isPx(tB)) return [tA, Math.round(pxB) + 'px'];
		if (tA === 'fit') return [Math.round(pxA) + 'px', tB];
		if (tB === 'fit') return [tA, Math.round(pxB) + 'px'];
		if (onlyTwo) {
			const na = Math.max(0.5, Math.min(9.5, Math.round(pxA / (pxA + pxB) * 20) / 2));
			return [fmt(na), fmt(10 - na)];
		}
		const S = w(tA) + w(tB);
		const na = S * pxA / (pxA + pxB);
		return [fmt(na), fmt(S - na)];
	}

	function gutter(horiz, i, getToks, onLive, onCommit) {
		const g = document.createElement('div');
		g.className = 'gutter ' + (horiz ? 'gh' : 'gv');
		g.onclick = (e) => e.stopPropagation();
		g.onmousedown = (e) => {
			e.preventDefault(); e.stopPropagation();
			const a = g.previousElementSibling, b = g.nextElementSibling;
			const start = horiz ? e.clientX : e.clientY;
			const sizeA = horiz ? a.getBoundingClientRect().width : a.getBoundingClientRect().height;
			const sizeB = horiz ? b.getBoundingClientRect().width : b.getBoundingClientRect().height;
			const toks = getToks();
			let last = null;
			g.classList.add('drag');
			document.body.style.userSelect = 'none';
			const move = (ev) => {
				const d = Math.max(24 - sizeA, Math.min(sizeB - 24, (horiz ? ev.clientX : ev.clientY) - start));
				const pair = resizePair(toks[i], toks[i + 1], sizeA + d, sizeB - d, toks.length === 2);
				applyFlex(a, pair[0]); applyFlex(b, pair[1]);
				last = toks.slice(); last[i] = pair[0]; last[i + 1] = pair[1];
				onLive(last);
			};
			const up = () => {
				document.removeEventListener('mousemove', move);
				document.removeEventListener('mouseup', up);
				document.body.style.userSelect = '';
				g.classList.remove('drag');
				if (last) onCommit(last);
			};
			document.addEventListener('mousemove', move);
			document.addEventListener('mouseup', up);
		};
		return g;
	}

	return { applyFlex, resizePair, gutter };
})();
`;

/* 두 웹뷰가 같은 경계 핸들 모양을 쓴다 */
const CANVAS_CSS = `
	/* 선택 표시 색 — 골격·디자인·새 화면 디자이너가 같은 색을 쓴다(2026-09-18 지시).
	   테마 파랑(focusBorder)은 어두운 배경에서 목업 테두리와 섞여 무엇이 골라졌는지 안 보였다. */
	:root { --m-pick: #e8a33d; }
	.gutter { flex: 0 0 7px; align-self: stretch; border-radius: 3px; }
	.gutter.gh { cursor: col-resize; }
	.gutter.gv { cursor: row-resize; }
	.gutter:hover, .gutter.drag { background: var(--vscode-focusBorder); opacity: .55; }
`;

module.exports = { CANVAS_JS, CANVAS_CSS };

};
__mods["mockRender"] = function (module, exports, require) {
/*
 * mockRender.js — 디자인 모드 목업 렌더러 (브라우저 공용 스크립트, 문자열로 주입)
 * ==========================================================================
 * 서버·엔진 없이 소스 조각(designModel.annotate 가 data-m-off 를 심은 HTML)을 컴포넌트 모양의 DOM 으로 바꾼다.
 * 정확한 재현이 아니라 "무엇이 어디 있는지" 보이는 편집용 밑그림이다.
 *
 * 두 곳이 같은 코드를 쓴다(복사 금지):
 *   - 확장 「레이아웃 미리보기」 디자인 모드(layoutPreview.js) — <script>${MOCK_JS}</script> 로 주입
 *   - 홈페이지 체험 페이지(vendor/moca/docs/playground) — tools/build-playground.js 가 번들에 넣는다
 * String.raw 라 정규식 백슬래시를 이스케이프하지 않는다. 본문에 백틱과 `${` 를 쓰지 말 것.
 *
 * 주입 후 전역 MocaMock:
 *   MocaMock.render(html) → .mk-root 엘리먼트. 안의 요소는 data-off(소스 오프셋), data-kind(comp|cell — 드롭·붙여넣기 단위), title(타입#id)
 * CSS 는 MOCK_CSS — VS Code 테마 변수(--vscode-*)를 쓰되 밖에서는 기본값으로 떨어진다.
 */
const MOCK_JS = String.raw`
const MocaMock = (() => {
	const ga = (el, n) => el.getAttribute(n) || '';
	const mtype = (el) => ga(el, 'data-m-type').toLowerCase();
	function mkEl(cls, text) { const d = document.createElement('div'); d.className = cls; if (text != null) d.textContent = text; return d; }
	function mkBadge(t) { const s = document.createElement('span'); s.className = 'mk-badge'; s.textContent = t; return s; }
	function mkBtn(label, sec) { const s = document.createElement('span'); s.className = 'mk-btn' + (sec ? ' sec' : ''); s.textContent = label; return s; }
	function itemLabels(el) {
		try {
			const a = JSON.parse(ga(el, 'data-m-itemset') || '[]');
			if (Array.isArray(a)) return a.map(o => (o && (o.nm || o.name || o.label || o.codeNm || o.cd)) || '').filter(Boolean).map(String);
		} catch (e) { /* JSON 아님 */ }
		return [];
	}
	function render(html) {
		const wrap = mkEl('mk-root');
		try {
			const doc = new DOMParser().parseFromString('<!DOCTYPE html><html><body>' + html + '</body></html>', 'text/html');
			Array.from(doc.body.childNodes).forEach(c => { if (c.nodeType === 1) wrap.appendChild(mk(c)); });
		} catch (e) { wrap.textContent = '(목업 생성 실패) ' + e.message; }
		return wrap;
	}
	function mkChildren(el, into) {
		Array.from(el.childNodes).forEach(c => {
			if (c.nodeType === 3) { if (c.nodeValue.trim()) into.appendChild(document.createTextNode(c.nodeValue)); }
			else if (c.nodeType === 1 && !/^(script|style|link|meta|template)$/i.test(c.tagName)) into.appendChild(mk(c));
		});
	}
	function mk(el) {
		const t = mtype(el);
		const tag = el.tagName.toLowerCase();
		let n;
		if (t === 'grid') n = mkGrid(el);
		else if (t === 'form') n = mkTitled(el, 'mk-form', 'form');
		else if (t === 'widget') n = mkTitled(el, 'mk-widget', 'widget');
		else if (t === 'tab') n = mkTab(el);
		else if (t === 'frame') n = mkFrame(el);
		else if (t === 'input' || t === 'number' || t === 'password' || t === 'inputcalendar' || t === 'inputcombo' || tag === 'input') n = mkInput(el, t);
		else if (t === 'combo' || t === 'searchcombo' || t === 'select' || tag === 'select') n = mkSelect(el);
		else if (t === 'button' || tag === 'button') n = mkBtn(ga(el, 'data-m-label') || el.textContent.trim() || 'button');
		else if (t === 'buttongroup') n = mkButtonGroup(el);
		else if (t === 'calendar') n = mkCalendar(el);
		else if (t === 'checkbox' || t === 'checkboxgroup' || t === 'radio' || t === 'radiogroup') n = mkChecks(el, t);
		else if (t === 'textarea' || t === 'ckeditor' || tag === 'textarea') n = mkTextarea(el, t);
		else if (tag === 'br') return document.createElement('br');
		else n = mkGeneric(el, t, tag);
		n.classList.add('mk');
		const off = ga(el, 'data-m-off');
		if (off) n.dataset.off = off;
		/* 드롭·붙여넣기 단위 — comp: 앞/뒤에 놓는다, cell(칸·td·body): 안에 넣는다 */
		if (t && !/^(tbody|tr|th|col)$/.test(t) && t !== 'td') n.dataset.kind = 'comp';
		else if (el.hasAttribute('data-m-layout-part') || t === 'td' || el.classList.contains('mk-body')) n.dataset.kind = 'cell';
		if (t || el.id) n.title = (t || tag) + (el.id ? '#' + el.id : '');
		const w = ga(el, 'data-m-width');
		if (w && !n.style.width && (t === 'input' || t === 'combo' || t === 'calendar' || t === 'searchcombo')) n.style.width = w;
		return n;
	}
	function mkGeneric(el, t, tag) {
		let cls = 'mk-' + tag;
		const c = el.classList;
		if (t === 'tbody' || tag === 'table' || tag === 'tbody' || tag === 'thead' || c.contains('moca_table_search') || c.contains('moca_table_form')) cls = 'mk-tbl';
		else if (t === 'tr' || tag === 'tr') cls = 'mk-tr';
		else if (t === 'th' || tag === 'th') cls = 'mk-th';
		else if (t === 'td' || tag === 'td') cls = 'mk-td';
		else if (t) cls = 'mk-box';
		const n = mkEl(cls);
		if (cls === 'mk-th' && ga(el, 'data-m-required') === 'true') n.classList.add('req');
		if (cls === 'mk-td' && ga(el, 'colspan')) n.style.width = 'auto';
		if (t && cls === 'mk-box') n.appendChild(mkBadge(t));
		mkChildren(el, n);
		return n;
	}
	function mkTitled(el, cls, t) {
		const n = mkEl(cls);
		const head = mkEl('mk-title');
		head.appendChild(document.createTextNode(ga(el, 'data-m-label') || t));
		head.appendChild(mkBadge(t + (el.id ? '#' + el.id : '')));
		const tb = toolbarButtons(el);
		if (tb.length) { const bar = mkEl('mk-tools'); tb.forEach(b => bar.appendChild(mkBtn(b, true))); head.appendChild(bar); }
		n.appendChild(head);
		const body = mkEl('mk-body-in');
		mkChildren(el, body);
		n.appendChild(body);
		return n;
	}
	function toolbarButtons(el) {
		const out = [];
		Array.from(el.attributes).forEach(a => {
			if (a.name.indexOf('data-m-toolbarbtn') === 0 && /[0-9]$/.test(a.name)) {
				try { const o = JSON.parse(a.value); out.push((o && o.label) || a.name.slice(-1)); }
				catch (e) { out.push(String(a.value).split('|')[0]); }
			}
		});
		try {
			const pc = JSON.parse(ga(el, 'data-m-toolbarbtnpc') || '{}');
			if (pc.delrow === 'true') out.unshift('－');
			if (pc.addrow === 'true') out.unshift('＋');
		} catch (e) { /* 없음 */ }
		return out;
	}
	function mkGrid(el) {
		const n = mkEl('mk-grid');
		const head = mkEl('mk-title');
		head.appendChild(document.createTextNode(ga(el, 'data-m-label') || 'grid'));
		head.appendChild(mkBadge('grid' + (el.id ? '#' + el.id : '')));
		const tb = toolbarButtons(el);
		if (tb.length) { const bar = mkEl('mk-tools'); tb.forEach(b => bar.appendChild(mkBtn(b, true))); head.appendChild(bar); }
		n.appendChild(head);
		let cols = Array.from(el.querySelectorAll('[data-m-col]')).map(c => ({ label: ga(c, 'data-m-label') || ga(c, 'data-m-col'), width: ga(c, 'data-m-width'), off: ga(c, 'data-m-off') }));
		if (!cols.length) cols = Array.from(el.querySelectorAll('th')).map(c => ({ label: c.textContent.trim(), width: ga(c, 'data-m-width') || ga(c, 'width'), off: ga(c, 'data-m-off') }));
		const table = document.createElement('table');
		const tr = document.createElement('tr');
		const rn = document.createElement('th'); rn.className = 'mk-rn'; rn.textContent = '#'; tr.appendChild(rn);
		cols.forEach(c => {
			const th = document.createElement('th');
			th.textContent = c.label;
			if (c.width) th.style.width = c.width;
			if (c.off) { th.dataset.off = c.off; th.title = 'column'; }
			tr.appendChild(th);
		});
		if (!cols.length) { const th = document.createElement('th'); th.textContent = '(컬럼 정의 없음)'; tr.appendChild(th); }
		table.appendChild(tr);
		for (let r = 0; r < 3; r++) {
			const row = document.createElement('tr');
			const c0 = document.createElement('td'); c0.className = 'mk-rn'; c0.textContent = String(r + 1); row.appendChild(c0);
			for (let i = 0; i < Math.max(cols.length, 1); i++) row.appendChild(document.createElement('td'));
			table.appendChild(row);
		}
		n.appendChild(table);
		return n;
	}
	function mkInput(el, t) {
		const i = document.createElement('input');
		i.className = 'mk-input';
		i.type = 'text';
		i.readOnly = true;
		i.tabIndex = -1;
		i.placeholder = ga(el, 'data-m-placeholder') || ga(el, 'placeholder') || ga(el, 'data-m-label') || (t === 'inputcalendar' ? 'yyyy-MM-dd' : t === 'number' ? '0' : '');
		i.value = ga(el, 'data-m-defaultvalue') || ga(el, 'value') || '';
		if (t === 'password') i.type = 'password';
		return i;
	}
	function mkSelect(el) {
		const s = document.createElement('select');
		s.className = 'mk-select';
		s.tabIndex = -1;
		const labels = itemLabels(el);
		const first = ga(el, 'data-m-label') || labels[0] || 'select';
		const o = document.createElement('option'); o.textContent = first; s.appendChild(o);
		labels.slice(1, 6).forEach(l => { const op = document.createElement('option'); op.textContent = l; s.appendChild(op); });
		return s;
	}
	function mkButtonGroup(el) {
		const n = mkEl('mk-btngroup');
		const spec = ga(el, 'data-m-buttons');
		const labels = spec ? spec.split(',').map(s => s.split('|')[0].trim()).filter(Boolean) : [];
		if (!labels.length) Array.from(el.children).forEach(c => labels.push(ga(c, 'data-m-label') || c.textContent.trim() || 'button'));
		if (!labels.length) labels.push('button');
		labels.forEach((l, i) => n.appendChild(mkBtn(l, i > 0)));
		return n;
	}
	function mkCalendar(el) {
		const n = mkEl('mk-cal');
		const i = document.createElement('input'); i.className = 'mk-input'; i.readOnly = true; i.tabIndex = -1;
		i.placeholder = ga(el, 'data-m-label') || (ga(el, 'data-m-datetype') || 'yyyyMMdd');
		i.style.width = '110px';
		n.appendChild(i);
		n.appendChild(document.createTextNode(' 📅'));
		return n;
	}
	function mkChecks(el, t) {
		const n = mkEl('mk-check');
		const radio = t.indexOf('radio') === 0;
		let labels = itemLabels(el);
		if (!labels.length) labels = [ga(el, 'data-m-label') || (radio ? 'radio' : 'checkbox')];
		labels.slice(0, 8).forEach(l => {
			const lab = document.createElement('label');
			const i = document.createElement('input'); i.type = radio ? 'radio' : 'checkbox'; i.disabled = true;
			lab.appendChild(i); lab.appendChild(document.createTextNode(' ' + l));
			n.appendChild(lab);
		});
		return n;
	}
	function mkTextarea(el, t) {
		const a = document.createElement('textarea');
		a.className = 'mk-textarea';
		a.readOnly = true; a.tabIndex = -1; a.rows = t === 'ckeditor' ? 5 : 3;
		a.placeholder = ga(el, 'data-m-placeholder') || ga(el, 'data-m-label') || (t === 'ckeditor' ? '에디터' : '');
		return a;
	}
	function mkFrame(el) {
		const src = ga(el, 'data-m-src');
		const n = mkEl('mk-frame');
		n.appendChild(mkBadge('frame' + (el.id ? '#' + el.id : '')));
		n.appendChild(document.createTextNode(' ' + (ga(el, 'data-m-label') || '') + (src ? '  ⟵ ' + src.split('/').pop() : '')));
		return n;
	}
	function mkTab(el) {
		const n = mkEl('mk-tab');
		const strip = mkEl('mk-tabs');
		const kids = Array.from(el.children);
		let labels = kids.map(c => ga(c, 'data-m-label')).filter(Boolean);
		if (!labels.length) { try { const a = JSON.parse(ga(el, 'data-m-tabs') || '[]'); labels = a.map(o => (o && (o.label || o.nm || o.title)) || '').filter(Boolean); } catch (e) { /* 없음 */ } }
		if (!labels.length) labels = ['탭 1', '탭 2'];
		labels.forEach(l => { const s = document.createElement('span'); s.textContent = l; strip.appendChild(s); });
		n.appendChild(strip);
		const body = mkEl('mk-body-in');
		if (kids.length) mkChildren(kids[0], body); else body.textContent = '…';
		n.appendChild(body);
		return n;
	}
	return { render };
})();
`;

/* 목업 스타일 — --vscode-* 변수는 확장 웹뷰에서 오고, 밖(홈페이지)에서는 fallback 값으로 떨어진다 */
const MOCK_CSS = `
	.mk-root { min-height: 100%; --mkfg: var(--vscode-foreground, #2b2f36); }
	.mk-root > .mk { min-height: 28px; }
	.mk-body { padding: 2px; }
	.mk-tbl { display: table; width: 100%; border-collapse: collapse; margin: 2px 0; }
	.mk-tr { display: table-row; }
	.mk-th { display: table-cell; width: 96px; padding: 3px 8px; vertical-align: middle; white-space: nowrap;
		background: color-mix(in srgb, var(--mkfg) 8%, transparent); border: 1px solid color-mix(in srgb, var(--mkfg) 22%, transparent); }
	.mk-th.req::before { content: '*'; color: var(--vscode-errorForeground, #d33); margin-right: 3px; }
	.mk-td { display: table-cell; padding: 3px 6px; vertical-align: middle; border: 1px solid color-mix(in srgb, var(--mkfg) 16%, transparent); }
	.mk-input, .mk-select, .mk-textarea { box-sizing: border-box; min-width: 72px; max-width: 100%; padding: 2px 6px; font: inherit; border-radius: 2px;
		border: 1px solid color-mix(in srgb, var(--mkfg) 35%, transparent); background: var(--vscode-input-background, #fff); color: var(--vscode-input-foreground, #222); }
	.mk-textarea { width: 100%; min-height: 48px; resize: none; }
	.mk-btn { display: inline-block; padding: 2px 10px; margin: 1px 2px; border-radius: 3px; font-size: 11px; white-space: nowrap;
		background: var(--vscode-button-background, #2f6fd6); color: var(--vscode-button-foreground, #fff); }
	.mk-btn.sec { background: var(--vscode-button-secondaryBackground, rgba(128,128,128,.3)); color: var(--vscode-button-secondaryForeground, var(--mkfg)); }
	.mk-grid, .mk-form, .mk-widget, .mk-tab { border: 1px solid color-mix(in srgb, var(--mkfg) 22%, transparent); border-radius: 3px; margin: 2px 0; background: color-mix(in srgb, var(--mkfg) 2%, transparent); }
	.mk-grid { border-color: color-mix(in srgb, #2aa3a3 55%, transparent); }
	.mk-form { border-color: color-mix(in srgb, #9a6ee8 55%, transparent); }
	.mk-widget { border-color: color-mix(in srgb, #d6a44a 55%, transparent); }
	.mk-title { display: flex; align-items: center; gap: 6px; padding: 4px 8px; font-weight: 600;
		background: color-mix(in srgb, var(--mkfg) 7%, transparent); border-bottom: 1px solid color-mix(in srgb, var(--mkfg) 15%, transparent); }
	.mk-title .mk-tools { margin-left: auto; display: flex; gap: 2px; }
	.mk-badge { font-size: 9px; opacity: .55; font-weight: 400; font-family: var(--vscode-editor-font-family, Consolas, monospace); }
	.mk-grid table { width: 100%; border-collapse: collapse; }
	.mk-grid th { padding: 3px 6px; font-weight: 600; text-align: center; white-space: nowrap;
		background: color-mix(in srgb, var(--mkfg) 10%, transparent); border: 1px solid color-mix(in srgb, var(--mkfg) 22%, transparent); }
	.mk-grid td { padding: 3px 6px; height: 16px; border: 1px solid color-mix(in srgb, var(--mkfg) 14%, transparent); }
	.mk-grid .mk-rn { width: 28px; text-align: center; opacity: .6; }
	.mk-form .mk-body-in, .mk-widget .mk-body-in, .mk-tab .mk-body-in { padding: 4px 6px; }
	.mk-frame { border: 1px dashed color-mix(in srgb, #4a8fd6 60%, transparent); border-radius: 3px; padding: 6px 8px; opacity: .85; margin: 2px 0; }
	.mk-tab .mk-tabs { display: flex; gap: 2px; padding: 4px 6px 0; border-bottom: 1px solid color-mix(in srgb, var(--mkfg) 22%, transparent); }
	.mk-tab .mk-tabs span { padding: 2px 10px; border: 1px solid color-mix(in srgb, var(--mkfg) 22%, transparent); border-bottom: none; border-radius: 3px 3px 0 0; }
	.mk-tab .mk-tabs span:first-child { background: var(--vscode-button-background, #2f6fd6); color: var(--vscode-button-foreground, #fff); }
	.mk-cal { display: inline-flex; align-items: center; gap: 4px; }
	.mk-check label { margin-right: 10px; }
	.mk-box { padding: 2px 4px; border: 1px dotted color-mix(in srgb, var(--mkfg) 30%, transparent); border-radius: 2px; margin: 1px 0; }
	.mk-hover { outline: 2px dashed #4a8fd6 !important; outline-offset: -2px; }
	.mk.sel, .mk-root [data-off].sel { outline: 2px solid var(--m-pick, #e8a33d) !important; outline-offset: -2px; }
	/* 드롭 표시 — 앞(윗줄) / 뒤(아랫줄) / 안(점선 채움) */
	.drop-before { box-shadow: inset 0 3px 0 0 var(--vscode-focusBorder, #2f6fd6) !important; }
	.drop-after { box-shadow: inset 0 -3px 0 0 var(--vscode-focusBorder, #2f6fd6) !important; }
	.drop-inside { outline: 2px dashed var(--vscode-focusBorder, #2f6fd6) !important; outline-offset: -2px;
		background: color-mix(in srgb, var(--vscode-focusBorder, #2f6fd6) 12%, transparent) !important; }
`;

module.exports = { MOCK_JS, MOCK_CSS };

};
__mods["layoutPreview"] = function (module, exports, require) {
/*
 * layoutPreview.js — "MOCA: 레이아웃 미리보기" 웹뷰
 * ==========================================================================
 * 이미 작성된 화면 HTML 을 마크다운 미리보기처럼 옆 컬럼에 그린다. 두 모드:
 *   - 골격 — data-m-layout 트리를 도식으로. 경계 드래그 = 소스 비율 수정, 칸 클릭 = 소스 이동
 *   - 렌더링 — 로컬 서버(moca.previewServerUrl)의 winpop 셸을 iframe 으로 띄워
 *     엔진·테마·실데이터 그대로 실행 화면을 본다. 저장하면 새로고침 (renderTarget.js 가 URL 결정)
 *   - 패널은 하나뿐이고 **활성 편집기를 따라간다** — 소스 탭을 바꾸면 그 화면으로 갱신
 *   - 소스를 고치면 골격은 실시간 반영 (onDidChangeTextDocument, 300ms 디바운스)
 * 트리 생성은 전부 layoutTree.js(순수) — 웹뷰는 그리고 주고받기만 한다.
 */
const vscode = require('vscode');
const path = require('path');
const fs = require('fs');
const { buildLayoutView, findSplit, pathAt } = require('./layoutTree');
const { resolveRenderTarget } = require('./renderTarget');
const { nodeFromPicks, pickAt, locateText, textForSource } = require('./pickMatch');
const { buildDesignView, locateTextAt, openTagEnd } = require('./designModel');
const { nodeAt } = require('./attrEdit');
const { CANVAS_JS, CANVAS_CSS } = require('./canvasShared');
const { MOCK_JS, MOCK_CSS } = require('./mockRender');       // 디자인 모드 목업 렌더러 — 홈페이지 체험 페이지와 공용

/** 렌더링 모드가 접속할 로컬 서버 origin — 끝 슬래시 제거 */
const serverUrl = () =>
	String(vscode.workspace.getConfiguration('moca').get('previewServerUrl', 'http://localhost:8080')).replace(/\/+$/, '');

let panel = null;        // 미리보기 패널은 하나 — 활성 편집기를 따라간다
let currentDoc = null;   // 지금 그리고 있는 문서
let out = null;          // 렌더링 모드 진단 로그 (출력 패널 「MOCA 미리보기」)

function log(s) {
	if (!out) out = vscode.window.createOutputChannel('MOCA 미리보기');
	out.appendLine(new Date().toTimeString().slice(0, 8) + ' ' + s);
}

const isScreenDoc = (doc) => doc && doc.uri.scheme === 'file' && /\.(html|jsp)$/i.test(doc.fileName);

function openPreview(context) {
	const editor = vscode.window.activeTextEditor;
	if (!editor || !isScreenDoc(editor.document)) {
		vscode.window.showWarningMessage('MOCA 디자인뷰: HTML 화면 파일을 연 상태에서 실행하세요.');
		return;
	}
	if (panel) { retarget(editor.document); panel.reveal(undefined, true); return; }

	adopt(context, vscode.window.createWebviewPanel(
		'mocaLayoutPreview', 'MOCA 디자인뷰',
		{ viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
		{ enableScripts: true, retainContextWhenHidden: true }
	));
	retarget(editor.document);
}

/** 창 재시작 시 VS Code 가 되살린 패널을 이어받는다 (extension.js 의 serializer 가 호출) —
    대상 문서는 웹뷰가 setState 로 남긴 uri → 없으면 활성 편집기. 모드·뷰포트는 웹뷰가 스스로 복원한다. */
async function restore(context, webviewPanel, state) {
	adopt(context, webviewPanel);
	let doc = null;
	if (state && state.doc) {
		try { doc = await vscode.workspace.openTextDocument(vscode.Uri.parse(state.doc)); } catch (e) { /* 파일이 사라짐 */ }
	}
	const ed = vscode.window.activeTextEditor;
	if (!doc && ed && isScreenDoc(ed.document)) doc = ed.document;
	if (doc) retarget(doc);
	/* 아직 대상이 없으면(시작 직후 편집기 미복원) 편집기 전환 구독이 첫 화면 문서를 잡는다 */
}

/** 패널 초기화 공통 — 새로 만들었든(openPreview) 되살렸든(restore) 같은 배선 */
function adopt(context, webviewPanel) {
	panel = webviewPanel;
	/* 웹뷰 탭에도 MOCA 강아지 마크(파비콘과 같은 bl_mark) */
	panel.iconPath = {
		light: vscode.Uri.file(path.join(context.extensionPath, 'images', 'bl_mark_light.svg')),
		dark: vscode.Uri.file(path.join(context.extensionPath, 'images', 'bl_mark_dark.svg'))
	};
	panel.webview.html = previewHtml();

	let timer = null;
	const subs = [
		/* 소스 탭 전환 → 그 화면으로 갱신 (웹뷰 클릭 등 편집기가 없어지는 순간은 무시) */
		vscode.window.onDidChangeActiveTextEditor((ed) => {
			if (ed && isScreenDoc(ed.document) && ed.document !== currentDoc) retarget(ed.document);
		}),
		vscode.workspace.onDidChangeTextDocument((e) => {
			if (!currentDoc || e.document !== currentDoc) return;
			clearTimeout(timer);
			timer = setTimeout(send, 300);
		}),
		/* 렌더링 모드는 서버가 디스크의 파일을 읽으므로 저장 시점에만 새로고침한다 */
		vscode.workspace.onDidSaveTextDocument((doc) => {
			/* 렌더링 모드는 편집기 버퍼(초안)를 그리므로 저장으로 다시 그릴 필요가 없다 — 알림만 보낸다(웹뷰는 무시) */
			if (panel && doc === currentDoc) panel.webview.postMessage({ cmd: 'saved' });
		}),
		panel.webview.onDidReceiveMessage(async (msg) => {
			if (msg.cmd === 'log') { log(msg.text); return; }
			if (!currentDoc) return;
			if (msg.cmd === 'ratio') await applyRatio(currentDoc, msg.path, msg.tokens);
			if (msg.cmd === 'reveal') revealRange(currentDoc, msg.start, msg.end);
			/* ── 디자인뷰 편집 명령: 복사·잘라내기·삭제·붙여넣기·되돌리기 (전부 문서 편집이라 편집기 undo 스택에 쌓인다) ── */
			if (msg.cmd === 'copy' || msg.cmd === 'cut') {
				const ops = require('./insertOps');
				const frag = ops.elementSource(currentDoc.getText(), msg.off);
				if (!frag) { log(msg.cmd + ': 대상 없음 @' + msg.off); return; }
				await vscode.env.clipboard.writeText(frag);
				let ok = true;
				if (msg.cmd === 'cut') ok = await ops.deleteElement(currentDoc, msg.off);
				log(msg.cmd + ' ' + frag.length + '자 @' + msg.off + (ok ? '' : ' (삭제 실패)'));
				vscode.window.setStatusBarMessage('$(clippy) MOCA: ' + (msg.cmd === 'cut' ? '잘라냈습니다' : '복사했습니다') + ' (' + frag.split('\n')[0].slice(0, 60) + '…)', 3000);
			}
			if (msg.cmd === 'delete') {
				const ok = await require('./insertOps').deleteElement(currentDoc, msg.off);
				log('delete @' + msg.off + ' → ' + (ok ? '삭제' : '실패'));
			}
			if (msg.cmd === 'paste') {
				const frag = (await vscode.env.clipboard.readText()) || '';
				if (!frag.trim()) { vscode.window.setStatusBarMessage('MOCA: 클립보드가 비어 있습니다', 3000); return; }
				if (!/^\s*</.test(frag)) { vscode.window.showWarningMessage('MOCA: 클립보드 내용이 HTML 조각이 아닙니다 — 디자인뷰에는 태그로 시작하는 조각만 붙여넣을 수 있습니다.'); return; }
				if (msg.off == null) { vscode.window.setStatusBarMessage('MOCA: 붙여넣을 자리를 먼저 클릭해 선택하세요 (칸이면 안, 요소면 뒤)', 4000); return; }
				const ok = await require('./insertOps').pasteFragment(currentDoc, msg.off, msg.where || 'after', frag);
				log('paste ' + (msg.where || 'after') + ' @' + msg.off + ' → ' + (ok ? '삽입' : '실패'));
			}
			/* 위로·아래로·복제(2026-10-16 — WebSquare 디자이너와 같은 편집) */
			if (msg.cmd === 'up' || msg.cmd === 'down') {
				const ok = await require('./insertOps').moveElement(currentDoc, msg.off, msg.cmd === 'up' ? -1 : 1);
				log(msg.cmd + ' @' + msg.off + ' → ' + (ok ? '이동' : '더 갈 곳 없음'));
				if (!ok) vscode.window.setStatusBarMessage('MOCA: ' + (msg.cmd === 'up' ? '맨 앞' : '맨 뒤') + '입니다', 2500);
			}
			if (msg.cmd === 'dup') {
				const ok = await require('./insertOps').duplicateElement(currentDoc, msg.off);
				log('복제 @' + msg.off + ' → ' + (ok ? '완료' : '실패'));
			}
			/* 렌더링 화면(실제 화면)에서 온 편집 — 화면은 소스 위치를 모르므로 식별정보 사슬(picks)을 보내고 여기서 오프셋을 찾는다.
			   op = copy·cut·delete·paste·up·down·dup·drop(팔레트) — 디자인 모드와 같은 처리로 넘긴다 */
			if (msg.cmd === 'liveop') {
				const src = currentDoc.getText();
				const n = msg.picks ? nodeFromPicks(src, msg.picks) : null;
				if (!n && msg.op !== 'paste') { log('liveop 대응 실패: ' + msg.op + ' ' + JSON.stringify(msg.picks)); vscode.window.setStatusBarMessage('MOCA: 소스에서 이 컴포넌트를 찾지 못했습니다', 3000); return; }
				const off = n ? n.openStart : null;
				const ops = require('./insertOps');
				const where = msg.where || (n && ops.isContainer(n) ? 'inside' : 'after');
				log('liveop ' + msg.op + ' @' + off + (msg.type ? ' ' + msg.type : '') + ' ' + where);
				if (msg.op === 'drop') { await ops.insertComponent(currentDoc, msg.type, off, where); return; }
				if (msg.op === 'up' || msg.op === 'down') { if (!(await ops.moveElement(currentDoc, off, msg.op === 'up' ? -1 : 1))) vscode.window.setStatusBarMessage('MOCA: 더 옮길 곳이 없습니다', 2500); return; }
				if (msg.op === 'dup') { await ops.duplicateElement(currentDoc, off); return; }
				if (msg.op === 'delete') { await ops.deleteElement(currentDoc, off); return; }
				if (msg.op === 'copy' || msg.op === 'cut') {
					const frag = ops.elementSource(src, off);
					if (!frag) return;
					await vscode.env.clipboard.writeText(frag);
					if (msg.op === 'cut') await ops.deleteElement(currentDoc, off);
					vscode.window.setStatusBarMessage('$(clippy) MOCA: ' + (msg.op === 'cut' ? '잘라냈습니다' : '복사했습니다'), 3000);
					return;
				}
				if (msg.op === 'paste') {
					const frag = (await vscode.env.clipboard.readText()) || '';
					if (!/^\s*</.test(frag)) { vscode.window.setStatusBarMessage('MOCA: 클립보드에 붙여넣을 HTML 조각이 없습니다', 3000); return; }
					if (off == null) { vscode.window.setStatusBarMessage('MOCA: 붙여넣을 자리를 먼저 클릭해 선택하세요', 3000); return; }
					await ops.pasteFragment(currentDoc, off, where, frag);
					return;
				}
				if (msg.op === 'source') { revealRange(currentDoc, n.openStart, n.openEnd); return; }
				return;
			}
			/* 디자인뷰(실제 화면)에서 끈 레이아웃 경계 → 그 레이아웃의 data-m-layout 비율(골격 끌기와 같은 계산 — preview.js) */
			if (msg.cmd === 'liveratio') {
				const src = currentDoc.getText();
				const n = msg.picks ? nodeFromPicks(src, msg.picks) : null;
				if (!n) { vscode.window.setStatusBarMessage('MOCA: 소스에서 이 레이아웃을 찾지 못했습니다', 3000); return; }
				const open = src.slice(n.openStart, n.openEnd);
				const m = /\sdata-m-layout\s*=\s*(["'])([^"']*)\1/i.exec(open);
				const cur = m && /^\s*([hv])(.*)$/i.exec(m[2]);
				const toks = (msg.tokens || []).map(String);
				if (!cur || cur[2].split(':').length !== toks.length || toks.some((t) => !/^(\d+(\.\d+)?(px)?|fit|auto)$/.test(t))) { log('liveratio 거절: ' + JSON.stringify(msg)); return; }
				const val = cur[1] + toks.join(':');
				const vs = n.openStart + m.index + m[0].indexOf(m[2]);
				const we = new vscode.WorkspaceEdit();
				we.replace(currentDoc.uri, new vscode.Range(currentDoc.positionAt(vs), currentDoc.positionAt(vs + m[2].length)), val);
				await vscode.workspace.applyEdit(we);
				vscode.window.setStatusBarMessage('MOCA: 레이아웃 비율 ' + m[2] + ' → ' + val, 3000);
				return;
			}
			/* 칸 편집(2026-10-16) — 실제 화면에서 고른 폼 칸·그리드 열. picks 로 폼·그리드를 찾고 cellOps 가 바꿀 곳을 계산한다 */
			if (msg.cmd === 'cellop' || msg.cmd === 'cellreveal') {
				const src = currentDoc.getText();
				const n = msg.picks ? nodeFromPicks(src, msg.picks) : null;
				if (!n) { log(msg.cmd + ' 대응 실패: ' + JSON.stringify(msg.picks)); vscode.window.setStatusBarMessage('MOCA: 소스에서 이 폼·그리드를 찾지 못했습니다', 3000); return; }
				const co = require('./cellOps');
				if (msg.cmd === 'cellreveal') {
					const off = co.cellAt(src, n.openStart, msg.kind, (msg.cells || [])[0] || {});
					if (off >= 0) revealRange(currentDoc, off, openTagEnd(src, off));
					return;
				}
				const r = co.plan(src, n.openStart, msg.kind, msg.op, msg.cells, msg.op === 'width' ? msg.widths : msg.name);
				if (r.error) { log('cellop ' + msg.op + ' — ' + r.error); vscode.window.showWarningMessage('MOCA 칸 편집: ' + r.error); return; }
				const we = new vscode.WorkspaceEdit();
				for (const ed of r.edits) we.replace(currentDoc.uri, new vscode.Range(currentDoc.positionAt(ed.start), currentDoc.positionAt(ed.end)), ed.text);
				const ok = await vscode.workspace.applyEdit(we);
				log('cellop ' + msg.kind + ' ' + msg.op + ' → ' + (ok ? r.msg : '실패'));
				if (ok) vscode.window.setStatusBarMessage('MOCA: ' + r.msg, 4000);
				return;
			}
			/* 디자인뷰 안에서 누른 Ctrl+S — 포커스가 웹뷰·실제 화면 안이면 편집기 단축키가 안 먹고 브라우저 「페이지 저장」이 떴다(2026-10-16) */
			if (msg.cmd === 'save') {
				if (msg.all && vscode.workspace.saveAll) await vscode.workspace.saveAll(false);
				else if (currentDoc) await currentDoc.save();
				return;
			}
			if (msg.cmd === 'undo' || msg.cmd === 'redo') {
				/* undo/redo 는 포커스된 편집기에 먹는 워크벤치 명령이라, 편집기로 잠깐 포커스를 옮겨 실행하고 디자인뷰로 되돌린다 */
				const doc = currentDoc;
				const ed = vscode.window.visibleTextEditors.find((x) => x.document === doc);
				await vscode.window.showTextDocument(doc, { viewColumn: ed ? ed.viewColumn : vscode.ViewColumn.One, preserveFocus: false });
				await vscode.commands.executeCommand(msg.cmd);
				if (panel) panel.reveal(undefined, false);
			}
			if (msg.cmd === 'dropinsert') {                 // 팔레트 드롭(디자인·골격) → off 엘리먼트 기준 before/after/inside 에 삽입
				const ok = await require('./insertOps').insertComponent(currentDoc, msg.type, msg.off, msg.where);
				log('팔레트 드롭: ' + msg.type + ' ' + msg.where + ' @' + msg.off + ' → ' + (ok ? '삽입' : '실패'));
			}
			if (msg.cmd === 'revealoff') {                  // 디자인 모드 목업 클릭 → 그 여는 태그로
				const text = currentDoc.getText();
				if (msg.off >= 0 && msg.off < text.length) revealRange(currentDoc, msg.off, openTagEnd(text, msg.off));
			}
			if (msg.cmd === 'edittext') {                   // 디자인 모드 더블클릭 편집 → 오프셋 엘리먼트 안의 문자열 교체(저장은 사용자)
				const src = currentDoc.getText();
				const old = String(msg.text || '');
				const newText = String(msg.newText || '').replace(/\s+/g, ' ').trim();
				if (newText === old) return;   // 빈 글자도 된다(머리글을 비우기 — 2026-10-16)
				const t = locateTextAt(src, msg.off, old);
				if (!t) {
					log('edittext 대응 실패: ' + JSON.stringify(msg));
					vscode.window.showWarningMessage('MOCA: 소스에서 "' + old + '" 를 찾지 못해 바꾸지 않았습니다.');
					return;
				}
				const repl = textForSource(t.kind, newText);
				const we = new vscode.WorkspaceEdit();
				we.replace(currentDoc.uri, new vscode.Range(currentDoc.positionAt(t.start), currentDoc.positionAt(t.end)), repl);
				const applied = await vscode.workspace.applyEdit(we);
				log('edittext 적용: ' + (applied ? '성공' : '실패') + ' @' + msg.off + ' "' + old + '" → "' + newText + '"');
				if (applied) revealRange(currentDoc, t.start, t.start + repl.length);
			}
			if (msg.cmd === 'pick') {                      // 렌더 화면 클릭 → 소스의 해당 컴포넌트로
				const src = currentDoc.getText();
				const n = nodeFromPicks(src, msg.picks);
				if (!n) { log('pick 대응 실패: ' + JSON.stringify(msg.picks)); return; }
				/* 클릭한 자리에 텍스트(라벨·헤더 등)가 있으면 컴포넌트 구간 안에서 그 문자열로 — 없으면 여는 태그로 */
				const t = msg.text ? locateText(src, n, msg.text) : null;
				if (t) revealRange(currentDoc, t.start, t.end);
				else revealRange(currentDoc, n.openStart, n.openEnd);
			}
			if (msg.cmd === 'edit') {                      // 패널 모달에서 확정한 글자 → 소스의 그 문자열 교체 + 저장
				const doc = currentDoc;
				const old = String(msg.text || '');
				const newText = String(msg.newText || '').replace(/\s+/g, ' ').trim();
				if (newText === old) return;   // 빈 글자도 된다(머리글을 비우기 — 2026-10-16)
				const src = doc.getText();
				const n = nodeFromPicks(src, msg.picks);
				const t = (n && old) ? locateText(src, n, old) : null;
				log('edit 요청: "' + old + '" → "' + newText + '" · 노드=' + (n ? (n.type || 'part') + (n.id ? '#' + n.id : '') : '없음')
					+ ' · 자리=' + (t ? t.kind + '@' + t.start : '없음') + ' · dirty=' + doc.isDirty);
				if (!t) {
					log('edit 대응 실패: ' + JSON.stringify(msg));
					vscode.window.showWarningMessage('MOCA: 소스에서 "' + old + '" 를 찾지 못해 바꾸지 않았습니다.');
					return;
				}
				const repl = textForSource(t.kind, newText);
				const we = new vscode.WorkspaceEdit();
				we.replace(doc.uri, new vscode.Range(doc.positionAt(t.start), doc.positionAt(t.end)), repl);
				const applied = await vscode.workspace.applyEdit(we);
				log('edit 적용: ' + (applied ? '성공' : '실패'));
				if (!applied) return;
				/* 저장하지 않는다 — 편집기 버퍼만 고친다. 렌더링 모드는 버퍼(초안)를 그대로 그리므로 300ms 뒤 뒷면에 다시 그려져
				   바꿔치기되고, 그 전까지는 settext 로 글자만 먼저 바꿔 둔다. 저장은 사용자의 Ctrl+S (2026-09-10 — 자동 저장 제거). */
				if (panel) panel.webview.postMessage({ cmd: 'settext', text: old, newText });
				/* 편집기 커서 이동은 맨 뒤에 — applyEdit 직후 Outline reveal 이 갱신 전 트리와 부딪혀 렌더러가 멈췄다(2026-09-10).
				   revealAt 이 갱신 전이면 건너뛰도록도 고쳤지만, 여기서도 편집이 끝난 뒤에 부른다. */
				revealRange(doc, t.start, t.start + repl.length);
			}
		})
	];
	panel.onDidDispose(() => {
		for (const s of subs) s.dispose();
		clearTimeout(timer);
		panel = null;
		currentDoc = null;
	});
}

/** 미리보기 대상 문서 교체 — 제목·트리를 그 화면으로. 문서가 바뀌면 웹뷰가 선택도 초기화한다 */
function retarget(doc) {
	currentDoc = doc;
	panel.title = 'MOCA 디자인뷰: ' + path.basename(doc.fileName);
	send();
}

function send() {
	if (!panel || !currentDoc) return;
	panel.webview.postMessage({
		cmd: 'tree',
		doc: currentDoc.uri.toString(),
		file: path.basename(currentDoc.fileName),
		roots: buildDesignView(currentDoc.getText()),   // 골격 트리 + 잎마다 목업용 html(디자인 모드) — 골격은 html 을 안 쓴다
		/* 웹 스튜디오(브라우저)는 화면을 그리는 서버가 곧 스튜디오를 띄운 서버라, 작업 공간(샘플·일부만 받은 저장소)에 셸이 없어도
		   서버의 셸로 그린다(2026-10-16). 서버에도 없으면 셸 신호가 안 와 「신호가 없습니다」로 안내된다. VS Code 확장은 종전대로 파일을 본다 */
		render: resolveRenderTarget(currentDoc.fileName, (p) => fs.existsSync(p) || typeof window !== 'undefined'),
		server: serverUrl(),
		draft: currentDoc.getText()          // 편집기 버퍼(저장 전) — 렌더링 모드가 이 텍스트를 그린다(초안 렌더링)
	});
}

/** 소스 커서 위치 → 미리보기의 해당 칸(골격)·컴포넌트(렌더링)를 선택 표시 (extension.js 의 선택 동기화가 호출) */
function selectAt(doc, offset) {
	if (!panel || doc !== currentDoc) return;
	const text = doc.getText();
	const p = pathAt(buildLayoutView(text), offset);
	const n = nodeAt(text, offset);                       // 디자인 모드 — 이 오프셋의 목업 요소를 강조
	panel.webview.postMessage({
		cmd: 'select',
		path: p ? p.join('.') : null,
		pick: pickAt(text, offset),
		off: n ? n.openStart : null
	});
}

/** 드래그 확정 → 최신 문서를 다시 파싱해 그 레이아웃의 data-m-layout 값을 치환한다 */
async function applyRatio(doc, treePath, tokens) {
	const view = buildLayoutView(doc.getText());
	const split = findSplit(view, treePath || []);
	if (!split || split.children.length !== tokens.length) return;   // 그 사이 소스가 바뀜 — 다음 갱신이 맞춰준다
	const edit = new vscode.WorkspaceEdit();
	edit.replace(doc.uri,
		new vscode.Range(doc.positionAt(split.specStart), doc.positionAt(split.specEnd)),
		split.dir + tokens.join(':'));
	await vscode.workspace.applyEdit(edit);   // 문서 변경 이벤트가 미리보기를 다시 그린다
}

function revealRange(doc, start, end) {
	const range = new vscode.Range(doc.positionAt(start), doc.positionAt(end));
	const editor = vscode.window.visibleTextEditors.find(e => e.document === doc);
	const show = editor
		? Promise.resolve(editor)
		: vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.One, preserveFocus: false });
	Promise.resolve(show).then(ed => {
		ed.selection = new vscode.Selection(range.start, range.end);
		ed.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
	});
	/* 「MOCA Outline」 사이드바 뷰도 같은 노드로 따라온다 */
	require('./outlineView').revealAt(doc, start);
}

/* ── 웹뷰 문서 ─────────────────────────────────────────────────────────── */

function previewHtml() {
	const nonce = String(Date.now()) + Math.random().toString(36).slice(2);
	const server = serverUrl();   // CSP 는 문서 생성 시점에 굳는다 — 설정을 바꾸면 패널을 다시 연다
	return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; frame-src ${server}; connect-src ${server};">
<style>
	html, body { height: 100%; }
	body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); margin: 0;
		padding: 10px 12px; box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; }
	/* display:flex 를 준 요소는 hidden 속성(UA 의 display:none)이 밀린다 — 강제로 이긴다 */
	[hidden] { display: none !important; }
	.top { display: flex; align-items: center; gap: 8px; flex: 0 0 auto; flex-wrap: wrap; position: relative; }
	.top b { font-size: 13px; }
	.hint { opacity: .6; font-size: 11.5px; }
	/* 조작법은 늘 펼쳐 두지 않고 [?] 를 누르면 풍선으로(2026-10-16 지시 — 안내 문구가 화면 한 줄을 늘 차지했다) */
	.help-btn { width: 22px; height: 22px; padding: 0; border-radius: 50%; border: 1px solid var(--vscode-widget-border, rgba(128,128,128,.5));
		background: transparent; color: var(--vscode-foreground); font-size: 12px; font-weight: 700; cursor: pointer; line-height: 20px; }
	.help-btn:hover, .help-btn.on { background: var(--vscode-focusBorder); color: #fff; border-color: var(--vscode-focusBorder); }
	.hint.help-pop { position: absolute; top: calc(100% + 6px); left: 0; z-index: 30; opacity: 1; max-width: 560px; padding: 9px 12px; font-size: 12px; line-height: 1.6;
		background: var(--vscode-editorWidget-background, #252526); color: var(--vscode-foreground); border: 1px solid var(--vscode-widget-border, rgba(128,128,128,.5));
		border-radius: 6px; box-shadow: 0 6px 20px rgba(0,0,0,.35); white-space: normal; }
	.modes { display: flex; flex: 0 0 auto; border: 1px solid var(--vscode-widget-border, rgba(128,128,128,.4));
		border-radius: 4px; overflow: hidden; }
	.modes button { background: transparent; color: var(--vscode-foreground); border: none;
		font-family: inherit; font-size: 11px; padding: 2.5px 9px; cursor: pointer; }
	.modes button.on { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
	.modes select { background: transparent; color: var(--vscode-foreground); border: none;
		font-family: inherit; font-size: 11px; padding: 2px 5px; cursor: pointer; outline: none; }
	.modes select option { background: var(--vscode-dropdown-background, #252526);
		color: var(--vscode-dropdown-foreground, #ccc); }
	#refresh { background: transparent; color: var(--vscode-foreground); border: none;
		font-size: 13px; padding: 0 4px; cursor: pointer; opacity: .75; }
	#refresh:hover { opacity: 1; }
	#liveBar { flex: 0 0 auto; color: var(--vscode-errorForeground); font-size: 11.5px;
		white-space: pre-wrap; max-height: 90px; overflow: auto; }
	/* 렌더링은 실제 뷰포트 크기(#vp) 그대로 — 축소하지 않는다(글자·간격이 실물과 달라 보였다 — 2026-09-10).
	   패널보다 크면 패널이 스크롤되고, 작으면 가로 중앙에 놓는다. */
	#live { flex: 1; min-height: 0; overflow: auto; position: relative; }
	#liveFrame, #live iframe.next { display: block; margin: 0 auto; box-sizing: border-box;
		border: 1px solid var(--vscode-widget-border, rgba(128,128,128,.4)); background: #fff; }
	/* 뒷면 iframe — 편집기 버퍼(초안)를 보이지 않게 그린 뒤 loaded 신호에 앞면과 바꿔치기한다(깜박임 없음, 2026-09-10) */
	#live iframe.next { position: absolute; left: 0; top: 0; visibility: hidden; }
	#liveMsg { opacity: .75; padding: 24px 4px; line-height: 1.7; }
	#liveMsg button { background: var(--vscode-button-background); color: var(--vscode-button-foreground);
		border: none; border-radius: 3px; font-family: inherit; font-size: 11.5px; padding: 3px 10px;
		cursor: pointer; margin-left: 6px; }
	#stage { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
	.rootbox { flex: 1; min-height: 0; display: flex; }
	.cell { display: flex; border: 1px dashed var(--vscode-descriptionForeground); border-radius: 4px;
		padding: 5px; min-height: 34px; min-width: 46px; box-sizing: border-box; cursor: pointer; position: relative; }
	.cell:hover { border-color: var(--vscode-focusBorder); }
	/* 선택된 칸 — 디자인 모드(.mk.sel)·디자이너(newScreen)와 같은 색(--m-pick, canvasShared.js) */
	.cell.sel { border: 2px solid var(--m-pick, #e8a33d); border-style: solid;
		background: color-mix(in srgb, var(--m-pick, #e8a33d) 14%, transparent); }
	.cell.leaf { align-items: center; justify-content: center; font-size: 11.5px; opacity: .92;
		text-align: center; overflow: hidden; }
	.tag { position: absolute; top: 1px; left: 5px; font-size: 9.5px; opacity: .5; pointer-events: none; }
	.leaf.t-grid   { border-style: solid; border-color: color-mix(in srgb, #2aa3a3 55%, transparent); }
	.leaf.t-form   { border-style: solid; border-color: color-mix(in srgb, #9a6ee8 55%, transparent); }
	.leaf.t-frame  { border-style: solid; border-color: color-mix(in srgb, #4a8fd6 55%, transparent); }
	.leaf.t-widget { border-style: solid; border-color: color-mix(in srgb, #d6a44a 55%, transparent); }
	#empty { opacity: .6; padding: 24px 4px; }
	/* ── 디자인 모드 목업 — 서버 없이 소스 조각을 컴포넌트 모양으로 그린다(정확한 재현이 아니라 편집용 밑그림, 2026-09-10) ── */
	.cell.leaf.design { display: block; overflow: auto; padding: 6px; text-align: left; font-size: 11.5px; opacity: 1; cursor: default;
		align-items: stretch; justify-content: flex-start; line-height: 1.5; }
${MOCK_CSS}
	/* 텍스트 수정 모달 — 이 패널(확장 웹뷰) 중앙에 VS Code 테마로 띄운다.
	   VS Code API 에는 중앙에 뜨는 텍스트 입력 모달이 없다(showInputBox 는 상단 퀵입력, modal 메시지는 버튼뿐) —
	   상단 입력창은 불편하다는 피드백으로 패널 자체가 모달을 그린다(2026-09-10). 앱 화면(iframe) 속이 아니다. */
	#editDlg { position: fixed; inset: 0; z-index: 1000; background: rgba(0,0,0,.45);
		display: flex; align-items: center; justify-content: center; }
	#editDlg .dlg { width: min(640px, 90vw); background: var(--vscode-editorWidget-background, #252526);
		color: var(--vscode-editorWidget-foreground, var(--vscode-foreground)); border: 1px solid var(--vscode-editorWidget-border, rgba(128,128,128,.4));
		border-radius: 6px; box-shadow: 0 10px 36px rgba(0,0,0,.55); overflow: hidden; }
	#editDlg .dlg-head { display: flex; align-items: baseline; gap: 12px; padding: 12px 18px;
		border-bottom: 1px solid var(--vscode-editorWidget-border, rgba(128,128,128,.3)); }
	#editDlg .dlg-title { font-size: 15px; font-weight: 600; white-space: nowrap; }
	#editDlg .dlg-where { font-family: var(--vscode-editor-font-family, Consolas, monospace); font-size: 11.5px; opacity: .75;
		overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	#editDlg .dlg-body { padding: 16px 18px; display: grid; grid-template-columns: auto 1fr; gap: 12px 14px; align-items: center; }
	#editDlg .dlg-lbl { font-size: 12.5px; opacity: .8; white-space: nowrap; }
	#editDlg .dlg-old { font-size: 16px; padding: 6px 10px; border-radius: 3px; word-break: break-all;
		background: var(--vscode-textBlockQuote-background, rgba(128,128,128,.12)); }
	#editDlg #editInput { box-sizing: border-box; width: 100%; font-family: inherit; font-size: 20px; line-height: 1.4; padding: 8px 12px;
		border: 1px solid var(--vscode-input-border, transparent); border-radius: 3px; outline: none;
		background: var(--vscode-input-background); color: var(--vscode-input-foreground); }
	#editDlg #editInput:focus { border-color: var(--vscode-focusBorder); box-shadow: 0 0 0 1px var(--vscode-focusBorder); }
	#editDlg .dlg-err { grid-column: 2; font-size: 12px; color: var(--vscode-errorForeground); min-height: 1.2em; }
	#editDlg .dlg-foot { display: flex; align-items: center; gap: 8px; padding: 12px 18px;
		border-top: 1px solid var(--vscode-editorWidget-border, rgba(128,128,128,.3)); }
	#editDlg .dlg-hint { flex: 1; font-size: 11.5px; opacity: .6; }
	#editDlg .dlg-foot button { font-family: inherit; font-size: 13px; padding: 6px 16px; border-radius: 3px; cursor: pointer; border: 1px solid transparent; }
	#editDlg .btn-ok { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
	#editDlg .btn-ok:hover { background: var(--vscode-button-hoverBackground); }
	#editDlg .btn-cancel { background: var(--vscode-button-secondaryBackground, rgba(128,128,128,.25)); color: var(--vscode-button-secondaryForeground, var(--vscode-foreground)); }
	#editDlg .btn-cancel:hover { background: var(--vscode-button-secondaryHoverBackground, rgba(128,128,128,.35)); }
	/* 우클릭 메뉴(2026-10-16 — WebSquare 디자이너와 같은 편집 메뉴). 실제 화면(iframe)·목업 공용 */
	#ctxMenu { position: fixed; z-index: 900; min-width: 190px; padding: 4px 0; border-radius: 4px;
		background: var(--vscode-menu-background, #252526); color: var(--vscode-menu-foreground, var(--vscode-foreground));
		border: 1px solid var(--vscode-menu-border, rgba(128,128,128,.4)); box-shadow: 0 6px 20px rgba(0,0,0,.45); font-size: 12.5px; }
	#ctxMenu .ctx-head { padding: 4px 12px 6px; font-family: var(--vscode-editor-font-family, Consolas, monospace); font-size: 11px; opacity: .7;
		border-bottom: 1px solid var(--vscode-menu-separatorBackground, rgba(128,128,128,.3)); margin-bottom: 3px; }
	#ctxMenu button { display: flex; width: 100%; justify-content: space-between; gap: 18px; padding: 4px 12px; border: 0; background: none;
		color: inherit; font: inherit; text-align: left; cursor: pointer; }
	#ctxMenu button:hover { background: var(--vscode-menu-selectionBackground, #094771); color: var(--vscode-menu-selectionForeground, #fff); }
	#ctxMenu button[disabled] { opacity: .4; cursor: default; background: none; }
	#ctxMenu .kb { opacity: .6; font-size: 11px; }
	#ctxMenu hr { border: 0; border-top: 1px solid var(--vscode-menu-separatorBackground, rgba(128,128,128,.3)); margin: 3px 0; }
${CANVAS_CSS}
</style>
</head>
<body>
<div class="top"><b id="file"></b>
	<span class="modes" hidden title="골격·목업은 2026-10-16 지시로 뺐다 — 디자인뷰는 실제 화면 하나(경계 끌기·칸 편집 모두 여기서)">
		<button id="mSkel">골격</button><button id="mDesign" title="서버 없이 소스만으로 그린 목업 — 클릭 = 소스로, 더블클릭 = 텍스트 수정">목업</button><button id="mLive" class="on" title="실제 화면 그대로 그리고 그 위에서 편집한다 — 클릭 = 선택, 더블클릭 = 글자, 우클릭 = 편집 메뉴, 팔레트 끌어 놓기">디자인</button>
	</span>
	<span class="modes" id="pickWrap" hidden><button id="pick" class="on" hidden title="켜짐: 클릭 = 컴포넌트 선택(소스·아웃라인 이동) / 꺼짐: 화면을 그대로 조작">선택</button><button id="scriptBtn" title="꺼짐(기본): 화면 시작 스크립트(onpageload)를 건너뛰어 조회·데이터 없이 틀만 그린다 — 그리드는 빈 줄 하나 / 켜짐: 실제 실행처럼 데이터까지">스크립트</button></span>
	<span class="modes" id="vpWrap" hidden title="렌더링 뷰포트 — 이 크기 그대로 그린다(축소 없음, 패널보다 크면 스크롤)">
		<select id="vpSel">
			<option value="1920x1080">1920</option>
			<option value="1600x900">1600</option>
			<option value="1366x768">1366</option>
			<option value="768x1024">태블릿</option>
			<option value="390x844">모바일</option>
		</select>
		<select id="zoomSel" title="보기 배율 — 맞춤 = 패널 폭에 맞게 줄여 한눈에(편집은 그대로 된다)">
			<option value="fit">맞춤</option>
			<option value="1">100%</option>
			<option value="0.9">90%</option>
			<option value="0.75">75%</option>
			<option value="0.67">67%</option>
			<option value="0.5">50%</option>
		</select>
	</span>
	<button id="refresh" title="새로고침" hidden>&#x21bb;</button>
	<button id="helpBtn" class="help-btn" title="도움말 — 조작법">?</button>
	<span class="hint help-pop" id="hint" hidden>목업(서버 없음) · 클릭 = 선택·소스·속성 뷰 · 더블클릭 = 텍스트 수정 · 팔레트 드롭 · Ctrl+X/C/V·Del · Ctrl+Z/Y</span></div>
<div id="stage"></div>
<div id="empty" hidden>data-m-layout 레이아웃이 없는 화면입니다.</div>
<div id="liveBar" hidden></div>
<div id="live" hidden></div>
<div id="ctxMenu" hidden></div>
<div id="editDlg" hidden>
	<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="editTitle">
		<div class="dlg-head"><span class="dlg-title" id="editTitle">텍스트 수정</span><span class="dlg-where" id="editWhere"></span></div>
		<div class="dlg-body">
			<span class="dlg-lbl">현재</span><div class="dlg-old" id="editOld"></div>
			<label class="dlg-lbl" for="editInput">바꿀 글자</label><input id="editInput" type="text" autocomplete="off" spellcheck="false">
			<div class="dlg-err" id="editErr"></div>
		</div>
		<div class="dlg-foot"><span class="dlg-hint">Enter = 소스에 반영 · Esc = 취소</span>
			<button type="button" class="btn-cancel" id="editCancel">취소</button><button type="button" class="btn-ok" id="editOk">확인</button></div>
	</div>
</div>

<script nonce="${nonce}">
${CANVAS_JS}
${MOCK_JS}
	const vscode = acquireVsCodeApi();
	let roots = [];
	let sel = null;                       // 선택된 칸 path key ('0.1.0') — 소스 갱신 재렌더에도 유지
	let curDoc = null;                    // 문서가 바뀌면(탭 전환) 선택 초기화
	let mode = 'live';                    // 'skel' 골격 | 'design' 목업 | 'live' 디자인(실제 화면) — 처음 열면 실제 화면 디자인(2026-10-16 지시 「목업이 실제와 너무 달라 편집이 불편」). 위 단추의 on·hint 도 같이 맞춰 둔다
	let render = null;                    // {url} | {reason} — 확장이 파일 경로로 계산해 보낸다
	let server = '';                      // moca.previewServerUrl
	let liveUrl = null;                   // 지금 iframe 에 떠 있는 화면 url (ts 제외 — 타이핑 재전송에 안 흔들리게)
	let aliveTimer = null;                // winpop beacon 감시 — 신호가 안 오면 "스크립트 미실행" 안내
	let gotBeacon = false;
	/* 초안 렌더링 + 더블버퍼 — 확장이 tree 메시지에 편집기 버퍼(draft, 저장 전)를 실어 보낸다. 바뀌면 뒷면 iframe 에
	   그리고(iframe 의 preview.js 가 화면 XHR 응답으로 초안을 돌려준다) loaded 가 오면 스크롤을 옮겨 바꿔치기한다. */
	let draftHtml = null;                 // 최신 편집기 버퍼
	let renderedDraft = null;             // 마지막으로 렌더에 쓴 버퍼 — 같으면 다시 그리지 않는다
	let nextFrame = null;                 // 렌더 중인 뒷면 iframe
	let renderAgain = false;              // 뒷면 렌더 중 또 바뀜 → 끝나고 한 번 더
	let pendingScroll = null;             // 앞면의 스크롤 위치 회신을 기다리는 콜백
	let scriptOn = false;                 // 화면 스크립트 실행 — 끄면(기본) 시작 처리 없이 틀만(2026-10-16 「데이터가 나오니 헷갈려」)
	let pickOn = true;                    // 렌더링 선택 모드 — 클릭이 화면 동작 대신 소스 이동
	let lastPick = null;                  // 소스 커서의 컴포넌트 — iframe (재)로드 후에도 하이라이트 복원
	let vpW = 1920, vpH = 1080;           // 렌더링 뷰포트 — 이 크기 그대로 그린다(축소 없음)

	const logHost = (t) => vscode.postMessage({ cmd: 'log', text: t });
	const iframeWin = () => { const f = document.getElementById('liveFrame'); return f && f.contentWindow; };
	function sendToScreen(m) { const w = iframeWin(); if (w) try { w.postMessage(Object.assign({ moca: 'winpop-cmd' }, m), server); } catch (e) { /* 아직 로드 전 */ } }
	function bar(msg) {
		const b = document.getElementById('liveBar');
		b.hidden = !msg || mode !== 'live';
		b.textContent = msg || '';
	}

	function setMode(m) {
		mode = m;
		document.getElementById('mSkel').classList.toggle('on', m === 'skel');
		document.getElementById('mDesign').classList.toggle('on', m === 'design');
		document.getElementById('mLive').classList.toggle('on', m === 'live');
		document.getElementById('refresh').hidden = m !== 'live';
		document.getElementById('pickWrap').hidden = m !== 'live';
		document.getElementById('vpWrap').hidden = m !== 'live';
		document.getElementById('hint').textContent = m === 'live'
			? '클릭 = 선택 · 더블클릭 = 글자 · 우클릭 = 편집 메뉴 · 팔레트 끌어 놓기 · Ctrl+X/C/V/D·Del·Alt+↑↓ · Ctrl+Z/Y'
			: m === 'design'
			? '목업(서버 없음) · 클릭 = 선택·소스·속성 뷰 · 더블클릭 = 텍스트 수정 · 팔레트 드롭 · Ctrl+X/C/V·Del · Ctrl+Z/Y'
			: '경계 드래그 = 소스의 data-m-layout 비율 수정 · 칸 클릭 = 소스로 이동 · 팔레트 드롭 · Ctrl+X/C/V·Del · Ctrl+Z/Y';
		document.getElementById('live').hidden = m !== 'live';
		if (m !== 'live') bar(null);
		const stageOn = m === 'skel' || m === 'design';
		document.getElementById('stage').hidden = !stageOn;
		document.getElementById('empty').hidden = m !== 'skel' || roots.some(r => !r.pseudo);
		logHost('모드: ' + m);
		saveState();
		if (stageOn) renderTree();                          // 골격↔디자인은 잎 내용이 다르다
		if (m === 'live') { updateLive(false); requestAnimationFrame(fitLive); }   // 방금 보이게 된 크기로 다시 맞춤
	}
	document.getElementById('mSkel').onclick = () => setMode('skel');
	document.getElementById('mDesign').onclick = () => setMode('design');
	document.getElementById('mLive').onclick = () => setMode('live');
	document.getElementById('refresh').onclick = () => updateLive(true);
	/* [?] 도움말 — 누르면 조작법 풍선, 다시 누르거나 다른 곳·Esc 면 닫힌다 */
	(function () {
		const hb = document.getElementById('helpBtn'), hp = document.getElementById('hint');
		if (!hb || !hp) return;
		const close = () => { hp.hidden = true; hb.classList.remove('on'); };
		hb.onclick = (e) => { e.stopPropagation(); hp.hidden = !hp.hidden; hb.classList.toggle('on', !hp.hidden); };
		window.addEventListener('mousedown', (e) => { if (!hp.hidden && e.target !== hb && !hp.contains(e.target)) close(); }, true);
		window.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
		window.addEventListener('blur', close);
	})();
	document.getElementById('scriptBtn').onclick = () => {
		scriptOn = !scriptOn;
		document.getElementById('scriptBtn').classList.toggle('on', scriptOn);
		updateLive(true);
	};
	document.getElementById('pick').onclick = () => {
		pickOn = !pickOn;
		document.getElementById('pick').classList.toggle('on', pickOn);
		sendToScreen({ cmd: 'pickmode', on: pickOn });
	};
	function applyVp(val, reload) {
		/* ★ 정규식 금지 — 이 스크립트는 템플릿 리터럴 속이라 \\d 의 백슬래시가 조리 과정에서 사라진다.
		   실제로 /^(\\d+)x(\\d+)$/ 가 /^(d+)x(d+)$/ 로 나가 뷰포트 클릭이 통째로 무반응이 됐다(2026-08-03). */
		const selEl = document.getElementById('vpSel');
		let found = false;
		for (const o of selEl.options) if (o.value === val) { found = true; break; }
		if (!found) val = '1920x1080';    // 목록에 없는 저장값(구 1280x800 등)은 기본으로
		const p2 = String(val || '').split('x');
		vpW = parseInt(p2[0], 10); vpH = parseInt(p2[1], 10);
		if (!vpW || !vpH) return;
		selEl.value = val;
		saveState();
		logHost('뷰포트: ' + val);
		if (reload) updateLive(true);     // 뷰포트가 바뀌면 다시 로드 — 엔진 모바일 판정까지 새로
	}
	document.getElementById('vpSel').onchange = (e) => applyVp(e.target.value, true);
	document.getElementById('zoomSel').onchange = (e) => { zoomSel = e.target.value; saveState(); fitLive(); };
	window.addEventListener('resize', () => fitLive());

	/* 재시작 복원용 저장 — 마지막 모드·뷰포트·문서. 복원 실행은 스크립트 맨 끝(모든 배선 뒤)에서 한다 */
	function saveState() {
		vscode.setState({ v: 2, doc: curDoc, mode: mode, vp: vpW + 'x' + vpH, zoom: zoomSel });   // v2 = 기본이 실제 화면 디자인으로 바뀐 뒤(옛 기억의 목업은 따르지 않는다)
	}

	/* iframe 을 뷰포트 크기 그대로 둔다 — 축소(scale)하지 않는다. 축소하면 글자·간격이 실물과 달라 보여
	   "실제와 다르게 나온다"는 오해를 낳았다(2026-09-10). 패널보다 크면 #live 가 스크롤한다. */
	/* 보기 배율(2026-10-16 「한 화면에 다 안 보이면 확대·축소로 전체 보기 + 편집」) — iframe 에 CSS zoom 을 건다.
	   iframe 안 좌표(클릭·끌기·칸 고르기)는 그대로라 편집이 그대로 된다. 맞춤 = 패널 폭에 맞춰 줄이기만(키우지 않는다) */
	let zoomSel = 'fit', liveZoom = 1;
	function fitLive() {
		const f = document.getElementById('liveFrame');
		if (!f) return;
		f.style.width = vpW + 'px';
		f.style.height = vpH + 'px';
		const live = document.getElementById('live');
		liveZoom = zoomSel === 'fit' ? Math.min(1, Math.max(0.2, ((live ? live.clientWidth : vpW) - 6) / vpW)) : (parseFloat(zoomSel) || 1);
		f.style.zoom = String(liveZoom);
	}

	/* 렌더링 모드 갱신 — force 는 같은 화면·같은 초안이라도 다시 그린다(새로고침 버튼).
	   항상 뒷면 iframe 에 그리고 loaded 가 오면 바꿔치기한다 — 앞면은 그동안 그대로라 깜박이지 않는다. */
	function updateLive(force) {
		const live = document.getElementById('live');
		if (!render || render.reason) {
			liveUrl = null;
			discardNext();
			live.innerHTML = '<div id="liveMsg">' + esc(render && render.reason || '화면 정보가 없습니다.') + '</div>';
			return;
		}
		const want = render.url;
		const draftChanged = draftHtml !== renderedDraft;
		if (!force && liveUrl === want && live.querySelector('#liveFrame') && !draftChanged) return;
		if (nextFrame) { renderAgain = true; return; }        // 뒷면 렌더 중 — 끝나면 최신 초안으로 한 번 더
		/* 서버 생존 확인 — 죽어 있으면 iframe 의 브라우저 오류 페이지 대신 안내를 띄운다 */
		fetch(server + '/', { mode: 'no-cors', cache: 'no-store' }).then(() => {
			if (mode !== 'live' || want !== render.url) return;   // 그 사이 모드·화면이 바뀜
			if (nextFrame) { renderAgain = true; return; }
			liveUrl = want;
			if (!live.querySelector('#liveFrame')) {
				const m = live.querySelector('#liveMsg');
				if (m) m.textContent = '렌더링 중…'; else live.insertAdjacentHTML('beforeend', '<div id="liveMsg">렌더링 중…</div>');
			}
			const f = document.createElement('iframe');
			f.className = 'next';
			f.style.width = vpW + 'px';
			f.style.height = vpH + 'px';
			nextFrame = f;
			renderedDraft = draftHtml;                         // 이 렌더에 쓰는 초안 — alive 가 오면 넘긴다
			live.appendChild(f);
			f.src = server + want + (want.indexOf('?') >= 0 ? '&' : '?') + 'draft=1' + (scriptOn ? '' : '&noscript=1') + '&_ts=' + Date.now();
			logHost('뒷면 렌더 시작: ' + server + want + ' @' + vpW + 'x' + vpH + (draftHtml == null ? ' (초안 없음 — 서버 파일)' : ' (초안 ' + draftHtml.length + '자)'));
			/* winpop 셸이면 alive/loaded 신호가 와야 한다 — 6초간 무소식 = 셸 스크립트가 안 돈 것 */
			gotBeacon = false;
			clearTimeout(aliveTimer);
			if (want.indexOf('winpop.html') >= 0) {
				aliveTimer = setTimeout(() => {
					if (mode === 'live' && nextFrame === f && !gotBeacon) {
						bar('화면 셸(winpop)에서 신호가 없습니다 — 서버가 구버전 winpop.html 을 주고 있거나, 이 환경에서 iframe 스크립트가 차단된 것일 수 있습니다.');
						logHost('winpop 신호 없음 (6초)');
						discardNext();
					}
				}, 6000);
			}
		}).catch(() => {
			if (mode !== 'live') return;
			liveUrl = null;
			discardNext();
			logHost('서버 연결 실패: ' + server);
			live.innerHTML = '<div id="liveMsg">로컬 서버(' + esc(server) + ')에 연결할 수 없습니다.'
				+ '<br>서버를 기동한 뒤 다시 시도하세요. <button id="retry">재시도</button></div>';
			live.querySelector('#retry').onclick = () => updateLive(true);
		});
	}
	/* 뒷면 iframe 을 버린다(오류·무응답) — 앞면은 그대로. 그 사이 초안이 또 바뀌었으면 다시 시도 */
	function discardNext() {
		clearTimeout(aliveTimer);
		if (nextFrame) { nextFrame.remove(); nextFrame = null; }
		if (renderAgain) { renderAgain = false; updateLive(true); }
	}
	/* 뒷면 → 앞면 바꿔치기 — 앞면의 스크롤 위치를 받아 새 iframe 에 옮긴 뒤 교체 */
	function swapFrames() {
		const nf = nextFrame;
		if (!nf) return;
		const old = document.getElementById('liveFrame');
		const finish = (list) => {
			if (!nf.parentNode) return;
			if (old && old !== nf) old.remove();
			nf.id = 'liveFrame';
			nf.className = '';
			nf.style.cssText = '';
			nextFrame = null;
			fitLive();
			const m = document.getElementById('liveMsg');
			if (m) m.remove();
			if (list) try { nf.contentWindow.postMessage({ moca: 'winpop-cmd', cmd: 'setscroll', list }, server); } catch (err) { /* 아직 준비 전 */ }
			bar(null);
			sendToScreen({ cmd: 'pickmode', on: pickOn });
			if (lastPick) sendToScreen({ cmd: 'highlight', pick: lastPick });
			if (renderAgain) { renderAgain = false; updateLive(true); }
		};
		if (old && old !== nf && old.contentWindow) {
			pendingScroll = finish;
			try { old.contentWindow.postMessage({ moca: 'winpop-cmd', cmd: 'getscroll' }, server); } catch (err) { /* 앞면이 응답 못 함 */ }
			setTimeout(() => { if (pendingScroll === finish) { pendingScroll = null; finish(null); } }, 300);
		} else finish(null);
	}
	/* function 선언이어야 한다 — 복원 경로가 스크립트 로드 중에 updateLive 를 부르므로 const 면 TDZ 로 죽는다 */
	function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

	function renderTree() {
		const stage = document.getElementById('stage');
		stage.innerHTML = '';
		const shown = mode === 'design' ? roots : roots.filter(r => !r.pseudo);   // pseudo(레이아웃 없는 화면의 body 전체)는 디자인만
		document.getElementById('empty').hidden = shown.length > 0 || mode !== 'skel';
		shown.forEach((r) => {
			const idx = roots.indexOf(r);
			const wrap = document.createElement('div');
			wrap.className = 'rootbox';
			wrap.appendChild(box(r, [idx]));
			stage.appendChild(wrap);
		});
		if (mode === 'design' && selOff != null) markSelOff(selOff);
	}

	function box(node, p) {
		const el = document.createElement('div');
		el.style.flex = '1 1 0';
		const key = p.join('.');
		el.dataset.key = key;
		if (node.kind === 'split') {
			el.className = 'cell';
			el.style.flexDirection = node.dir === 'h' ? 'row' : 'column';
			el.title = node.label;
			node.children.forEach((c, i) => {
				if (i) el.appendChild(gutter(node, p, i - 1));
				const child = box(c, p.concat(i));
				MocaCanvas.applyFlex(child, node.tokens[i] || '1');
				el.appendChild(child);
			});
		} else if (mode === 'design') {
			el.className = 'cell leaf design t-' + node.type;
			el.appendChild(mockRender(node.html || ''));
		} else {
			el.className = 'cell leaf t-' + node.type;
			el.textContent = node.label;
			const tag = document.createElement('span');
			tag.className = 'tag';
			tag.textContent = node.type === 'part' ? '' : node.type;
			el.appendChild(tag);
			el.dataset.off = String(node.range.start);                      // 골격 칸에 팔레트 드롭 — 칸(part)이면 안, 컴포넌트면 뒤
			el.dataset.container = node.type === 'part' || node.type === 'form' || node.type === 'widget' || node.type === 'tab' ? '1' : '0';
		}
		if (key === sel) el.classList.add('sel');   // className 할당 뒤에 붙여야 안 지워진다
		el.onclick = (e) => {
			e.stopPropagation();
			/* 디자인 모드 — 목업 요소 클릭은 그 요소의 여는 태그로(칸 자체가 아니라) */
			if (mode === 'design' && e.target.closest) {
				const m = e.target.closest('[data-off]');
				if (m && el.contains(m)) {
					const off = parseInt(m.dataset.off, 10);
					markSelOff(off);
					vscode.postMessage({ cmd: 'revealoff', off });
					return;
				}
			}
			sel = key;
			const cur = document.querySelector('.cell.sel');
			if (cur) cur.classList.remove('sel');
			el.classList.add('sel');
			vscode.postMessage({ cmd: 'reveal', start: node.reveal.start, end: node.reveal.end });
		};
		return el;
	}

	/* 고른 것을 화면 안으로(2026-09-18 지시) — 아웃라인·소스 커서로 고른 칸/요소가 스크롤 밖에 있으면 그만큼만 굴린다.
	   이미 보이면 건드리지 않는다 — 고를 때마다 화면이 튀면 보던 자리를 잃는다. scrollIntoView 를 쓰지 않는 이유는
	   그것이 스크롤 조상을 **모두** 굴려 iframe 바깥(셸)까지 움직이기 때문이다. */
	function revealSel(el) {
		if (!el) return;
		const root = document.scrollingElement || document.documentElement;
		let sc = el.parentElement;
		for (; sc; sc = sc.parentElement) {
			const st = getComputedStyle(sc);
			if (/(auto|scroll)/.test(st.overflowY) || /(auto|scroll)/.test(st.overflowX)) break;
		}
		if (!sc) sc = root;
		const r = el.getBoundingClientRect();
		const b = sc === root ? { top: 0, left: 0, bottom: window.innerHeight, right: window.innerWidth } : sc.getBoundingClientRect();
		const pad = 12;
		if (r.top < b.top + pad) sc.scrollTop += r.top - b.top - pad;
		else if (r.bottom > b.bottom - pad) sc.scrollTop += Math.min(r.top - b.top - pad, r.bottom - b.bottom + pad);
		if (r.left < b.left + pad) sc.scrollLeft += r.left - b.left - pad;
		else if (r.right > b.right - pad) sc.scrollLeft += Math.min(r.left - b.left - pad, r.right - b.right + pad);
	}

	/* ── 디자인 모드 — 소스 조각(data-m-off 주석)을 목업 DOM 으로. 정확한 재현이 아니라 "무엇이 어디 있는지" 보이는 밑그림 ── */
	let selOff = null;                    // 소스 커서·클릭으로 선택된 요소의 오프셋
	function markSelOff(off) {
		selOff = off;
		document.querySelectorAll('.mk-root .sel').forEach(x => x.classList.remove('sel'));
		if (off == null) return;
		const t = document.querySelector('.mk-root [data-off="' + off + '"]');
		if (t) { t.classList.add('sel'); revealSel(t); }
	}
	/* 목업 변환 자체는 공용 MocaMock(mockRender.js — 홈페이지 체험 페이지와 같은 코드) */
	const mockRender = (html) => MocaMock.render(html);
	/* ── 팔레트 드롭 — 디자인: 목업 요소 앞/뒤(comp) 또는 칸·td 안(cell) / 골격: 칸 안 ── */
	let dropMark = null;
	function clearDrop() { if (dropMark) { dropMark.classList.remove('drop-before', 'drop-after', 'drop-inside'); dropMark = null; } }
	function dragType(dt) {
		let type = '';
		try { type = dt.getData('application/vnd.moca.component'); } catch (e) { /* 없음 */ }
		if (!type) { try { const p = dt.getData('text/plain') || ''; if (p.indexOf('moca:') === 0) type = p.slice(5); } catch (e) { /* 없음 */ } }
		return type;
	}
	function hasMocaDrag(dt) { return dt && dt.types && (Array.from(dt.types).indexOf('application/vnd.moca.component') >= 0 || Array.from(dt.types).indexOf('text/plain') >= 0); }
	function dropTarget(e) {
		const stage = document.getElementById('stage');
		if (mode === 'design') {
			let host = e.target.closest ? e.target.closest('[data-off]') : null;
			while (host && !host.dataset.kind) host = host.parentElement ? host.parentElement.closest('[data-off]') : null;
			if (!host) {
				const cell = e.target.closest ? e.target.closest('.cell.leaf') : null;    // 목업 밖(칸 여백) → 그 칸의 첫 요소 안
				const first = cell ? cell.querySelector('.mk-root > [data-off]') : null;
				return first ? { off: parseInt(first.dataset.off, 10), where: 'inside', el: first } : null;
			}
			if (host.dataset.kind === 'cell') return { off: parseInt(host.dataset.off, 10), where: 'inside', el: host };
			const r = host.getBoundingClientRect();
			return { off: parseInt(host.dataset.off, 10), where: (e.clientY - r.top) < r.height / 2 ? 'before' : 'after', el: host };
		}
		if (mode === 'skel') {
			const cell = e.target.closest ? e.target.closest('.cell.leaf') : null;
			if (!cell || !cell.dataset.off) return null;
			return { off: parseInt(cell.dataset.off, 10), where: cell.dataset.container === '1' ? 'inside' : 'after', el: cell };
		}
		return null;
	}
	document.getElementById('stage').addEventListener('dragover', (e) => {
		if (!hasMocaDrag(e.dataTransfer)) return;
		const t = dropTarget(e);
		clearDrop();
		if (!t) return;
		e.preventDefault();
		e.dataTransfer.dropEffect = 'copy';
		t.el.classList.add('drop-' + t.where);
		dropMark = t.el;
	});
	document.getElementById('stage').addEventListener('dragleave', (e) => { if (!e.relatedTarget || !document.getElementById('stage').contains(e.relatedTarget)) clearDrop(); });
	document.getElementById('stage').addEventListener('drop', (e) => {
		const t = dropTarget(e);
		clearDrop();
		if (!t) return;
		const type = dragType(e.dataTransfer);
		if (!type) return;
		e.preventDefault(); e.stopPropagation();
		logHost('팔레트 드롭: ' + type + ' ' + t.where + ' @' + t.off);
		vscode.postMessage({ cmd: 'dropinsert', type, off: t.off, where: t.where });
	});

	/* ── 편집 단축키(디자인·골격) — Ctrl+X/C/V·Delete 는 선택 요소, Ctrl+Z/Y 는 편집기 undo/redo 로 ── */
	function selInfo() {                  // 현재 선택 → { off, where(붙여넣기 자리) }
		if (mode === 'design') {
			if (selOff == null) return null;
			let host = document.querySelector('.mk-root [data-off="' + selOff + '"]');
			while (host && !host.dataset.kind) host = host.parentElement ? host.parentElement.closest('[data-off]') : null;
			return { off: selOff, where: host && host.dataset.kind === 'cell' ? 'inside' : 'after' };
		}
		if (mode === 'skel') {
			const cell = document.querySelector('.cell.leaf.sel');
			if (!cell || !cell.dataset.off) return null;
			return { off: parseInt(cell.dataset.off, 10), where: cell.dataset.container === '1' ? 'inside' : 'after' };
		}
		return null;
	}
	window.addEventListener('keydown', (e) => {
		if (!document.getElementById('editDlg').hidden) return;            // 수정 모달은 자기 키를 쓴다
		const t = e.target;
		if (t && t.id === 'editInput') return;
		const ctrl = e.ctrlKey || e.metaKey;
		const k = e.key.toLowerCase();
		if (ctrl && k === 'z') { e.preventDefault(); vscode.postMessage({ cmd: e.shiftKey ? 'redo' : 'undo' }); return; }
		if (ctrl && k === 'y') { e.preventDefault(); vscode.postMessage({ cmd: 'redo' }); return; }
		if (mode !== 'design' && mode !== 'skel') return;
		const s = selInfo();
		if (ctrl && k === 'v') { e.preventDefault(); vscode.postMessage({ cmd: 'paste', off: s ? s.off : null, where: s ? s.where : null }); return; }
		if (!s) return;
		if (ctrl && k === 'd') { e.preventDefault(); vscode.postMessage({ cmd: 'dup', off: s.off }); return; }
		if (e.altKey && (k === 'arrowup' || k === 'arrowdown')) { e.preventDefault(); vscode.postMessage({ cmd: k === 'arrowup' ? 'up' : 'down', off: s.off }); return; }
		if (ctrl && k === 'c') { e.preventDefault(); vscode.postMessage({ cmd: 'copy', off: s.off }); }
		else if (ctrl && k === 'x') { e.preventDefault(); vscode.postMessage({ cmd: 'cut', off: s.off }); selOff = null; }
		else if (k === 'delete' || (k === 'backspace' && mode === 'design')) { e.preventDefault(); vscode.postMessage({ cmd: 'delete', off: s.off }); selOff = null; }
	}, true);

	/* hover 윤곽(가장 안쪽만) + 더블클릭 텍스트 수정 */
	let hoverMk = null;
	document.getElementById('stage').addEventListener('mouseover', (e) => {
		if (mode !== 'design' || !e.target.closest) return;
		const m = e.target.closest('[data-off]');
		if (hoverMk === m) return;
		if (hoverMk) hoverMk.classList.remove('mk-hover');
		hoverMk = m;
		if (m) m.classList.add('mk-hover');
	});
	document.getElementById('stage').addEventListener('mouseleave', () => { if (hoverMk) { hoverMk.classList.remove('mk-hover'); hoverMk = null; } });
	document.getElementById('stage').addEventListener('dblclick', (e) => {
		if (mode !== 'design') return;
		const own = (x) => { let s = ''; Array.from(x.childNodes).forEach(c => { if (c.nodeType === 3) s += c.nodeValue; }); return s.trim().split(' ').filter(Boolean).join(' '); };
		let tEl = e.target.nodeType === 1 ? e.target : e.target.parentElement;
		const stage = document.getElementById('stage');
		while (tEl && tEl !== stage && !own(tEl)) tEl = tEl.parentElement;
		if (!tEl || tEl === stage || tEl.classList.contains('mk-badge') || tEl.classList.contains('mk-rn')) return;
		const host = tEl.closest('[data-off]');
		if (!host) return;
		e.preventDefault(); e.stopPropagation();
		openEditDlg(null, own(tEl), host.title || '');
		editCtx.off = parseInt(host.dataset.off, 10);
	});

	/* ── 우클릭 편집 메뉴(2026-10-16 — WebSquare 디자이너와 같은 항목) ──
	   대상 = { picks }(실제 화면 — 확장이 소스 위치를 찾는다) 또는 { off, where }(목업·골격). 명령은 단축키와 같은 확장 처리로 간다 */
	let ctxTarget = null;
	const CTX_ITEMS = [
		['source', '소스로 이동', ''], null,
		['up', '위로', 'Alt+↑'], ['down', '아래로', 'Alt+↓'], ['dup', '복제', 'Ctrl+D'], null,
		['copy', '복사', 'Ctrl+C'], ['cut', '잘라내기', 'Ctrl+X'], ['paste', '붙여넣기', 'Ctrl+V'], ['delete', '삭제', 'Del'], null,
		['undo', '되돌리기', 'Ctrl+Z'], ['redo', '다시 하기', 'Ctrl+Y']
	];
	/* 칸 메뉴(2026-10-16) — 폼 칸: 가로 병합(colspan)·열/행 / 그리드 열: 열 넣기·옮기기·지우기·같은 값 세로 병합.
	   브라우저 단축키(Ctrl+Shift+R·I·U)와 겹치지 않게 화살표 단축키를 쓴다 */
	const CELL_ITEMS = {
		form: [['c:merge', '병합', 'Ctrl+M'], ['c:split', '병합 풀기', ''], null,
			['c:colL', '열 넣기 (왼쪽)', 'Ctrl+Shift+←'], ['c:colR', '열 넣기 (오른쪽)', 'Ctrl+Shift+→'],
			['c:rowU', '행 넣기 (위)', 'Ctrl+Shift+↑'], ['c:rowD', '행 넣기 (아래)', 'Ctrl+Shift+↓'], null,
			['c:delCol', '열 지우기', 'Alt+C'], ['c:delRow', '행 지우기', 'Alt+R'], null,
			['source', '소스로 이동', ''], ['undo', '되돌리기', 'Ctrl+Z'], ['redo', '다시 하기', 'Ctrl+Y']],
		grid: [['c:hmerge', '본문 칸 병합 (가로)', 'Ctrl+M'], ['c:hsplit', '본문 칸 병합 풀기', ''], null,
			['c:merge', '머리글 병합 (그룹 머리글)', 'Ctrl+M (머리글)'], ['c:split', '머리글 병합 풀기', ''], null,
			['c:colL', '열 넣기 (왼쪽)', 'Ctrl+Shift+←'], ['c:colR', '열 넣기 (오른쪽)', 'Ctrl+Shift+→'],
			['c:moveL', '열 왼쪽으로', 'Alt+←'], ['c:moveR', '열 오른쪽으로', 'Alt+→'], null,
			['c:colmerge', '같은 값 세로 병합 켜기/끄기', 'Ctrl+M (본문 한 칸)'], null,
			['c:delCol', '열 지우기', 'Alt+C'], null,
			['c:rename', '그룹 이름 바꾸기', '더블클릭'], ['c:toShort', '최신 문법(단축 선언)으로 바꾸기', ''], null,
			['source', '소스로 이동', ''], ['undo', '되돌리기', 'Ctrl+Z'], ['redo', '다시 하기', 'Ctrl+Y']]
	};
	/* 그룹 머리글 이름 — 글자 고치기 대화상자를 그대로 쓰고, 확정하면 칸 편집(rename)으로 보낸다 */
	function openCellRename(t) {
		const op = t.op || 'rename';
		openEditDlg(t.picks, String(t.text || (op === 'rename' ? '그룹' : '')), (op === 'rename' ? '그룹 머리글 이름 · ' : '열 제목 · ') + (t.label || ''));
		editCtx.cellop = { picks: t.picks, kind: t.kind, cells: t.cells, op };
	}
	function showCtx(x, y, target) {
		ctxTarget = target;
		const m = document.getElementById('ctxMenu');
		const has = !!(target && (target.picks || target.off != null));
		const items = (target && target.cells && CELL_ITEMS[target.kind]) || CTX_ITEMS;
		m.innerHTML = (target && target.label ? '<div class="ctx-head">' + esc(target.label) + '</div>' : '')
			+ items.map((it) => it ? '<button type="button" data-op="' + it[0] + '"' + (!has && it[0] !== 'paste' && it[0] !== 'undo' && it[0] !== 'redo' ? ' disabled' : '') + '><span>' + it[1] + '</span><span class="kb">' + it[2] + '</span></button>' : '<hr>').join('');
		m.hidden = false;
		const r = m.getBoundingClientRect();
		m.style.left = Math.max(4, Math.min(x, window.innerWidth - r.width - 4)) + 'px';
		m.style.top = Math.max(4, Math.min(y, window.innerHeight - r.height - 4)) + 'px';
	}
	function hideCtx() { document.getElementById('ctxMenu').hidden = true; ctxTarget = null; }
	document.getElementById('ctxMenu').addEventListener('click', (e) => {
		const b = e.target.closest ? e.target.closest('button[data-op]') : null;
		if (!b || b.disabled) return;
		const op = b.dataset.op, t = ctxTarget;
		hideCtx();
		if (op === 'undo' || op === 'redo') { vscode.postMessage({ cmd: op }); return; }
		if (t && t.cells) {
			if (op === 'source') vscode.postMessage({ cmd: 'cellreveal', picks: t.picks, kind: t.kind, cells: t.cells });
			else if (op === 'c:rename') openCellRename(t);
			else if (op.indexOf('c:') === 0) vscode.postMessage({ cmd: 'cellop', op: op.slice(2), picks: t.picks, kind: t.kind, cells: t.cells });
			return;
		}
		if (t && t.picks) { vscode.postMessage({ cmd: 'liveop', op, picks: t.picks }); return; }
		if (!t || t.off == null) { if (op === 'paste') vscode.postMessage({ cmd: 'paste', off: null }); return; }
		if (op === 'source') vscode.postMessage({ cmd: 'revealoff', off: t.off });
		else if (op === 'paste') vscode.postMessage({ cmd: 'paste', off: t.off, where: t.where || 'after' });
		else { vscode.postMessage({ cmd: op, off: t.off }); if (op === 'cut' || op === 'delete') selOff = null; }
	});
	window.addEventListener('mousedown', (e) => { if (!e.target.closest || !e.target.closest('#ctxMenu')) hideCtx(); }, true);
	window.addEventListener('blur', hideCtx);
	/* 웹뷰(디자인뷰 틀)에 포커스가 있을 때의 Ctrl+S — 저장으로 넘긴다(Ctrl+Shift+S = 모두 저장) */
	window.addEventListener('keydown', (e) => {
		if (!(e.ctrlKey || e.metaKey) || String(e.key).toLowerCase() !== 's') return;
		e.preventDefault();
		vscode.postMessage({ cmd: 'save', all: e.shiftKey });
	});
	window.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideCtx(); });
	/* 목업·골격에서도 같은 메뉴 — 누른 요소(data-off)를 고르고 연다 */
	document.getElementById('stage').addEventListener('contextmenu', (e) => {
		e.preventDefault();
		let t = null;
		if (mode === 'design') {
			const m = e.target.closest ? e.target.closest('[data-off]') : null;
			if (m) { const off = parseInt(m.dataset.off, 10); markSelOff(off); vscode.postMessage({ cmd: 'revealoff', off }); t = selInfo(); if (t) t.label = m.title || ''; }
		} else if (mode === 'skel') {
			const cell = e.target.closest ? e.target.closest('.cell.leaf') : null;
			if (cell && cell.dataset.off) t = { off: parseInt(cell.dataset.off, 10), where: cell.dataset.container === '1' ? 'inside' : 'after', label: cell.title || '' };
		}
		showCtx(e.clientX, e.clientY, t);
	});

	function gutter(node, p, i) {
		return MocaCanvas.gutter(node.dir === 'h', i,
			() => node.children.map((_, k) => node.tokens[k] || '1'),
			(toks) => { node.tokens = toks; },
			(toks) => vscode.postMessage({ cmd: 'ratio', path: p, tokens: toks }));
	}

	/* ── 텍스트 수정 모달 — 렌더 화면(iframe) 더블클릭 → 여기(패널 중앙) 에서 입력 → 확장이 소스 교체 ──
	   ★ 이 스크립트는 템플릿 리터럴 속 — 백슬래시 정규식·백틱 금지(위 applyVp 주석 참고). */
	let editCtx = null;                   // { picks, text } — 열려 있는 모달의 대상
	function openEditDlg(picks, text, where) {
		logHost('editDlg 열기: "' + text + '" @ ' + where);
		editCtx = { picks, text };
		document.getElementById('editWhere').textContent = where;
		document.getElementById('editOld').textContent = text;
		document.getElementById('editErr').textContent = '';
		const inp = document.getElementById('editInput');
		inp.value = text;
		document.getElementById('editDlg').hidden = false;
		setTimeout(() => { inp.focus(); inp.select(); }, 0);
	}
	function closeEditDlg(commit) {
		const dlg = document.getElementById('editDlg');
		if (dlg.hidden || !editCtx) { logHost('editDlg close 무시 — hidden=' + dlg.hidden + ' ctx=' + !!editCtx); return; }
		if (commit) {
			const v = document.getElementById('editInput').value.trim().split(' ').filter(Boolean).join(' ');
			if (!v && editCtx.cellop && editCtx.cellop.op !== 'label') { document.getElementById('editErr').textContent = '그룹 이름은 비울 수 없습니다 — 그룹을 없애려면 「머리글 병합 풀기」를 쓰세요.'; return; }
			logHost('editDlg 확정: "' + editCtx.text + '" → "' + v + '"' + (v === editCtx.text ? ' (변경 없음)' : ''));
			if (v !== editCtx.text) {
				if (editCtx.cellop) vscode.postMessage(Object.assign({ cmd: 'cellop', op: 'rename', name: v }, editCtx.cellop, { name: v }));   // 그룹 머리글 이름
				else if (editCtx.off != null) vscode.postMessage({ cmd: 'edittext', off: editCtx.off, text: editCtx.text, newText: v });   // 디자인 모드
				else vscode.postMessage({ cmd: 'edit', picks: editCtx.picks, text: editCtx.text, newText: v });                    // 렌더링 모드
			}
		} else logHost('editDlg 취소');
		dlg.hidden = true;
		editCtx = null;
	}
	document.getElementById('editOk').onclick = () => closeEditDlg(true);
	document.getElementById('editCancel').onclick = () => closeEditDlg(false);
	/* Enter/Esc 는 창 어디에 포커스가 있어도 잡는다(모달이 열려 있는 동안) — 입력칸 밖에 포커스가 남는 경우 대비 */
	window.addEventListener('keydown', (e) => {
		if (document.getElementById('editDlg').hidden) return;
		if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); closeEditDlg(true); }
		else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeEditDlg(false); }
	}, true);
	/* 배경 클릭으로는 닫지 않는다 — 입력 도중 실수로 밖을 눌러 글자를 잃는 일이 있어 취소·Esc 로만 닫는다(2026-09-10 피드백).
	   대신 배경 클릭은 입력칸으로 포커스를 되돌린다. */
	document.getElementById('editDlg').addEventListener('mousedown', (e) => {
		if (e.target.id === 'editDlg') { e.preventDefault(); document.getElementById('editInput').focus(); }
	});

	window.addEventListener('message', (e) => {
		/* winpop 셸(iframe)의 진행 신호 — 확장 메시지와 달리 e.origin 이 서버다 */
		if (e.data && e.data.moca === 'winpop') {
			if (e.origin !== server) return;
			const curF = document.getElementById('liveFrame');
			const fromNext = !!(nextFrame && e.source === nextFrame.contentWindow);
			const fromCur = !!(curF && e.source === curF.contentWindow);
			if (!fromNext && !fromCur) return;                 // 이미 버린 iframe 의 늦은 신호
			if (fromNext) gotBeacon = true;
			if (e.data.state !== 'pick' && e.data.state !== 'scroll') logHost('winpop ' + e.data.state + (fromNext ? ' (뒷면)' : '') + (e.data.msg ? ' — ' + e.data.msg : ''));
			if (e.data.state === 'alive' && fromNext && draftHtml != null) {   // 뒷면이 떴다 → 편집기 버퍼(초안) 전달
				try { nextFrame.contentWindow.postMessage({ moca: 'winpop-cmd', cmd: 'draft', html: draftHtml }, server); } catch (err) { /* 준비 전 */ }
			}
			if (e.data.state === 'error') {
				var em = String(e.data.msg || '');
				bar('화면 오류: ' + em + (em.indexOf('AUTH_REQUIRED') >= 0
					? ' — 렌더링 모드는 미리보기 인증 모드로 기동한 서버가 필요합니다. 태스크 「MOCA: 서버 기동」/F5 로 띄우거나, 직접 기동하면 환경변수 MOCA_PREVIEW=1 을 주세요.'
					: ''));
				if (fromNext) discardNext();                   // 앞면은 그대로 둔다
			}
			if (e.data.state === 'loaded' && fromNext) swapFrames();   // 뒷면 완성 → 바꿔치기(선택 모드·하이라이트는 거기서)
			if (e.data.state === 'scroll' && fromCur && pendingScroll) { const fn = pendingScroll; pendingScroll = null; fn(e.data.list); }
			if (e.data.state === 'pick') vscode.postMessage({ cmd: 'pick', picks: e.data.picks, text: e.data.text || null });
			if (e.data.state === 'editreq') openEditDlg(e.data.picks, String(e.data.text || ''), e.data.where || '');
			/* 실제 화면 안에서 누른 단축키·우클릭·팔레트 놓기(엔진 preview.js 가 넘김, 2026-10-16) */
			if (e.data.state === 'key' && fromCur && e.data.op === 'save') { vscode.postMessage({ cmd: 'save', all: !!e.data.all }); return; }
			if (e.data.state === 'key' && fromCur) {
				if (e.data.op === 'undo' || e.data.op === 'redo') vscode.postMessage({ cmd: e.data.op });
				else if (e.data.picks || e.data.op === 'paste') vscode.postMessage({ cmd: 'liveop', op: e.data.op, picks: e.data.picks });
			}
			if (e.data.state === 'ctx' && fromCur) {
				const fr = curF.getBoundingClientRect();
				showCtx(fr.left + e.data.x * liveZoom, fr.top + e.data.y * liveZoom, { picks: e.data.picks, label: e.data.label || '', kind: e.data.kind, cells: e.data.cells, text: e.data.text });
			}
			if (e.data.state === 'cellpick' && fromCur) vscode.postMessage({ cmd: 'cellreveal', picks: e.data.picks, kind: e.data.kind, cells: e.data.cells });
			if (e.data.state === 'cellrename' && fromCur) openCellRename({ picks: e.data.picks, kind: e.data.kind, cells: e.data.cells, text: e.data.text, label: e.data.label, op: e.data.op });
			if (e.data.state === 'ratio' && fromCur) vscode.postMessage({ cmd: 'liveratio', picks: e.data.picks, tokens: e.data.tokens });
			if (e.data.state === 'colwidth' && fromCur) vscode.postMessage({ cmd: 'cellop', op: 'width', picks: e.data.picks, kind: 'grid', cells: [], widths: e.data.widths });
			if (e.data.state === 'cellkey' && fromCur) vscode.postMessage({ cmd: 'cellop', op: e.data.op, picks: e.data.picks, kind: e.data.kind, cells: e.data.cells });
			if (e.data.state === 'drop' && fromCur && e.data.type) vscode.postMessage({ cmd: 'liveop', op: 'drop', picks: e.data.picks, where: e.data.where, type: e.data.type });
			return;
		}
		if (e.data.cmd === 'select') {           // 소스 커서 → 칸 선택 표시 (reveal 을 되쏘지 않는다 — 루프 방지)
			sel = e.data.path;
			const cur = document.querySelector('.cell.sel');
			if (cur) cur.classList.remove('sel');
			if (sel != null) {
				const el = document.querySelector('[data-key="' + sel + '"]');
				if (el) { el.classList.add('sel'); revealSel(el); }   // 고른 칸이 스크롤 밖이면 보이게 굴린다
			}
			lastPick = e.data.pick || null;      // 렌더링 모드: 소스 커서의 컴포넌트를 화면에서도 표시
			if (mode === 'live' && lastPick) sendToScreen({ cmd: 'highlight', pick: lastPick });
			if (mode === 'design') markSelOff(e.data.off == null ? null : e.data.off);   // 디자인 모드: 목업 요소 강조
			return;
		}
		if (e.data.cmd === 'settext') {          // VS Code 입력창에서 확정 → 화면 글자 먼저 반영(저장은 별도)
			sendToScreen({ cmd: 'settext', text: e.data.text, newText: e.data.newText });
			return;
		}
		if (e.data.cmd === 'saved') {            // 저장 — 초안이 이미 그려져 있으니 다시 그리지 않는다(↻ 는 전체 다시 로드)
			return;
		}
		if (e.data.cmd !== 'tree') return;
		if (e.data.doc !== curDoc) { curDoc = e.data.doc; sel = null; lastPick = null; saveState(); }
		document.getElementById('file').textContent = e.data.file || '';
		roots = e.data.roots;
		render = e.data.render || null;
		server = e.data.server || server;
		if (e.data.draft != null) draftHtml = e.data.draft;   // 편집기 버퍼(저장 전) — 렌더링 모드의 초안
		renderTree();
		if (mode === 'live') updateLive(false);   // 탭 전환이면 url 이, 타이핑이면 초안이 바뀌어 뒷면에 다시 그린다
	});

	/* ── 재시작 복원 — 반드시 맨 끝: 위의 배선(메시지 수신 등)이 전부 선 다음에 실행해야 하고,
	   여기서 뭐가 터져도 패널이 통째로 죽지 않게 감싼다 (실제로 TDZ 로 전멸한 사고가 있었다) ── */
	try {
		const prev = vscode.getState();
		if (prev) {
			if (prev.vp) applyVp(prev.vp, false);
			if (prev.zoom) { zoomSel = prev.zoom; const zs = document.getElementById('zoomSel'); if (zs) zs.value = prev.zoom; }
			/* 골격·목업을 뺐다(2026-10-16) — 기억해 둔 모드와 상관없이 늘 실제 화면이다 */   // v2 전 기억(목업이 기본이던 때)은 따르지 않는다 — 아래가 원래 주석:   // 전에 고른 모드로 — 골격도 포함한다(기본이 디자인이 된 뒤로). render 정보는 곧 오는 tree 메시지가 채운다
		}
		setMode(mode);   // 처음 여는 판도 단추·hint·영역을 지금 모드에 맞춘다
	} catch (err) { logHost('상태 복원 실패: ' + err); }
</script>
</body>
</html>`;
}

module.exports = { openPreview, restore, selectAt, previewHtml, revealRange };

};
__mods["propertyView"] = function (module, exports, require) {
/*
 * propertyView.js — 「MOCA 속성」 사이드바 뷰 (WebviewView)
 * ==========================================================================
 * 소스 커서가 있는 MOCA 컴포넌트의 속성을 왼쪽(이름) / 오른쪽(값) 표로 보여주고, 값을 고치면 소스의 여는 태그를 편집한다.
 *   - 선택 기준은 소스 커서 하나(extension.js 의 선택 동기화 허브가 selectAt 을 부른다) — 미리보기 클릭·Outline 클릭도
 *     결국 소스 선택을 움직이므로 어느 쪽에서 골라도 이 뷰가 따라온다.
 *   - 속성 목록은 카탈로그(model.listAttrs)에서: 기본(타입·id·class) → 컴포넌트 속성 → 이벤트 → 기타(태그에만 있는 속성).
 *     허용값(attrValues)이 있으면 드롭다운, 아니면 텍스트. 설명은 툴팁.
 *   - 값 편집 → attrEdit.setAttrEdit 로 여는 태그만 고친다(있으면 교체·없으면 추가·비우면 삭제). 편집 전 문서가 깨끗했으면
 *     저장까지 한다(속성은 렌더링에 영향을 주므로 미리보기가 다시 로드되게 — 텍스트 편집의 quiet 저장과 다르다).
 */
const vscode = require('vscode');
const VS = require('./viewStyle');   // 네 뷰 공통 스타일·문구 표준
const model = require('./model');
const { parseOpenTag, setAttrEdit, nodeAt, unescapeAttr } = require('./attrEdit');
const { inferValues, inferExample } = require('./attrHints');
const datasetModel = require('./datasetModel');

let _view = null;
let _store = null;
let _doc = null;
let _offset = 0;
let _nodeStart = -1;                 // 마지막으로 보여준 노드의 openStart — 편집 시 같은 노드를 다시 찾는 열쇠
let _timer = null;
let _out = null;

const isScreenDoc = (doc) => doc && doc.uri.scheme === 'file' && /\.(html|jsp)$/i.test(doc.fileName);

function log(s) {
	if (!_out) _out = vscode.window.createOutputChannel('MOCA 속성');
	_out.appendLine(new Date().toTimeString().slice(0, 8) + ' ' + s);
}

function activate(context, store) {
	_store = store;
	const provider = {
		resolveWebviewView(view) {
			_view = view;
			view.webview.options = { enableScripts: true };
			view.webview.html = html();
			view.webview.onDidReceiveMessage(onMessage);
			view.onDidChangeVisibility(() => { if (view.visible) render(); });
			view.onDidDispose(() => { _view = null; });
			render();
		}
	};
	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider('mocaProps', provider),
		vscode.workspace.onDidChangeTextDocument((e) => {
			if (!_doc || e.document !== _doc) return;
			clearTimeout(_timer);
			_timer = setTimeout(render, 300);
		}),
		vscode.window.onDidChangeActiveTextEditor((ed) => {
			if (ed && isScreenDoc(ed.document) && ed.document !== _doc) selectAt(ed.document, ed.document.offsetAt(ed.selection.active));
		}),
		vscode.workspace.onDidCloseTextDocument((doc) => { if (doc === _doc) { _doc = null; render(); } }),
		store.onDidChange(() => render())
	);
	const ed = vscode.window.activeTextEditor;
	if (ed && isScreenDoc(ed.document)) selectAt(ed.document, ed.document.offsetAt(ed.selection.active));
}

/** 소스 커서 → 이 위치의 컴포넌트 속성 표시 (extension.js 선택 동기화 허브가 부른다) */
function selectAt(doc, offset) {
	if (!isScreenDoc(doc)) return;
	_doc = doc;
	_offset = offset;
	render();
}

/* ── 모델 만들기 ─────────────────────────────────────────────────────────── */

function buildModel() {
	if (!_doc) return { empty: '화면 HTML 을 열고 컴포넌트 안에 커서를 두세요.' };
	const text = _doc.getText();
	const node = nodeAt(text, _offset);
	if (!node) { _nodeStart = -1; return { empty: '커서 위치에 MOCA 컴포넌트가 없습니다.' }; }
	_nodeStart = node.openStart;

	const { attrs } = parseOpenTag(text, node.openStart, node.openEnd);
	const present = new Map(attrs.map((a) => [a.name.toLowerCase(), a]));
	const used = new Set();
	/* 한 행 — values 는 카탈로그 attrValues(확정, select) 가 우선, 없으면 설명문에서 추론(attrHints).
	   free 면 자유 입력이 섞인 열거라 select 대신 입력칸+제안 목록(datalist). example 은 빈 칸의 placeholder. */
	const row = (name, opt) => {
		const a = present.get(String(name).toLowerCase());
		used.add(String(name).toLowerCase());
		const r = Object.assign({
			name, present: !!a, value: a ? unescapeAttr(a.value == null ? '' : a.value) : '',
			desc: '', values: [], free: false, readonly: false, isEvent: false, example: ''
		}, opt || {});
		if (!r.values.length) {
			const inf = inferValues(r.desc, r.isEvent);
			if (inf) { r.values = inf.values; r.free = inf.free; }
		}
		if (!r.example) r.example = inferExample(r.name, r.desc, r.values, r.isEvent);
		return r;
	};

	const comp = (node.kind === 'component' && _store && _store.ready) ? model.componentByType(_store.index, node.type) : null;
	const groups = [];

	/* 기본 */
	const basic = [];
	if (node.kind === 'component') basic.push(row('data-m-type', { readonly: true, desc: 'MOCA 컴포넌트 타입 — 여기서는 바꾸지 않는다(소스에서 수정)' }));
	basic.push(row('id', { desc: '컴포넌트 ID — 스크립트에서 $p.get(id) 로 잡는다' }));
	basic.push(row('class', { desc: comp && comp.def.cls ? '화면이 붙여야 하는 class: ' + comp.def.cls : 'CSS class' }));
	if (present.has('data-m-layout-part') || node.kind === 'part') basic.push(row('data-m-layout-part', { desc: '레이아웃 칸 번호(부모 layout 의 몇 번째 칸인가)' }));
	if (present.has('data-m-layout')) basic.push(row('data-m-layout', { desc: '레이아웃 방향·비율 토큰 — vfit:auto, h5:5 같은 꼴' }));
	groups.push({ title: '기본', rows: basic });

	/* 카탈로그 속성·이벤트 */
	if (comp) {
		const attrRows = [], evRows = [];
		for (const leaf of model.listAttrs(comp.def, 'root')) {
			const attrName = String(leaf.attr);
			let values = leaf.isEvent ? [] : model.valuesFor(comp.def, leaf.keyPath);
			/* data-m-dataset — 허용값은 카탈로그가 아니라 **이 문서의 데이터셋 id** 다 */
			if (String(leaf.attr).toLowerCase() === 'data-m-dataset') values = datasetChoices(text);
			const bucket = leaf.isEvent ? evRows : attrRows;
			if (attrName.endsWith('*')) {                       // 번호 접미사 속성군 (data-m-toolbarbtn1, 2 …)
				const prefix = attrName.slice(0, -1).toLowerCase();
				const matches = attrs.filter((a) => a.name.toLowerCase().startsWith(prefix));
				if (matches.length) for (const a of matches) bucket.push(row(a.name, { desc: leaf.desc, values, isEvent: leaf.isEvent }));
				else bucket.push(row(attrName.slice(0, -1) + '1', { desc: (leaf.desc || '') + ' — 번호 접미사 속성군(1부터, 필요하면 소스에서 2·3… 추가)', values, isEvent: leaf.isEvent }));
				continue;
			}
			if (used.has(attrName.toLowerCase())) continue;
			bucket.push(row(attrName, { desc: leaf.desc, values, isEvent: leaf.isEvent }));
		}
		groups.push({ title: comp.name + ' 속성', rows: attrRows });
		if (evRows.length) groups.push({ title: '이벤트', rows: evRows });
	}

	/* 태그에는 있는데 위에 안 나온 속성 */
	const others = attrs.filter((a) => !used.has(a.name.toLowerCase())).map((a) => row(a.name, { desc: '카탈로그에 없는 속성(HTML 표준·프로젝트 고유)' }));
	if (others.length) groups.push({ title: '기타 (태그에 있는 속성)', rows: others });

	const title = (node.kind === 'part' ? '칸 ' + node.part : node.type) + (node.id ? '#' + node.id : '');
	const sub = comp ? comp.name + (comp.def.desc ? ' — ' + comp.def.desc : '')
		: node.kind === 'part' ? '레이아웃 칸 — 컴포넌트가 아니라 배치 자리'
		: (_store && _store.ready ? '카탈로그에 없는 타입' : '카탈로그 로드 전');
	return { title, sub, groups, key: _doc.uri.toString() + '#' + node.openStart };
}

/** 문서 안의 데이터셋 → 속성 드롭다운 항목 [{value, desc}] */
function datasetChoices(text) {
	try {
		return datasetModel.listDatasets(text).datasets
			.filter((d) => d.id)
			.map((d) => ({ value: d.id, desc: d.id + ' 데이터셋 · ' + (d.mode === 'json' ? d.json.cols.length : d.columns.length) + '열' }));
	} catch (e) { return []; }
}

function render() {
	if (!_view) return;
	try { _view.webview.postMessage(Object.assign({ cmd: 'model' }, buildModel())); }
	catch (e) { log('render 실패: ' + (e && e.message)); }
}

/* ── 편집 ─────────────────────────────────────────────────────────────── */

async function onMessage(msg) {
	if (!msg) return;
	if (msg.cmd === 'ready') { render(); return; }
	if (!_doc) return;
	if (msg.cmd === 'set' || msg.cmd === 'remove') {
		const text = _doc.getText();
		const { nodes } = require('./structure').parseStructure(text);
		const node = nodes.find((n) => n.openStart === _nodeStart) || nodeAt(text, _offset);
		if (!node) { log('편집 대상 노드를 찾지 못했습니다'); return; }
		const value = msg.cmd === 'remove' || msg.value === '' ? null : String(msg.value);
		const e = setAttrEdit(text, node.openStart, node.openEnd, msg.name, value);
		if (!e) return;
		const we = new vscode.WorkspaceEdit();
		we.replace(_doc.uri, new vscode.Range(_doc.positionAt(e.start), _doc.positionAt(e.end)), e.text);
		const ok = await vscode.workspace.applyEdit(we);
		log((value === null ? '삭제 ' : '설정 ') + msg.name + (value === null ? '' : '="' + value + '"') + ' @' + (node.type || '칸') + (node.id ? '#' + node.id : '') + ' → ' + (ok ? '적용' : '실패'));
		if (!ok) { vscode.window.showWarningMessage('MOCA 속성: 소스 편집을 적용하지 못했습니다 (' + msg.name + ')'); return; }
		_offset = node.openStart + 1;                     // 같은 노드에 머문다(커서가 태그 밖으로 밀려도)
		/* 저장하지 않는다 — 편집기 버퍼만 고친다. 렌더링 모드가 버퍼(초안)를 그대로 그리므로 곧바로 반영된다(깜박임 없음).
		   저장은 사용자의 Ctrl+S (2026-09-10 — 자동 저장·"미저장 변경 있어 저장 안 함" 혼선을 없앴다). */
		return;
	}
	if (msg.cmd === 'reveal') {                            // 속성명 클릭 → 소스의 그 속성으로
		const text = _doc.getText();
		const { nodes } = require('./structure').parseStructure(text);
		const node = nodes.find((n) => n.openStart === _nodeStart) || nodeAt(text, _offset);
		if (!node) return;
		const { attrs } = parseOpenTag(text, node.openStart, node.openEnd);
		const a = attrs.find((x) => x.name.toLowerCase() === String(msg.name).toLowerCase());
		const s = a ? a.start : node.openStart, en = a ? a.end : node.openEnd;
		require('./layoutPreview').revealRange(_doc, s, en);
	}
}

/* ── 웹뷰 문서 ────────────────────────────────────────────────────────── */

function html() {
	const nonce = String(Date.now()) + Math.random().toString(36).slice(2);
	return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
${VS.CSS}
	/* 데이터셋 뷰와 같은 문법 — 위에서부터 컴포넌트 한 줄 · 검색 줄 · 그룹 박스(표). 파일명은 쓰지 않는다. 세로로 꽉 채운다 */
	html, body { height: 100%; }
	body { display: flex; flex-direction: column; box-sizing: border-box; padding-top: 6px; }
	#empty:empty { display: none; }
	#head { flex: 0 0 auto; display: flex; align-items: baseline; gap: 8px; margin: 0 0 6px; min-width: 0; }
	#head .id { font-family: var(--vscode-editor-font-family, Consolas, monospace); font-weight: 600; font-size: 12.5px; white-space: nowrap; }
	#head .sub { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	#search { flex: 0 0 auto; margin: 0 0 6px; }
	#search .k { width: 30px; }
	#groups { flex: 1; min-height: 0; overflow: auto; }
	.box { margin: 0 0 8px; }
	.box-h { cursor: pointer; user-select: none; }
	.box-h .tw { font-size: 9px; opacity: .8; width: 10px; }
	.box.closed .box-h .tw { transform: rotate(-90deg); }
	.box.closed .sheet { display: none; }
	.sheet { max-height: none; overflow: visible; }
	.sheet table { min-width: 0; }
	.sheet td.k { width: 44%; }
	.sheet td.k .cell { cursor: pointer; opacity: .6; line-height: 24px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.sheet tr.present td.k .cell { opacity: 1; font-weight: 600; }
	.sheet td.k .pre { opacity: .55; font-weight: 400; }
	.sheet td.x { visibility: hidden; }
	.sheet tr.present td.x { visibility: visible; }
	#hint { flex: 0 0 auto; margin-top: 6px; }

	/* ── 터치 기기(폰) — 표 대신 **한 줄 목록 + 편집 시트**(2026-09-17 지시, 시안 B) ──────────
	   표는 폰에서 값 칸이 화면 밖으로 밀려 보이지도 누르지도 못한다. 그래서 목록은 이름과 지금 값만 보여 주고,
	   고칠 때는 아래에서 시트를 올려 화면 폭을 다 쓴다(입력칸·허용값 칩·설명·삭제/적용).
	   마우스 환경(VS Code 사이드바)은 pointer:fine 이라 종전 표 그대로다. */
	body.touch .sheet { display: none; }
	body.touch .plist { display: block; }
	.plist { display: none; }
	/* 이름과 값을 **위아래로** 나눈다 — 한 줄에 두면 값이 오른쪽 끝에서 잘린다(2026-09-17 지시).
	   세로 공간은 남으므로 줄을 쓰는 편이 낫다. 긴 값·긴 이름도 줄바꿈으로 다 보인다. */
	.plist .li { display: block; padding: 8px 4px; border-bottom: 1px solid var(--vscode-widget-border, rgba(255,255,255,.08)); cursor: pointer; }
	.plist .li .k { display: block; font-family: var(--vscode-editor-font-family, Consolas, monospace); font-size: 13px; opacity: .6; white-space: normal; word-break: break-all; line-height: 1.35; }
	.plist .li.present .k { opacity: 1; font-weight: 600; }
	.plist .li .v { display: block; margin: 2px 0 0; font-family: var(--vscode-editor-font-family, Consolas, monospace); font-size: 14.5px; color: var(--vscode-foreground); white-space: normal; word-break: break-all; line-height: 1.4; }
	.plist .li .v.none { opacity: .35; font-family: inherit; font-size: 12.5px; }
	body.touch #hint { display: none; }
	body.touch #head .id, body.touch .box-h { font-size: 14px; }

	.pscrim { position: fixed; inset: 0; background: var(--m-scrim); z-index: 20; }
	/* 배율을 되돌린 만큼 시트 자체는 조금 크게 잡는다(어느 배율에서든 같은 크기로 보인다) */
	/* 시트는 **맨 위**에 붙인다 — 아래에 두면 자판이 통째로 가린다(2026-09-17 실측). 속성 뷰는 iframe 이라
	   자판이 떠도 이 칸은 줄어들지 않아서, 아래쪽은 늘 자판 뒤로 들어간다. */
	.psheet { zoom: var(--unzoom, 1);   /* 호스트가 건 글자 배율을 되돌린다 — 시트는 내용이 아니라 대화상자다 */
		position: fixed; left: 0; right: 0; top: 0; z-index: 21; box-sizing: border-box; padding: 8px 12px 12px;
		background: var(--m-pop-bg); border: 1px solid var(--m-pop-bd); border-top: 0;
		border-radius: 0 0 12px 12px; box-shadow: var(--m-pop-sd); max-height: 96%; display: flex; flex-direction: column; }
	.psheet .body { flex: 0 0 auto; }
	.psheet .grip { width: 38px; height: 4px; border-radius: 2px; background: rgba(255,255,255,.28); margin: 0 auto 2px; order: 9; }   /* 위 시트라 손잡이는 아래쪽에 */
	.psheet { padding-top: 12px; }
	.psheet .t { font-family: var(--vscode-editor-font-family, Consolas, monospace); font-size: calc(var(--sheetfont, 15px) + 1px); font-weight: 600; color: var(--vscode-foreground); word-break: break-all; cursor: pointer; }
	.psheet .t .go { opacity: .5; font-size: .85em; }
	/* 설명은 **단추 아래**에 둔다 — 자리가 모자라면 이것만 잘린다. 입력칸과 단추는 어떤 경우에도 밀리지 않는다(2026-09-17 지시) */
	.psheet .d { flex: 0 1 auto; min-height: 0; overflow: auto; font-size: calc(var(--sheetfont, 15px) - 2.5px); line-height: 1.5; opacity: .62; margin: 10px 0 0; padding-top: 8px; border-top: 1px solid var(--vscode-widget-border, rgba(255,255,255,.12)); }
	.psheet .in { box-sizing: border-box; width: 100%; height: calc(var(--sheetfont, 15px) + 24px); padding: 0 12px; font-family: var(--vscode-editor-font-family, Consolas, monospace); font-size: var(--sheetfont, 15px);
		background: var(--m-pop-in); color: var(--vscode-input-foreground, #fff);
		border: 1px solid var(--vscode-focusBorder, #007fd4); border-radius: 8px; outline: none; }
	.psheet .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 2px; }
	.psheet .chip { height: calc(var(--sheetfont, 15px) + 16px); display: flex; align-items: center; padding: 0 12px; border-radius: 999px; font-family: var(--vscode-editor-font-family, Consolas, monospace);
		font-size: calc(var(--sheetfont, 15px) - 2px); background: #4c5361; color: #fff; border: 1px solid #5d6673; cursor: pointer; }
	.psheet .chip.on { background: var(--vscode-button-background, #0e639c); border-color: var(--vscode-button-hoverBackground, #1177bb); }
	.psheet .btns { flex: 0 0 auto; display: flex; gap: 8px; margin-top: 10px; }
	.psheet .btn { flex: 1 1 0; min-width: 0; height: calc(var(--sheetfont, 15px) + 20px); display: flex; align-items: center; justify-content: center; border-radius: 6px; font-size: calc(var(--sheetfont, 15px) - 1px); cursor: pointer; }
	.psheet .btn.ghost { border: 1px solid var(--m-pop-bd); color: var(--vscode-foreground); }
	.psheet .btn.pri { background: var(--vscode-button-background, #0e639c); color: var(--vscode-button-foreground, #fff); font-weight: 600; }
</style>
</head>
<body>
<div id="empty" class="empty"></div>
<div id="head" hidden><span class="id"></span><span class="sub hint"></span></div>
<div id="search" class="row1" hidden><span class="k">검색</span><input id="filter" type="text" class="grow" title="속성 이름으로 거릅니다 — 설명까지 찾으려면 앞에 ? (예: ?정렬)" placeholder="속성 이름 (? 를 붙이면 설명까지)"></div>
<div id="groups" hidden></div>
<div id="hint" class="hint" hidden>값을 고치고 Enter 또는 다른 곳 클릭 = 소스 반영 · 비우거나 ✕ = 속성 삭제 · 속성 이름 클릭 = 소스로 이동</div>
<script nonce="${nonce}">
	const vscode = acquireVsCodeApi();
	let cur = null;                       // 마지막 모델
	let pending = null;                   // 입력 중(포커스·수정)이라 미룬 모델
	let filterText = '';
	let dlSeq = 0;                        // datalist id 일련번호
	const closed = new Set();             // 접힌 그룹 제목

	function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
	function editing() {
		if (sheetOpen) return true;   // 편집 시트가 열려 있으면 다시 그리지 않는다 — 시트가 발밑에서 사라진다
		const a = document.activeElement;
		return a && (a.tagName === 'INPUT' || a.tagName === 'SELECT') && a.id !== 'filter' && a.dataset.dirty === '1';
	}
	function nameCell(name) {
		const k = el('div', 'cell mono');
		const m = /^(data-m-)(.*)$/i.exec(name);
		if (m) { k.appendChild(el('span', 'pre', m[1])); k.appendChild(document.createTextNode(m[2])); }
		else k.textContent = name;
		return k;
	}
	function matches(r) {
		if (!filterText) return true;
		const f = filterText.toLowerCase();
		/* **이름**으로 거른다 — 설명까지 보면 흔한 낱말이 다 걸려 「찾은 것만」이 되지 않는다(탐색기와 같은 규칙, 2026-09-17 지시).
		   설명까지 찾고 싶으면 앞에 ? 를 붙인다(예: ?정렬). */
		if (f.charAt(0) === '?') { const q = f.slice(1); return !q || r.name.toLowerCase().includes(q) || (r.desc || '').toLowerCase().includes(q); }
		return r.name.toLowerCase().includes(f);
	}
	function render(m) {
		cur = m;
		const head = document.getElementById('head'), empty = document.getElementById('empty'), groups = document.getElementById('groups');
		const search = document.getElementById('search'), hint = document.getElementById('hint');
		groups.innerHTML = '';
		if (m.empty) { head.hidden = search.hidden = groups.hidden = hint.hidden = true; empty.textContent = m.empty; return; }
		empty.textContent = '';
		head.hidden = search.hidden = groups.hidden = hint.hidden = false;
		head.querySelector('.id').textContent = m.title;
		head.querySelector('.sub').textContent = m.sub; head.querySelector('.sub').title = m.sub;
		for (const g of m.groups) {
			const rows = g.rows.filter(matches);
			if (!rows.length) continue;
			const box = el('div', 'box' + (closed.has(g.title) ? ' closed' : ''));
			const h = el('div', 'box-h');
			h.appendChild(el('span', 'tw', '▾'));
			h.appendChild(el('span', null, g.title));
			h.appendChild(el('span', 'n', rows.filter((r) => r.present).length + '/' + g.rows.length));
			h.appendChild(el('span', 'sp'));
			h.onclick = () => { box.classList.toggle('closed'); if (box.classList.contains('closed')) closed.add(g.title); else closed.delete(g.title); };
			box.appendChild(h);
			/* 터치용 한 줄 목록 — 표와 함께 만들어 두고 CSS 가 하나만 보여 준다(스크립트 분기를 줄인다) */
			const plist = el('div', 'plist');
			for (const r of rows) plist.appendChild(lineNode(r));
			box.appendChild(plist);
			const wrap = el('div', 'sheet'), table = el('table');
			const thead = el('thead'), hr = el('tr'); hr.appendChild(el('th', null, '')); hr.appendChild(el('th', null, '속성')); hr.appendChild(el('th', null, '값')); thead.appendChild(hr); table.appendChild(thead);
			const tbody = el('tbody');
			for (const r of rows) tbody.appendChild(rowNode(r));
			table.appendChild(tbody); wrap.appendChild(table); box.appendChild(wrap);
			groups.appendChild(box);
		}
	}
	function rowNode(r) {
		const tr = el('tr', r.present ? 'present' : '');
		const x = el('td', 'x', '✕'); x.title = '속성 삭제'; x.onclick = () => { if (r.present) vscode.postMessage({ cmd: 'remove', name: r.name }); }; tr.appendChild(x);
		const k = el('td', 'k'); const kc = nameCell(r.name); kc.title = r.name + (r.desc ? '\\n' + r.desc : '') + '\\n(클릭 = 소스로 이동)';
		kc.onclick = () => vscode.postMessage({ cmd: 'reveal', name: r.name }); k.appendChild(kc); tr.appendChild(k);
		const v = el('td');
		let inp;
		const hasList = r.values && r.values.length && !r.readonly;
		if (hasList && !r.free) {                                   // 확정 목록 → select
			inp = el('select', 'cell');
			const blank = el('option', null, r.present ? '(삭제)' : '(미설정)'); blank.value = ''; inp.appendChild(blank);
			let seen = false;
			for (const o of r.values) {
				const op = el('option', null, o.value + (o.desc && o.desc !== o.value ? ' — ' + String(o.desc).replace(/^[^\\s]+\\s*/, '').slice(0, 40) : ''));
				op.value = o.value; op.title = o.desc || '';
				if (o.value === r.value) seen = true;
				inp.appendChild(op);
			}
			if (r.value && !seen) { const op = el('option', null, r.value + ' (현재값)'); op.value = r.value; inp.appendChild(op); }
			inp.value = r.value;
			inp.onchange = () => commit(inp, r.name);
		} else {
			inp = el('input', 'cell');
			inp.type = 'text';
			inp.value = r.value;
			if (r.readonly) inp.readOnly = true;
			if (hasList) {                                            // 자유 입력이 섞인 열거 → 입력칸 + 제안 목록
				const dl = el('datalist'); dl.id = 'dl_' + (++dlSeq);
				for (const o of r.values) { const op = el('option'); op.value = o.value; if (o.desc) op.label = o.desc; dl.appendChild(op); }
				v.appendChild(dl);
				inp.setAttribute('list', dl.id);
			}
			inp.oninput = () => { inp.dataset.dirty = inp.value !== r.value ? '1' : ''; };
			inp.onkeydown = (e) => {
				if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
				else if (e.key === 'Escape') { e.preventDefault(); inp.value = r.value; inp.dataset.dirty = ''; inp.blur(); }
			};
			inp.onblur = () => { if (inp.dataset.dirty === '1') commit(inp, r.name); if (pending) { const p = pending; pending = null; render(p); } };
		}
		inp.title = r.desc || '';
		v.appendChild(inp); tr.appendChild(v);
		return tr;
	}
	/* 한 줄 = 이름 + 지금 값. 누르면 편집 시트가 열린다 */
	function lineNode(r) {
		const li = el('div', 'li' + (r.present ? ' present' : ''));
		li.appendChild(nameCell(r.name));
		li.firstChild.className = 'k';
		const v = el('div', 'v' + (r.present ? '' : ' none'), r.present ? r.value : '없음');
		li.appendChild(v);
		li.onclick = () => openSheet(r);
		return li;
	}
	let sheetOpen = false;
	function closeSheet() {
		if (sheetOpen) vscode.postMessage({ cmd: 'editing', on: false });   // 셸이 제목줄·탭 바를 되살린다
		sheetOpen = false;
		document.querySelectorAll('.pscrim, .psheet').forEach((n) => n.remove());
		if (pending) { const p = pending; pending = null; render(p); }
	}
	function openSheet(r) {
		closeSheet();
		sheetOpen = true;
		vscode.postMessage({ cmd: 'editing', on: true });   // 입력하는 동안 셸이 제목줄·상태줄·탭 바를 감춘다
		const scrim = el('div', 'pscrim'); scrim.onclick = closeSheet;
		const sh = el('div', 'psheet');
		const body = el('div', 'body');
		const t = el('div', 't', r.name);          // 제목을 누르면 소스의 그 속성으로 간다
		t.title = '소스로 이동';
		t.appendChild(el('span', 'go', ' ↗'));
		t.onclick = () => { vscode.postMessage({ cmd: 'reveal', name: r.name }); closeSheet(); };
		body.appendChild(t);

		const inp = el('input', 'in'); inp.type = 'text'; inp.value = r.value || ''; inp.readOnly = !!r.readonly;
		inp.placeholder = r.present ? '' : '값을 입력하세요';
		body.appendChild(inp);
		if (r.values && r.values.length && !r.readonly) {          // 허용값은 칩으로 — 폰에서 드롭다운보다 고르기 쉽다
			const chips = el('div', 'chips');
			for (const o of r.values.slice(0, 24)) {
				const c = el('div', 'chip' + (o.value === r.value ? ' on' : ''), o.value);
				c.title = o.desc || '';
				c.onclick = () => { inp.value = o.value; chips.querySelectorAll('.chip').forEach((x) => x.classList.remove('on')); c.classList.add('on'); };
				chips.appendChild(c);
			}
			body.appendChild(chips);
		}
		sh.appendChild(body);
		const btns = el('div', 'btns');
		const cls = el('div', 'btn ghost', '닫기'); cls.onclick = closeSheet;
		btns.appendChild(cls);
		if (r.present) { const del = el('div', 'btn ghost', '삭제'); del.onclick = () => { vscode.postMessage({ cmd: 'remove', name: r.name }); closeSheet(); }; btns.appendChild(del); }
		const ok = el('div', 'btn pri', '적용');
		ok.onclick = () => { vscode.postMessage({ cmd: 'set', name: r.name, value: inp.value }); closeSheet(); };
		btns.appendChild(ok);
		sh.appendChild(btns);
		if (r.desc) { const dd = el('div', 'd', r.desc); dd.title = r.desc; sh.appendChild(dd); }   // 설명은 맨 아래 — 가려도 되는 것은 이것뿐이다
		sh.appendChild(el('div', 'grip'));
		document.body.appendChild(scrim); document.body.appendChild(sh);
		if (!r.readonly) setTimeout(() => { inp.focus(); inp.select(); }, 30);
		inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); ok.onclick(); } else if (e.key === 'Escape') { e.preventDefault(); closeSheet(); } };
	}
	function commit(inp, name) {
		inp.dataset.dirty = '';
		vscode.postMessage({ cmd: 'set', name, value: inp.value });
	}
	document.getElementById('filter').oninput = (e) => { filterText = e.target.value.trim(); if (cur) render(cur); };
	window.addEventListener('message', (e) => {
		if (e.data && e.data.cmd === 'viewzoom') {   // 호스트가 건 글자 배율·크기
			const z = Number(e.data.z) || 1;
			document.documentElement.style.setProperty('--unzoom', z ? (1 / z).toFixed(4) : 1);   // 시트는 배율에서 뺀다
			if (e.data.font) document.documentElement.style.setProperty('--sheetfont', Number(e.data.font) + 'px');   // 대신 글자 크기는 따라간다
			return;
		}
		if (!e.data || e.data.cmd !== 'model') return;
		if (editing()) { pending = e.data; return; }   // 입력 중이면 끝난 뒤에 반영(타이핑 유실 방지)
		render(e.data);
	});
	/* 손가락 기기에서만 목록+시트로(마우스인 VS Code 사이드바는 종전 표 그대로) */
	if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
	vscode.postMessage({ cmd: 'ready' });
${VS.EDIT_NOTIFY}
${VS.HELP_ICON}
</script>
</body>
</html>`;
}

module.exports = { activate, selectAt };

};
__mods["paletteView"] = function (module, exports, require) {
/*
 * paletteView.js — 「MOCA 팔레트」 사이드바 뷰 (WebviewView)
 * ==========================================================================
 * 카탈로그의 컴포넌트를 목록으로 보여주고 끌어다 놓게 한다.
 *   - 드래그 데이터: application/vnd.moca.component = 타입, text/plain = "moca:타입" (트리뷰·다른 웹뷰가 어느 쪽이든 읽게)
 *   - 프리셋(ui/presets/*.preset.html — 조회조건 폼·목록 그리드·타이틀바)도 같은 목록에서 끌어다 놓는다.
 *     끌기 데이터는 같은 칸에 "preset:<id>" 로 싣는다 — 놓는 쪽(디자인뷰·Outline)은 고치지 않고 insertModel.snippetFor 이 해석한다.
 *     프리셋 본문은 파일이 단일 소스라 호스트가 읽어 setPresets 로 넣어 준다(확장 = 작업 폴더, 웹 툴 = 번들).
 *   - 놓는 곳: 디자인뷰(목업 요소 앞/뒤·칸 안) · 골격(칸 안) · MOCA Outline 노드(컨테이너면 안, 아니면 뒤)
 *   - 더블클릭: 편집기 커서 위치 컴포넌트 기준으로 삽입(드래그가 안 되는 환경의 대안)
 * 삽입 자체는 insertOps 가 한다.
 */
const vscode = require('vscode');
const VS = require('./viewStyle');   // 네 뷰 공통 스타일·문구 표준
const model = require('./model');
const insertOps = require('./insertOps');
const insertModel = require('./insertModel');

let _view = null;
let _store = null;
let _presets = [];

/** 호스트가 읽어 온 프리셋 목록을 넣는다(presetModel.list 결과). 삽입 계산 쪽에도 같이 넘긴다 */
function setPresets(list) {
	_presets = Array.isArray(list) ? list.slice() : [];
	insertModel.setPresets(_presets);
	send();
}

/* 타입 → 아이콘 글자(코드아이콘 대신 간단한 기호 — 웹뷰라 ThemeIcon 을 못 쓴다) */
const GLYPH = {
	layout: '▦', frame: '▭', grid: '▤', form: '▥', widget: '▧', tab: '⊟', mdi: '⧉', buttongroup: '⋯',
	button: '▬', input: '▭', number: '#', password: '•', combo: '▾', searchcombo: '⌕', calendar: '▦', inputcalendar: '▦',
	checkbox: '☑', checkboxgroup: '☑', radiogroup: '◉', radio: '◉', textarea: '▤', ckeditor: '✎', fileupload: '⇪',
	tree: '⌥', virtualtree: '⌥', chart: '◔', pdfviewer: '▯', textviewer: '≡', label: 'T', dataset: '⛁'
};

function activate(context, store) {
	_store = store;
	insertOps.init(store);
	const provider = {
		resolveWebviewView(view) {
			_view = view;
			view.webview.options = { enableScripts: true };
			view.webview.html = html();
			view.webview.onDidReceiveMessage(async (msg) => {
				if (!msg) return;
				if (msg.cmd === 'ready') send();
				if (msg.cmd === 'insert') await insertOps.insertAtCursor(msg.type);
			});
			view.onDidChangeVisibility(() => { if (view.visible) send(); });
			view.onDidDispose(() => { _view = null; });
			send();
		}
	};
	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider('mocaPalette', provider),
		store.onDidChange(() => send())
	);
}

function send() {
	if (!_view) return;
	const items = [];
	if (_store && _store.ready) {
		for (const t of _store.index.types) {
			const key = String(t.type).toLowerCase();
			items.push({
				type: t.type, name: t.name, key,
				desc: (t.def && t.def.desc) || '',
				cls: t.cls || '',
				glyph: GLYPH[key] || '▢',
				attrs: model.listAttrs(t.def, 'root').length
			});
		}
		items.sort((a, b) => a.key.localeCompare(b.key));
	}
	const presets = _presets.map((p) => ({ id: p.id, name: p.name, desc: p.desc || '', required: p.required || '' }));
	try { _view.webview.postMessage({ cmd: 'items', items, presets, ready: !!(_store && _store.ready), origin: _store ? (_store.error || _store.origin || '') : '' }); }
	catch (e) { /* 뷰가 닫힘 */ }
}

function html() {
	const nonce = String(Date.now()) + Math.random().toString(36).slice(2);
	return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
${VS.CSS}
	#filter { box-sizing: border-box; width: 100%; margin: 0 0 6px; padding: 3px 6px; font-family: inherit; font-size: 12px;
		background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border, transparent); border-radius: 2px; outline: none; }
	#filter:focus { border-color: var(--vscode-focusBorder); }
	#hint { opacity: .55; font-size: 10.5px; margin: 0 0 6px; line-height: 1.5; }
	#empty { opacity: .65; padding: 10px 2px; line-height: 1.6; }
	.item { display: grid; grid-template-columns: 22px 1fr; gap: 2px 6px; align-items: center; padding: 4px 6px; border-radius: 3px; cursor: grab; user-select: none;
		border: 1px solid transparent; }
	.item:hover { background: var(--vscode-list-hoverBackground, rgba(128,128,128,.15)); border-color: color-mix(in srgb, var(--vscode-focusBorder) 40%, transparent); }
	.item:active { cursor: grabbing; }
	.item .g { text-align: center; font-size: 14px; opacity: .8; }
	.item .n { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.item .n .t { font-weight: 400; opacity: .6; font-family: var(--vscode-editor-font-family, Consolas, monospace); font-size: 11px; margin-left: 6px; }
	.item .d { grid-column: 2; font-size: 11px; opacity: .65; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.item.dragging { opacity: .5; }
	.grp { font-size: 10.5px; font-weight: 700; letter-spacing: .04em; opacity: .6; margin: 8px 2px 3px; }
	.grp:first-child { margin-top: 0; }
	.item.preset .g { color: var(--vscode-charts-green, #89d185); }
</style>
</head>
<body>
<input id="filter" type="text" placeholder="컴포넌트 검색 (이름·설명)">
<div id="hint">끌어서 <b>디자인뷰</b>(요소 앞/뒤·칸 안)나 <b>MOCA Outline</b> 노드(안/뒤)에 놓기 · 더블클릭 = 편집기 커서 위치에 삽입<br><b>프리셋</b>은 화면을 시작하는 조립 부품(조회조건 폼·목록 그리드·타이틀바)이다</div>
<div id="empty"></div>
<div id="list"></div>
<script nonce="${nonce}">
	const vscode = acquireVsCodeApi();
	let items = [];
	let presets = [];
	let filterText = '';
	function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
	/* 한 줄(컴포넌트·프리셋 공통) — what 은 끌기 데이터이자 삽입 지시("grid" | "preset:search-form") */
	function makeRow(o) {
		const row = el('div', 'item' + (o.preset ? ' preset' : ''));
		row.draggable = true;
		row.dataset.type = o.what;
		row.title = o.title;
		row.appendChild(el('div', 'g', o.glyph));
		const n = el('div', 'n', o.name);
		if (o.sub) n.appendChild(el('span', 't', o.sub));
		row.appendChild(n);
		if (o.desc) row.appendChild(el('div', 'd', o.desc));
		row.addEventListener('dragstart', (e) => {
			e.dataTransfer.effectAllowed = 'copy';
			e.dataTransfer.setData('application/vnd.moca.component', o.what);
			e.dataTransfer.setData('text/plain', 'moca:' + o.what);
			row.classList.add('dragging');
		});
		row.addEventListener('dragend', () => row.classList.remove('dragging'));
		row.addEventListener('dblclick', () => vscode.postMessage({ cmd: 'insert', type: o.what }));
		return row;
	}
	function render() {
		const list = document.getElementById('list');
		list.innerHTML = '';
		const f = filterText.toLowerCase();
		const hitP = presets.filter(p => !f || p.id.toLowerCase().includes(f) || p.name.toLowerCase().includes(f) || (p.desc || '').toLowerCase().includes(f));
		if (hitP.length) {
			list.appendChild(el('div', 'grp', '프리셋'));
			for (const p of hitP) list.appendChild(makeRow({
				what: 'preset:' + p.id, preset: true, glyph: '◲', name: p.name, sub: p.id,
				desc: p.desc, title: p.name + ' (프리셋 ' + p.id + ')' + (p.required === 'page' ? ' · 업무 화면 필수' : '') + (p.desc ? '\\n' + p.desc : '')
			}));
		}
		const shown = items.filter(i => !f || i.key.includes(f) || i.name.toLowerCase().includes(f) || (i.desc || '').toLowerCase().includes(f));
		if (shown.length && hitP.length) list.appendChild(el('div', 'grp', '컴포넌트'));
		for (const i of shown) {
			const row = el('div', 'item');
			row.draggable = true;
			row.dataset.type = i.type;
			row.title = i.name + ' (data-m-type="' + i.type + '")' + (i.cls ? ' · class ' + i.cls : '') + ' · 속성 ' + i.attrs + '개' + (i.desc ? '\\n' + i.desc : '');
			row.appendChild(el('div', 'g', i.glyph));
			const n = el('div', 'n', i.name);
			const t = el('span', 't', i.type); n.appendChild(t);
			row.appendChild(n);
			if (i.desc) row.appendChild(el('div', 'd', i.desc));
			row.addEventListener('dragstart', (e) => {
				e.dataTransfer.effectAllowed = 'copy';
				e.dataTransfer.setData('application/vnd.moca.component', i.type);
				e.dataTransfer.setData('text/plain', 'moca:' + i.type);
				row.classList.add('dragging');
			});
			row.addEventListener('dragend', () => row.classList.remove('dragging'));
			row.addEventListener('dblclick', () => vscode.postMessage({ cmd: 'insert', type: i.type }));
			list.appendChild(row);
		}
		document.getElementById('empty').textContent = (shown.length || hitP.length) ? '' : (items.length ? '검색 결과 없음' : '');
	}
	document.getElementById('filter').oninput = (e) => { filterText = e.target.value.trim(); render(); };
	window.addEventListener('message', (e) => {
		if (!e.data || e.data.cmd !== 'items') return;
		items = e.data.items || [];
		presets = e.data.presets || [];
		document.getElementById('empty').textContent = e.data.ready ? '' : ('카탈로그를 읽지 못했습니다 — ' + (e.data.origin || 'catalog.js 위치를 지정하세요'));
		render();
	});
	vscode.postMessage({ cmd: 'ready' });
${VS.EDIT_NOTIFY}
${VS.HELP_ICON}
</script>
</body>
</html>`;
}

module.exports = { activate, setPresets };

};
__mods["datasetView"] = function (module, exports, require) {
/*
 * datasetView.js — 「MOCA 데이터셋」 사이드바 뷰 (WebviewView) — 소스의 데이터셋을 만들고 컬럼을 표(스프레드시트)로 편집한다
 * ==========================================================================
 * 화면 HTML 의 <div data-m-type="dataset"> 을 골라 컬럼(id·라벨·타입·기본값·필수 — 데이터 구조만)을 표에서 고치면 소스의 자식
 * <div data-m-col> 선언이 바뀐다. 뷰는 **구조(컬럼)만** 다룬다 — 어디에 붙는지는 컴포넌트 쪽 속성이 정한다(2026-09-11 지시):
 *   데이터셋은 그리드에 붙고(data-m-dataset), 폼은 그리드에 붙는다(data-m-refgrid). 폼이 데이터셋에 직접 붙는 건 단건(map, 0번 행)일 때뿐.
 *   그래서 「붙은 컴포넌트」「사용처」 같은 연결 정보는 여기 없다. 남은 표시는 컬럼 박스 머리의 「✓ 그리드 X 컬럼과 일치」 하나.
 *
 * 화면(위에서부터 셋): 데이터셋 selectbox + 「+ 새 데이터셋」 / 아이디 · 입력칸 · 「삭제」 / 컬럼 시트.
 *   시트: 맨 앞 ✕ = 행 삭제(편집기 Ctrl+Z 로 되돌리므로 확인 없음) · 행 번호 = 클릭 선택(Shift 범위)·끌어서 순서 · 왼쪽 위 모서리 = 전체 선택
 *   · 칸 자체가 입력(Enter/다른 곳 클릭 = 소스 반영, Esc = 되돌림, Tab = 다음 칸) · 마지막 「+」 행에 아이디를 치면 새 컬럼
 *   · 선택 뒤 Ctrl+C = 탭 구분 텍스트 복사(엑셀에 그대로) / Ctrl+V = 클립보드를 컬럼으로 해석해 넣기(전체 선택이면 교체, 아니면 추가)
 *   - 선택 기준은 소스 커서(extension.js 선택 동기화 허브가 selectAt 을 부른다) — 데이터셋 안이나 그 데이터셋을 쓰는 그리드 안에 커서가 오면 따라온다.
 *   - 계산은 datasetModel(순수) 이 하고, 여기서는 WorkspaceEdit 로 적용만 한다. 저장하지 않는다(편집기 버퍼만 — Ctrl+S 는 사용자 몫).
 *   - 데이터셋을 새로 만들면 <body> 바로 뒤(이미 있으면 마지막 데이터셋 뒤)에 둔다 — 데이터 선언을 문서 앞쪽에 모아 두는 관례.
 *   - 스타일·문구 표준은 viewStyle.js(네 뷰 공통).
 */
const vscode = require('vscode');
const path = require('path');
const M = require('./datasetModel');
const model = require('./model');
const { deleteRangeFor } = require('./insertModel');
const VS = require('./viewStyle');

let _view = null;
let _store = null;
let _doc = null;
let _selectedId = '';
let _timer = null;
let _out = null;

const isScreenDoc = (doc) => doc && doc.uri.scheme === 'file' && /\.(html|jsp)$/i.test(doc.fileName);

function log(s) {
	if (!_out) _out = vscode.window.createOutputChannel('MOCA 데이터셋');
	_out.appendLine(new Date().toTimeString().slice(0, 8) + ' ' + s);
}

function activate(context, store) {
	_store = store;
	const provider = {
		resolveWebviewView(view) {
			_view = view;
			view.webview.options = { enableScripts: true };
			view.webview.html = html();
			view.webview.onDidReceiveMessage((m) => onMessage(m).catch((e) => log('오류: ' + (e && e.message))));
			view.onDidChangeVisibility(() => { if (view.visible) render(); });
			view.onDidDispose(() => { _view = null; });
			render();
		}
	};
	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider('mocaDataset', provider),
		vscode.commands.registerCommand('moca.newDataset', () => newDatasetCommand()),
		vscode.workspace.onDidChangeTextDocument((e) => {
			if (!_doc || e.document !== _doc) return;
			clearTimeout(_timer);
			_timer = setTimeout(render, 300);
		}),
		vscode.window.onDidChangeActiveTextEditor((ed) => {
			if (ed && isScreenDoc(ed.document) && ed.document !== _doc) selectAt(ed.document, ed.document.offsetAt(ed.selection.active));
		}),
		vscode.workspace.onDidCloseTextDocument((doc) => { if (doc === _doc) { _doc = null; render(); } }),
		store.onDidChange(() => render())
	);
	const ed = vscode.window.activeTextEditor;
	if (ed && isScreenDoc(ed.document)) selectAt(ed.document, ed.document.offsetAt(ed.selection.active));
}

/** 소스 커서 → 커서가 든 데이터셋(또는 그 데이터셋을 쓰는 컴포넌트)으로 (extension.js 선택 동기화 허브가 부른다) */
function selectAt(doc, offset) {
	if (!isScreenDoc(doc)) return;
	const changed = doc !== _doc;
	_doc = doc;
	const ds = M.datasetAt(doc.getText(), offset);
	if (ds) _selectedId = ds.id;
	else if (changed) _selectedId = '';
	render();
}

/* ── 모델 ──────────────────────────────────────────────────────── */

function buildModel() {
	if (!_doc) return { empty: '화면 HTML 을 열면 그 화면의 데이터셋이 여기 나타납니다.' };
	const text = _doc.getText();
	const { datasets } = M.listDatasets(text);
	const file = path.basename(_doc.fileName);
	if (!datasets.find((d) => d.id === _selectedId)) _selectedId = datasets.length ? datasets[0].id : '';
	return {
		file,
		selected: _selectedId,
		fields: fieldsWithCatalog(),
		datasets: datasets.map((d) => ({
			id: d.id, mode: d.mode, openStart: d.openStart, openEnd: d.openEnd, start: d.start, end: d.end,
			jsonError: d.json && d.json.error ? d.json.error : '',
			columns: (d.mode === 'json' ? d.json.cols.map((c) => ({ attrs: c.attrs, extra: {}, cls: c.cls, start: -1, end: -1 }))
				: d.columns.map((c) => ({ attrs: c.attrs, extra: c.extra, cls: c.cls, start: c.openStart, end: c.end }))),
			/* 이 데이터셋을 쓰는 그리드와의 컬럼 id 매칭 — 표에 ✓, 그리드에만 있는 컬럼은 한 번에 추가하게 */
			gridMatch: (() => { const g = d.consumers.find((c) => String(c.type).toLowerCase() === 'grid'); return g ? Object.assign({ id: g.id, openStart: g.openStart, openEnd: g.openEnd }, M.matchGrid(d, g)) : null; })(),
		})),
	};
}

/** 표의 열 — 순서·입력 종류는 뷰가 정하고, 설명·허용값은 카탈로그(Dataset.attrs.colDiv)에서 읽는다(속성 목록을 코드에 복사하지 않는다) */
function fieldsWithCatalog() {
	const byAttr = new Map();
	if (_store && _store.ready) {
		for (const [type, scopes] of [['dataset', ['colDiv']]]) {
			const comp = model.componentByType(_store.index, type);
			if (!comp) continue;
			for (const scope of scopes) for (const leaf of model.listAttrs(comp.def, scope)) {
				const key = String(leaf.attr).toLowerCase();
				if (!byAttr.has(key)) byAttr.set(key, { desc: leaf.desc || '', values: model.valuesFor(comp.def, leaf.keyPath) || [] });
			}
		}
	}
	return M.COL_FIELDS.map((f) => {
		const cat = byAttr.get(f.name) || { desc: '', values: [] };
		const out = Object.assign({}, f, { desc: cat.desc });
		if (f.kind === 'select' && cat.values.length) out.values = [''].concat(cat.values.map((v) => v.value).filter((v) => v !== ''));
		return out;
	});
}

function render() {
	if (!_view) return;
	try { _view.webview.postMessage(Object.assign({ cmd: 'model' }, buildModel())); }
	catch (e) { log('render 실패: ' + (e && e.message)); }
}

/* ── 편집 ──────────────────────────────────────────────────────── */

async function applyEdits(edits, what) {
	if (!_doc || !edits || !edits.length) return false;
	const we = new vscode.WorkspaceEdit();
	for (const e of edits) we.replace(_doc.uri, new vscode.Range(_doc.positionAt(e.start), _doc.positionAt(e.end)), e.text);
	const ok = await vscode.workspace.applyEdit(we);
	log(what + ' → ' + (ok ? '적용' : '실패'));
	if (!ok) vscode.window.showWarningMessage('MOCA 데이터셋: 소스 편집을 적용하지 못했습니다 (' + what + ')');
	return ok;
}

/** 메시지 시점의 최신 소스에서 대상을 다시 찾는다 — offset 은 편집마다 흔들리므로 id·순번으로 */
function current() {
	const text = _doc.getText();
	const listed = M.listDatasets(text);
	return { text, listed, ds: listed.datasets.find((d) => d.id === _selectedId) || null };
}

async function onMessage(msg) {
	if (!msg) return;
	if (msg.cmd === 'ready') { render(); return; }
	if (msg.cmd === 'newDs') { await newDatasetCommand(); return; }
	if (!_doc) return;

	if (msg.cmd === 'select') { _selectedId = String(msg.id || ''); render(); return; }

	const { text, listed, ds } = current();

	if (msg.cmd === 'reveal') {
		if (msg.start >= 0) require('./layoutPreview').revealRange(_doc, msg.start, msg.end);
		return;
	}
	if (!ds) return;

	if (msg.cmd === 'setDs') {
		const value = msg.value == null ? '' : String(msg.value).trim();
		if (msg.name === 'id' && !value) { vscode.window.showWarningMessage('MOCA 데이터셋: 아이디는 비울 수 없습니다.'); render(); return; }
		if (msg.name === 'id' && value !== ds.id && listed.datasets.some((d) => d.id === value)) {
			vscode.window.showWarningMessage('MOCA 데이터셋: 이미 있는 아이디입니다 — ' + value); render(); return;
		}
		const refs = msg.name === 'id' ? ds.consumers.length : 0;
		const ok = await applyEdits(M.setDatasetAttr(text, ds, msg.name, value), '데이터셋 ' + msg.name + '="' + value + '"');
		if (ok && msg.name === 'id') { _selectedId = value; if (refs) vscode.window.setStatusBarMessage('MOCA 데이터셋: 아이디 변경 — 참조 ' + refs + '곳 갱신', 4000); }
		return;
	}
	if (msg.cmd === 'convert') { await applyEdits(M.convertJsonToDivs(text, ds), 'JSON → 자식 div 변환 ' + ds.id); return; }
	if (msg.cmd === 'addCol') {
		const after = msg.after != null && msg.after >= 0 ? ds.columns[msg.after] : null;
		await applyEdits(M.addColumn(text, ds, msg.def || {}, after), '컬럼 추가 @' + ds.id);
		return;
	}
	if (msg.cmd === 'pasteCols') {                        // 클립보드(텍스트·엑셀)의 컬럼 목록 — 전체 선택이면 교체, 아니면 추가
		const defs = M.parseColumnText(msg.text);
		if (!defs.length) { vscode.window.showWarningMessage('MOCA 데이터셋: 붙여넣은 내용에서 컬럼을 읽지 못했습니다 — 한 줄에 "아이디 라벨 [타입] [기본값] [필수]"'); return; }
		let cur = ds;
		if (msg.replace && cur.columns.length) {
			const dels = cur.columns.map((c) => M.deleteColumn(text, c)[0]);
			if (!(await applyEdits(dels, '컬럼 전부 삭제 @' + cur.id))) return;
			cur = M.listDatasets(_doc.getText()).datasets.find((d) => d.id === cur.id);
			if (!cur) return;
		}
		const t2 = _doc.getText();
		const have = new Set(cur.columns.map((c) => c.attrs['data-m-col']));
		const fresh = defs.filter((d) => !have.has(d['data-m-col']));
		if (!fresh.length) { vscode.window.showInformationMessage('MOCA 데이터셋: 이미 다 있는 컬럼입니다 (' + defs.length + '개)'); return; }
		await applyEdits(M.addColumns(t2, cur, fresh, null), '컬럼 붙여넣기 ' + fresh.length + '개 @' + cur.id);
		vscode.window.setStatusBarMessage('MOCA 데이터셋: 컬럼 ' + fresh.length + '개 ' + (msg.replace ? '교체' : '추가'), 4000);
		return;
	}
	if (msg.cmd === 'addCols') {                          // 그리드에만 있는 컬럼들을 한 번에 — 하나씩 넣으면 offset 이 밀리므로 순차 적용
		let cur = ds;
		for (const id of msg.ids || []) {
			const t = _doc.getText();
			cur = M.listDatasets(t).datasets.find((d) => d.id === cur.id);
			if (!cur || cur.columns.some((c) => c.attrs['data-m-col'] === id)) continue;
			if (!(await applyEdits(M.addColumn(t, cur, { 'data-m-col': id }, null), '컬럼 추가 ' + id + ' @' + cur.id))) break;
		}
		return;
	}
	if (msg.cmd === 'delDs') {
		const n = ds.mode === 'json' ? (ds.json.cols || []).length : ds.columns.length;
		const pick = await vscode.window.showWarningMessage(ds.id + ' 데이터셋을 삭제할까요? 컬럼 ' + n + '개가 함께 지워집니다.', { modal: true }, '삭제');
		if (pick !== '삭제') return;
		const edits = [];
		for (const c of ds.consumers) edits.push(...M.unbind(text, c));    // 남는 data-m-dataset 참조도 함께 지운다
		const r = deleteRangeFor(text, ds.openStart);
		edits.push({ start: r.start, end: r.end, text: '' });
		await applyEdits(edits, '데이터셋 삭제 ' + ds.id);
		_selectedId = '';
		return;
	}
	if (msg.cmd === 'delCols') {                          // 선택한 행들 삭제(Delete 키) — 뒤에서부터 지워야 앞 순번이 안 흔들린다
		const idx = (msg.indexes || []).map(Number).filter((i) => i >= 0).sort((a, b) => b - a);
		for (const i of idx) {
			const t = _doc.getText();
			const cur = M.listDatasets(t).datasets.find((d) => d.id === ds.id);
			const c = cur && cur.columns[i];
			if (!c) continue;
			if (!(await applyEdits(M.deleteColumn(t, c), '컬럼 삭제 ' + c.attrs['data-m-col']))) break;
		}
		return;
	}
	if (msg.cmd === 'moveColTo') {                        // 행 번호를 끌어 놓은 자리로 — 한 칸씩 옮기며 매번 최신 소스에서 다시 찾는다
		let from = Number(msg.index), to = Number(msg.to);
		if (!(from >= 0) || !(to >= 0) || from === to) return;
		const dir = to > from ? 1 : -1;
		let cur = ds;
		while (from !== to) {
			const t = _doc.getText();
			cur = M.listDatasets(t).datasets.find((d) => d.id === cur.id);
			const c = cur && cur.columns[from];
			if (!c) break;
			if (!(await applyEdits(M.moveColumn(t, cur, c, dir), '컬럼 이동 ' + c.attrs['data-m-col']))) break;
			from += dir;
		}
		return;
	}

	const col = ds.columns[msg.index];
	if (!col) return;
	if (msg.cmd === 'setCol') {
		const v = msg.value == null ? '' : String(msg.value);
		if (msg.name === 'data-m-col' && !v.trim()) { vscode.window.showWarningMessage('MOCA 데이터셋: 컬럼 아이디는 비울 수 없습니다.'); render(); return; }
		await applyEdits(M.setColumnAttr(text, col, msg.name, v), '컬럼 ' + col.attrs['data-m-col'] + ' ' + msg.name + '="' + v + '"');
		return;
	}
	if (msg.cmd === 'delCol') { await applyEdits(M.deleteColumn(text, col), '컬럼 삭제 ' + col.attrs['data-m-col']); return; }
	if (msg.cmd === 'moveCol') { await applyEdits(M.moveColumn(text, ds, col, msg.dir), '컬럼 이동 ' + col.attrs['data-m-col']); return; }
}

/** 새 데이터셋 — 명령 팔레트(moca.newDataset)와 뷰의 「+ 새 데이터셋」 이 함께 쓴다 */
async function newDatasetCommand() {
	const ed = vscode.window.activeTextEditor || vscode.window.visibleTextEditors.find((x) => isScreenDoc(x.document));
	if (!ed || !isScreenDoc(ed.document)) { vscode.window.showInformationMessage('MOCA 데이터셋: 화면 HTML 을 먼저 여세요.'); return; }
	const doc = ed.document;
	const id = await vscode.window.showInputBox({
		prompt: '새 데이터셋 아이디', value: 'ds_', valueSelection: [3, 3],
		validateInput: (v) => /^[A-Za-z_$][\w$]*$/.test(String(v || '').trim()) ? null : '영문·숫자·_ 로 된 아이디를 적으세요'
	});
	if (!id) return;
	_doc = doc;
	const text = doc.getText();
	const edits = M.newDataset(text, id.trim(), null);
	const ok = await applyEdits(edits, '새 데이터셋 ' + edits[0].id);
	if (!ok) return;
	_selectedId = edits[0].id;
	/* 커서를 새 데이터셋 여는 태그로 — 선택 동기화 허브가 속성 뷰·Outline·디자인뷰를 따라오게 한다 */
	const lead = edits[0].text.length - edits[0].text.replace(/^\s+/, '').length;
	const pos = doc.positionAt(edits[0].start + lead + 1);
	ed.selection = new vscode.Selection(pos, pos);
	ed.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
	render();
}

/* ── 웹뷰 문서 ─────────────────────────────────────────────────── */

function html() {
	const nonce = String(Date.now()) + Math.random().toString(36).slice(2);
	return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
${VS.CSS}
	/* 세로로 꽉 채운다 — 위 빈 줄 없이 selectbox·아이디 줄은 제 높이만, 컬럼 박스가 남은 높이를 다 차지하고 표만 안에서 스크롤 */
	html, body { height: 100%; }
	body { display: flex; flex-direction: column; box-sizing: border-box; padding-top: 6px; }
	#empty:empty { display: none; }
	#top, #idrow { flex: 0 0 auto; margin: 0 0 6px; }
	#cols { flex: 1; min-height: 0; display: flex; flex-direction: column; }
	#cols .box { flex: 1; min-height: 0; display: flex; flex-direction: column; margin: 0; }
	#cols .box-h, #cols .note, #cols .sheet-hint { flex: 0 0 auto; }
	#cols .sheet { flex: 1; min-height: 0; max-height: none; }
	#top select { flex: 1; min-width: 0; }
	#top .mono { font-family: var(--vscode-editor-font-family, Consolas, monospace); }
	#idrow .k { width: 44px; }
	#idrow input { font-family: var(--vscode-editor-font-family, Consolas, monospace); }
	.sheet-hint { padding: 5px 10px; border-top: 1px solid color-mix(in srgb, var(--vscode-widget-border, rgba(128,128,128,.35)) 55%, transparent); }
</style>
</head>
<body>
<div id="empty" class="empty"></div>
<div id="top" class="row1" hidden></div>
<div id="idrow" class="row1" hidden></div>
<div id="cols" hidden></div>
<script nonce="${nonce}">
	const vscode = acquireVsCodeApi();
	let cur = null;
	let pending = null;
	let sel = new Set();          // 선택한 행 번호(복사·붙여넣기·삭제 기준)
	let selAll = false;           // 왼쪽 위 모서리로 전체 선택
	let anchor = -1;              // Shift 범위 선택의 기준
	let dragFrom = -1;            // 끌고 있는 행

	function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
	function post(m) { vscode.postMessage(m); }
	function editing() {
		const a = document.activeElement;
		return a && ((a.tagName === 'INPUT' || a.tagName === 'SELECT') && a.dataset.dirty === '1' || a.tagName === 'TEXTAREA');
	}
	const isTextTarget = (t) => t && (t.tagName === 'INPUT' && t.type !== 'checkbox' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
	function ds() { return cur && cur.datasets ? cur.datasets.find((d) => d.id === cur.selected) : null; }

	/* ── 그리기 ── */
	function render(m) {
		cur = m;
		const empty = document.getElementById('empty'), top = document.getElementById('top'), idrow = document.getElementById('idrow'), cols = document.getElementById('cols');
		top.innerHTML = ''; idrow.innerHTML = ''; cols.innerHTML = '';
		if (m.empty) { top.hidden = idrow.hidden = cols.hidden = true; empty.textContent = m.empty; return; }
		empty.textContent = '';
		top.hidden = false;
		/* 1) 데이터셋 selectbox + 새 데이터셋 */
		const sel1 = el('select', 'mono');
		if (!m.datasets.length) { const o = el('option', null, '데이터셋 없음'); o.value = ''; sel1.appendChild(o); sel1.disabled = true; }
		for (const d of m.datasets) { const o = el('option', null, d.id || '(아이디 없음)'); o.value = d.id; sel1.appendChild(o); }
		sel1.value = m.selected;
		sel1.onchange = () => { sel = new Set(); selAll = false; post({ cmd: 'select', id: sel1.value }); };
		top.appendChild(sel1);
		const add = el('button', null, '+ 새 데이터셋'); add.onclick = () => post({ cmd: 'newDs' }); top.appendChild(add);
		const d = ds();
		if (!d) { idrow.hidden = cols.hidden = true; empty.textContent = '';   /* 비었다는 말은 적지 않는다 — 바로 위 「+ 새 데이터셋」이 이미 그 말을 한다(2026-09-18 지시) */ return; }
		/* 2) 아이디 · 입력칸 · 삭제 */
		idrow.hidden = false;
		idrow.appendChild(el('span', 'k', '아이디'));
		const idInp = el('input', 'grow'); idInp.type = 'text'; idInp.value = d.id;
		wireText(idInp, d.id, (v) => post({ cmd: 'setDs', name: 'id', value: v }));
		idrow.appendChild(idInp);
		const del = el('button', null, '삭제'); del.onclick = () => post({ cmd: 'delDs' }); idrow.appendChild(del);
		/* 3) 컬럼 시트 */
		cols.hidden = false;
		cols.appendChild(columnsBox(d, m));
	}

	function columnsBox(d, m) {
		const box = el('div', 'box');
		const h = el('div', 'box-h');
		h.appendChild(el('span', null, '컬럼')); h.appendChild(el('span', 'n', d.columns.length + '개')); h.appendChild(el('span', 'sp'));
		if (d.gridMatch && d.columns.length) {
			const g = d.gridMatch;
			const missing = d.columns.map((c) => c.attrs['data-m-col']).filter((id) => !g.matched.includes(id));
			const st = el('span', 'st' + (missing.length ? '' : ' ok'));
			st.textContent = missing.length ? '그리드 ' + g.id + ' 에 없는 컬럼: ' + missing.join(', ') : '✓ 그리드 ' + g.id + ' 컬럼과 일치';
			st.title = '그리드 컬럼과는 컬럼 아이디가 같으면 매칭됩니다(폭·편집 여부는 그리드 컬럼에)';
			h.appendChild(st);
		}
		box.appendChild(h);
		const ro = d.mode === 'json';
		if (d.jsonError) box.appendChild(el('div', 'note', 'data-m-columns JSON 을 읽지 못했습니다 — ' + d.jsonError));
		if (ro) {
			const n = el('div', 'note'); n.appendChild(el('span', null, '컬럼이 data-m-columns JSON 으로 선언돼 있습니다. 표에서 편집하려면 자식 div 선언으로 바꿉니다(뜻은 같습니다).'));
			const b = el('button', 'sm', '자식 div 로 변환'); b.onclick = () => post({ cmd: 'convert' }); n.appendChild(b); box.appendChild(n);
		}
		if (d.gridMatch && d.gridMatch.gridOnly.length && !ro) {
			const n = el('div', 'note'); n.appendChild(el('span', null, '그리드 ' + d.gridMatch.id + ' 에만 있는 컬럼: ' + d.gridMatch.gridOnly.join(', ')));
			const b = el('button', 'sm', '데이터셋에 추가'); b.onclick = () => post({ cmd: 'addCols', ids: d.gridMatch.gridOnly }); n.appendChild(b); box.appendChild(n);
		}
		const wrap = el('div', 'sheet');
		const table = el('table');
		const thead = el('thead'), hr = el('tr');
		hr.appendChild(el('th', null, ''));
		const corner = el('th', 'corner' + (selAll ? ' on' : ''), '▣'); corner.title = '전체 선택 — Ctrl+C 복사 · Ctrl+V 붙여넣기(교체)'; corner.tabIndex = 0;
		corner.onclick = () => { selAll = !selAll; sel = selAll ? new Set(d.columns.map((_, i) => i)) : new Set(); paintSel(); corner.focus(); };
		hr.appendChild(corner);
		for (const f of m.fields) { const th = el('th', f.kind === 'bool' ? 'c' : '', f.label); th.title = f.name + (f.desc ? '\\n' + f.desc : ''); hr.appendChild(th); }
		if (d.gridMatch) { const th = el('th', 'c', '그리드 일치'); th.title = '그리드 ' + d.gridMatch.id + ' 에 같은 아이디의 컬럼이 있는가'; hr.appendChild(th); }
		thead.appendChild(hr); table.appendChild(thead);
		const tbody = el('tbody');
		d.columns.forEach((c, i) => tbody.appendChild(colRow(d, c, i, m, ro)));
		if (!ro) tbody.appendChild(newRow(d, m));
		table.appendChild(tbody);
		wrap.appendChild(table);
		box.appendChild(wrap);
		const hint = el('div', 'hint sheet-hint');
		hint.innerHTML = '왼쪽 위 칸 = 전체 선택 · <kbd>Ctrl+C</kbd> 복사 · <kbd>Ctrl+V</kbd> 붙여넣기 · 번호를 끌면 순서 바뀜 · 컬럼 아이디 Ctrl+클릭 = 소스로';
		box.appendChild(hint);
		return box;
	}

	function colRow(d, c, i, m, ro) {
		const tr = el('tr', sel.has(i) ? 'sel' : '');
		tr.dataset.i = String(i);
		const x = el('td', 'x', ro ? '' : '✕'); x.title = ro ? '' : '이 컬럼 삭제';
		if (!ro) x.onclick = () => post({ cmd: 'delCol', index: i });
		tr.appendChild(x);
		const n = el('td', 'num' + (sel.has(i) ? ' on' : ''), String(i + 1)); n.tabIndex = 0; n.title = '클릭 = 행 선택(Shift 범위) · 끌기 = 순서';
		n.onclick = (e) => {
			if (e.shiftKey && anchor >= 0) { const [a, b] = [Math.min(anchor, i), Math.max(anchor, i)]; sel = new Set(); for (let k = a; k <= b; k++) sel.add(k); }
			else if (e.ctrlKey || e.metaKey) { if (sel.has(i)) sel.delete(i); else sel.add(i); anchor = i; }
			else { sel = sel.size === 1 && sel.has(i) ? new Set() : new Set([i]); anchor = i; }
			selAll = sel.size === d.columns.length && d.columns.length > 0;
			paintSel(); n.focus();
		};
		if (!ro) {
			n.draggable = true;
			n.ondragstart = (e) => { dragFrom = i; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(i)); } catch (err) { } };
			n.ondragend = () => { dragFrom = -1; clearDrop(); };
		}
		tr.appendChild(n);
		for (const f of m.fields) {
			const td = el('td', f.kind === 'bool' ? 'c' : '');
			const v = c.attrs[f.name] == null ? '' : c.attrs[f.name];
			let inp;
			if (f.kind === 'bool') {
				inp = el('input'); inp.type = 'checkbox'; inp.checked = v === 'true'; inp.disabled = ro;
				inp.onchange = () => post({ cmd: 'setCol', index: i, name: f.name, value: inp.checked ? 'true' : '' });
			} else if (f.kind === 'select') {
				inp = el('select', 'cell'); inp.disabled = ro;
				for (const o of f.values) { const op = el('option', null, o === '' ? '(기본)' : o); op.value = o; inp.appendChild(op); }
				if (v && !f.values.includes(v)) { const op = el('option', null, v + ' (현재값)'); op.value = v; inp.appendChild(op); }
				inp.value = v;
				inp.onchange = () => post({ cmd: 'setCol', index: i, name: f.name, value: inp.value });
			} else {
				inp = el('input', 'cell' + (f.key ? ' mono' : '')); inp.type = 'text'; inp.value = v; inp.readOnly = ro;
				if (f.key) { inp.title = '소스로 이동: Ctrl+클릭'; inp.onclick = (e) => { if (e.ctrlKey || e.metaKey) post({ cmd: 'reveal', start: c.start, end: c.end }); }; }
				wireText(inp, v, (nv) => post({ cmd: 'setCol', index: i, name: f.name, value: nv }));
			}
			if (!inp.title) inp.title = f.name + (f.desc ? ' — ' + f.desc : '');
			td.appendChild(inp); tr.appendChild(td);
		}
		if (d.gridMatch) {
			const id = c.attrs['data-m-col'];
			const hit = d.gridMatch.matched.includes(id);
			const g = el('td', 'c'); g.appendChild(el('span', hit ? 'tick' : 'miss', hit ? '✓' : '–'));
			g.title = hit ? '그리드 컬럼 ' + id + ' 과 매칭' : '그리드에 이 아이디의 컬럼이 없다 — 화면에 안 보이는 데이터로 실려 다닌다';
			tr.appendChild(g);
		}
		/* 끌어 놓기 대상 */
		tr.ondragover = (e) => { if (dragFrom < 0) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; clearDrop(); const r = tr.getBoundingClientRect(); tr.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after'); };
		tr.ondragleave = () => tr.classList.remove('drop-before', 'drop-after');
		tr.ondrop = (e) => {
			if (dragFrom < 0) return; e.preventDefault();
			const before = tr.classList.contains('drop-before'); clearDrop();
			let to = before ? i : i + 1; if (dragFrom < to) to -= 1;
			const from = dragFrom; dragFrom = -1;
			if (to !== from) { sel = new Set(); selAll = false; post({ cmd: 'moveColTo', index: from, to }); }
		};
		return tr;
	}

	/* 마지막 「+」 행 — 아이디를 치면 새 컬럼 */
	function newRow(d, m) {
		const tr = el('tr', 'new');
		tr.appendChild(el('td', 'x', ''));
		tr.appendChild(el('td', 'num', '+'));
		m.fields.forEach((f, k) => {
			const td = el('td', f.kind === 'bool' ? 'c' : '');
			if (k === 0) {
				const inp = el('input', 'cell mono'); inp.type = 'text'; inp.value = ''; inp.title = '새 컬럼 아이디를 적고 Enter';
				wireText(inp, '', (v) => { if (v.trim()) post({ cmd: 'addCol', def: { 'data-m-col': v.trim() } }); });
				td.appendChild(inp);
			}
			tr.appendChild(td);
		});
		if (d.gridMatch) tr.appendChild(el('td', 'c', ''));
		tr.ondragover = (e) => { if (dragFrom < 0) return; e.preventDefault(); clearDrop(); tr.classList.add('drop-before'); };
		tr.ondragleave = () => tr.classList.remove('drop-before');
		tr.ondrop = (e) => { if (dragFrom < 0) return; e.preventDefault(); clearDrop(); const from = dragFrom; dragFrom = -1; const to = d.columns.length - 1; if (to !== from) post({ cmd: 'moveColTo', index: from, to }); };
		return tr;
	}

	function clearDrop() { document.querySelectorAll('tr.drop-before, tr.drop-after').forEach((r) => r.classList.remove('drop-before', 'drop-after')); }
	function paintSel() {
		document.querySelectorAll('tbody tr[data-i]').forEach((tr) => { const i = Number(tr.dataset.i); tr.classList.toggle('sel', sel.has(i)); const n = tr.querySelector('td.num'); if (n) n.classList.toggle('on', sel.has(i)); });
		const c = document.querySelector('th.corner'); if (c) c.classList.toggle('on', selAll);
	}

	function wireText(inp, orig, commit) {
		inp.oninput = () => { inp.dataset.dirty = inp.value !== orig ? '1' : ''; };
		inp.onkeydown = (e) => {
			if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
			else if (e.key === 'Escape') { e.preventDefault(); inp.value = orig; inp.dataset.dirty = ''; inp.blur(); }
		};
		inp.onblur = () => {
			if (inp.dataset.dirty === '1') { inp.dataset.dirty = ''; commit(inp.value); }
			if (pending) { const p = pending; pending = null; render(p); }
		};
	}

	/* ── 복사·붙여넣기 — 행 선택 상태에서 Ctrl+C / Ctrl+V (칸 편집 중이면 칸의 텍스트가 대상) ── */
	function rowsText(d, idx) {
		return idx.map((i) => d.columns[i]).filter(Boolean).map((c) => {
			const a = c.attrs;
			return [a['data-m-col'] || '', a['data-m-label'] || '', a['data-m-coltype'] || '', a['data-m-default'] || '', a['data-m-required'] === 'true' ? '필수' : ''].join('\\t').replace(/\\t+$/, '');
		}).join('\\n');
	}
	document.addEventListener('copy', (e) => {
		const d = ds(); if (!d || !sel.size || isTextTarget(e.target)) return;
		e.clipboardData.setData('text/plain', rowsText(d, Array.from(sel).sort((a, b) => a - b)));
		e.preventDefault();
	});
	document.addEventListener('paste', (e) => {
		const d = ds(); if (!d || d.mode === 'json' || isTextTarget(e.target)) return;
		const text = e.clipboardData && e.clipboardData.getData('text/plain');
		if (!text || !text.trim()) return;
		e.preventDefault();
		post({ cmd: 'pasteCols', text, replace: selAll });
		sel = new Set(); selAll = false;
	});
	document.addEventListener('keydown', (e) => {
		if (isTextTarget(e.target)) return;
		const d = ds(); if (!d) return;
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); selAll = true; sel = new Set(d.columns.map((_, i) => i)); paintSel(); }
		else if (e.key === 'Escape') { sel = new Set(); selAll = false; paintSel(); }
		else if (e.key === 'Delete' && sel.size && d.mode !== 'json') { e.preventDefault(); const rows = Array.from(sel); sel = new Set(); selAll = false; post({ cmd: 'delCols', indexes: rows }); }
	});

	window.addEventListener('message', (e) => {
		if (!e.data || e.data.cmd !== 'model') return;
		if (editing()) { pending = e.data; return; }
		render(e.data);
	});
	post({ cmd: 'ready' });
${VS.EDIT_NOTIFY}
${VS.HELP_ICON}
</script>
</body>
</html>`;
}

module.exports = { activate, selectAt };

};
__mods["transactionModel"] = function (module, exports, require) {
/*
 * transactionModel.js — 「MOCA 트랜잭션」 뷰의 순수 로직 (vscode 미사용, test/transactionModel.js 가 검증)
 * ==========================================================================
 * 화면 HTML 의 <div data-m-type="transaction"> 을 읽고(url·queryId·요청 출처·응답 대상·이벤트),
 * 속성 편집·응답 대상 추가/삭제·새 트랜잭션 만들기를 소스 편집(offset 범위 치환)으로 계산한다.
 *
 *   listTransactions(text)                 → { transactions:[tx…], datasets:[…], bindable:[…], sources:[…] }
 *   transactionAt(text, offset)            → 커서가 든 트랜잭션 또는 null
 *   setAttr(text, tx, name, value|null)    → [edit]
 *   parseResponse(spec) / joinResponse(list)   "ds_a:key,ds_b" ↔ [{ id, key }]
 *   setResponse(text, tx, list)            → [edit]
 *   newTransaction(text, id, attrs)        → [edit]   마지막 트랜잭션 뒤(없으면 마지막 데이터셋 뒤, 그것도 없으면 <body> 뒤)
 *   usageOf(listed)                        → { [datasetId]: { in:[txId…], out:[txId…] } }   데이터셋 뷰가 IN/OUT 표시에 쓴다
 *
 * edit = { start, end, text }
 */
const { setAttrEdit, escapeAttr } = require('./attrEdit');
const { uniqueId } = require('./insertModel');
const D = require('./datasetModel');

const NL = '\n';
const lower = (s) => String(s == null ? '' : s).toLowerCase();

/* 뷰의 항목 — 순서·입력 종류는 뷰가 정하고, 설명은 카탈로그(Transaction.attrs/events)에서 읽는다 */
const FIELDS = [
	{ name: 'data-m-url',            label: '요청 주소',    kind: 'text',   group: 'basic', suggest: ['/common/select.do', '/common/save.do'], mono: true },
	{ name: 'data-m-queryid',        label: '조회 쿼리',    kind: 'text',   group: 'basic', mono: true },
	{ name: 'data-m-insertqueryid',  label: '등록 쿼리',    kind: 'text',   group: 'save',  mono: true },
	{ name: 'data-m-updatequeryid',  label: '수정 쿼리',    kind: 'text',   group: 'save',  mono: true },
	{ name: 'data-m-deletequeryid',  label: '삭제 쿼리',    kind: 'text',   group: 'save',  mono: true },
	{ name: 'data-m-request',        label: '요청 데이터',  kind: 'source', group: 'bind' },
	{ name: 'data-m-send',           label: '요청 방식',  kind: 'select', group: 'bind',  values: ['', 'map', 'modified', 'all'], hint: '비움 = auto(저장 쿼리가 있으면 modified, 아니면 map)' },
	{ name: 'data-m-response',       label: '응답 데이터셋', kind: 'response', group: 'bind' },
	{ name: 'data-m-confirmmsg',     label: '확인 문구',    kind: 'text',   group: 'msg' },
	{ name: 'data-m-successmsg',     label: '성공 문구',    kind: 'text',   group: 'msg' },
	{ name: 'data-m-emptymsg',       label: '변경 없음 문구', kind: 'text', group: 'msg' },
	{ name: 'data-m-applychange',    label: '저장 확정',  kind: 'bool',   group: 'after' },
	{ name: 'data-m-then',           label: '이어서 실행',  kind: 'then',   group: 'after' },
	{ name: 'data-m-progress',       label: '진행 표시',    kind: 'select', group: 'after', values: ['', 'false'], hint: '비움 = 표시' },
	{ name: 'data-m-footer',         label: '푸터 표시',    kind: 'select', group: 'after', values: ['', 'false'], hint: '비움 = 표시' },
	{ name: 'data-m-onbefore',       label: '실행 전',      kind: 'text',   group: 'event', mono: true },
	{ name: 'data-m-onsuccess',      label: '성공 시',      kind: 'text',   group: 'event', mono: true },
	{ name: 'data-m-onerror',        label: '실패 시',      kind: 'text',   group: 'event', mono: true },
	{ name: 'data-m-onafter',        label: '실행 후',      kind: 'text',   group: 'event', mono: true },
];
const GROUPS = [['basic', '기본'], ['save', '저장 쿼리'], ['bind', '요청·응답'], ['msg', '문구'], ['after', '뒤처리'], ['event', '이벤트']];

function listTransactions(text) {
	const listed = D.listDatasets(text);
	const { parseStructure } = require('./structure');
	const { parseOpenTag, unescapeAttr } = require('./attrEdit');
	const nodes = parseStructure(text).nodes.filter((n) => n.kind === 'component');
	const attrMap = (n) => { const m = {}; for (const a of parseOpenTag(text, n.openStart, n.openEnd).attrs) m[lower(a.name)] = unescapeAttr(a.value == null ? '' : a.value); return m; };
	const transactions = [];
	for (const n of nodes) {
		if (lower(n.type) !== 'transaction') continue;
		const a = attrMap(n);
		transactions.push({
			id: a.id || '', openStart: n.openStart, openEnd: n.openEnd, start: n.start, end: n.end == null ? n.openEnd : n.end,
			attrs: a,
			kind: (a['data-m-insertqueryid'] || a['data-m-updatequeryid'] || a['data-m-deletequeryid'] || /save/i.test(a['data-m-url'] || '')) ? 'save' : 'select',
			request: a['data-m-request'] || '',
			response: parseResponse(a['data-m-response']),
			then: (a['data-m-then'] || '').split(',').map((s) => s.trim()).filter(Boolean),
		});
	}
	/* IN 후보 — 데이터셋·폼·그리드(요청 출처가 될 수 있는 것) */
	const sources = listed.datasets.map((d) => ({ type: 'dataset', id: d.id, cols: d.mode === 'json' ? d.json.cols.length : d.columns.length }))
		.concat(listed.bindable.filter((b) => ['form', 'grid'].includes(lower(b.type))).map((b) => ({ type: lower(b.type), id: b.id })))
		.filter((s) => s.id);
	return { transactions, datasets: listed.datasets, bindable: listed.bindable, sources };
}

function transactionAt(text, offset, listed) {
	const { transactions } = listed || listTransactions(text);
	for (const t of transactions) if (t.start <= offset && offset <= t.end) return t;
	return null;
}

function setAttr(text, tx, name, value) {
	const e = setAttrEdit(text, tx.openStart, tx.openEnd, name, value === '' ? null : value);
	return e ? [e] : [];
}

/** "ds_a:key1, ds_b" → [{ id:'ds_a', key:'key1' }, { id:'ds_b', key:'' }] */
function parseResponse(spec) {
	return String(spec || '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
		const i = s.indexOf(':');
		return i < 0 ? { id: s, key: '' } : { id: s.slice(0, i).trim(), key: s.slice(i + 1).trim() };
	});
}
function joinResponse(list) {
	return (list || []).filter((r) => r && r.id).map((r) => r.key ? r.id + ':' + r.key : r.id).join(',');
}
function setResponse(text, tx, list) { return setAttr(text, tx, 'data-m-response', joinResponse(list)); }

/** 새 트랜잭션 — 마지막 트랜잭션 뒤, 없으면 마지막 데이터셋 뒤, 그것도 없으면 <body> 바로 뒤 */
function newTransaction(text, id, attrs) {
	const listed = listTransactions(text);
	const txId = uniqueId(text, id || 'tx_new');
	const a = Object.assign({ 'data-m-url': '/common/select.do' }, attrs || {});
	let pos, ind;
	const lineIndent = (p) => { const ls = text.lastIndexOf('\n', p - 1) + 1; return (/^[ \t]*/.exec(text.slice(ls, p)) || [''])[0]; };
	if (listed.transactions.length) { const last = listed.transactions[listed.transactions.length - 1]; pos = last.end; ind = lineIndent(last.openStart); }
	else if (listed.datasets.length) { const last = listed.datasets[listed.datasets.length - 1]; pos = last.end; ind = lineIndent(last.openStart); }
	else { const m = /<body\b[^>]*>/i.exec(text); if (m) { pos = m.index + m[0].length; ind = lineIndent(m.index) + '\t'; } else { pos = 0; ind = ''; } }
	let tag = '<div data-m-type="transaction" id="' + escapeAttr(txId) + '"';
	for (const k of Object.keys(a)) if (a[k] != null && a[k] !== '') tag += ' ' + k + '="' + escapeAttr(a[k]) + '"';
	tag += '></div>';
	return [{ start: pos, end: pos, text: NL + ind + tag, id: txId }];
}

/** 데이터셋별 IN/OUT 사용처 — { dsId: { in:[txId…], out:[txId…] } } */
function usageOf(listed) {
	const use = {};
	const at = (id) => (use[id] = use[id] || { in: [], out: [] });
	for (const t of listed.transactions) {
		if (t.request) at(t.request).in.push(t.id);
		for (const r of t.response) at(r.id).out.push(t.id);
	}
	return use;
}

module.exports = { FIELDS, GROUPS, listTransactions, transactionAt, setAttr, parseResponse, joinResponse, setResponse, newTransaction, usageOf, applyEdits: D.applyEdits };

};
__mods["transactionView"] = function (module, exports, require) {
/*
 * transactionView.js — 「MOCA 트랜잭션」 사이드바 뷰 (WebviewView) — 소스의 선언형 트랜잭션을 만들고 IN/OUT 바인딩을 편집한다
 * ==========================================================================
 * 화면 HTML 의 <div data-m-type="transaction"> 을 탭으로 고르고 url·queryId·저장 queryId·문구·이벤트를 표에서 고친다.
 *   - IN(요청, data-m-request): 데이터셋·폼·그리드 목록에서 고른다. 요청 방식(data-m-send)도 여기서.
 *   - OUT(응답, data-m-response): 데이터셋을 여러 개 붙이고 각각 응답키를 적는다 → "ds_a:key,ds_b" 로 소스에 쓴다.
 *   - 선택 기준은 소스 커서(extension.js 선택 동기화 허브가 selectAt 을 부른다). 탭으로 직접 고를 수도 있다.
 *   - 계산은 transactionModel(순수) 이 하고, 여기서는 WorkspaceEdit 로 적용만 한다. 저장하지 않는다(Ctrl+S 는 사용자 몫).
 *   - 항목 순서·입력 종류는 뷰가 정하고 **설명은 카탈로그**(Transaction.attrs/events)에서 읽는다 — 속성 목록을 코드에 복사하지 않는다.
 */
const vscode = require('vscode');
const VS = require('./viewStyle');   // 네 뷰 공통 스타일·문구 표준
const T = require('./transactionModel');
const model = require('./model');
const { deleteRangeFor } = require('./insertModel');

let _view = null;
let _store = null;
let _doc = null;
let _selectedId = '';
let _timer = null;
let _out = null;

const isScreenDoc = (doc) => doc && doc.uri.scheme === 'file' && /\.(html|jsp)$/i.test(doc.fileName);

function log(s) {
	if (!_out) _out = vscode.window.createOutputChannel('MOCA 트랜잭션');
	_out.appendLine(new Date().toTimeString().slice(0, 8) + ' ' + s);
}

function activate(context, store) {
	_store = store;
	const provider = {
		resolveWebviewView(view) {
			_view = view;
			view.webview.options = { enableScripts: true };
			view.webview.html = html();
			view.webview.onDidReceiveMessage((m) => onMessage(m).catch((e) => log('오류: ' + (e && e.message))));
			view.onDidChangeVisibility(() => { if (view.visible) render(); });
			view.onDidDispose(() => { _view = null; });
			render();
		}
	};
	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider('mocaTransaction', provider),
		vscode.commands.registerCommand('moca.newTransaction', () => newTransactionCommand()),
		vscode.workspace.onDidChangeTextDocument((e) => {
			if (!_doc || e.document !== _doc) return;
			clearTimeout(_timer);
			_timer = setTimeout(render, 300);
		}),
		vscode.window.onDidChangeActiveTextEditor((ed) => {
			if (ed && isScreenDoc(ed.document) && ed.document !== _doc) selectAt(ed.document, ed.document.offsetAt(ed.selection.active));
		}),
		vscode.workspace.onDidCloseTextDocument((doc) => { if (doc === _doc) { _doc = null; render(); } }),
		store.onDidChange(() => render())
	);
	const ed = vscode.window.activeTextEditor;
	if (ed && isScreenDoc(ed.document)) selectAt(ed.document, ed.document.offsetAt(ed.selection.active));
}

/** 소스 커서 → 커서가 든 트랜잭션으로 (extension.js 선택 동기화 허브가 부른다) */
function selectAt(doc, offset) {
	if (!isScreenDoc(doc)) return;
	const changed = doc !== _doc;
	_doc = doc;
	const tx = T.transactionAt(doc.getText(), offset);
	if (tx) _selectedId = tx.id;
	else if (changed) _selectedId = '';
	render();
}

/* ── 모델 ──────────────────────────────────────────────────────── */

function buildModel() {
	if (!_doc) return { empty: '화면 HTML 을 열면 그 화면의 트랜잭션이 여기 나타납니다.' };
	const text = _doc.getText();
	const L = T.listTransactions(text);
	if (!L.transactions.find((t) => t.id === _selectedId)) _selectedId = L.transactions.length ? L.transactions[0].id : '';
	return {
		selected: _selectedId,
		fields: fieldsWithCatalog(),
		groups: T.GROUPS,
		transactions: L.transactions.map((t) => ({
			id: t.id, kind: t.kind, openStart: t.openStart, openEnd: t.openEnd, attrs: t.attrs,
			request: t.request, response: t.response, then: t.then,
		})),
		sources: L.sources,
		datasets: L.datasets.map((d) => ({ id: d.id, cols: d.mode === 'json' ? d.json.cols.length : d.columns.length })),
		txIds: L.transactions.map((t) => t.id),
	};
}

/** 항목 설명·허용값은 카탈로그(Transaction.attrs + events)에서 */
function fieldsWithCatalog() {
	const byAttr = new Map();
	if (_store && _store.ready) {
		const comp = model.componentByType(_store.index, 'transaction');
		if (comp) for (const leaf of model.listAttrs(comp.def, 'root')) byAttr.set(String(leaf.attr).toLowerCase(), { desc: leaf.desc || '' });
	}
	return T.FIELDS.map((f) => Object.assign({}, f, { desc: (byAttr.get(f.name) || { desc: '' }).desc }));
}

function render() {
	if (!_view) return;
	try { _view.webview.postMessage(Object.assign({ cmd: 'model' }, buildModel())); }
	catch (e) { log('render 실패: ' + (e && e.message)); }
}

/* ── 편집 ──────────────────────────────────────────────────────── */

async function applyEdits(edits, what) {
	if (!_doc || !edits || !edits.length) return false;
	const we = new vscode.WorkspaceEdit();
	for (const e of edits) we.replace(_doc.uri, new vscode.Range(_doc.positionAt(e.start), _doc.positionAt(e.end)), e.text);
	const ok = await vscode.workspace.applyEdit(we);
	log(what + ' → ' + (ok ? '적용' : '실패'));
	if (!ok) vscode.window.showWarningMessage('MOCA 트랜잭션: 소스 편집을 적용하지 못했습니다 (' + what + ')');
	return ok;
}

function current() {
	const text = _doc.getText();
	const listed = T.listTransactions(text);
	return { text, listed, tx: listed.transactions.find((t) => t.id === _selectedId) || null };
}

async function onMessage(msg) {
	if (!msg) return;
	if (msg.cmd === 'ready') { render(); return; }
	if (msg.cmd === 'newTx') { await newTransactionCommand(); return; }
	if (!_doc) return;
	if (msg.cmd === 'select') { _selectedId = String(msg.id || ''); render(); return; }
	const { text, listed, tx } = current();
	if (msg.cmd === 'reveal') { if (msg.start >= 0) require('./layoutPreview').revealRange(_doc, msg.start, msg.end); return; }
	if (!tx) return;

	if (msg.cmd === 'set') {                                   // 속성 하나 — id 포함
		const value = msg.value == null ? '' : String(msg.value);
		if (msg.name === 'id') {
			const v = value.trim();
			if (!v) { vscode.window.showWarningMessage('MOCA 트랜잭션: 아이디는 비울 수 없습니다.'); render(); return; }
			if (v !== tx.id && listed.transactions.some((t) => t.id === v)) { vscode.window.showWarningMessage('MOCA 트랜잭션: 이미 있는 아이디입니다 — ' + v); render(); return; }
			/* 다른 트랜잭션의 data-m-then 이 이 id 를 가리키면 같이 바꾼다 */
			const edits = T.setAttr(text, tx, 'id', v);
			for (const o of listed.transactions) {
				if (o === tx || !o.then.includes(tx.id)) continue;
				edits.push(...T.setAttr(text, o, 'data-m-then', o.then.map((x) => (x === tx.id ? v : x)).join(',')));
			}
			const ok = await applyEdits(edits, '트랜잭션 id="' + v + '"');
			if (ok) _selectedId = v;
			return;
		}
		await applyEdits(T.setAttr(text, tx, msg.name, value), '트랜잭션 ' + msg.name + '="' + value + '" @' + tx.id);
		return;
	}
	if (msg.cmd === 'setResponse') {                           // OUT 목록 통째로 [{id,key}]
		await applyEdits(T.setResponse(text, tx, msg.list || []), 'OUT 응답 @' + tx.id);
		return;
	}
	if (msg.cmd === 'delTx') {
		const pick = await vscode.window.showWarningMessage(tx.id + ' 트랜잭션을 삭제할까요?', { modal: true }, '삭제');
		if (pick !== '삭제') return;
		const r = deleteRangeFor(text, tx.openStart);
		await applyEdits([{ start: r.start, end: r.end, text: '' }], '트랜잭션 삭제 ' + tx.id);
		_selectedId = '';
		return;
	}
}

/** 새 트랜잭션 — 명령(moca.newTransaction)과 뷰의 「＋ 새 트랜잭션」 이 함께 쓴다 */
async function newTransactionCommand() {
	const ed = vscode.window.activeTextEditor || vscode.window.visibleTextEditors.find((x) => isScreenDoc(x.document));
	if (!ed || !isScreenDoc(ed.document)) { vscode.window.showInformationMessage('MOCA 트랜잭션: 화면 HTML 을 먼저 여세요.'); return; }
	const doc = ed.document;
	const id = await vscode.window.showInputBox({
		prompt: '새 트랜잭션 아이디', value: 'tx_', valueSelection: [3, 3],
		validateInput: (v) => /^[A-Za-z_$][\w$]*$/.test(String(v || '').trim()) ? null : '영문·숫자·_ 로 된 아이디를 적으세요'
	});
	if (!id) return;
	const kind = await vscode.window.showQuickPick(
		[{ label: '조회', description: '/common/select.do · queryId · IN 단건 → body · OUT 데이터셋', value: 'select' },
		 { label: '저장', description: '/common/save.do · insert/update/delete queryId · IN 변경분 → list', value: 'save' }],
		{ placeHolder: '트랜잭션 종류' });
	if (!kind) return;
	_doc = doc;
	const text = doc.getText();
	const attrs = kind.value === 'save' ? { 'data-m-url': '/common/save.do', 'data-m-confirmmsg': '저장하시겠습니까?', 'data-m-successmsg': '저장되었습니다.', 'data-m-applychange': 'true' } : { 'data-m-url': '/common/select.do' };
	const edits = T.newTransaction(text, id.trim(), attrs);
	const ok = await applyEdits(edits, '새 트랜잭션 ' + edits[0].id);
	if (!ok) return;
	_selectedId = edits[0].id;
	const lead = edits[0].text.length - edits[0].text.replace(/^\s+/, '').length;
	const pos = doc.positionAt(edits[0].start + lead + 1);
	ed.selection = new vscode.Selection(pos, pos);
	ed.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
	render();
}

/* ── 웹뷰 문서 ─────────────────────────────────────────────────── */

function html() {
	const nonce = String(Date.now()) + Math.random().toString(36).slice(2);
	return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
${VS.CSS}
	/* 데이터셋 뷰와 같은 문법 — 트랜잭션 selectbox · 아이디 줄 · 흐름 한 줄 · 그룹 박스(표). 파일명은 쓰지 않는다. 세로로 꽉 채운다 */
	html, body { height: 100%; }
	body { display: flex; flex-direction: column; box-sizing: border-box; padding-top: 6px; }
	#empty:empty { display: none; }
	#top, #idrow { flex: 0 0 auto; margin: 0 0 6px; }
	#top select { flex: 1; min-width: 0; font-family: var(--vscode-editor-font-family, Consolas, monospace); }
	#idrow .k { width: 44px; }
	#idrow input { font-family: var(--vscode-editor-font-family, Consolas, monospace); }
	#flow { flex: 0 0 auto; margin: 0 0 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	#flow .mono { opacity: 1; }
	#body { flex: 1; min-height: 0; overflow: auto; }
	.box { margin: 0 0 8px; }
	.box-h { cursor: pointer; user-select: none; }
	.box-h .tw { font-size: 9px; opacity: .8; width: 10px; }
	.box.closed .box-h .tw { transform: rotate(-90deg); }
	.box.closed .sheet { display: none; }
	.sheet { max-height: none; overflow: visible; }
	.sheet table { min-width: 0; }
	.sheet td.k { width: 40%; }
	.sheet td.k .cell { line-height: 24px; opacity: .6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.sheet tr.present td.k .cell { opacity: 1; font-weight: 600; }
	.sheet td.x { visibility: hidden; }
	.sheet tr.present td.x { visibility: visible; }
	#hint { flex: 0 0 auto; margin-top: 6px; }
</style>
</head>
<body>
<div id="empty" class="empty"></div>
<div id="top" class="row1" hidden></div>
<div id="idrow" class="row1" hidden></div>
<div id="flow" class="hint" hidden></div>
<div id="body" hidden></div>
<div id="hint" class="hint" hidden>값을 고치고 Enter 또는 다른 곳 클릭 = 소스 반영 · 비우거나 ✕ = 속성 삭제 · 스크립트에서는 execute() 만 부릅니다</div>
<script nonce="${nonce}">
	const vscode = acquireVsCodeApi();
	let cur = null, pending = null;
	const closed = new Set();

	function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
	function editing() { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'SELECT') && a.dataset.dirty === '1'; }
	function post(m) { vscode.postMessage(m); }

	function render(m) {
		cur = m;
		const empty = document.getElementById('empty'), top = document.getElementById('top'), idrow = document.getElementById('idrow'), flow = document.getElementById('flow'), body = document.getElementById('body'), hint = document.getElementById('hint');
		top.innerHTML = ''; idrow.innerHTML = ''; flow.innerHTML = ''; body.innerHTML = '';
		if (m.empty) { top.hidden = idrow.hidden = flow.hidden = body.hidden = hint.hidden = true; empty.textContent = m.empty; return; }
		empty.textContent = ''; top.hidden = false;
		/* 1) 트랜잭션 selectbox + 새 트랜잭션 */
		const sel = el('select');
		if (!m.transactions.length) { const o = el('option', null, '트랜잭션 없음'); o.value = ''; sel.appendChild(o); sel.disabled = true; }
		for (const t of m.transactions) { const o = el('option', null, (t.id || '(아이디 없음)') + (t.kind === 'save' ? ' · 저장' : ' · 조회')); o.value = t.id; sel.appendChild(o); }
		sel.value = m.selected;
		sel.onchange = () => post({ cmd: 'select', id: sel.value });
		top.appendChild(sel);
		const add = el('button', null, '+ 새 트랜잭션'); add.onclick = () => post({ cmd: 'newTx' }); top.appendChild(add);
		const tx = m.transactions.find((t) => t.id === m.selected);
		if (!tx) { idrow.hidden = flow.hidden = body.hidden = hint.hidden = true; empty.textContent = '';   /* 비었다는 말은 적지 않는다 — 바로 위 「+ 새 트랜잭션」이 이미 그 말을 한다(2026-09-18 지시) */ return; }
		/* 2) 아이디 · 입력칸 · 삭제 */
		idrow.hidden = false;
		idrow.appendChild(el('span', 'k', '아이디'));
		const idInp = el('input', 'grow'); idInp.type = 'text'; idInp.value = tx.id; idInp.title = '$p.get(아이디).execute() 로 부르는 이름 — 바꾸면 다른 트랜잭션의 이어서 실행(data-m-then)도 따라갑니다';
		wireText(idInp, tx.id, (v) => post({ cmd: 'set', name: 'id', value: v }));
		idrow.appendChild(idInp);
		const del = el('button', null, '삭제'); del.onclick = () => post({ cmd: 'delTx' }); idrow.appendChild(del);
		/* 3) 흐름 한 줄 — 요청 → 트랜잭션 → 응답 */
		flow.hidden = false;
		flow.appendChild(el('span', null, '요청 '));
		flow.appendChild(el('span', 'mono', tx.request || '없음'));
		flow.appendChild(el('span', null, ' → '));
		const t = el('span', 'mono', tx.id + (tx.kind === 'save' ? '(저장)' : '(조회)')); t.title = tx.attrs['data-m-url'] || '/common/select.do'; flow.appendChild(t);
		flow.appendChild(el('span', null, ' → 응답 '));
		flow.appendChild(el('span', 'mono', tx.response.length ? tx.response.map((r) => r.id + (r.key ? ':' + r.key : '')).join(', ') : '없음'));
		if (tx.then.length) { flow.appendChild(el('span', null, ' → 이어서 ')); flow.appendChild(el('span', 'mono', tx.then.join(', '))); }
		/* 4) 그룹 박스 */
		body.hidden = false; hint.hidden = false;
		for (const [g, title] of m.groups) body.appendChild(group(tx, m, g, title));
	}

	function group(tx, m, g, title) {
		const fields = m.fields.filter((f) => f.group === g);
		const box = el('div', 'box' + (closed.has(g) ? ' closed' : ''));
		const h = el('div', 'box-h'); h.appendChild(el('span', 'tw', '▾')); h.appendChild(el('span', null, title));
		const cnt = fields.filter((f) => f.kind === 'response' ? tx.response.length > 0 : (tx.attrs[f.name] != null && tx.attrs[f.name] !== '')).length;
		h.appendChild(el('span', 'n', cnt + '/' + fields.length)); h.appendChild(el('span', 'sp'));
		h.onclick = () => { if (closed.has(g)) closed.delete(g); else closed.add(g); box.classList.toggle('closed'); };
		box.appendChild(h);
		const wrap = el('div', 'sheet'), table = el('table');
		const thead = el('thead'), hr = el('tr'); hr.appendChild(el('th', null, '')); hr.appendChild(el('th', null, '항목')); hr.appendChild(el('th', null, '값')); thead.appendChild(hr); table.appendChild(thead);
		const tbody = el('tbody');
		for (const f of fields) { if (f.kind === 'response') outRows(tbody, tx, m, f); else tbody.appendChild(fieldRow(tx, m, f)); }
		table.appendChild(tbody); wrap.appendChild(table); box.appendChild(wrap);
		return box;
	}

	function nameCell(f, present, title) {
		const td = el('td', 'k'); const c = el('div', 'cell', f.label); c.title = title; td.appendChild(c); return td;
	}

	function fieldRow(tx, m, f) {
		const v = tx.attrs[f.name] == null ? '' : tx.attrs[f.name];
		const present = v !== '';
		const title = f.name + (f.desc ? '\\n' + f.desc : '') + (f.hint ? '\\n' + f.hint : '');
		const tr = el('tr', present ? 'present' : '');
		const x = el('td', 'x', '✕'); x.title = '속성 삭제'; x.onclick = () => { if (present) post({ cmd: 'set', name: f.name, value: '' }); }; tr.appendChild(x);
		tr.appendChild(nameCell(f, present, title));
		const td = el('td');
		let inp;
		if (f.kind === 'bool') {
			td.className = 'c'; inp = el('input'); inp.type = 'checkbox'; inp.checked = v === 'true';
			inp.onchange = () => post({ cmd: 'set', name: f.name, value: inp.checked ? 'true' : '' });
		} else if (f.kind === 'select') {
			inp = el('select', 'cell');
			for (const o of f.values) { const op = el('option', null, o === '' ? '(기본)' : o); op.value = o; inp.appendChild(op); }
			if (v && !f.values.includes(v)) { const op = el('option', null, v + ' (현재값)'); op.value = v; inp.appendChild(op); }
			inp.value = v; inp.onchange = () => post({ cmd: 'set', name: f.name, value: inp.value });
		} else if (f.kind === 'source') {                          // 요청 데이터 — 데이터셋·폼·그리드 중에서
			inp = el('select', 'cell');
			const o0 = el('option', null, '(없음)'); o0.value = ''; inp.appendChild(o0);
			for (const s of m.sources) { const op = el('option', null, s.type + '  ' + s.id + (s.cols != null ? '  · 컬럼 ' + s.cols + '개' : '')); op.value = s.id; inp.appendChild(op); }
			if (v && !m.sources.some((s) => s.id === v)) { const op = el('option', null, v + ' (현재값 — 화면에 없음)'); op.value = v; inp.appendChild(op); }
			inp.value = v; inp.onchange = () => post({ cmd: 'set', name: f.name, value: inp.value });
		} else if (f.kind === 'then') {                            // 이어서 실행 — 다른 트랜잭션 아이디, 쉼표
			inp = el('input', 'cell mono'); inp.type = 'text'; inp.value = v;
			const dl = el('datalist'); dl.id = 'dl_then';
			for (const id of m.txIds) if (id !== tx.id) { const op = el('option'); op.value = id; dl.appendChild(op); }
			td.appendChild(dl); inp.setAttribute('list', dl.id);
			wireText(inp, v, (nv) => post({ cmd: 'set', name: f.name, value: nv }));
		} else {
			inp = el('input', 'cell' + (f.mono ? ' mono' : '')); inp.type = 'text'; inp.value = v;
			if (f.suggest) { const dl = el('datalist'); dl.id = 'dl_' + f.name.replace(/[^a-z]/g, ''); for (const s of f.suggest) { const op = el('option'); op.value = s; dl.appendChild(op); } td.appendChild(dl); inp.setAttribute('list', dl.id); }
			wireText(inp, v, (nv) => post({ cmd: 'set', name: f.name, value: nv }));
		}
		inp.title = title;
		td.appendChild(inp); tr.appendChild(td);
		return tr;
	}

	/* 응답 데이터셋(OUT) — 데이터셋 여러 개 + 응답키. 첫 줄은 추가 selectbox, 그 아래 한 줄에 하나씩 */
	function outRows(tbody, tx, m, f) {
		const list = tx.response.slice();
		const title = f.name + (f.desc ? '\\n' + f.desc : '');
		const tr = el('tr', list.length ? 'present' : '');
		tr.appendChild(el('td', 'x', ''));
		tr.appendChild(nameCell(f, list.length > 0, title));
		const td = el('td');
		const addSel = el('select', 'cell');
		const o0 = el('option', null, '응답을 넣을 데이터셋 추가…'); o0.value = ''; addSel.appendChild(o0);
		for (const d of m.datasets) if (!list.some((r) => r.id === d.id)) { const op = el('option', null, d.id + '  · 컬럼 ' + d.cols + '개'); op.value = d.id; addSel.appendChild(op); }
		addSel.onchange = () => { if (!addSel.value) return; list.push({ id: addSel.value, key: '' }); post({ cmd: 'setResponse', list }); };
		addSel.title = title;
		td.appendChild(addSel); tr.appendChild(td); tbody.appendChild(tr);
		list.forEach((r, i) => {
			const row = el('tr', 'present');
			const x = el('td', 'x', '✕'); x.title = '이 응답 대상 빼기'; x.onclick = () => { const l = list.slice(); l.splice(i, 1); post({ cmd: 'setResponse', list: l }); }; row.appendChild(x);
			const k = el('td', 'k'); const kc = el('div', 'cell mono', '↳ ' + r.id); kc.title = '응답을 넣을 데이터셋'; k.appendChild(kc); row.appendChild(k);
			const vtd = el('td');
			const key = el('input', 'cell mono'); key.type = 'text'; key.value = r.key; key.title = '응답키 — 비우면 queryId, 없으면 list/list1/data1';
			wireText(key, r.key, (nv) => { const l = list.slice(); l[i] = { id: r.id, key: nv.trim() }; post({ cmd: 'setResponse', list: l }); });
			vtd.appendChild(key); row.appendChild(vtd);
			tbody.appendChild(row);
		});
	}

	function wireText(inp, orig, commit) {
		inp.oninput = () => { inp.dataset.dirty = inp.value !== orig ? '1' : ''; };
		inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } else if (e.key === 'Escape') { e.preventDefault(); inp.value = orig; inp.dataset.dirty = ''; inp.blur(); } };
		inp.onblur = () => { if (inp.dataset.dirty === '1') { inp.dataset.dirty = ''; commit(inp.value); } if (pending) { const p = pending; pending = null; render(p); } };
	}

	window.addEventListener('message', (e) => {
		if (!e.data || e.data.cmd !== 'model') return;
		if (editing()) { pending = e.data; return; }
		render(e.data);
	});
	post({ cmd: 'ready' });
${VS.EDIT_NOTIFY}
${VS.HELP_ICON}
</script>
</body>
</html>`;
}

module.exports = { activate, selectAt };

};
__mods["htmlContext"] = function (module, exports, require) {
/*
 * htmlContext.js — "커서가 지금 어디에 있나" 를 판정하는 순수 파서
 * ==========================================================================
 * 정규식 하나로 때우면 data-m-toolbarbtnpc='{"exdn":"true"}' 처럼 값 안에 따옴표가 섞인
 * 속성에서 무너진다. 그래서 태그 안을 작은 토크나이저로 훑는다(vscode API 미사용).
 */

/** <script> 안(=JS 영역)인지 — HTML 문서에서 JS 자동완성을 켤지 정하는 판정 */
function isInScript(text, offset) {
	const re = /<script\b[^>]*>|<\/script\s*>/gi;
	let inScript = false;
	let m;
	while ((m = re.exec(text)) !== null) {
		if (m.index >= offset) break;
		inScript = m[0][1] !== '/';
	}
	return inScript;
}

/**
 * 태그 안의 속성들을 훑는다.
 *   start : 태그명 바로 뒤 offset
 *   stop  : 여기까지만 읽는다(커서 위치). Infinity 면 태그 끝('>')까지.
 * 반환 { attrs, pending, end }
 *   pending = { kind:'name', prefix }               → 속성명 입력 중
 *           | { kind:'value', name, quote, value, valueStart } → 속성값 입력 중
 */
function tokenizeTag(text, start, stop) {
	const limit = Math.min(stop == null ? Infinity : stop, text.length);
	const attrs = {};
	let pending = { kind: 'name', prefix: '' };
	let i = start;

	while (i < limit) {
		while (i < limit && /\s/.test(text[i])) i++;
		if (i >= limit) { pending = { kind: 'name', prefix: '' }; break; }
		if (text[i] === '>' ) { i++; break; }
		if (text[i] === '/' && text[i + 1] === '>') { i += 2; break; }

		const nameStart = i;
		while (i < limit && !/[\s=>/]/.test(text[i])) i++;
		const name = text.slice(nameStart, i);
		if (i >= limit) { pending = { kind: 'name', prefix: name }; break; }

		let j = i;
		while (j < limit && /\s/.test(text[j])) j++;
		if (text[j] !== '=') {                       // 값 없는 속성
			attrs[name.toLowerCase()] = '';
			i = j;
			pending = { kind: 'name', prefix: '' };
			continue;
		}
		j++;
		while (j < limit && /\s/.test(text[j])) j++;
		if (j >= limit) { pending = { kind: 'value', name, quote: '', value: '', valueStart: j }; i = j; break; }

		const q = text[j];
		if (q === '"' || q === "'") {
			const end = text.indexOf(q, j + 1);
			if (end < 0 || end >= limit) {           // 닫는 따옴표 전 = 값 입력 중
				pending = { kind: 'value', name, quote: q, value: text.slice(j + 1, limit), valueStart: j + 1 };
				i = limit;
				break;
			}
			attrs[name.toLowerCase()] = text.slice(j + 1, end);
			i = end + 1;
			pending = { kind: 'name', prefix: '' };
		} else {                                     // 따옴표 없는 값
			let e = j;
			while (e < limit && !/[\s>]/.test(text[e])) e++;
			if (e >= limit) {
				pending = { kind: 'value', name, quote: '', value: text.slice(j, limit), valueStart: j };
				i = e;
				break;
			}
			attrs[name.toLowerCase()] = text.slice(j, e);
			i = e;
			pending = { kind: 'name', prefix: '' };
		}
	}
	return { attrs, pending, end: i };
}

/**
 * 커서가 여는 태그 안이면 그 태그의 문맥을 돌려준다(아니면 null).
 *   { tagName, attrs, pending, tagStart }
 * attrs 는 커서 뒤까지 포함한 태그 전체를 읽는다 — 커서가 data-m-type 앞에 있어도 타입을 알아야 하므로.
 */
function tagContextAt(text, offset) {
	const lt = text.lastIndexOf('<', offset - 1);
	if (lt < 0) return null;
	const gt = text.lastIndexOf('>', offset - 1);
	if (gt > lt) return null;                        // 이미 닫힌 태그 뒤 = 태그 밖
	if (/^<[/!?]/.test(text.slice(lt, lt + 2))) return null;

	const m = /^<([a-zA-Z][\w:-]*)/.exec(text.slice(lt, offset));
	if (!m) return null;
	const nameEnd = lt + m[0].length;
	if (nameEnd > offset) return null;               // 아직 태그명을 치는 중

	const cur = tokenizeTag(text, nameEnd, offset);
	const full = tokenizeTag(text, nameEnd, Infinity);
	return { tagName: m[1].toLowerCase(), attrs: full.attrs, pending: cur.pending, tagStart: lt };
}

/**
 * td/th/col 처럼 자기 태그엔 data-m-type 이 없는 자리에서, 감싸고 있는 컴포넌트 타입을 추정한다.
 * (커서 앞쪽에서 가장 가까운 data-m-type 을 채택 — 화면 마크업이 컴포넌트 중첩을 얕게 쓰는 전제)
 */
function enclosingType(text, offset) {
	const re = /data-m-type\s*=\s*["']([^"']+)["']/gi;
	let last = null;
	let m;
	while ((m = re.exec(text)) !== null) {
		if (m.index >= offset) break;
		last = m[1];
	}
	return last;
}

module.exports = { isInScript, tokenizeTag, tagContextAt, enclosingType };

};
__mods["docIndex"] = function (module, exports, require) {
/*
 * docIndex.js — 현재 편집 중인 화면 파일에서 "이 화면이 가진 것" 을 뽑는다
 * ==========================================================================
 * catalog.js 는 엔진이 제공하는 API 를, 이 색인은 화면이 선언한 것(컴포넌트 id·별칭·$p 함수)을 담당한다.
 * 둘을 합쳐야 $p.get('grd_main'). → Grid 메서드 처럼 실제로 쓸모 있는 자동완성이 나온다.
 */

/* 컬럼 정의(td/th/col)의 id 는 컴포넌트가 아니라 데이터 키라서 $p.get 후보로는 뒤로 밀어둔다 */
const COLUMN_TAGS = new Set(['td', 'th', 'col', 'option']);

/**
 * text(화면 HTML 또는 JS) → {
 *   ids:[{id,type,tag,line}], byId:Map, aliases:Map(별칭→id), scopeSymbols:[{name,isFunction,line}]
 * }
 */
function indexDocument(text) {
	const ids = [];
	const byId = new Map();
	const aliases = new Map();
	const scopeSymbols = [];

	const lineAt = makeLineResolver(text);

	/* ① 컴포넌트 id ─ 여는 태그를 훑어 id / data-m-type 을 짝지어 둔다 */
	const tagRe = /<([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
	let m;
	while ((m = tagRe.exec(text)) !== null) {
		const tag = m[1].toLowerCase();
		const body = m[2];
		const idm = /\bid\s*=\s*(["'])([^"']+)\1/i.exec(body);
		if (!idm) continue;
		const tm = /\bdata-m-type\s*=\s*(["'])([^"']+)\1/i.exec(body);
		const rec = {
			id: idm[2],
			type: tm ? tm[2] : null,
			tag,
			isColumn: COLUMN_TAGS.has(tag) && !tm,
			line: lineAt(m.index)
		};
		ids.push(rec);
		if (!byId.has(rec.id) || (!byId.get(rec.id).type && rec.type)) byId.set(rec.id, rec);
	}

	/* ② 별칭 ─ $p.mainGrid = $p.get("grd_main")  /  var grd = $p.get('grd_main') */
	const aliasRe = /(?:\$p\.([A-Za-z_$][\w$]*)|(?:var|let|const)\s+([A-Za-z_$][\w$]*))\s*=\s*\$p\.get\(\s*(["'])([^"']+)\3\s*\)/g;
	while ((m = aliasRe.exec(text)) !== null) {
		const name = m[1] || m[2];
		const id = m[4];
		aliases.set(name, id);
		if (m[1]) aliases.set('$p.' + name, id);
	}

	/* ③ 화면이 선언한 $p 심볼 ─ $p.fn_search = function(){…} / $p.BOARD_TYPE = 'NOTICE' */
	const seen = new Set();
	const symRe = /\$p\.([A-Za-z_$][\w$]*)\s*=\s*(async\s+)?(function\b|\([^)]*\)\s*=>)?/g;
	while ((m = symRe.exec(text)) !== null) {
		const name = m[1];
		if (seen.has(name)) continue;
		seen.add(name);
		scopeSymbols.push({ name, isFunction: !!m[3], line: lineAt(m.index) });
	}

	return { ids, byId, aliases, scopeSymbols };
}

function makeLineResolver(text) {
	const starts = [0];
	for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
	return (offset) => {
		let lo = 0, hi = starts.length - 1;
		while (lo < hi) {
			const mid = (lo + hi + 1) >> 1;
			if (starts[mid] <= offset) lo = mid; else hi = mid - 1;
		}
		return lo;
	};
}

module.exports = { indexDocument };

};
__mods["docCache"] = function (module, exports, require) {
/*
 * docCache.js — 문서별 색인 캐시(버전이 같으면 다시 파싱하지 않는다)
 * 자동완성은 키 입력마다 호출되므로, 매번 전체 문서를 정규식으로 훑으면 큰 화면에서 체감된다.
 */
const { indexDocument } = require('./docIndex');

const cache = new Map();   // uri → { version, data }

function getIndex(document) {
	const key = document.uri.toString();
	const hit = cache.get(key);
	if (hit && hit.version === document.version) return hit.data;
	const data = indexDocument(document.getText());
	cache.set(key, { version: document.version, data });
	return data;
}

function drop(document) {
	cache.delete(document.uri.toString());
}

module.exports = { getIndex, drop };

};
__mods["util"] = function (module, exports, require) {
const vscode = require('vscode');
const model = require('./model');

/** 설명 마크다운 — 시그니처/속성명을 코드블록으로 얹고 desc 를 붙인다 */
function md(title, desc, footer) {
	const s = new vscode.MarkdownString();
	if (title) s.appendCodeblock(title, 'javascript');
	if (desc) s.appendMarkdown(String(desc).replace(/\n/g, '  \n'));
	if (footer) s.appendMarkdown(`\n\n---\n_${footer}_`);
	s.supportHtml = false;
	return s;
}

/** 메서드 시그니처 → 스니펫 (필수 인자만 자리표시자로) */
function methodSnippet(name, sig) {
	const params = model.requiredParams(sig);
	if (!params.length) return new vscode.SnippetString(`${name}()$0`);
	const body = params.map((p, i) => `\${${i + 1}:${p}}`).join(', ');
	return new vscode.SnippetString(`${name}(${body})$0`);
}

/** 카탈로그 선언 순서를 유지하기 위한 정렬키 */
function sortKey(order, bucket) {
	return `${bucket == null ? 5 : bucket}${String(order == null ? 0 : order).padStart(4, '0')}`;
}

/** offset 구간 → Range */
function rangeOf(document, startOffset, endOffset) {
	return new vscode.Range(document.positionAt(startOffset), document.positionAt(endOffset));
}

module.exports = { md, methodSnippet, sortKey, rangeOf };

};
__mods["completion"] = function (module, exports, require) {
/*
 * completion.js — 자동완성 제공자
 * ==========================================================================
 * 한 제공자가 문맥을 보고 두 모드로 갈린다.
 *   ① HTML 태그 안        → data-m-* 속성 / 속성값 / class / data-m-type
 *   ② <script> 안 · .js   → $p · moca.$g · moca.$g.date · moca.$t · tran · 컴포넌트 인스턴스 메서드
 * 후보의 출처는 전부 catalog.js (+ 현재 화면이 선언한 id·$p 심볼).
 */
const vscode = require('vscode');
const model = require('./model');
const htmlContext = require('./htmlContext');
const docCache = require('./docCache');
const { md, methodSnippet, sortKey, rangeOf } = require('./util');

const TRIGGERS = ['-', '"', "'", ' ', '.', '$', '(', ':'];

/* 컬럼 정의 태그 → Grid attrs 의 하위 그룹명 */
const COLUMN_SCOPE = { td: 'td', th: 'th', col: 'col' };

class MocaCompletionProvider {
	constructor(store) { this.store = store; }

	provideCompletionItems(document, position) {
		const index = this.store.index;
		if (!index) return undefined;
		const text = document.getText();
		const offset = document.offsetAt(position);
		const isHtml = document.languageId !== 'javascript';

		if (isHtml && !htmlContext.isInScript(text, offset)) {
			return htmlCompletions(index, document, position, text, offset);
		}
		return jsCompletions(index, document, position);
	}
}

/* ══ HTML ═══════════════════════════════════════════════════════════════ */

function htmlCompletions(index, document, position, text, offset) {
	const ctx = htmlContext.tagContextAt(text, offset);
	if (!ctx) return undefined;

	const comp = ownerComponent(index, ctx, text);
	const items = [];

	if (ctx.pending.kind === 'value') {
		return valueCompletions(index, document, position, ctx, comp, offset);
	}

	/* 속성명 위치 */
	const start = offset - (ctx.pending.prefix || '').length;
	const range = rangeOf(document, start, offset);

	if (!ctx.attrs['data-m-type']) {
		const item = new vscode.CompletionItem('data-m-type', vscode.CompletionItemKind.Property);
		item.insertText = new vscode.SnippetString('data-m-type="$0"');
		item.detail = 'MOCA 컴포넌트 지정';
		item.documentation = md('data-m-type="…"', `이 엘리먼트를 MOCA 컴포넌트로 만든다. 사용 가능한 타입 ${index.types.length}종.`);
		item.range = range;
		item.sortText = sortKey(0, 0);
		item.command = { command: 'editor.action.triggerSuggest', title: '' };
		items.push(item);
	}
	if (!comp) return items.length ? items : undefined;

	const scope = comp.scope;
	let order = 0;
	for (const leaf of model.listAttrs(comp.def, scope)) {
		if (ctx.attrs[String(leaf.attr).toLowerCase()] !== undefined) continue;   // 이미 쓴 속성은 뺀다
		const attrName = String(leaf.attr).replace(/\*$/, '');
		const item = new vscode.CompletionItem(
			leaf.attr,
			leaf.isEvent ? vscode.CompletionItemKind.Event : vscode.CompletionItemKind.Property
		);
		const nameSnippet = String(leaf.attr).endsWith('*') ? attrName + '${1:1}' : attrName;
		item.insertText = new vscode.SnippetString(`${nameSnippet}="$0"`);
		item.detail = `${comp.name}${scope === 'root' ? '' : ' › ' + scope} · ${leaf.isEvent ? '이벤트' : leaf.key}`;
		item.documentation = md(`${leaf.attr}="…"`, leaf.desc, `${comp.name} (data-m-type="${comp.type}")`);
		item.range = range;
		item.sortText = sortKey(order++, leaf.isEvent ? 3 : 1);
		item.command = { command: 'editor.action.triggerSuggest', title: '' };
		items.push(item);
	}

	/* class 는 빠뜨리면 에러 없이 테마만 안 먹는다(CLAUDE.md 사고 2) — 후보로 띄운다 */
	if (ctx.attrs['class'] === undefined) {
		for (const cls of model.classCandidates(comp.def.cls)) {
			const item = new vscode.CompletionItem(`class="${cls}"`, vscode.CompletionItemKind.Value);
			item.insertText = new vscode.SnippetString(`class="${cls}"$0`);
			item.detail = `${comp.name} 필수 class`;
			item.documentation = md(`class="${cls}"`, `${comp.name} 의 스타일 규칙이 이 class 를 요구한다. 빠뜨리면 에러 없이 브라우저 기본 스타일로 렌더된다.`);
			item.range = range;
			item.sortText = sortKey(0, 0);
			items.push(item);
		}
	}
	return items;
}

/** 태그가 어떤 컴포넌트(또는 Grid 의 td/th/col 그룹)에 속하는지 */
function ownerComponent(index, ctx, text) {
	const declared = ctx.attrs['data-m-type'];
	if (declared) {
		const c = model.componentByType(index, declared);
		if (c) return { name: c.name, type: c.type, def: c.def, scope: 'root' };
		return null;
	}
	const scope = COLUMN_SCOPE[ctx.tagName];
	if (scope) {
		const encl = htmlContext.enclosingType(text, ctx.tagStart);
		const c = model.componentByType(index, encl);
		if (c && model.attrGroup(c.def, scope)) return { name: c.name, type: c.type, def: c.def, scope };
	}
	return null;
}

function valueCompletions(index, document, position, ctx, comp, offset) {
	const pending = ctx.pending;
	const attrName = String(pending.name || '').toLowerCase();
	const typed = pending.value || '';
	const quote = pending.quote;

	/* class 는 공백으로 여러 개를 쓰므로 마지막 토큰만 바꾼다 */
	const tokenStart = attrName === 'class' ? typed.length - (/[^\s]*$/.exec(typed) || [''])[0].length : 0;
	const range = rangeOf(document, pending.valueStart + tokenStart, offset);
	const wrap = (v) => (quote ? v : `"${v}"`);

	/* ① data-m-type — 컴포넌트 타입 전체 */
	if (attrName === 'data-m-type') {
		return index.types.map((t, i) => {
			const item = new vscode.CompletionItem(t.type, vscode.CompletionItemKind.Class);
			item.insertText = wrap(t.type);
			item.detail = `${t.name}${t.cls ? ' · class ' + t.cls : ''}`;
			item.documentation = md(`data-m-type="${t.type}"`, t.desc, `속성 ${model.listAttrs(t.def, 'root').length}개 · 메서드 ${Object.keys(t.def.methods || {}).length}개`);
			item.range = range;
			item.sortText = sortKey(i, 1);
			return item;
		});
	}

	if (!comp) return undefined;

	/* ② class — 컴포넌트가 요구하는 class */
	if (attrName === 'class') {
		return model.classCandidates(comp.def.cls).map((cls, i) => {
			const item = new vscode.CompletionItem(cls, vscode.CompletionItemKind.Value);
			item.insertText = quote ? cls : `"${cls}"`;
			item.detail = `${comp.name} 필수 class`;
			item.documentation = md(`class="${cls}"`, '스타일 규칙이 이 class 를 요구한다.');
			item.range = range;
			item.sortText = sortKey(i, 1);
			return item;
		});
	}

	const leaf = model.findAttr(comp.def, attrName, comp.scope);
	if (!leaf) return undefined;

	/* ③ 이벤트 — 이 화면에 선언된 $p 함수 */
	if (leaf.isEvent || /^data-m-on/.test(attrName)) {
		const doc = docCache.getIndex(document);
		return doc.scopeSymbols.filter(s => s.isFunction).map((s, i) => {
			const value = '$p.' + s.name;
			const item = new vscode.CompletionItem(value, vscode.CompletionItemKind.Function);
			item.insertText = wrap(value);
			item.detail = `이 화면의 함수 (${s.line + 1}행)`;
			item.documentation = md(`${leaf.attr}="${value}"`, leaf.desc);
			item.range = range;
			item.sortText = sortKey(i, 1);
			return item;
		});
	}

	/* ④ 카탈로그에 정의된 값 목록 */
	const values = model.valuesFor(comp.def, leaf.keyPath);
	if (!values.length) return undefined;
	return values.map((v, i) => {
		const item = new vscode.CompletionItem(v.value, vscode.CompletionItemKind.EnumMember);
		item.insertText = wrap(v.value);
		item.detail = `${comp.name} · ${leaf.key}${v.name && v.name !== v.value ? ' (' + v.name + ')' : ''}`;
		item.documentation = md(`${leaf.attr}="${v.value}"`, v.desc, leaf.desc);
		item.range = range;
		item.sortText = sortKey(i, 1);
		return item;
	});
}

/* ══ JavaScript ═════════════════════════════════════════════════════════ */

function jsCompletions(index, document, position) {
	const line = document.getText(new vscode.Range(position.line, 0, position.line, position.character));
	const doc = docCache.getIndex(document);

	/* ① $p.get('… → 이 화면의 컴포넌트 id */
	const inGet = /\$p\.get\(\s*(["'])([\w$-]*)$/.exec(line);
	if (inGet) {
		const start = position.translate(0, -inGet[2].length);
		const range = new vscode.Range(start, position);
		const seen = new Set();
		const items = [];
		for (const rec of doc.ids) {
			if (seen.has(rec.id)) continue;
			seen.add(rec.id);
			const comp = rec.type ? model.componentByType(index, rec.type) : null;
			const item = new vscode.CompletionItem(rec.id, comp ? vscode.CompletionItemKind.Variable : vscode.CompletionItemKind.Field);
			item.detail = comp ? `${comp.name} (data-m-type="${rec.type}")` : `<${rec.tag}> ${rec.isColumn ? '컬럼' : '엘리먼트'}`;
			item.documentation = md(`$p.get('${rec.id}')`, comp ? comp.def.desc : '', `${rec.line + 1}행`);
			item.range = range;
			item.sortText = sortKey(rec.line, comp ? 1 : (rec.isColumn ? 4 : 3));
			items.push(item);
		}
		return items;
	}

	/* ② 멤버 접근 base.xxx */
	const dot = /\.\s*([A-Za-z_$][\w$]*)?$/.exec(line);
	if (dot) {
		const base = model.extractBase(line.slice(0, dot.index));
		const resolved = model.resolveMembers(index, base, doc);
		if (!resolved) return undefined;
		const wordRange = document.getWordRangeAtPosition(position, /[A-Za-z_$][\w$]*/);
		const range = wordRange || new vscode.Range(position, position);
		return resolved.items.map(m => memberItem(m, resolved.owner, range));
	}

	/* ③ 루트 식별자 — $p / moca / tran */
	const word = /([A-Za-z_$][\w$]*)$/.exec(line);
	if (word && /^[$mt]/i.test(word[1])) {
		const range = new vscode.Range(position.translate(0, -word[1].length), position);
		return [
			root('$p', '화면 스코프 — 이 화면의 컴포넌트·함수·파라미터', range),
			root('moca.$g', '엔진 공통 유틸', range),
			root('moca.$t', '공통 통신(Ajax)', range),
			root('tran', 'moca.$t 프로젝트 별칭(com.js)', range)
		];
	}
	return undefined;
}

function root(label, desc, range) {
	const item = new vscode.CompletionItem(label, vscode.CompletionItemKind.Module);
	item.insertText = label + '.';
	item.detail = 'MOCA';
	item.documentation = md(label, desc);
	item.range = range;
	item.command = { command: 'editor.action.triggerSuggest', title: '' };
	return item;
}

function memberItem(m, owner, range) {
	const KIND = {
		method: vscode.CompletionItemKind.Method,
		property: vscode.CompletionItemKind.Property,
		hook: vscode.CompletionItemKind.Event,
		namespace: vscode.CompletionItemKind.Module,
		localFunction: vscode.CompletionItemKind.Function,
		localValue: vscode.CompletionItemKind.Variable
	};
	const item = new vscode.CompletionItem(m.label, KIND[m.kind] || vscode.CompletionItemKind.Method);
	if (m.kind === 'method') item.insertText = methodSnippet(m.label, m.sig);
	else if (m.kind === 'namespace') {
		item.insertText = m.label + '.';
		item.command = { command: 'editor.action.triggerSuggest', title: '' };
	} else item.insertText = m.label;
	item.detail = `${owner} · ${m.sig}`;
	item.documentation = md(m.sig, m.desc, owner);
	item.range = range;
	const bucket = m.kind === 'method' ? 1 : m.kind === 'property' ? 2 : m.kind === 'hook' ? 3 : 4;
	item.sortText = sortKey(m.order, bucket);
	return item;
}

module.exports = { MocaCompletionProvider, TRIGGERS };

};
__mods["hover"] = function (module, exports, require) {
/*
 * hover.js — 마우스를 올렸을 때 카탈로그 설명을 보여준다
 * 자동완성과 같은 색인을 쓰므로, 이미 써 둔 data-m-* 나 $p.xxx 의 의미를 파일을 뒤지지 않고 확인할 수 있다.
 */
const vscode = require('vscode');
const model = require('./model');
const htmlContext = require('./htmlContext');
const docCache = require('./docCache');
const { md } = require('./util');

class MocaHoverProvider {
	constructor(store) { this.store = store; }

	provideHover(document, position) {
		const index = this.store.index;
		if (!index) return undefined;
		const text = document.getText();
		const offset = document.offsetAt(position);
		const isHtml = document.languageId !== 'javascript';

		if (isHtml && !htmlContext.isInScript(text, offset)) return htmlHover(index, document, position, text, offset);
		return jsHover(index, document, position);
	}
}

function htmlHover(index, document, position, text, offset) {
	const wordRange = document.getWordRangeAtPosition(position, /[A-Za-z_$][\w:-]*/);
	if (!wordRange) return undefined;
	const word = document.getText(wordRange);
	const ctx = htmlContext.tagContextAt(text, document.offsetAt(wordRange.start));
	if (!ctx) return undefined;

	/* data-m-type="grid" 의 값 위에서 → 컴포넌트 자체 설명 */
	if (ctx.attrs['data-m-type'] && ctx.attrs['data-m-type'] === word) {
		const c = model.componentByType(index, word);
		if (c) {
			return new vscode.Hover(
				md(`data-m-type="${c.type}"  // ${c.name}`, c.def.desc,
					`class ${c.def.cls || '—'} · 속성 ${model.listAttrs(c.def, 'root').length}개 · 메서드 ${Object.keys(c.def.methods || {}).length}개`),
				wordRange
			);
		}
	}

	const comp = ownerForHover(index, ctx, text);
	if (!comp) return undefined;
	const leaf = model.findAttr(comp.def, word, comp.scope);
	if (!leaf) return undefined;

	const values = model.valuesFor(comp.def, leaf.keyPath);
	const footer = [
		`${comp.name}${comp.scope === 'root' ? '' : ' › ' + comp.scope}`,
		values.length ? '값: ' + values.map(v => `\`${v.value}\``).join(' · ') : ''
	].filter(Boolean).join(' — ');
	return new vscode.Hover(md(`${leaf.attr}="…"`, leaf.desc, footer), wordRange);
}

function ownerForHover(index, ctx, text) {
	const declared = ctx.attrs['data-m-type'];
	if (declared) {
		const c = model.componentByType(index, declared);
		return c ? { name: c.name, type: c.type, def: c.def, scope: 'root' } : null;
	}
	const scope = { td: 'td', th: 'th', col: 'col' }[ctx.tagName];
	if (!scope) return null;
	const c = model.componentByType(index, htmlContext.enclosingType(text, ctx.tagStart));
	if (c && model.attrGroup(c.def, scope)) return { name: c.name, type: c.type, def: c.def, scope };
	return null;
}

function jsHover(index, document, position) {
	const wordRange = document.getWordRangeAtPosition(position, /[A-Za-z_$][\w$]*/);
	if (!wordRange) return undefined;
	const word = document.getText(wordRange);
	const doc = docCache.getIndex(document);
	const before = document.getText(new vscode.Range(position.line, 0, wordRange.start.line, wordRange.start.character));

	if (/\.\s*$/.test(before)) {
		const base = model.extractBase(before.replace(/\.\s*$/, ''));
		const resolved = model.resolveMembers(index, base, doc);
		const hit = resolved && resolved.items.find(m => m.label === word);
		if (hit) return new vscode.Hover(md(hit.sig, hit.desc, resolved.owner), wordRange);
		return undefined;
	}

	/* 기준식 자체 위 — $p / moca / tran */
	if (word === '$p' || word === 'moca' || word === 'tran') {
		const desc = {
			$p: '화면 스코프. 이 화면의 컴포넌트($p.get) · 파라미터 · 사용자 함수가 붙는다.',
			moca: '엔진 전역. moca.$g(공통 유틸) / moca.$t(통신).',
			tran: 'moca.$t 의 프로젝트 별칭(system/*/js/com.js).'
		}[word];
		const resolved = model.resolveMembers(index, word === 'moca' ? 'moca' : word, doc);
		const footer = resolved ? `멤버 ${resolved.items.length}개` : '';
		return new vscode.Hover(md(word, desc, footer), wordRange);
	}

	/* 컴포넌트 별칭 변수 위 — var grd = $p.get('grd_main') */
	const comp = model.resolveComponent(index, word, doc);
	if (comp) {
		return new vscode.Hover(
			md(`${word}  // $p.get('${comp.id}')`, comp.def.desc, `${comp.name} (data-m-type="${comp.type}") · 메서드 ${Object.keys(comp.def.methods || {}).length}개`),
			wordRange
		);
	}
	return undefined;
}

module.exports = { MocaHoverProvider };

};
__mods["decorations"] = function (module, exports, require) {
/*
 * decorations.js — 구조 컴포넌트 여는 태그 색 표시
 * ==========================================================================
 * div 숲에서 화면 골격을 이루는 컴포넌트(layout/frame/grid/form/widget/tab/mdi)의
 * 여는 태그에만 은은한 배경 + 왼쪽 보더를 칠한다. 타입 전체에 칠하면 소음이라
 * 구조 컴포넌트만 — 색은 "이 줄이 뭔가", 구조 전체는 아웃라인(outline.js)이 담당.
 * 미니맵(overview ruler)에도 같은 색 점을 찍어 큰 파일에서 골격이 보이게 한다.
 */
const vscode = require('vscode');
const outline = require('./outline');

/* 타입별 색 — { dark, light }. 편집기 표시 전용이라 catalog 데이터가 아니다(표시 설정).
 * 붉은계열은 쓰지 않는다(danger 로 읽힌다 — 프로젝트 공통 감각과 맞춤). form 은 노랑. */
const COLORS = {
	layout: { dark: '#4C8DFF', light: '#2E6BD6' },
	frame: { dark: '#B884FF', light: '#7C3AED' },
	grid: { dark: '#3FB68B', light: '#1F8F66' },
	form: { dark: '#F5D90A', light: '#C7A600' },
	widget: { dark: '#2AB8C5', light: '#128A96' },
	tab: { dark: '#8A9BE0', light: '#4F5FB8' },
	mdi: { dark: '#C58FD0', light: '#8F53A0' }
};

let types = {};          // type → TextEditorDecorationType
let timers = new Map();  // uri → debounce timer
let enabled = true;
let languages = [];

function createTypes(context) {
	for (const [type, c] of Object.entries(COLORS)) {
		types[type] = vscode.window.createTextEditorDecorationType({
			borderStyle: 'solid',
			borderWidth: '0 0 0 3px',
			borderRadius: '2px',
			overviewRulerLane: vscode.OverviewRulerLane.Left,
			dark: { backgroundColor: c.dark + '59', borderColor: c.dark, overviewRulerColor: c.dark },
			light: { backgroundColor: c.light + '45', borderColor: c.light, overviewRulerColor: c.light }
		});
		context.subscriptions.push(types[type]);
	}
}

function readConfig() {
	const cfg = vscode.workspace.getConfiguration('moca');
	enabled = cfg.get('enable', true) && cfg.get('decorations', true);
	/* 화면은 html/jsp — javascript 문서엔 태그가 없다 */
	languages = cfg.get('languages', ['html', 'javascript', 'jsp']).filter(l => l !== 'javascript');
}

function apply(editor) {
	if (!editor) return;
	const doc = editor.document;
	const empty = !enabled || !languages.includes(doc.languageId);

	const byType = {};
	if (!empty) {
		for (const node of outline.getTree(doc).nodes) {
			if (node.kind !== 'component') continue;
			const t = String(node.type).toLowerCase();
			if (!types[t]) continue;
			(byType[t] = byType[t] || []).push(new vscode.Range(doc.positionAt(node.openStart), doc.positionAt(node.openEnd)));
		}
	}
	for (const [t, deco] of Object.entries(types)) editor.setDecorations(deco, byType[t] || []);
}

function applyVisible() {
	for (const editor of vscode.window.visibleTextEditors) apply(editor);
}

function activate(context) {
	createTypes(context);
	readConfig();

	context.subscriptions.push(
		vscode.window.onDidChangeActiveTextEditor(editor => apply(editor)),
		vscode.workspace.onDidChangeTextDocument(e => {
			/* 키 입력마다 전체 파싱하지 않는다 — 200ms 디바운스 */
			const key = e.document.uri.toString();
			clearTimeout(timers.get(key));
			timers.set(key, setTimeout(() => {
				timers.delete(key);
				for (const editor of vscode.window.visibleTextEditors)
					if (editor.document === e.document) apply(editor);
			}, 200));
		}),
		vscode.workspace.onDidCloseTextDocument(doc => outline.drop(doc)),
		vscode.workspace.onDidChangeConfiguration(e => {
			if (e.affectsConfiguration('moca.decorations') || e.affectsConfiguration('moca.enable') || e.affectsConfiguration('moca.languages')) {
				readConfig();
				applyVisible();
			}
		})
	);
	applyVisible();
}

module.exports = { activate };

};
__mods["scaffold"] = function (module, exports, require) {
/*
 * scaffold.js — 셀 트리 → MOCA 표준 화면 템플릿 HTML (순수 로직, vscode 미사용)
 * ==========================================================================
 * "MOCA: 새 화면 만들기" 디자이너(newScreen.js)가 그린 레이아웃 트리를 받아
 * CLAUDE.md 5-2 골격 + docs/moca-engine.md §10 레이아웃 문법 그대로 템플릿을 만든다.
 * 마크업 관례의 출처는 실제 화면(SYS001 검색영역·그리드, COM001 폼) — 새 관례를 만들지 않는다.
 *
 * 트리 모양:
 *   분할 = { dir:'v'|'h', tokens:['fit','auto'|'3','7'|'200px'…], children:[node…] }
 *   잎   = { content:'blank'|'titleSearch'|'search'|'grid'|'form'|'frame' }
 */

const T = '\t';
const indent = (depth) => T.repeat(depth);

/**
 * tree + { name:'TPL030', title:'화면명', project:'demo' } → 완성 HTML 문자열
 */
function generate(tree, opts) {
	const name = opts.name || 'NEWPAGE';
	const title = opts.title || name;
	const project = opts.project || 'demo';

	/* 생성하면서 무엇이 나왔는지 수집 → 스크립트 골격이 여기에 맞춰진다 */
	const ctx = { title, project, grids: [], forms: [], hasSearch: false, frameSeq: 0 };
	const body = renderNode(tree, 'root', ctx, 0);
	const script = renderScript(ctx, name);

	return [
		'<!DOCTYPE html>',
		'<html lang="ko">',
		'<head>',
		'<meta charset="UTF-8">',
		`<title>${title}</title>`,
		'<script>',
		script,
		'</' + 'script>',
		'</head>',
		'<body>',
		body,
		'</body>',
		'</html>',
		''
	].join('\n');
}

/* ── 레이아웃 ───────────────────────────────────────────────────────────── */

function renderNode(node, part, ctx, depth) {
	if (node.children) return renderSplit(node, part, ctx, depth);
	return renderLeaf(node, part, ctx, depth);
}

function renderSplit(node, part, ctx, depth) {
	const pad = indent(depth);
	const tokens = (node.tokens || []).join(':');
	const spec = (node.dir || 'v') + tokens;
	const partAttr = ` data-m-layout-part="${part}"`;
	const lines = [`${pad}<div${partAttr} data-m-type="layout" data-m-layout="${spec}">`];
	node.children.forEach((child, i) => {
		const childPart = part === 'root' ? String(i + 1) : `${part}.${i + 1}`;
		lines.push(renderNode(child, childPart, ctx, depth + 1));
	});
	lines.push(`${pad}</div>`);
	return lines.join('\n');
}

function renderLeaf(node, part, ctx, depth) {
	const pad = indent(depth);
	switch (node.content) {
		case 'titleSearch':
			/* bare 래퍼(§10-2) — class·data-m-type 없는 순수 div 라야 자동 gap 이 붙는다 */
			return [
				`${pad}<div data-m-layout-part="${part}">`,
				renderTitle(ctx, depth + 1),
				renderSearch(ctx, depth + 1),
				`${pad}</div>`
			].join('\n');
		case 'search':
			return [
				`${pad}<div data-m-layout-part="${part}">`,
				renderSearch(ctx, depth + 1),
				`${pad}</div>`
			].join('\n');
		case 'grid':
			return renderGrid(part, ctx, depth);
		case 'form':
			return renderForm(part, ctx, depth);
		case 'frame': {
			ctx.frameSeq++;
			const id = 'frm_part' + part.replace(/\./g, '_');
			return `${pad}<div data-m-layout-part="${part}" data-m-type="frame" id="${id}" data-m-src=""></div><!-- TODO: data-m-src 에 로드할 화면 경로 -->`;
		}
		default:
			return `${pad}<div data-m-layout-part="${part}"><!-- TODO: 내용 --></div>`;
	}
}

/* ── 조각 (관례 출처: SYS001 · COM001) ─────────────────────────────────── */

function renderTitle(ctx, depth) {
	const pad = indent(depth);
	return `${pad}<div data-m-type="frame" id="frm_comTitle" data-m-src="/system/${ctx.project}/ui/com/COM_TITLE.html" data-m-label="${ctx.title}"></div>`;
}

function renderSearch(ctx, depth) {
	ctx.hasSearch = true;
	const p = indent(depth);
	return [
		`${p}<div class="moca_table_search">`,
		`${p + T}<div data-m-body="tbody">`,
		`${p + T + T}<div data-m-row="tr">`,
		`${p + T + T + T}<div data-m-cell="th" class="tar">검색어</div><!-- TODO: 검색 조건명 -->`,
		`${p + T + T + T}<div data-m-cell="td">`,
		`${p + T + T + T + T}<div data-m-type="input" id="ipt_schField1" class="moca_input" data-m-value="" data-m-keymask="enterSearchEvt" data-m-maxlength="100"></div>`,
		`${p + T + T + T}</div>`,
		`${p + T + T + T}<div data-m-cell="td">`,
		`${p + T + T + T + T}<button data-m-type="button" class="btn_search" onclick="$p.fn_search()">조회</button>`,
		`${p + T + T + T}</div>`,
		`${p + T + T}</div>`,
		`${p + T}</div>`,
		`${p}</div>`
	].join('\n');
}

function renderGrid(part, ctx, depth) {
	const seq = ctx.grids.length;
	const id = seq === 0 ? 'grd_main' : 'grd_sub' + (seq === 1 ? '' : seq);
	const label = seq === 0 ? '목록' : '목록' + (seq + 1);
	ctx.grids.push(id);
	const p = indent(depth);
	return [
		`${p}<div data-m-layout-part="${part}" data-m-type="grid" id="${id}" data-m-label="${label}">`,
		`${p + T}<!-- TODO: 컬럼(COL1~COL3)을 실제 테이블 컬럼으로 교체 -->`,
		`${p + T}<table>`,
		`${p + T + T}<colgroup>`,
		`${p + T + T + T}<col style="width:120px" data-m-columnkey="COL1">`,
		`${p + T + T + T}<col data-m-columnkey="COL2">`,
		`${p + T + T + T}<col style="width:90px" data-m-columnkey="COL3">`,
		`${p + T + T}</colgroup>`,
		`${p + T + T}<thead>`,
		`${p + T + T + T}<tr>`,
		`${p + T + T + T + T}<th id="H_COL1">컬럼1</th>`,
		`${p + T + T + T + T}<th id="H_COL2">컬럼2</th>`,
		`${p + T + T + T + T}<th id="H_COL3">컬럼3</th>`,
		`${p + T + T + T}</tr>`,
		`${p + T + T}</thead>`,
		`${p + T + T}<tbody>`,
		`${p + T + T + T}<tr>`,
		`${p + T + T + T + T}<td id="COL1" data-m-celltype="input" data-m-readonly="true" class="tal"></td>`,
		`${p + T + T + T + T}<td id="COL2" data-m-celltype="input" data-m-readonly="true" class="tal"></td>`,
		`${p + T + T + T + T}<td id="COL3" data-m-celltype="input" data-m-readonly="true" class="tac"></td>`,
		`${p + T + T + T}</tr>`,
		`${p + T + T}</tbody>`,
		`${p + T}</table>`,
		`${p}</div>`
	].join('\n');
}

function renderForm(part, ctx, depth) {
	const seq = ctx.forms.length;
	const id = seq === 0 ? 'fom_detail' : 'fom_detail' + (seq + 1);
	ctx.forms.push(id);
	/* 그리드가 있으면 refgrid 자동 연동(§19) — 행 선택 → 폼 반영이 코드 없이 붙는다 */
	const refGrid = ctx.grids.length ? ` data-m-refgrid="${ctx.grids[0]}"` : '';
	const p = indent(depth);
	return [
		`${p}<div data-m-layout-part="${part}" data-m-type="form" id="${id}" class="moca_table_form" data-m-label="상세" data-m-readonly="true"${refGrid}>`,
		`${p + T}<!-- TODO: 필드(FIELD1~2)를 실제 컬럼으로 교체. 입력 컴포넌트는 data-m-ref="컬럼명" 으로 매핑 -->`,
		`${p + T}<div data-m-body="tbody">`,
		`${p + T + T}<div data-m-row="tr">`,
		`${p + T + T + T}<div data-m-cell="th" class="tar">필드1</div>`,
		`${p + T + T + T}<div data-m-cell="td">`,
		`${p + T + T + T + T}<div data-m-type="input" id="ipt_field1" class="moca_input" data-m-ref="FIELD1" data-m-maxlength="100"></div>`,
		`${p + T + T + T}</div>`,
		`${p + T + T}</div>`,
		`${p + T + T}<div data-m-row="tr">`,
		`${p + T + T + T}<div data-m-cell="th" class="tar">필드2</div>`,
		`${p + T + T + T}<div data-m-cell="td">`,
		`${p + T + T + T + T}<div data-m-type="input" id="ipt_field2" class="moca_input" data-m-ref="FIELD2" data-m-maxlength="100"></div>`,
		`${p + T + T + T}</div>`,
		`${p + T + T}</div>`,
		`${p + T}</div>`,
		`${p}</div>`
	].join('\n');
}

/* ── 스크립트 골격 ─────────────────────────────────────────────────────── */

function renderScript(ctx, name) {
	const queryId = 'select' + name.charAt(0).toUpperCase() + name.slice(1).toLowerCase() + 'List';
	const lines = [];

	lines.push('$p.onpageload = function() {');
	if (ctx.grids.length) lines.push(`${T}$p.fn_search();`);
	else lines.push(`${T}// TODO: 화면 로딩 완료 시 할 일`);
	lines.push('};');

	if (ctx.grids.length) {
		const bodyFields = ctx.hasSearch
			? `${T}${T}${T}${T}FIELD1: $p.get('ipt_schField1').getValue()${T}// TODO: 검색 조건`
			: `${T}${T}${T}${T}// TODO: 검색 조건`;
		lines.push('');
		lines.push('$p.fn_search = function() {');
		lines.push(`${T}moca.$t.exe({`);
		lines.push(`${T}${T}url: '/common/select.do',`);
		lines.push(`${T}${T}data: {`);
		lines.push(`${T}${T}${T}queryId: '${queryId}',${T}// TODO: MocaMapper.xml 에 쿼리 추가`);
		lines.push(`${T}${T}${T}body: {`);
		lines.push(bodyFields);
		lines.push(`${T}${T}${T}}`);
		lines.push(`${T}${T}},`);
		lines.push(`${T}${T}callback: function(pRes) {`);
		lines.push(`${T}${T}${T}$p.get('${ctx.grids[0]}').drawGrid(pRes.${queryId} || []);`);
		lines.push(`${T}${T}}`);
		lines.push(`${T}});`);
		lines.push('};');
	}
	return lines.join('\n');
}

/* ── 프리셋 (디자이너 초기 트리) ───────────────────────────────────────── */

const PRESETS = {
	basic: {
		label: '타이틀+검색+목록',
		tree: { dir: 'v', tokens: ['fit', 'auto'], children: [{ content: 'titleSearch' }, { content: 'grid' }] }
	},
	master_detail: {
		label: '타이틀+검색 / 목록+상세(h5:5)',
		tree: {
			dir: 'v', tokens: ['fit', 'auto'], children: [
				{ content: 'titleSearch' },
				{ dir: 'h', tokens: ['5', '5'], children: [{ content: 'grid' }, { content: 'form' }] }
			]
		}
	},
	two_grids: {
		label: '타이틀+검색 / 상하 목록(v3:7)',
		tree: {
			dir: 'v', tokens: ['fit', 'auto'], children: [
				{ content: 'titleSearch' },
				{ dir: 'v', tokens: ['3', '7'], children: [{ content: 'grid' }, { content: 'grid' }] }
			]
		}
	},
	empty: {
		label: '빈 레이아웃(2단)',
		tree: { dir: 'v', tokens: ['fit', 'auto'], children: [{ content: 'blank' }, { content: 'blank' }] }
	}
};

module.exports = { generate, PRESETS };

};
__mods["newpageModel"] = function (module, exports, require) {
/*
 * newpageModel.js — 새 업무 화면을 규칙대로 만드는 **순수 로직** (파일 입출력 없음)
 * ==========================================================================
 * `tools/newpage.js`(CLI)와 MOCA Web Studio(브라우저)가 **같은 것**을 쓴다. 규칙이 두 벌이 되면
 * 한쪽만 고쳐져 화면 ID·쿼리 이름·메뉴 SQL 모양이 갈라진다 — 그래서 여기 한 곳에만 둔다.
 *
 * 입력은 전부 문자열(파일 내용)이고 출력도 문자열이다. 파일을 읽고 쓰는 일은 부르는 쪽이 한다.
 *   CLI      : fs 로 읽어 넣고, 결과를 fs 로 쓴다
 *   스튜디오 : 열린 작업 공간(GitHub·로컬 폴더)에서 읽어 넣고, 결과를 편집기 문서로 만든다(저장은 기존 경로)
 *
 * 메뉴 ID 부여 규칙(menuid.js)은 또 다른 단일 소스라 **주입**받는다(`deps.MenuId`) — 여기서 베끼지 않는다.
 */

/** SQL VALUES(...) 안을 콤마로 나눈다(문자열 안 콤마·따옴표 이스케이프 고려). 값은 SQL 리터럴 그대로 */
function splitValues(s) {
	const out = []; let cur = '', q = false;
	for (let i = 0; i < s.length; i++) {
		const c = s[i];
		if (q) { cur += c; if (c === "'") { if (s[i + 1] === "'") { cur += "'"; i++; } else q = false; } continue; }
		if (c === "'") { q = true; cur += c; continue; }
		if (c === ',') { out.push(cur.trim()); cur = ''; continue; }
		cur += c;
	}
	out.push(cur.trim());
	return out;
}
/* SQL 리터럴 → 값. ★ 이미 값인 것(DB 조회 결과 JSON)도 그대로 통과시킨다 — null/undefined 를
   String() 에 넘기면 "null" 이라는 **글자**가 돼 «URL 이 없는 그룹 메뉴» 판정이 전부 뒤집힌다
   (부모 메뉴가 0개로 보여 「새 화면(AI)」이 열리지 않았다, 2026-09-21). */
const unq = (lit) => (lit == null || lit === 'NULL' ? null : String(lit).replace(/^'([\s\S]*)'$/, '$1').replace(/''/g, "'"));
const q = (v) => (v === null || v === undefined ? 'NULL' : "'" + String(v).replace(/'/g, "''") + "'");

function fail(msg) { const e = new Error(msg); e.newpage = true; throw e; }

/** db/sync/040-tdemo_menu.sql 의 INSERT 행을 읽는다 */
function parseMenuSql(raw) {
	const eol = raw.includes('\r\n') ? '\r\n' : '\n';
	const text = raw.replace(/\r\n/g, '\n');
	const cut = text.indexOf('-- @prune');
	if (cut < 0) fail('040-tdemo_menu.sql 에 -- @prune 표식이 없습니다');
	const head = text.slice(0, cut), tail = text.slice(cut);
	const rows = [];
	const re = /^INSERT INTO TDEMO_MENU \(([^)]+)\) VALUES \((.*)\) ON DUPLICATE KEY UPDATE .*;$/gm;
	let m;
	while ((m = re.exec(head))) {
		const cols = m[1].split(',').map((s) => s.trim());
		const vals = splitValues(m[2]);
		const row = {};
		cols.forEach((c, i) => { row[c] = vals[i]; });
		rows.push(row);
	}
	if (!rows.length) fail('040-tdemo_menu.sql 에서 메뉴 행을 읽지 못했습니다');
	return { raw, eol, head, tail, rows, cols: Object.keys(rows[0]) };
}

/** 파싱한 행 → 다루기 쉬운 모양. 화면 트리·부모 콤보가 이것을 쓴다 */
function menuRows(menu) {
	return menu.rows.map((r) => ({
		id: unq(r.MENU_ID), nm: unq(r.MENU_NM), pid: unq(r.PARENT_ID), url: unq(r.MENU_URL),
		sort: Number(r.SORT_ORDER), depth: Number(r.DEPTH),
	}));
}

/** 화면을 만들 수 있는 부모(그룹 메뉴 — URL 이 없는 것)만 골라 트리 순서로 준다. 스튜디오의 부모 콤보용 */
function groupMenus(rows) {
	const out = [];
	const walk = (pid, prefix) => {
		rows.filter((r) => (r.pid || null) === (pid || null) && !r.url)
			.sort((a, b) => (a.sort || 0) - (b.sort || 0) || (a.id < b.id ? -1 : 1))
			.forEach((r) => { out.push({ id: r.id, nm: r.nm, label: prefix + r.nm, depth: r.depth }); walk(r.id, prefix + r.nm + ' › '); });
	};
	walk(null, '');
	return out;
}

/** 부모 메뉴 찾기 — ID 또는 이름(정확히 일치). CLI 와 같은 판정·같은 메시지 */
function findParent(rows, parentArg) {
	let parent = rows.find((r) => r.id === parentArg);
	if (!parent) {
		const byName = rows.filter((r) => r.nm === parentArg);
		if (byName.length > 1) fail('같은 이름의 메뉴가 여럿입니다(' + byName.map((r) => r.id).join(', ') + '). ID 로 지정하세요');
		parent = byName[0];
	}
	if (!parent) fail('부모 메뉴를 찾지 못했습니다: ' + parentArg + '  (현재 최상위: ' + rows.filter((r) => !r.pid).map((r) => r.nm + '=' + r.id).join(', ') + ')');
	if (parent.url) fail('부모 "' + parent.nm + '"(' + parent.id + ') 은 화면이 있는 메뉴입니다. 그룹 메뉴(URL 없음) 아래에만 만듭니다');
	return parent;
}

/** INSERT 한 줄 만들기 — 컬럼 순서는 파일이 쓰던 그대로 */
function menuLine(cols, vals) {
	const nonKey = cols.filter((c) => c !== 'MENU_ID');
	return 'INSERT INTO TDEMO_MENU (' + cols.join(', ') + ') VALUES (' + cols.map((c) => vals[c] || 'NULL').join(', ') + ')'
		+ ' ON DUPLICATE KEY UPDATE ' + nonKey.map((c) => c + ' = VALUES(' + c + ')').join(', ') + ';';
}

/**
 * 메뉴 SQL 파일을 내보내기(db-sync-export.js)와 **같은 모양**으로 다시 만든다 — 행은 MENU_ID 순, prune 목록도 같은 순.
 * 그래야 새 행을 넣은 뒤 재기동 → `--check` 가 "같다"고 나온다(순서만 달라도 다르다고 판정한다).
 */
function rebuildMenuSql(menu, newLine, newId) {
	const lines = menu.head.split('\n');
	const headerEnd = lines.findIndex((l) => /^INSERT INTO /.test(l));
	const header = lines.slice(0, headerEnd < 0 ? lines.length : headerEnd).filter((l, i, arr) => !(l === '' && i === arr.length - 1));
	const inserts = lines.filter((l) => /^INSERT INTO /.test(l)).concat([newLine]);
	const idOf = (l) => (l.match(/VALUES \('([^']*)'/) || [])[1] || '';
	inserts.sort((a, b) => (idOf(a) < idOf(b) ? -1 : idOf(a) > idOf(b) ? 1 : 0));
	const ids = inserts.map(idOf);
	const fixedHeader = header.map((l) => l.replace(/^(-- 생성: .*? · )\d+행/, '$1' + inserts.length + '행'));
	const prune = menu.tail.replace(/DELETE FROM TDEMO_MENU WHERE \(MENU_ID\) NOT IN \([^;]*\);/, 'DELETE FROM TDEMO_MENU WHERE (MENU_ID) NOT IN (' + ids.map((x) => "('" + x + "')").join(', ') + ');');
	if (prune === menu.tail && !menu.tail.includes(newId)) fail('prune 목록을 갱신하지 못했습니다(형식이 다름)');
	return fixedHeader.join('\n') + '\n\n' + inserts.join('\n') + '\n\n' + prune.replace(/^\n+/, '');
}

/** 템플릿 머리 주석을 이 화면의 것으로 바꾸고 자리표시자를 치환한다(쿼리 id 먼저, 그 다음 화면명) */
function fillTemplate(tpl, info) {
	const head = '/* [' + info.id + '] ' + info.name + ' — ' + (info.by || '/newpage') + ' 로 생성 (' + info.date + '). 부모 메뉴: ' + info.parentNm + '(' + info.parentId + ')\n'
		+ (info.designRel ? '   · 설계 이미지: ' + info.designRel + '  (이 화면의 원본 설계 — 제목·조건·컬럼·버튼은 여기서 읽는다)\n' : '')
		+ (info.specRel ? '   · 설계 텍스트: ' + info.specRel + '  (설계서 도형의 지시문 — 그림보다 먼저 읽는다)\n' : '')
		+ (info.extraRel && info.extraRel.length ? '   · 설계 이미지(추가 슬라이드): ' + info.extraRel.join(', ') + '\n' : '')
		+ '   · 화면 ID ' + info.pid + ' = 최상위 그룹 접두어 + 메뉴 ID. 파일명·쿼리 id(' + info.queryList + ', ' + info.queryPeriod + ', ' + info.querySave + ')는 규칙으로 정해진 것이라 바꾸지 않는다\n'
		+ '   · 조회 기간 기본값: 오늘 기준 1년. 첫 조회가 0건이면 실제 데이터가 있는 기간(최대 1년)으로 다시 잡는다(프로젝트 규칙 8) — ' + info.queryPeriod + ' 가 그 표의 MIN_DT·MAX_DT 를 준다\n'
		+ '   · 할 일: 조회조건·목록 컬럼·저장 로직을 채운다(속성은 카탈로그로 확인). 안 쓰는 블록은 지운다\n'
		+ '   · 매퍼: src/main/resources/mapper/MocaMapper.xml 의 ' + info.queryList + ' · ' + info.queryPeriod + ' 본문을 실제 테이블 SQL 로 채운다 */\n';
	/* 템플릿이 CRLF 면 ═ 다음이 \r\n 이라 \n 만 찾던 종전 정규식이 조용히 빗나갔다 —
	   머리 주석이 템플릿 것 그대로 남아 "누가 왜 만든 화면인지" 가 사라졌다(2026-09-18 발견) */
	const eol = String(tpl).indexOf('\r\n') >= 0 ? '\r\n' : '\n';
	let page = String(tpl).replace(/\/\* ═+\r?\n[\s\S]*?═+ \*\/\r?\n/, head.split('\n').join(eol));
	return page.split('select[화면명]List').join(info.queryList)
		.split('select[화면명]Period').join(info.queryPeriod)
		.split('insert[화면명]').join(info.queryInsert)
		.split('update[화면명]').join(info.queryUpdate)
		.split('delete[화면명]').join(info.queryDelete)
		.split('save[화면명]').join(info.querySave)
		.split('[화면명]').join(info.name);
}

/** 매퍼 뼈대(조회·기간) — 줄바꿈은 원본 XML 을 따른다 */
function mapperStub(info, eol) {
	return [
		'',
		'  <!-- ══════════════ [' + info.id + '] ' + info.name + ' — ' + (info.by || '/newpage') + ' 생성 뼈대. TODO: 실제 테이블·컬럼으로 채운다 ══════════════ -->',
		'  <select id="' + info.queryList + '" parameterType="map" resultType="map">',
		'    /* ' + info.queryList + ' — TODO: 실제 테이블·컬럼. 조회조건은 화면 폼의 data-m-ref 이름과 같다 */',
		/* ★ 조회조건을 **바깥 WHERE** 에서 쓰려면 컬럼이 진짜 있어야 한다 — SELECT 별칭은 WHERE 에서 못 쓴다(H2·MariaDB 공통).
		   그래서 더미도 서브쿼리로 감싸 T.REG_DATE 처럼 **진짜 컬럼**을 만든다. FROM 만 실제 테이블로 바꾸면 그대로 돈다.
		   (2026-09-20: FROM DUAL + 별칭 참조라 생성 직후 화면이 'Column REG_DATE not found' 로 죽었다) */
		'    SELECT T.ID, T.NAME, T.REG_DATE',
		'    FROM (SELECT 1 AS ID, \'샘플\' AS NAME, CURRENT_TIMESTAMP AS REG_DATE) T   /* TODO → FROM TDEMO_XXX T */',
		'    WHERE 1 = 1   /* 표본 한 줄이 나온다 — 실제 테이블로 바꾸기 전까지 화면이 도는지 볼 수 있다. TODO 예) AND T.NAME LIKE CONCAT(\'%\', #{NAME}, \'%\') */',
		'    <if test="REG_DATE_FROM != null and REG_DATE_FROM != \'\'">AND T.REG_DATE &gt;= #{REG_DATE_FROM}</if>',
		'    <if test="REG_DATE_TO != null and REG_DATE_TO != \'\'">AND T.REG_DATE &lt; DATEADD(\'DAY\', 1, CAST(#{REG_DATE_TO} AS DATE))</if>',
		'  </select>',
		'  <select id="' + info.queryPeriod + '" parameterType="map" resultType="map">',
		'    /* ' + info.queryPeriod + ' — 그 표의 실제 데이터 범위 MIN_DT·MAX_DT(yyyyMMdd). 첫 조회(오늘 기준 1년)가 0건이면 화면이 MAX_DT ~ 최대 1년 전으로 다시 잡는다(프로젝트 규칙 8).',
		'       TODO: FROM 을 실제 테이블로, 목록 쿼리의 고정 조건도 같이. 기간 조건이 없는 화면이면 이 쿼리와 화면의 fn_initPeriod·fn_fitPeriod 를 지운다 */',
		'    SELECT FORMATDATETIME(MIN(REG_DATE), \'yyyyMMdd\') AS MIN_DT, FORMATDATETIME(MAX(REG_DATE), \'yyyyMMdd\') AS MAX_DT',
		'    FROM (SELECT CURRENT_TIMESTAMP AS REG_DATE) T   /* TODO → FROM TDEMO_XXX */',
		'  </select>',
		'',
	].join(eol);
}

/** 매퍼 XML 끝(</mapper>) 앞에 뼈대를 끼운다 */
function insertMapper(xml, info) {
	const eol = xml.includes('\r\n') ? '\r\n' : '\n';
	if (xml.includes('id="' + info.queryList + '"')) fail('매퍼에 ' + info.queryList + ' 가 이미 있습니다');
	const closeIdx = xml.lastIndexOf('</mapper>');
	if (closeIdx < 0) fail('MocaMapper.xml 에 </mapper> 가 없습니다');
	return xml.slice(0, closeIdx).replace(/\s*$/, eol) + mapperStub(info, eol) + '</mapper>' + xml.slice(closeIdx + '</mapper>'.length);
}

const URL_PREFIX = '/system/demo/ui/page/';

/**
 * 화면 하나를 만드는 계획을 세운다 — 파일을 쓰지는 않는다.
 *
 * @param o.menuSql   db/sync/040-tdemo_menu.sql 내용
 * @param o.mapperXml src/main/resources/mapper/MocaMapper.xml 내용
 * @param o.template  ui/templates/{LIST|LIST_DETAIL}.html 내용
 * @param o.parent    부모 메뉴 이름 또는 ID
 * @param o.name      화면명
 * @param o.MenuId    menuid.js 모듈(next·pageId) — 단일 소스를 주입받는다
 * @param o.id        (선택) 메뉴 ID 를 직접 지정
 * @param o.date      (선택) 오늘 날짜 Date
 * @param o.by        (선택) 생성 주체 표기 — 기본 '/newpage'
 * @param o.designRel (선택) 설계 이미지 저장 경로(저장소 기준)
 * @returns { id, pid, name, parent, url, sort, depth, queryList, queryPeriod, querySave, files: [{path, text}] }
 */
function planPage(o) {
	if (!o || !o.MenuId) fail('menuid.js(MenuId) 가 필요합니다');
	if (!o.name || !String(o.name).trim()) fail('화면명이 필요합니다');
	const menu = parseMenuSql(o.menuSql);
	const rows = menuRows(menu);
	const parent = findParent(rows, o.parent);
	const name = String(o.name).trim();
	const allIds = rows.map((r) => r.id);
	if (rows.some((r) => r.nm === name && (r.pid || null) === parent.id)) fail(parent.nm + ' 아래에 같은 이름 "' + name + '" 메뉴가 이미 있습니다');
	const id = o.id || o.MenuId.next(parent.id, allIds);
	if (!id) fail('빈 메뉴 ID 가 없습니다');
	if (allIds.indexOf(id) >= 0) fail('메뉴 ID 가 이미 있습니다: ' + id);

	const siblings = rows.filter((r) => (r.pid || null) === parent.id);
	const sort = siblings.length ? Math.max.apply(null, siblings.map((r) => r.sort)) + 1 : 1;
	const depth = (parent.depth || 1) + 1;
	const pid = o.MenuId.pageId(id, parent.id, rows);
	const url = URL_PREFIX + pid + '.html';
	const now = o.date || new Date();
	const ts = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace('T', ' ');
	/* 설계 파일 경로는 화면 ID 가 정해져야 알 수 있다(ui/design/{화면ID}.png) — 그래서 여기서 되묻는다.
	   CLI 는 함수를 줘서 그 안에서 pptx 변환·복사 계획까지 세우고, 스튜디오는 경로만 넘긴다. */
	const dsn = typeof o.design === 'function' ? (o.design(pid) || {}) : { designRel: o.designRel, specRel: o.specRel, extraRel: o.extraRel };
	const info = {
		id: id, pid: pid, name: name, parentId: parent.id, parentNm: parent.nm, date: ts.slice(0, 10), by: o.by,
		queryList: 'select' + pid + 'List', queryPeriod: 'select' + pid + 'Period', querySave: 'save' + pid,
		/* 저장은 데모 CRUD 규칙 그대로 — /common/save.do 가 행의 상태(C/U/D)를 보고 이 셋 중 하나를 **행마다** 실행한다 */
		queryInsert: 'insert' + pid, queryUpdate: 'update' + pid, queryDelete: 'delete' + pid,
		designRel: dsn.designRel || null, specRel: dsn.specRel || null, extraRel: dsn.extraRel || null,
	};

	const vals = {
		MENU_ID: q(id), MENU_NM: q(name), PARENT_ID: q(parent.id), MENU_URL: q(url),
		SORT_ORDER: String(sort), DEPTH: String(depth), DEFAULT_OPEN: "'N'", USE_YN: "'Y'", REG_DT: q(ts), MOD_DT: q(ts),
	};
	const newMenuSql = rebuildMenuSql(menu, menuLine(menu.cols, vals), id).replace(/\n/g, menu.eol);

	return Object.assign({}, info, {
		parent: parent, url: url, sort: sort, depth: depth,
		menuSql: newMenuSql,
		page: fillTemplate(o.template, info),
		mapper: insertMapper(o.mapperXml, info),
	});
}

/** 그룹 메뉴(화면 없는 폴더) 한 줄만 추가한다 */
function planGroup(o) {
	if (!o || !o.MenuId) fail('menuid.js(MenuId) 가 필요합니다');
	const menu = parseMenuSql(o.menuSql);
	const rows = menuRows(menu);
	const name = String(o.name || '').trim();
	if (!name) fail('그룹명이 필요합니다');
	const parent = o.parent === '' || o.parent === null || o.parent === undefined ? null : findParent(rows, o.parent);
	const parentId = parent ? parent.id : null;
	if (rows.some((r) => r.nm === name && (r.pid || null) === parentId)) fail((parent ? parent.nm : '(최상위)') + ' 아래에 같은 이름 "' + name + '" 메뉴가 이미 있습니다');
	const allIds = rows.map((r) => r.id);
	const id = o.id || o.MenuId.next(parentId || '', allIds);
	if (!id) fail('빈 메뉴 ID 가 없습니다');
	if (allIds.indexOf(id) >= 0) fail('메뉴 ID 가 이미 있습니다: ' + id);
	const siblings = rows.filter((r) => (r.pid || null) === parentId);
	const sort = siblings.length ? Math.max.apply(null, siblings.map((r) => r.sort)) + 1 : 1;
	const depth = parent ? (parent.depth || 1) + 1 : 1;
	const now = o.date || new Date();
	const ts = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace('T', ' ');
	const vals = {
		MENU_ID: q(id), MENU_NM: q(name), PARENT_ID: parentId ? q(parentId) : 'NULL', MENU_URL: 'NULL',
		SORT_ORDER: String(sort), DEPTH: String(depth), DEFAULT_OPEN: "'N'", USE_YN: "'Y'", REG_DT: q(ts), MOD_DT: q(ts),
	};
	return {
		id: id, name: name, parent: parent, sort: sort, depth: depth,
		menuSql: rebuildMenuSql(menu, menuLine(menu.cols, vals), id).replace(/\n/g, menu.eol),
	};
}


/**
 * 매퍼 뼈대(mapperStub 이 넣어 둔 자리)를 **모델이 쓴 SQL** 로 바꾼다.
 * 뼈대는 늘 같은 모양(select id=…List / …Period)이라 그 두 덩이의 **본문만** 갈아끼운다 —
 * 파일의 나머지(다른 화면 쿼리)는 건드리지 않는다. 저장 쿼리가 있으면 Period 다음에 새로 넣는다.
 * 자리를 못 찾으면 원본을 그대로 돌려주고 notes 로 알린다(반쯤 고친 XML 을 만들지 않는다).
 * @returns {{xml, notes}}
 */
function applyMapperSql(mapperXml, info, sqls) {
	let xml = String(mapperXml || '');
	const notes = [];
	const eol = xml.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
	const body = (id, sql) => {
		const open = new RegExp('(<(?:select|update|insert)\\s+id="' + id + '"[^>]*>)([\\s\\S]*?)(</(?:select|update|insert)>)');
		const m = open.exec(xml);
		if (!m) { notes.push(id + ' 자리를 찾지 못해 뼈대를 그대로 두었습니다.'); return false; }
		const indented = String(sql).split(/\r?\n/).map((l) => (l.trim() ? '    ' + l.trim() : '')).join(eol);
		xml = xml.slice(0, m.index) + m[1] + eol + '    /* ' + id + ' */' + eol + indented + eol + '  ' + m[3] + xml.slice(m.index + m[0].length);
		return true;
	};
	if (sqls && sqls.list) body(info.queryList, sqls.list);
	if (sqls && sqls.period) body(info.queryPeriod, sqls.period);
	/* 저장 CRUD — 데모와 같은 세 문장(insert·update·delete). save.do 가 행 상태를 보고 골라 부른다 */
	const crud = [['insert', info.queryInsert, sqls && sqls.insert], ['update', info.queryUpdate, sqls && sqls.update], ['delete', info.queryDelete, sqls && sqls.del]];
	let anchor = new RegExp('(<select\\s+id="' + info.queryPeriod + '"[\\s\\S]*?</select>)').exec(xml);
	for (const [tag, id, sql] of crud) {
		if (!sql) continue;
		if (xml.indexOf('id="' + id + '"') >= 0) { body(id, sql); continue; }
		anchor = anchor || new RegExp('(<select\\s+id="' + info.queryList + '"[\\s\\S]*?</select>)').exec(xml);
		if (!anchor) { notes.push(id + ' 를 넣을 자리를 찾지 못했습니다.'); continue; }
		const at = xml.indexOf(anchor[0]) + anchor[0].length;
		const block = eol + '  <' + tag + ' id="' + id + '" parameterType="map">' + eol
			+ '    /* ' + id + ' — /common/save.do 가 행마다 실행한다(행 상태 ' + tag.charAt(0).toUpperCase() + ') */' + eol
			+ String(sql).split(/\r?\n/).map((l) => (l.trim() ? '    ' + l.trim() : '')).join(eol) + eol
			+ '  </' + tag + '>';
		xml = xml.slice(0, at) + block + xml.slice(at);
	}
	return { xml: xml, notes: notes };
}

module.exports = { applyMapperSql,
	parseMenuSql, menuRows, groupMenus, findParent, rebuildMenuSql, menuLine,
	fillTemplate, mapperStub, insertMapper, planPage, planGroup,
	splitValues, unq, q, URL_PREFIX,
};

};
__mods["aiPageModel"] = function (module, exports, require) {
/*
 * aiPageModel.js — 「새 화면(AI)」의 **순수 로직**: 프롬프트 만들기 · 응답에서 화면 꺼내기 · 결과 자가검사
 * ==========================================================================
 * 네트워크와 화면(대화상자)은 studio.js 가 맡고, 여기서는 문자열만 다룬다 — 그래야 테스트가 붙는다.
 *
 * 왜 프롬프트에 규칙을 실어야 하나: Qwen CLI 는 moca-rag MCP 로 규칙·카탈로그를 찾아보지만,
 * 스튜디오(브라우저)에는 MCP 가 없다. 그래서 **모델이 알아야 할 것을 프롬프트에 같이 보낸다** —
 * ① 화면 개발 규칙(moca-rules.md) ② 컴포넌트 목록·속성(catalog.js 에서 뽑은 요약) ③ 채울 템플릿 원문.
 */

/* 규칙 전문은 길다(수만 자) — 모델 창을 다 먹지 않게 앞부분만 싣고, 핵심은 아래 RULES_CORE 로 따로 못 박는다 */
const RULES_LIMIT = 12000;

/** 어떤 모델에게도 반드시 지키게 할 것 — 저장소 규칙(CLAUDE.md 1절·moca-rules.md) 중 「틀려도 조용한」 것들 */
const RULES_CORE = [
	'- <body> 아래 첫 컴포넌트는 반드시 루트 레이아웃(data-m-layout)이다. 데이터셋·트랜잭션 선언과 <style> 만 그 앞에 올 수 있다.',
	'- 업무 화면 골격은 MOCA 레이아웃 컴포넌트로만 짠다. 인라인 flex·절대배치·수동 높이계산 금지.',
	'- 업무 화면에는 타이틀바(frm_comTitle)가 있어야 한다. 템플릿에 이미 있으니 지우지 않는다.',
	'- ui/page 화면은 SPA 스코프다. 모든 함수는 $p. 아래에 붙인다. <body> 에 속성을 붙이지 않는다.',
	'- <script src> 를 새로 넣지 않는다(index.html 이 이미 로드한다).',
	'- **컴포넌트는 <div> 에 선언한다.** <select>·<input>·<textarea>·<table> 같은 네이티브 태그에 data-m-type 을 붙이지 않는다',
	'  (예외는 <button data-m-type="button"> 하나뿐). 엔진은 호스트 요소 **안에** <select> 를 만들어 넣고 선택값을',
	'  그 <select> 의 parentElement 에 기록한다 — 호스트가 <select> 면 select 가 중첩돼 값이 갈 곳을 잃는다.',
	'  맞는 예: <div data-m-type="selectbox" id="sel_schX" data-m-ref="X"></div>',
	'- 컴포넌트의 정체성 class(moca_selectbox 등)를 화면에 적지 않는다 — 엔진이 붙인다.',
	'- 조회조건 폼의 th·td 에 style·class 를 주지 않는다. 입력 폭·높이도 기본값을 쓴다(140×26).',
	'- 콤보의 itemset 필드명 기본은 cd/nm 이다. 다른 이름을 쓰려면 속성으로 지정한다.',
	'- 파일명·메뉴 ID·쿼리 id 는 이미 정해졌다. 바꾸지 않는다.',
	'- 조회 기간 기본값은 오늘 기준 1년이다(템플릿의 fn_initPeriod). 첫 조회가 0건이면 fn_fitPeriod 가 실제 데이터가 있는 기간(최대 1년)으로 다시 잡는다.',
	'- 없는 속성·없는 컴포넌트를 지어내지 않는다. 아래 카탈로그 요약에 있는 것만 쓴다.',
];

/** catalog.js 인덱스(model.buildIndex 결과) → 프롬프트에 실을 짧은 요약 */
function catalogSummary(index, opts) {
	const max = (opts && opts.max) || 0;
	if (!index || !index.types) return '';
	const lines = [];
	const seen = {};
	for (const e of index.types) {
		if (seen[e.name]) continue;
		seen[e.name] = true;
		const def = e.def || {};
		const types = (def.types || [e.type]).join('|');
		const attrs = [];
		const walk = (group, prefix) => {
			for (const [k, v] of Object.entries(group || {})) {
				if (!v || typeof v !== 'object') continue;
				if (v.type || v.desc || v.values) attrs.push(prefix + k);
				else walk(v, prefix + k + '-');
				if (attrs.length > 24) return;
			}
		};
		walk(def.attrs, '');
		lines.push('· ' + types + (def.desc ? ' — ' + String(def.desc).split('\n')[0].slice(0, 60) : '')
			+ (attrs.length ? ' [data-m-' + attrs.slice(0, 24).join(', data-m-') + ']' : ''));
	}
	const text = lines.join('\n');
	return max && text.length > max ? text.slice(0, max) + '\n… (이하 생략)' : text;
}

/**
 * 화면을 채우라는 프롬프트.
 * @param o.plan      newpageModel.planPage 결과(화면 ID·쿼리 id·부모 메뉴 등)
 * @param o.template  채워야 할 화면 HTML 원문(이미 치환된 것 — plan.page)
 * @param o.rules     moca-rules.md 전문(있으면)
 * @param o.catalog   catalogSummary() 결과
 * @param o.hasImage  설계서 그림을 같이 보내는지
 * @param o.note      사용자가 덧붙인 지시(선택)
 */
function buildPrompt(o) {
	const p = o.plan || {};
	const out = [];
	out.push('당신은 MOCA 프레임워크로 업무 화면을 만드는 개발자입니다. 아래 화면 파일의 빈 곳을 채워 **완성된 HTML 파일 하나**를 내놓으세요.');
	out.push('');
	out.push('## 이 화면');
	out.push('- 화면명: ' + p.name + '  (메뉴 [' + p.id + '] · 부모 ' + p.parentNm + ')');
	out.push('- 화면 ID: ' + p.pid + '  · 파일: src/main/webapp/system/demo/ui/page/' + p.pid + '.html');
	out.push('- 쿼리 id: ' + p.queryList + ' (목록) · ' + p.queryPeriod + ' (데이터 범위) · ' + p.querySave + ' (저장)');
	out.push('- 매퍼 SQL 은 사람이 채웁니다. 화면에서는 위 쿼리 id 를 그대로 부르세요.');
	out.push('');
	out.push('## 설계');
	if (o.hasImage) out.push('- 설계서 그림을 함께 보냅니다. **제목·조회조건·목록 컬럼·버튼을 그림에서 읽어** 그대로 만드세요. 그림에 없는 것을 지어내지 마세요.');
	else out.push('- 설계서 그림이 없습니다. 화면명에 맞는 일반적인 조회 화면으로 만들고, 컬럼·조건은 최소로 두세요.');
	if (o.note) out.push('- 추가 지시: ' + o.note);
	out.push('');
	out.push('## 반드시 지킬 규칙');
	out.push(RULES_CORE.join('\n'));
	if (o.catalog) {
		out.push('');
		out.push('## 쓸 수 있는 컴포넌트(카탈로그 요약 — 여기 없는 속성·타입은 쓰지 않는다)');
		out.push(o.catalog);
	}
	if (o.rules) {
		out.push('');
		out.push('## 화면 개발 규칙 원문(발췌)');
		out.push(String(o.rules).slice(0, RULES_LIMIT));
	}
	out.push('');
	out.push('## 채울 화면 파일(이 골격을 유지한 채 내용만 채운다)');
	out.push('```html');
	out.push(o.template || p.page || '');
	out.push('```');
	out.push('');
	out.push('## 출력 형식');
	out.push('완성된 HTML 파일 **전문만** 출력합니다. 설명·머리말·코드펜스 없이 <!DOCTYPE html> 로 시작해 </html> 로 끝내세요.');
	out.push('머리 주석(화면 ID·생성 정보)은 그대로 두고, 그 아래 「할 일」 줄만 지우세요.');
	return out.join('\n');
}

/** 모델 응답에서 화면 HTML 만 꺼낸다 — 코드펜스·앞뒤 설명을 걷어낸다 */
function extractPage(text) {
	let s = String(text == null ? '' : text);
	const fence = /```(?:html)?\s*([\s\S]*?)```/i.exec(s);
	if (fence && /<html[\s>]/i.test(fence[1])) s = fence[1];
	const i = s.search(/<!DOCTYPE html/i);
	const j = s.toLowerCase().lastIndexOf('</html>');
	if (i >= 0 && j > i) return s.slice(i, j + '</html>'.length).trim();
	return '';
}

/**
 * 받은 화면이 규칙을 지켰는지 훑는다 — 「틀려도 조용한」 것만 본다.
 * 여기서 걸리면 한 번 더 고치게 하거나(자가수정) 사람에게 보여 준다.
 */
function checkPage(html, plan) {
	const problems = [];
	const s = String(html || '');
	if (!s) return ['화면 HTML 을 받지 못했습니다(응답에 <!DOCTYPE html> … </html> 이 없음).'];
	if (/<script\s+src/i.test(s)) problems.push('<script src> 가 들어 있습니다 — ui/page 화면에는 넣지 않습니다.');
	if (s.indexOf('[화면명]') >= 0) problems.push('템플릿 자리표시자 [화면명] 이 남아 있습니다.');
	if (plan) {
		if (s.indexOf(plan.queryList) < 0) problems.push('목록 쿼리 id(' + plan.queryList + ')가 화면에 없습니다.');
		if (s.indexOf(plan.pid) < 0) problems.push('화면 ID(' + plan.pid + ')가 머리 주석에 없습니다 — 파일 정보를 지우지 마세요.');
	}
	if (!/\$p\.onpageload\s*=/.test(s)) problems.push('$p.onpageload 이 없습니다 — SPA 스코프 규칙입니다.');
	if (/<body[^>]+\s(on\w+|data-m-)/i.test(s)) problems.push('<body> 에 속성을 붙였습니다 — 엔진이 $p.onpageload 를 부릅니다.');
	const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(s);
	if (body) {
		/* 루트 레이아웃 검사 — 데이터셋·트랜잭션 선언과 <style> 을 걷어낸 첫 요소가 data-m-layout 이어야 한다 */
		let rest = body[1]
			.replace(/<!--[\s\S]*?-->/g, '')
			.replace(/<style[\s\S]*?<\/style>/gi, '')
			.replace(/<script[\s\S]*?<\/script>/gi, '')
			.replace(/<div[^>]*data-m-type="(dataset|transaction)"[\s\S]*?<\/div>\s*/gi, '')
			.trim();
		const first = /<([a-z][\w-]*)([^>]*)>/i.exec(rest);
		if (first && !/data-m-layout[=\s]/i.test(first[2] || '')) problems.push('<body> 아래 첫 컴포넌트가 루트 레이아웃(data-m-layout)이 아닙니다.');
	}
	if (!/frm_comTitle/.test(s)) problems.push('타이틀바(frm_comTitle)가 없습니다 — 업무 화면 필수입니다.');

	/* 네이티브 태그에 컴포넌트를 선언했는가 — 틀려도 **에러가 안 나고** 화면만 조용히 깨진다(2026-09-21 실사고).
	   엔진은 호스트 요소 안에 <select> 를 만들어 넣고 선택값을 그 select 의 parentElement 에 기록한다.
	   호스트가 <select> 면 select 가 중첩돼 값이 갈 곳을 잃는다.
	   ★ 관례가 아니라 실측이다 — 데모 화면 전수에서 호스트는 <div> 1,861건 · <button> 22건뿐이었다. */
	const HOST_OK = { div: 1, button: 1 };
	const bad = [];
	const re = /<([a-z][\w-]*)\b[^>]*\sdata-m-type\s*=\s*"([^"]*)"/gi;
	let m;
	while ((m = re.exec(s))) {
		const tag = m[1].toLowerCase();
		if (HOST_OK[tag]) continue;
		if (tag === 'link' || tag === 'style' || tag === 'script') continue;   // data-m-type="text/css" 등 — 컴포넌트가 아니다
		bad.push('<' + tag + ' data-m-type="' + m[2] + '">');
	}
	if (bad.length) {
		const uniq = bad.filter((x, i) => bad.indexOf(x) === i).slice(0, 4);
		problems.push('컴포넌트를 네이티브 태그에 선언했습니다 — <div> 로 바꾸세요(버튼만 <button> 허용). '
			+ uniq.join(' · ') + (bad.length > uniq.length ? ' 외 ' + (bad.length - uniq.length) + '건' : '')
			+ '. 엔진이 호스트 안에 <select> 를 만들어 넣어 중첩되고 값이 사라집니다.');
	}
	return problems;
}

/** 자가수정용 — 무엇이 틀렸는지 알려 주고 다시 내놓게 한다 */
function fixPrompt(problems, html) {
	return ['방금 준 화면에 아래 문제가 있습니다. 같은 화면을 고쳐 다시 **HTML 전문만** 출력하세요.',
		problems.map((p) => '- ' + p).join('\n'), '', '```html', html, '```'].join('\n');
}


/* ══ 나누어 만들기 ════════════════════════════════════════════════════════════
 * 화면 한 장을 한 번에 받으면 몇 분 동안 아무것도 안 보이고, 틀려도 **어디서** 틀렸는지 알 수 없다(2026-09-20 지시).
 * 그래서 모델이 할 일을 세 조각으로 나눈다 — ① 설계서에서 사양(JSON) ② 조회조건 한 줄 ③ 목록 컬럼 줄들.
 * 조각은 작아서 금방 오고, 단계마다 무엇이 나왔는지(조건 n개·컬럼 m개) 사람이 볼 수 있다.
 *
 * ★ 조립은 모델이 아니라 여기서 한다. 템플릿의 골격(루트 레이아웃·타이틀바·스크립트)은 이미 규칙에 맞으므로
 *   모델에게 다시 쓰게 하면 그때마다 새로 틀릴 기회만 준다. 모델은 **채울 것**만 만든다.
 */

/**
 * DB 스키마 → 프롬프트에 실을 글. 모델이 설계서에서 읽은 테이블 이름으로 **실제 컬럼을 찾아 쓸 수 있게** 한다.
 *
 * <p>설계서는 대개 컬럼을 나열하지 않고 「OO 테이블의 주요 컬럼」이라고만 적는다. 스키마가 없으면 모델은
 * 컬럼을 지어내거나 비워 둘 수밖에 없다 — 둘 다 쓸모가 없다. 스키마를 주면 한 번에 판단한다.
 *
 * @param tables [{name, columns:[{name,type}] 또는 ["COL", …]}]
 */
function schemaText(tables, opts) {
	const max = (opts && opts.max) || 12000;
	const lines = [];
	(tables || []).forEach((t2) => {
		if (!t2 || !t2.name) return;
		const cols = (t2.columns || []).map((c) => (typeof c === 'string' ? c : c.name + (c.type ? '(' + c.type + ')' : '')));
		lines.push('- ' + t2.name + (cols.length ? ': ' + cols.join(', ') : ''));
	});
	const text = lines.join('\n');
	return max && text.length > max ? text.slice(0, max) + '\n… (이하 생략)' : text;
}

/** 설계서 → 사양(JSON) 요청. 응답이 작아 빠르고, 사람이 읽고 틀린 것을 바로 안다. */
function specPrompt(o) {
	const p = (o && o.plan) || {};
	const out = [];
	out.push('당신은 MOCA 업무 화면을 만드는 개발자입니다. 아래 화면의 **사양만** JSON 으로 뽑으세요. 화면 코드는 쓰지 않습니다.');
	if (o.hasImage) {
		/* ★ 순서가 중요하다 — 스키마를 먼저 보여 주면 그림을 대충 보고 칸만 채운다.
		   그래서 **그림의 글을 그대로 옮겨 적는 일**을 첫 번째 과제로 준다. 옮긴 글이 곧 판단 근거가 되고,
		   비어 있으면 사람이 "그림을 안 봤다"는 것을 바로 안다(2026-09-20 실사고: 그림을 보냈는데 일반값이 나왔다). */
		out.push('');
		out.push('## 먼저 할 일 — 설계서 그림 읽기');
		out.push('함께 보낸 그림에 적힌 **모든 글을 빠짐없이 그대로** 옮겨 적으세요(read 배열). 요약·번역·정리하지 마세요.');
		out.push('영역 이름(조회영역·그리드영역·상세폼영역 등), 테이블 이름, 지시문("~는 없음", "~로 구성한다") 하나도 빠뜨리지 마세요.');
		out.push('그 다음, 옮겨 적은 글을 근거로 아래 사양을 채웁니다.');
	}
	out.push('');
	out.push('## 이 화면');
	out.push('- 화면명: ' + p.name + '  (메뉴 [' + p.id + '] · 부모 ' + p.parentNm + ')');
	out.push('- 화면 ID: ' + p.pid);
	if (o.hasImage) out.push('- 설계서 그림을 함께 보냅니다. 제목·조회조건·목록 컬럼·버튼을 **그림에서 읽어** 적으세요.');
	else out.push('- 설계서가 없습니다. 화면명에 맞는 일반적인 조회 화면으로, 조건 1~3개 · 컬럼 4~8개로 **최소로** 잡으세요.');
	if (o.note) out.push('- 추가 지시: ' + o.note);
	out.push('');
	if (o.schema) {
		out.push('');
		out.push('## 이 프로젝트의 테이블 (실제 스키마)');
		out.push(o.schema);
	}
	out.push('');
	out.push('## 출력 형식 — JSON 하나만. 설명도 코드펜스도 붙이지 마세요.');
	out.push('{');
	if (o.hasImage) out.push('  "read": [ "그림에 적힌 글을 **그대로** 한 줄씩. 빠짐없이." ],');
	out.push('  "title": "화면 제목",');
	out.push('  "table": "TDEMO_XXX",     // 이 화면이 **쓸 테이블**. 설계서에서 판단해 적습니다. 판단이 안 되면 빈 문자열("")');
	out.push('  "newTable": false,       // 그 테이블을 **새로 만들어야 하면** true, 이미 있는 것을 쓰면 false');
	if (o && o.templates && o.templates.length) {
		out.push('  "template": "' + o.templates[0].key + '",   // 아래 템플릿 중 **이 화면에 맞는 것**을 고릅니다');
	}
	out.push('  "period": true,          // 등록일 같은 **기간(from~to)** 조회조건이 있으면 true');
	out.push('  "editable": false,       // 목록에서 행을 추가·삭제하고 저장하는 화면이면 true (조회 전용이면 false)');
	out.push('  "conditions": [ { "label": "이름", "ref": "NAME", "type": "input", "note": "그 칸 옆에 적힌 말(없으면 생략)" } ],');
	out.push('  "columns":    [ { "col": "ID", "label": "아이디", "width": "120px", "align": "tal", "format": "none", "note": "그 컬럼에 적힌 말(없으면 생략)" } ],');
	out.push('  "notes":      [ "설계서에 적힌 메모·지시를 **원문 그대로**. 요약하지 말 것" ]');
	out.push('}');
	out.push('');
	out.push('- conditions[].type 은 input · selectbox · inputCalendar · checkbox 중 하나입니다.');
	out.push('- columns[].align 은 tal(왼쪽) · tac(가운데) · tar(오른쪽), format 은 none · comma(숫자) · date(날짜) 입니다.');
	out.push('- ref 와 col 은 DB 컬럼 이름처럼 **대문자 스네이크**(예: REG_DATE)로 적습니다.');
	out.push('- 기간 조건은 conditions 에 넣지 말고 period: true 로만 표시합니다(기간 칸은 화면이 따로 만듭니다).');
	/* ★ 설계서 양식은 프로젝트마다 다르다 — 표·그림·말풍선·여백 메모 어디에든 적힐 수 있다.
	   그래서 「이 자리에 적혀 있다」는 식의 규칙을 두지 않고, **의미를 읽어 판단하라고** 시킨다.
	   코드가 패턴으로 긁으면 그 설계서에서만 맞는 규칙이 된다(2026-09-20 지시). */
	out.push('- **table 은 판단해서 적습니다.** 설계서 어디에 어떤 말투로 적혀 있든(제목·설명·주석·표 머리글 등)');
	out.push('  「이 화면이 무슨 데이터를 다루는가」를 읽어 테이블 이름을 정하세요. 예: "OO 테이블의 주요 컬럼을 표시" 라고');
	out.push('  적혀 있으면 그 OO 가 table 이고, 이미 있는 테이블이므로 newTable 은 false 입니다.');
	out.push('- 설계서에 테이블이 드러나지 않으면 table 은 빈 문자열로 둡니다(화면 ID 로 새로 만듭니다).');
	/* 설계서가 컬럼을 나열하지 않는 일이 흔하다("OO 테이블의 주요 컬럼을 표시"). 그때 **비워 두지 말고**
	   위 스키마에서 골라 채우게 한다 — 그래야 한 번의 요청으로 쓸 수 있는 사양이 나온다. */
	out.push('- **설계서가 컬럼을 나열하지 않고 "그 테이블의 주요 컬럼" 식으로만 적었으면, 위 스키마에서 골라 채웁니다.**');
	out.push('  목록 컬럼 5~9개(키·이름·분류·금액·상태·날짜 같은 것), 조회조건 2~4개를 고르고, 스키마에 있는 이름만 씁니다.');
	out.push('- conditions[].type 도 판단합니다 — "selectbox 로 표현 가능한 항목은 selectbox 로" 같은 지시가 있으면 그대로 따르고,');
	out.push('  값이 몇 개로 정해지는 항목(구분·상태·사용여부 등)은 selectbox, 날짜는 inputCalendar 로 잡으세요.');
	out.push('- editable 도 판단합니다 — "보여만 준다 / 수정·삭제 없음" 처럼 적혀 있으면 false 입니다.');
	/* 템플릿도 판단 대상이다 — 사람이 매번 고르게 하면 설계서를 보고도 엉뚱한 골격으로 시작한다.
	   목록은 저장소의 ui/templates 에서 읽어 오므로, 프로젝트가 템플릿을 늘리면 그대로 선택지가 된다. */
	if (o && o.templates && o.templates.length) {
		out.push('- **template 은 아래에서 고릅니다** — 설계서의 화면 구성을 보고 가장 가까운 것을 고르세요:');
		o.templates.forEach((x) => out.push('    · ' + x.key + ' — ' + x.desc));
	}
	out.push('- **설계서에 적힌 글은 하나도 버리지 마세요.** 화면 요소가 아닌 지시(쓸 테이블·정렬·권한·계산식·버튼 동작 등)도');
	out.push('  notes 에 **원문 그대로** 옮깁니다. 해석·요약하지 말고, 적힌 문장을 그대로 적으세요 — 뒤 단계가 그대로 따릅니다.');
	return out.join('\n');
}

/** 모델이 준 글에서 JSON 하나를 꺼내 모양을 맞춘다. 못 읽으면 null — 부르는 쪽이 한 방에 만드는 길로 되돌아간다. */
function parseSpec(text) {
	let s = String(text == null ? '' : text);
	const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(s);
	if (fence) s = fence[1];
	const i = s.indexOf('{'), j = s.lastIndexOf('}');
	if (i < 0 || j <= i) return null;
	let raw;
	try { raw = JSON.parse(s.slice(i, j + 1)); }
	catch (e) { return null; }
	if (!raw || typeof raw !== 'object') return null;

	const str = (v, d) => (typeof v === 'string' && v.trim() ? v.trim() : d);
	const pick = (v, list, d) => (list.indexOf(str(v, '')) >= 0 ? str(v, '') : d);
	const arr = (v) => (Array.isArray(v) ? v : []);
	const upper = (v, d) => str(v, '').replace(/[^\w]/g, '_').toUpperCase() || d;

	const conditions = arr(raw.conditions).map((c, n) => ({
		label: str(c && c.label, '조건' + (n + 1)),
		ref: upper(c && (c.ref || c.col || c.id), 'COND' + (n + 1)),
		type: pick(c && c.type, ['input', 'selectbox', 'inputCalendar', 'checkbox'], 'input'),
		note: str(c && c.note, '').slice(0, 200),        // 그 칸 옆에 적힌 말(설계서 원문)
	})).slice(0, 8);
	const columns = arr(raw.columns).map((c, n) => ({
		col: upper(c && (c.col || c.ref || c.id), 'COL' + (n + 1)),
		label: str(c && c.label, '컬럼' + (n + 1)),
		width: str(c && c.width, ''),
		align: pick(c && c.align, ['tal', 'tac', 'tar'], 'tal'),
		format: pick(c && c.format, ['none', 'comma', 'date'], 'none'),
		note: str(c && c.note, '').slice(0, 200),
	})).slice(0, 30);
	if (!columns.length) return null;                       // 컬럼이 없으면 목록 화면이 아니다 — 사양으로 치지 않는다
	return {
		title: str(raw.title, ''),
		table: upper(raw.table, ''),                        // 설계서를 읽고 모델이 판단한 테이블(없으면 '')
		newTable: raw.newTable === true,                    // 새로 만들 테이블인가(이미 있는 것을 쓰면 false)
		template: str(raw.template, ''),                    // 설계서를 보고 모델이 고른 템플릿(없으면 사람이 고른 것을 쓴다)
		notes: arr(raw.notes).map((s) => str(s, '').slice(0, 400)).filter(Boolean).slice(0, 20),   // 설계서에 적힌 글 원문
		read: arr(raw.read).map((s) => str(s, '').slice(0, 400)).filter(Boolean).slice(0, 40),     // 그림에서 읽어 옮긴 글(그림을 봤다는 증거)
		period: raw.period !== false,
		editable: raw.editable === true,
		conditions: conditions,
		columns: columns,
	};
}

/**
 * 설계서에 적힌 글을 **원문 그대로** 프롬프트에 붙일 블록.
 *
 * <p>설계서는 화면 그림만이 아니라 「이 테이블을 쓴다」·「수량은 합계」·「저장 전 확인」 같은 **지시가 적힌 문서**다.
 * 사양을 고정된 칸(제목·조건·컬럼)으로만 읽으면 그 글이 통째로 버려져, 적어 둔 대로 만들어지지 않는다(2026-09-20 지시).
 * 그래서 조각·SQL·테이블을 만드는 **모든 단계**에 이 블록을 같이 보낸다 — 해석은 모델이 하고, 우리는 옮기기만 한다.
 */
function designNotes(spec, opt) {
	const s = spec || {};
	const lines = [];
	(s.notes || []).forEach((n) => lines.push('- ' + n));
	if (opt !== 'general') {
		(s.conditions || []).forEach((c) => { if (c && c.note) lines.push('- [조회조건 ' + c.ref + '] ' + c.note); });
		(s.columns || []).forEach((c) => { if (c && c.note) lines.push('- [컬럼 ' + c.col + '] ' + c.note); });
	}
	if (!lines.length) return '';
	return ['', '## 설계서에 적힌 것 (원문 — 여기 적힌 대로 만드세요)'].concat(lines).join('\n');
}

/**
 * 그림을 보냈는데 **읽은 글이 없으면** 그림을 안 본 것이다 — 그대로 진행하면 근거 없는 사양이 만들어진다.
 * @returns 다시 물어야 하면 까닭, 괜찮으면 null
 */
function readFailure(spec, hasImage) {
	if (!hasImage) return null;
	const read = (spec && spec.read) || [];
	if (!read.length) return '설계서 그림을 보냈는데 읽은 글이 하나도 없습니다';
	if (read.join('').replace(/\s/g, '').length < 10) return '설계서 그림에서 읽은 글이 너무 짧습니다';
	return null;
}

/** 사양 → 조회조건 한 줄(tr) 조각 요청 */
function condPrompt(o) {
	const spec = (o && o.spec) || {};
	const out = [];
	out.push('MOCA 조회조건 폼에 들어갈 **한 줄(tr) 조각**만 만드세요.');
	out.push('');
	out.push('## 사양(조회조건)');
	out.push(JSON.stringify({ conditions: spec.conditions, period: spec.period }, null, 1));
	if (designNotes(spec)) out.push(designNotes(spec));
	out.push('');
	out.push('## 지킬 것');
	out.push('- 출력은 <div data-m-row="tr"> 로 시작해 짝이 맞는 </div> 로 끝나는 **한 덩이만**. 설명·코드펜스를 붙이지 마세요.');
	out.push('- 라벨은 <div data-m-cell="th" class="tar">라벨</div>, 입력은 <div data-m-cell="td"> 안에 넣습니다.');
	out.push('- **모든 컴포넌트는 <div> 로 씁니다.** <select>·<input> 같은 네이티브 태그에 data-m-type 을 붙이지 마세요'
		+ ' — 엔진이 호스트 안에 <select> 를 만들어 넣어 중첩되고 값이 사라집니다. 예: <div data-m-type="selectbox" id="sel_schX" data-m-ref="X"></div>');
	out.push('- th·td 에 style 이나 다른 class 를 주지 않습니다(간격은 엔진이 정합니다). 입력 폭·높이도 기본값을 씁니다.');
	out.push('- 입력 id 는 ipt_sch… (input) · sel_sch… (selectbox) · ica_sch… (inputCalendar) 처럼 짓고, data-m-ref 에 사양의 ref 를 적습니다.');
	out.push('- 글자 입력에는 data-m-keymask="enterSearchEvt" 를 붙여 Enter 로 조회되게 합니다.');
	if (spec.period) {
		out.push('- **기간 칸은 아래를 그대로** 마지막 조건 다음에 넣습니다(화면 코드가 이 id 를 씁니다):');
		out.push('  <div data-m-cell="th" class="tar">등록일</div>');
		out.push('  <div data-m-cell="td"><div data-m-type="inputMultiCalendar" id="imc_schRegDate" class="fl" style="width:auto" data-m-displayformat="####-##-##"></div></div>');
	}
	out.push('- 맨 끝은 조회 버튼입니다: <div data-m-cell="td"><button data-m-type="button" class="btn_search" onclick="$p.fn_search()">조회</button></div>');
	out.push('- 아래 카탈로그에 없는 속성·타입은 쓰지 않습니다.');
	if (o.catalog) { out.push(''); out.push('## 쓸 수 있는 컴포넌트'); out.push(o.catalog); }
	return out.join('\n');
}

/** 사양 → 목록 그리드 컬럼 줄들 요청 */
function colsPrompt(o) {
	const spec = (o && o.spec) || {};
	const out = [];
	out.push('MOCA 목록 그리드의 **컬럼 줄들**만 만드세요.');
	out.push('');
	out.push('## 사양(컬럼)');
	out.push(JSON.stringify({ columns: spec.columns, editable: spec.editable }, null, 1));
	if (designNotes(spec)) out.push(designNotes(spec));
	out.push('');
	out.push('## 지킬 것');
	out.push('- 출력은 <div data-m-col="…" …></div> 줄들**만**. 그리드 태그나 설명·코드펜스를 붙이지 마세요.');
	out.push('- 각 줄: data-m-col(대문자 스네이크) · data-m-label · 필요하면 data-m-width · data-m-sortable="true" · class 로 정렬(tal·tac·tar).');
	out.push('- 숫자 컬럼은 class="tar" 와 data-m-displayfunction="moca.$g.comma" 를 씁니다. 합계가 필요하면 data-m-calc="sum".');
	out.push('- 폭은 꼭 필요한 컬럼에만 주고(예: 120px), 한 컬럼은 폭 없이 두어 남는 자리를 채우게 합니다.');
	out.push('- 아래 카탈로그에 없는 속성은 쓰지 않습니다.');
	if (o.catalog) { out.push(''); out.push('## 쓸 수 있는 컴포넌트'); out.push(o.catalog); }
	return out.join('\n');
}

/** 조각 응답에서 태그만 꺼낸다(코드펜스·앞뒤 설명 제거) */
function extractFragment(text) {
	let s = String(text == null ? '' : text);
	const fence = /```(?:html)?\s*([\s\S]*?)```/i.exec(s);
	if (fence) s = fence[1];
	const i = s.indexOf('<'), j = s.lastIndexOf('>');
	if (i < 0 || j <= i) return '';
	return s.slice(i, j + 1).trim();
}

/** 여는 태그 하나의 끝(짝이 맞는 닫는 태그 다음)을 찾는다 — insertModel.elementEnd 와 같은 방식이다 */
function _elementEnd(text, off) {
	const m = /^<([A-Za-z][^\s/>]*)/.exec(text.slice(off, off + 64));
	if (!m) return off;
	const tag = m[1].toLowerCase();
	const re = new RegExp('<(/?)' + tag.replace(/[.*+?^${}()|[\]\\]/g, '\\module.exports = { buildPrompt,') + '(?=[\\s/>])', 'gi');
	re.lastIndex = text.indexOf('>', off) + 1;
	let depth = 1, mm;
	while ((mm = re.exec(text))) {
		if (mm[1] === '/') { depth--; if (depth === 0) return text.indexOf('>', mm.index) + 1; }
		else { const e = text.indexOf('>', mm.index) + 1; if (text[e - 2] !== '/') depth++; re.lastIndex = e; }
	}
	return text.length;
}

function _indent(block, pad) {
	return String(block || '').split('\n').map((l) => (l.trim() ? pad + l.trim() : '')).join('\n');
}

/**
 * 조각들을 템플릿에 끼워 완성한다 — 골격은 손대지 않는다.
 * @returns {{html, notes}} notes: 자리를 못 찾아 그대로 둔 것들(사람에게 보여 준다)
 */
function assemble(template, parts) {
	let s = String(template || '');
	const spec = (parts && parts.spec) || {};
	const notes = [];

	/* ① 조회조건 — 조회폼(fom_search) 안의 첫 tr 덩이를 통째로 바꾼다 */
	if (parts && parts.conds) {
		const f = s.indexOf('id="fom_search"');
		const t = f >= 0 ? s.indexOf('<div data-m-row="tr"', f) : -1;
		if (t >= 0) s = s.slice(0, t) + _indent(parts.conds, '\t\t\t\t').trim() + s.slice(_elementEnd(s, t));
		else notes.push('조회조건 자리를 찾지 못해 템플릿 그대로 두었습니다.');
	}

	/* ② 목록 컬럼 — 그리드(grd_main) 안의 컬럼 줄들을 바꾼다 */
	if (parts && parts.cols) {
		const g = s.indexOf('id="grd_main"');
		const lt = g >= 0 ? s.lastIndexOf('<', g) : -1;
		if (lt >= 0) {
			const openEnd = s.indexOf('>', g) + 1;
			const end = _elementEnd(s, lt);
			const closeStart = s.lastIndexOf('</div>', end - 1);
			if (openEnd > 0 && closeStart > openEnd) s = s.slice(0, openEnd) + '\n' + _indent(parts.cols, '\t\t') + '\n\t' + s.slice(closeStart);
			else notes.push('목록 컬럼 자리를 찾지 못해 템플릿 그대로 두었습니다.');
		} else notes.push('목록 그리드(grd_main)를 찾지 못했습니다.');
	}

	/* ③ 기간 조건이 없는 화면 — 기간으로 첫 조회를 하는 블록을 걷어낸다(템플릿 주석이 시키는 그대로) */
	if (spec.period === false) {
		s = s.replace(/\$p\.fn_initPeriod\(\);[^\r\n]*/, '$p.fn_search();');
		s = s.replace(/\/\* ★ 조회 기간 기본값[\s\S]*?\r?\n\};\r?\n\r?\n/, '');
		s = s.replace(/\/\* 기간 값 읽기[\s\S]*?\r?\n\};\r?\n\r?\n/, '');
		s = s.replace(/[^\S\r\n]*var _term = \$p\.fn_getTerm\('imc_schRegDate'\);\r?\n/, '');
		s = s.replace(/[^\S\r\n]*_body\.REG_DATE_(FROM|TO)\s*=\s*_term\.(from|to);\r?\n/g, '');
		/* 2026-09-26 템플릿 — 0건 재세팅(fn_fitPeriod) 블록과 fn_search 안의 기간 두 줄 */
		s = s.replace(/\/\* 실제 데이터가 있는 기간[\s\S]*?\r?\n\};\r?\n\r?\n/, '');
		s = s.replace(/[^\S\r\n]*if \(!_body\.REG_DATE_FROM \|\| !_body\.REG_DATE_TO\)[^\r\n]*\r?\n/, '');
		s = s.replace(/[^\S\r\n]*if \(pFirst === true && !_list\.length\)[^\r\n]*\r?\n/, '');
		if (/\$p\.fn_initPeriod\(|\$p\.fn_fitPeriod\(|\$p\.fn_getTerm\(|_body\.REG_DATE_/.test(s)) notes.push('기간 조회 블록이 일부 남았습니다 — 화면에서 직접 지우세요.');
	}

	/* ④ 조회 전용 화면 — 행 추가·삭제 단추와 저장 함수를 걷어낸다 */
	if (spec.editable === false) {
		s = s.replace(/data-m-toolbarbtnpc='[^']*'/, 'data-m-toolbarbtnpc=\'{"fold":"true"}\'');
		const cut = s.replace(/\/\* 저장 —[\s\S]*?\r?\n\};\r?\n/, '');
		if (cut !== s) s = cut; else notes.push('저장 함수를 지우지 못했습니다 — 조회 전용 화면이면 직접 지우세요.');
	}

	/* ⑤ 그리드 제목 — 사양의 제목이 있으면 목록 이름에도 쓴다 */
	if (spec.title) s = s.replace(/(id="grd_main"[^>]*data-m-label=")[^"]*(")/, '$1' + spec.title + ' 목록$2');

	return { html: s, notes: notes };
}


/** 사양을 못 읽었을 때 **왜**인지 한 줄로 — 「응답 97자」만 보여 주면 아무도 원인을 모른다(2026-09-20 지시). */
function specFailure(text) {
	const s = String(text == null ? '' : text).trim();
	const cut = (t, n) => (t.length > (n || 160) ? t.slice(0, n || 160).replace(/\s+/g, ' ') + '…' : t.replace(/\s+/g, ' '));
	if (!s) return '모델이 빈 응답을 보냈습니다 — 키·한도·네트워크를 보세요.';
	const i = s.indexOf('{'), j = s.lastIndexOf('}');
	if (i >= 0 && j <= i) return 'JSON 이 잘렸습니다(닫는 } 가 없습니다) — 응답이 중간에 끊겼습니다 → “' + cut(s) + '”';
	if (i < 0) return 'JSON 이 없습니다. 모델이 글로만 답했습니다 → “' + cut(s) + '”';
	let raw;
	try { raw = JSON.parse(s.slice(i, j + 1)); }
	catch (e) { return 'JSON 모양이 깨졌습니다(' + e.message + ') → “' + cut(s.slice(i, j + 1)) + '”'; }
	if (!raw || typeof raw !== 'object') return 'JSON 이 객체가 아닙니다 → “' + cut(s) + '”';
	if (!Array.isArray(raw.columns)) return 'JSON 에 columns 가 없습니다(설계서에서 목록 컬럼을 못 읽었습니다).';
	if (!raw.columns.length) return 'columns 가 빈 배열입니다 — 설계서에서 목록 컬럼을 하나도 못 읽었습니다.';
	return '알 수 없는 까닭입니다 → “' + cut(s) + '”';
}

/** 사양이 JSON 으로 안 왔을 때 한 번만 더 — 모델이 설명으로 흘렀을 뿐인 경우가 많아, 되묻는 편이 한 방에 다시 만드는 것보다 싸다. */
function specRetryPrompt(prev) {
	return [
		'방금 답은 사양 JSON 이 아니었습니다. 설명·사과·코드펜스 없이 **JSON 하나만** 출력하세요.',
		'형식: {"title":"화면 제목","period":true,"editable":false,"conditions":[{"label":"이름","ref":"NAME","type":"input"}],"columns":[{"col":"ID","label":"아이디","width":"120px","align":"tal","format":"none"}]}',
		'설계서를 읽기 어려우면 화면명에 맞는 일반적인 조회 화면으로 최소한(조건 1~2개 · 컬럼 4~6개)만 채워 JSON 을 내놓으세요. 빈 답이나 설명은 쓸 수 없습니다.',
		'',
		'방금 답: ' + String(prev == null ? '' : prev).trim().slice(0, 300),
	].join('\n');
}

/* ══ 풀스택 — 화면 아래층(쿼리·테이블)도 모델이 만든다 ═══════════════════════════════
 * 원칙: 모든 층을 만들 수 있어야 하고, 옵션으로 사람이 만든 것을 연결할 수도 있어야 한다(2026-09-20 지시).
 * 층마다 따로 물어본다 — 응답이 작아 빠르고, 어디서 틀렸는지가 단계로 드러난다.
 *   ⑥ 매퍼 SQL: 목록·최신등록일(·저장)   ⑦ 테이블 DDL + 샘플 데이터
 * 받은 SQL 은 코드가 검사한다(아래 checkSql/checkDdl) — 이번 사고(SELECT 별칭을 WHERE 에서 참조)처럼
 * 「그럴듯하지만 실행되지 않는 SQL」을 사람 손에 넘기지 않기 위해서다.
 */

/** 화면이 쓸 테이블 이름 규칙 — 사양에 없으면 화면 ID 로 짓는다(TDEMO_ + 화면ID) */
function tableNameFor(plan, table, spec) {
	const clean = (v) => String(v || '').trim().toUpperCase().replace(/[^\w]/g, '');
	/* 사람이 적은 것 > 설계서에서 읽은 것 > 화면 ID 로 지어낸 것.
	   설계서에 쓸 테이블을 적어 두는 것이 실제 작업 방식이라(2026-09-20 지시) 사양(JSON)의 table 을 두 번째로 본다. */
	return clean(table) || clean(spec && spec.table) || ('TDEMO_' + String((plan && plan.pid) || 'NEW').toUpperCase());
}

/**
 * 기간 조회에 쓸 **날짜 컬럼 이름**. 사양의 컬럼에서 고른다 — 이름을 우리가 지어내면 쿼리와 테이블이 갈라진다.
 *
 * <p>실제 사고(2026-09-20): 검사 규칙이 테이블에 REG_DATE 를 강제하는 사이 쿼리는 사양대로 REG_DT 를 써서
 * "Column T.REG_DT not found" 로 죽었다. 파라미터 이름(REG_DATE_FROM·REG_DATE_TO)은 화면 규약이라 그대로 두고,
 * **컬럼 이름만** 사양을 따른다.
 */
function dateColOf(spec) {
	const cols = ((spec && spec.columns) || []).map((c) => String(c.col || '').toUpperCase());
	const byFormat = ((spec && spec.columns) || []).filter((c) => c.format === 'date')[0];
	if (byFormat && byFormat.col) return String(byFormat.col).toUpperCase();
	const byName = cols.filter((c) => /(^|_)(REG|CRE|INS)/.test(c) && /(DATE|DT|TIME)$/.test(c))[0];
	return byName || cols.filter((c) => /(DATE|DT)$/.test(c))[0] || 'REG_DATE';
}

/**
 * 만든 테이블 SQL → 컬럼 이름들. 쿼리를 쓸 때 **이 목록만** 쓰게 하고, 다 쓴 뒤 대조한다.
 *
 * <p>괄호 깊이를 보며 자른다 — 한 줄짜리 DDL 도, {@code VARCHAR(20)}·{@code DECIMAL(15,2)} 안의 쉼표도 제대로 넘긴다.
 * (줄바꿈으로 자르던 첫 판은 한 줄 DDL 에서 첫 컬럼만 읽어 "컬럼이 없다"는 헛경고를 냈다)
 */
function columnsOfDdl(ddl) {
	const s = String(ddl || '');
	const head = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[\w."`\[\]]+\s*\(/i.exec(s);
	if (!head) return [];
	let depth = 1, cur = '', i = head.index + head[0].length;
	const parts = [];
	for (; i < s.length && depth > 0; i++) {
		const ch = s.charAt(i);
		if (ch === '(') depth++;
		else if (ch === ')') { depth--; if (!depth) break; }
		if (ch === ',' && depth === 1) { parts.push(cur); cur = ''; continue; }
		cur += ch;
	}
	parts.push(cur);
	const out = [];
	parts.forEach((part) => {
		const c = /^\s*[`"\[]?([A-Za-z_]\w*)[`"\]]?\s+[A-Za-z]/.exec(part);
		if (c && !/^(PRIMARY|UNIQUE|KEY|CONSTRAINT|INDEX|FOREIGN|CHECK)$/i.test(c[1])) out.push(c[1].toUpperCase());
	});
	return out;
}

/**
 * 만들 근거가 있는가 — **설계서 또는 쓸 테이블** 중 하나는 있어야 한다(2026-09-20 지시).
 *
 * <p>둘 다 없으면 모델은 화면명만 보고 조건·컬럼을 지어낸다. 그럴듯한 껍데기가 나오지만 근거가 없어
 * 쓸 수 없는 화면이 된다(실제로 ID·NAME·TYPE_CD·STATUS 만 있는 화면이 연달아 나왔다).
 * 그래도 뼈대만 필요할 때가 있어 막지는 않고, **명시적으로 고르게** 한다.
 *
 * @returns 막아야 하면 사람에게 보여 줄 문장, 진행해도 되면 null
 */
function basisCheck(o) {
	const c = o || {};
	/* note(추가 지시)도 근거로 친다 — 테이블 칸을 없애고(2026-09-21 지시) "필요한 것은 아래 칸에 적는다"로
	   바꿨기 때문이다. 사람이 무엇을 만들지 적었는데 「근거가 없다」고 막으면 앞뒤가 맞지 않는다. */
	if (c.hasDesign || String(c.table || '').trim() || String(c.note || '').trim()) return null;
	if (c.skeleton) return null;   // 뼈대만 만들겠다고 부르는 쪽이 정한 경우(대화상자에는 더 이상 그 체크가 없다)
	/* 안내에서 「뼈대만」 체크를 빼뒀다(2026-09-21) — 대화상자에서 없앤 것을 켜라고 하면 사람이 찾다 만다. */
	return '설계서를 고르거나, 무엇을 만들지 아래 칸에 적어 주세요 — 둘 다 없으면 화면명만 보고 조건·컬럼을 지어냅니다.';
}

/** ⑥ 매퍼 SQL 요청 */
function sqlPrompt(o) {
	const plan = (o && o.plan) || {};
	const spec = (o && o.spec) || {};
	const table = tableNameFor(plan, o && o.table, spec);
	const out = [];
	out.push('MOCA 화면이 부를 **매퍼 SQL** 을 쓰세요. 화면 코드는 쓰지 않습니다.');
	out.push('');
	out.push('## 이 화면');
	out.push('- 화면 ID: ' + plan.pid + ' · 테이블: ' + table + (o && o.existing ? ' (이미 있는 테이블입니다 — 컬럼을 지어내지 말고 아래 사양대로만 고르세요)' : ' (이 SQL 과 함께 새로 만듭니다)'));
	out.push('- 조회조건(화면 폼의 data-m-ref 이름 = 파라미터 이름): ' + (spec.conditions || []).map((c) => c.ref).join(', ') || '(없음)');
	out.push('- 목록 컬럼: ' + (spec.columns || []).map((c) => c.col).join(', '));
	/* 테이블을 방금 만들었으면 **그 컬럼만** 쓸 수 있다 — 사양과 테이블이 갈라진 채 쿼리가 나가면 실행할 때 죽는다 */
	if (o && o.columns && o.columns.length) {
		out.push('- ★ 이 테이블에 **실제로 있는 컬럼은 이것뿐**입니다: ' + o.columns.join(', '));
		out.push('  여기 없는 컬럼을 쓰지 마세요. 비슷한 이름으로 바꿔 쓰지도 마세요(REG_DT 를 REG_DATE 로 쓰는 식).');
	}
	out.push('- 기간 조회에 쓸 날짜 컬럼: ' + dateColOf(spec) + ' (파라미터 이름은 REG_DATE_FROM · REG_DATE_TO 로 고정)');
	out.push('- 기간 조회: ' + (spec.period === false ? '없음' : '있음(REG_DATE_FROM · REG_DATE_TO)') + ' · 저장: ' + (spec.editable ? '있음' : '없음'));
	if (designNotes(spec)) out.push(designNotes(spec));
	out.push('');
	out.push('## 출력 형식 — 아래 표시를 그대로 쓰고, 그 사이에 SQL 만 넣습니다. 설명·코드펜스 금지.');
	out.push('--LIST--');
	out.push('(목록 조회 SQL)');
	out.push('--PERIOD--');
	out.push('(실제 데이터 범위 SQL — MIN_DT·MAX_DT)');
	if (spec.editable) {
		/* 데모 화면들과 같은 규칙 — /common/save.do 가 행 상태(C/U/D)를 보고 셋 중 하나를 **행마다** 실행한다 */
		out.push('--INSERT--'); out.push('(행 추가 SQL — INSERT INTO … VALUES (#{…}))');
		out.push('--UPDATE--'); out.push('(행 수정 SQL — UPDATE … SET … WHERE 기본키 = #{…})');
		out.push('--DELETE--'); out.push('(행 삭제 SQL — DELETE FROM … WHERE 기본키 = #{…})');
	}
	out.push('');
	out.push('## 지킬 것 — H2(MODE=MariaDB)와 MariaDB 에서 **둘 다 실행되는** 문법만 씁니다');
	out.push('- 파라미터는 MyBatis 표기 #{이름} 을 씁니다. ? 나 문자열 이어붙이기는 쓰지 않습니다.');
	out.push('- 목록 SQL 은 테이블에 별칭 T 를 주고 **모든 컬럼을 T. 로** 가리킵니다. **SELECT 에서 만든 별칭을 WHERE 에서 쓰지 않습니다**(그러면 실행되지 않습니다).');
	out.push('- 조회조건은 <if test="NAME != null and NAME != \'\'">AND T.NAME LIKE CONCAT(\'%\', #{NAME}, \'%\')</if> 처럼 MyBatis <if> 로 감쌉니다.');
	if (spec.period !== false) {
		out.push('- 기간은 이 모양 그대로 씁니다(종료일 당일 포함):');
		out.push('  <if test="REG_DATE_FROM != null and REG_DATE_FROM != \'\'">AND T.REG_DATE &gt;= #{REG_DATE_FROM}</if>');
		out.push('  <if test="REG_DATE_TO != null and REG_DATE_TO != \'\'">AND T.REG_DATE &lt; DATEADD(\'DAY\', 1, CAST(#{REG_DATE_TO} AS DATE))</if>');
		out.push('- 데이터 범위 SQL 은 SELECT FORMATDATETIME(MIN(REG_DATE), \'yyyyMMdd\') AS MIN_DT, FORMATDATETIME(MAX(REG_DATE), \'yyyyMMdd\') AS MAX_DT FROM ' + table + ' 형태로 씁니다. 목록 SQL 의 고정 조건(기간·검색어 말고 늘 거는 조건)이 있으면 같이 겁니다.');
	}
	out.push('- 목록 SQL 의 SELECT 컬럼은 위 「목록 컬럼」과 **이름·개수가 같아야** 합니다(화면 그리드가 그 이름으로 그립니다).');
	out.push('- 날짜 컬럼은 FORMATDATETIME(T.REG_DATE, \'yyyy-MM-dd\') AS REG_DATE 처럼 보기 좋게 내보냅니다.');
	out.push('- ORDER BY 로 정렬을 정합니다. LIMIT·TOP 은 쓰지 않습니다(그리드가 다 받습니다).');
	if (spec.editable) {
		out.push('- 저장 SQL 세 개는 **한 행**만 다룹니다(반복문·foreach 없이). 파라미터는 그리드 컬럼 이름 그대로 #{컬럼} 입니다.');
		out.push('- UPDATE·DELETE 의 WHERE 는 **기본키**만 씁니다. 기본키가 없으면 목록 첫 컬럼을 기본키로 봅니다.');
	}
	if (o && o.note) { out.push(''); out.push('## 추가 지시'); out.push(String(o.note)); }
	return out.join('\n');
}

/** ⑦ 테이블 DDL + 샘플 데이터 요청 */
function ddlPrompt(o) {
	const plan = (o && o.plan) || {};
	const spec = (o && o.spec) || {};
	const table = tableNameFor(plan, o && o.table, spec);
	const out = [];
	out.push('위 화면이 쓸 **테이블과 샘플 데이터**를 만드세요.');
	out.push('');
	out.push('## 테이블: ' + table);
	out.push('- 컬럼(화면 목록 기준): ' + (spec.columns || []).map((c) => c.col + '(' + c.label + ')').join(', '));
	out.push('- ★ 컬럼 이름은 **위에 적힌 그대로** 씁니다. 비슷한 이름으로 바꾸지 마세요(REG_DT 를 REG_DATE 로 쓰는 식 금지)'
		+ ' — 쿼리가 이 이름으로 조회하므로 하나라도 다르면 화면이 실행되지 않습니다.');
	out.push('- 기간 조회에 쓸 날짜 컬럼은 ' + dateColOf(spec) + ' 입니다(없으면 추가).');
	out.push('- 조회조건으로 쓰는 컬럼: ' + ((spec.conditions || []).map((c) => c.ref).join(', ') || '(없음)'));
	if (designNotes(spec)) out.push(designNotes(spec));
	out.push('');
	out.push('## 출력 형식 — SQL 만. 설명·코드펜스 금지.');
	out.push('## 지킬 것 — H2(MODE=MariaDB)와 MariaDB 에서 **둘 다** 실행돼야 합니다');
	out.push('- CREATE TABLE IF NOT EXISTS ' + table + ' ( … ) 으로 시작합니다. 기본키를 반드시 둡니다.');
	out.push('- 컬럼 타입은 VARCHAR(n) · INT · DECIMAL(15,2) · TIMESTAMP 만 씁니다. AUTO_INCREMENT 는 쓰지 않습니다.');
	out.push('- 등록일 컬럼 REG_DATE TIMESTAMP 를 반드시 둡니다(화면의 기간 조회가 씁니다).');
	out.push('- 이어서 **샘플 데이터 8건 이상**을 INSERT 합니다. 여러 번 실행해도 늘지 않게 INSERT … ON DUPLICATE KEY UPDATE 를 씁니다.');
	out.push('- REG_DATE 는 CURRENT_TIMESTAMP 기준으로 **최근 60일 안**에 흩어 놓습니다(DATEADD(\'DAY\', -3, CURRENT_TIMESTAMP) 처럼). 그래야 화면의 기본 조회기간에 걸립니다.');
	out.push('- 문장마다 세미콜론으로 끝냅니다. DROP·DELETE·TRUNCATE 는 쓰지 않습니다.');
	if (o && o.note) { out.push(''); out.push('## 추가 지시'); out.push(String(o.note)); }
	return out.join('\n');
}

/** --LIST-- / --PERIOD-- / --SAVE-- 로 나뉜 응답을 가른다 */
function parseSql(text) {
	let s = String(text == null ? '' : text);
	const fence = /```(?:sql|xml)?\s*([\s\S]*?)```/i.exec(s);
	if (fence) s = fence[1];
	const MARKS = 'LIST|PERIOD|SAVE|INSERT|UPDATE|DELETE';
	const cut = (name) => {
		const re = new RegExp('--\\s*' + name + '\\s*--([\\s\\S]*?)(?=--\\s*(?:' + MARKS + ')\\s*--|$)', 'i');
		const m = re.exec(s);
		return m ? m[1].trim() : '';
	};
	const out = { list: cut('LIST'), period: cut('PERIOD'), save: cut('SAVE'),
		insert: cut('INSERT'), update: cut('UPDATE'), del: cut('DELETE') };
	return out.list ? out : null;
}

/** 받은 SQL 이 쓸 만한지 — 「그럴듯하지만 안 도는 SQL」을 걸러 낸다 */
function checkSql(sqls, plan, spec, tableColumns) {
	const problems = [];
	const list = (sqls && sqls.list) || '';
	if (!list) return ['목록 SQL(--LIST--)을 받지 못했습니다.'];
	if (/\?/.test(list.replace(/<[^>]*>/g, ''))) problems.push('물음표 파라미터(?)가 있습니다 — MyBatis 는 #{이름} 을 씁니다.');
	if (/\bLIMIT\b|\bTOP\s+\d/i.test(list)) problems.push('LIMIT/TOP 이 있습니다 — 그리드가 전체를 받습니다.');
	if (/\bDROP\b|\bTRUNCATE\b/i.test(list)) problems.push('DROP/TRUNCATE 가 들어 있습니다.');
	/* 화면 그리드가 그리는 이름과 SELECT 가 내보내는 이름이 같아야 한다 */
	const cols = ((spec && spec.columns) || []).map((c) => c.col);
	const miss = cols.filter((c) => !new RegExp('(\\bAS\\s+|\\.|\\s|,)' + c + '\\b', 'i').test(list));
	if (miss.length) problems.push('목록 SQL 에 화면 컬럼이 없습니다: ' + miss.join(', '));
	/* 이번 사고 재발 검사 — WHERE 에서 SELECT 별칭을 가리키면 DB 가 거절한다 */
	const wh = /\bWHERE\b([\s\S]*)$/i.exec(list);
	const dcol = dateColOf(spec);
	if (wh && spec && spec.period !== false
		&& new RegExp('\\b' + dcol + '\\b').test(wh[1]) && !new RegExp('\\w+\\.' + dcol, 'i').test(wh[1])) {
		problems.push('WHERE 의 ' + dcol + ' 에 테이블 별칭(T.)이 없습니다 — SELECT 별칭을 가리키면 실행되지 않습니다.');
	}
	/* 만든 테이블이 있으면 그 컬럼과 대조한다 — 없는 컬럼을 가리키면 실행할 때 죽는다(2026-09-20 실사고) */
	if (tableColumns && tableColumns.length) {
		const used = [];
		String(list).replace(/\b[A-Za-z]\w*\.([A-Za-z_]\w*)/g, (all, col) => { used.push(col.toUpperCase()); return all; });
		const bad = used.filter((c, i) => used.indexOf(c) === i && tableColumns.indexOf(c) < 0);
		if (bad.length) problems.push('테이블에 없는 컬럼을 씁니다: ' + bad.join(', ') + ' — 이 테이블의 컬럼은 ' + tableColumns.join(', ') + ' 뿐입니다.');
	}
	if (spec && spec.period !== false && !(sqls && sqls.period)) problems.push('기간 조회 화면인데 데이터 범위 SQL(--PERIOD--)이 없습니다.');
	if (spec && spec.editable) {
		/* 데모 CRUD 규칙 — 세 문장이 다 있어야 그리드의 추가·수정·삭제가 다 돈다 */
		const miss3 = [['INSERT', sqls && sqls.insert], ['UPDATE', sqls && sqls.update], ['DELETE', sqls && sqls.del]]
			.filter((x) => !x[1]).map((x) => '--' + x[0] + '--');
		if (miss3.length === 3 && !(sqls && sqls.save)) problems.push('저장이 있는 화면인데 저장 SQL(--INSERT--/--UPDATE--/--DELETE--)이 없습니다.');
		else if (miss3.length) problems.push('저장 SQL 이 빠졌습니다: ' + miss3.join(' '));
		for (const [nm, sql] of [['UPDATE', sqls && sqls.update], ['DELETE', sqls && sqls.del]]) {
			if (sql && !/\bWHERE\b/i.test(sql)) problems.push(nm + ' 에 WHERE 가 없습니다 — 테이블 전체가 바뀝니다.');
		}
	}
	return problems;
}

/** DDL + 샘플 데이터 검사 */
function checkDdl(sql, plan, spec, table) {
	const problems = [];
	const s = String(sql || '');
	if (!s.trim()) return ['테이블 SQL 을 받지 못했습니다.'];
	const t = tableNameFor(plan, table);
	if (!new RegExp('CREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+' + t + '\\b', 'i').test(s)) {
		problems.push('CREATE TABLE IF NOT EXISTS ' + t + ' 으로 시작해야 합니다(여러 번 기동해도 안전해야 합니다).');
	}
	if (/\bDROP\b|\bTRUNCATE\b|\bDELETE\s+FROM\b/i.test(s)) problems.push('DROP/TRUNCATE/DELETE 가 들어 있습니다 — 기동할 때마다 도는 파일입니다.');
	if (/AUTO_INCREMENT|IDENTITY/i.test(s)) problems.push('AUTO_INCREMENT/IDENTITY 는 두 DB 에서 다르게 동작합니다 — 쓰지 마세요.');
	if (!/PRIMARY\s+KEY/i.test(s)) problems.push('기본키(PRIMARY KEY)가 없습니다.');
	/* 사양의 컬럼이 그대로 있어야 한다 — 이름이 하나라도 다르면 쿼리가 실행될 때 죽는다(2026-09-20 실사고).
	   종전에는 여기서 REG_DATE 를 강제해서, 사양이 REG_DT 인 화면의 테이블만 REG_DATE 가 되는 원인이 됐다. */
	const have = columnsOfDdl(s);
	const want = ((spec && spec.columns) || []).map((c) => String(c.col || '').toUpperCase()).filter(Boolean);
	const missing = want.filter((c) => have.indexOf(c) < 0);
	if (have.length && missing.length) problems.push('화면이 쓰는 컬럼이 테이블에 없습니다: ' + missing.join(', ') + ' (이름을 바꾸지 말고 그대로 만드세요)');
	const dcol = dateColOf(spec);
	if (have.length && have.indexOf(dcol) < 0) problems.push('기간 조회에 쓸 날짜 컬럼(' + dcol + ')이 없습니다.');
	const inserts = (s.match(/INSERT\s+INTO/gi) || []).length;
	if (inserts < 1) problems.push('샘플 데이터 INSERT 가 없습니다.');
	else if (inserts === 1 && (s.match(/\),\s*\(/g) || []).length < 7) problems.push('샘플 데이터가 8건보다 적습니다.');
	if (inserts > 1 && inserts < 8) problems.push('샘플 데이터가 8건보다 적습니다(' + inserts + '건).');
	if (inserts && !/ON\s+DUPLICATE\s+KEY\s+UPDATE/i.test(s)) problems.push('INSERT 에 ON DUPLICATE KEY UPDATE 가 없습니다 — 기동할 때마다 쌓입니다.');
	return problems;
}

module.exports = { schemaText, readFailure, basisCheck, dateColOf, columnsOfDdl, designNotes, sqlPrompt, ddlPrompt, parseSql, checkSql, checkDdl, tableNameFor, specPrompt, parseSpec, specFailure, specRetryPrompt, condPrompt, colsPrompt, extractFragment, assemble, buildPrompt, catalogSummary, extractPage, checkPage, fixPrompt, RULES_CORE, RULES_LIMIT };

};
__mods["designStore"] = function (module, exports, require) {
/*
 * designStore.js — 「새 화면(AI)」이 쓰는 **설계서 보관함**의 순수 로직 (vscode·fetch 미사용)
 * ==========================================================================
 * 설계서를 매번 다시 고르지 않게 **이력에서 골라 쓰고**, 고른 것을 **웹에서 바로 보게** 하기 위한 규약이다.
 * 네트워크·화면은 studio.js 가 맡고 여기서는 문자열만 다룬다 — 그래야 테스트가 붙는다(aiPageModel 과 같은 갈래).
 *
 * ── 보관함 세 갈래(소스) ────────────────────────────────────────────────
 *   file    내 PC 에서 고른 파일          — 항상 쓸 수 있다(서버가 없어도)
 *   folder  서버의 설계서 폴더            — 서버가 /studio/design/* 를 주면
 *   drive   구글 드라이브                 — 그 서버가 drive 능력을 켜 놨을 때만
 *
 * ★ drive 는 **운영(moca2026ai)에만 있는 선택지**다. 포터블은 인터넷·외부 자격증명 없이 도는 것이 전제라
 *   드라이브 연동을 넣지 않는다(CLAUDE.md 0절). 그래서 클라이언트는 드라이브를 **직접 부르지 않고**
 *   서버가 알려 주는 능력(caps)만 보고 선택지를 만든다 — 엔드포인트가 없는 곳에서는 그 선택지가 아예 안 뜬다.
 *   이 파일에도, 스튜디오 어디에도 구글 자격증명은 없다(키는 서버 환경변수에만).
 *
 * ── 서버 규약(양쪽 서버가 같은 모양으로 답한다) ─────────────────────────
 *   GET  /studio/design/caps.do                     → {folder, drive, dir, exts:[…]}
 *   GET  /studio/design/list.do?src=folder|drive    → {items:[{name, id?, size, modified}]}
 *   GET  /studio/design/file.do?src=…&name=|id=     → 파일 바이트(뷰어·모델 첨부가 같이 쓴다)
 *   POST /studio/design/upload.do?src=drive         → {item:{…}}   (drive 능력이 있을 때만)
 */

/** 뷰어가 열 수 있는 확장자 — 엔진 moca.$g.viewerTypeForFile 의 매핑과 같은 범위다.
 *  ★ 스튜디오 페이지에는 엔진이 없어서(모나코·번들만 싣는다) 런타임에 그 함수를 부를 수 없다.
 *    그래서 여기 한 벌을 둔다 — 뷰어를 늘리면 이 표도 같이 늘린다(test/designStore.js 가 대조한다). */
const VIEWABLE_EXT = ['pdf',
	'png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp',
	'txt', 'log', 'csv', 'md', 'json', 'xml', 'html', 'htm',
	'docx', 'xlsx', 'xls', 'pptx', 'hwp', 'hwpx', 'zip'];

/** 모델에 **그림으로** 붙일 수 있는 확장자 — 멀티모달 입력이 받는 것만(pptx·pdf 는 변환이 필요하다) */
const ATTACHABLE_EXT = ['png', 'jpg', 'jpeg'];

/** 설계서로 받아 줄 확장자 — 보관함에 올리거나 목록에 보여 줄 것 */
const DESIGN_EXT = VIEWABLE_EXT.slice();

const SOURCE_LABEL = { file: '내 PC 에서 고르기', folder: '서버 보관함', drive: '구글 드라이브' };

/** 파일명 → 소문자 확장자('' 가능) */
function extOf(name) {
	const s = String(name == null ? '' : name).split('?')[0].split('#')[0];
	const i = s.lastIndexOf('.');
	return i >= 0 ? s.slice(i + 1).toLowerCase() : '';
}

const viewable = (name) => VIEWABLE_EXT.indexOf(extOf(name)) >= 0;
const attachable = (name) => ATTACHABLE_EXT.indexOf(extOf(name)) >= 0;
const isDesign = (name) => DESIGN_EXT.indexOf(extOf(name)) >= 0;

/** <input type=file> 의 accept — 설계서로 받는 것 전부 */
const acceptAttr = () => DESIGN_EXT.map((e) => '.' + e).join(',');

/**
 * 서버가 알려 준 능력 → 대화상자에 놓을 소스 목록.
 * caps 가 없으면(엔드포인트 404 — 포터블·오프라인·확장 웹뷰) **파일 선택만** 남는다.
 */
function sources(caps) {
	const c = caps || {};
	const out = [{ id: 'file', label: SOURCE_LABEL.file }];
	if (c.folder) out.push({ id: 'folder', label: SOURCE_LABEL.folder + (c.dir ? ' (' + c.dir + ')' : '') });
	if (c.drive) out.push({ id: 'drive', label: SOURCE_LABEL.drive });
	return out;
}

/** 이력 selectbox 를 쓸 수 있는 소스인가 — 파일 선택은 이력이 없다 */
const hasHistory = (src) => src === 'folder' || src === 'drive';

/**
 * 서버 응답 → 이력 항목 배열.
 * 두 소스의 응답 모양이 조금 다르다(폴더는 name 이 열쇠, 드라이브는 id) — 여기서 한 모양으로 만든다.
 * 설계서가 아닌 파일(.md 메모 등 표에 없는 확장자)은 걸러 낸다.
 */
function normalize(json, src) {
	const raw = (json && (json.items || json.files)) || [];
	const out = [];
	for (const it of raw) {
		if (!it) continue;
		const name = String(it.name || it.FILE_NAME || '');
		if (!name || !isDesign(name)) continue;
		out.push({
			src: src || 'folder',
			id: it.id != null ? String(it.id) : '',
			name: name,
			size: Number(it.size || 0) || 0,
			modified: String(it.modified || it.modifiedTime || ''),
		});
	}
	return out;
}

/** 1234 → '1.2KB' (이력 라벨용 — 자리를 적게 먹는 어림수) */
function sizeText(bytes) {
	const n = Number(bytes || 0);
	if (!n) return '';
	if (n < 1024) return n + 'B';
	if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + 'KB';
	return (n / 1024 / 1024).toFixed(1) + 'MB';
}

/** ISO 시각 → 'YYYY-MM-DD HH:mm' (못 읽으면 앞 10자만 — 서버가 무엇을 주든 라벨이 깨지지 않게) */
function timeText(iso) {
	const s = String(iso || '');
	const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(s);
	if (m) return m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5];
	return s.slice(0, 10);
}

/** 이력 한 줄 — 'SAM1110.png · 2026-09-19 14:02 · 231KB' */
function label(item) {
	if (!item) return '';
	const bits = [item.name];
	const t = timeText(item.modified); if (t) bits.push(t);
	const z = sizeText(item.size); if (z) bits.push(z);
	return bits.join(' · ');
}

/** 목록 정렬 — 최근 것이 위(같으면 이름순). 서버가 정렬해 주더라도 두 소스를 같은 규칙으로 맞춘다 */
function sortItems(items) {
	return (items || []).slice().sort((a, b) => {
		const t = String(b.modified || '').localeCompare(String(a.modified || ''));
		return t !== 0 ? t : String(a.name || '').localeCompare(String(b.name || ''));
	});
}

/** 주소 앞머리 정리 — 중계 주소를 적었으면 그 서버, 비었으면 이 서버(same-origin) */
const trimBase = (base) => String(base || '').replace(/\/+$/, '');

/** 항목 → 파일 주소. 뷰어(AnyView)와 모델 첨부가 **같은 주소**를 쓴다 */
function fileUrl(base, item) {
	if (!item) return '';
	const q = ['src=' + encodeURIComponent(item.src || 'folder')];
	if (item.src === 'drive') q.push('id=' + encodeURIComponent(item.id || ''));
	else q.push('name=' + encodeURIComponent(item.name || ''));
	return trimBase(base) + '/studio/design/file.do?' + q.join('&');
}

/** 항목 → AnyView 열람 페이지 주소. viewer 는 스튜디오 폴더의 design-view.html(엔진을 올려 뷰어로 연다) */
function viewUrl(viewerPath, base, item) {
	if (!item) return '';
	return String(viewerPath || 'design-view.html')
		+ '?url=' + encodeURIComponent(fileUrl(base, item))
		+ '&name=' + encodeURIComponent(item.name || '');
}

/** blob: URL 처럼 이미 주소가 있는 것(내 PC 에서 고른 파일)도 같은 뷰어로 연다 */
function viewUrlRaw(viewerPath, url, name) {
	return String(viewerPath || 'design-view.html')
		+ '?url=' + encodeURIComponent(String(url || ''))
		+ '&name=' + encodeURIComponent(String(name || ''));
}

/**
 * 서버 폴더의 파일 이름 — **경로 이탈·숨김 파일을 막는다**(서버도 같은 규칙으로 한 번 더 본다).
 * 클라이언트 검사는 서버 검사의 대체가 아니라 안내용이다.
 */
function safeName(name) {
	const s = String(name == null ? '' : name).trim();
	if (!s || s.length > 120) return '';
	if (/[\\/]/.test(s) || s.indexOf('..') >= 0 || s.charAt(0) === '.') return '';
	if (!isDesign(s)) return '';
	return s;
}

/**
 * 고른 항목으로 화면 머리 주석에 적을 **저장소 기준** 경로 — 폴더 보관함일 때만 의미가 있다.
 * 서버가 주는 caps.repo 를 쓴다(폴더가 웹앱 안일 때만 채워진다). caps.dir 은 「지금 어디를 보고 있나」를
 * 보여 주는 표기라 웹앱 기준 경로(/system/…)이거나 웹앱 밖 경로일 수 있어 그대로 쓰지 않는다.
 */
function designRel(caps, item) {
	if (!item || item.src !== 'folder') return '';
	const dir = String((caps && caps.repo) || '').replace(/^\/+|\/+$/g, '');
	return dir ? dir + '/' + item.name : '';
}

module.exports = {
	sources, hasHistory, normalize, sortItems, label, sizeText, timeText,
	fileUrl, viewUrl, viewUrlRaw, safeName, designRel,
	extOf, viewable, attachable, isDesign, acceptAttr,
	VIEWABLE_EXT, ATTACHABLE_EXT, DESIGN_EXT, SOURCE_LABEL,
};

};
__mods["runModel"] = function (module, exports, require) {
/*
 * runModel.js — 「▶ 실행」의 순수 로직 (네트워크·화면 없음)
 * ==========================================================================
 * 스튜디오에서 만든 한 벌(화면 HTML + 매퍼 쿼리 + 메뉴 SQL)을 **개발 서버에 반영하고 그 화면을 여는** 흐름에서,
 * ① 열 주소를 정하고 ② 서버 응답을 사람이 읽을 한 줄로 만드는 부분만 여기 둔다(테스트가 붙게).
 *
 * 서버 규약: POST /studio/run/apply.do → { pull, resources, mapper, refdata, restartRequired, message }
 *   · 화면 HTML 은 정적 파일이라 받아오기만 하면 끝이고, 매퍼·기준데이터는 서버가 제자리에서 다시 읽는다.
 *   · Java 가 바뀐 커밋이면 restartRequired 가 true — 그때는 사람이 서버를 재시작해야 한다.
 */

const { resolveRenderTarget } = require('./renderTarget');

/**
 * 작업 공간의 화면 경로 → 서버에서 열 주소.
 * 작업 공간 경로는 저장소 기준(`src/main/webapp/…`)이거나 루트 폴더 이름이 앞에 붙은 형태라
 * 앞에 '/' 를 붙여 renderTarget 과 같은 규칙으로 해석한다(ui/ 화면은 winpop 셸로 연다).
 *
 * @param {string} wsPath  작업 공간 파일 경로
 * @param {(p: string) => boolean} hasFn  작업 공간에 그 경로가 있는지
 */
function runUrl(wsPath, hasFn) {
	const p = '/' + String(wsPath || '').replace(/^\/+/, '');
	const has = (abs) => hasFn(String(abs).replace(/^\/+/, ''));
	return resolveRenderTarget(p, has);
}

/**
 * 화면 파일 → **메뉴 ID**. 메뉴 SQL(db/sync/040-tdemo_menu.sql)의 MENU_URL 과 맞춰 본다.
 *
 * <p>메뉴를 만들었으면 화면만 따로 띄우지 말고 **메뉴로 들어가야** 실제 사용과 같다(2026-09-20 지시) —
 * 좌측 메뉴·탭·권한이 그대로 걸린 상태에서 보게 된다.
 *
 * @param rows newpageModel.menuRows() 결과 [{id, url, …}]
 * @param wsPath 작업 공간의 화면 파일 경로
 */
function menuIdFor(rows, wsPath) {
	const web = ('/' + String(wsPath || '').replace(/^\/+/, '')).replace(/^.*\/src\/main\/webapp/, '');
	if (!web) return '';
	const hit = (rows || []).filter((r) => r && r.url && String(r.url).replace(/^\/+/, '') === web.replace(/^\/+/, ''))[0];
	return hit ? String(hit.id) : '';
}

/** 메뉴 ID → SPA 주소. 이 주소로 열면 그 메뉴가 정식으로 열린다(allmenu.js 가 ?menu= 를 본다) */
const spaUrl = (menuId, project) => '/system/' + (project || 'demo') + '/index.html?menu=' + encodeURIComponent(menuId);

/** 화면 파일의 프로젝트 이름(system/<이것>/ui/page/…) — 프로젝트가 여럿인 저장소를 위해 */
function projectOf(wsPath) {
	const m = /\/system\/([^/]+)\/ui\//.exec('/' + String(wsPath || '').replace(/^\/+/, ''));
	return m ? m[1] : 'demo';
}

/** 실행 대상이 될 수 있는 파일인가 — 업무 화면(ui/page)만 연다 */
function isRunnable(wsPath) {
	return /\/system\/[^/]+\/ui\/page\/[^/]+\.(html|jsp)$/i.test('/' + String(wsPath || '').replace(/^\/+/, ''));
}

/** 서버 응답 → 토스트 한 줄 + 재시작 필요 여부 */
function applySummary(json) {
	const j = json || {};
	const bits = [];
	const pull = j.pull || {};
	if (pull.updated) bits.push('받아옴 ' + (pull.commits || '?') + '커밋');
	else if (pull.enabled === false) bits.push('받아오기 없음');
	else bits.push('최신');
	if (j.resources && j.resources.copied) bits.push('자원 ' + j.resources.copied + '개 갱신');
	if (j.mapper) bits.push(j.mapper.reloaded ? '쿼리 ' + (j.mapper.statements || 0) + '건 다시 읽음' : '쿼리 반영 실패');
	if (j.refdata) bits.push(j.refdata.applied ? '메뉴·기준데이터 맞춤' : '기준데이터 실패');
	return { text: bits.join(' · '), restart: !!j.restartRequired || (j.mapper ? !j.mapper.reloaded : false) };
}

/** 실패 응답 → 사람이 할 일을 알려 주는 문장 */
function applyError(status, message) {
	if (status === 404) return '이 서버에는 실행 창구가 없습니다 — 저장소를 돌리는 개발 서버에서 스튜디오를 여세요.';
	if (status === 503) return message || '이 서버는 실행 모드가 아닙니다(개발 서버에서만 켭니다).';
	return message || ('실행 반영에 실패했습니다 (' + (status || '연결 실패') + ')');
}

/** 출력 패널에 남길 여러 줄 — 무엇이 반영됐는지 나중에 되짚을 수 있게 */
function applyLines(json) {
	const j = json || {}, out = [];
	const pull = j.pull || {};
	if (pull.enabled === false) out.push('받아오기: ' + (pull.reason || '사용 안 함'));
	else if (pull.error) out.push('받아오기 실패: ' + pull.error);
	else if (pull.updated) {
		out.push('받아옴: ' + (pull.commits || '?') + '커밋');
		(pull.files || []).forEach((f) => out.push('  · ' + f));
		if (pull.javaChanged) out.push('  ※ Java 가 바뀌었습니다 — 서버 재시작이 필요합니다');
	} else out.push('받아오기: 이미 최신');
	if (j.resources) out.push('자원 갱신: ' + (j.resources.copied || 0) + '개' + (j.resources.skipped ? ' (' + j.resources.skipped + ')' : ''));
	if (j.mapper) out.push('매퍼: ' + (j.mapper.reloaded ? '쿼리 ' + j.mapper.statements + '건' : '실패 — ' + j.mapper.error));
	if (j.refdata) out.push('기준데이터: ' + (j.refdata.applied ? '동기화 완료' : '실패 — ' + j.refdata.error));
	return out;
}

/* ── 「만들면 바로 쓸 수 있게」 — 만든 조각을 실행 서버로 보내는 짐 싸기 (2026-09-20 지시) ──────────
   종전에는 만들고 나서 사람이 ① 저장(커밋) ② 서버 있는 PC 에서 pull ③ 재기동을 해야 메뉴가 나왔다.
   게다가 **작업 공간의 저장소와 실행 서버의 저장소가 다르면** pull 로는 아예 들어오지 않는다.
   그래서 만든 것을 조각째 보내고 서버가 제자리에 넣게 한다(POST /studio/run/newpage.do).

   ★ 파일을 통째로 보내지 않는다 — 매퍼·메뉴는 저장소마다 내용이 달라, 통으로 덮으면 남의 것을 지운다.
     매퍼는 **새로 만든 statement 만**, 메뉴는 **그 화면과 조상 행만** 보낸다. */

/** SQL 문자열 리터럴 벗기기 — 'A''B' → A'B. NULL·빈 값은 ''(없음)으로 본다. */
function unquote(v) {
	const s = String(v == null ? '' : v).trim();
	if (/^NULL$/i.test(s)) return '';
	if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1).split("''").join("'");
	return s;
}

/**
 * 매퍼 XML 에서 <b>주어진 id 의 statement 만</b> 뽑아 잇는다.
 * 실행 서버는 이 조각을 받아 같은 id 를 갈아 끼운다(없으면 추가).
 *
 * @param {string} xml   매퍼 XML 전체
 * @param {string[]} ids 뽑을 statement id 들(없는 것은 건너뛴다)
 */
function statementsOf(xml, ids) {
	const text = String(xml || '');
	const out = [];
	(ids || []).filter(Boolean).forEach((id) => {
		const esc = String(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const re = new RegExp('[ \\t]*<(select|insert|update|delete)\\s+id="' + esc + '"[\\s\\S]*?<\\/\\1>');
		const m = re.exec(text);
		if (m) out.push(m[0].replace(/^\n+/, ''));
	});
	return out.join('\n');
}

/**
 * 메뉴 행 + <b>조상 체인</b>을 실행 서버가 쓰는 모양으로. 조상이 먼저 와야 부모 참조(FK)가 통과한다.
 *
 * <p>조상까지 보내는 까닭: 실행 서버의 DB 에 그 그룹 메뉴가 없을 수 있다(작업 공간의 메뉴 SQL 과
 * 서버 DB 가 같은 저장소에서 온 것이 아닐 때). 부모가 없으면 자식 한 행만 넣다가 막힌다.
 *
 * @param {object[]} rows   parseMenuSql(...).rows — 컬럼 이름 → SQL 리터럴
 * @param {string} menuId   새로 만든 메뉴 ID
 */
function menuChain(rows, menuId) {
	const byId = {};
	(rows || []).forEach((r) => { byId[unquote(r.MENU_ID)] = r; });
	const chain = [];
	const seen = {};
	let id = String(menuId || '');
	while (id && byId[id] && !seen[id]) {
		seen[id] = true;
		chain.unshift(byId[id]);                 // 조상이 앞으로
		id = unquote(byId[id].PARENT_ID);
	}
	return chain.map((r) => {
		const row = {};
		Object.keys(r).forEach((c) => { row[c] = unquote(r[c]); });
		return row;
	});
}

/**
 * 실행 서버에 보낼 짐. 없는 조각은 빼고 보낸다(끈 단계는 서버도 건드리지 않는다).
 *
 * @param o.project   프로젝트 이름(system/<이것>)
 * @param o.pagePath  작업 공간의 화면 경로
 * @param o.html      화면 HTML
 * @param o.mapperXml 매퍼 XML 전체(여기서 새 statement 만 뽑는다)
 * @param o.queryIds  새로 만든 statement id 들
 * @param o.menuRows  parseMenuSql(...).rows
 * @param o.menuId    새 메뉴 ID
 * @param o.ddlSql    테이블·샘플 데이터 SQL(있으면)
 */
function newpagePayload(o) {
	const v = o || {};
	const body = { project: v.project || 'demo' };
	const path = String(v.pagePath || '').replace(/^\/+/, '');
	if (path && v.html) body.page = { path: path.replace(/^.*?(src\/main\/webapp\/)/, '$1'), text: v.html };
	const block = statementsOf(v.mapperXml, v.queryIds);
	if (block) body.mapper = { block: block };
	if (v.ddlSql) body.ddl = { sql: v.ddlSql };
	const chain = menuChain(v.menuRows, v.menuId);
	if (chain.length) body.menu = { rows: chain };
	return body;
}

/** 반영 응답 → 토스트 한 줄 */
function newpageSummary(json) {
	const j = json || {};
	const bits = [];
	if (j.wrote) bits.push('화면 파일');
	if (j.ddl) bits.push('테이블 ' + (j.ddl.statements || 0) + '문');
	if (j.mapper) bits.push('쿼리 ' + ((j.mapper.ids || []).length) + '건');
	if (j.menu) bits.push('메뉴 ' + (j.menu.merged || 0) + '행');
	return bits.join(' · ') || (j.message || '반영');
}

module.exports = {
	menuIdFor, spaUrl, projectOf, runUrl, isRunnable, applySummary, applyError, applyLines,
	unquote, statementsOf, menuChain, newpagePayload, newpageSummary,
};

};
__mods["merge3"] = function (module, exports, require) {
/*
 * merge3.js — 줄 단위 3-way 병합 (순수 로직)
 * ==========================================================================
 * 스튜디오가 GitHub 에 커밋할 때, **내가 파일을 연 뒤 남이 같은 파일을 고쳐 놓은** 경우가 있다.
 * 그때 GitHub 은 sha 가 다르다며 거절하고(409), 종전에는 「실패 — 출력 패널을 보세요」로 끝나
 * AI 가 만들어 둔 편집 내용이 브라우저 안에 갇혔다(2026-09-20 실사고: MocaMapper.xml).
 *
 * 둘 다 살릴 수 있는 경우가 대부분이다 — 한쪽은 파일 끝에 새 쿼리를 붙이고, 다른 쪽은 가운데 줄을 고치는 식.
 * 그래서 세 벌(base = 내가 연 내용 · ours = 편집기 내용 · theirs = 지금 원격 내용)을 줄 단위로 맞춰
 * **같은 줄을 서로 다르게 고친 곳만** 충돌로 본다. 충돌이 없으면 합쳐서 그대로 커밋할 수 있다.
 *
 * 왜 직접 만드나 — 스튜디오는 브라우저에서 라이브러리 없이 도는 단일 페이지다(번들에 들어간다).
 * 줄 단위 병합은 이 정도로 충분하고, 애매하면 합치지 않고 사람에게 돌린다(조용히 틀리는 것보다 낫다).
 */

/** 줄 나누기 — 줄끝(CRLF/LF)을 기억해 두었다가 되돌릴 때 쓴다 */
function splitLines(text) {
	const s = String(text == null ? '' : text);
	return { lines: s.replace(/\r\n/g, '\n').split('\n'), crlf: s.indexOf('\r\n') >= 0 };
}

/** 가장 긴 공통 부분수열(LCS) 길이표 — 줄 수가 수천이면 O(n·m) 이라 넉넉하다 */
function lcsTable(a, b) {
	const n = a.length, m = b.length;
	const dp = new Array(n + 1);
	for (let i = 0; i <= n; i++) dp[i] = new Int32Array(m + 1);
	for (let i = n - 1; i >= 0; i--) {
		for (let j = m - 1; j >= 0; j--) {
			dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
		}
	}
	return dp;
}

/** base → other 의 변경을 {기준 구간, 바뀐 줄들} 목록으로 */
function diffOps(base, other) {
	const dp = lcsTable(base, other);
	const ops = [];
	let i = 0, j = 0;
	while (i < base.length && j < other.length) {
		if (base[i] === other[j]) { i++; j++; continue; }
		const start = i, from = j;
		/* 다시 만날 때까지 양쪽을 민다 */
		while (i < base.length && j < other.length && base[i] !== other[j]) {
			if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
		}
		ops.push({ start: start, end: i, lines: other.slice(from, j) });
	}
	if (i < base.length || j < other.length) ops.push({ start: i, end: base.length, lines: other.slice(j) });
	return ops;
}

/**
 * 세 벌을 합친다.
 * @returns {{ok: true, text: string, merged: number}} 또는 {{ok: false, conflicts: [{line, ours, theirs}]}}
 */
function merge3(base, ours, theirs) {
	const b = splitLines(base), o = splitLines(ours), th = splitLines(theirs);
	const nl = (o.crlf || th.crlf) ? '\r\n' : '\n';
	if (ours === theirs) return { ok: true, text: ours, merged: 0 };
	if (base === ours) return { ok: true, text: theirs, merged: 0 };     // 나는 안 고쳤다 — 원격 것을 그대로
	if (base === theirs) return { ok: true, text: ours, merged: 0 };     // 원격이 안 바뀌었다 — 내 것을 그대로

	const mine = diffOps(b.lines, o.lines);
	const others = diffOps(b.lines, th.lines);

	/* 같은 기준 줄을 양쪽이 서로 다르게 고쳤으면 충돌 — 합치지 않는다 */
	const conflicts = [];
	for (const m of mine) {
		for (const t of others) {
			const overlap = m.start < t.end && t.start < m.end;                   // 구간이 겹친다
			const sameSpot = m.start === t.start && m.end === t.end;              // 같은 자리에 각자 끼워 넣었다
			if ((overlap || sameSpot) && m.lines.join('\n') !== t.lines.join('\n')) {
				conflicts.push({ line: m.start + 1, ours: m.lines.slice(0, 3), theirs: t.lines.slice(0, 3) });
			}
		}
	}
	if (conflicts.length) return { ok: false, conflicts: conflicts };

	/* 겹치지 않으므로 기준 줄 순서대로 양쪽 변경을 차례로 얹는다 */
	const all = mine.map((x) => Object.assign({ who: 'ours' }, x)).concat(others.map((x) => Object.assign({ who: 'theirs' }, x)));
	all.sort((x, y) => (x.start - y.start) || (x.end - y.end));
	const out = [];
	let pos = 0;
	for (const op of all) {
		if (op.start < pos) continue;                        // 이미 다룬 구간(같은 변경이 양쪽에 있던 경우)
		for (let k = pos; k < op.start; k++) out.push(b.lines[k]);
		op.lines.forEach((l) => out.push(l));
		pos = op.end;
	}
	for (let k = pos; k < b.lines.length; k++) out.push(b.lines[k]);
	return { ok: true, text: out.join(nl), merged: all.length };
}

/** 충돌을 사람이 읽을 줄들로 */
function conflictLines(res) {
	return (res && res.conflicts ? res.conflicts : []).map((c) =>
		'- ' + c.line + '번째 줄쯤 — 내 것: ' + (c.ours[0] || '(지움)').trim().slice(0, 60)
		+ ' / 원격: ' + (c.theirs[0] || '(지움)').trim().slice(0, 60));
}

module.exports = { merge3, conflictLines, diffOps, splitLines };

};
__mods["pipelineModel"] = function (module, exports, require) {
/*
 * pipelineModel.js — 「새 화면(AI)」이 거치는 **단계들**의 정의와 진행 계산 (순수 로직)
 * ==========================================================================
 * 종전에는 「만들 범위」를 풀스택/쿼리/화면만 셋 중 하나로 골랐다. 실제로 쓰려니 맞지 않았다 —
 * 무엇이 빠졌는지가 보이지 않고, "이번엔 테이블만 빼고" 같은 흔한 경우를 고를 수 없었다(2026-09-20 지시).
 *
 * 그래서 **모든 단계를 늘어놓고 기본으로 전부 켠다**. 그대로 두면 풀스택이고, 한두 개 끄면 그것만 뺀 개발이다.
 * 이 프로젝트에서 애초에 만들지 않는 것(컨트롤러·서비스·DAO)은 **끌 수 없는 「생략」으로 고정**하고
 * 왜 생략인지 그 자리에 적는다 — "안 만든다" 가 아니라 "공통을 쓴다" 는 사실이 보여야 한다.
 *
 * 상태 넷: 예정(todo) · 진행중(run) · 완료(done) · 생략(skip)  (+ 실패 fail)
 * 진행률·남은시간은 **단계마다 다른 무게**로 잰다 — 모델을 부르는 단계가 오래 걸리므로 단계 수로 나누면 엉뚱해진다.
 */

/**
 * 단계 정의 — 순서대로.
 *   key      내부 이름(진행 덮개가 이 이름으로 상태를 바꾼다)
 *   label    사람이 읽는 이름
 *   desc     상세보기에 쓰는 한 줄 설명
 *   weight   예상 소요의 무게(1 ≈ 몇 초, 모델 호출은 크게)
 *   fixed    'skip' 이면 끌 수 없는 생략(이유는 why), 'on' 이면 끌 수 없는 필수
 *   why      생략 이유 또는 필수인 까닭
 */
const STEPS = [
	{ key: 'design', label: '설계문서 분석', weight: 2, fixed: '', desc: '고른 설계서(그림·글)를 읽어 모델에 보낼 준비를 한다. 글로 된 설계서는 원문을 프롬프트에 싣는다.' },
	{ key: 'spec', label: '사양 뽑기', weight: 6, fixed: '', desc: '설계서에서 제목·조회조건·목록 컬럼·쓸 테이블·적어 둔 메모를 JSON 사양으로 뽑는다.' },
	{ key: 'store', label: '설계서 보관', weight: 1, fixed: '', desc: '내 PC 에서 고른 설계서를 저장소 ui/design 에 넣는다(보관함에서 고른 것은 이미 있어 건너뛴다).' },
	{ key: 'tpl', label: '템플릿 선택', weight: 1, fixed: 'on', why: '어떤 골격으로 시작할지 정해야 나머지가 따라온다', desc: '저장소의 ui/templates 에서 골격을 고른다. 대화상자에서 「자동」이면 설계서를 본 AI 가 고르고, 사람이 고르면 그것을 쓴다. 템플릿은 골격이라 조각을 끼운 뒤에는 바꿀 수 없다.' },
	{ key: 'plan', label: '메뉴 ID · 화면 뼈대', weight: 1, fixed: 'on', why: '화면 ID·쿼리 id 가 정해져야 나머지가 따라온다', desc: '메뉴 ID 를 규칙으로 정하고 템플릿을 복사해 화면 파일의 뼈대를 만든다.' },
	{ key: 'menu', label: '메뉴 등록', weight: 1, fixed: '', desc: 'db/sync/040-tdemo_menu.sql 에 메뉴 행을 넣는다. 서버가 기동할 때 DB 에 반영된다.' },
	{ key: 'cond', label: '화면 그리기 — 조회조건', weight: 5, fixed: '', desc: '조회조건 폼의 한 줄(tr)을 만든다. 끄면 템플릿의 기본 조건이 그대로 남는다.' },
	{ key: 'cols', label: '화면 그리기 — 목록 컬럼', weight: 5, fixed: '', desc: '목록 그리드의 컬럼 줄들을 만든다. 끄면 템플릿의 예시 컬럼이 그대로 남는다.' },
	{ key: 'script', label: '스크립트 작성', weight: 1, fixed: '', desc: '조회·저장 함수($p.fn_search 등). 템플릿이 이미 갖고 있어 화면 사양에 맞게 다듬는 정도다.' },
	{ key: 'build', label: '화면 조립', weight: 1, fixed: 'on', why: '만든 조각을 화면 파일에 끼워 넣는 마무리', desc: '조각(조회조건·컬럼)을 템플릿 골격에 끼워 완성된 화면 파일을 만든다.' },
	{ key: 'controller', label: '컨트롤러 작성', weight: 0, fixed: 'skip', why: '공통 컨트롤러를 쓴다 (/common/select.do · /common/save.do)', desc: 'MOCA demo 는 화면이 queryId 로 공통 컨트롤러를 부른다 — 화면마다 컨트롤러를 만들지 않는다.' },
	{ key: 'service', label: '서비스 작성', weight: 0, fixed: 'skip', why: '공통 서비스를 쓴다', desc: '조회·저장이 공통 경로를 타므로 화면별 서비스 클래스가 없다.' },
	{ key: 'dao', label: 'DAO 작성', weight: 0, fixed: 'skip', why: '매퍼 XML 의 queryId 를 그대로 부른다', desc: 'statement id = queryId 규약이라 DAO 인터페이스를 따로 두지 않는다(필요할 때만 MocaMapper.java 에 선언).' },
	{ key: 'ddl', label: '테이블 · 샘플 데이터', weight: 5, fixed: '', desc: 'db/ddl/<테이블>.sql 에 CREATE TABLE 과 샘플 행을 만든다. 이미 있는 테이블을 쓸 거면 끈다.' },
	{ key: 'sql', label: '쿼리 작성 (매퍼)', weight: 6, fixed: '', desc: 'MocaMapper.xml 에 목록·기간·저장 SQL 을 만든다. 쓸 테이블은 칸에 적은 것 > 설계서에서 읽은 것 순으로 정한다.' },
	{ key: 'check', label: '규칙 검사', weight: 2, fixed: '', desc: '루트 레이아웃·타이틀바·$p 스코프 같은 「틀려도 조용한」 규칙을 훑고, 어긋나면 한 번 고치게 한다.' },
	{ key: 'write', label: '파일 만들기', weight: 1, fixed: 'on', why: '만든 것을 편집기에 올려야 사람이 본다', desc: '화면·메뉴 SQL·매퍼·테이블 SQL 을 편집기에 연다. 저장(커밋)은 사람이 확인하고 누른다.' },
	{ key: 'apply', label: '실행 서버에 반영', weight: 2, fixed: '', desc: '화면 파일·쿼리·메뉴 행을 실행 서버에 그대로 넣고 그 메뉴로 연다 — 만들면 바로 쓸 수 있어야 한다. 창구가 없는 서버(운영·배포본)에서는 건너뛰고 할 일을 안내한다.' },
];

const byKey = (key) => STEPS.filter((s) => s.key === key)[0] || null;

/** 처음 열 때의 선택 — 끌 수 없는 생략을 뺀 **전부**가 켜져 있다(그대로 두면 풀스택) */
function defaultSelection() {
	const sel = {};
	STEPS.forEach((s) => { sel[s.key] = s.fixed !== 'skip'; });
	return sel;
}

/** 고른 것 + 상황(설계서 유무 등)을 반영한 실행 계획 */
function plan(selection, ctx) {
	const sel = selection || defaultSelection();
	const c = ctx || {};
	return STEPS.map((s) => {
		let state = 'todo', why = '';
		if (s.fixed === 'skip') { state = 'skip'; why = s.why; }
		else if (s.fixed !== 'on' && sel[s.key] === false) { state = 'skip'; why = '이번에는 만들지 않음'; }
		else if (s.key === 'store' && !c.hasOwnDesign) { state = 'skip'; why = c.designPicked ? '보관함에 이미 있는 설계서' : '설계서 없음'; }
		else if ((s.key === 'spec' || s.key === 'design') && c.designPicked === false && s.key === 'design') { state = 'skip'; why = '설계서 없음'; }
		return { key: s.key, label: s.label, desc: s.desc, weight: s.weight, state: state, why: why, fixed: s.fixed || '' };
	});
}

/** 진행률 — 무게로 잰다(단계 수로 나누면 오래 걸리는 단계가 묻힌다) */
function progress(rows) {
	const list = rows || [];
	let total = 0, done = 0;
	list.forEach((r) => {
		if (r.state === 'skip') return;          // 생략은 분모에서 뺀다
		total += r.weight || 1;
		if (r.state === 'done' || r.state === 'fail') done += r.weight || 1;
		else if (r.state === 'run') done += (r.weight || 1) * 0.5;   // 하는 중은 절반으로 친다
	});
	const percent = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
	return { percent: percent, doneWeight: done, totalWeight: total };
}

/**
 * 남은 시간 어림 — 지금까지 끝낸 무게가 얼마나 걸렸는지로 남은 무게를 환산한다.
 * 아직 하나도 못 끝냈으면 무게 1당 2초로 잡는다(첫 화면에서도 숫자가 보이게).
 */
function eta(rows, elapsedMs) {
	const pr = progress(rows);
	const left = pr.totalWeight - pr.doneWeight;
	if (left <= 0) return 0;
	const perWeight = pr.doneWeight > 0 ? (elapsedMs / pr.doneWeight) : 2000;
	return Math.round(left * perWeight);
}

/** 3725000 → '1분 2초' · 45000 → '45초' */
function fmtDuration(ms) {
	const s = Math.max(0, Math.round((ms || 0) / 1000));
	if (s < 60) return s + '초';
	const m = Math.floor(s / 60), r = s % 60;
	return r ? m + '분 ' + r + '초' : m + '분';
}

const STATE_LABEL = { todo: '예정', run: '진행중', done: '완료', skip: '생략', fail: '실패' };
const STATE_ICON = { todo: '○', run: '▶', done: '✓', skip: '–', fail: '✗' };

/** 한 줄 요약 — 「완료 5 · 생략 3 · 남음 4」 */
function summary(rows) {
	const n = { todo: 0, run: 0, done: 0, skip: 0, fail: 0 };
	(rows || []).forEach((r) => { n[r.state] = (n[r.state] || 0) + 1; });
	const bits = [];
	if (n.done) bits.push('완료 ' + n.done);
	if (n.fail) bits.push('실패 ' + n.fail);
	if (n.skip) bits.push('생략 ' + n.skip);
	const left = n.todo + n.run;
	if (left) bits.push('남음 ' + left);
	return bits.join(' · ');
}

/** 이번에 실제로 할 단계만(끈 것·생략을 뺀) — 대화상자에서 「무엇을 만드는지」 한 줄로 보여 줄 때 */
const activeLabels = (rows) => (rows || []).filter((r) => r.state !== 'skip').map((r) => r.label);

module.exports = { STEPS, byKey, defaultSelection, plan, progress, eta, fmtDuration, summary, activeLabels, STATE_LABEL, STATE_ICON };

};
__mods["agentTools"] = function (module, exports, require) {
/*
 * agentTools.js — 스튜디오를 **에이전트**로 만드는 도구 정의와 실행 (순수 로직)
 * ==========================================================================
 * 모델을 한 번 부르고 마는 구조로는 「TDEMO_BIGDATA 테이블의 주요 컬럼을 표시」 같은 설계서를 풀 수 없다.
 * 의미는 알아도 **그 테이블에 무슨 컬럼이 있는지 알 길이 없기** 때문이다(2026-09-20 실사고).
 * 재료를 미리 다 실어 보내는 것은 설계서마다 무엇이 필요한지 우리가 미리 알아야 해서 결국 땜질이 된다.
 *
 * 그래서 **모델에게 도구를 쥐여 준다** — 필요할 때 스스로 찾아보게 한다(Qwen CLI 가 MCP 로 하던 일의 웹판).
 *   · 도구 실행은 **브라우저**가 한다 — 작업 공간 파일·카탈로그·실행 서버가 이미 거기 있다.
 *   · 중계 서버는 「모델 호출 대행」만 한다 — API 키는 서버에만 두고, 포터블에는 아무것도 넣지 않는다.
 *
 * 여기서는 **도구의 모양과 결과 정리**만 다룬다(네트워크·DOM 없음). 실제 조회는 impl 로 주입받는다.
 */

/** 모델에게 알려 줄 도구들 — Anthropic Messages API 의 tools 형식 그대로 */
const TOOLS = [
	{
		name: 'get_schema',
		description: '이 프로젝트 데이터베이스의 테이블과 컬럼 목록을 돌려준다. 설계서가 특정 테이블을 가리키면 먼저 이것으로 실제 컬럼을 확인한다.',
		input_schema: {
			type: 'object',
			properties: { prefix: { type: 'string', description: '테이블 이름 앞머리로 거른다(예: TDEMO_). 비우면 전부' } },
		},
	},
	{
		name: 'get_columns',
		description: '테이블 하나의 컬럼 이름과 타입을 돌려준다. 쓸 테이블이 정해졌을 때 쓴다.',
		input_schema: {
			type: 'object',
			properties: { table: { type: 'string', description: '테이블 이름(예: TDEMO_BIGDATA)' } },
			required: ['table'],
		},
	},
	{
		name: 'list_files',
		description: '저장소의 폴더에 있는 파일 목록을 돌려준다. 템플릿(ui/templates)·프리셋(ui/presets)·기존 화면(ui/page)을 살펴볼 때 쓴다.',
		input_schema: {
			type: 'object',
			properties: { dir: { type: 'string', description: '저장소 기준 폴더(예: src/main/webapp/system/demo/ui/templates)' } },
			required: ['dir'],
		},
	},
	{
		name: 'read_file',
		description: '저장소의 파일 하나를 읽는다. 템플릿·기존 화면·매퍼를 그대로 보고 싶을 때 쓴다. 긴 파일은 앞부분만 온다.',
		input_schema: {
			type: 'object',
			properties: { path: { type: 'string', description: '저장소 기준 경로' } },
			required: ['path'],
		},
	},
	{
		name: 'find_component',
		description: 'MOCA 컴포넌트·속성·API 를 카탈로그에서 찾는다. 화면에 쓸 컴포넌트와 그 속성 이름을 확인할 때 쓴다(추측하지 말고 이것으로 확인한다).',
		input_schema: {
			type: 'object',
			properties: { query: { type: 'string', description: '찾을 말(예: 체크박스, selectbox, grid 정렬)' } },
			required: ['query'],
		},
	},
];

/** 도구 결과가 너무 길면 모델 창을 다 먹는다 — 도구마다 상한을 둔다 */
const LIMIT = { read_file: 12000, get_schema: 12000, list_files: 4000, get_columns: 2000, find_component: 6000 };

const clip = (text, name) => {
	const max = LIMIT[name] || 4000;
	const s = String(text == null ? '' : text);
	return s.length > max ? s.slice(0, max) + '\n… (이하 생략 — 더 필요하면 범위를 좁혀 다시 물어보세요)' : s;
};

/** 응답에서 도구 호출 블록만 */
const toolUses = (content) => (content || []).filter((b) => b && b.type === 'tool_use');

/** 응답에서 글만 이어 붙인다 */
const textOf = (content) => (content || []).filter((b) => b && b.type === 'text').map((b) => b.text).join('\n').trim();

/**
 * 도구 하나를 실행한다. impl 은 브라우저가 넣어 주는 실제 조회 함수들이며, **모두 비동기**다.
 *   impl.getSchema({prefix})   · impl.getColumns({table})
 *   impl.listFiles({dir})      · impl.readFile({path})    · impl.findComponent({query})
 * 실패는 던지지 않고 글로 돌려준다 — 모델이 그 사실을 보고 다음 수를 정하게 한다.
 */
async function runTool(use, impl) {
	const name = use && use.name;
	const input = (use && use.input) || {};
	const fn = {
		get_schema: impl && impl.getSchema,
		get_columns: impl && impl.getColumns,
		list_files: impl && impl.listFiles,
		read_file: impl && impl.readFile,
		find_component: impl && impl.findComponent,
	}[name];
	if (!fn) return { ok: false, text: '그런 도구는 없습니다: ' + name };
	try {
		const out = await fn(input);
		if (out == null || out === '') return { ok: true, text: '(결과 없음)' };
		return { ok: true, text: clip(typeof out === 'string' ? out : JSON.stringify(out), name) };
	} catch (e) {
		return { ok: false, text: '도구 실행 실패: ' + ((e && e.message) || e) };
	}
}

/** 모델에 돌려줄 tool_result 블록 */
const resultBlock = (use, res) => ({
	type: 'tool_result',
	tool_use_id: use.id,
	content: res.text,
	is_error: !res.ok,
});

/** 모니터·로그에 남길 한 줄 — 무엇을 찾아봤는지 사람이 본다 */
function traceLine(use, res) {
	const input = (use && use.input) || {};
	const arg = input.table || input.path || input.dir || input.query || input.prefix || '';
	const head = String(res && res.text ? res.text : '').split('\n')[0].slice(0, 60);
	return use.name + (arg ? '(' + arg + ')' : '()') + ' → ' + (res && res.ok ? head : '실패: ' + head);
}

/** 한 번의 응답에 담긴 도구 호출을 모두 실행해 결과 블록과 기록을 만든다 */
async function runAll(content, impl) {
	const uses = toolUses(content);
	const results = [], trace = [];
	for (const use of uses) {
		const res = await runTool(use, impl);
		results.push(resultBlock(use, res));
		trace.push(traceLine(use, res));
	}
	return { results: results, trace: trace, count: uses.length };
}

/** 도구를 쓰라고 일러 주는 안내 — 프롬프트 맨 앞에 붙인다 */
const TOOL_GUIDE = [
	'## 쓸 수 있는 도구',
	'필요한 것은 **직접 찾아보세요**. 추측하거나 빈칸으로 두지 말고 도구를 부릅니다.',
	'- 설계서가 테이블을 가리키면 → get_schema 또는 get_columns 로 **실제 컬럼**을 확인하고 그중에서 고릅니다.',
	'- 템플릿·기존 화면의 모양이 궁금하면 → list_files · read_file 로 열어 봅니다.',
	'- 쓸 컴포넌트·속성 이름이 확실하지 않으면 → find_component 로 확인합니다.',
	'필요한 만큼 도구를 부른 뒤, 마지막에 요청한 형식(JSON 등)으로만 답하세요.',
].join('\n');

module.exports = { TOOLS, TOOL_GUIDE, runTool, runAll, toolUses, textOf, resultBlock, traceLine, clip, LIMIT };

};
const mock = __require("mockRender"), canvas = __require("canvasShared");
(0, eval)(canvas.CANVAS_JS + "\n;globalThis.MocaCanvas = MocaCanvas;");
(0, eval)(mock.MOCK_JS + "\n;globalThis.MocaMock = MocaMock;");
const out = { vscode: __require("vscode") };
for (const n of ["outlineView","propertyView","paletteView","datasetView","transactionView","layoutPreview","insertOps","completion","hover","decorations","model","attrHints","outline","structure","layoutTree","designModel","attrEdit","insertModel","datasetModel","transactionModel","mockRender","canvasShared","htmlContext","docIndex","docCache","pickMatch","renderTarget","presetModel","scaffold","newpageModel","aiPageModel","designStore","runModel","merge3","pipelineModel","agentTools"]) out[n] = __require(n);
out.MenuId = __require("menuid");
out.require = __require;
out.SAMPLES = {"src/main/webapp/system/demo/ui/page/TPL077.html":"<!DOCTYPE html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"UTF-8\">\n<title>데이터셋(dataset)</title>\n<script>\n/* 「컴포넌트」 메뉴 — dataset (데이터셋 방식)\n *   데이터셋 방식으로 개발해 온 팀을 위한 **어댑터**다. MOCA 는 서버가 준 JSON 을 컴포넌트에\n *   그대로 붙이지만(사전 정의 없음), 데이터셋 방식으로 개발해 온 팀은 \"구조를 먼저 선언하고\n *   컴포넌트를 거기에 붙이는\" 순서에 익숙하다. 이 화면은 그 순서 그대로 짰다.\n *\n *   ① 데이터셋이 **데이터 구조(컬럼)를 선언**한다(자식 div — id·라벨·타입·기본값·필수).\n *   ② 그리드·콤보가 data-m-dataset 으로 **데이터셋에 붙는다.** 상세 폼은 그리드에 붙는다(data-m-refgrid — 폼이 데이터셋에 직접 붙는 건 단건일 때뿐). 그리드는 종전대로 컬럼을 직접 선언하고,\n *      **컬럼 id 가 같은 것끼리 매칭**된다(폭·편집 가능 여부 같은 표시는 그리드 컬럼에, 타입·기본값·필수는 데이터셋 컬럼에).\n *   ③ 행 다루기·찾기·집계·저장 확정(applyChange)까지 데이터셋 이름으로 한다.\n *\n *   ★ 그래도 데이터는 한 벌뿐이다. ds 는 그리드의 list 를 **가리킬 뿐** 사본을 만들지 않는다.\n *   ★ 신규 화면의 표준은 여전히 직접 바인딩이다. 이건 이주해 오는 팀을 위한 통로다. */\n\n$p.onpageload = function () {\n\t$p.ds = $p.get('ds_emp');\n\t/* 부서 코드 데이터셋 — 그리드 없이 자체 배열로 산다. 콤보 cbo_dept 가 data-m-dataset 으로 붙어 있어 setData 하면 채워진다 */\n\t$p.get('ds_dept').setData([\n\t\t{ DEPT_CD: 'DEV', DEPT_NM: '개발팀' }, { DEPT_CD: 'PLN', DEPT_NM: '기획팀' }, { DEPT_CD: 'DSN', DEPT_NM: '디자인팀' }\n\t]);\n\t$p.fn_load();\n};\n\n/* 서버 응답을 그대로 넣는다 — 선언 컬럼대로 기본값·타입이 맞춰진다(SAL 은 number, 없는 컬럼은 기본값) */\n$p.fn_load = function () {\n\t$p.ds.setData([\n\t\t{ EMP_NO: 'E-1001', EMP_NM: '김지훈', DEPT: 'DEV', SAL: '4200000' },\n\t\t{ EMP_NO: 'E-1002', EMP_NM: '이수연', DEPT: 'PLN', SAL: 3800000 },\n\t\t{ EMP_NO: 'E-1003', EMP_NM: '박도현', DEPT: 'DSN', SAL: 3600000 },\n\t\t{ EMP_NO: 'E-1004', EMP_NM: '최민서', DEPT: 'DEV' }\n\t]);\n\t$p.fn_log('setData(4건) — 문자열 \"4200000\" 은 number 로, 급여가 빠진 행은 기본값 0 으로 맞춰졌다(데이터셋 컬럼 선언). 그리드 컬럼과는 id 로 매칭. 데이터는 한 벌이다');\n};\n\n$p.fn_setColumn = function () {\n\tvar _i = $p.ds.rowposition;\n\tif (_i < 0) { moca.$g.alert('행을 먼저 고르세요.'); return; }\n\t$p.ds.setColumn(_i, 'SAL', Number($p.ds.getColumn(_i, 'SAL') || 0) + 100000);\n\t$p.fn_log('setColumn(' + _i + \", 'SAL', +10만) — 행 상태 \" + $p.ds.getRowType(_i) + ' (코드 ' + $p.ds.getRowTypeCode(_i) + ')');\n};\n\n$p.fn_addRow = function () {\n\tvar _row = $p.ds.addRow();\n\t$p.fn_log('addRow() — 빈 행이 선언 기본값으로 채워졌다: ' + JSON.stringify({ DEPT: _row.DEPT, SAL: _row.SAL }) + ' · 상태 C');\n};\n\n$p.fn_insertRow = function () {\n\tvar _i = Math.max(0, $p.ds.rowposition);\n\t$p.ds.insertRow(_i + 1, { EMP_NM: '끼운 행' });\n\t$p.fn_log('insertRow(' + (_i + 1) + ') — 현재 행 다음에 끼웠다');\n};\n\n$p.fn_deleteRow = function () {\n\tvar _i = $p.ds.rowposition;\n\tif (_i < 0) { moca.$g.alert('행을 먼저 고르세요.'); return; }\n\t$p.ds.deleteRow(_i);\n\t$p.fn_log('deleteRow(' + _i + ') — 서버에 있던 행은 지우지 않고 D 로 표시한다');\n};\n\n$p.fn_restore = function () {\n\tvar _i = $p.ds.rowposition;\n\tif (_i < 0) { moca.$g.alert('행을 먼저 고르세요.'); return; }\n\t$p.ds.restoreRow(_i);\n\t$p.fn_log('restoreRow(' + _i + ') — 그 행만 원본값으로 (원본 급여 getOrgColumn = ' + $p.ds.getOrgColumn(_i, 'SAL') + ')');\n};\n\n/* 찾기·집계 — 식은 문자열 그대로 쓴다(findRowExpr/getCaseCount) */\n$p.fn_find = function () {\n\tvar _i = $p.ds.findRow('DEPT', 'DEV');\n\tif (_i >= 0) $p.ds.rowposition = _i;\n\t$p.fn_log(\"findRow('DEPT','DEV') = \" + _i + ' → rowposition 대입으로 그 행을 골랐다');\n};\n\n$p.fn_stats = function () {\n\t$p.fn_log('getCaseCount(\"SAL >= 4000000\") = ' + $p.ds.getCaseCount('SAL >= 4000000')\n\t\t+ ' · getSum(SAL) = ' + $p.ds.getSum('SAL').toLocaleString()\n\t\t+ ' · getAvg(SAL, \"DEPT == \\'DEV\\'\") = ' + Math.round($p.ds.getAvg('SAL', \"DEPT == 'DEV'\")).toLocaleString()\n\t\t+ ' · getMax = ' + $p.ds.getMax('SAL') + ' (삭제 표시 행은 뺀다)');\n};\n\n/* 조회조건(단건) — 폼에서 고친 값이 ds_cond 의 0번 행에 바로 실린다. 조회는 getMap() 을 body 로 보내면 끝(필드를 하나씩 읽지 않는다) */\n$p.fn_cond = function () {\n\tvar _m = $p.get('ds_cond').getMap();\n\t$p.fn_log('ds_cond.getMap() = ' + JSON.stringify(_m) + '  ← 폼에서 고친 값이 그대로. tran.select({ body: ds_cond.getMap() }) 로 보낸다'\n\t\t+ '  · 폼만 쓸 때는 fom_cond.getRowJSON() = ' + JSON.stringify($p.get('fom_cond').getRowJSON()));\n};\n\n$p.fn_condReset = function () {\n\t$p.get('ds_cond').clear();\n\t$p.fn_log('ds_cond.clear() — 선언 기본값(DEPT=DEV)으로 돌아가고 폼도 따라간다');\n};\n\n/* 저장 — 바뀐 행만 보내고, 성공하면 applyChange 로 확정한다(안 하면 같은 행이 다음에 또 나온다) */\n$p.fn_save = function () {\n\tif (!$p.ds.validate()) return;\n\tvar _mod = $p.ds.getModified();\n\t$p.fn_log('getModified() — ' + _mod.length + '건: ' + JSON.stringify(_mod.map(function (r) {\n\t\treturn (r._system ? r._system.status : '') + ' ' + (r.EMP_NM || '(이름 없음)');\n\t})) + '  (실제 통신은 tran.save → 성공 콜백에서 applyChange)');\n};\n\n$p.fn_apply = function () {\n\tvar _n = $p.ds.getModified().length;\n\t$p.ds.applyChange();\n\t$p.fn_log('applyChange() — 변경분 ' + _n + '건 확정: D 행은 사라지고 C/U 는 원본이 됐다. 이제 getModified() = ' + $p.ds.getModified().length + '건');\n};\n\n$p.fn_counts = function () {\n\t$p.fn_log('신규 ' + $p.ds.getCreated().length + '건 · 수정 ' + $p.ds.getUpdated().length\n\t\t+ '건 · 삭제 ' + $p.ds.getDeleted().length + '건 / rowcount ' + $p.ds.rowcount + ' · 선언 컬럼 ' + $p.ds.getColumnCount() + '개');\n};\n\n/* 선언 이벤트 — 행이 바뀌면 데이터셋이 알려준다 */\n$p.fn_rowMoved = function (pInfo) {\n\t$p.fn_log('rowposchanged — ' + pInfo.index + '행 ('\n\t\t+ (pInfo.row ? (pInfo.row.EMP_NM || '이름 없음') : '선택 없음') + ')');\n};\n\n$p.fn_columnChanged = function (pInfo) {\n\t$p.fn_log('columnchanged — ' + pInfo.index + '행 ' + pInfo.column + ' = ' + pInfo.value\n\t\t+ ' (그리드에서 고쳐도, 폼에서 고쳐도 같은 곳을 지난다)');\n};\n\n$p.fn_log = function (pMsg) {\n\tvar _n = moca.$g.now(), _t = _n.substr(8, 2) + ':' + _n.substr(10, 2) + ':' + _n.substr(12, 2);\n\t$p.get('txa_log').setValue('[' + _t + '] ' + pMsg);\n};\n</script>\n</head>\n<body>\n<!-- ★ 데이터 선언(데이터셋·트랜잭션)은 레이아웃 밖, body 바로 뒤에 둔다 — 레이아웃은 직계 자식을 칸으로 세기 때문에 사이에 끼면 뒤 칸의 비율이 밀린다 -->\n<!-- ① 데이터셋 — 데이터 구조(컬럼)를 선언한다. 화면에 안 보인다.\n     컬럼은 id·라벨·타입·기본값·필수만 말한다. 그리드 컬럼(아래 grd_emp)과는 **id 가 같으면** 매칭된다 -->\n<div data-m-type=\"dataset\" id=\"ds_emp\"\n     data-m-onrowposchanged=\"$p.fn_rowMoved\" data-m-oncolumnchanged=\"$p.fn_columnChanged\">\n\t<div data-m-col=\"EMP_NO\" data-m-label=\"사번\"></div>\n\t<div data-m-col=\"EMP_NM\" data-m-label=\"이름\" data-m-required=\"true\"></div>\n\t<div data-m-col=\"DEPT\"   data-m-label=\"부서\" data-m-default=\"DEV\"></div>\n\t<div data-m-col=\"SAL\"    data-m-label=\"급여\" data-m-coltype=\"number\" data-m-default=\"0\"></div>\n</div>\n\n<!-- 조회조건 데이터셋 — 종류 구분 없이 0번 행이 곧 단건. 그리드 없이 폼만 붙어 기본값 행 하나로 시작하고 양방향이다(웹스퀘어 dataMap 자리) -->\n<div data-m-type=\"dataset\" id=\"ds_cond\">\n\t<div data-m-col=\"DEPT\"   data-m-label=\"부서\" data-m-default=\"DEV\"></div>\n\t<div data-m-col=\"EMP_NM\" data-m-label=\"이름\"></div>\n</div>\n\n<!-- 부서 코드 데이터셋 — 그리드 없이 자체 배열. 콤보가 붙는다 -->\n<div data-m-type=\"dataset\" id=\"ds_dept\">\n\t<div data-m-col=\"DEPT_CD\" data-m-label=\"코드\"></div>\n\t<div data-m-col=\"DEPT_NM\" data-m-label=\"부서명\"></div>\n</div>\n\n\n<div data-m-type=\"layout\" data-m-layout=\"vfit:auto\" data-m-layout-part=\"root\">\n\n\t<div data-m-layout-part=\"1\">\n\t\t<div data-m-type=\"frame\" id=\"frm_comTitle\" data-m-src=\"/system/demo/ui/presets/COM_TITLE.html\" data-m-label=\"\"></div>\n\t</div>\n\n\t<!-- 본문(2): 좌=데이터 흐름(조회조건 → 목록 → 상세) / 우=API 버튼·설명·실행 로그. 왼쪽에 그리드가 세로를 다 쓰므로 좌우를 유지한다(§0-3-8) -->\n\t<div data-m-layout-part=\"2\" data-m-type=\"layout\" data-m-layout=\"h6:4\">\n\n\t\t<div data-m-layout-part=\"2.1\" data-m-type=\"layout\" data-m-layout=\"vfit:auto:fit\">\n\n\t\t\t<div data-m-layout-part=\"2.1.1\" data-m-type=\"form\" data-m-variant=\"search\" id=\"fom_cond\" data-m-dataset=\"ds_cond\"\n\t\t\t     data-m-label=\"조회조건 (단건 데이터셋)\" data-m-sublabel=\"폼에서 고치면 ds_cond 의 0번 행에 바로 실린다 · getMap() 을 body 로 보낸다\">\n\t\t\t\t<div data-m-body=\"tbody\">\n\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">부서</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<div data-m-type=\"selectbox\" id=\"cbo_condDept\" data-m-ref=\"DEPT\"\n\t\t\t\t\t\t\t     data-m-dataset=\"ds_dept\" data-m-cdkey=\"DEPT_CD\" data-m-nmkey=\"DEPT_NM\" data-m-codeopt='{\"allOption\":{\"value\":\"\",\"label\":\"전체\"}}'></div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">이름</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<div data-m-type=\"input\" id=\"ipt_condNm\" data-m-ref=\"EMP_NM\" data-m-placeholder=\"이름 일부\"></div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_search\" onclick=\"$p.fn_cond()\">getMap() 보기</button>\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_neutral\" onclick=\"$p.fn_condReset()\">clear</button>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t</div>\n\n\t\t\t<!-- ② 그리드 — 종전대로 컬럼을 직접 선언한다(폭·정렬·편집 가능 여부는 여기). data-m-col 이 데이터셋 컬럼 id 와 같으면 매칭된다.\n\t\t\t     입력 셀은 기본이 읽기전용이라, 고칠 컬럼만 data-m-readonly=\"false\" 를 준다 -->\n\t\t\t<div data-m-layout-part=\"2.1.2\" data-m-type=\"grid\" id=\"grd_emp\" data-m-dataset=\"ds_emp\"\n\t\t\t     data-m-label=\"사원\" data-m-sublabel=\"컬럼 id 가 데이터셋과 같아 매칭된다 · 셀을 고쳐도 데이터셋이 안다\">\n\t\t\t\t<div data-m-col=\"EMP_NO\" data-m-width=\"110px\" data-m-label=\"사번\" class=\"tal\"></div>\n\t\t\t\t<div data-m-col=\"EMP_NM\" data-m-width=\"110px\" data-m-label=\"이름\" data-m-readonly=\"false\" class=\"tal\"></div>\n\t\t\t\t<div data-m-col=\"DEPT\"   data-m-width=\"110px\" data-m-label=\"부서\" class=\"tal\"></div>\n\t\t\t\t<div data-m-col=\"SAL\"    data-m-width=\"120px\" data-m-label=\"급여\" data-m-readonly=\"false\" class=\"tar\"></div>\n\t\t\t</div>\n\n\t\t\t<!-- ② 상세 폼 — 그리드에 붙는다(data-m-refgrid). 행을 고르면 채워지고, 고치면 그 행에 반영된다(§19). 데이터셋에 직접 붙는 폼은 단건(ds_cond)뿐 -->\n\t\t\t<div data-m-layout-part=\"2.1.3\" data-m-type=\"form\" data-m-variant=\"form\" id=\"fom_emp\" data-m-refgrid=\"grd_emp\"\n\t\t\t     data-m-label=\"상세\" data-m-sublabel=\"행을 고르면 채워진다 · 부서 콤보는 ds_dept 에 붙어 있다 · 폼 편집은 폼 상태가 U(수정)일 때 그리드로 돌아간다\">\n\t\t\t\t<div data-m-body=\"tbody\">\n\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">이름</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<div data-m-type=\"input\" id=\"ipt_nm\" data-m-ref=\"EMP_NM\"></div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">부서</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<div data-m-type=\"selectbox\" id=\"cbo_dept\" data-m-ref=\"DEPT\"\n\t\t\t\t\t\t\t     data-m-dataset=\"ds_dept\" data-m-cdkey=\"DEPT_CD\" data-m-nmkey=\"DEPT_NM\" data-m-readonly=\"false\"></div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t</div>\n\n\t\t<div data-m-layout-part=\"2.2\" data-m-type=\"layout\" data-m-layout=\"vfit:fit:fit:auto\">\n\n\t\t\t<div data-m-layout-part=\"2.2.1\" data-m-type=\"form\" data-m-variant=\"form\" id=\"fom_api\"\n\t\t\t     data-m-label=\"dataset — 구조를 먼저 선언하고 컴포넌트를 붙인다\" data-m-sublabel=\"행 이동·값 변경·찾기·집계·저장 확정을 데이터셋 이름으로 부른다\">\n\t\t\t\t<div data-m-body=\"tbody\">\n\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">데이터</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_outline\" onclick=\"$p.fn_load()\">setData(4건)</button>\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_outline\" onclick=\"$p.fn_counts()\">건수 세기</button>\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_neutral\" onclick=\"$p.ds.reset(); $p.fn_log('reset() — 편집분을 버리고 원본으로')\">reset</button>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">행 다루기</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_outline\" onclick=\"$p.fn_addRow()\">addRow</button>\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_outline\" onclick=\"$p.fn_insertRow()\">insertRow</button>\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_outline\" onclick=\"$p.fn_setColumn()\">setColumn(급여+10만)</button>\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_outline\" onclick=\"$p.fn_deleteRow()\">deleteRow</button>\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_neutral\" onclick=\"$p.fn_restore()\">restoreRow</button>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">찾기·집계</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_outline\" onclick=\"$p.fn_find()\">findRow(부서=DEV)</button>\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_outline\" onclick=\"$p.fn_stats()\">getCaseCount · getSum · getAvg</button>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">저장</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_search\" onclick=\"$p.fn_save()\">validate + getModified</button>\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_outline\" onclick=\"$p.fn_apply()\">applyChange</button>\n\t\t\t\t\t\t\t<span class=\"txt_desc\">바뀐 행(C/U/D)만 보내고, 성공하면 applyChange 로 확정</span>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t</div>\n\n\t\t\t<div data-m-layout-part=\"2.2.2\" class=\"panel_hint\">\n\t\t\t\t<span class=\"hint_title\">dataset — 데이터셋 방식으로 개발해 온 팀을 위한 통로</span>\n\t\t\t\t<ul>\n\t\t\t\t\t<li>데이터셋의 자식 <b>data-m-col</b> 이 <b>데이터 구조</b>다 — id·label·coltype·default·required 만 말한다</li>\n\t\t\t\t\t<li>그리드는 종전대로 컬럼을 직접 선언하고, <b>컬럼 id 가 같으면 데이터셋 컬럼과 매칭</b>된다 — 폭·편집 가능 여부는 그리드 컬럼에</li>\n\t\t\t\t\t<li>그리드·콤보는 <b>data-m-dataset</b> 으로 데이터셋에 붙고, 상세 폼은 <b>data-m-refgrid=\"grd_emp\"</b> 로 그리드에 붙는다. 폼이 데이터셋에 직접 붙는 건 단건(ds_cond)일 때뿐</li>\n\t\t\t\t\t<li>단건은 종류 구분 없이 <b>0번 행</b> — 그리드 없이 폼만 붙은 데이터셋은 기본값 행 하나로 시작하고 양방향, <b>getMap()</b> 을 body 로 보낸다(폼만 쓸 때는 <b>form.getRowJSON()</b>)</li>\n\t\t\t\t\t<li>들어오는 행은 선언대로 맞춰진다 — 없는 컬럼은 <b>기본값</b>, number 는 <b>숫자</b>. 선언에 없는 키는 그대로 통과(서버 계약 보존)</li>\n\t\t\t\t\t<li>데이터셋 API — <b>rowposition · rowcount · getColumn/setColumn · findRow/findRowExpr · getCaseCount · getSum/getAvg/getMax/getMin · applyChange · getRowTypeCode</b></li>\n\t\t\t\t\t<li>데이터는 <b>한 벌</b>이다 — 그리드의 list 를 가리킬 뿐 사본을 만들지 않는다. 그리드는 데이터셋 하나에 하나만</li>\n\t\t\t\t\t<li>MOCA 의 표준은 <b>직접 바인딩</b>이다 — 이 컴포넌트는 이주해 오는 팀을 위한 <b>어댑터</b>(plugins 소속, 안 쓰면 0바이트)</li>\n\t\t\t\t</ul>\n\t\t\t</div>\n\n\t\t\t<div data-m-layout-part=\"2.2.3\" data-m-type=\"form\" data-m-variant=\"form\" id=\"fom_log\"\n\t\t\t     data-m-label=\"실행 로그\" data-m-sublabel=\"방금 수행한 한 건\">\n\t\t\t\t<div data-m-body=\"tbody\">\n\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<div data-m-type=\"textarea\" id=\"txa_log\" class=\"log_view\" data-m-rows=\"2\" data-m-readonly=\"true\"></div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t</div>\n\n\t\t</div>\n\t</div>\n</div>\n</body>\n</html>\n","src/main/webapp/system/demo/ui/page/TPL078.html":"<!DOCTYPE html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"UTF-8\">\n<title>트랜잭션(transaction)</title>\n<script>\n/* 「컴포넌트」 메뉴 — transaction (선언형 트랜잭션)\n *   통신할 것을 HTML 에 선언해 두고 execute() 만 부른다. 종전의 moca.$t.exe({url, data, callback}) 직접 호출은\n *   그대로 되고, 이것은 그 위의 선언 껍데기다 — 통신·CSRF·프로그레스·타임아웃은 전부 moca.$t.exe 가 한다.\n *\n *   이 화면은 실제 DB(TDEMO_CODE — 공통코드관리 COM001 과 같은 표)를 조회·저장한다.\n *   ① 조회조건은 데이터셋 ds_cond(0번 행 = 단건) → tx_list 가 body 로 보내고 응답 목록을 ds_code 에 넣는다.\n *   ② 그리드 grd_code 는 ds_code 에 붙어 있다(컬럼 id 로 매칭). 셀을 고치면 변경분(C/U/D)이 쌓인다.\n *   ③ 저장은 tx_save — ds_code 의 변경분을 list 로 보내고, 성공하면 applyChange 후 tx_list 를 다시 실행한다(data-m-then).\n *   화면 스크립트에 통신 코드가 한 줄도 없다는 점이 요지다. */\n\n$p.onpageload = function () {\n\t$p.tx = $p.get('tx_list');\n\t$p.code({\n\t\t'cbo_condGroup': { queryId: 'selectTdemoCodeGroupCombo', allOption: { value: '', label: '전체' } },\n\t\t'cbo_group':     { queryId: 'selectTdemoCodeGroupCombo' }\n\t}, function () {\n\t\t$p.fn_search();\n\t});\n};\n\n$p.fn_search = function () {\n\t$p.tx.execute().then(function (res) {\n\t\tif (res) $p.fn_log('tx_list.execute() — body ' + JSON.stringify($p.tx.getRequestData().body) + ' → ' + $p.get('ds_code').rowcount + '건을 ds_code 에 넣었다');\n\t});\n};\n\n$p.fn_new = function () {\n\tvar _r = $p.get('ds_code').addRow({ GROUP_CD: $p.get('ds_cond').getValue('GROUP_CD') || '', USE_YN: 'Y', SORT_ORDER: 0 });\n\t$p.fn_log('ds_code.addRow() — 신규행(C). 그리드에서 코드·코드명을 채우고 [저장]');\n};\n\n$p.fn_save = function () {\n\t$p.get('tx_save').execute().then(function (res) {\n\t\tif (res === null) $p.fn_log('tx_save — 보내지 않았다(변경분 없음 또는 취소)');\n\t}).catch(function (e) {\n\t\t$p.fn_log('tx_save 실패 — ' + (e && e.message));\n\t});\n};\n\n$p.fn_preview = function () {\n\t$p.fn_log('tx_save.getRequestData() = ' + JSON.stringify($p.get('tx_save').getRequestData()).slice(0, 400));\n};\n\n/* 선언 이벤트 — 보내기 직전 검증(false 면 중단)·성공·실패 */\n$p.fn_beforeSave = function (pInfo) {\n\tif (!$p.get('ds_code').validate()) { $p.fn_log('onbefore — 필수값이 비어 저장을 중단했다'); return false; }\n\t$p.fn_log('onbefore — ' + pInfo.data.list.length + '건 보낸다: ' + pInfo.data.list.map(function (r) { return r._system.status + ' ' + r.CODE_CD; }).join(', '));\n};\n$p.fn_saved = function (pInfo) {\n\t$p.fn_log('onsuccess — 저장 응답 받음. applyChange 로 확정하고 tx_list 가 다시 돌았다');\n};\n$p.fn_failed = function (pInfo) {\n\t$p.fn_log('onerror — ' + (pInfo.error && pInfo.error.message));\n};\n\n$p.fn_log = function (pMsg) {\n\tvar _n = moca.$g.now(), _t = _n.substr(8, 2) + ':' + _n.substr(10, 2) + ':' + _n.substr(12, 2);\n\t$p.get('txa_log').setValue('[' + _t + '] ' + pMsg);\n};\n</script>\n</head>\n<body>\n<!-- ★ 데이터 선언(데이터셋·트랜잭션)은 레이아웃 밖, body 바로 뒤에 둔다 — 레이아웃은 직계 자식을 칸으로 세기 때문에 사이에 끼면 뒤 칸의 비율이 밀린다 -->\n<!-- 데이터 — 조회조건(단건)과 목록. 화면에 안 보인다 -->\n<div data-m-type=\"dataset\" id=\"ds_cond\">\n\t<div data-m-col=\"GROUP_CD\" data-m-label=\"그룹코드\"></div>\n\t<div data-m-col=\"CODE_NM\"  data-m-label=\"코드명\"></div>\n\t<div data-m-col=\"USE_YN\"   data-m-label=\"사용여부\"></div>\n</div>\n<div data-m-type=\"dataset\" id=\"ds_code\">\n\t<div data-m-col=\"GROUP_CD\"   data-m-label=\"그룹코드\" data-m-required=\"true\"></div>\n\t<div data-m-col=\"CODE_CD\"    data-m-label=\"코드\"     data-m-required=\"true\"></div>\n\t<div data-m-col=\"CODE_NM\"    data-m-label=\"코드명\"   data-m-required=\"true\"></div>\n\t<div data-m-col=\"SORT_ORDER\" data-m-label=\"순서\"     data-m-coltype=\"number\" data-m-default=\"0\"></div>\n\t<div data-m-col=\"USE_YN\"     data-m-label=\"사용여부\" data-m-default=\"Y\"></div>\n</div>\n\n<!-- 트랜잭션 — 통신 선언. 조회는 ds_cond 의 단건을 body 로, 저장은 ds_code 의 변경분을 list 로 -->\n<div data-m-type=\"transaction\" id=\"tx_list\" data-m-url=\"/common/select.do\"\n     data-m-queryid=\"selectTdemoCodeAdminList\" data-m-request=\"ds_cond\" data-m-response=\"ds_code\"></div>\n<div data-m-type=\"transaction\" id=\"tx_save\" data-m-url=\"/common/save.do\"\n     data-m-insertqueryid=\"insertTdemoCodeAdmin\" data-m-updatequeryid=\"updateTdemoCodeAdmin\" data-m-deletequeryid=\"deleteTdemoCodeAdmin\"\n     data-m-request=\"ds_code\" data-m-confirmmsg=\"변경된 공통코드를 저장하시겠습니까?\" data-m-successmsg=\"저장되었습니다.\"\n     data-m-applychange=\"true\" data-m-then=\"tx_list\"\n     data-m-onbefore=\"$p.fn_beforeSave\" data-m-onsuccess=\"$p.fn_saved\" data-m-onerror=\"$p.fn_failed\"></div>\n\n<div data-m-type=\"layout\" data-m-layout=\"vfit:auto\" data-m-layout-part=\"root\">\n\n\t<div data-m-layout-part=\"1\">\n\t\t<div data-m-type=\"frame\" id=\"frm_comTitle\" data-m-src=\"/system/demo/ui/presets/COM_TITLE.html\" data-m-label=\"\"></div>\n\t</div>\n\n\t<div data-m-layout-part=\"2\" data-m-type=\"layout\" data-m-layout=\"h5.5:4.5\">\n\n\t\t<div data-m-layout-part=\"2.1\" data-m-type=\"layout\" data-m-layout=\"vfit:auto\">\n\n\t\t\t<div data-m-layout-part=\"2.1.1\" data-m-type=\"form\" data-m-variant=\"search\" id=\"fom_cond\" data-m-dataset=\"ds_cond\"\n\t\t\t     data-m-label=\"조회조건\" data-m-sublabel=\"ds_cond 의 0번 행 — tx_list 가 이것을 body 로 보낸다\">\n\t\t\t\t<div data-m-body=\"tbody\">\n\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">그룹코드</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<div data-m-type=\"selectbox\" id=\"cbo_condGroup\" data-m-ref=\"GROUP_CD\" data-m-displayformat=\"[value] [label]\"></div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">코드명</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<div data-m-type=\"input\" id=\"ipt_condNm\" data-m-ref=\"CODE_NM\" data-m-placeholder=\"코드명 일부\"></div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">사용여부</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<div data-m-type=\"selectbox\" id=\"cbo_condUse\" data-m-ref=\"USE_YN\" data-m-displayformat=\"[label]\"\n\t\t\t\t\t\t\t     data-m-itemset='[{\"cd\":\"\",\"nm\":\"전체\"},{\"cd\":\"Y\",\"nm\":\"사용\"},{\"cd\":\"N\",\"nm\":\"미사용\"}]'></div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<button type=\"button\" class=\"btn btn_search\" onclick=\"$p.fn_search()\">조회 = tx_list.execute()</button>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t</div>\n\n\t\t\t<!-- 그리드 — ds_code 에 붙는다(컬럼 id 매칭). 코드·코드명·순서·사용여부는 편집 가능 -->\n\t\t\t<div data-m-layout-part=\"2.1.2\" data-m-type=\"grid\" id=\"grd_code\" data-m-dataset=\"ds_code\"\n\t\t\t     data-m-label=\"공통코드\" data-m-sublabel=\"셀을 고치면 변경분이 쌓이고 [저장] = tx_save.execute()\"\n\t\t\t     data-m-toolbarbtn1='{\"position\":\"right\",\"id\":\"btn_new\",\"label\":\"신규\",\"onclick\":\"$p.fn_new\"}'\n\t\t\t     data-m-toolbarbtn2='{\"position\":\"right\",\"id\":\"btn_save\",\"label\":\"저장\",\"onclick\":\"$p.fn_save\"}'>\n\t\t\t\t<div data-m-col=\"GROUP_CD\"   data-m-width=\"140px\" data-m-label=\"그룹코드\" data-m-sortable=\"true\" data-m-readonly=\"false\" class=\"tal\"></div>\n\t\t\t\t<div data-m-col=\"CODE_CD\"    data-m-width=\"110px\" data-m-label=\"코드\"     data-m-sortable=\"true\" data-m-readonly=\"false\" class=\"tal\"></div>\n\t\t\t\t<div data-m-col=\"CODE_NM\"                         data-m-label=\"코드명\"   data-m-sortable=\"true\" data-m-readonly=\"false\" class=\"tal\"></div>\n\t\t\t\t<div data-m-col=\"SORT_ORDER\" data-m-width=\"80px\"  data-m-label=\"순서\"     data-m-readonly=\"false\" class=\"tac\"></div>\n\t\t\t\t<div data-m-col=\"USE_YN\"     data-m-width=\"80px\"  data-m-label=\"사용여부\" data-m-readonly=\"false\" class=\"tac\"></div>\n\t\t\t</div>\n\t\t</div>\n\n\t\t<div data-m-layout-part=\"2.2\" data-m-type=\"layout\" data-m-layout=\"vfit:auto\">\n\n\t\t\t<div data-m-layout-part=\"2.2.1\" class=\"panel_hint\">\n\t\t\t\t<span class=\"hint_title\">transaction — 통신을 선언하고 execute() 만 부른다</span>\n\t\t\t\t<ul>\n\t\t\t\t\t<li><b>tx_list</b>: <b>data-m-request=\"ds_cond\"</b> 의 0번 행이 body 가 되고, 응답 목록은 <b>data-m-response=\"ds_code\"</b> 에 들어간다</li>\n\t\t\t\t\t<li><b>tx_save</b>: 저장 queryId 가 있으므로 <b>send=modified</b> — ds_code 의 변경분(C/U/D)만 list 로 보낸다. 없으면 보내지 않고 안내</li>\n\t\t\t\t\t<li><b>data-m-confirmmsg · successmsg</b> 로 확인·알림, <b>data-m-applychange</b> 로 저장 확정, <b>data-m-then=\"tx_list\"</b> 로 재조회 — 전부 선언</li>\n\t\t\t\t\t<li>이벤트 <b>onbefore</b>(false 면 중단 — 여기서 validate) · <b>onsuccess</b> · <b>onerror</b> · <b>onafter</b></li>\n\t\t\t\t\t<li>종전 방식 <b>moca.$t.exe({url, data, callback})</b> 도 그대로 된다 — 이 컴포넌트는 그 위의 선언 껍데기(plugins 소속, 안 쓰면 0바이트)</li>\n\t\t\t\t\t<li><button type=\"button\" class=\"btn btn_outline\" onclick=\"$p.fn_preview()\">tx_save.getRequestData() 미리 보기</button></li>\n\t\t\t\t</ul>\n\t\t\t</div>\n\n\t\t\t<div data-m-layout-part=\"2.2.2\" data-m-type=\"form\" data-m-variant=\"form\" id=\"fom_log\"\n\t\t\t     data-m-label=\"실행 로그\" data-m-sublabel=\"방금 수행한 한 건\">\n\t\t\t\t<div data-m-body=\"tbody\">\n\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t<div data-m-type=\"textarea\" id=\"txa_log\" class=\"log_view\" data-m-rows=\"2\" data-m-readonly=\"true\"></div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t</div>\n\n\t\t</div>\n\t</div>\n</div>\n</body>\n</html>\n","src/main/webapp/system/demo/ui/page/COM001.html":"<!DOCTYPE html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"UTF-8\">\n<title>공통코드관리</title>\n<script>\n$p.onpageload = function() {\n\t$p.grdCode = $p.get('grd_code');\n\t$p.fomDetail = $p.get('fom_detail');\n\t$p.code({\n\t\t'cmb_schGroupCd': {\n\t\t\tqueryId: 'selectTdemoCodeGroupCombo',\n\t\t\tallOption: { value: '', label: '전체' }\n\t\t},\n\t\t'cmb_groupCd': { queryId: 'selectTdemoCodeGroupCombo' }\n\t}, function() {\n\t\t$p.fn_search();\n\t});\n};\n\n$p.fn_search = function() {\n\tmoca.$t.exe({\n\t\turl: '/common/select.do',\n\t\tdata: {\n\t\t\tqueryId: 'selectTdemoCodeAdminList',\n\t\t\tbody: {\n\t\t\t\tGROUP_CD: $p.get('cmb_schGroupCd').getValue(),\n\t\t\t\tCODE_NM:  $p.get('ipt_schCodeNm').getValue(),\n\t\t\t\tUSE_YN:   $p.get('cmb_schUseYn').getValue()\n\t\t\t}\n\t\t},\n\t\tcallback: function(pRes) {\n\t\t\t$p.grdCode.drawGrid(pRes.selectTdemoCodeAdminList || []);\n\t\t}\n\t});\n};\n\n$p.fn_new = function() {\n\t$p.grdCode.addRow(0, {\n\t\tGROUP_CD: $p.get('cmb_schGroupCd').getValue(),\n\t\tCODE_CD: '',\n\t\tCODE_NM: '',\n\t\tSORT_ORDER: '0',\n\t\tUSE_YN: 'Y'\n\t});\n};\n\n$p.fn_edit = function() {\n\t$p.get('cmb_groupCd').setReadOnly(true);\n\t$p.get('ipt_codeCd').setReadOnly(true);\n};\n\n$p.fn_save = function() {\n\tvar modified = $p.grdCode.getModifiedJSON();\n\tif (!modified || modified.length === 0) {\n\t\tmoca.$g.alert('변경된 내용이 없습니다.');\n\t\treturn;\n\t}\n\n\tmoca.$g.confirm('변경된 공통코드를 저장하시겠습니까?', function() {\n\t\tmoca.$t.exe({\n\t\t\turl: '/common/save.do',\n\t\t\tdata: {\n\t\t\t\tinsertQueryId: 'insertTdemoCodeAdmin',\n\t\t\t\tupdateQueryId: 'updateTdemoCodeAdmin',\n\t\t\t\tdeleteQueryId: 'deleteTdemoCodeAdmin',\n\t\t\t\tlist: modified\n\t\t\t},\n\t\t\tcallback: function() {\n\t\t\t\tmoca.$g.alert('저장되었습니다.');\n\t\t\t\t$p.fn_search();\n\t\t\t}\n\t\t});\n\t});\n};\n\n$p.fn_delete = function() {\n\tvar deleted = $p.grdCode.getDeleteJSON();\n\tif (!deleted || deleted.length === 0) {\n\t\tmoca.$g.alert('목록에서 삭제할 항목을 선택해 주세요.');\n\t\treturn;\n\t}\n\n\tmoca.$g.confirm(deleted.length + '건의 공통코드를 삭제하시겠습니까?', function() {\n\t\tmoca.$t.exe({\n\t\t\turl: '/common/save.do',\n\t\t\tdata: { deleteQueryId: 'deleteTdemoCodeAdmin', list: deleted },\n\t\t\tcallback: function() {\n\t\t\t\tmoca.$g.alert('삭제되었습니다.');\n\t\t\t\t$p.fn_search();\n\t\t\t}\n\t\t});\n\t});\n};\n</script>\n</head>\n<body>\n<div data-m-type=\"layout\" data-m-layout=\"vfit:auto\" data-m-layout-part=\"root\">\n\t<div data-m-layout-part=\"1\">\n\t\t<div data-m-type=\"frame\" id=\"frm_comTitle\" data-m-src=\"/system/demo/ui/presets/COM_TITLE.html\" data-m-label=\"공통코드관리\"></div>\n\t\t<div data-m-type=\"form\" data-m-variant=\"search\" id=\"fom_search\"\n       data-m-label=\"조회조건\" data-m-toolbarfold=\"true\">\n\t\t\t<div data-m-body=\"tbody\">\n\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">그룹코드</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<div data-m-type=\"selectbox\" id=\"cmb_schGroupCd\" data-m-displayformat=\"[value] [label]\"></div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">코드명</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<div data-m-type=\"input\" id=\"ipt_schCodeNm\" data-m-value=\"\"\n\t\t\t\t\t\t\tdata-m-keymask=\"enterSearchEvt\" data-m-maxlength=\"100\"></div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">사용여부</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<div data-m-type=\"selectbox\" id=\"cmb_schUseYn\" data-m-displayformat=\"[label]\"\n\t\t\t\t\t\t\tdata-m-itemset='[{\"cd\":\"\",\"nm\":\"전체\"},{\"cd\":\"Y\",\"nm\":\"사용\"},{\"cd\":\"N\",\"nm\":\"미사용\"}]'></div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<button data-m-type=\"button\" class=\"btn_search\" onclick=\"$p.fn_search()\">조회</button>\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t</div>\n\t</div>\n\n\t<div data-m-layout-part=\"2\" data-m-type=\"layout\" data-m-layout=\"h6:4\">\n\t\t<div data-m-layout-part=\"2.1\">\n\t\t\t<div data-m-type=\"grid\" id=\"grd_code\" data-m-label=\"공통코드 목록\" data-m-autoselectfirst=\"true\"\n\t\t\t\tdata-m-toolbarbtnpc='{\"addrow\":\"true\",\"delrow\":\"true\",\"fold\":\"true\"}' data-m-toolbarbtnmobile='{\"fold\":\"true\"}'>\n\t\t\t\t<div data-m-col=\"GROUP_CD\"   data-m-width=\"140px\" data-m-label=\"그룹코드\" data-m-sortable=\"true\" data-m-filterable=\"true\" class=\"tal\"></div>\n\t\t\t\t<div data-m-col=\"CODE_CD\"    data-m-width=\"110px\" data-m-label=\"코드\"     data-m-sortable=\"true\" class=\"tal\"></div>\n\t\t\t\t<div data-m-col=\"CODE_NM\"                         data-m-label=\"코드명\"   data-m-sortable=\"true\" data-m-filterable=\"true\" class=\"tal\"></div>\n\t\t\t\t<div data-m-col=\"SORT_ORDER\" data-m-width=\"80px\"  data-m-label=\"순서\"     data-m-mobilehide=\"true\" data-m-sortable=\"true\" class=\"tac\"></div>\n\t\t\t\t<div data-m-col=\"USE_YN\"     data-m-width=\"80px\"  data-m-label=\"사용여부\" class=\"tac\"></div>\n\t\t\t</div>\n\t\t</div>\n\n\t\t<div data-m-layout-part=\"2.2\" id=\"detailPanel\" class=\"lay_bd_detail\" data-m-mobileview=\"pop\">\n\t\t\t<div class=\"bd_panel_header\">\n\t\t\t\t<button type=\"button\" id=\"btn_list\" class=\"mob_panel_close_btn\">목록</button>\n\t\t\t\t<div class=\"bd_modal_title\"><span id=\"lbl_panelTitle\">상세</span></div>\n\t\t\t\t<div data-m-type=\"buttonGroup\" id=\"btg_detail\" data-m-form=\"fom_detail\" data-m-title=\"lbl_panelTitle\"\n\t\t\t\t\tdata-m-buttons=\"신규|$p.fn_new,수정|$p.fn_edit,저장|$p.fn_save,취소,삭제|$p.fn_delete\"></div>\n\t\t\t</div>\n\t\t\t<div class=\"bd_panel_body lay_bd_detail_body\">\n\t\t\t\t<div data-m-type=\"form\" data-m-variant=\"form\" id=\"fom_detail\" data-m-readonly=\"true\" data-m-refgrid=\"grd_code\">\n\t\t\t\t\t<div data-m-body=\"tbody\">\n\t\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">그룹코드</div>\n\t\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t\t<div data-m-type=\"selectbox\" id=\"cmb_groupCd\" data-m-ref=\"GROUP_CD\"\n\t\t\t\t\t\t\t\t\tdata-m-required=\"true\" data-m-displayformat=\"[value]\"></div>\n\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">코드</div>\n\t\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t\t<div data-m-type=\"input\" id=\"ipt_codeCd\" data-m-ref=\"CODE_CD\"\n\t\t\t\t\t\t\t\t\tdata-m-required=\"true\" data-m-keymask=\"upper\" data-m-maxlength=\"30\"></div>\n\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">코드명</div>\n\t\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t\t<div data-m-type=\"input\" id=\"ipt_codeNm\" data-m-ref=\"CODE_NM\"\n\t\t\t\t\t\t\t\t\tdata-m-required=\"true\" data-m-maxlength=\"100\"></div>\n\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">정렬순서</div>\n\t\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t\t<div data-m-type=\"input\" id=\"ipt_sortOrder\" data-m-ref=\"SORT_ORDER\"\n\t\t\t\t\t\t\t\t\tdata-m-required=\"true\" data-m-keymask=\"onlyNumber\" data-m-maxlength=\"5\"></div>\n\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">사용여부</div>\n\t\t\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t\t\t<div data-m-type=\"selectbox\" id=\"cmb_useYn\" data-m-ref=\"USE_YN\"\n\t\t\t\t\t\t\t\t\tdata-m-required=\"true\" data-m-defaultvalue=\"Y\" data-m-displayformat=\"[label]\"\n\t\t\t\t\t\t\t\t\tdata-m-itemset='[{\"cd\":\"Y\",\"nm\":\"사용\"},{\"cd\":\"N\",\"nm\":\"미사용\"}]'></div>\n\t\t\t\t\t\t\t</div>\n\t\t\t\t\t\t</div>\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t</div>\n\t</div>\n</div>\n</body>\n</html>\n","src/main/webapp/system/demo/ui/page/SYS004.html":"<!DOCTYPE html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"UTF-8\">\n<title>사용자관리</title>\n<script>\n$p.onpageload = function() {\n\t$p.grdUser = $p.get('grd_user');\n\t$p.fn_search();\n};\n\n$p.fn_search = function() {\n\tmoca.$t.exe({\n\t\turl: '/common/select.do',\n\t\tdata: {\n\t\t\tqueryId: 'selectDemoUserList',\n\t\t\tbody: {\n\t\t\t\tUSER_ID: $p.get('ipt_schUserId').getValue(),\n\t\t\t\tUSER_NM: $p.get('ipt_schUserNm').getValue(),\n\t\t\t\tDEPT_NM: $p.get('ipt_schDeptNm').getValue(),\n\t\t\t\tUSE_YN: $p.get('cmb_schUseYn').getValue()\n\t\t\t}\n\t\t},\n\t\tcallback: function(pRes) {\n\t\t\t$p.grdUser.drawGrid(pRes.selectDemoUserList || []);\n\t\t}\n\t});\n};\n\n$p.fn_save = function() {\n\tif (!$p.grdUser.validate({ key: 'status', val: 'CU' })) return;\n\tvar modified = $p.grdUser.getModifiedJSON();\n\tif (!modified || modified.length === 0) {\n\t\tmoca.$g.alert('변경된 내용이 없습니다.');\n\t\treturn;\n\t}\n\n\tmoca.$g.confirm('변경된 사용자 정보를 저장하시겠습니까?', function() {\n\t\tmoca.$t.exe({\n\t\t\turl: '/common/save.do',\n\t\t\tdata: {\n\t\t\t\tinsertQueryId: 'insertDemoUser',\n\t\t\t\tupdateQueryId: 'updateDemoUser',\n\t\t\t\tdeleteQueryId: 'deleteDemoUser',\n\t\t\t\tlist: modified\n\t\t\t},\n\t\t\tcallback: function() {\n\t\t\t\tmoca.$g.alert('저장되었습니다.');\n\t\t\t\t$p.fn_search();\n\t\t\t}\n\t\t});\n\t});\n};\n</script>\n</head>\n<body>\n<div data-m-type=\"layout\" data-m-layout=\"vfit:auto\" data-m-layout-part=\"root\">\n\t<div data-m-layout-part=\"1\">\n\t\t<div data-m-type=\"frame\" id=\"frm_comTitle\" data-m-src=\"/system/demo/ui/presets/COM_TITLE.html\" data-m-label=\"사용자관리\"></div>\n\t\t<div data-m-type=\"form\" data-m-variant=\"search\" id=\"fom_search\"\n       data-m-label=\"조회조건\" data-m-toolbarfold=\"true\">\n\t\t\t<div data-m-body=\"tbody\">\n\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">사용자ID</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<div data-m-type=\"input\" id=\"ipt_schUserId\" data-m-value=\"\" data-m-maxlength=\"50\"></div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">사용자명</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<div data-m-type=\"input\" id=\"ipt_schUserNm\" data-m-value=\"\"\n\t\t\t\t\t\t\tdata-m-keymask=\"enterSearchEvt\" data-m-maxlength=\"100\"></div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">부서</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<div data-m-type=\"input\" id=\"ipt_schDeptNm\" data-m-value=\"\" data-m-maxlength=\"100\"></div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">사용여부</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<div data-m-type=\"selectbox\" id=\"cmb_schUseYn\" data-m-displayformat=\"[label]\"\n\t\t\t\t\t\t\tdata-m-itemset='[{\"cd\":\"\",\"nm\":\"전체\"},{\"cd\":\"Y\",\"nm\":\"사용\"},{\"cd\":\"N\",\"nm\":\"미사용\"}]'></div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<button data-m-type=\"button\" class=\"btn_search\" onclick=\"$p.fn_search()\">조회</button>\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t</div>\n\t</div>\n\n\t<div data-m-layout-part=\"2\" data-m-type=\"grid\" id=\"grd_user\" data-m-label=\"사용자 목록\"\n\t\tdata-m-toolbarbtnpc='{\"addrow\":\"true\",\"delrow\":\"true\",\"fold\":\"true\"}'\n\t\tdata-m-toolbarbtnmobile='{\"addrow\":\"true\",\"delrow\":\"true\",\"fold\":\"true\"}'\n\t\tdata-m-toolbarbtn1='{\"position\":\"right\",\"id\":\"btn_save\",\"label\":\"저장\",\"onclick\":\"$p.fn_save\"}'>\n\t\t<div data-m-col=\"USER_ID\"     data-m-width=\"150px\" data-m-label=\"사용자ID\" data-m-sortable=\"true\" data-m-required=\"true\" data-m-maxlength=\"50\" class=\"tal\"></div>\n\t\t<div data-m-col=\"USER_NM\"     data-m-width=\"140px\" data-m-label=\"사용자명\" data-m-sortable=\"true\" data-m-filterable=\"true\" data-m-readonly=\"false\" data-m-required=\"true\" data-m-maxlength=\"100\" class=\"tal\"></div>\n\t\t<div data-m-col=\"EMAIL\"                            data-m-label=\"이메일\"   data-m-sortable=\"true\" data-m-readonly=\"false\" data-m-required=\"true\" data-m-maxlength=\"190\" class=\"tal\"></div>\n\t\t<div data-m-col=\"PHONE_NO\"    data-m-width=\"150px\" data-m-label=\"전화번호\" data-m-mobilehide=\"true\" data-m-readonly=\"false\" data-m-keymask=\"onlyPhone\" data-m-maxlength=\"30\" class=\"tac\"></div>\n\t\t<div data-m-col=\"DEPT_NM\"     data-m-width=\"140px\" data-m-label=\"부서\"     data-m-sortable=\"true\" data-m-filterable=\"true\" data-m-readonly=\"false\" data-m-maxlength=\"100\" class=\"tal\"></div>\n\t\t<div data-m-col=\"POSITION_NM\" data-m-width=\"110px\" data-m-label=\"직급\"     data-m-mobilehide=\"true\" data-m-readonly=\"false\" data-m-maxlength=\"100\" class=\"tal\"></div>\n\t\t<div data-m-col=\"USE_YN\"      data-m-width=\"100px\" data-m-label=\"사용여부\" data-m-celltype=\"selectbox\" data-m-required=\"true\" data-m-displayformat=\"[label]\" data-m-cdfield=\"code\" data-m-nmfield=\"codeNm\" data-m-itemset=\"[{&quot;code&quot;:&quot;Y&quot;,&quot;codeNm&quot;:&quot;사용&quot;},{&quot;code&quot;:&quot;N&quot;,&quot;codeNm&quot;:&quot;미사용&quot;}]\" class=\"tac\"></div>\n\t</div>\n</div>\n</body>\n</html>\n"};
out.PRESETS = {"COM_TITLE.html":"<!DOCTYPE html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"UTF-8\">\n<title>페이지 타이틀</title>\n<script>\n\n$p.fn_getTitleIcon = function(label) {\n\tvar map = [\n\t\t{ keys: ['매출','매입','수익','영업','판매','거래'],            icon: '💰' },\n\t\t{ keys: ['재고','창고','입출고','자재','출고','입고'],          icon: '📦' },\n\t\t{ keys: ['직원','사원','인사','채용','급여','조직'],            icon: '👥' },\n\t\t{ keys: ['거래처','고객','협력사','업체','파트너'],             icon: '🏢' },\n\t\t{ keys: ['발주','주문','구매','계약','견적'],                   icon: '📋' },\n\t\t{ keys: ['공지','게시판','알림','공고','뉴스'],                 icon: '📢' },\n\t\t{ keys: ['보고서','리포트','분석','통계','현황'],               icon: '📊' },\n\t\t{ keys: ['일정','스케줄','달력','캘린더','계획'],               icon: '📅' },\n\t\t{ keys: ['설정','환경','코드','공통','기준'],                   icon: '⚙️'  },\n\t\t{ keys: ['대시보드','모니터','요약','홈'],                      icon: '🖥️'  },\n\t\t{ keys: ['메뉴','권한','시스템','관리자'],                      icon: '🗂️'  },\n\t\t{ keys: ['파일','첨부','문서','양식'],                          icon: '📁' },\n\t\t{ keys: ['로그','이력','감사','기록'],                          icon: '🗒️'  },\n\t\t{ keys: ['배송','물류','운송','배달'],                          icon: '🚚' },\n\t\t{ keys: ['생산','제조','공정','설비'],                          icon: '🏭' },\n\t\t{ keys: ['품질','검사','불량','QC'],                            icon: '🔍' },\n\t\t{ keys: ['회원','사용자','계정','로그인'],                      icon: '👤' },\n\t\t{ keys: ['프로젝트','업무'],                                    icon: '💼' },\n\t];\n\tfor (var i = 0; i < map.length; i++) {\n\t\tfor (var j = 0; j < map[i].keys.length; j++) {\n\t\t\tif (label.indexOf(map[i].keys[j]) !== -1) return map[i].icon;\n\t\t}\n\t}\n\treturn '📄';\n};\n\n/* 메뉴 경로 탐색 — fn_menuBoot(js/allmenu.js)이 top.menuInfo 에 저장해 둔 메뉴 트리 전체에서\n   menuId 까지의 조상 경로(['시스템관리','메뉴관리', …])를 DFS 로 찾는다. 못 찾으면 null. */\n$p.fn_getMenuPath = function(menuId) {\n\tvar _found = null;\n\n\t(function walk(nodes, trail) {\n\t\tif (!nodes) return;\n\t\tfor (var i = 0; i < nodes.length && !_found; i++) {\n\t\t\tvar t = trail.concat(nodes[i].text);\n\t\t\tif (nodes[i].id === menuId) {\n\t\t\t\t_found = trail;\n\t\t\t\treturn;\n\t\t\t}\n\t\t\twalk(nodes[i].children, t);\n\t\t}\n\t})(top.menuInfo || [], []);\n\n\treturn _found;\n};\n\n$p.onpageload = function() {\n\tconst pFrame = $p.getParent();\n\tconst menuInfo = pFrame.getScope().getParameter();   // 부모(업무화면)가 열릴 때 받은 메뉴정보\n\t$p.psrc = pFrame.getAttribute('data-m-src');\n\tvar _label = $p.frame.getAttribute('data-m-label');\n\t// getParameter() 는 파라미터가 없어도 {} 를 준다 — \"객체 있냐\"가 아니라 \"값 있냐\"로 판정할 것\n\tif(!_label) _label = menuInfo.text || '';\n\tvar _menuId = menuInfo.id || '';\n\t//$p.get(\"comTitleIcon\").textContent = $p.fn_getTitleIcon(_label);\n\n\t/* 홈부터의 메뉴 경로(브레드크럼) — 타이틀바 맨 우측, 홈은 아이콘으로 표시(현재 메뉴 포함 전체 경로) */\n\tvar _path = _menuId ? $p.fn_getMenuPath(_menuId) : null;\n\tvar _esc = function(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };\n\t$p.get(\"comTitlePath\").innerHTML = _path\n\t\t? '<span class=\"page_title_home\" title=\"홈\"></span>' +\n\t\t  _path.map(function(t) { return '<span>› ' + _esc(t) + '</span>'; }).join('')\n\t\t: '';\n\n\t$p.get(\"comTitleId\").textContent   = _menuId ? '[' + _menuId + ']' : '';\n\t/* 제목은 좁은 폭에서 한 줄 + … 로 잘린다(moca.css .page_title_text) —\n\t   잘린 뒤에도 전체를 볼 수 있게 title 속성에 원문을 남긴다(PC 는 hover, 폰은 길게 누르기). */\n\t$p.get(\"comTitleText\").textContent = _label;\n\t$p.get(\"comTitleText\").title       = _label;\n\n\t/* 소스경로(PageInfo)·소스보기 버튼 — 둘 다 개발용이라 같은 스위치를 따른다.\n\t   mconfig.pageInfoBtn 'hide' 면 숨김(moca_config.js, 기본 'show').\n\t   ★ 소스보기만 남으면 운영에서 화면 HTML 이 그대로 열린다 — 반드시 함께 숨긴다. */\n\tif (typeof mconfig !== 'undefined' && String(mconfig.pageInfoBtn).toLowerCase() === 'hide') {\n\t\t$p.get(\"pageInfoBtn\").hide();\n\t\t$p.get(\"pageSourceBtn\").hide();\n\t}\n\t/* 도움말 팝업이 화면 안 설명 상자(.panel_hint)를 대신 보여준다 —\n\t   화면에서는 숨긴다(moca.css .page_hint_in_help .panel_hint, 2026-09-07 지시) */\n\tif ($p.fn_isPageInfoPopup()) pFrame.classList.add('page_hint_in_help');\n\tdocument.addEventListener('click', function() {\n\t\tvar _tip = $p.get(\"pageInfoTooltip\");\n\t\tif (_tip && _tip.isConnected)\n\t\t\t_tip.classList.remove('visible');\n\t});\n\t$p.get(\"pageInfoTooltip\").addEventListener('click', function(e) {\n\t\te.stopPropagation();\n\t});\n};\n/* SPA 화면 새로고침 — 이 타이틀을 포함한 업무화면 프레임을 같은 src·파라미터로 재로드 */\n$p.fn_refresh = function() {\n\tframe.reload($p.getParent());\n};\n/* 소스 보기 — 지금 보고 있는 화면의 HTML 을 그대로 뷰어로 연다(경로 버튼의 짝: 경로를 알려주는 것 →\n   내용을 열어 주는 것). 화면 파일은 same-origin 정적 파일이라 뷰어가 그대로 읽는다.\n   ★ 뷰어를 직접 고르지 않고 moca.$g.openFileViewer 에 맡긴다 — 확장자별 담당 뷰어 선택은\n     엔진 몫이고(.html 은 textviewer), 화면이 그 판단을 다시 쓰면 뷰어가 늘 때마다 같이 낡는다. */\n$p.fn_viewSource = function(e) {\n\tif (e) e.stopPropagation();\n\tif (!$p.psrc) { moca.$g.alert('이 화면의 소스 경로를 알 수 없습니다.'); return; }\n\tvar _name = String($p.psrc).split('?')[0].split('/').pop();\n\t/* false 는 \"확장자만으로 바이너리가 확실\"할 때뿐이다 — 화면 HTML 에서는 나올 수 없지만\n\t   조용히 아무 일도 안 일어나는 상태를 남기지 않기 위해 받아 둔다. */\n\tif (moca.$g.openFileViewer({ url: $p.psrc, name: _name }) === false)\n\t\tmoca.$g.alert('소스를 열 수 없습니다 — ' + _name);\n};\n\n/* ★ 소스경로 버튼 = 도움말 팝업 — **모든 화면의 표준**이다 (2026-09-08 지시).\n   가상트리·검색콤보 두 화면에서 시범한 뒤 전면 적용했다. 화면 안에 있던 설명 상자(.panel_hint)는\n   이 팝업 안으로 들어가고 화면에서는 감춰진다 — 업무 화면은 업무만 보여주고, 설명은 찾을 때 꺼내 본다.\n   ★ 화면 목록으로 관리하지 않는다. 목록은 새 화면이 생길 때마다 빠뜨리고, 탭 안에 실린 화면(frame)은\n     메뉴 정보가 없어 메뉴 기준으로도 잡히지 않는다(실측). 그래서 기본을 팝업으로 두고,\n     끄고 싶은 프로젝트만 mconfig.pageInfoPopup='false' 로 되돌린다(그때는 종전 툴팁). */\n$p.fn_isPageInfoPopup = function() {\n\ttry { if (typeof mconfig !== 'undefined' && String(mconfig.pageInfoPopup).toLowerCase() === 'false') return false; } catch (e) {}\n\treturn true;\n};\n$p.fn_openPageInfoPop = function() {\n\t/* 화면 안 설명 상자(.panel_hint)들의 마크업을 그대로 넘긴다 — 팝업이 sanitizeHtml 로 무해화해 그린다 */\n\tvar _pFrame = $p.getParent();\n\tvar _hints  = _pFrame ? Array.prototype.map.call(_pFrame.querySelectorAll('.panel_hint'), function(h) { return h.innerHTML; }) : [];\n\t$p.openPop({\n\t\turl:   '/system/demo/ui/com/POP_PAGEINFO.html',\n\t\t/* 제목은 「도움말」, 그 옆에 파일경로(지시 2026-09-07). 경로는 escape 해서 span 에 — popup 이 sanitizeHtml 로 받는다 */\n\t\ttitle: '도움말 <span class=\"pgi_title_path\">' + moca.$g.escapeHtml($p.psrc) + '</span>',\n\t\twidth: '520px',\n\t\tdata:  { src: $p.psrc, label: $p.get('comTitleText').textContent, menuId: $p.get('comTitleId').textContent.replace(/^\\[|\\]$/g, ''), hints: _hints }\n\t});\n};\n\n$p.fn_togglePageInfo = function(e) {\n\te.stopPropagation();\n\tif ($p.fn_isPageInfoPopup()) { $p.fn_openPageInfoPop(); return; }\n\tif ($p.get(\"pageInfoTooltip\").classList.contains('visible')) {\n\t\t$p.get(\"pageInfoTooltip\").classList.remove('visible');\n\t\treturn;\n\t}\n\t$p.get(\"pageInfoTooltip\").textContent = $p.psrc;\n\tvar rect = e.target.getBoundingClientRect();\n\t$p.get(\"pageInfoTooltip\").style.left = rect.left + 'px';\n\t$p.get(\"pageInfoTooltip\").style.top = (rect.bottom + 6) + 'px';\n\t$p.get(\"pageInfoTooltip\").classList.add('visible');\n};\n\n</script>\n</head>\n<body>\n\t<div class=\"page_info_tooltip\" id=\"pageInfoTooltip\"></div>\n\t<div class=\"page_title_bar\">\n\t\t<span class=\"page_title_icon\" id=\"comTitleIcon\"></span>\n\t\t<span class=\"page_title_id\" id=\"comTitleId\"></span>\n\t\t<span class=\"page_title_text\" id=\"comTitleText\"></span>\n\t\t<!-- 아이콘은 CSS mask 가 그린다(새로고침 버튼과 같은 방식) — <img> 를 두면 파일 안의 색이 그대로 나와\n\t\t     박스 안에서 홀로 회색으로 뜬다. 읽는 이름은 aria-label 이 맡는다. -->\n\t\t<button type=\"button\" id=\"pageInfoBtn\" class=\"page_info_btn\" title=\"소스 경로 보기\" aria-label=\"소스 경로 보기\" onclick=\"$p.fn_togglePageInfo(event)\"></button>\n\t\t<button type=\"button\" id=\"pageSourceBtn\" class=\"page_source_btn\" title=\"소스 보기\" aria-label=\"소스 보기\" onclick=\"$p.fn_viewSource(event)\"></button>\n\t\t<span class=\"page_title_path\" id=\"comTitlePath\"></span>\n\t\t<button type=\"button\" class=\"page_refresh_btn\" title=\"화면 새로고침\" onclick=\"$p.fn_refresh()\"></button>\n\t</div>\n</body>\n</html>\n","list-grid.preset.html":"<!-- @preset name=\"목록 그리드\" desc=\"본문 칸을 차지하는 목록. 툴바에 행추가·행삭제·접기. 컬럼은 data-m-col 자식으로 선언한다\" -->\n<div data-m-type=\"grid\" id=\"grd_main\" data-m-label=\"${label} 목록\"\n\tdata-m-toolbarbtnpc='{\"addrow\":\"true\",\"delrow\":\"true\",\"fold\":\"true\"}' data-m-toolbarbtnmobile='{\"fold\":\"true\"}'>\n\t<div data-m-col=\"${FIELD}\" data-m-width=\"120px\" data-m-label=\"${label}\" data-m-sortable=\"true\" data-m-filterable=\"true\" class=\"tal\"></div>\n</div>\n","search-form.preset.html":"<!-- @preset name=\"조회조건 폼\" desc=\"타이틀바 아래 조회조건. 입력 요소에 data-m-ref 를 주면 getRowJSON() 으로 한 번에 모인다. Enter 로 조회하려면 data-m-keymask=\\\"enterSearchEvt\\\"\" -->\n<div data-m-type=\"form\" data-m-variant=\"search\" id=\"fom_search\"\n\tdata-m-label=\"조회조건\" data-m-toolbarfold=\"true\">\n\t<div data-m-body=\"tbody\">\n\t\t<div data-m-row=\"tr\">\n\t\t\t<div data-m-cell=\"th\" class=\"tar\">${label}</div>\n\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t<div data-m-type=\"input\" id=\"ipt_sch${Field}\" data-m-ref=\"${FIELD}\" data-m-keymask=\"enterSearchEvt\" data-m-maxlength=\"100\"></div>\n\t\t\t</div>\n\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t<button data-m-type=\"button\" class=\"btn_search\" onclick=\"$p.fn_search()\">조회</button>\n\t\t\t</div>\n\t\t</div>\n\t</div>\n</div>\n","titlebar.preset.html":"<!-- @preset name=\"타이틀바\" desc=\"업무 화면 맨 위 한 줄 — 제목·메뉴 경로·화면 설명·소스보기를 그린다. 루트 레이아웃 상단 칸의 첫 줄에 둔다. 업무 화면 필수(팝업 POP_*·서브 프레임 제외)\" required=\"page\" -->\n<div data-m-type=\"frame\" id=\"frm_comTitle\" data-m-src=\"/system/demo/ui/presets/COM_TITLE.html\" data-m-label=\"${label}\"></div>\n"};
out.TEMPLATES = {"LIST.html":"<!DOCTYPE html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"UTF-8\">\n<title>[화면명]</title>\n<script>\n/* ═══════════════════════════════════════════════════════════════════════════\n   업무 화면 템플릿 「목록」 — 새 화면은 ui/templates/ 의 템플릿 중 하나를 복사해서 시작한다\n   (목록: LIST.html · 목록+상세: LIST_DETAIL.html). 골격은 ui/presets/ 의 프리셋(타이틀바·조회조건 폼·목록 그리드)을 조립한 것이다\n\n   ① 파일명 · <title> · frm_comTitle 의 data-m-label 을 화면명으로 바꾼다\n   ② 조회조건 · 목록 컬럼 · 저장 로직을 채운다 — 컴포넌트 속성은 moca_find / moca_component 로 확인한다\n   ③ 안 쓰는 블록(데이터 선언 · 저장)은 지운다. 골격(루트 레이아웃 · 타이틀바 frm_comTitle)은 지우지 않는다\n   ④ 모든 함수 · 변수는 $p. 아래에 둔다. 전역에 두면 같은 화면이 두 번 열릴 때 서로 덮어쓴다\n   ⑤ 저장하면 page-lint 가 자동 검사한다 — 오류가 오면 제안된 이름으로 고쳐 다시 저장한다\n   ═══════════════════════════════════════════════════════════════════════════ */\n$p.onpageload = function() {\n\t$p.fn_initPeriod();   /* 기간 조건이 없는 화면이면 $p.fn_search() 로 바꾸고 fn_initPeriod · fn_fitPeriod · 등록일 칸 · Period 쿼리를 지운다 */\n};\n\n/* ★ 조회 기간 기본값(프로젝트 규칙 8) — 오늘 기준 1년으로 첫 조회를 한다.\n   그 첫 조회가 0건이면 fn_fitPeriod 가 실제 데이터가 있는 기간(최대 1년)으로 다시 세팅해 한 번 더 조회한다 */\n$p.fn_initPeriod = function() {\n\tvar _to = moca.$g.date.getToday();\n\t$p.get('imc_schRegDate').setMultiCalendar({ from: moca.$g.date.addMonth(_to, -12), to: _to });\n\t$p.fn_search(true);\n};\n\n/* 실제 데이터가 있는 기간(최대 1년) — 매퍼 select[화면명]Period 가 그 표의 MIN_DT·MAX_DT(yyyyMMdd)를 준다.\n   to = MAX_DT, from = max(MIN_DT, MAX_DT - 12개월). 표가 비어 있으면(MAX_DT 없음) 기본값 그대로 둔다.\n   다시 세팅한 조회는 한 번만 한다 — fn_search() 에 true 를 넘기지 않으므로 또 0건이어도 여기로 돌아오지 않는다 */\n$p.fn_fitPeriod = function() {\n\tmoca.$t.exe({\n\t\turl: '/common/select.do',\n\t\tprogress: false,\n\t\tfooter: false,\n\t\tdata: { queryId: 'select[화면명]Period', body: {} },\n\t\tcallback: function(pRes) {\n\t\t\tvar _row = (pRes['select[화면명]Period'] || [])[0] || {};\n\t\t\tif (!_row.MAX_DT) return;\n\t\t\tvar _from = moca.$g.date.addMonth(_row.MAX_DT, -12);\n\t\t\tif (_row.MIN_DT && _row.MIN_DT > _from) _from = _row.MIN_DT;\n\t\t\t$p.get('imc_schRegDate').setMultiCalendar({ from: _from, to: _row.MAX_DT });\n\t\t\t$p.fn_search();\n\t\t}\n\t});\n};\n\n/* 조회 — 검색폼의 data-m-ref 필드를 getRowJSON() 으로 한 번에 모은다.\n   기간 달력은 data-m-ref=\"REG_DATE_FROM,REG_DATE_TO\" 라 두 키가 숫자만(yyyyMMdd) 함께 온다 — 내부 input 을 직접 읽지 않는다.\n   pFirst — 화면을 열 때의 첫 자동 조회. 이때만 0건이면 fn_fitPeriod 로 기간을 다시 잡는다(사람이 고른 기간은 덮지 않는다) */\n$p.fn_search = function(pFirst) {\n\tvar _body = $p.get('fom_search').getRowJSON();\n\tif (!_body.REG_DATE_FROM || !_body.REG_DATE_TO) { moca.$g.alert('조회 기간을 입력하세요.'); return; }\n\tmoca.$t.exe({\n\t\turl: '/common/select.do',\n\t\tdata: {\n\t\t\tqueryId: 'select[화면명]List',\n\t\t\tbody: _body\n\t\t},\n\t\tcallback: function(pRes) {\n\t\t\tvar _list = pRes['select[화면명]List'] || [];\n\t\t\t$p.get('grd_main').drawGrid(_list);\n\t\t\tif (pFirst === true && !_list.length) $p.fn_fitPeriod();   /* 빈 목록을 먼저 그린다 — 표가 비어 재세팅을 못 해도 화면은 0건으로 그려진다 */\n\t\t}\n\t});\n};\n\n/* 저장 — 그리드가 이미 아는 변경분(C/U/D 행)만 보낸다. 저장이 없는 화면이면 이 함수와 툴바 버튼을 지운다 */\n$p.fn_save = function() {\n\tvar _rows = $p.get('grd_main').getModifiedJSON();\n\tif (!_rows.length) { moca.$g.alert('변경된 내용이 없습니다.'); return; }\n\tmoca.$t.exe({\n\t\turl: '/common/save.do',\n\t\tdata: {\n\t\t\tqueryId: 'save[화면명]',\n\t\t\tlist: _rows\n\t\t},\n\t\tcallback: function() {\n\t\t\t$p.fn_search();\n\t\t}\n\t});\n};\n</script>\n<body>\n\n<!-- ★ 데이터 선언(데이터셋 · 트랜잭션)을 쓰는 화면이면 여기, 루트 레이아웃 **밖**에 둔다.\n     레이아웃은 직계 자식을 칸으로 세므로 안에 끼우면 뒤 칸의 비율이 밀린다. 안 쓰면 이 주석째 지운다.\n<div data-m-type=\"dataset\" id=\"ds_main\">\n\t<div data-m-col=\"ID\"   data-m-label=\"아이디\"></div>\n\t<div data-m-col=\"NAME\" data-m-label=\"이름\"></div>\n</div>\n-->\n\n<!-- 골격: 상단(내용 높이) / 본문(남는 높이 전부). 골격은 레이아웃 컴포넌트로만 짠다 -->\n<div data-m-type=\"layout\" data-m-layout=\"vfit:auto\" data-m-layout-part=\"root\">\n\n\t<!-- 상단(1): 타이틀바(프리셋 titlebar — 필수) + 조회조건 폼(프리셋 search-form) -->\n\t<div data-m-layout-part=\"1\">\n\t\t<div data-m-type=\"frame\" id=\"frm_comTitle\" data-m-src=\"/system/demo/ui/presets/COM_TITLE.html\" data-m-label=\"[화면명]\"></div>\n\t\t<!-- ★ 조회조건 간격 표준: th·td 에 style·class 를 주지 않는다(page-lint 오류). 라벨→입력 10px·세트 사이 20px·라벨 상자 = 글자 폭은\n\t\t     moca.css 토큰이 정하고, moca.css 를 쓰는 모든 화면이 같다. 입력 폭은 컴포넌트 기본값(140px)을 그대로 둔다. -->\n\t\t<div data-m-type=\"form\" data-m-variant=\"search\" id=\"fom_search\"\n\t\t\tdata-m-label=\"조회조건\" data-m-toolbarfold=\"true\">\n\t\t\t<div data-m-body=\"tbody\">\n\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">이름</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<div data-m-type=\"input\" id=\"ipt_schName\" data-m-ref=\"NAME\" data-m-keymask=\"enterSearchEvt\" data-m-maxlength=\"100\"></div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<!-- 등록일 기간 — 기본값은 fn_initPeriod 가 오늘 기준 1년으로 채우고, 첫 조회가 0건이면 실제 데이터 기간(최대 1년)으로 다시 잡는다(프로젝트 규칙 8). 기간 조건이 없는 화면이면 이 th/td 를 지운다 -->\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">등록일</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<div data-m-type=\"inputMultiCalendar\" id=\"imc_schRegDate\" class=\"fl\" style=\"width:auto\" data-m-displayformat=\"####-##-##\" data-m-ref=\"REG_DATE_FROM,REG_DATE_TO\"></div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<button data-m-type=\"button\" class=\"btn_search\" onclick=\"$p.fn_search()\">조회</button>\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t</div>\n\t</div>\n\n\t<!-- 본문(2): 목록 그리드(프리셋 list-grid). 목록 + 상세가 필요하면 LIST_DETAIL.html 템플릿을 쓴다.\n\t     ★ 조회 전용 화면(저장 없음)이면 툴바의 addrow·delrow 를 지운다 → 행상태·삭제선택 컬럼은 엔진이 편집 그리드에만 자동으로 붙이므로 함께 사라진다 -->\n\t<div data-m-layout-part=\"2\" data-m-type=\"grid\" id=\"grd_main\" data-m-label=\"[화면명] 목록\"\n\t\tdata-m-toolbarbtnpc='{\"addrow\":\"true\",\"delrow\":\"true\",\"fold\":\"true\"}' data-m-toolbarbtnmobile='{\"fold\":\"true\"}'>\n\t\t<div data-m-col=\"ID\"   data-m-width=\"120px\" data-m-label=\"아이디\" data-m-sortable=\"true\" class=\"tal\"></div>\n\t\t<div data-m-col=\"NAME\"                       data-m-label=\"이름\"   data-m-sortable=\"true\" data-m-filterable=\"true\" class=\"tal\"></div>\n\t</div>\n\n</div>\n</body>\n</html>\n","LIST_DETAIL.html":"<!DOCTYPE html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"UTF-8\">\n<title>[화면명]</title>\n<script>\n/* ═══════════════════════════════════════════════════════════════════════════\n   업무 화면 템플릿 「목록+상세」 — 새 화면은 ui/templates/ 의 템플릿 중 하나를 복사해서 시작한다\n   (목록: LIST.html · 목록+상세: LIST_DETAIL.html). 골격은 ui/presets/ 의 프리셋(타이틀바·조회조건 폼·목록 그리드)을 조립한 것이다\n\n   ① 파일명 · <title> · frm_comTitle 의 data-m-label 을 화면명으로 바꾼다\n   ② 조회조건 · 목록 컬럼 · 저장 로직을 채운다 — 컴포넌트 속성은 moca_find / moca_component 로 확인한다\n   ③ 안 쓰는 블록(데이터 선언 · 저장)은 지운다. 골격(루트 레이아웃 · 타이틀바 frm_comTitle)은 지우지 않는다\n   ④ 모든 함수 · 변수는 $p. 아래에 둔다. 전역에 두면 같은 화면이 두 번 열릴 때 서로 덮어쓴다\n   ⑤ 저장하면 page-lint 가 자동 검사한다 — 오류가 오면 제안된 이름으로 고쳐 다시 저장한다\n   ═══════════════════════════════════════════════════════════════════════════ */\n$p.onpageload = function() {\n\t$p.fn_initPeriod();   /* 기간 조건이 없는 화면이면 $p.fn_search() 로 바꾸고 fn_initPeriod · fn_fitPeriod · 등록일 칸 · Period 쿼리를 지운다 */\n};\n\n/* ★ 조회 기간 기본값(프로젝트 규칙 8) — 오늘 기준 1년으로 첫 조회를 한다.\n   그 첫 조회가 0건이면 fn_fitPeriod 가 실제 데이터가 있는 기간(최대 1년)으로 다시 세팅해 한 번 더 조회한다 */\n$p.fn_initPeriod = function() {\n\tvar _to = moca.$g.date.getToday();\n\t$p.get('imc_schRegDate').setMultiCalendar({ from: moca.$g.date.addMonth(_to, -12), to: _to });\n\t$p.fn_search(true);\n};\n\n/* 실제 데이터가 있는 기간(최대 1년) — 매퍼 select[화면명]Period 가 그 표의 MIN_DT·MAX_DT(yyyyMMdd)를 준다.\n   to = MAX_DT, from = max(MIN_DT, MAX_DT - 12개월). 표가 비어 있으면(MAX_DT 없음) 기본값 그대로 둔다.\n   다시 세팅한 조회는 한 번만 한다 — fn_search() 에 true 를 넘기지 않으므로 또 0건이어도 여기로 돌아오지 않는다 */\n$p.fn_fitPeriod = function() {\n\tmoca.$t.exe({\n\t\turl: '/common/select.do',\n\t\tprogress: false,\n\t\tfooter: false,\n\t\tdata: { queryId: 'select[화면명]Period', body: {} },\n\t\tcallback: function(pRes) {\n\t\t\tvar _row = (pRes['select[화면명]Period'] || [])[0] || {};\n\t\t\tif (!_row.MAX_DT) return;\n\t\t\tvar _from = moca.$g.date.addMonth(_row.MAX_DT, -12);\n\t\t\tif (_row.MIN_DT && _row.MIN_DT > _from) _from = _row.MIN_DT;\n\t\t\t$p.get('imc_schRegDate').setMultiCalendar({ from: _from, to: _row.MAX_DT });\n\t\t\t$p.fn_search();\n\t\t}\n\t});\n};\n\n/* 조회 — 검색폼의 data-m-ref 필드를 getRowJSON() 으로 한 번에 모은다.\n   기간 달력은 data-m-ref=\"REG_DATE_FROM,REG_DATE_TO\" 라 두 키가 숫자만(yyyyMMdd) 함께 온다 — 내부 input 을 직접 읽지 않는다.\n   pFirst — 화면을 열 때의 첫 자동 조회. 이때만 0건이면 fn_fitPeriod 로 기간을 다시 잡는다(사람이 고른 기간은 덮지 않는다) */\n$p.fn_search = function(pFirst) {\n\tvar _body = $p.get('fom_search').getRowJSON();\n\tif (!_body.REG_DATE_FROM || !_body.REG_DATE_TO) { moca.$g.alert('조회 기간을 입력하세요.'); return; }\n\tmoca.$t.exe({\n\t\turl: '/common/select.do',\n\t\tdata: {\n\t\t\tqueryId: 'select[화면명]List',\n\t\t\tbody: _body\n\t\t},\n\t\tcallback: function(pRes) {\n\t\t\tvar _list = pRes['select[화면명]List'] || [];\n\t\t\t$p.get('grd_main').drawGrid(_list);\n\t\t\tif (pFirst === true && !_list.length) $p.fn_fitPeriod();   /* 빈 목록을 먼저 그린다 — 표가 비어 재세팅을 못 해도 화면은 0건으로 그려진다 */\n\t\t}\n\t});\n};\n\n/* 저장 — 그리드가 이미 아는 변경분(C/U/D 행)만 보낸다. 저장이 없는 화면이면 이 함수와 툴바 버튼을 지운다 */\n$p.fn_save = function() {\n\tvar _rows = $p.get('grd_main').getModifiedJSON();\n\tif (!_rows.length) { moca.$g.alert('변경된 내용이 없습니다.'); return; }\n\tmoca.$t.exe({\n\t\turl: '/common/save.do',\n\t\tdata: {\n\t\t\tqueryId: 'save[화면명]',\n\t\t\tlist: _rows\n\t\t},\n\t\tcallback: function() {\n\t\t\t$p.fn_search();\n\t\t}\n\t});\n};\n</script>\n<body>\n\n<!-- ★ 데이터 선언(데이터셋 · 트랜잭션)을 쓰는 화면이면 여기, 루트 레이아웃 **밖**에 둔다.\n     레이아웃은 직계 자식을 칸으로 세므로 안에 끼우면 뒤 칸의 비율이 밀린다. 안 쓰면 이 주석째 지운다.\n<div data-m-type=\"dataset\" id=\"ds_main\">\n\t<div data-m-col=\"ID\"   data-m-label=\"아이디\"></div>\n\t<div data-m-col=\"NAME\" data-m-label=\"이름\"></div>\n</div>\n-->\n\n<!-- 골격: 상단(내용 높이) / 본문(남는 높이 전부). 골격은 레이아웃 컴포넌트로만 짠다 -->\n<div data-m-type=\"layout\" data-m-layout=\"vfit:auto\" data-m-layout-part=\"root\">\n\n\t<!-- 상단(1): 타이틀바(프리셋 titlebar — 필수) + 조회조건 폼(프리셋 search-form) -->\n\t<div data-m-layout-part=\"1\">\n\t\t<div data-m-type=\"frame\" id=\"frm_comTitle\" data-m-src=\"/system/demo/ui/presets/COM_TITLE.html\" data-m-label=\"[화면명]\"></div>\n\t\t<!-- ★ 조회조건 간격 표준: th·td 에 style·class 를 주지 않는다(page-lint 오류). 라벨→입력 10px·세트 사이 20px·라벨 상자 = 글자 폭은\n\t\t     moca.css 토큰이 정하고, moca.css 를 쓰는 모든 화면이 같다. 입력 폭은 컴포넌트 기본값(140px)을 그대로 둔다. -->\n\t\t<div data-m-type=\"form\" data-m-variant=\"search\" id=\"fom_search\"\n\t\t\tdata-m-label=\"조회조건\" data-m-toolbarfold=\"true\">\n\t\t\t<div data-m-body=\"tbody\">\n\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">이름</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<div data-m-type=\"input\" id=\"ipt_schName\" data-m-ref=\"NAME\" data-m-keymask=\"enterSearchEvt\" data-m-maxlength=\"100\"></div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<!-- 등록일 기간 — 기본값은 fn_initPeriod 가 오늘 기준 1년으로 채우고, 첫 조회가 0건이면 실제 데이터 기간(최대 1년)으로 다시 잡는다(프로젝트 규칙 8). 기간 조건이 없는 화면이면 이 th/td 를 지운다 -->\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">등록일</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<div data-m-type=\"inputMultiCalendar\" id=\"imc_schRegDate\" class=\"fl\" style=\"width:auto\" data-m-displayformat=\"####-##-##\" data-m-ref=\"REG_DATE_FROM,REG_DATE_TO\"></div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div data-m-cell=\"td\">\n\t\t\t\t\t\t<button data-m-type=\"button\" class=\"btn_search\" onclick=\"$p.fn_search()\">조회</button>\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t</div>\n\t</div>\n\n\t<!-- 본문(2): 좌 목록(프리셋 list-grid) / 우 상세 폼. 좁은 화면에서는 상세가 팝업으로 전환된다(data-m-mobileview=\"pop\").\n\t     상세 폼이 refgrid 로 그리드를 가리키므로 편집 그리드다 — 행상태·삭제선택 컬럼은 엔진이 자동으로 붙인다(조회 전용이면 LIST.html 을 쓴다) -->\n\t<div data-m-layout-part=\"2\" data-m-type=\"layout\" data-m-layout=\"h6:4\">\n\t\t<div data-m-layout-part=\"2.1\" data-m-type=\"grid\" id=\"grd_main\" data-m-label=\"[화면명] 목록\" data-m-autoselectfirst=\"true\"\n\t\t\tdata-m-toolbarbtnpc='{\"addrow\":\"true\",\"delrow\":\"true\",\"fold\":\"true\"}' data-m-toolbarbtnmobile='{\"fold\":\"true\"}'>\n\t\t\t<div data-m-col=\"ID\"   data-m-width=\"120px\" data-m-label=\"아이디\" data-m-sortable=\"true\" class=\"tal\"></div>\n\t\t\t<div data-m-col=\"NAME\"                       data-m-label=\"이름\"   data-m-sortable=\"true\" data-m-filterable=\"true\" class=\"tal\"></div>\n\t\t</div>\n\t\t<div data-m-layout-part=\"2.2\" data-m-type=\"form\" data-m-variant=\"form\" id=\"fom_detail\" data-m-label=\"상세\" data-m-refgrid=\"grd_main\" data-m-mobileview=\"pop\">\n\t\t\t<div data-m-body=\"tbody\">\n\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">아이디</div>\n\t\t\t\t\t<div data-m-cell=\"td\"><div data-m-type=\"input\" id=\"ipt_id\" data-m-ref=\"ID\" data-m-required=\"true\"></div></div>\n\t\t\t\t</div>\n\t\t\t\t<div data-m-row=\"tr\">\n\t\t\t\t\t<div data-m-cell=\"th\" class=\"tar\">이름</div>\n\t\t\t\t\t<div data-m-cell=\"td\"><div data-m-type=\"input\" id=\"ipt_name\" data-m-ref=\"NAME\" data-m-required=\"true\"></div></div>\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t</div>\n\t</div>\n\n</div>\n</body>\n</html>\n"};
out.BUNDLE_HASH = "682218e0f95dc4e9";
global.MocaStudioModules = out;
})(typeof window !== "undefined" ? window : globalThis);
