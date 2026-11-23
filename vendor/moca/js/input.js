const inputProto = {
	_renderInput() {
	    ['MocaInput만들기'];
		var o = this.el;
	    var _id = '';
	    var _value = '';
	    var _readonly = '';
	    var _innerStyle = '';
	    var _innerClass = '';
	    var _onInnerClick = '';
	    var _innerDisabled = '';
	    var _disabled = '';
	    var _innerOnblur = '';
	    var _displayFunction = '';
	    var _keyMask = '';
	    var _maxLength = '';
	    var _mobileHide = '';
	    var _displayfunctionapply = '';
	    var _inputType = '';
	    var _placeholder = '';
	    if(o.tagName == 'DIV'){
	        _value = moca.$g.nul(o.getAttribute("data-m-value"));
	        _id = moca.$g.nul(o.getAttribute("id"));
	        _innerStyle = moca.$g.nul(o.getAttribute("data-m-innerstyle"));
	        _innerClass = moca.$g.nul(o.getAttribute("data-m-innerclass"));
	        _onInnerClick = moca.$g.nul(o.getAttribute("data-m-oninnerclick"));
	        _innerDisabled = moca.$g.nul(o.getAttribute("data-m-innerdisabled"));
	        _innerOnblur = moca.$g.nul(o.getAttribute("data-m-inneronblur"));
	        _displayFunction = moca.$g.nul(o.getAttribute("data-m-displayfunction"));
	        _keyMask = moca.$g.nul(o.getAttribute("data-m-keymask"));
	        _maxLength = moca.$g.nul(o.getAttribute("data-m-maxlength"));
	        _mobileHide = moca.$g.nul(o.getAttribute("data-m-mobilehide"));
	        _placeholder = moca.$g.nul(o.getAttribute("data-m-placeholder"));
			_scopeId = moca.$g.nul(o.getAttribute("data-m-scopeid"));
	        _displayfunctionapply = moca.$g.nul(o.getAttribute("data-m-displayfunctionapply"));
	        // 내부 input type — 'password' 만 허용, 그 외는 전부 text (기존 화면 무영향)
	        _inputType = moca.$g.nul(o.getAttribute("data-m-inputtype")) == 'password' ? 'password' : 'text';
			o.value = _value?_value:"";
	        var _keyMaskStr = '';
	        if(_keyMask.trim() != ''){
	            _keyMaskStr = _keyMask;
	        }
	        var _maxLengthStr = '';
	        if(_maxLength.trim() != ''){
	            _maxLengthStr = " maxlength=\""+_maxLength+"\" ";
	        }
	        var _placeholderStr = '';
	        if(_placeholder.trim() != ''){
	            _placeholderStr = " placeholder=\""+_placeholder.replace(/"/g,'&quot;')+"\" ";
	        }
	        var _tmp = moca.$g.nul(o.getAttribute("data-m-readonly"));
	        if(_tmp == "true"){
	            _readonly = "readonly";
	        }else{
	            _readonly = "";
	        }
	        if(_innerDisabled == "true"){
	            _disabled = "disabled";
	        }else{
	            _disabled = "";
	        }
	        
	        var _event="onblur";
			if(_displayfunctionapply == 'realtime'){
	        	_event="onkeyup";
	        }
	        /* 렌더 시점(컴포넌트 초기화)은 화면 스크립트 실행 전이라 $p.fn_xxx 는 아직 정의되지 않았다.
	           해석 실패를 가드하지 않으면 TypeError 로 그 화면의 컴포넌트 초기화가 통째로 중단된다.
	           (초기값 포맷만 생략되고, 이후 setValue 는 호출 시점에 다시 해석하므로 정상 적용된다) */
	        if(_displayFunction){
	        	var _dispFn = moca.$g.resolveFn(_displayFunction);
	        	if(typeof _dispFn === 'function'){
	        		_value = _dispFn(_value);
	        	}
	        }
	        var _html = '';
			/* §66 — value 는 서버·사용자 데이터가 들어오는 자리다. escapeAttr 로 따옴표 탈출을 막는다
			   (안 막으면 값 하나로 속성을 닫고 onmouseover= 를 덧붙이는 주입이 성립한다). */
			_html += `<input type="${_inputType}" ${_maxLengthStr}${_placeholderStr} ${_event}="${_scopeId}.get('${_id}').setValue(this.value) ${_innerOnblur}" onkeydown="moca.$g.keydown(this,this.value,'${_keyMaskStr}')" oninput="moca.$g.keyInput(this,'${_keyMaskStr}')" style="${_innerStyle}" class="${_innerClass}" id="input_${_id}" data-m-displayfunction="${_displayFunction}" autocomplete="off" value="${moca.$g.escapeAttr(_value)}" ${_readonly} onclick="${_onInnerClick}" ${_disabled}>`;
			o.innerHTML = _html;
	    }else{
	        _value = moca.$g.nul(o.value); 
	        _id = moca.$g.nul(o.id);
	        _innerStyle = moca.$g.nul(o.innerStyle);
	        _innerClass = moca.$g.nul(o.innerClass);
	        var _tmp = moca.$g.nul(o.readonly);    
	        if(_tmp == "true"){
	            _readonly = "readonly";
	        }else{
	            _readonly = "";
	        }
	        
	        var _html = '';
	        _html += '<div id="'+moca.$g.nul(o.id)+'" class="mocaInput '+moca.$g.nul(o.addClass)+'" onclick="'+moca.$g.nul(o.onclick)+'(this)" style="'+moca.$g.nul(o.style)+'">';
	        _html += '<input type="text"  style="'+_innerStyle+'" class="'+_innerClass+'"  id="input_'+moca.$g.nul(o.id)+'" autocomplete="off" value="'+moca.$g.escapeAttr(_value)+'" '+_readonly+'>';   // §66
	        _html += '</div>';
	        return _html;
	    }
	},
	
	_renderInputButton (o) {
		    ['MocaInputButton만들기'];
		    var _id = '';
		    var _value = '';
		    var _readonly = '';
		    var _required = '';
		    var _style = '';
		    var _callFunction = '';
		    var _innerStyle = '';
		    var _innerClass = '';
		    if(o.tagName == 'DIV'){
		        _value = moca.$g.nul(o.getAttribute("data-m-value"));
		        _id = moca.$g.nul(o.getAttribute("id"));
		        _required = moca.$g.nul(o.getAttribute("data-m-required"));
		        _style = moca.$g.nul(o.getAttribute("style"));
		        _callFunction = moca.$g.nul(o.getAttribute("data-m-callfunction"));
		        _innerStyle = moca.$g.nul(o.getAttribute("data-m-innerstyle"));
		        _innerClass = moca.$g.nul(o.getAttribute("data-m-innerclass"));
		        var _tmp = moca.$g.nul(o.getAttribute("data-m-readonly"));
		        if(_tmp == "true"){
		            _readonly = "readonly";
		        }else{
		            _readonly = "";
		        }
		        var _html = '';

		        if(_required == 'true'){
		            o.classList.add("req");
		        }
		        _html += '<input type="text" style="'+_innerStyle+'" class="'+_innerClass+'"  id="input_'+_id+'" autocomplete="off" value="'+_value+'" '+_readonly+'>';
		        if(_callFunction.trim() != ''){
		            _html += '<button type="button" onclick="'+_callFunction+'(this)">검색</button>';
		        }
		        o.innerHTML = _html;
		    }else{
		        _value = moca.$g.nul(o.value);
		        _id = moca.$g.nul(o.id);
		        _required = moca.$g.nul(o.required);
		        _style = moca.$g.nul(o.style);
		        _callFunction = moca.$g.nul(o.callFunction);
		        var _tmp = moca.$g.nul(o.readonly);
		        if(_tmp == "true"){
		            _readonly = "readonly";
		        }else{
		            _readonly = "";
		        }

		        var _html = '';
		        _html += '<div id="'+_id+'" class="mocaInputButton '+moca.$g.nul(o.addClass)+'" onclick="'+moca.$g.nul(o.onclick)+'(this)" style="'+_style+'">';
		        _html += '<input type="text" style="'+_innerStyle+'" class="'+_innerClass+'"  id="input_'+_id+'" autocomplete="off" value="'+_value+'" '+_readonly+'>';
		        if(_callFunction.trim() != ''){
		            _html += '<button type="button" onclick="'+_callFunction+'(this)">검색</button>';
		        }
		        _html += '</div>';
		        return _html;
		    }
		},

	/* raw 값 반환 — displayfunction(콤마 등) 적용 전 원본. 구 com.getValue else 분기(originalValue) 흡수(2026-07-16).
	   화면에 표시된 그대로가 필요하면 getDisplayValue() 를 쓴다.
	   originalValue 는 setValue(blur/Enter/realtime keyup) 시점에 백업되므로, 입력 중(blur 전) 호출은 직전 확정값을 반환한다 */
	getValue () {
	    var el = this.el;
	    var ipt = el.querySelector('input[type="text"],input[type="password"]');
	    var disp = ipt ? ipt.value : (el["value"] != null ? String(el["value"]) : '');
	    if (String(disp).trim() === '') return '';
	    // 표시 변환(displayfunction·displayChar)이 없는 칸은 지금 보이는 글자가 곧 값이다 — 확정값(originalValue)은 blur·Enter·keyup 때만
	    // 갱신돼, 폰 키보드(keyup 이 안 오는 입력)·자동 채우기로 친 글자가 빠진 옛 값을 돌려줬다(2026-10-26 컷드라마 로그인 — 맞는 비밀번호가 「맞지 않습니다」)
	    if (!(el.getAttribute('data-m-displayfunction') || '').trim() && el.displayChar == null) return disp;
	    if (el.originalValue != null && String(el.originalValue).trim() !== '') return el.originalValue;
	    if (el.displayChar != null) return String(disp).replaceAll(el.displayChar, '');
	    return disp;
	},

	/* 화면에 표시된 그대로(displayfunction 적용값) 반환 */
	getDisplayValue () {
	    var ipt = this.el.querySelector('input[type="text"],input[type="password"]');
	    return ipt ? ipt.value : (this.el["value"] != null ? String(this.el["value"]) : '');
	},

	/* 값 설정 — 표시(displayfunction) 전용 경로. 입력제어(keyMask)는 렌더된 input 의
	   onkeydown(moca.$g.keydown)/oninput(moca.$g.keyInput) 이 담당한다 — 여기로 keyMask 를 넘기지 않는다(2026-07-16 분리). */
	setValue (_value) {

		var _comp = this.el;
		var df = _comp.getAttribute('data-m-displayfunction');
		if (_comp.getAttribute('data-m-type') == 'input') {
			_comp = _comp.querySelector('input[type="text"],input[type="password"]');
		}
		if (df == null) {
			df = '';
		}
		if (df.trim() != '') {
			var reValue = '';
			try {
				var _dfn = moca.$g.resolveFn(df);
				if (_dfn && typeof _dfn.parse === 'function') {
					// 표시 텍스트("1,234") → 원본값 역변환(fn.parse 규약 — grid._parseRawValue 와 동일).
					// displayChar 추적은 렌더 직후 첫 편집(포맷된 값에서 시작) 때 미발견이라 원본이 오염된다.
					_value = _dfn.parse(String(_value));
				} else if (_comp.parentElement != null && _comp.parentElement.displayChar != null) {
					_value = String(_value).replaceAll(_comp.parentElement.displayChar,'');
				} else {
					_value = String(_value);
				}
				reValue = _dfn(_value);
				if (reValue.length < _value.length) {
					reValue = _value;
				}
			} catch (e) {
				reValue = _value;
			}
		} else {
			reValue = _value;
		}

		reValue = String(reValue);
		_value = String(_value);
		if (reValue.length != _value.length) {
			for (var k = 0; k < reValue.length; k++) {
				var aChar = reValue.charAt(k);
				var reValue2 = reValue.replaceAll(aChar, '');
				if (reValue2 == _value) {
					if (_comp.parentElement != null) {
						_comp.parentElement.displayChar = aChar;
						break;
					}
				}
			}
		}
		if (_comp != null && _comp.tagName == 'INPUT') {
			if (_comp.parentElement != null) {
				_comp.parentElement.originalValue = _value.trim();
			}
			_comp.setAttribute('data-m-value', reValue);
			_comp.value = reValue;
			_comp.parentElement.value = reValue;
		} else {
			if (_comp.querySelector('input[type="text"]')) {
				input.value = reValue;
			}
		}
	},

	setReadOnly (_bool) {
	    var input = this.querySelector('input[type="text"],input[type="password"]');
	    if (!input) return;
	    if (_bool) {
	        this.setAttribute('data-m-readonly', true);
	        input.setAttribute('readonly', '');
	    } else {
	        this.removeAttribute('data-m-readonly');
	        input.removeAttribute('readonly');
	    }
	},

	/* 안내 문구(placeholder)를 그린 뒤에 바꾼다(2026-10-02) — data-m-placeholder 는 처음 그릴 때만 읽혀,
	   지난 값에서 다음 값을 짐작해 보여 주는 화면(예: 다음 화면명)은 바꿀 길이 없었다. 빈 값이면 지운다 */
	setPlaceholder (_text) {
	    var _t = _text == null ? '' : String(_text);
	    var input = this.querySelector('input[type="text"],input[type="password"]');
	    if (_t) this.setAttribute('data-m-placeholder', _t); else this.removeAttribute('data-m-placeholder');
	    if (!input) return;
	    if (_t) input.setAttribute('placeholder', _t); else input.removeAttribute('placeholder');
	},

}

/*
 * Input — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 * 메서드 본문은 inputProto 에 두고 프로토타입에 1벌 부착(Grid 와 동일 패턴).
 */
class Input extends Component {
	/* 정체성 클래스(§25-2) — Component 생성자가 화면 class 와 무관하게 항상 붙인다.
	   스타일 규칙이 .moca_input 를 요구하므로 빠지면 테마가 안 먹는다. 화면은 적지 않아도 된다. */
	static identityClass = 'moca_input';
	static fieldWidth = true;   // data-m-width 로 폭을 고른다(Component._applyFieldWidth)

	constructor(div) {
		super(div);                                      // this.el = div, el._comp = this, 등록
		Object.setPrototypeOf(div, INPUT_EL_FACADE);     // 레거시 window[id].method 핸들러 지원(공유 facade)
		div._comp = this;
		this._renderInput();
	}
}

/* 기존 inputProto 메서드 구현을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(inputProto)) {
	Object.defineProperty(Input.prototype, _k, {
		value: inputProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const INPUT_EL_FACADE = Component.buildElementFacade(Input);


/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('input', Input);
