/*
 * output — 보기 전용 값 컴포넌트 (2026-09-26 신설 — 구 <span data-m-ref> 예외 폐지)
 * --------------------------------------------------------------------------
 * <div data-m-type="output" data-m-ref="AMOUNT"></div>
 * <div data-m-type="output" data-m-ref="REG_DT" data-m-datatype="date" data-m-displayformat="yyyy.MM.dd"></div>
 *
 * 값을 글자로 보여 준다(입력 상자 아님). 보기 폼(data-m-variant="view")의 값 자리가 기본 용도다.
 * 종전 값 자리는 data-m-type 없는 <span data-m-ref> 였다 — 값을 담는 필드 중 유일하게 컴포넌트가 아니어서
 * 표시 가공을 할 주체가 없었고, 그리드는 17,340 인데 상세 보기는 17340 이었다(span 의 displayfunction 도 조용히 무시).
 *
 * 표시 글자 결정 순서(먼저 걸리는 하나):
 *   1. 자기 data-m-displayfunction
 *   2. 자기 data-m-datatype — money(쉼표) · date(하이픈). date 는 자기 data-m-displayformat 도 읽는다
 *   3. 참조 그리드 컬럼 — 가장 가까운 폼의 data-m-refgrid 그리드에서 data-m-ref 와 같은 컬럼의 표시 함수
 *      (그리드에 data-m-datatype 만 줘도 grid._applyColDataType 이 표시 함수를 채워 두므로 그대로 따라온다)
 *   4. 원본 그대로
 * 방어: 표시 함수가 없거나 예외 → 원본. 결과가 HTML 모양이면 원본(버튼 마크업을 만드는 그리드 컬럼이 글자로 새지 않게).
 * 글자는 textContent 로 넣는다 — HTML 을 해석하지 않는다. 빈 값은 비워 두고 CSS 가 「—」 를 보인다.
 *
 * getValue() 는 원본(가공 전) 값. 폼 getRowJSON 은 output 을 모으지 않는다(보기 값은 보낼 것이 아니다).
 */
const outputProto = {
	_renderOutput() {
		this.el.classList.add('moca_output');
		this._value = '';
		this.el.textContent = '';
	},

	/** 원본 값 — 표시 가공 전 그대로 */
	getValue() { return this._value == null ? '' : this._value; },

	/** 값 설정 — 원본을 두고 표시 글자를 정해 글자로 넣는다 */
	setValue(_v) {
		this._value = (_v === undefined || _v === null) ? '' : _v;
		var _s = String(this._value);
		this.el.textContent = (_s === '') ? '' : this._displayText(this._value);
	},

	/* 폼 일괄 잠금(setReadOnly duck-typing) 편입 — 보기 전용이라 할 일이 없다 */
	setReadOnly() { },

	/** 표시 글자 — 위 머리 주석의 결정 순서 */
	_displayText(_v) {
		var el = this.el, _ref = el.getAttribute('data-m-ref') || '';
		var _raw = String(_v);
		var _run = function (fnName, a2, a3, a4) {
			try {
				var fn = moca.$g.resolveFn(fnName);
				if (typeof fn !== 'function') return null;
				var r = fn(_v, a2, a3, a4);
				if (r === undefined || r === null) return null;
				r = String(r);
				return /<[a-z!\/]/i.test(r) ? null : r;          // HTML 을 만드는 표시 함수 — 글자로 쓰지 않는다
			} catch (e) { return null; }
		};
		/* 자기 속성을 dateFormatter 가 읽게 하는 어댑터 — 그리드 컬럼(td)과 같은 모양 {cellInfo:{[ref]: el}} */
		var _self = { cellInfo: {} }; _self.cellInfo[_ref] = el;

		// 1. 자기 표시 함수
		var _df = String(el.getAttribute('data-m-displayfunction') || '').trim();
		if (_df && _df !== 'null') { var r1 = _run(_df, _self, -1, _ref); return r1 == null ? _raw : r1; }

		// 2. 자기 데이터 종류
		var _dt = String(el.getAttribute('data-m-datatype') || '').trim().toLowerCase();
		var _map = moca.$g._DATATYPE_FN || {};
		if (_map[_dt]) { var r2 = _run(_map[_dt], _self, -1, _ref); return r2 == null ? _raw : r2; }

		// 3. 참조 그리드 컬럼
		var _grd = this._refGrid();
		var _td = (_grd && _grd.cellInfo && _ref) ? _grd.cellInfo[_ref] : null;
		if (_td && _td.getAttribute) {
			var _gdf = String(_td.getAttribute('data-m-displayfunction') || '').trim();
			if (_gdf && _gdf !== 'null') { var r3 = _run(_gdf, _grd, -1, _ref); if (r3 != null) return r3; }
		}

		// 4. 원본
		return _raw;
	},

	/** 가장 가까운 폼의 참조 그리드(data-m-refgrid) — 없으면 null */
	_refGrid() {
		var _f = this.el.closest('[data-m-type="form"]');
		var _fc = _f && _f._comp;
		if (!_fc || typeof _fc._resolveRefGrid !== 'function') return null;
		try { return _fc._resolveRefGrid(); } catch (e) { return null; }
	},
};

/*
 * Output — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Output extends Component {
	constructor(div) {
		super(div);                                       // this.el = div, el._comp = this, 등록
		Object.setPrototypeOf(div, OUTPUT_EL_FACADE);     // form 의 엘리먼트 직접 호출(node.setValue) 위임
		div._comp = this;
		this._renderOutput();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(outputProto)) {
	Object.defineProperty(Output.prototype, _k, {
		value: outputProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const OUTPUT_EL_FACADE = Component.buildElementFacade(Output);

/* frame 지연 로딩용 자기등록 */
Component.register('output', Output);
