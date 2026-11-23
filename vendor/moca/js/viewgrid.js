/*
 * viewgrid — 뷰어 전용 경량 그리드 (읽기 전용: 표시·정렬·필터·표시함수)  (2026-08-28 신설, docs/moca-engine.md §81-1)
 * --------------------------------------------------------------------------
 * 왜 따로 있나: excelviewer 가 업무용 grid.js(115KB — 편집·행상태·셀타입·툴바·페이징·refgrid)를
 * 쓰면 AnyView 단품에 MOCA 업무 그리드가 통째로 실려 나간다. 뷰어가 실제로 쓰는 표면은
 * "읽기 전용 표시 + 정렬 + 필터 + 표시함수" 뿐이라(실측 2026-08-28) 그만큼만 가진 그리드를 둔다.
 * MOCA 본체와 AnyView 가 **같은 이 파일**을 쓴다 — 이원화 금지.
 *
 * 계약(excelviewer 가 기대하는 것 — 바꾸면 excelviewer 도 함께):
 *   new ViewGrid(div)     div 의 자식 <div data-m-col> 들이 컬럼 선언
 *                         (data-m-col/-label/-width/-sortable/-filterable/-displayfunction + class tal/tar)
 *   drawGrid(rows)        rows = [{컬럼id: 정렬용 원본값, "컬럼id__d": 표시문자열, …}]
 *   redrawGrid()          현재 정렬·필터 상태 유지한 재렌더(칸 크기 변화 대응)
 *   destroy()             문서 리스너 해제 + DOM 비움
 *   .list                 drawGrid 로 받은 원본 배열 — displayfunction 브리지가 읽는다
 *   표시함수              전역 점경로 fn(cell, grd, realIndex, colId) — realIndex 는 **원본(list) 인덱스**
 *
 * 인라인 핸들러를 쓰지 않으므로(전부 addEventListener) 업무 grid 와 달리 data-m-scopeId 가 필요 없다.
 */
class ViewGrid {

	constructor(_div) {
		this.el = _div;
		this.list = [];
		this._sortCol = null;   // 정렬 컬럼 id
		this._sortAsc = true;
		this._filters = {};     // { 컬럼id: Set(허용 표시값) } — 항목이 있으면 그 컬럼 필터 중
		this._openPanel = null;

		if (!_div.classList.contains('moca_viewgrid')) _div.classList.add('moca_viewgrid');
		this._ensureStyle();

		// 컬럼 선언 파싱 후 선언 마크업은 걷어낸다(렌더가 대체)
		this._cols = Array.from(_div.querySelectorAll('div[data-m-col]')).map(function (c) {
			return {
				id      : c.getAttribute('data-m-col'),
				label   : c.getAttribute('data-m-label') || c.getAttribute('data-m-col'),
				width   : c.getAttribute('data-m-width') || '',
				sortable: c.getAttribute('data-m-sortable') === 'true',
				filterable: c.getAttribute('data-m-filterable') === 'true',
				dispFn  : c.getAttribute('data-m-displayfunction') || '',
				cls     : c.getAttribute('class') || '',
			};
		});
		_div.innerHTML = '';

		var self = this;
		/* 필터 패널 바깥 클릭 = 닫기 — 문서 리스너는 destroy 에서 해제한다 */
		this._docClose = function (e) {
			if (self._openPanel && !self._openPanel.contains(e.target) && !e.target.closest('.moca_vg_funnel')) self._closePanel();
		};
		document.addEventListener('mousedown', this._docClose);
	}

	_ensureStyle() {
		var href = mconfig.mocaHome + '/css/viewgrid.css';
		if (document.querySelector('link[href="' + href + '"]')) return;
		var l = document.createElement('link');
		l.rel = 'stylesheet'; l.href = href;
		document.head.appendChild(l);
	}

	/* ── 공개 API ───────────────────────────────────────────────── */

	drawGrid(_rows) {
		this.list = _rows || [];
		this._sortCol = null; this._sortAsc = true; this._filters = {};
		this._render();
	}

	redrawGrid() { this._render(); }

	destroy() {
		document.removeEventListener('mousedown', this._docClose);
		this._closePanel();
		this.el.innerHTML = '';
		this.list = [];
	}

	/* ── 표시값·행 계산 ─────────────────────────────────────────── */

	/* 셀 표시 문자열 — displayfunction(전역 점경로) 이 있으면 그 결과, 없으면 원본값 */
	_shown(_realIdx, _col) {
		var cell = this.list[_realIdx][_col.id];
		if (_col.dispFn) {
			var fn = moca.$g.resolveFn(_col.dispFn);
			if (fn) { try { return String(fn(cell, this, _realIdx, _col.id) ?? ''); } catch (e) { } }
		}
		return cell == null ? '' : String(cell);
	}

	/* 정렬·필터를 적용한 "원본 인덱스 배열" — 원본 list 는 건드리지 않는다(표시함수 계약 유지) */
	_visibleIndexes() {
		var self = this;
		var idx = this.list.map(function (_, i) { return i; });

		var fcols = Object.keys(this._filters);
		if (fcols.length) {
			var colById = {};
			this._cols.forEach(function (c) { colById[c.id] = c; });
			idx = idx.filter(function (i) {
				return fcols.every(function (cid) { return self._filters[cid].has(self._shown(i, colById[cid])); });
			});
		}

		if (this._sortCol) {
			var col = this._sortCol, asc = this._sortAsc ? 1 : -1;
			idx.sort(function (a, b) {
				var va = self.list[a][col], vb = self.list[b][col];
				var r;
				if (typeof va === 'number' && typeof vb === 'number') r = va - vb;
				else r = String(va ?? '').localeCompare(String(vb ?? ''), 'ko', { numeric: true });
				return r !== 0 ? r * asc : a - b;   // 동값은 원본 순서 유지(안정 정렬)
			});
		}
		return idx;
	}

	/* ── 렌더 ───────────────────────────────────────────────────── */

	_render() {
		var self = this;
		this._closePanel();
		var idx = this._visibleIndexes();

		var thead = '<tr>' + this._cols.map(function (c) {
			var arrow = self._sortCol === c.id ? (self._sortAsc ? ' ▲' : ' ▼') : '';
			return '<th data-col="' + moca.$g.escapeAttr(c.id) + '"'
				+ (c.width ? ' style="width:' + moca.$g.escapeAttr(c.width) + '"' : '')
				+ (c.sortable ? ' class="is_sortable"' : '') + '>'
				+ '<span class="moca_vg_lbl">' + moca.$g.escapeHtml(c.label) + arrow + '</span>'
				+ (c.filterable ? '<button type="button" class="moca_vg_funnel' + (self._filters[c.id] ? ' is_on' : '')
					+ '" data-col="' + moca.$g.escapeAttr(c.id) + '" title="필터" aria-label="필터">▾</button>' : '')
				+ '</th>';
		}).join('') + '</tr>';

		var body = idx.map(function (i) {
			return '<tr>' + self._cols.map(function (c) {
				return '<td class="' + moca.$g.escapeAttr(c.cls) + '">' + moca.$g.escapeHtml(self._shown(i, c)) + '</td>';
			}).join('') + '</tr>';
		}).join('');

		var cnt = idx.length === this.list.length
			? '총 ' + this.list.length.toLocaleString() + '행'
			: this.list.length.toLocaleString() + '행 중 ' + idx.length.toLocaleString() + '행';

		this.el.innerHTML =
			  '<div class="moca_vg_scroll"><table><thead>' + thead + '</thead><tbody>' + body + '</tbody></table></div>'
			+ '<div class="moca_vg_foot">' + cnt + '</div>';

		this.el.querySelector('thead').addEventListener('click', function (e) {
			var funnel = e.target.closest('.moca_vg_funnel');
			if (funnel) { self._togglePanel(funnel); return; }
			var th = e.target.closest('th.is_sortable');
			if (!th) return;
			var col = th.getAttribute('data-col');
			if (self._sortCol === col) self._sortAsc = !self._sortAsc;
			else { self._sortCol = col; self._sortAsc = true; }
			self._render();
		});
	}

	/* ── 필터 패널 — 고유 표시값 체크리스트 ──────────────────────── */

	_closePanel() {
		if (this._openPanel) { this._openPanel.remove(); this._openPanel = null; }
	}

	_togglePanel(_btn) {
		var col = _btn.getAttribute('data-col');
		if (this._openPanel && this._openPanel.getAttribute('data-col') === col) { this._closePanel(); return; }
		this._closePanel();

		var self = this;
		var colDef = this._cols.find(function (c) { return c.id === col; });
		/* 고유값은 표시 문자열 기준(사용자가 보는 그대로 고른다). 다른 컬럼 필터는 반영, 자기 필터는 무시 */
		var saved = this._filters[col];
		delete this._filters[col];
		var values = Array.from(new Set(this._visibleIndexes().map(function (i) { return self._shown(i, colDef); })))
			.sort(function (a, b) { return a.localeCompare(b, 'ko', { numeric: true }); });
		if (saved) this._filters[col] = saved;

		var panel = document.createElement('div');
		panel.className = 'moca_vg_panel';
		panel.setAttribute('data-col', col);
		panel.innerHTML =
			  '<label class="moca_vg_all"><input type="checkbox" checked> (전체)</label>'
			+ '<div class="moca_vg_items">' + values.map(function (v) {
				var on = !saved || saved.has(v);
				return '<label><input type="checkbox" value="' + moca.$g.escapeAttr(v) + '"' + (on ? ' checked' : '') + '> '
					+ (v === '' ? '(빈 값)' : moca.$g.escapeHtml(v)) + '</label>';
			}).join('') + '</div>'
			+ '<div class="moca_vg_btns"><button type="button" data-act="apply">적용</button>'
			+ '<button type="button" data-act="clear">해제</button></div>';

		var all = panel.querySelector('.moca_vg_all input');
		all.checked = !saved;
		all.addEventListener('change', function () {
			panel.querySelectorAll('.moca_vg_items input').forEach(function (i) { i.checked = all.checked; });
		});
		panel.addEventListener('click', function (e) {
			var b = e.target.closest('button[data-act]');
			if (!b) return;
			if (b.getAttribute('data-act') === 'clear') delete self._filters[col];
			else {
				var on = Array.from(panel.querySelectorAll('.moca_vg_items input:checked')).map(function (i) { return i.value; });
				if (on.length === values.length) delete self._filters[col];   // 전부 선택 = 필터 없음
				else self._filters[col] = new Set(on);
			}
			self._render();
		});

		/* 깔때기 버튼 아래에 붙인다 — 스크롤 컨테이너에 안 잘리게 그리드 루트 기준 absolute */
		var r = _btn.getBoundingClientRect(), host = this.el.getBoundingClientRect();
		panel.style.left = Math.max(0, Math.min(r.left - host.left, host.width - 240)) + 'px';
		panel.style.top = (r.bottom - host.top) + 'px';
		this.el.appendChild(panel);
		this._openPanel = panel;
	}
}

window.ViewGrid = ViewGrid;
