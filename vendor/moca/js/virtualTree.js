/*
 * VirtualTree — 가상 렌더링 트리 (data-m-type="virtualTree")
 *
 * treeview(전량 DOM) 와 같은 모양·API 를 유지하면서 **보이는 만큼만 DOM 을 만든다.**
 * 1만 노드에서도 실제 행 DOM 은 화면에 들어가는 수(수십 개)뿐이다.
 *
 * ★ 설계 3가지 (treeview 와 다른 점 — 가상화의 결과다)
 *  ① 평면 렌더: 중첩 <ul> 대신 "보이는 노드만" 평면으로 그린다. 계층은 depth 라인으로 표현한다.
 *     (중첩 DOM 이면 조상 DOM 없이 자식을 그릴 수 없어 가상화 자체가 불가능)
 *  ② 열림상태를 데이터로 보관(`_open[id]`): 스크롤하면 행 DOM 이 버려지므로 DOM 클래스에 상태를 두면 증발한다.
 *  ③ 행 높이 고정(`data-m-rowheight`, 기본 30px): 스크롤 위치 ↔ 행 인덱스 계산의 전제.
 *     따라서 **행 높이를 CSS(반응형 포함)로 바꾸면 안 된다** — 그리드가 가변 높이로 off-by-one 사고를 냈다(docs/moca-engine.md §22).
 *
 * 스크롤은 네이티브(컨테이너 overflow:auto) 를 쓴다 — 그리드의 가짜 스크롤 스트립과 달리
 * 휠·터치·스크롤바·키보드 스크롤이 브라우저 기본 동작 그대로다.
 * 구조: [.mvt_spacer(전체높이)] + [.mvt_window(translateY 로 이동, 보이는 행만)]
 */
const virtualTreeProto = {

	_renderVirtualTree() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		this._rowH   = this._num(o.getAttribute('data-m-rowheight'), 30);
		this._indent = this._num(o.getAttribute('data-m-indent'), 16);
		this._guide  = (o.getAttribute('data-m-guideline') !== 'false');   // depth 라인 표시(기본 true)
		this._rowNo  = (o.getAttribute('data-m-rowno') !== 'false');       // 행번호 표시(기본 true — 그리드와 같다)
		this._noW    = this._num(o.getAttribute('data-m-rownowidth'), 34); // 행번호 칸 **고정폭**(넘치면 글자를 누른다)
		this._defaultExpand = o.getAttribute('data-m-defaultexpand') || 'all';   // all | none | 숫자(그 depth 까지)

		this._roots  = [];      // setData 로 받은 원본 노드 배열
		this._byId   = {};      // id → { node, depth, hasChildren, parentId }
		this._open   = {};      // id → 열림여부 (데이터 보관 — 설계 ②)
		this._rows   = [];      // 현재 보이는 노드(평면) — 렌더 대상
		this._selectedId = null;
		this._start = -1; this._end = -1;   // 현재 렌더된 창(인덱스 범위)
		this._onSelect = null;

		o.classList.add('moca_vtree');
		o.style.setProperty('--mvt-row-h', this._rowH + 'px');
		o.style.setProperty('--mvt-indent', this._indent + 'px');
		o.style.setProperty('--mvt-no-w', this._noW + 'px');

		/* ★ 전체펼침·전체접기 툴바 — data-m-toolbar="true" 일 때만(기본 없음).
		   종전에는 화면마다 버튼을 만들고 expandAll/collapseAll 을 연결하고 건수까지 직접 세었다.
		   같은 코드가 트리를 쓰는 화면 수만큼 생긴다 — 컴포넌트가 갖는 것이 맞다(2026-08-31 지시).
		   ★ 이때는 루트가 스크롤 컨테이너가 아니다 — 툴바가 내용과 같이 스크롤되면 안 되므로
		     루트는 세로 flex 가 되고 **안쪽 .mvt_scroll 이 스크롤**을 맡는다(아래 _sc). */
		/* ★ 스크롤은 **언제나 안쪽 .mvt_scroll** 이 맡는다(툴바 유무와 무관 — 2026-08-31).
		   ① 툴바가 켜지면 툴바가 내용과 함께 스크롤되면 안 되고,
		   ② 끌 수 있는 스크롤바(attachDragScrollbar)는 스크롤 요소의 **부모**에 막대를 얹으므로
		      스크롤 요소 바깥에 감쌀 것이 있어야 한다. 루트가 곧 스크롤이면 막대가 화면 컨테이너에 붙는다.
		   그래서 구조를 하나로 통일했다 — 컴포넌트 안에서 스크롤을 만지는 코드는 전부 this._sc 를 본다. */
		this._toolbar = moca.$g.nul(o.getAttribute('data-m-toolbar')) === 'true';
		/* ★ 제목·접기 헤더 — data-m-label / data-m-toolbarfold="true" 중 하나라도 있으면 폼·그리드와 같은
		   .moca_grid_toolbar(.lta 제목 · .rta 접기버튼)를 맨 위에 붙인다(2026-09-07 지시 — 화면이 패널 헤더를
		   따로 만들면 모바일에서 제목이 숨는 등(mobile.css .bd_modal_title) 화면마다 사정이 달라진다).
		   접기(fold)는 헤더만 남기고 툴바·트리를 숨긴다 — 칸(pane)이 곧 트리면 moca.css 가 칸을 내용높이로 줄여
		   형제 칸이 그 공간을 가져간다(그리드 .fold 와 같은 규약). */
		this._label   = o.getAttribute('data-m-label');
		this._hasFold = moca.$g.nul(o.getAttribute('data-m-toolbarfold')) === 'true';
		var _head = '';
		if (this._label != null || this._hasFold) {
			_head = '<div class="moca_grid_toolbar mvt_head">'
			      +   '<div class="lta">' + (this._label != null ? '<div class="grid_title">' + this._esc(this._label) + '</div>' : '') + '</div>'
			      +   '<div class="rta"><button type="button" class="button grid_fold mvt_fold_btn' + (this._hasFold ? '' : ' tb_fold_auto') + '" title="트리 접기" aria-label="트리 접기"></button></div>'   /* 화면이 안 켰어도 모바일 표준이라 버튼은 둔다(표시는 CSS) */
			      + '</div>';
		}
		o.innerHTML = _head
			+ (this._toolbar
				? '<div class="mvt_toolbar">'
				+   '<button type="button" class="mvt_btn mvt_btn_plus"  data-act="expandall"   title="전체 펼침" aria-label="전체 펼침"></button>'
				+   '<button type="button" class="mvt_btn mvt_btn_minus" data-act="collapseall" title="전체 접기" aria-label="전체 접기"></button>'
				+   '<span class="mvt_stat"></span>'
				+ '</div>'
				: '')
			+ '<div class="mvt_scroll"><div class="mvt_spacer"></div><div class="mvt_window"></div></div>';
		if (this._toolbar) o.classList.add('has_toolbar');
		if (_head) o.classList.add('has_head');
		this._foldBtn = o.querySelector('.mvt_fold_btn');
		this._sc     = o.querySelector('.mvt_scroll');
		this._spacer = o.querySelector('.mvt_spacer');
		this._win    = o.querySelector('.mvt_window');
		this._statEl = o.querySelector('.mvt_stat');

		/* ★ 잡고 끌 수 있는 스크롤바 — 폰의 기본 오버레이 스크롤바는 얇고 잠깐 나타났다 사라져
		   손으로 잡을 수 없다(2026-08-31 지적: 1만 노드 트리에서 사실상 사용 불가).
		   뷰어 5종이 이미 쓰는 공용 API 를 그대로 쓴다 — 스크롤·크기·내용 변화에 스스로 맞춘다. */
		this._dsb = moca.$g.attachDragScrollbar(this._sc);

		var _self = this;
		/* 행은 스크롤마다 새로 그려지므로 이벤트는 컨테이너 위임이 필수(행에 직접 달면 사라진다) */
		this._sc.addEventListener('scroll', function()  { _self._draw(false); });
		o.addEventListener('click',  function(e) { _self._onClick(e); });
		o.addEventListener('dblclick', function(e) { _self._onDblClick(e); });
		/* 컨테이너 높이가 바뀌면(레이아웃 분할·탭 표시·창 크기) 창 개수를 다시 계산 */
		if (window.ResizeObserver) {
			this._ro = new ResizeObserver(function() { _self._draw(true); });
			this._ro.observe(o);
		}
	},

	/* ── 공개 API ──────────────────────────────────────────────── */

	/* 노드 배열 세팅 + 렌더. 노드 규약은 treeview 와 동일 = { id, text, children[] } (data 등 부가필드 자유) */
	setData(pNodes) {
		this._roots = pNodes || [];
		this._selectedId = null;
		this._byId = {};
		this._open = {};
		this._indexNodes(this._roots, 0, null);
		this._sc.scrollTop = 0;
		this._flatten();
		this._draw(true);
		return this;
	},

	getData() { return this._roots; },

	/* 선택 콜백 — fn(node). 선언형 data-m-onselect 와 병행 가능(둘 다 호출) */
	setOnSelect(pFn) { this._onSelect = pFn; return this; },

	getSelectedNode() {
		var _hit = this._selectedId != null ? this._byId[this._selectedId] : null;
		return _hit ? _hit.node : null;
	},

	/* 특정 노드 선택 — 조상을 펼치고 화면 안으로 스크롤한다.
	   ⚠ treeview 와 동일하게 **콜백은 발화하지 않는다**(프로그램 선택). 상세 세팅은 화면이 직접 한다. */
	selectById(pId) {
		if (this._byId[pId] == null) return this;
		this._openAncestors(pId);
		this._flatten();
		this._selectedId = pId;
		this.scrollToId(pId);   // 스페이서 갱신 + 스크롤 + 렌더까지 여기서 수행
		return this;
	},

	/* 보이는 목록에서 그 노드가 화면에 오도록 스크롤(이미 보이면 스크롤 없이 렌더만) */
	scrollToId(pId) {
		var _idx = this._rowIndex(pId);
		if (_idx < 0) return this;
		/* ★ 스크롤 길이(스페이서)를 먼저 늘려야 scrollTop 대입이 잘리지 않는다.
		   접힌 상태에서 selectById 로 깊은 노드를 펼치면 목록이 갑자기 길어지는데,
		   스페이서가 이전(짧은) 높이면 브라우저가 scrollTop 을 최대값으로 클램프해 0 근처에 머문다. */
		this._spacer.style.height = (this._rows.length * this._rowH) + 'px';
		var _top = _idx * this._rowH;
		var _vh  = this._sc.clientHeight;
		if (_top < this._sc.scrollTop || _top + this._rowH > this._sc.scrollTop + _vh) {
			this._sc.scrollTop = Math.max(0, _top - Math.floor((_vh - this._rowH) / 2));
		}
		this._draw(true);
		return this;
	},

	expand(pId)   { return this._setOpen(pId, true); },
	collapse(pId) { return this._setOpen(pId, false); },
	toggle(pId)   { return this._setOpen(pId, !this._open[pId]); },

	expandAll()   { return this._setOpenAll(true); },
	collapseAll() { return this._setOpenAll(false); },

	/* 현재 보이는 노드 수(스크롤 길이의 근거) / 전체 노드 수 */
	getVisibleCount() { return this._rows.length; },
	getTotalCount()   { return Object.keys(this._byId).length; },
	/* 지금 실제로 만들어진 행 DOM 수 — 가상화 확인용 */
	getRenderedCount() { return this._win ? this._win.childElementCount : 0; },

	/* ══ 찾기 순회 — textviewer 와 **같은 이름·같은 계약**이다(docs/moca-engine.md §82).
	 *   화면마다 "일치 목록 만들고 인덱스 돌리는" 코드를 다시 쓰지 않게 컴포넌트가 갖는다.
	 *   종전에는 화면이 「첫 일치로 이동」 버튼 하나로 때웠는데, 일치가 여럿일 때 두 번째부터는
	 *   갈 방법이 없었다(2026-08-31 지적).
	 *   ★ 콜백(onselect)은 발화하지 않는다 — selectById 와 같은 규약(프로그램 선택)이다. ══ */

	/**
	 * 찾기 — 일치 노드 목록을 만들고 **첫 일치로 이동·선택**한다.
	 * @param  <String> pKeyword  찾을 낱말(빈 값이면 clearFind 와 같다)
	 * @param  <Object> pOption   { field:'text'(기본)|data 필드명, filter:fn(node)→bool, caseSensitive:false }
	 * @return <Number>           일치 건수
	 * 예) $p.get('vtr_cat').find('04호', { filter: function(n){ return n.data.NODE_TYPE === 'ITEM'; } })
	 */
	find(pKeyword, pOption) {
		var _o  = pOption || {};
		var _kw = String(pKeyword == null ? '' : pKeyword).trim();
		this._findHits = [];
		this._findIdx  = -1;
		this._findKw   = _kw;
		if (!_kw) return 0;
		var _cs  = !!_o.caseSensitive;
		var _fld = _o.field || 'text';
		var _needle = _cs ? _kw : _kw.toLowerCase();
		var self = this;
		/* 원본 트리 전체를 훑는다 — 접혀 있어 지금 안 보이는 노드도 찾아야 한다(찾으면 조상을 펼친다) */
		var _walk = function (pNodes) {
			for (var i = 0; i < pNodes.length; i++) {
				var _n = pNodes[i];
				if (!_o.filter || _o.filter(_n)) {
					var _v = (_fld === 'text') ? _n.text : ((_n.data || {})[_fld]);
					_v = String(_v == null ? '' : _v);
					if (!_cs) _v = _v.toLowerCase();
					if (_v.indexOf(_needle) >= 0) self._findHits.push(_n.id);
				}
				if (_n.children && _n.children.length) _walk(_n.children);
			}
		};
		_walk(this._roots);
		if (this._findHits.length) { this._findIdx = 0; this.selectById(this._findHits[0]); }
		return this._findHits.length;
	},

	/** 다음 일치로 — 끝에서 처음으로 돈다(순환). 일치가 없으면 아무 일도 하지 않는다. */
	findNext() { return this._findMove(1); },
	/** 이전 일치로 — 처음에서 끝으로 돈다(순환) */
	findPrev() { return this._findMove(-1); },

	_findMove(pDir) {
		var _n = this._findHits ? this._findHits.length : 0;
		if (!_n) return this;
		this._findIdx = ((this._findIdx + pDir) % _n + _n) % _n;   // 음수도 안전하게 순환
		this.selectById(this._findHits[this._findIdx]);
		return this;
	},

	/**
	 * n 번째 일치로 바로 이동 — 순회 UI 의 **입력칸**이 쓰는 계약(pdfviewer 의 goPage 와 같은 자리).
	 * 범위를 벗어나면 가까운 끝으로 맞춘다(1 미만 → 첫 항목, 초과 → 마지막) — 잘못 친 값 때문에
	 * 아무 일도 안 일어나면 사용자는 고장으로 본다.
	 * @param  <Number> pIndex  1부터
	 * 예) $p.get('vtr_cat').findGo(41)
	 */
	findGo(pIndex) {
		var _n = this._findHits ? this._findHits.length : 0;
		if (!_n) return this;
		var _i = parseInt(pIndex, 10);
		if (isNaN(_i)) return this;
		this._findIdx = Math.min(Math.max(_i, 1), _n) - 1;
		this.selectById(this._findHits[this._findIdx]);
		return this;
	},

	/** 찾기 상태 해제 */
	clearFind() { this._findHits = []; this._findIdx = -1; this._findKw = ''; return this; },

	/**
	 * 찾기 현황 — 화면이 「3 / 12」 같은 표시를 만들 재료.
	 * @return <Object> { keyword, total:일치 건수, index:현재 순번(1부터, 없으면 0), id:현재 노드 id }
	 */
	getFindInfo() {
		var _h = this._findHits || [];
		return { keyword: this._findKw || '', total: _h.length,
		         index: this._findIdx >= 0 ? this._findIdx + 1 : 0,
		         id: this._findIdx >= 0 ? _h[this._findIdx] : null };
	},

	refresh() { this._flatten(); this._draw(true); return this; },

	/* 동적으로 제거되는 화면(위젯 등)에서 호출 — ResizeObserver 해제 */
	destroy() {
		if (this._ro)  { this._ro.disconnect(); this._ro = null; }
		if (this._dsb) { this._dsb.destroy(); this._dsb = null; }   // 스크롤바도 관찰자를 갖는다
	},

	/* ── 내부 ─────────────────────────────────────────────────── */

	_num(pVal, pDefault) {
		var _n = parseInt(pVal, 10);
		return (isNaN(_n) || _n <= 0) ? pDefault : _n;
	},

	/* 전체 노드 색인 + 기본 열림상태 결정 */
	_indexNodes(pNodes, pDepth, pParentId) {
		for (var i = 0; i < (pNodes || []).length; i++) {
			var _node = pNodes[i];
			var _kids = _node.children || [];
			this._byId[_node.id] = { node: _node, depth: pDepth, hasChildren: _kids.length > 0, parentId: pParentId };
			if (_kids.length) {
				this._open[_node.id] = this._isDefaultOpen(pDepth);
				this._indexNodes(_kids, pDepth + 1, _node.id);
			}
		}
	},

	_isDefaultOpen(pDepth) {
		if (this._defaultExpand === 'none') return false;
		if (this._defaultExpand === 'all')  return true;
		var _n = parseInt(this._defaultExpand, 10);
		return isNaN(_n) ? true : (pDepth < _n);
	},

	/* 보이는 노드만 평면 배열로 — 닫힌 노드의 하위는 건너뛴다.
	   lines[] = 조상 레벨별 "수직선 계속 여부"(형제가 더 있으면 true), last = 자신이 마지막 자식인지 */
	_flatten() {
		var _rows = [];
		var _self = this;
		var _walk = function(pNodes, pDepth, pLines) {
			for (var i = 0; i < pNodes.length; i++) {
				var _node = pNodes[i];
				var _kids = _node.children || [];
				var _last = (i === pNodes.length - 1);
				_rows.push({ id: _node.id, text: _node.text, node: _node, depth: pDepth,
				             hasChildren: _kids.length > 0, open: !!_self._open[_node.id],
				             last: _last, lines: pLines });
				if (_kids.length && _self._open[_node.id]) {
					_walk(_kids, pDepth + 1, pLines.concat([!_last]));
				}
			}
		};
		_walk(this._roots || [], 0, []);
		this._rows = _rows;
	},

	_rowIndex(pId) {
		for (var i = 0; i < this._rows.length; i++) { if (this._rows[i].id === pId) return i; }
		return -1;
	},

	_setOpen(pId, pOpen) {
		var _hit = this._byId[pId];
		if (!_hit || !_hit.hasChildren) return this;
		this._open[pId] = !!pOpen;
		this._flatten();
		this._draw(true);
		return this;
	},

	_setOpenAll(pOpen) {
		var _ids = Object.keys(this._byId);
		for (var i = 0; i < _ids.length; i++) {
			if (this._byId[_ids[i]].hasChildren) this._open[_ids[i]] = !!pOpen;
		}
		this._flatten();
		if (!pOpen) this._sc.scrollTop = 0;
		this._draw(true);
		return this;
	},

	_openAncestors(pId) {
		var _cur = this._byId[pId];
		while (_cur && _cur.parentId != null) {
			this._open[_cur.parentId] = true;
			_cur = this._byId[_cur.parentId];
		}
	},

	/* 창(보이는 범위) 계산 후 그 구간만 렌더. pForce=false 면 창이 그대로일 때 건너뛴다(스크롤 중 불필요 렌더 방지) */
	_draw(pForce) {
		if (!this._win) return;
		var _total = this._rows.length;
		this._spacer.style.height = (_total * this._rowH) + 'px';

		var _vh    = this._sc.clientHeight || 0;
		var _over  = 5;                                                    // 위아래 여유 행(스크롤 중 빈칸 방지)
		var _first = Math.max(0, Math.floor(this._sc.scrollTop / this._rowH) - _over);
		var _cnt   = Math.ceil(_vh / this._rowH) + _over * 2 + 1;
		var _last  = Math.min(_total, _first + _cnt);

		if (!pForce && _first === this._start && _last === this._end) return;
		this._start = _first; this._end = _last;

		var _html = '';
		for (var i = _first; i < _last; i++) _html += this._rowHtml(this._rows[i], i);
		this._win.style.transform = 'translateY(' + (_first * this._rowH) + 'px)';
		this._win.innerHTML = _html;
		this._syncStat();
	},

	/* 툴바 건수 — 「전체 10,010 · 펼침 110」. 렌더될 때마다 맞춘다(화면이 셀 일이 없다). */
	_syncStat() {
		if (!this._statEl) return;
		this._statEl.textContent = '전체 ' + moca.$g.comma(this.getTotalCount())
		                         + ' · 펼침 ' + moca.$g.comma(this.getVisibleCount());
	},

	_rowHtml(pRow, pIdx) {
		var _h = '';
		/* ★ 행번호 — 그리드와 같은 자리(맨 왼쪽 고정). 가상 렌더는 스크롤해도 화면이 비슷해 보여서
		   "지금 어디쯤인지"·"조금 움직였는지"를 알 방법이 번호밖에 없다(2026-08-31 지시).
		   번호는 **보이는 순서**(펼친 목록 기준)다 — 접고 펴면 다시 매겨진다.
		   ★ 칸은 **고정폭**이고 자릿수가 넘치면 글자를 가로로 눌러 넣는다(2026-08-31 지시) —
		     그리드의 행번호(moca.$g.rownum)와 같은 방식이다. 자릿수만큼 칸을 넓히면 1만 행에서
		     본문이 그만큼 밀려 트리 들여쓰기가 흔들린다. 가독성을 위해 50% 까지만 누른다. */
		if (this._rowNo) {
			var _no = String(pIdx + 1);
			var _need = _no.length * 6.2;            // 11px 숫자 글리프 폭 추정
			var _avail = this._noW - 8;              // 좌우 패딩 제외
			var _sc = _need <= _avail ? 1 : Math.max(_avail / _need, 0.5);
			_h += '<span class="mvt_no">'
			   + (_sc < 1 ? '<i style="transform:scaleX(' + _sc.toFixed(3) + ')">' + _no + '</i>' : _no)
			   + '</span>';
		}
		if (this._guide) {
			for (var d = 0; d < pRow.lines.length; d++) {
				_h += '<span class="mvt_line' + (pRow.lines[d] ? ' mvt_line_on' : '') + '"></span>';
			}
			if (pRow.depth > 0) _h += '<span class="mvt_elbow' + (pRow.last ? ' mvt_elbow_last' : '') + '"></span>';
		} else if (pRow.depth > 0) {
			_h += '<span class="mvt_pad" style="width:' + (pRow.depth * this._indent) + 'px"></span>';
		}
		_h += pRow.hasChildren
			? '<span class="mvt_toggle ' + (pRow.open ? 'mvt_minus' : 'mvt_plus') + '"></span>'
			: '<span class="mvt_dot"></span>';
		_h += '<span class="mvt_label">' + this._esc(pRow.text) + '</span>';
		return '<div class="mvt_row' + (pRow.id === this._selectedId ? ' active' : '')
			+ (pRow.hasChildren ? ' mvt_group' : ' mvt_leaf') + '" data-node-id="' + this._esc(String(pRow.id)) + '">' + _h + '</div>';
	},

	/* HTML 이스케이프 — 본체는 공통(moca.$g.escapeHtml, §66). 사본을 두면 ' 처리 같은 보강이
	   여기만 빠진다(scheduleCalendar 가 같은 이유로 공통으로 합쳐졌다). */
	_esc(pStr) { return moca.$g.escapeHtml(pStr); },

	/* 아이콘(+/-) = 접기·펼치기 / 행 = 선택. treeview 는 그룹 행 클릭이 곧 접기였는데,
	   여기서는 그룹 노드도 선택 대상이라 역할을 분리했다(그룹 행 더블클릭도 접기·펼치기). */
	/* ── 접기/펼치기 — 헤더(data-m-label/data-m-toolbarfold)만 남기고 툴바·트리를 숨긴다 ──
	   fold(true)=접기 · fold(false)=펼치기 · 인자 없음=토글. 펼치면 크기가 바뀌므로 ResizeObserver 가 창을 다시 그린다.
	   data-m-onfoldclick(선택) — fn(btn, el). 그리드·폼의 접기와 같은 규약. */
	fold(pFold) {
		var _el = this.el;
		var _folded = (pFold == null) ? _el.classList.toggle('fold') : _el.classList.toggle('fold', !!pFold);
		if (this._foldBtn) {
			this._foldBtn.classList.toggle('grid_fold',   !_folded);
			this._foldBtn.classList.toggle('grid_unfold',  _folded);
			this._foldBtn.title = _folded ? '트리 펼치기' : '트리 접기';
			this._foldBtn.setAttribute('aria-label', this._foldBtn.title);
		}
		var _onFold = _el.getAttribute('data-m-onfoldclick');
		if (_onFold && _onFold.trim() !== '') {
			try { moca.$g.resolveFn(_onFold)(this._foldBtn, _el); } catch (e) {}
		}
		return this;
	},

	isFolded() { return this.el.classList.contains('fold'); },

	/* 헤더 제목 교체(data-m-label 이 있을 때) — 조회 결과 건수 등을 제목에 붙일 때 */
	setLabel(pLabel) {
		var _t = this.el.querySelector('.mvt_head .grid_title');
		if (_t) _t.textContent = pLabel == null ? '' : String(pLabel);
		return this;
	},

	_onClick(pEvent) {
		/* 헤더 접기 버튼 — 행·툴바 판정보다 먼저 본다 */
		if (this._foldBtn && pEvent.target.closest && pEvent.target.closest('.mvt_fold_btn') === this._foldBtn) { this.fold(); return; }
		/* 툴바(전체펼침·전체접기) — 행 판정보다 먼저 본다. 툴바도 루트 안에 있어 같은 위임을 탄다. */
		var _btn = pEvent.target.closest ? pEvent.target.closest('.mvt_btn[data-act]') : null;
		if (_btn && this.el.contains(_btn)) {
			if (_btn.getAttribute('data-act') === 'expandall') this.expandAll();
			else this.collapseAll();
			return;
		}
		var _row = pEvent.target.closest ? pEvent.target.closest('.mvt_row') : null;
		if (!_row || !this.el.contains(_row)) return;
		var _id = _row.getAttribute('data-node-id');
		if (pEvent.target.closest('.mvt_toggle')) { this.toggle(_id); return; }
		this._select(_id);
	},

	_onDblClick(pEvent) {
		var _row = pEvent.target.closest ? pEvent.target.closest('.mvt_row') : null;
		if (!_row || !this.el.contains(_row)) return;
		var _id = _row.getAttribute('data-node-id');
		if (this._byId[_id] && this._byId[_id].hasChildren) this.toggle(_id);
	},

	_select(pId) {
		var _hit = this._byId[pId];
		if (!_hit) return;
		this._selectedId = pId;
		/* 렌더된 행에만 클래스 반영(창 밖은 다음 렌더에서 _selectedId 로 붙는다) */
		this._win.querySelectorAll('.mvt_row.active').forEach(function(pEl) { pEl.classList.remove('active'); });
		var _row = this._win.querySelector('.mvt_row[data-node-id="' + (window.CSS && CSS.escape ? CSS.escape(pId) : pId) + '"]');
		if (_row) _row.classList.add('active');

		/* 선언형 콜백은 **호출 시점에 해석**한다 — 렌더 시점 해석은 화면 스크립트 실행 전이라 실패한다(§56-3) */
		var _attr = this.el.getAttribute('data-m-onselect');
		if (_attr) {
			var _fn = moca.$g.resolveFn(_attr);
			if (typeof _fn === 'function') _fn(_hit.node, this);
		}
		if (typeof this._onSelect === 'function') this._onSelect(_hit.node, this);
	}
};

/*
 * VirtualTree — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 * 상태(_roots/_open/_rows/_selectedId)는 전부 인스턴스에 보유한다(DOM 은 버려지므로).
 */
class VirtualTree extends Component {

	static attrs = {
		id           : 'id',
		rowHeight    : 'data-m-rowheight',
		indent       : 'data-m-indent',
		guideLine    : 'data-m-guideline',
		defaultExpand: 'data-m-defaultexpand',
		onSelect     : 'data-m-onselect',
		row          : { nodeId: 'data-node-id' }
	};

	static defaultValues = {
		rowHeight    : '30',
		indent       : '16',
		guideLine    : 'true',
		defaultExpand: 'all'
	};

	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, VTREE_EL_FACADE);
		div._comp = this;
		this._renderVirtualTree();
	}
}

for (const _k of Object.keys(virtualTreeProto)) {
	Object.defineProperty(VirtualTree.prototype, _k, {
		value: virtualTreeProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

const VTREE_EL_FACADE = Component.buildElementFacade(VirtualTree);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('virtualTree', VirtualTree);
