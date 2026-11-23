/*
 * dataset — 데이터셋 방식으로 개발해 온 팀을 위한 **어댑터** (2026-09-09 지시 · 2026-09-10 넥사크로식 확장 지시)
 * --------------------------------------------------------------------------
 * 위치: vendor/moca/plugins/ — 코어가 아니다. 쓰는 화면이 있을 때만 지연 로드되고,
 *       안 쓰면 한 바이트도 받지 않는다(철학 2 「코어는 커지지 않는다」).
 *
 * ── 두 가지 쓰는 법 ───────────────────────────────────────────────
 *  ① 그리드 우선(처음 만든 모양) — 그리드가 컬럼을 갖고, 데이터셋은 그 그리드를 가리킨다.
 *     <div data-m-type="dataset" id="ds_emp" data-m-grid="grd_emp" data-m-form="fom_emp"></div>
 *
 *  ③ 단건 — 웹스퀘어 dataMap 자리. 종류를 따로 두지 않는다: **어느 데이터셋이든 0번 행이 곧 단건**이다.
 *     그리드 없이 폼만 붙은 데이터셋은 행이 없으면 선언 기본값으로 채운 행 하나로 시작하므로 조회조건 폼이 바로 채워지고,
 *     폼에서 고치면 그 행에 반영된다(양방향). setMap(obj)/getMap() · getValue('키')/setValue('키', 값)(행 번호 생략 = 0번 행).
 *     <div data-m-type="dataset" id="ds_cond"><div data-m-col="DEPT" data-m-default="DEV"></div></div>
 *     <div data-m-type="form" id="fom_cond" data-m-dataset="ds_cond">…</div>
 *     tran.select({ body: $p.get('ds_cond').getMap() })
 *
 *  ② 데이터셋 우선(넥사크로식) — 데이터셋이 **데이터 구조(컬럼)를 선언**하고, 컴포넌트가 데이터셋에 붙는다.
 *     <div data-m-type="dataset" id="ds_emp">
 *       <div data-m-col="EMP_NO" data-m-label="사번"></div>
 *       <div data-m-col="EMP_NM" data-m-label="이름" data-m-required="true"></div>
 *       <div data-m-col="SAL"    data-m-label="급여" data-m-coltype="number" data-m-default="0"></div>
 *     </div>
 *     <div data-m-type="grid"  id="grd_emp" data-m-dataset="ds_emp">       ← 그리드는 종전대로 컬럼을 직접 선언한다
 *       <div data-m-col="EMP_NO" data-m-label="사번" data-m-width="110px"></div>   ← **컬럼 id 가 같으면** 데이터셋 컬럼과 매칭된다
 *       …
 *     </div>
 *     <div data-m-type="form"  id="fom_emp" data-m-dataset="ds_emp">…</div>  ← 행 이동에 따라 채워진다(§19 위임)
 *     <div data-m-type="selectbox" id="cbo_dept" data-m-dataset="ds_dept" data-m-cdkey="DEPT_CD" data-m-nmkey="DEPT_NM"></div>
 *
 *     데이터셋 컬럼은 **데이터**만 말한다 — data-m-col(id) · data-m-label · data-m-coltype("number"|"string"|"date") · data-m-default · data-m-required.
 *     폭·정렬·편집 가능 여부 같은 **표시**는 그리드 컬럼의 몫이다(§70). 매칭은 이름으로 한다: 그리드 컬럼 id == 데이터셋 컬럼 id.
 *     그리드에만 있는 컬럼은 그냥 행의 그 키를 보여 주고, 데이터셋에만 있는 컬럼은 화면에 안 보이는 데이터로 실려 다닌다.
 *     JSON 으로 적고 싶으면 data-m-columns='[{"id":"SAL","type":"number","default":0,"label":"급여"}]' 도 된다.
 *
 * ── 구조 선언이 하는 일 ────────────────────────────────────────────
 *   · setData/addRow/insertRow 로 들어오는 행을 선언대로 **맞춘다** — 없는 컬럼은 기본값으로 채우고, number 는 숫자로.
 *     선언에 없는 키는 지우지 않는다(서버가 주는 여분 컬럼은 그대로 통과 — 서버 계약을 깨지 않기 위해).
 *   · validate() 의 필수검사, 숫자 집계(getSum 등)의 기준이 된다.
 *
 * ── 그래도 이것은 어댑터다(두 번째 코어가 아니다) ──────────────────────
 *   · 자기 저장소를 따로 두지 않는다. 그리드에 붙으면 **그리드의 list 를 그대로** 가리킨다.
 *     같은 데이터가 두 벌이 되는 순간 "그리드엔 반영됐는데 데이터셋엔 없다"가 시작된다.
 *   · 폼 연결은 form 의 data-m-refgrid(§19) 를 그대로 쓴다. 콤보는 데이터가 바뀔 때마다 draw({list}) 로 다시 채운다(읽기 소비자).
 *   · 그리드 없이도 쓸 수 있다(코드 목록·임시 데이터). 이때만 자체 배열을 들고,
 *     상태 규약(_system.status)과 반환 모양은 그리드와 똑같이 맞춘다 — 서버 계약이 같아야 한다.
 *   · 그리드는 데이터셋 하나에 **하나만** 붙는다(그리드가 곧 저장소라서). 폼·콤보는 여러 개 가능.
 *
 * ★ 신규 화면의 표준은 여전히 **직접 바인딩**이다(개발표준 PART A 철학 8). 이 컴포넌트는 이주해 오는 팀을 위한 통로이지
 *   권장 경로가 아니다 — 한 프로젝트에서 두 방식을 섞지 않는다.
 *
 * 속성: data-m-grid(붙일 그리드 id) · data-m-form(붙일 폼 id, 쉼표로 여러 개) · data-m-columns(JSON 컬럼 정의) : 모두 선택
 *       컬럼 자식 div: data-m-col(id) · data-m-label · data-m-coltype · data-m-default · data-m-required
 *       소비자 쪽: data-m-dataset="데이터셋 id" (grid · form · selectbox)
 * 이벤트: data-m-onrowposchanged(행 이동) · data-m-onvaluechanged / data-m-oncolumnchanged(값 변경, 같은 것) · data-m-onload(데이터 세팅)
 * 메서드: setData/getData · getRowCount/getRow · getValue/setValue(=getColumn/setColumn) · getOrgColumn · setMap/getMap(단건 = 0번 행)
 *         addRow/insertRow/deleteRow/deleteAll/restoreRow · getRowType/getRowTypeCode · getRowPosition/setRowPosition(=rowposition)
 *         getModified/getCreated/getUpdated/getDeleted · applyChange · validate · clear/reset
 *         findRow/findRowExpr/getCaseCount · getSum/getAvg/getMax/getMin · getColumnInfo/getColumnCount
 *         bind/unbind · on/off · setEnableEvent/getEnableEvent
 */
const datasetProto = {

	/* 넥사크로 행 상태 코드 — getRowTypeCode() 가 돌려준다. 문자 상태('C'/'U'/'D'/'')가 기본이고 이것은 별칭이다 */
	ROWTYPE_NORMAL : 1,
	ROWTYPE_INSERT : 2,
	ROWTYPE_UPDATE : 4,
	ROWTYPE_DELETE : 8,

	_renderDataset () {
		var el = this.el;
		el.style.display = 'none';          // 데이터만 들고 있는 컴포넌트 — 그릴 것이 없다

		this._rows     = [];                 // 그리드에 붙지 않았을 때의 보관소
		this._ori      = [];                 // 그 경우의 원본 스냅샷(수정 판정·원복용)
		this._base     = null;               // 그리드 경로의 reset 기준 사본(setData/applyChange 때 뜬다)
		this._pos      = -1;                 // 그 경우의 현재 행
		this._handlers = {};                 // on() 으로 등록한 콜백
		this._forms    = [];                 // bind 로 붙인 폼 id
		this._selectboxs   = [];                 // data-m-dataset 으로 붙은 콤보 id
		this._exprCache = {};                // findRowExpr/getCaseCount 의 문자열 식 컴파일 캐시
		this._enableEvent = true;

		this._cols   = this._readColumns();
		this._gridId = moca.$g.nul(el.getAttribute('data-m-grid'));

		/* 콤보 소비자는 목록 없이 만들어지면 select 를 안 그리므로 빈 목록을 먼저 준다(동기 — 콤보가 만들어지기 전) */
		var self = this;
		this._consumers().forEach(function (c) { if (c.type === 'selectbox') self._prepSelectbox(c.el); });

		/* 바인딩은 **화면이 다 그려진 뒤**에 건다 — 이 시점엔 그리드·폼이 아직 인스턴스가 아닐 수 있다. */
		var _formIds = moca.$g.nul(el.getAttribute('data-m-form'));
		setTimeout(function () {
			if (self._gridId) self.bind(self._gridId);
			if (_formIds) _formIds.split(',').forEach(function (id) { if (id.trim()) self.bind(id.trim()); });
			self._consumers().forEach(function (c) { self.bind(c.id); });
		}, 0);
	},

	/* ── 구조(컬럼) 선언 ─────────────────────────────────────────────── */

	/**
	 * 컬럼 선언을 읽어 정규화한다 — 자식 div(data-m-col) 가 있으면 그것, 없으면 data-m-columns JSON.
	 * 정규화 모양: { id, label, type, def, required, extra:{그 밖의 data-m-*(보존만 한다 — 표시는 그리드 컬럼의 몫)} }
	 */
	_readColumns () {
		var el = this.el, _out = [], i;
		var _kids = el.children;
		for (i = 0; i < _kids.length; i++) {
			var k = _kids[i];
			var _id = k.getAttribute('data-m-col');
			if (_id == null) { console.warn('[dataset] ' + el.id + ' — data-m-col 없는 자식 요소는 무시한다:', k); continue; }
			var _c = { id: _id, extra: {} };
			var _names = k.getAttributeNames();
			for (var n = 0; n < _names.length; n++) {
				var _a = _names[n], _v = k.getAttribute(_a);
				if (_a === 'data-m-col') continue;
				if (_a === 'data-m-coltype')       _c.type = _v;
				else if (_a === 'data-m-default')  _c.def = _v;
				else if (_a === 'data-m-label')    _c.label = _v;
				else if (_a === 'data-m-required') _c.required = _v;
				else if (_a === 'class')           _c.cls = _v;
				else if (_a.indexOf('data-m-') === 0) _c.extra[_a] = _v;   // width·readonly·hide·celltype·itemset… 그리드 어휘 그대로
			}
			_out.push(_c);
		}
		if (_out.length) return _out;

		var _json = moca.$g.nul(el.getAttribute('data-m-columns'));
		if (!_json) return null;
		var _arr;
		try { _arr = JSON.parse(_json); }
		catch (e) { console.warn('[dataset] data-m-columns 파싱 실패 — ' + el.id + ' : ' + e.message); return null; }
		if (!Array.isArray(_arr)) return null;
		var _OWN = { id: 1, type: 1, 'default': 1, label: 1, required: 1, 'class': 1, align: 1 };
		var _ALIGN = { left: 'tal', center: 'tac', right: 'tar' };
		for (i = 0; i < _arr.length; i++) {
			var j = _arr[i];
			if (!j || !j.id) continue;
			var _c2 = { id: String(j.id), type: j.type, def: j['default'], label: j.label,
			            required: j.required == null ? undefined : String(j.required),
			            cls: j['class'] || _ALIGN[j.align], extra: {} };
			for (var key in j) {
				if (_OWN[key] === 1 || j[key] == null) continue;
				_c2.extra['data-m-' + key.toLowerCase()] = String(j[key]);   // width → data-m-width, readonly → data-m-readonly …
			}
			_out.push(_c2);
		}
		return _out.length ? _out : null;
	},

	/** 선언 컬럼 하나(id 또는 순번). 없으면 null — 사본이라 고쳐도 데이터셋엔 영향이 없다 */
	getColumnInfo (pIdOrIdx) {
		if (!this._cols) return null;
		var c = (typeof pIdOrIdx === 'number') ? this._cols[pIdOrIdx] : this._colOf(pIdOrIdx);
		return c ? Object.assign({}, c, { extra: Object.assign({}, c.extra) }) : null;
	},
	getColumnCount () { return this._cols ? this._cols.length : 0; },
	_colOf (pCol) {
		if (!this._cols) return null;
		for (var i = 0; i < this._cols.length; i++) if (this._cols[i].id === pCol) return this._cols[i];
		return null;
	},

	/** 행을 선언대로 맞춘다 — 없는 컬럼은 기본값, number 는 숫자. 선언에 없는 키는 그대로 둔다 */
	_shape (pRow) {
		var r = pRow || {};
		if (!this._cols) return r;
		for (var i = 0; i < this._cols.length; i++) {
			var c = this._cols[i];
			if (r[c.id] === undefined) r[c.id] = (c.def !== undefined) ? this._castVal(c, c.def) : (c.type === 'number' ? null : '');
			else r[c.id] = this._castVal(c, r[c.id]);
		}
		return r;
	},

	_castVal (c, v) {
		if (!c || v == null || v === '') return v;
		if (c.type === 'number') { var n = Number(v); return isNaN(n) ? v : n; }
		if (c.type === 'string' && typeof v !== 'string') return String(v);
		return v;                            // date 는 yyyyMMdd 문자열 그대로(포맷은 컴포넌트 몫)
	},

	/** 컬럼 정의가 있으면 타입만 맞춰 준다 — 포맷·표시는 그리드/컴포넌트 몫이다 */
	_cast (pCol, pVal) { return this._castVal(this._colOf(pCol), pVal); },

	/* ── 내부 배관 ─────────────────────────────────────────────────────── */

	/** 이 데이터셋이 속한 frame 엘리먼트(없으면 document) */
	_frameEl () { return this.el.closest('div[data-m-type=frame]') || document; },

	/** 같은 frame 안에서 data-m-dataset="이 id" 를 단 소비자(grid/form/selectbox) 목록 */
	_consumers () {
		var _frame = this._frameEl(), _out = [], _my = this.id;
		if (!_my) return _out;
		var _all = _frame.querySelectorAll('[data-m-dataset]');
		for (var i = 0; i < _all.length; i++) {
			var e = _all[i];
			if (e.getAttribute('data-m-dataset') !== _my) continue;
			if ((e.closest('div[data-m-type=frame]') || document) !== _frame) continue;   // 중첩 frame 의 것은 그 화면 몫
			_out.push({ el: e, id: e.id, type: e.getAttribute('data-m-type') });
		}
		return _out;
	},

	/** 같은 화면(scope)에서 컴포넌트 인스턴스를 찾는다. 엘리먼트로 오면 인스턴스로 바꿔 준다 —
	 *  데이터(list)는 엘리먼트가 아니라 인스턴스가 들고 있다. */
	_find (pId) {
		if (!pId) return null;
		var _sc = moca.$g.getScope(this.el);
		var _t  = (_sc && _sc.get) ? _sc.get(pId) : null;
		if (!_t) return null;
		return _t._comp ? _t._comp : _t;
	},

	/** 붙은 그리드(없으면 null). 매번 조회하되 살아 있는 동안은 캐시를 쓴다. */
	_grid () {
		if (this._gridComp && this._gridComp.el && this._gridComp.el.isConnected) return this._gridComp;
		if (!this.el) return null;                       // 프로토타입에서 읽힌 경우(파사드 생성 등) — 인스턴스가 아니다
		this._gridComp = this._gridId ? this._find(this._gridId) : null;
		return this._gridComp;
	},

	/* 선언 이벤트 속성 — 'data-m-on' + 이름 으로 조립하지 않고 **글자 그대로** 적는다.
	   조립하면 소스에서 data-m-onvaluechanged 를 grep 해도 아무것도 안 나와,
	   사람도 카탈로그 검사기도 "이 속성을 읽는 곳이 없다"고 판단한다(실제로 검사기가 잡았다). */
	_DECL: {
		rowposchanged: 'data-m-onrowposchanged',
		valuechanged : 'data-m-onvaluechanged',
		columnchanged: 'data-m-oncolumnchanged',     // 넥사크로 이름 — valuechanged 와 같은 순간, 같은 내용
		load         : 'data-m-onload',
	},

	/** 이벤트 발사 — on() 콜백과 위 선언 속성을 모두 부른다. setEnableEvent(false) 면 조용히 지나간다 */
	_fire (pName, pDetail) {
		if (pName === 'valuechanged' || pName === 'load') this._feedSelectboxs();   // 통지 여부와 무관하게 콤보는 최신을 본다
		if (!this._enableEvent) return;
		this._fireOne(pName, pDetail);
		if (pName === 'valuechanged') this._fireOne('columnchanged', pDetail);
	},

	_fireOne (pName, pDetail) {
		var _list = this._handlers[pName] || [];
		for (var i = 0; i < _list.length; i++) {
			try { _list[i](pDetail); } catch (e) { console.error('[dataset] ' + pName + ' 핸들러 오류', e); }
		}
		var _attr = this._DECL[pName];
		var _fn = _attr ? moca.$g.nul(this.el.getAttribute(_attr)) : null;
		if (_fn) {
			var _f = moca.$g.resolveFn(_fn);
			if (typeof _f === 'function') _f(pDetail);
		}
	},

	/** 통지 켜기/끄기 — 대량 setValue 때 잠깐 끄고 마지막에 켠다(넥사크로 set_enableevent) */
	setEnableEvent (pOn) { this._enableEvent = (pOn !== false); return this; },
	getEnableEvent ()    { return this._enableEvent; },

	/** reset 용 기준 사본 — 행은 얕게 복사하고 _system.status 는 비운다(D/U 표시가 원본 객체에 찍혀 있어도 되돌아가게) */
	_snapshot (pList) {
		return (pList || []).map(function (r) {
			var c = Object.assign({}, r);
			c._system = Object.assign({}, r._system || {}, { status: '' });
			return c;
		});
	},

	/** 행 상태 기록(자체 배열 경로) — 그리드의 _setRowStatus 와 같은 규약 */
	_status (pRow, pStatus) {
		if (pRow == null) return;
		if (pRow._system == null) pRow._system = {};
		pRow._system.status = pStatus;
	},

	/* ── 붙이기 ──────────────────────────────────────────────────────── */

	/**
	 * 그리드·폼·콤보를 이 데이터셋에 붙인다.
	 *   그리드: 이 데이터셋이 그 그리드의 데이터를 그대로 가리키게 된다(사본을 만들지 않는다). 하나만.
	 *   폼    : 그리드가 붙어 있으면 form 의 data-m-refgrid 를 심어 §19 연동에 위임하고,
	 *           그리드가 없으면 행 이동 때마다 setRowJSON 으로 채운다.
	 *   콤보  : 데이터가 바뀔 때마다 draw({list}) 로 다시 채운다(삭제 표시 행 제외). 코드/이름 키는 콤보의 data-m-cdkey/nmkey.
	 */
	bind (pId) {
		var _t = this._find(pId);
		if (!_t) { console.warn('[dataset] bind 실패 — 찾을 수 없는 id: ' + pId); return this; }
		var _type = _t.getAttribute ? _t.getAttribute('data-m-type') : null;

		if (_type === 'grid') {
			if (this._gridId && this._gridId !== pId && this._grid()) {
				console.warn('[dataset] ' + this.id + ' 에는 이미 그리드 ' + this._gridId + ' 가 붙어 있다 — 그리드는 하나만 붙는다(그리드가 곧 저장소). '
					+ pId + ' 는 무시한다.');
				return this;
			}
			this._gridId   = pId;
			this._gridComp = _t;
			/* 붙기 전에 setData 로 받아 둔 데이터가 있으면 그리드로 넘긴다 —
			   화면이 "데이터 먼저, 바인딩 나중" 순서로 짜도 값이 사라지지 않게. */
			if (this._rows.length && (!_t.list || !_t.list.length)) {
				var _pending = this._rows;
				this._rows = []; this._ori = [];
				this._base = this._snapshot(_pending);
				_t.drawGrid(_pending);
			}
			this._watchGrid(_t);
			/* 이미 붙어 있던 폼들의 refgrid 를 이 그리드로 다시 맞춘다 */
			for (var i = 0; i < this._forms.length; i++) this._linkForm(this._forms[i]);
			return this;
		}

		if (_type === 'form') {
			if (this._forms.indexOf(pId) < 0) this._forms.push(pId);
			this._linkForm(pId);
			return this;
		}

		if (_type === 'selectbox') {
			if (this._selectboxs.indexOf(pId) < 0) this._selectboxs.push(pId);
			this._feedSelectboxs();
			return this;
		}

		console.warn('[dataset] bind 대상은 grid · form · selectbox 여야 한다 — ' + pId + ' (' + _type + ')');
		return this;
	},

	/** 붙였던 것을 뗀다(그리드를 떼면 자체 배열로 돌아간다 — 데이터는 그리드에 남는다) */
	unbind (pId) {
		if (pId === this._gridId) { this._unwatchGrid(); this._gridId = null; this._gridComp = null; return this; }
		var _i = this._forms.indexOf(pId);
		if (_i >= 0) {
			this._forms.splice(_i, 1);
			var _f = this._find(pId);
			if (_f && _f.removeAttribute) _f.removeAttribute('data-m-refgrid');
			return this;
		}
		var _c = this._selectboxs.indexOf(pId);
		if (_c >= 0) this._selectboxs.splice(_c, 1);
		return this;
	},

	_linkForm (pId) {
		var _f = this._find(pId);
		if (!_f) return;
		if (this._gridId) {
			/* §19 에 위임 — 행 선택 → 폼 채움은 document 관찰자가 DOM 을 매번 조회하므로 나중에 심어도 동작한다.
			   그러나 폼 편집 → 그리드 반영(input/change 리스너)은 form 이 **생성 시점에** data-m-refgrid 가 있을 때만 단다(form.js).
			   나중에 심은 폼은 여기서 같은 리스너를 달아 준다 — 안 달면 행 선택은 되는데 고친 값이 안 돌아간다(실측). */
			var _el = _f.el || _f, _had = _el.getAttribute('data-m-refgrid');
			_f.setAttribute('data-m-refgrid', this._gridId);
			if (!_had && !_el._dsSyncAttached && typeof _f._syncRefGrid === 'function') {
				_el._dsSyncAttached = true;
				var _sync = function (e) { _f._syncRefGrid(e); };
				_el.addEventListener('input', _sync);
				_el.addEventListener('change', _sync);
			}
		} else {
			/* 그리드 없이 폼만 붙었는데 행이 없으면 선언 기본값 행 하나로 시작한다 — 조회조건·단건 폼이 바로 채워지게(0번 행 = 단건) */
			if (!this._rows.length) { var _r0 = this._shape({}); _r0._system = { status: '' }; this._rows = [_r0]; this._ori = [Object.assign({}, _r0)]; this._pos = 0; }
			if (this._pos >= 0 && this._rows[this._pos]) _f.setRowJSON(this._rows[this._pos]);
			/* 그리드 없는 데이터셋 — 폼에서 고친 값을 현재 행에 되돌린다(refgrid 가 없으니 여기서 직접) */
			var _fe = _f.el || _f, self = this;
			if (!_fe._dsMapSync) {
				_fe._dsMapSync = true;
				var _sync = function (e) { self._syncFromForm(_f, e); };
				_fe.addEventListener('input', _sync);
				_fe.addEventListener('change', _sync);
			}
		}
	},

	/** 폼 필드 편집 → 현재 행(자체 배열 경로). 값 읽기 규칙은 form.js _syncRefGrid 와 같다(텍스트류는 라이브 값) */
	_syncFromForm (pForm, e) {
		if (this._grid()) return;                                  // 그리드가 붙었으면 refgrid 가 한다
		var _t = e.target, _node = _t && _t.closest ? _t.closest('[data-m-type][data-m-ref]') : null;
		var _fe = pForm.el || pForm;
		if (!_node || !_fe.contains(_node) || !_node._comp) return;
		var _val, _tag = _t.tagName;
		if (_tag === 'SELECT' || _tag === 'TEXTAREA' || (_tag === 'INPUT' && _t.type !== 'checkbox' && _t.type !== 'radio')) _val = _t.value;
		else if (typeof _node._comp.getValue === 'function') _val = _node._comp.getValue();
		else return;
		if (this._pos < 0 || !this._rows[this._pos]) return;
		this.setValue(this._pos, _node.getAttribute('data-m-ref'), _val);
	},

	/**
	 * 목록 없이 만들어질 콤보에 빈 목록을 먼저 준다 — 콤보는 list 가 null 이면 select 를 아예 그리지 않아서,
	 * 데이터셋이 채우기 전에 폼 reset(행 선택 해제) 이 setReadOnly 로 select 를 만지면 죽는다(실측).
	 * 아직 안 만들어진 콤보는 data-m-itemset="[]" 를 심고, 이미 만들어진 콤보는 빈 목록으로 한 번 그린다.
	 */
	_prepSelectbox (pEl) {
		if (!pEl) return;
		if (!pEl._comp) { if (pEl.getAttribute('data-m-itemset') == null && pEl.list == null) pEl.setAttribute('data-m-itemset', '[]'); return; }
		if (!pEl.querySelector('select') && typeof pEl._comp.draw === 'function') { try { pEl._comp.draw({ list: [] }); } catch (e) { } }
	},

	/** 붙은 콤보들을 현재 데이터로 다시 채운다 — 삭제 표시(D)·집계 행은 뺀다 */
	_feedSelectboxs () {
		if (!this._selectboxs || !this._selectboxs.length) return;
		var _list = this.getData().filter(function (r) {
			return !(r && r._system && (r._system.status === 'D' || r._system.agg != null));
		});
		for (var i = 0; i < this._selectboxs.length; i++) {
			var _c = this._find(this._selectboxs[i]);
			if (!_c || typeof _c.draw !== 'function') continue;
			try { _c.draw({ list: _list }); }
			catch (e) { console.warn('[dataset] 콤보 ' + this._selectboxs[i] + ' 채우기 실패 — ' + e.message); }
		}
	},

	/** 그리드의 선택·값 변경을 데이터셋 이벤트로 옮긴다 */
	_watchGrid (pGrid) {
		var self = this;
		if (!pGrid.el || pGrid.el._dsWatched) return;
		pGrid.el._dsWatched = true;

		/* ★ moca:rowselect 의 detail 에는 grid 만 실려 온다(행은 없다) — 선택행은 그리드에 물어본다.
		   detail.row 를 기대하고 쓰면 항상 null 이라 "선택 없음"으로 보인다(실측). */
		pGrid.el.addEventListener('moca:rowselect', function () {
			var _i = self.getRowPosition();
			self._fire('rowposchanged', { dataset: self, row: self.getRow(_i), index: _i });
		});
		pGrid.el.addEventListener('moca:rowclear', function () {
			self._fire('rowposchanged', { dataset: self, row: null, index: -1 });
		});

		/* 값 변경 통지 — 그리드 셀 편집·refgrid 폼 편집이 모두 setCellData 한 곳을 지난다.
		   프로토타입이 아니라 **이 인스턴스의 메서드만** 감싸므로 다른 그리드에는 영향이 없다. */
		if (!pGrid._dsPatched) {
			var _orig = pGrid.setCellData;
			pGrid._dsPatched = true;
			pGrid.setCellData = function (_idx, _col, _val) {
				var _r = _orig.apply(this, arguments);
				self._fire('valuechanged', { dataset: self, index: Number(_idx), column: _col, value: _val });
				return _r;
			};
		}
	},

	_unwatchGrid () {
		var _g = this._gridComp;
		if (_g && _g.el) _g.el._dsWatched = false;   // 리스너는 남지만 새 바인딩에서 중복 등록만 막는다
	},

	/* ── 데이터 ──────────────────────────────────────────────────────── */

	/** 데이터 세팅(선언대로 맞춘 뒤). 그리드가 붙어 있으면 그리드가 그린다(= 데이터는 한 벌뿐이다) */
	setData (pList) {
		var _list = pList || [];
		for (var s = 0; s < _list.length; s++) this._shape(_list[s]);
		var _g = this._grid();
		if (_g) { this._base = this._snapshot(_list); _g.drawGrid(_list); }
		else {
			this._rows = _list;
			this._ori  = [];
			for (var i = 0; i < _list.length; i++) {
				if (_list[i]._system == null) _list[i]._system = { status: '' };
				else if (_list[i]._system.status == null) _list[i]._system.status = '';
				this._ori.push(Object.assign({}, _list[i]));
			}
			this._pos = _list.length ? 0 : -1;
			for (var k = 0; k < this._forms.length; k++) this._linkForm(this._forms[k]);
		}
		this._fire('load', { dataset: this, count: this.getRowCount() });
		return this;
	},

	/** 현재 데이터 배열(그대로 — 사본이 아니다). 삭제 표시(D) 행도 들어 있다 */
	getData ()      { var _g = this._grid(); return _g ? (_g.list || []) : (this._rows || []); },
	getRowCount ()  { var _d = this.getData(); return _d ? _d.length : 0; },
	getRow (pIdx)   { return this.getData()[pIdx] != null ? this.getData()[pIdx] : null; },

	getValue (pIdx, pCol) {
		if (typeof pIdx === 'string') { pCol = pIdx; pIdx = 0; }                 // getValue('키') = 0번 행(단건)
		var _g = this._grid();
		if (_g) return _g.getCellData(pIdx, pCol);
		var _r = this._rows[pIdx];
		return _r ? _r[pCol] : null;
	},

	/** 값 변경 — 상태(U)와 통지까지 함께 처리한다 */
	setValue (pIdx, pCol, pVal) {
		if (typeof pIdx === 'string') { pVal = pCol; pCol = pIdx; pIdx = 0; }   // setValue('키', 값) = 0번 행(단건)
		var _val = this._cast(pCol, pVal);
		var _g = this._grid();
		if (_g) { _g.setCellData(pIdx, pCol, _val); return this; }   // 통지는 감싼 setCellData 가 한다

		var _r = this._rows[pIdx];
		if (!_r) return this;
		_r[pCol] = _val;
		if (!_r._system || _r._system.status !== 'C') this._status(_r, this._isDirty(pIdx) ? 'U' : '');
		this._fire('valuechanged', { dataset: this, index: pIdx, column: pCol, value: _val });
		return this;
	},

	/* ── 단건 — 웹스퀘어 dataMap 대응. 종류 구분 없이 **0번 행**이 단건이다 ── */

	/** 단건 세팅(선언 컬럼대로 맞춘다). 붙은 폼이 채워진다 */
	setMap (pObj) {
		var _row = this._shape(Object.assign({}, pObj || {}));
		return this.setData([_row]);
	},
	/** 단건 객체(사본 아님) — 조회조건 body 로 그대로 보낸다. 비어 있으면 선언 기본값으로 채운 빈 행 */
	getMap () {
		if (!this.getRowCount()) this.setMap({});
		return this.getRow(0);
	},

	/* 넥사크로 이름 — getColumn/setColumn 은 getValue/setValue 와 같다 */
	getColumn (pIdx, pCol)       { return this.getValue(pIdx, pCol); },
	setColumn (pIdx, pCol, pVal) { return this.setValue(pIdx, pCol, pVal); },

	/** 원본값(처음 받았을 때의 값). 신규행이거나 원본이 없으면 undefined */
	getOrgColumn (pIdx, pCol) {
		var _g = this._grid();
		if (_g) return (typeof _g.getCellOriData === 'function') ? _g.getCellOriData(pIdx, pCol) : undefined;
		var _o = this._ori[pIdx];
		return _o ? _o[pCol] : undefined;
	},

	/** 자체 배열 경로의 수정 판정 — 원본과 한 컬럼이라도 다르면 수정이다 */
	_isDirty (pIdx) {
		var _now = this._rows[pIdx], _ori = this._ori[pIdx];
		if (!_now || !_ori) return true;
		for (var k in _now) {
			if (k === '_system') continue;
			if (String(_now[k] == null ? '' : _now[k]) !== String(_ori[k] == null ? '' : _ori[k])) return true;
		}
		return false;
	},

	/** 신규행(상태 C) — 맨 앞에. 선언 컬럼은 기본값으로 채워진다 */
	addRow (pData) { return this.insertRow(0, pData); },

	/** 신규행을 pIdx 자리에 끼운다(상태 C). 선언 컬럼은 기본값으로 채워진다 */
	insertRow (pIdx, pData) {
		var _row = this._shape(Object.assign({}, pData || {}));
		var _g = this._grid();
		if (_g) return _g.addRow(pIdx == null ? 0 : pIdx, _row);
		this._status(_row, 'C');
		var _at = (pIdx == null) ? this._rows.length : Math.max(0, Math.min(pIdx, this._rows.length));
		this._rows.splice(_at, 0, _row);
		this._ori.splice(_at, 0, null);
		this._pos = _at;
		this._fire('rowposchanged', { dataset: this, row: _row, index: this._pos });
		this._feedSelectboxs();
		return _row;
	},

	/**
	 * 삭제 — 신규행(C)은 배열에서 빼고, 서버에 있던 행은 **D 로 표시만** 한다.
	 * ★ 그리드의 removeRow 는 행을 실제로 지운다(삭제 표시는 삭제선택 컬럼이 담당). 그대로 위임하면
	 *   지워진 행이 getDeleted() 에서 사라져 **서버가 삭제를 영영 모른다** — 데이터셋 규약과 어긋난다.
	 *   그래서 C 행만 removeRow 에 맡기고, 나머지는 상태만 D 로 바꾼 뒤 다시 그린다
	 *   (D 행은 그리드가 취소선으로 보여 준다 — moca.css td[data-status="D"]).
	 */
	deleteRow (pIdx) {
		var _g = this._grid();
		if (_g) {
			var _row = _g.list ? _g.list[pIdx] : null;
			if (!_row) return this;
			if (_row._system && _row._system.status === 'C') { _g.removeRow(pIdx); }
			else { _g._setRowStatus(_row, 'D'); _g.redrawGrid(); }
			this._feedSelectboxs();
			return this;
		}
		var _r = this._rows[pIdx];
		if (!_r) return this;
		if (_r._system && _r._system.status === 'C') { this._rows.splice(pIdx, 1); this._ori.splice(pIdx, 1); }
		else this._status(_r, 'D');
		this._feedSelectboxs();
		return this;
	},

	/** 전부 삭제 — 신규행은 빼고 나머지는 D 로 표시(한 번만 다시 그린다) */
	deleteAll () {
		var _g = this._grid();
		var _rows = this.getData();
		for (var i = _rows.length - 1; i >= 0; i--) {
			var r = _rows[i];
			if (r._system && r._system.status === 'C') { _rows.splice(i, 1); if (!_g) this._ori.splice(i, 1); }
			else if (_g) _g._setRowStatus(r, 'D');
			else this._status(r, 'D');
		}
		if (_g) { _g.drawGrid(_rows); } else { this._pos = -1; }
		this._feedSelectboxs();
		return this;
	},

	/** 원복 — 수정분을 원본값으로 되돌린다 */
	restoreRow (pIdx) {
		var _g = this._grid();
		if (_g) { _g.restoreRow(pIdx); this._feedSelectboxs(); return this; }
		var _r = this._rows[pIdx], _o = this._ori[pIdx];
		if (!_r || !_o) return this;
		for (var k in _o) { if (k !== '_system') _r[k] = _o[k]; }
		this._status(_r, '');
		for (var i = 0; i < this._forms.length; i++) this._linkForm(this._forms[i]);
		this._feedSelectboxs();
		return this;
	},

	/** 행 상태 — 'C'(신규) / 'U'(수정) / 'D'(삭제) / ''(그대로) */
	getRowType (pIdx) {
		var _r = this.getRow(pIdx);
		return (_r && _r._system && _r._system.status) ? _r._system.status : '';
	},

	/** 행 상태를 넥사크로 숫자로 — 1 NORMAL · 2 INSERT · 4 UPDATE · 8 DELETE (ROWTYPE_* 상수와 비교한다) */
	getRowTypeCode (pIdx) {
		var _s = this.getRowType(pIdx);
		return _s === 'C' ? this.ROWTYPE_INSERT : _s === 'U' ? this.ROWTYPE_UPDATE : _s === 'D' ? this.ROWTYPE_DELETE : this.ROWTYPE_NORMAL;
	},

	/* ── 현재 행 ──────────────────────────────────────────────────────── */

	getRowPosition () {
		var _g = this._grid();
		if (!_g) return this._pos;
		var _i = _g.getSelectedRowIndex();
		return (_i == null || _i === '' || isNaN(Number(_i))) ? -1 : Number(_i);
	},

	setRowPosition (pIdx) {
		var _g = this._grid();
		if (_g) { _g.setRowSelect(pIdx); return this; }
		this._pos = pIdx;
		for (var i = 0; i < this._forms.length; i++) this._linkForm(this._forms[i]);
		this._fire('rowposchanged', { dataset: this, row: this.getRow(pIdx), index: pIdx });
		return this;
	},

	/* ── 찾기·집계 (삭제 표시 D 행은 뺀다 — 넥사크로에서 삭제행은 보이지 않는 것과 같게) ── */

	/** 문자열 식("SAL >= 4000000 && DEPT == '개발팀'") 또는 함수(row, index)=>boolean 를 판정 함수로 */
	_predicate (pExpr) {
		if (typeof pExpr === 'function') return pExpr;
		if (pExpr == null || String(pExpr).trim() === '') return function () { return true; };
		var _key = String(pExpr);
		if (!this._exprCache[_key]) {
			try { this._exprCache[_key] = new Function('row', 'index', 'with (row) { return (' + _key + '); }'); }
			catch (e) { console.warn('[dataset] 식을 해석할 수 없다 — ' + _key + ' : ' + e.message); this._exprCache[_key] = function () { return false; }; }
		}
		return this._exprCache[_key];
	},

	_live (pIdx) { var _s = this.getRowType(pIdx); return _s !== 'D'; },

	/** 컬럼 값이 같은 첫 행 번호(없으면 -1). 문자열로 비교한다(숫자 100 과 "100" 은 같다) */
	findRow (pCol, pVal, pFrom) {
		var _rows = this.getData();
		for (var i = pFrom || 0; i < _rows.length; i++) {
			if (!this._live(i)) continue;
			if (String(_rows[i][pCol] == null ? '' : _rows[i][pCol]) === String(pVal == null ? '' : pVal)) return i;
		}
		return -1;
	},

	/** 식이 참인 첫 행 번호(없으면 -1) — findRowExpr("SAL >= 4000000") */
	findRowExpr (pExpr, pFrom) {
		var _rows = this.getData(), _p = this._predicate(pExpr);
		for (var i = pFrom || 0; i < _rows.length; i++) {
			if (!this._live(i)) continue;
			try { if (_p(_rows[i], i)) return i; } catch (e) { /* 그 행에 없는 컬럼 등 — 거짓으로 본다 */ }
		}
		return -1;
	},

	/** 식이 참인 행 수 — 식을 안 주면 삭제 표시를 뺀 전체 행 수 */
	getCaseCount (pExpr) {
		var _rows = this.getData(), _p = this._predicate(pExpr), _n = 0;
		for (var i = 0; i < _rows.length; i++) {
			if (!this._live(i)) continue;
			try { if (_p(_rows[i], i)) _n++; } catch (e) { }
		}
		return _n;
	},

	/** 집계 재료 — 식에 맞는 살아 있는 행의 숫자값들 */
	_numbers (pCol, pExpr) {
		var _rows = this.getData(), _p = this._predicate(pExpr), _out = [];
		for (var i = 0; i < _rows.length; i++) {
			if (!this._live(i)) continue;
			try { if (!_p(_rows[i], i)) continue; } catch (e) { continue; }
			var _v = _rows[i][pCol];
			if (_v === '' || _v == null) continue;
			var _n = Number(_v);
			if (!isNaN(_n)) _out.push(_n);
		}
		return _out;
	},
	getSum (pCol, pExpr) { return this._numbers(pCol, pExpr).reduce(function (a, b) { return a + b; }, 0); },
	getAvg (pCol, pExpr) { var _n = this._numbers(pCol, pExpr); return _n.length ? this.getSum(pCol, pExpr) / _n.length : 0; },
	getMax (pCol, pExpr) { var _n = this._numbers(pCol, pExpr); return _n.length ? Math.max.apply(null, _n) : null; },
	getMin (pCol, pExpr) { var _n = this._numbers(pCol, pExpr); return _n.length ? Math.min.apply(null, _n) : null; },

	/* ── 저장 대상 뽑기 (서버 계약은 그리드와 동일) ────────────────────── */

	getModified () { return this._dirty(['C', 'U', 'D'], 'getModifiedJSON'); },
	getCreated ()  { return this._dirty(['C'],           'getCreateJSON'); },
	getUpdated ()  { return this._dirty(['U'],           'getUpdateJSON'); },
	getDeleted ()  { return this._dirty(['D'],           'getDeleteJSON'); },

	_dirty (pStatuses, pGridFn) {
		var _g = this._grid();
		if (_g && typeof _g[pGridFn] === 'function') return _g[pGridFn]();
		var _out = [];
		for (var i = 0; i < this._rows.length; i++) {
			var _s = this.getRowType(i);
			if (pStatuses.indexOf(_s) >= 0) _out.push(this._rows[i]);
		}
		return _out;
	},

	/**
	 * 저장 성공 뒤 — 변경분을 확정한다(넥사크로 applyChange).
	 * D 행은 없애고, C/U 행은 상태를 비워 지금 값이 새 원본이 된다. 이걸 안 부르면 저장한 행이 다음 getModified() 에 또 나온다.
	 */
	applyChange () {
		var _g = this._grid(), _keep = [], _rows = this.getData();
		for (var i = 0; i < _rows.length; i++) {
			var r = _rows[i];
			if (r._system && r._system.status === 'D') continue;
			if (_g) _g._setRowStatus(r, ''); else this._status(r, '');
			_keep.push(r);
		}
		if (_g) { this._base = this._snapshot(_keep); _g.drawGrid(_keep); this._fire('load', { dataset: this, count: this.getRowCount() }); }
		else this.setData(_keep);
		return this;
	},

	/**
	 * 필수값 검사 — 두 가지를 **모두** 본다.
	 *   ① 그리드가 붙어 있으면 그리드 자신의 검사(셀 단위 required)
	 *   ② 컬럼 선언의 required — 그리드 컬럼에 required 를 안 걸어도 데이터셋 정의만으로 걸린다.
	 * ①만 하면 "선언에 required 를 적었는데 그냥 통과한다"가 된다(실측에서 그렇게 새어 나갔다).
	 */
	validate () {
		var _g = this._grid();
		if (_g && typeof _g.validate === 'function' && !_g.validate()) return false;
		if (!this._cols) return true;
		var _rows = this.getData();
		for (var i = 0; i < _rows.length; i++) {
			if (this.getRowType(i) === 'D') continue;
			for (var c = 0; c < this._cols.length; c++) {
				var _col = this._cols[c];
				if (String(_col.required) !== 'true') continue;
				if (moca.$g.isEmpty(_rows[i][_col.id])) {
					moca.$g.alert((_col.label || _col.id) + ' 은(는) 필수입니다. (' + (i + 1) + '행)');
					if (_g && typeof _g.setRowSelect === 'function') { try { _g.setRowSelect(i); } catch (e) {} }
					return false;
				}
			}
		}
		return true;
	},

	/** 전부 비운다(화면에서도 사라진다). 그리드 없이 폼만 붙은 데이터셋은 기본값 행 하나로 돌아간다(폼이 비지 않게) */
	clear () { return (!this._grid() && this._forms.length) ? this.setMap({}) : this.setData([]); },

	/** 편집분을 버리고 처음 받은 상태로 — 그리드가 붙었으면 그리드 원본으로 다시 그린다 */
	reset () {
		var _g = this._grid();
		if (_g) {
			/* 그리드의 ori_list 는 drawGrid 마다 다시 잡히고(addRow 뒤엔 신규행까지 원본이 된다) D 표시가 같은 객체에 찍히므로
			   기준이 못 된다(실측) — setData/applyChange 때 떠 둔 기준 사본으로 되돌린다 */
			_g.drawGrid(this._snapshot(this._base || []));
			this._fire('load', { dataset: this, count: this.getRowCount() });
			return this;
		}
		var _back = [];
		for (var i = 0; i < this._ori.length; i++) if (this._ori[i]) _back.push(Object.assign({}, this._ori[i]));
		return this.setData(_back);
	},

	/* ── 이벤트 등록(선언 속성 대신 코드로 붙일 때) ────────────────────── */

	on (pName, pFn)  { (this._handlers[pName] = this._handlers[pName] || []).push(pFn); return this; },
	off (pName, pFn) {
		var _l = this._handlers[pName]; if (!_l) return this;
		if (!pFn) { this._handlers[pName] = []; return this; }
		var _i = _l.indexOf(pFn); if (_i >= 0) _l.splice(_i, 1);
		return this;
	},
};

/**
 * Dataset — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Dataset extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, DATASET_EL_FACADE);
		div._comp = this;
		this._renderDataset();
	}
}

for (const _k of Object.keys(datasetProto)) {
	Object.defineProperty(Dataset.prototype, _k, {
		value: datasetProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

const DATASET_EL_FACADE = Component.buildElementFacade(Dataset);

/* 넥사크로 속성 이름 — rowposition(현재 행, 대입 가능) · rowcount(행 수). 메서드의 별칭이다.
 * ★ 파사드(buildElementFacade) 생성 **뒤**에 정의한다 — 파사드는 프로토타입 속성을 훑으며 값을 읽는데,
 *   getter 를 프로토타입에서 읽으면 인스턴스 없이 실행되어 예외가 나고 플러그인 등록이 통째로 실패한다(실측). */
Object.defineProperty(Dataset.prototype, 'rowposition', {
	get () { return this.getRowPosition(); },
	set (v) { this.setRowPosition(v); },
	configurable: true, enumerable: false,
});
Object.defineProperty(Dataset.prototype, 'rowcount', {
	get () { return this.getRowCount(); },
	configurable: true, enumerable: false,
});


/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('dataset', Dataset);
