/*
 * transaction — 선언형 트랜잭션 (2026-09-11 지시)
 * --------------------------------------------------------------------------
 * 위치: vendor/moca/plugins/ — 코어가 아니다. 쓰는 화면이 있을 때만 지연 로드되고, 안 쓰면 한 바이트도 받지 않는다.
 *
 * 통신할 것을 HTML 에 **선언**해 두고 execute() 만 부른다. 종전의 moca.$t.exe({url, data, callback}) 호출은 그대로 되고,
 * 이것은 그 위에 얹은 선언 껍데기다 — 실제 통신·CSRF·프로그레스·타임아웃은 전부 moca.$t.exe 가 한다.
 *
 *   <!-- 조회: 요청 = ds_cond 의 0번 행(단건) → body, 응답 목록 → ds_code -->
 *   <div data-m-type="transaction" id="tx_list" data-m-url="/common/select.do"
 *        data-m-queryid="selectTdemoCodeAdminList" data-m-request="ds_cond" data-m-response="ds_code"></div>
 *
 *   <!-- 저장: 요청 = ds_code 의 변경분(C/U/D) → list, 성공하면 확정(applyChange) 후 tx_list 재실행 -->
 *   <div data-m-type="transaction" id="tx_save" data-m-url="/common/save.do"
 *        data-m-insertqueryid="insertTdemoCodeAdmin" data-m-updatequeryid="updateTdemoCodeAdmin" data-m-deletequeryid="deleteTdemoCodeAdmin"
 *        data-m-request="ds_code" data-m-confirmmsg="저장하시겠습니까?" data-m-successmsg="저장되었습니다."
 *        data-m-applychange="true" data-m-then="tx_list"></div>
 *
 *   $p.get('tx_list').execute();                 // Promise — await 로 응답을 받을 수도 있다
 *   $p.get('tx_list').execute({ USE_YN: 'Y' });  // 조회조건에 덧붙일 값
 *
 * ── 요청 데이터를 만드는 규칙(data-m-send) ─────────────────────────
 *   auto(기본) — 저장 쿼리(insert/update/delete)가 있거나 url 에 save 가 있으면 modified, 아니면 map
 *   map        — data-m-request 의 **단건**(데이터셋 0번 행 · 폼 getRowJSON · 그리드 선택행)을 body 로. _system 은 뺀다
 *   modified   — data-m-request 의 **변경분**(데이터셋 getModified · 그리드 getModifiedJSON)을 list 로. 없으면 emptymsg 로 안내하고 보내지 않는다
 *   all        — data-m-request 의 **전체 행**을 list 로
 *
 * ── 응답을 넣는 규칙(data-m-response) ──────────────────────────────
 *   "ds_code" 또는 "ds_code:selectTdemoCodeAdminList" — 응답에서 키(생략하면 queryId → list → list1 → data1 → 배열이 하나뿐이면 그것)로
 *   꺼내 데이터셋(setData / 객체면 setMap)·그리드(drawGrid)·폼(setRowJSON)에 넣는다. 쉼표로 여러 개.
 *
 * 속성: data-m-url(기본 /common/select.do) · data-m-queryid · data-m-insertqueryid/updatequeryid/deletequeryid
 *       data-m-request · data-m-send · data-m-response · data-m-confirmmsg · data-m-successmsg · data-m-emptymsg
 *       data-m-applychange("true" — 성공 시 request 데이터셋 applyChange) · data-m-then(성공 뒤 이어 실행할 트랜잭션 id, 쉼표) · data-m-progress("false")
 * 이벤트: data-m-onbefore(fn({transaction, data}) — false 를 돌려주면 중단) · data-m-onsuccess(fn({transaction, res, data})) · data-m-onerror(fn({transaction, error})) · data-m-onafter
 * 메서드: execute([extra]) · getRequestData([extra]) · on/off
 */
const transactionProto = {

	_renderTransaction () {
		this.el.style.display = 'none';     // 통신 선언만 있는 컴포넌트 — 그릴 것이 없다
		this._handlers = {};
	},

	/* 선언 이벤트 속성 — 글자 그대로 적는다(조립하면 카탈로그 검사기가 "읽는 곳이 없다"고 본다) */
	_DECL: {
		before : 'data-m-onbefore',
		success: 'data-m-onsuccess',
		error  : 'data-m-onerror',
		after  : 'data-m-onafter',
	},

	_attr (pName) { return moca.$g.nul(this.el.getAttribute(pName)); },

	/** 이벤트 발사 — on() 콜백과 선언 속성을 모두 부른다. 하나라도 false 를 돌려주면 false(before 중단용) */
	_fire (pName, pDetail) {
		var _stop = false;
		var _list = this._handlers[pName] || [];
		for (var i = 0; i < _list.length; i++) {
			try { if (_list[i](pDetail) === false) _stop = true; } catch (e) { console.error('[transaction] ' + pName + ' 핸들러 오류', e); }
		}
		var _fn = this._attr(this._DECL[pName]);
		if (_fn) {
			var _f = moca.$g.resolveFn(_fn);
			if (typeof _f === 'function' && _f(pDetail) === false) _stop = true;
		}
		return !_stop;
	},

	/** 같은 화면(scope)의 컴포넌트 인스턴스 */
	_find (pId) {
		if (!pId) return null;
		var _sc = moca.$g.getScope(this.el);
		var _t  = (_sc && _sc.get) ? _sc.get(pId) : null;
		if (!_t) return null;
		return _t._comp ? _t._comp : _t;
	},

	/* ── 요청 데이터 ──────────────────────────────────────────────── */

	_url () { return this._attr('data-m-url') || '/common/select.do'; },

	_mode (pData) {
		var m = (this._attr('data-m-send') || 'auto').toLowerCase();
		if (m !== 'auto') return m;
		return (pData.insertQueryId || pData.updateQueryId || pData.deleteQueryId || /save/i.test(this._url())) ? 'modified' : 'map';
	},

	/** 단건 — 데이터셋 0번 행 · 폼 getRowJSON · 그리드 선택행 */
	_rowOf (pComp) {
		if (typeof pComp.getMap === 'function') return pComp.getMap();
		if (typeof pComp.getRowJSON === 'function') return pComp.getRowJSON();
		if (typeof pComp.getSelectedRowJSON === 'function') return pComp.getSelectedRowJSON() || {};
		return {};
	},
	_listOf (pComp) {
		if (typeof pComp.getData === 'function') return pComp.getData() || [];
		if (pComp.list) return pComp.list;
		if (typeof pComp.getRowJSON === 'function') return [pComp.getRowJSON()];
		return [];
	},
	_modifiedOf (pComp) {
		if (typeof pComp.getModified === 'function') return pComp.getModified() || [];
		if (typeof pComp.getModifiedJSON === 'function') return pComp.getModifiedJSON() || [];
		return this._listOf(pComp);
	},
	/** _system 을 뺀 얕은 사본 — 조회조건 body 에 행 상태가 실려 갈 이유가 없다 */
	_plain (pRow) {
		var _o = {};
		for (var k in (pRow || {})) if (k !== '_system') _o[k] = pRow[k];
		return _o;
	},

	/**
	 * execute 가 실제로 보낼 데이터 — 디버깅·미리보기용으로 따로 부를 수 있다.
	 *   { queryId?, insertQueryId?, updateQueryId?, deleteQueryId?, body?(map) | list?(modified/all) }
	 */
	getRequestData (pExtra) {
		var _data = {};
		var _q = this._attr('data-m-queryid');
		if (_q) _data.queryId = _q;
		/* 속성 이름은 글자 그대로 — 조립하면 카탈로그 검사기가 "읽는 곳이 없다"고 본다 */
		var _ins = this._attr('data-m-insertqueryid'), _upd = this._attr('data-m-updatequeryid'), _del = this._attr('data-m-deletequeryid');
		if (_ins) _data.insertQueryId = _ins;
		if (_upd) _data.updateQueryId = _upd;
		if (_del) _data.deleteQueryId = _del;
		var _mode = this._mode(_data);
		var _src  = this._attr('data-m-request');
		var _comp = _src ? this._find(_src) : null;
		if (_src && !_comp) console.warn('[transaction] ' + this.id + ' — data-m-request 를 찾을 수 없다: ' + _src);
		if (_comp) {
			if (_mode === 'map')      _data.body = this._plain(this._rowOf(_comp));
			else if (_mode === 'all') _data.list = this._listOf(_comp);
			else                      _data.list = this._modifiedOf(_comp);
		}
		if (pExtra && typeof pExtra === 'object') {
			if (_mode === 'map') _data.body = Object.assign(_data.body || {}, pExtra);
			else Object.assign(_data, pExtra);
		}
		return _data;
	},

	/* ── 실행 ─────────────────────────────────────────────────────── */

	/**
	 * 통신 실행 — Promise(응답). 순서: 요청 데이터 → (변경분 없으면 안내 후 중단) → onbefore(false 면 중단) → confirmmsg →
	 * moca.$t.exe → 응답을 data-m-response 대상에 넣기 → applychange → successmsg → onsuccess → then 트랜잭션 → onafter
	 * 실패: onerror → onafter → reject(await 쪽 try/catch 로 전파). 중단은 null 로 resolve 한다.
	 */
	execute (pExtra) {
		var self = this;
		var _data = this.getRequestData(pExtra);
		var _mode = this._mode(_data);
		if (_mode === 'modified' && _data.list && !_data.list.length) {
			moca.$g.alert(this._attr('data-m-emptymsg') || '변경된 내용이 없습니다.');
			return Promise.resolve(null);
		}
		if (!this._fire('before', { transaction: this, data: _data })) return Promise.resolve(null);

		var _run = function () {
			return moca.$t.exe({
				url: self._url(),
				data: _data,
				progress: self._attr('data-m-progress') !== 'false',
				footer: self._attr('data-m-footer') !== 'false',
			}).then(function (res) {
				self._deliver(res, _data);
				if (self._attr('data-m-applychange') === 'true' && _mode !== 'map') {
					var _req = self._find(self._attr('data-m-request'));
					if (_req && typeof _req.applyChange === 'function') _req.applyChange();
				}
				var _msg = self._attr('data-m-successmsg');
				if (_msg) moca.$g.alert(_msg);
				self._fire('success', { transaction: self, res: res, data: _data });
				var _then = self._attr('data-m-then');
				var _chain = Promise.resolve();
				if (_then) _then.split(',').forEach(function (id) {
					id = id.trim(); if (!id) return;
					var _tx = self._find(id);
					if (_tx && typeof _tx.execute === 'function') _chain = _chain.then(function () { return _tx.execute(); });
					else console.warn('[transaction] ' + self.id + ' — data-m-then 을 찾을 수 없다: ' + id);
				});
				return _chain.then(function () { self._fire('after', { transaction: self, res: res, data: _data }); return res; });
			}).catch(function (err) {
				self._fire('error', { transaction: self, error: err, data: _data });
				self._fire('after', { transaction: self, error: err, data: _data });
				throw err;
			});
		};

		var _confirm = this._attr('data-m-confirmmsg');
		if (!_confirm) return _run();
		return new Promise(function (resolve, reject) {
			moca.$g.confirm(_confirm, function () { _run().then(resolve, reject); }, function () { resolve(null); });
		});
	},

	/** 응답 → data-m-response 대상(데이터셋·그리드·폼). "id" 또는 "id:응답키", 쉼표로 여러 개 */
	_deliver (pRes, pData) {
		var _spec = this._attr('data-m-response');
		if (!_spec) return;
		var self = this;
		_spec.split(',').forEach(function (item) {
			var _p = item.trim().split(':');
			var _id = _p[0].trim(), _key = (_p[1] || '').trim();
			if (!_id) return;
			var _comp = self._find(_id);
			if (!_comp) { console.warn('[transaction] ' + self.id + ' — data-m-response 를 찾을 수 없다: ' + _id); return; }
			var _rows = self._pick(pRes, _key || pData.queryId);
			if (_rows == null) { console.warn('[transaction] ' + self.id + ' — 응답에서 ' + (_key || pData.queryId || '목록') + ' 을 찾지 못했다'); return; }
			if (typeof _comp.setData === 'function') { if (Array.isArray(_rows)) _comp.setData(_rows); else if (typeof _comp.setMap === 'function') _comp.setMap(_rows); else _comp.setData([_rows]); }
			else if (typeof _comp.drawGrid === 'function') _comp.drawGrid(Array.isArray(_rows) ? _rows : [_rows]);
			else if (typeof _comp.setRowJSON === 'function') _comp.setRowJSON(Array.isArray(_rows) ? (_rows[0] || {}) : _rows);
			else console.warn('[transaction] ' + self.id + ' — ' + _id + ' 에 응답을 넣을 방법이 없다(dataset·grid·form 만)');
		});
	},

	/** 응답에서 목록 꺼내기 — 키 → queryId 매핑(moca.$t.exe 가 {queryId: rows} 로 돌려준다) → list/list1/data1 → 배열이 하나뿐이면 그것 */
	_pick (pRes, pKey) {
		if (!pRes || typeof pRes !== 'object') return null;
		var _body = (pRes.body && typeof pRes.body === 'object') ? pRes.body : null;
		if (pKey) {
			if (pRes[pKey] != null) return pRes[pKey];
			if (_body && _body[pKey] != null) return _body[pKey];
		}
		var _cands = ['list', 'list1', 'data1'];
		for (var i = 0; i < _cands.length; i++) {
			if (pRes[_cands[i]] != null) return pRes[_cands[i]];
			if (_body && _body[_cands[i]] != null) return _body[_cands[i]];
		}
		var _arr = Object.keys(pRes).filter(function (k) { return Array.isArray(pRes[k]); });
		return _arr.length === 1 ? pRes[_arr[0]] : null;
	},

	/* ── 이벤트 등록(선언 속성 대신 코드로 붙일 때) ──────────────── */
	on (pName, pFn)  { (this._handlers[pName] = this._handlers[pName] || []).push(pFn); return this; },
	off (pName, pFn) {
		var _l = this._handlers[pName]; if (!_l) return this;
		if (!pFn) { this._handlers[pName] = []; return this; }
		var _i = _l.indexOf(pFn); if (_i >= 0) _l.splice(_i, 1);
		return this;
	},
};

/**
 * Transaction — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Transaction extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, TRANSACTION_EL_FACADE);
		div._comp = this;
		this._renderTransaction();
	}
}

for (const _k of Object.keys(transactionProto)) {
	Object.defineProperty(Transaction.prototype, _k, {
		value: transactionProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

const TRANSACTION_EL_FACADE = Component.buildElementFacade(Transaction);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('transaction', Transaction);
