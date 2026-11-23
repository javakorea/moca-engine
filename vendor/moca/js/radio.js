const radioProto = {

	_renderRadio (_val, _gubun) {
		var _divObj = this.el;
	    var _id = _divObj.id + "_" + _divObj.getAttribute('data-m-pageid');
	    var _itemset = _divObj.getAttribute('data-m-itemset');
	    var _disabled = _divObj.getAttribute('data-m-disabled');
	    var innerOnclickStr = '';
	    var innerOnclick = _divObj.getAttribute('data-m-inneronclick');
	    if (innerOnclick != null) {
	        innerOnclickStr = " onclick='" + innerOnclick + "(this)' ";
	    }
	    var disabledStr = '';
	    if (_disabled == 'true') {
	        disabledStr = 'disabled';
	    }
	    var _itemsetArray = JSON.parse(_itemset);
	    var _html = '';
	    for (var i = 0; i < _itemsetArray.length; i++) {
	        var obj = _itemsetArray[i];
	        var checkedStr = '';
	        /* checkbox(_renderCheckboxGroup)와 동일하게 불리언 true 도 허용 — 문자 'true' 만 보면
	           redraw(JSON.stringify(...)) 로 불리언을 넘기는 화면에서 에러 없이 체크만 조용히 빠진다
	           (2026-08-09 POP_SCHEDULE 실사고). 'false' 문자열은 미체크로 본다. */
	        if (obj.checked && obj.checked !== 'false') {
	            checkedStr = 'checked';
	        }
	        /* [라디오+라벨] 한 쌍 = 한 항목(.moca_check_item) — 둘 사이에서 줄이 넘어가지 않는다(2026-09-26).
	           종전 끝의 '</input>' 은 HTML 이 무시하던 쓰레기라 뺐다 */
	        _html += '<span class="moca_check_item">';
	        _html += '<input type="radio" name="' + _id + '" id="' + _id + '_' + i + '" value="' + obj.value + '" ' + checkedStr + ' ' + disabledStr + ' ' + innerOnclickStr + '>';
	        _html += '<label class="mr15" for="' + _id + '_' + i + '">' + obj.label + '</label>';
	        _html += '</span>';
	    }
	    _divObj.innerHTML = _html;
	    /* 라벨 전체 글을 title 로 — 「…」 로 잘려도 마우스를 올리면 보인다(radio 는 checkbox.js 없이도 로드되므로 여기서 직접) */
	    _divObj.querySelectorAll('.moca_check_item > label').forEach(function (l) {
	        if (!l.getAttribute('title')) { var t = (l.textContent || '').trim(); if (t) l.setAttribute('title', t); }
	    });
	},

	getValue () {
		let checked = this.querySelector('input[type=radio]:checked');
		let re = '';
		if(checked) re = checked.getAttribute('value');
		return re;
	},
	
	getLabel () {
		let checked = this.querySelector('input[type=radio]:checked');
		let re = '';
		if(checked){
			let _id = checked.getAttribute('id');
			let _label = this.querySelector(`label[for="${_id}"]`);
			re = _label.textContent;
		}
		return re;
	},

	/* 특정 value를 선택 상태로 변경 */
	setValue (_value) {
	    var previous = this.getValue();
	    var target = this.querySelector('input[value="' + String(_value).trim() + '"]');
	    if (target) {
	        target.checked = true;
	        if (previous !== target.value) Component._refreshSelectboxChildren(this, new Set());
	    }
	},

	/* itemset 교체 후 재렌더, 현재 선택값 반환 */
	redraw (_itemsetStr) {
	    var previous = this.getValue();
	    this.setAttribute('data-m-itemset', _itemsetStr);
	    this._renderRadio();
	    var checked = this.querySelector('input[type=radio]:checked');
	    var current = checked ? checked.value : '';
	    if (previous !== current) Component._refreshSelectboxChildren(this, new Set());
	    return current;
	},

	/* 전체 radio 항목 disabled 처리 */
	setReadOnly (_disabled) {
	    var inputs = this.querySelectorAll('input[type=radio]');
	    for (var i = 0; i < inputs.length; i++) {
	        inputs[i].disabled = _disabled;
	    }
	},

};

/*
 * Radio — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Radio extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, RADIO_EL_FACADE);
		div._comp = this;
		this._renderRadio();
		var self = this;
		div.addEventListener('change', function () {
			Component._refreshSelectboxChildren(self, new Set());
		});
	}
}

for (const _k of Object.keys(radioProto)) {
	Object.defineProperty(Radio.prototype, _k, {
		value: radioProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

const RADIO_EL_FACADE = Component.buildElementFacade(Radio);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('radio', Radio);
