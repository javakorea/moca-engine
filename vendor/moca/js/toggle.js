/*
 * toggle — 범용 ON/OFF 토글 스위치 컴포넌트
 * --------------------------------------------------------------------------
 * <div data-m-type="toggle" id="useYn" label="사용여부" data-m-onoff="on"
 *      data-m-onchange="$p.fn_useYnChange" data-m-truevalue="Y" data-m-falsevalue="N"></div>
 *
 * - 라벨(선택) + 트랙/노브 스위치. 클릭 시 ON↔OFF 전환 후 data-m-onchange 화면함수 호출: fn(comp, onoff)
 * - 상태 규약: 상태는 어디서나 'on'/'off' 문자열 — 속성 data-m-onoff="on|off"(초기상태이자 현재상태 표시,
 *   토글 시마다 갱신 — DOM 만 봐도 상태 확인), 인스턴스 comp.onoff, onchange 두 번째 인자 모두 동일.
 *   ⚠ 'off' 도 truthy 이므로 판정은 반드시 comp.onoff === 'on' 또는 comp.isOn() 으로 한다.
 * - 값 규약: getValue() 는 data-m-truevalue/falsevalue 지정 시 그 값(예: 'Y'/'N'), 미지정 시 'on'/'off'
 * - 헤더(frame 밖)에서도 쓰므로 스코프(scopeId) 의존 없음 — 클릭 핸들러는 클로저 addEventListener.
 *   (data-m-onchange 는 moca.$g.resolveFn 의 window 점경로 해석 — "$p.fn"/전역 "fn" 모두 가능)
 * - 외형 변형은 CSS 클래스로만 입힌다 — 예: 헤더 테마 토글은 class="moca_toggle_theme" 로 해/달 아이콘.
 *
 * 속성: label(생략/"" 시 라벨 없음)
 *       onoff("on"|"off" — 초기상태, 기본 "off". 이후 토글 시마다 현재상태로 갱신됨)
 *       data-m-truevalue / data-m-falsevalue(getValue 반환값, 기본 'on'/'off')
 *       data-m-onchange(사용자 클릭으로 상태가 바뀐 뒤 호출: fn(comp, onoff). setValue 로는 미발화)
 *       data-m-readonly("true" 면 비활성)
 */
const toggleProto = {

	_renderToggle() {
		var o = this.el;
		o.classList.add('moca_toggle');
		var _label = moca.$g.nul(o.getAttribute('data-m-label'));
		var _html = '';
		if (_label !== '') _html += '<span class="mtg_label">' + _label + '</span>';
		_html += '<button type="button" class="mtg_switch" role="switch"><span class="mtg_knob"></span></button>';
		o.innerHTML = _html;
		this.onoff = (o.getAttribute('data-m-onoff') === 'on') ? 'on' : 'off';
		if (o.getAttribute('data-m-readonly') === 'true') this.setReadOnly(true);
		this._syncView();
		var self = this;
		o.querySelector('.mtg_switch').addEventListener('click', function () {
			self.onoff = (self.onoff === 'on') ? 'off' : 'on';
			self._syncView();
			var _fn = moca.$g.resolveFn(moca.$g.nul(self.el.getAttribute('data-m-onchange')));
			if (typeof _fn === 'function') _fn(self, self.onoff);
		});
	},

	_trueValue()  { return this.el.getAttribute('data-m-truevalue')  || 'on'; },
	_falseValue() { return this.el.getAttribute('data-m-falsevalue') || 'off'; },

	/** 현재 ON 여부 (boolean) — 'off' 문자열은 truthy 라 if(comp.onoff) 대신 이걸 쓴다 */
	isOn() { return this.onoff === 'on'; },

	/** 현재 값 — ON 이면 truevalue, OFF 면 falsevalue (미지정 시 'on'/'off') */
	getValue() { return this.isOn() ? this._trueValue() : this._falseValue(); },

	/* 값/표시만 변경 — onchange 미발화 (초기 세팅·취소 원복용).
	   true/'on'/truevalue('Y' 등) → ON, 그 외 → OFF */
	setValue(_value) {
		this.onoff = (_value === true || _value === 'on' || String(_value) === String(this._trueValue())) ? 'on' : 'off';
		this._syncView();
	},

	/* form 일괄 setReadOnly(§15 duck-typing) 편입 — 스위치 버튼 disabled */
	setReadOnly(_bool) {
		var _b   = (_bool === true || _bool === 'true');
		var _btn = this.querySelector('.mtg_switch');
		if (_btn) _btn.disabled = _b;
	},

	/** 스위치 표시 동기화 — this.onoff 기준. onoff 속성도 현재상태로 갱신(DOM 확인용) */
	_syncView() {
		this.el.setAttribute('data-m-onoff', this.onoff);
		var _sw = this.el.querySelector('.mtg_switch');
		if (!_sw) return;
		_sw.classList.toggle('mtg_on', this.isOn());
		_sw.setAttribute('aria-checked', this.isOn() ? 'true' : 'false');
	},
};

/*
 * Toggle — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Toggle extends Component {
	constructor(div) {
		super(div);                                       // this.el = div, el._comp = this, 등록
		Object.setPrototypeOf(div, TOGGLE_EL_FACADE);     // 레거시/form 의 엘리먼트 직접 호출 위임(공유 facade)
		div._comp = this;
		this._renderToggle();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(toggleProto)) {
	Object.defineProperty(Toggle.prototype, _k, {
		value: toggleProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const TOGGLE_EL_FACADE = Component.buildElementFacade(Toggle);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('toggle', Toggle);
