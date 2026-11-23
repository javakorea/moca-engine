/*
 * excelviewer — SheetJS(Apache-2.0)로 엑셀을 읽어 **뷰어 전용 경량 그리드(viewgrid)로** 보여주는 컴포넌트
 * --------------------------------------------------------------------------
 * 위치: vendor/moca/plugins/ — 써드파티 래퍼는 엔진 코어(js/)와 분리해 여기 둔다(§26-2).
 * 벤더 본체: vendor/sheetjs_0.20.3/xlsx.full.min.js
 * --------------------------------------------------------------------------
 * <div data-m-type="excelviewer" id="xlv_main" data-m-src="/files/매출집계.xlsx"></div>
 *
 * - ★ 설계의 핵심: **SheetJS 에는 파싱만 시키고 화면은 우리 그리드가 그린다.**
 *   남의 스프레드시트 UI 를 통째로 들여오지 않으므로 정렬·필터·테마가 전부 우리 것 그대로다.
 *   그리드는 업무용 grid.js 가 아니라 **뷰어 전용 경량 viewgrid.js** 다(2026-08-28 전환 —
 *   읽기 전용 뷰어에 편집·행상태·툴바가 필요 없고, AnyView 단품에 업무 그리드가 실리지 않게).
 *   컬럼 선언 마크업(<div data-m-col>)과 rows 계약(원본값 + __d 표시문자열)은 종전과 동일하다.
 *
 * - 시트가 여러 장이면 아래에 시트 탭이 생긴다(엑셀과 같은 자리).
 *
 * - 값 서식은 SheetJS 가 적용한 표시 문자열을 쓴다(raw:false) — 날짜·통화·백분율이
 *   엑셀에서 보이던 대로 나온다. 수식은 **계산 결과**가 나온다(엑셀이 저장해 둔 값).
 *
 * - 못 하는 것(솔직히 적어 둔다): 차트·도형·이미지·조건부서식·셀 병합·틀고정.
 *   "표 데이터를 확인"하는 뷰어이지 엑셀 재현기가 아니다.
 *
 * 속성: data-m-src(xlsx/xls/csv URL) · data-m-header("true" 기본 — 첫 행을 컬럼 제목으로)
 *       data-m-sheet(처음 열 시트 이름 또는 0부터의 번호) · data-m-sheettab("false" 면 시트 탭 숨김)
 *       data-m-maxrows(그리드에 그릴 최대 행 수, 기본 10000)
 * 이벤트: data-m-onloaded(로드 완료: fn(comp, {sheets, sheet, rows, cols}))
 *         data-m-onsheetchange(시트 전환: fn(comp, sheetName)) · data-m-onerror(실패: fn(comp, error))
 * 메서드: load(url)/setValue(url)/getValue(), loadFile(File), reload(), clear()
 *         getSheetNames()/getSheet()/setSheet(nameOrIndex), getRows()/getColumns()
 *         getGrid()(내부 MOCA 그리드 인스턴스 — 정렬·필터·엑셀다운로드 등 그리드 API 그대로)
 *         getWorkbook()(SheetJS 워크북 — 제품 API 직접), download(), destroy()
 */
const excelviewerProto = {

	_vendorRoot() { return mconfig.vendorHome + '/sheetjs_0.20.3'; },

	_renderExcelviewer() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		this._wb      = null;    // SheetJS 워크북
		this._grid    = null;    // 내부 MOCA 그리드 인스턴스
		this._sheet   = '';      // 현재 시트명
		this._rows    = [];      // 현재 시트의 행 데이터(그리드에 넣은 것)
		this._cols    = [];      // 현재 시트의 컬럼 정의 [{id, label, width}]
		this._url     = moca.$g.nul(o.getAttribute('data-m-src')) || '';
		this._name    = moca.$g.nul(o.getAttribute('data-m-name')) || '';   // 파일명 — 내려받기용(프록시 …do?name=파일 · blob URL 은 경로 끝이 이름이 아니다)
		this._header  = moca.$g.nul(o.getAttribute('data-m-header')) !== 'false';
		this._maxRows = parseInt(moca.$g.nul(o.getAttribute('data-m-maxrows')) || '10000', 10) || 10000;

		if (!o.classList.contains('moca_excelviewer')) o.classList.add('moca_excelviewer');
		this._ensureStyle();
		this._buildDom();

		if (this._url) this.load(this._url);
		else this._msg('표시할 파일이 없습니다.');
	},

	_ensureStyle() {
		var href = mconfig.mocaHome + '/css/excelviewer.css';
		if (document.querySelector('link[href="' + href + '"]')) return;
		var l = document.createElement('link');
		l.rel = 'stylesheet';
		l.href = href;
		document.head.appendChild(l);
	},

	_buildDom() {
		var self = this;
		/* ★ 이 뷰어에는 자체 툴바를 두지 않는다 — 표를 **MOCA 그리드**가 그리고,
		   그리드가 이미 자기 툴바(건수·엑셀 내려받기·전체화면)를 갖고 있다.
		   위에 한 줄을 더 얹으면 같은 자리에 막대가 두 개 겹쳐 보인다(폰 지적, 2026-08-27).
		   도움말·원본 내려받기는 showHelp()·download() API 로 남아 화면이 부를 수 있다. */
		this.el.innerHTML =
			  '<div class="moca_xlv_grid"></div>'
			+ '<div class="moca_xlv_tabs"></div>'
			+ '<div class="moca_xlv_msg"></div>';
		this._tb = null;
		this._gridBox = this.el.querySelector('.moca_xlv_grid');
		this._tabsBox = this.el.querySelector('.moca_xlv_tabs');
		this._msgBox  = this.el.querySelector('.moca_xlv_msg');

		this._tabsBox.addEventListener('click', function (e) {
			var b = e.target.closest('button[data-sheet]');
			if (b) self.setSheet(b.getAttribute('data-sheet'));
		});
	},

	_msg(_text, _isError) {
		this._msgBox.textContent = _text || '';
		this._msgBox.className = 'moca_xlv_msg' + (_isError ? ' is_error' : '');
		this._msgBox.style.display = _text ? '' : 'none';
	},

	/* ── 로드 ─────────────────────────────────────────────────────── */

	/** URL 에서 엑셀을 읽는다. */
	async load(_url) {
		if (!_url) { this.clear(); return; }
		this._url = _url;
		this._msg('파일을 불러오는 중입니다…');
		try {
			var res = await fetch(_url);
			if (!res.ok) throw new Error('HTTP ' + res.status);
			this._readBuffer(await res.arrayBuffer());
		} catch (err) {
			console.error('[excelviewer] 로드 실패', err);
			this._msg('파일을 불러오지 못했습니다. (' + (err && err.message ? err.message : err) + ')', true);
			this._fire('data-m-onerror', err);
		}
	},

	/** 사용자가 고른 File 객체(input[type=file]·드래그앤드롭)를 그대로 연다 — 서버 업로드 없이. */
	async loadFile(_file) {
		if (!_file) return;
		this._url = '';
		this._msg('파일을 읽는 중입니다…');
		try {
			this._readBuffer(await _file.arrayBuffer());
		} catch (err) {
			console.error('[excelviewer] 파일 읽기 실패', err);
			this._msg('파일을 읽지 못했습니다. (' + (err && err.message ? err.message : err) + ')', true);
			this._fire('data-m-onerror', err);
		}
	},

	reload() { if (this._url) this.load(this._url); },

	_readBuffer(_buf) {
		if (typeof XLSX === 'undefined') {
			console.error('[excelviewer] SheetJS 미로드 — 벤더 스크립트 로드 순서 확인');
			this._msg('엑셀 파서를 불러오지 못했습니다.', true);
			return;
		}
		this._wb = XLSX.read(_buf, { type: 'array', cellDates: true });
		var names = this._wb.SheetNames || [];
		if (!names.length) { this._msg('시트가 없습니다.', true); return; }

		var want = moca.$g.nul(this.el.getAttribute('data-m-sheet'));
		var first = names[0];
		if (want != null) {
			if (names.indexOf(want) > -1) first = want;
			else if (names[parseInt(want, 10)]) first = names[parseInt(want, 10)];
		}
		this._renderTabs();
		this.setSheet(first, true);
		this._fire('data-m-onloaded', {
			sheets: names.slice(), sheet: this._sheet,
			rows: this._rows.length, cols: this._cols.length,
		});
	},

	_renderTabs() {
		var show = moca.$g.nul(this.el.getAttribute('data-m-sheettab')) !== 'false';
		var names = this._wb ? (this._wb.SheetNames || []) : [];
		if (!show || names.length < 2) { this._tabsBox.style.display = 'none'; return; }
		this._tabsBox.style.display = '';
		var self = this;
		this._tabsBox.innerHTML = names.map(function (n) {
			return '<button type="button" data-sheet="' + moca.$g.escapeAttr(n) + '"'
			     + (n === self._sheet ? ' class="is_on"' : '') + '>' + moca.$g.escapeHtml(n) + '</button>';
		}).join('');
	},

	/* ── 시트 → 그리드 ───────────────────────────────────────────── */

	/** 시트 전환(이름 또는 0부터의 번호). */
	setSheet(_name, _silent) {
		if (!this._wb) return;
		var names = this._wb.SheetNames || [];
		var name = (names.indexOf(_name) > -1) ? _name : names[parseInt(_name, 10)];
		if (!name) return;
		this._sheet = name;

		var ws = this._wb.Sheets[name];
		/* 같은 시트를 두 벌로 읽는다 — 표시와 정렬이 서로 다른 값을 필요로 하기 때문이다.
		     raw:false → 엑셀에서 보이던 문자열("18,900원" · "60.0%" · "2026-07-01")  = 표시용
		     raw:true  → 원본 값(숫자·Date)                                          = 정렬·필터용
		   표시 문자열만 넣으면 금액이 사전식으로 정렬돼 "1,029,000" 이 "890,000" 보다 앞에 온다(실제로 겪었다). */
		var aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: false });
		var raw = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true,  defval: '', blankrows: false });

		if (!aoa.length) {
			this._cols = []; this._rows = [];
			this._gridBox.innerHTML = '';
			this._msg('빈 시트입니다.');
			this._renderTabs();
			return;
		}

		// 컬럼 정의 — 첫 행을 제목으로 쓸지(data-m-header) 여부로 갈린다
		var width = ws['!cols'] || [];
		var headRow = this._header ? aoa[0] : null;
		var colCount = aoa.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
		this._cols = [];
		for (var c = 0; c < colCount; c++) {
			var label = headRow && headRow[c] != null && String(headRow[c]).trim() !== ''
				? String(headRow[c]) : XLSX.utils.encode_col(c);
			var wch = width[c] && width[c].wch;
			this._cols.push({
				id   : 'C' + c,                                  // 컬럼 id 는 위치 고정(제목이 중복돼도 안전)
				label: label,
				width: wch ? Math.max(60, Math.round(wch * 8) + 14) + 'px' : '',
			});
		}

		/* 행 데이터 — 컬럼 id 에는 **정렬용 원본 값**, "<컬럼id>__d" 에는 **표시용 문자열**을 함께 싣는다.
		   표시는 data-m-displayfunction 이 __d 를 꺼내 쓴다(아래 mocaExcelViewerFormat).
		   __d 는 컬럼으로 선언하지 않았으므로 화면에도 엑셀 다운로드에도 나오지 않는다. */
		var start = this._header ? 1 : 0;
		var over = false;
		this._rows = [];
		this._numericCol = {};
		for (var r = start; r < aoa.length; r++) {
			if (this._rows.length >= this._maxRows) { over = true; break; }
			var src = aoa[r], rawSrc = raw[r] || [], row = {};
			for (var i = 0; i < this._cols.length; i++) {
				var id = this._cols[i].id;
				var shown = src[i];
				var value = rawSrc[i];
				if (value instanceof Date) {
					// 날짜는 정렬이 되도록 사전식=시간순인 문자열로 (표시는 엑셀 서식 그대로 나간다)
					value = value.toISOString().slice(0, 19).replace('T', ' ');
				} else if (typeof value === 'number') {
					this._numericCol[id] = true;
				} else if (value == null) {
					value = '';
				}
				row[id] = value;
				row[id + '__d'] = (shown == null) ? '' : String(shown);
			}
			this._rows.push(row);
		}

		this._buildGrid();
		this._msg(over ? '행이 많아 앞의 ' + this._maxRows.toLocaleString() + '행만 표시합니다.' : '');
		this._renderTabs();
		if (!_silent) this._fire('data-m-onsheetchange', name);
	},

	/* 그리드를 새로 만든다 — 컬럼이 시트마다 다르므로 재사용하지 않고 다시 짓는다.
	   §70 컬럼 단축 선언으로 만들면 col/th/td 3중 선언을 엔진이 전개해 준다. */
	_buildGrid() {
		if (this._grid && typeof this._grid.destroy === 'function') {
			try { this._grid.destroy(); } catch (e) {}
		}
		this._grid = null;
		this._gridBox.innerHTML = '';

		if (typeof ViewGrid === 'undefined') {
			console.error('[excelviewer] viewgrid.js 미로드 — _componentSrc 의존 배열 확인');
			return;
		}
		var gid = (this.el.id || 'xlv') + '__grd';
		var self = this;
		var cols = this._cols.map(function (c) {
			return '<div data-m-col="' + moca.$g.escapeAttr(c.id) + '"'
			     + (c.width ? ' data-m-width="' + c.width + '"' : '')
			     + ' data-m-label="' + moca.$g.escapeAttr(c.label) + '"'
			     + ' data-m-sortable="true" data-m-filterable="true"'
			     + ' data-m-displayfunction="mocaExcelViewerFormat"'
			     + ' class="' + (self._numericCol[c.id] ? 'tar' : 'tal') + '"></div>';   // 숫자 컬럼은 오른쪽 정렬(엑셀 관례)
		}).join('');

		var div = document.createElement('div');
		div.id = gid;
		/* 뷰어 전용 경량 그리드(viewgrid.js) — 읽기 전용 표시·정렬·필터만 필요해서 업무용 grid.js 를
		   쓰지 않는다(2026-08-28 전환 — AnyView 단품에 업무 그리드가 실려 나가는 것도 함께 차단).
		   ViewGrid 는 인라인 핸들러가 없어 구 data-m-scopeId 상속 핵도 필요 없어졌다. */
		div.innerHTML = cols;
		this._gridBox.appendChild(div);

		this._grid = new ViewGrid(div);
		this._grid.drawGrid(this._rows.slice());

		/* ★ 그리드가 **크기 0인 순간** 그려지면 화면이 비어 보인다.
		   탭·팝업 안에서는 레이아웃이 한 박자 늦게 정해지는데, 그리드는 그 시점의 높이로
		   "몇 줄을 그릴지" 계산하므로 0줄을 그리고 만다. 손으로 한 번 쓸어야 그제야 행이 나타났다
		   (폰 지적, 2026-08-27 — "처음엔 흰 화면, 스와이프하면 갑자기 데이터가 보임").
		   그래서 ① 레이아웃이 확정되는 다음 프레임에 한 번, ② 이후 칸 크기가 바뀔 때마다 다시 그린다. */
		var self = this;
		var redraw = function () { try { if (self._grid) self._grid.redrawGrid(); } catch (e) {} };
		requestAnimationFrame(redraw);
		if (window.ResizeObserver) {
			if (this._gro) this._gro.disconnect();
			this._gro = new ResizeObserver(function () {
				if (self._gridBox.clientHeight <= 0) return;          // 아직 자리가 없다 — 다음 신호를 기다린다
				if (self._groTimer) clearTimeout(self._groTimer);
				self._groTimer = setTimeout(redraw, 80);
			});
			this._gro.observe(this._gridBox);
		}
	},

	_fire(_attr, _arg) {
		var fn = moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute(_attr)));
		if (fn) { try { fn(this, _arg); } catch (e) { console.error('[excelviewer] ' + _attr + ' 콜백 오류', e); } }
	},

	/* ── 공개 API ─────────────────────────────────────────────────── */

	/** 값 = 파일 URL. */
	setValue(_url) { this.load(_url); },
	getValue()     { return this._url; },
	setData(_url)  { this.load(_url); },
	getData()      { return this._url; },

	/** 시트 이름 목록. */
	getSheetNames() { return this._wb ? (this._wb.SheetNames || []).slice() : []; },
	/** 현재 시트 이름. */
	getSheet()      { return this._sheet; },
	/** 현재 시트의 행 데이터(컬럼 id 키). */
	getRows()       { return this._rows.slice(); },
	/** 현재 시트의 컬럼 정의 [{id,label,width}]. */
	getColumns()    { return this._cols.slice(); },

	/** 내부 뷰어 그리드(ViewGrid) 인스턴스 — drawGrid/redrawGrid/list 등 읽기 전용 API. */
	getGrid()     { return this._grid; },
	/** SheetJS 워크북(제품 API 직접 사용 진입점). */
	getWorkbook() { return this._wb; },

	/** 원본 파일을 내려받는다(URL 로 연 경우). */
	download() {
		/* 파일명은 엔진 공통 규칙으로 정한다 — 프록시 URL(…do?name=파일)은 경로 끝이 이름이 아니다(moca.$g.downloadName) */
		moca.$g.downloadFile(this._url, this._name, 'book.xlsx');
	},

	/** 내용을 비운다. */
	clear() {
		if (this._grid && typeof this._grid.destroy === 'function') { try { this._grid.destroy(); } catch (e) {} }
		this._grid = null; this._wb = null; this._rows = []; this._cols = []; this._sheet = ''; this._url = '';
		this._gridBox.innerHTML = '';
		this._tabsBox.innerHTML = '';
		this._msg('표시할 파일이 없습니다.');
	},

	/* 도움말 — 화면이 data-m-help 로 준 설명을 모달로 띄운다(pdfviewer 와 같은 규약, §79).
	     '#요소id' 면 그 요소의 innerHTML 을, 아니면 값 자체를 내용으로 쓴다.
	   화면이 안 주면 뷰어가 자기 조작법을 설명한다 — 폰에서는 옆 설명 패널이 접히므로 이게 유일한 안내다. */
	_helpHtml() {
		var own = this._helpOwn();
		var v = moca.$g.nul(this.el.getAttribute('data-m-help'));
		if (!v) return own;
		var s = '';
		if (v.charAt(0) === '#') { var el = document.getElementById(v.slice(1)); if (el) s = el.innerHTML; }
		else s = v;
		/* 화면 설명이 있어도 조작법은 늘 뒤에 붙인다 — 폰에서는 이 모달이 유일한 안내다 */
		return s ? (s + '<hr class="moca_view_help_sep">' + own) : own;
	},

	/* 뷰어 자신의 조작법 — 화면이 아무것도 주지 않아도 이것만은 나온다 */
	_helpOwn() {
		return '<b>엑셀 뷰어</b>'
			+ '<ul>'
			+ '<li><b>시트 이동</b> — 아래쪽 시트 탭을 누릅니다</li>'
			+ '<li><b>정렬</b> — 컬럼 머리글 클릭 (숫자·금액은 값 기준으로 정렬됩니다)</li>'
			+ '<li><b>필터</b> — 머리글의 ▾ 를 눌러 값을 골라 봅니다</li>'
			+ '<li><b>원본 내려받기</b>는 올린 xlsx 파일 그대로</li>'
			+ '<li>수식은 계산된 값으로, 서식(색·병합)은 단순화되어 보입니다</li>'
			+ '</ul>';
	},

	/** 도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). */
	showHelp() {
		com.alert('<div class="moca_view_help">' + this._helpHtml() + '</div>');
	},

	destroy() {
		if (this._gro) { this._gro.disconnect(); this._gro = null; }   // 크기 감시 해제(위 _buildGrid)
		this.clear();
	},
};

/*
 * Excelviewer — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Excelviewer extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, EXCELVIEWER_EL_FACADE);
		div._comp = this;
		this._renderExcelviewer();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(excelviewerProto)) {
	Object.defineProperty(Excelviewer.prototype, _k, {
		value: excelviewerProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const EXCELVIEWER_EL_FACADE = Component.buildElementFacade(Excelviewer);

/* 셀 표시함수 — 정렬은 원본 값으로 하고 화면에는 엑셀 서식 문자열을 보여주기 위한 다리.
   그리드가 data-m-displayfunction 을 **전역 점경로**로만 해석하므로(moca.$g.resolveFn) 전역에 노출한다
   (fileupload 의 더블클릭 기본 핸들러와 같은 방침). 인스턴스에 의존하지 않고 넘겨받은 그리드에서 행을 찾는다. */
window.mocaExcelViewerFormat = function (_cell, _grd, _realIndex, _colId) {
	try {
		var row = (_grd && _grd.list) ? _grd.list[Number(_realIndex)] : null;
		var shown = row ? row[_colId + '__d'] : null;
		return (shown == null || shown === '') ? (_cell == null ? '' : _cell) : shown;
	} catch (e) {
		return _cell;
	}
};

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('excelviewer', Excelviewer);
