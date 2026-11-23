/* 체크박스·라디오 라벨의 전체 글을 title 로(2026-09-26) — 한 줄에 못 들어가 「…」 로 잘려도 마우스를 올리면 다 보인다.
   화면이 준 title 은 덮지 않는다. checkbox.js·radio.js 가 그린 직후 부른다. */
function mocaCheckItemTitles(_root) {
    _root.querySelectorAll('.moca_check_item > label').forEach(function (l) {
        if (!l.getAttribute('title')) { var t = (l.textContent || '').trim(); if (t) l.setAttribute('title', t); }
    });
}

const checkboxProto = {

    /* ============================================================
       checkBox (단일)
       ============================================================ */

    _renderCheckbox (_divObj, _val, _gubun) {
        var _id    = 'sub_' + _divObj.getAttribute("id");
        var _label = _divObj.getAttribute("data-m-label");
        var _onclick = "on_" + _divObj.getAttribute("id");
        var _html  = '';
        /* [체크박스+라벨] 한 쌍 = 한 항목(.moca_check_item) — 둘 사이에서 줄이 넘어가지 않는다(2026-09-26) */
        _html += '<span class="moca_check_item">';
        _html += '<input type="checkbox" class="moca_checkbox_input" name="' + _id + '" id="' + _id + '">';
        _html += '<label class="moca_checkbox_label" for="' + _id + '" onclick="'+_id+' + _onclick(this)">' + _label + '</label>';
        _html += '</span>';
        _divObj.innerHTML = _html;
        mocaCheckItemTitles(_divObj);
    },

    /* ============================================================
       checkBoxGroup (다중)
       ============================================================ */

    _renderCheckboxGroup ( _val, _gubun, _metaObj, _checkedInfo) {
		var _divObj = this.el;
        _divObj.classList.add('checkboxGroup');
        var _id = _divObj.getAttribute("id");

        var _direction = _divObj.getAttribute('data-m-direction');
        if (_direction == 'vertical') {
            _divObj.classList.add('vertical');
        }
        var _itemset      = _divObj.getAttribute('data-m-itemset');
        var _itemsetArray = JSON.parse(_itemset);

        var _html       = '';
        var _pageId     = _divObj.getAttribute('data-m-pageid');
        var _disabledStr = '';
        if (_divObj.getAttribute('data-m-disabled')) {
            _disabledStr = 'disabled';
        }

        for (var i = 0; i < _itemsetArray.length; i++) {
            var obj        = _itemsetArray[i];
            var checkedStr = '';
            if (obj.checked) {
                checkedStr = 'checked';
            } else if (_metaObj && _metaObj.checked) {
                checkedStr = 'checked';
            }

            var onclickStr = '';
            if (obj.onclick) {
                onclickStr = 'onclick="' + obj.onclick + '(this)"';
            }
            if (_metaObj != null) {
                obj.label = obj[_metaObj.label];
                obj.value = obj[_metaObj.value];
            }
            if (_checkedInfo != null && _checkedInfo[obj.value] && _checkedInfo[obj.value].trim() == 'checked') {
                checkedStr = 'checked';
            } else if (_checkedInfo != null && _checkedInfo[obj.value] && _checkedInfo[obj.value].trim() == 'unchecked') {
                checkedStr = '';
            }
            /* 항목별 비활성 — itemset 아이템의 disabled:true (그룹 전체 disabled 와 별개) */
            var _itemDisabled = (_disabledStr || obj.disabled) ? 'disabled' : '';
            /* [체크박스+라벨] 한 쌍 = 한 항목 — 항목 사이는 줄바꿈되고, 항목 안은 한 줄(넘치면 「…」) */
            _html += '<span class="moca_check_item">';
            _html += '<input type="checkbox" class="moca_checkbox_input" name="' + _id + '" id="' + _pageId + '_' + _id + '_' + i + '" ' + checkedStr + ' ' + _itemDisabled + ' value="' + obj.value + '">';
            _html += '<label class="moca_checkbox_label mr15" for="' + _pageId + '_' + _id + '_' + i + '" ' + onclickStr + '>' + obj.label + '</label>';
            _html += '</span>';
        }
        _divObj.innerHTML = _html;
        mocaCheckItemTitles(_divObj);
    },

    /* ============================================================
       공통 API — type 속성으로 checkbox / checkboxGroup 분기
       ============================================================ */

    /* checkbox      → boolean 반환
       checkboxGroup → checked value 배열 반환 */
    getValue () {
        if (this.getAttribute('data-m-checktype') === 'checkbox') {
            var input = this.querySelector('input[type=checkbox]');
            return input ? input.checked : false;
        }
        var result = [];
        var inputs = this.querySelectorAll('input[type=checkbox]:checked');
        for (var i = 0; i < inputs.length; i++) {
            result.push(inputs[i].value);
        }
        return result;
    },

    /* checkbox      → _value: boolean
       checkboxGroup → _value: 배열 또는 단일 value 문자열 */
	//chk1.setValue('Y'), chk1.setValue(['Y','N'])
    setValue (_value) {
        if (this.getAttribute('data-m-checktype') === 'checkbox') {
            var input = this.querySelector('input[type=checkbox]');
            if (input) input.checked = !!_value;
            return;
        }
        var values = Array.isArray(_value) ? _value : [String(_value)];
        var inputs = this.querySelectorAll('input[type=checkbox]');
		for (var i = 0; i < inputs.length; i++) {
            inputs[i].checked = false;
			inputs[i].checked = values.includes(inputs[i].value);
        }
    },

    setReadOnly (_disabled) {
        var inputs = this.querySelectorAll('input[type=checkbox]');
        for (var i = 0; i < inputs.length; i++) {
            inputs[i].disabled = _disabled;
        }
    },

    /* checkboxGroup 전용 — itemset 교체 후 재렌더 */
    redraw (_itemsetStr) {
        this.setAttribute('data-m-itemset', _itemsetStr);
        this._renderCheckboxGroup();
    },

};

/*
 * Checkbox — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Checkbox extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, CHECKBOX_EL_FACADE);
		div._comp = this;
		this._renderCheckboxGroup();
	}
}

for (const _k of Object.keys(checkboxProto)) {
	Object.defineProperty(Checkbox.prototype, _k, {
		value: checkboxProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

const CHECKBOX_EL_FACADE = Component.buildElementFacade(Checkbox);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('checkboxGroup', Checkbox);
