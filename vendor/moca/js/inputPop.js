/*
 * inputPop — input + 돋보기(팝업호출) 버튼 컴포넌트
 * --------------------------------------------------------------------------
 * <div data-m-type="inputPop" id="ipp_user" data-m-onclick="$p.fn_openUserPop"></div>
 *
 * - 돋보기 클릭(또는 input 에서 Enter) → data-m-onclick 화면함수를 "인스턴스 인자"로 호출: fn(comp)
 * - 팝업은 화면함수 안에서 comp.openPop({ popup.open 옵션 그대로 }) 로 연다.
 *   openPop 은 pass-through — id('POP_'+컴포넌트id)/modal 기본값만 보정하고 popup.open 에 위임.
 * - 리턴 데이터 구조는 팝업마다 다르므로 결과 반영은 화면 callback 몫 (comp.setValue 등).
 */
const inputPopProto = {

	_renderInputPop() {
		var o = this.el;
		var _id       = moca.$g.nul(o.getAttribute('id'));
		var _value    = moca.$g.nul(o.getAttribute('data-m-value'));
		var _scopeId  = moca.$g.nul(o.getAttribute('data-m-scopeid'));
		var _phold    = moca.$g.nul(o.getAttribute('data-m-placeholder'));
		var _maxLen   = moca.$g.nul(o.getAttribute('data-m-maxlength'));
		var _readonly = (moca.$g.nul(o.getAttribute('data-m-readonly')) === 'true');

		var _maxLenStr = _maxLen.trim() !== '' ? ' maxlength="' + _maxLen + '"' : '';
		var _pholdStr  = _phold.trim()  !== '' ? ' placeholder="' + _phold + '"' : '';

		/* 런타임 인라인 핸들러 — §8-4: scopeId.get('컴포넌트id').method 패턴 (타깃은 항상 컴포넌트 id) */
		var _call = _scopeId + ".get('" + _id + "')._onIconClick()";

		var _html = '';
		_html += '<input type="text" id="input_' + _id + '" autocomplete="off"'
		      +  ' value="' + _value + '"' + _maxLenStr + _pholdStr
		      +  (_readonly ? ' readonly' : '')
		      +  ' onkeydown="if(event.key==\'Enter\'){' + _call + ';}">';
		_html += '<button type="button" class="moca_ipp_btn" title="검색"'
		      +  (_readonly ? ' disabled' : '')
		      +  ' onclick="' + _call + '"></button>';
		o.innerHTML = _html;
	},

	/* 내부: 돋보기 클릭/Enter — data-m-onclick 화면함수를 인스턴스 인자로 호출 */
	_onIconClick() {
		if (this.getAttribute('data-m-readonly') === 'true') return;
		var _fnName = moca.$g.nul(this.getAttribute('data-m-onclick'));
		if (_fnName.trim() === '') return;
		var _fn = moca.$g.resolveFn(_fnName);
		if (typeof _fn === 'function') _fn(this);
	},

	/* popup.open pass-through — 옵션 체계는 popup.open 과 동일(별도 옵션 없음), 기본값만 보정.
	   여는 스코프는 DOM(이 컴포넌트가 속한 frame)에서 확정해 넘긴다 — 포커스 추측 금지(popup.js 주석 참조) */
	openPop(_option) {
		var _opt = Object.assign({}, _option || {});
		if (!_opt.id) _opt.id = 'POP_' + this.id;
		if (_opt.modal === undefined) _opt.modal = 'true';
		popup.open(_opt, moca.$g.getScope(this));
	},

	getValue() {
		var _input = this.querySelector('input[type=text]');
		return _input ? _input.value : '';
	},

	setValue(_value) {
		var _input = this.querySelector('input[type=text]');
		if (!_input) return;
		_value = (_value === null || _value === undefined) ? '' : String(_value);
		_input.value = _value;
		_input.setAttribute('value', _value);
	},

	/* form 일괄 setReadOnly(§15 duck-typing) 편입 — input readonly + 돋보기 버튼 disabled */
	setReadOnly(_bool) {
		var _b     = (_bool === true || _bool === 'true');
		var _input = this.querySelector('input[type=text]');
		var _btn   = this.querySelector('.moca_ipp_btn');
		if (_b) {
			this.setAttribute('data-m-readonly', true);
			if (_input) _input.setAttribute('readonly', '');
			if (_btn)   _btn.disabled = true;
		} else {
			this.removeAttribute('data-m-readonly');
			if (_input) _input.removeAttribute('readonly');
			if (_btn)   _btn.disabled = false;
		}
	},

};

/*
 * InputPop — Component 기반 클래스. this = 인스턴스, this.el = DOM. (Input/Grid 와 동일 패턴)
 */
class InputPop extends Component {
	static fieldWidth = true;   // data-m-width 로 폭을 고른다(Component._applyFieldWidth)
	constructor(div) {
		super(div);                                         // this.el = div, el._comp = this, 등록
		Object.setPrototypeOf(div, INPUTPOP_EL_FACADE);     // 레거시/form 의 엘리먼트 직접 호출 위임(공유 facade)
		div._comp = this;
		this._renderInputPop();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(inputPopProto)) {
	Object.defineProperty(InputPop.prototype, _k, {
		value: inputPopProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const INPUTPOP_EL_FACADE = Component.buildElementFacade(InputPop);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('inputPop', InputPop);
