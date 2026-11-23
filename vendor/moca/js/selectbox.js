
const selectboxProto = {

	_renderSelectbox (_val,_gubun,_pageId,_srcId) {
	    ['_renderSelectbox'];
		let _divObj = this.el;
	    let _list= _divObj['list'];
	    let _codeOpt= _divObj['data-m-codeopt'];
	    if(_codeOpt == null){
	        _codeOpt = {};
	    }
	    let __srcid = _srcId;
	    if(__srcid == null){
	    	__srcid = _divObj.getAttribute('data-m-srcid');
	    }
	    if(_list == null){
	        let _id = _divObj.id;
	        let _label = _divObj.getAttribute("data-m-label");
	        let _listStr = _divObj.getAttribute('data-m-itemset');
	        if(_listStr != null){
	            let _listObj = JSON.parse(_listStr);
	            _divObj['list'] = _listObj;
	            _list = _divObj['list'];
	            _gubun = 'normal';
	        }
	        let _codeOptStr = _divObj.getAttribute("data-m-codeopt");
	        if(_codeOptStr != null){
	            let __codeOpt = JSON.parse(_codeOptStr);
	            _divObj['data-m-codeopt'] = __codeOpt;
	            _codeOpt =_divObj['data-m-codeopt'];
	            _gubun = 'normal';
	        }
	    }
	    /* ★ 데이터가 아직 없어도 빈 선택칸(「- 선택 -」)은 그린다(2026-09-23).
	       종전에는 목록이 없으면 아무것도 그리지 않아 칸이 통째로 사라졌다 — 화면이 채우는 코드($p.code)를 빠뜨려도
	       「빈 콤보」가 아니라 「라벨만 있는 자리」가 되어 원인을 알아보기 어려웠다(SAM0237). 요소의 list 는 비워 둔 채
	       이번 한 번만 빈 목록으로 그린다 — 나중에 draw()·$p.code 가 채우는 흐름은 그대로다. */
	    if(_list == null){
	        _list = [];
	        _gubun = 'normal';   // 아래 else 분기(_getSelectTagForSelectbox)는 정의가 없는 죽은 경로다 — 목록이 없을 때만 그리로 갔다
	        if (_codeOpt['allOption'] == null) _codeOpt = Object.assign({}, _codeOpt, { allOption: { value: '' } });   // 빈 칸에도 「- 선택 -」
	    }
	    if(_list != null){
	        let _grdId = _divObj.id;
	        let _displayFormat = _divObj.getAttribute('data-m-displayformat');
	        let _onchange = _divObj.getAttribute('data-m-onchange');
	        let _inneronchange = _divObj.getAttribute('data-m-inneronchange');
	        /* 읽기전용은 "true" 일 때만 — 속성값을 truthy 로 보면 data-m-readonly="false" 도 읽기전용 input 으로 그려진다(실측, 2026-09-10) */
	        let _readonly = (_divObj.getAttribute('data-m-readonly') === 'true');
	        if(_inneronchange){
	            _onchange = _inneronchange;
	        }
	        let _html = '';
	        if(_gubun == 'normal'){
	            _html += this._getSelectTagForNormal(_grdId,_onchange,_pageId,_srcId);
	        }else{
	            _html += this._getSelectTagForSelectbox(_grdId,_pageId,_srcId);
	        }
	        let cdKey = _divObj.getAttribute('data-m-cdkey');
	        let nmKey = _divObj.getAttribute('data-m-nmkey');
	        if(cdKey == null){
	            cdKey = "cd";
	        }
	        if(nmKey == null){
	            nmKey = "nm";
	        }

	        let _allOpt = _codeOpt['allOption'];
	        let _selectedValue = _codeOpt['selectedValue'];
	        if(_selectedValue != null){
	            _val = _selectedValue;
	        }

	        if(_allOpt != null){
	            /* 빈 옵션 글자 — 화면이 주지 않으면 data-m-label, 그것도 없으면 「- 선택 -」(2026-09-23 지시).
	               종전엔 빈 글자로 그려져 콤보가 비어 보였고, 화면마다 「- 설계서 없음 -」 같은 문구를 따로 지어 넣었다. */
	            if (_allOpt.label == null || _allOpt.label === '') {
	                _allOpt = { value: _allOpt.value == null ? '' : _allOpt.value, label: _divObj.getAttribute('data-m-label') || '- 선택 -' };
	            }
	            let _reLabel = '';
	            if(_displayFormat != null && _displayFormat != 'null' && _allOpt != null && _allOpt.value != ''){
	                _reLabel = _displayFormat.replace('[value]',_allOpt.value).replace('[label]',_allOpt.label);
	            }else{
	                _reLabel = _allOpt.label;
	            }
	            _html += '<option value="'+_allOpt.value+'" selected>'+_reLabel+'</option>';
	        }

	        let codeToLabelMap = {};
	        let codeToDispLabelMap = {};
	        let _inputLeng = _divObj.querySelectorAll('input').length;

	        for(let i=0; i < _list.length; i++){
	            let row = _list[i];
	            let cd = row[cdKey];
	            let nm = row[nmKey];
	            let _checked = row.checked;
	            let selectedStr = '';
	            if(_checked == 'true'){
	                selectedStr = 'selected';
	            }
	            if(_inputLeng > 0 && _divObj.getAttribute('data-m-code') == cd){
	            	selectedStr = 'selected';
	            }
	            let _reLabel = '';
	            if(_displayFormat != null && _displayFormat != 'null' && cd != ''){
	                _reLabel = _displayFormat.replace('[value]',cd).replace('[label]',nm);
	            }else{
	                _reLabel = nm;
	            }

	            if(cd == _val){
	                selectedStr = 'selected';
	            }
	            /* §66 — 코드/코드명은 서버 데이터다. option 안은 텍스트만 유효하므로 둘 다 escape */
	            _html += '<option value="'+moca.$g.escapeAttr(cd)+'" '+selectedStr+'>'+moca.$g.escapeHtml(_reLabel)+'</option>';
	            codeToLabelMap[cd] = nm;
	            codeToDispLabelMap[cd] = _reLabel;
	        }
	        _divObj['codeToLabelMap'] = codeToLabelMap;
	        _divObj['codeToDispLabelMap'] = codeToDispLabelMap;
	        _html += '</select>';
	        /* 재렌더 직전 현재 선택코드 백업 — getValue 가 readonly 렌더(data-m-code)/일반 렌더(select) 모두 처리 */
	        var _curCd = this.getValue();
	        _divObj.setAttribute('data-m-code',_curCd);
	        if(_readonly){
	        	_divObj.innerHTML = '<input class="moca_input" type="text" readonly value="'+moca.$g.escapeAttr(_divObj['codeToDispLabelMap'][_curCd])+'">';   // §66
	        }else{
	        	_divObj.innerHTML = _html;
	        }
	    }
	},

	_getSelectTagForNormal (_id,_onchange){
	    let _onchange_str = "";
	    if(_onchange != null){
	        _onchange = _onchange.replace(/\(this\)/g,'');
	    }
	    /* ★ 전역 id(window[id])로 컴포넌트를 찾지 않는다 — SPA 에서 같은 id 가 두 화면에 동시에 있으면 window[id] 가 HTMLCollection 이 되어
	       onchange 가 TypeError 로 조용히 죽는다(AIS1100·AIS1200 의 cmb_target, 2026-10-05 실측). select 에서 가장 가까운 컴포넌트 요소로 간다(§8 스코프 격리) */
	    _onchange_str = 'onchange="this.closest(\'[data-m-type]\')._defaultOnChange(this,\''+_onchange+'\')"';
	    let selectTag = '<select name="sel_tree1" id="'+('sub_'+_id)+'" class="moca_select" '+_onchange_str+' >';
	    return selectTag;
	},

	_defaultOnChange (_thisSelectObj,_onchangeFunction){
	    ['현재선택된값을 div에 저장함'];
	    var cd = _thisSelectObj.selectedOptions[0].value;
	    var nm = _thisSelectObj.selectedOptions[0].text;
	    _thisSelectObj.parentElement.setAttribute('data-m-code',cd);
	    _thisSelectObj.parentElement.setAttribute('data-m-selectedlabel',nm);
	    this._refreshCascadeChildren(new Set());
	    if(_onchangeFunction.trim() != '' && _onchangeFunction != null && _onchangeFunction != 'null'){
	    	moca.$g.resolveFn(_onchangeFunction)(_thisSelectObj);
	    }
	},
	
	/* 선택된 code 값 반환 — 구 com.getValue selectbox 분기 흡수(2026-07-16).
	   readonly 렌더는 select 가 없으므로 data-m-code 속성이 단일 소스다.
	   (첫 렌더 시점에도 select 가 없어 선언된 data-m-code 를 그대로 쓴다 — 구버전은 '' 폴백이라 초기표시가 undefined 였음) */
	getValue () {
		let el = this.el;
		let _select = this.querySelector('select');
		if (el.getAttribute('data-m-readonly') === 'true' && !_select) {
			return el.getAttribute('data-m-code') || '';
		}
		return _select ? _select.value : '';
	},

	/* 선택된 option의 표시 label 반환 */
	getLabel () {
		let _select = this.querySelector('select');
	    return _select.options[_select.selectedIndex].text
	},

	/* 특정 code 값으로 선택 상태 변경 — 구 com.setValue selectbox 분기 흡수(2026-07-16).
	   readonly 렌더면 select 가 없으므로 코드/라벨 속성 + 표시 input 을 직접 갱신한다 */
	setValue (_value) {
		if(_value == null){
			if (this.getAttribute('data-m-defaultvalue')){
				_value = this.getAttribute('data-m-defaultvalue');
			} else {
				_value = Selectbox.defaultValues.defaultValue;
			}
		}
		let el = this.el;
		if (el.getAttribute('data-m-readonly') === 'true' && el.querySelectorAll('input').length > 0) {
			let dispMap = el['codeToDispLabelMap'] || {};
			if (String(_value).trim() !== '' && dispMap[_value] != null && dispMap[_value].length > 0) {
				el.setAttribute('data-m-code', _value);
				el.setAttribute('data-m-selectedlabel', (el['codeToLabelMap'] || {})[_value]);
				let _ipt = el.querySelector('input[type=text]');
				if (_ipt) _ipt.value = dispMap[_value];
				this._refreshCascadeChildren(new Set());
			}
			return;
		}
        let opt = this.querySelector('select > option[value="' + _value + '"]');
		if (opt) {
			opt.selected = true;
			this._syncSelectionState();
			this._refreshCascadeChildren(new Set());
		}

	},

	/* readonly 전환 후 재렌더 — moca.js setReadOnly selectbox 분기 대응 */
	setReadOnly (_bool) {
		this.setAttribute('data-m-disabled',_bool);
		let _selectboxObj = this.querySelector('select');
		if (!_selectboxObj) return;                       // 읽기전용 렌더(input) 상태 — 토글할 select 가 없다(폼 reset 이 여기로 들어온다)
		_bool?_selectboxObj.setAttribute('disabled',''):_selectboxObj.removeAttribute('disabled');
	},

	/* 현재 렌더된 select 값을 컴포넌트 상태속성에 동기화 */
	_syncSelectionState () {
		var el = this.el;
		var select = el.querySelector('select');
		var selected = select && select.selectedOptions ? select.selectedOptions[0] : null;
		el.setAttribute('data-m-code', selected ? selected.value : '');
		el.setAttribute('data-m-selectedlabel', selected ? selected.text : '');
	},

	/* 같은 화면 스코프에서 이 컴포넌트를 부모로 선언한 연동 Selectbox/Combobox 재귀 갱신 */
	_refreshCascadeChildren (_visited) {
		Component._refreshSelectboxChildren(this, _visited || new Set());
	},

	/* 원본 목록을 부모 컴포넌트 현재값으로 필터링한 뒤 하위 Selectbox까지 연쇄 갱신 */
	_applyParentFilter (_resetSelection, _visited) {
		var el = this.el;
		if (_visited && _visited.has(el)) return;
		var source = Array.isArray(el['_sourceList']) ? el['_sourceList'] : [];
		var parentId = el.getAttribute('data-m-parentcomp');
		var filtered = source;
		if (parentId) {
			var scopeId = el.getAttribute('data-m-scopeid');
			var scope = scopeId ? mocaTop[scopeId] : null;
			var parent = scope && typeof scope.get === 'function' ? scope.get(parentId) : null;
			var parentValue = parent && typeof parent.getValue === 'function' ? parent.getValue() : '';
			var parentField = el.getAttribute('data-m-parentkey');
			if (!parentField) {
				throw new Error('[Selectbox] data-m-parentcomp 사용 시 data-m-parentkey가 필요합니다: ' + el.id);
			}
			filtered = parentValue === '' ? [] : source.filter(function (row) {
				return row != null && String(row[parentField]) === String(parentValue);
			});
		}
		var currentVal = _resetSelection ? '' : this.getValue();
		el['list'] = filtered;
		this._renderSelectbox(currentVal, 'normal');
		this._syncSelectionState();
		this._refreshCascadeChildren(_visited || new Set());
	},

	/* chooseOption을 제외한 원본 목록 반환 */
	getList () {
		return Array.isArray(this.el['_sourceList']) ? this.el['_sourceList'].slice() : [];
	},

	/*
	 * 전달된 옵션만 현재 상태에 병합한 뒤 Selectbox를 다시 그린다.
	 * 지원 키: list, chooseOption, data-m-cdkey, data-m-nmkey,
	 *          data-m-parentkey, data-m-parentcomp
	 */
	draw (_options) {
		if (_options == null || typeof _options !== 'object' || Array.isArray(_options)) {
			throw new TypeError('[Selectbox.draw] options는 객체여야 합니다.');
		}
		var el = this.el;
		var hasOwn = Object.prototype.hasOwnProperty;

		if (hasOwn.call(_options, 'list')) {
			if (!Array.isArray(_options.list)) {
				throw new TypeError('[Selectbox.draw] list는 배열이어야 합니다.');
			}
			el['_sourceList'] = _options.list.slice();
		}

		if (hasOwn.call(_options, 'chooseOption')) {
			var codeOpt = el['data-m-codeopt'] || {};
			var chooseOption = _options.chooseOption;
			if (chooseOption == null) {
				delete codeOpt.allOption;
			} else {
				if (typeof chooseOption !== 'object' || Array.isArray(chooseOption)
						|| !hasOwn.call(chooseOption, 'code') || !hasOwn.call(chooseOption, 'name')) {
					throw new TypeError('[Selectbox.draw] chooseOption은 {code,name} 객체 또는 null이어야 합니다.');
				}
				codeOpt.allOption = {
					value: chooseOption.code == null ? '' : String(chooseOption.code),
					label: chooseOption.name == null ? '' : String(chooseOption.name)
				};
			}
			el['data-m-codeopt'] = codeOpt;
		}

		['data-m-cdkey', 'data-m-nmkey', 'data-m-parentkey', 'data-m-parentcomp'].forEach(function (attrName) {
			if (!hasOwn.call(_options, attrName)) return;
			var value = _options[attrName];
			if (value == null || (typeof value === 'string' && value.trim() === '')) {
				el.removeAttribute(attrName);
				return;
			}
			if (typeof value !== 'string') {
				throw new TypeError('[Selectbox.draw] ' + attrName + '은 문자열이어야 합니다.');
			}
			el.setAttribute(attrName, value.trim());
		});

		if (!Array.isArray(el['_sourceList'])) {
			el['_sourceList'] = Array.isArray(el['list']) ? el['list'].slice() : [];
		}
		this._applyParentFilter(false, new Set());
		return this;
	},

	/* 기존 동적 필드 API 호환 — 내부 속성은 data-m-cdkey 사용 */
	setCdfield (_fieldName) {
		if (typeof _fieldName !== 'string' || _fieldName.trim() === '') {
			throw new TypeError('[Selectbox.setCdfield] fieldName은 빈 문자열이 아닌 문자열이어야 합니다.');
		}
		this.draw({ 'data-m-cdkey': _fieldName.trim() });
	},

	/* 기존 동적 필드 API 호환 — 내부 속성은 data-m-nmkey 사용 */
	setNmfield (_fieldName) {
		if (typeof _fieldName !== 'string' || _fieldName.trim() === '') {
			throw new TypeError('[Selectbox.setNmfield] fieldName은 빈 문자열이 아닌 문자열이어야 합니다.');
		}
		this.draw({ 'data-m-nmkey': _fieldName.trim() });
	},

};

/*
 * Selectbox — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 * 콤보 상태(list/codeToLabelMap 등)는 this.el(엘리먼트) expando 에 저장된다.
 */
class Selectbox extends Component {
	/* 정체성 클래스(§25-2) — Component 생성자가 화면 class 와 무관하게 항상 붙인다.
	   스타일 규칙이 .moca_selectbox 를 요구하므로 빠지면 테마가 안 먹는다. 화면은 적지 않아도 된다. */
	static identityClass = 'moca_selectbox';
	static fieldWidth = true;   // data-m-width 로 폭을 고른다(Component._applyFieldWidth)

	static defaultValues = {
		defaultValue:''
	};

	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, SELECTBOX_EL_FACADE);
		div._comp = this;
		this._renderSelectbox();
		if (Array.isArray(div['list'])) {
			div['_sourceList'] = div['list'].slice();
			if (div.getAttribute('data-m-parentcomp')) this._applyParentFilter(false, new Set());
			else this._syncSelectionState();
		}
	}
}

for (const _k of Object.keys(selectboxProto)) {
	Object.defineProperty(Selectbox.prototype, _k, {
		value: selectboxProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

const SELECTBOX_EL_FACADE = Component.buildElementFacade(Selectbox);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('selectbox', Selectbox);
