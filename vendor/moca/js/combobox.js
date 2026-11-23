
/* ============================================================
   comboboxProto — Form 인스턴스에 mixin
   ============================================================ */

const comboboxProto = {

    _renderCombobox (_val, _gubun, _pageId, _srcId) {
		let _divObj = this.el;
		let _id = _divObj.id;
        var _list    = _divObj['list'];

        if (_list == null) {
            var _listStr = _divObj.getAttribute('data-m-itemset');
            if (_listStr != null) {
                _divObj['list'] = JSON.parse(_listStr);
                _list  = _divObj['list'];
                _gubun = 'normal';
            }
        }

        if (_list != null) {
            var _displayFormat  = _divObj.getAttribute('data-m-displayformat');
            var _readOnly       = _divObj.getAttribute('data-m-readonly');
            var _inneronchange  = _divObj.getAttribute('data-m-inneronchange');
            if (_inneronchange && _inneronchange.trim() !== '') {
                _inneronchange = _inneronchange.replace(/\(.*?\)/, '');
                _divObj.inneronchange = _inneronchange;
            }
			var _scopeId = _divObj.getAttribute('data-m-scopeId');
            var _html = '';
            _html += '<div class="filterheader">';
            if (_readOnly == 'true') {
                _html += '  <input type="text" class="moca_input" style="" readonly value="">';
            } else {
				_html += `  <input type="text" class="moca_input" style="" value=""
				               onkeyup="${_scopeId}.get('${_id}')._comboboxFilter(this)"
				               onkeydown="${_scopeId}.get('${_id}')._comboboxKeydown(this)"
				               placeholder="내용을 입력하세요"
				               onblur="${_scopeId}.get('${_id}')._comboboxBlur(this)"
				               onfocus="${_scopeId}.get('${_id}')._comboboxFocus(this)">`;
				_html += `  <button class="btn_cmb" onclick="${_scopeId}.get('${_id}')._comboboxFullShow(this)"></button>`;
            }
            _html += '</div>';
            _html += '<div class="searchCmbTable" style="display:none">';
			_html += `<ul onclick="${_scopeId}.get('${_id}')._comboboxSelectedClick(this)" onmouseover="${_scopeId}.get('${_id}')._comboboxSelectedMouseover(this)">`;
            var cdKey = _divObj.getAttribute('data-m-cdkey') || 'cd';
            var nmKey = _divObj.getAttribute('data-m-nmkey') || 'nm';

            var codeToLabelMap    = {};
            var codeToDispLabelMap = {};

            for (var i = 0; i < _list.length; i++) {
                var row = _list[i];
                var cd  = row[cdKey];
                var nm  = row[nmKey];
                var selectedStr = (row.checked == 'true' || cd == _val) ? 'selected' : '';
                var _reLabel = (_displayFormat && _displayFormat !== 'null' && cd !== '')
                    ? _displayFormat.replace('[value]', cd).replace('[label]', nm)
                    : nm;
                /* §66 — 코드/코드명은 서버 데이터. 속성은 escapeAttr, 목록 표시는 sanitize(강조 마크업 보존) */
                _html += '<li data-m-value="' + moca.$g.escapeAttr(cd) + '" ' + selectedStr + '>' + moca.$g.sanitizeHtml(_reLabel) + '</li>';
                codeToLabelMap[cd]     = nm;
                codeToDispLabelMap[cd] = _reLabel;
            }
            _divObj['codeToLabelMap']     = codeToLabelMap;
            _divObj['codeToDispLabelMap'] = codeToDispLabelMap;
            _html += '</ul></div>';
            _divObj.innerHTML = _html;
        }
    },

    /* 선택 코드값 반환 */
    getValue () {
        return this.el.getAttribute('data-m-value') || '';
    },

    /* 선택 표시 텍스트 반환 */
    getLabel () {
        return this.el.getAttribute('data-m-text') || '';
    },

    /* 특정 value 선택 및 input 표시값 설정 */
    setValue (_value) {
        var el = this.el;
        var previous = el.getAttribute('data-m-value') || '';
        var dispMap  = el.codeToDispLabelMap || {};
        var dispText = dispMap[_value] || '';
        el.setAttribute('data-m-value', _value);
        el.setAttribute('data-m-text',  dispText);
        var input = el.querySelector('.moca_input');
        if (input) input.value = dispText;
        if (String(previous) !== String(_value)) Component._refreshSelectboxChildren(this, new Set());
    },

    /* readOnly 전환 후 재렌더 (인스턴스 모델: this=컴포넌트, this.el=div)
       _renderCombobox 가 readonly 여부에 따라 입력/버튼 구조를 바꾸므로 재렌더 후 표시값을 복원한다. */
    setReadOnly (_bool) {
        var el = this.el;
        var currentVal = el.getAttribute('data-m-value') || '';
        el.setAttribute('data-m-readonly', _bool ? 'true' : 'false');
		this._renderCombobox();
		var dispMap  = el.codeToDispLabelMap || {};
		var dispText = dispMap[currentVal] || '';
		el.setAttribute('data-m-value', currentVal);
		el.setAttribute('data-m-text',  dispText);
		var input = el.querySelector('.moca_input');
		if (input) input.value = dispText;
    },

	/* 같은 화면 스코프에서 이 컴포넌트를 부모로 선언한 연동 Selectbox/Combobox 갱신 */
	_refreshCascadeChildren (_visited) {
		Component._refreshSelectboxChildren(this, _visited || new Set());
	},

	/* 원본 목록을 부모 컴포넌트 현재값으로 필터링한 뒤 하위 단계까지 연쇄 갱신 */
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
			var parentKey = el.getAttribute('data-m-parentkey');
			if (!parentKey) {
				throw new Error('[Combobox] data-m-parentcomp 사용 시 data-m-parentkey가 필요합니다: ' + el.id);
			}
			filtered = parentValue === '' ? [] : source.filter(function (row) {
				return row != null && String(row[parentKey]) === String(parentValue);
			});
		}

		var currentVal = _resetSelection ? '' : this.getValue();
		el['list'] = filtered;
		this._renderCombobox(currentVal, 'normal');
		var cdKey = el.getAttribute('data-m-cdkey') || 'cd';
		var hasCurrent = filtered.some(function (row) {
			return row != null && String(row[cdKey]) === String(currentVal);
		});
		var firstItemValue = filtered.length > 0 && filtered[0] != null && filtered[0][cdKey] != null
			? String(filtered[0][cdKey]) : '';
		var nextVal = hasCurrent ? currentVal : firstItemValue;
		var dispText = (el.codeToDispLabelMap || {})[nextVal] || '';
		el.setAttribute('data-m-value', nextVal);
		el.setAttribute('data-m-text', dispText);
		var input = el.querySelector('.moca_input');
		if (input) input.value = dispText;
		this._refreshCascadeChildren(_visited || new Set());
	},

	/* 부모 필터 결과를 제외한 원본 목록 반환 */
	getList () {
		return Array.isArray(this.el['_sourceList']) ? this.el['_sourceList'].slice() : [];
	},

	/* Selectbox와 같은 options 부분 병합 API */
	draw (_options) {
		if (_options == null || typeof _options !== 'object' || Array.isArray(_options)) {
			throw new TypeError('[Combobox.draw] options는 객체여야 합니다.');
		}
		var el = this.el;
		var hasOwn = Object.prototype.hasOwnProperty;
		if (hasOwn.call(_options, 'chooseOption')) {
			throw new TypeError('[Combobox.draw] chooseOption은 지원하지 않습니다. 실제 목록만 전달하세요.');
		}
		if (hasOwn.call(_options, 'list')) {
			if (!Array.isArray(_options.list)) throw new TypeError('[Combobox.draw] list는 배열이어야 합니다.');
			el['_sourceList'] = _options.list.slice();
		}
		['data-m-cdkey', 'data-m-nmkey', 'data-m-parentkey', 'data-m-parentcomp'].forEach(function (attrName) {
			if (!hasOwn.call(_options, attrName)) return;
			var value = _options[attrName];
			if (value == null || (typeof value === 'string' && value.trim() === '')) {
				el.removeAttribute(attrName);
				return;
			}
			if (typeof value !== 'string') throw new TypeError('[Combobox.draw] ' + attrName + '은 문자열이어야 합니다.');
			el.setAttribute(attrName, value.trim());
		});
		if (!Array.isArray(el['_sourceList'])) el['_sourceList'] = Array.isArray(el['list']) ? el['list'].slice() : [];
		this._applyParentFilter(false, new Set());
		return this;
	},

	/* 기존 목록 API 호환 */
	setList (_list) {
		return this.draw({ list: _list });
	},

	/* 기존 동적 필드 API 호환 — 내부 속성은 data-m-cdkey 사용 */
	setCdfield (_fieldName) {
		if (typeof _fieldName !== 'string' || _fieldName.trim() === '') {
			throw new TypeError('[Combobox.setCdfield] fieldName은 빈 문자열이 아닌 문자열이어야 합니다.');
		}
		this.draw({ 'data-m-cdkey': _fieldName.trim() });
	},

	/* 기존 동적 필드 API 호환 — 내부 속성은 data-m-nmkey 사용 */
	setNmfield (_fieldName) {
		if (typeof _fieldName !== 'string' || _fieldName.trim() === '') {
			throw new TypeError('[Combobox.setNmfield] fieldName은 빈 문자열이 아닌 문자열이어야 합니다.');
		}
		this.draw({ 'data-m-nmkey': _fieldName.trim() });
	},
	

	//event
	/* ============================================================
	   combobox 이벤트 핸들러 — 인라인 HTML 속성에서 직접 호출
	   (_renderCombobox 내 onclick/onkeyup/onblur/onfocus 참조)
	   ============================================================ */

	 _comboboxSelectedClick(thisObj) {
	    var li = event.target;
	    if (li.tagName !== 'LI') return;
	    var scmb = thisObj.closest('[data-m-type=combobox]');
	    this._comboboxCommit(scmb, li);
	},

	/* 항목 확정 커밋 — 마우스 클릭(_comboboxSelectedClick)과 키보드 Enter(_comboboxKeydown)가
	   공유하는 단일 구현부. prev 와 다르면 inneronchange 발화 → 값/표시 반영 → 연동 자식 갱신 → 닫기. */
	_comboboxCommit(scmb, li) {
	    if (!scmb || !li) return;
	    var v    = li.getAttribute('data-m-value');
	    var t    = li.innerHTML;
	    var prev_v  = scmb.getAttribute('data-m-value');
	    var text_v  = scmb.getAttribute('data-m-text');
	    if (prev_v !== v && scmb.inneronchange) {
	        moca.$g.resolveFn(scmb.inneronchange)(prev_v, text_v, v, t);
	    }
	    scmb.setAttribute('data-m-value', v);
	    scmb.setAttribute('data-m-text', t);
	    if (prev_v !== v) Component._refreshSelectboxChildren(scmb._comp || scmb, new Set());
	    var ipt = scmb.querySelector('.moca_input');
	    if (ipt) ipt.value = t;
	    var div = scmb.querySelector('.searchCmbTable');
	    if (div) div.style.display = 'none';
	},

	/* 키보드 내비게이션 — 검색 타이핑 중 마우스 없이 고를 수 있게 한다(§71).
	   ↓/↑ = 보이는 항목 사이 하이라이트(.on/prevli) 이동(값 미확정 — 확정은 Enter/클릭만),
	   Enter = 하이라이트 항목 커밋(클릭과 동일 경로), Esc = 목록 닫기.
	   닫힌 상태의 ↓/↑ 는 목록을 열고 시작하고, 닫힌 상태의 Enter 는 화면 몫(enterSearchEvt 등)이라 관여하지 않는다. */
	_comboboxKeydown(thisObj) {
	    var key = event.key;
	    if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'Enter' && key !== 'Escape') return;
	    var scmb = thisObj.closest('[data-m-type=combobox]');
	    var div  = scmb.querySelector('.searchCmbTable');
	    if (!div) return;
	    if (key === 'Escape') { div.style.display = 'none'; return; }
	    var visibleLis = function () {
	        return Array.from(div.querySelectorAll('li')).filter(function (li) { return li.style.display !== 'none'; });
	    };
	    if (key === 'Enter') {
	        if (div.style.display === 'none') return;
	        event.preventDefault();
	        var _cur = (scmb.prevli && div.contains(scmb.prevli) && scmb.prevli.style.display !== 'none') ? scmb.prevli : null;
	        this._comboboxCommit(scmb, _cur || visibleLis()[0]);
	        return;
	    }
	    event.preventDefault();   // 캐럿 이동(입력창 처음/끝) 방지
	    if (div.style.display === 'none') this._comboboxFocus(thisObj);   // 닫혀 있으면 열고 시작
	    var vis = visibleLis();
	    if (vis.length === 0) return;
	    var idx = vis.indexOf(scmb.prevli);
	    idx = (key === 'ArrowDown') ? idx + 1 : (idx < 0 ? vis.length - 1 : idx - 1);
	    if (idx >= vis.length) idx = 0;
	    if (idx < 0) idx = vis.length - 1;
	    if (scmb.prevli) scmb.prevli.classList.remove('on');
	    scmb.prevli = vis[idx];
	    scmb.prevli.classList.add('on');
	    scmb.prevli.scrollIntoView({ block: 'nearest' });
	},

	_comboboxSelectedMouseover(thisObj) {
	    var scmb = thisObj.closest('[data-m-type=combobox]');
	    if (scmb.prevli) scmb.prevli.classList.remove('on');
	    scmb.prevli = event.target;
	    if (scmb.prevli) scmb.prevli.classList.add('on');
	},

	_comboboxBlur(thisObj) {
	    setTimeout(function () {
			
	        var scmb = thisObj.closest('[data-m-type=combobox]');
	        var v    = scmb.getAttribute('data-m-value');
	        var div  = scmb.querySelector('.searchCmbTable');
	        if (scmb.prevli) scmb.prevli.classList.remove('on');
	        scmb.prevli = div.querySelector('li[data-m-value="' + v + '"]');
	        if (scmb.prevli) scmb.prevli.classList.add('on');
	        var t = scmb.prevli ? scmb.prevli.innerHTML : '';
	        scmb.setAttribute('data-m-text', t);
	        var ipt = scmb.querySelector('.moca_input');
	        //if (ipt) ipt.value = t;
	        div.style.display = 'none';
	    }, 200);
	},

	/* 레이아웃 pane(overflow:auto) 밖으로 목록이 잘리지 않도록 viewport 기준으로 띄운다. */
	_positionComboboxPopup(scmb, div) {
		if (!scmb || !div) return;
		var rect = scmb.getBoundingClientRect();
		var viewportWidth = document.documentElement.clientWidth || window.innerWidth;
		var viewportHeight = document.documentElement.clientHeight || window.innerHeight;
		var gap = 2;
		var edge = 4;
		var width = Math.min(rect.width, Math.max(0, viewportWidth - edge * 2));
		var left = Math.max(edge, Math.min(rect.left, viewportWidth - width - edge));

		div.style.left = left + 'px';
		div.style.width = width + 'px';
		div.style.minWidth = width + 'px';
		div.style.right = 'auto';
		div.style.bottom = 'auto';
		div.style.maxHeight = '200px';

		var popupHeight = Math.min(div.scrollHeight, 200);
		var spaceBelow = viewportHeight - rect.bottom - gap - edge;
		var spaceAbove = rect.top - gap - edge;
		var openAbove = spaceBelow < popupHeight && spaceAbove > spaceBelow;
		var available = Math.max(0, openAbove ? spaceAbove : spaceBelow);
		var height = Math.min(popupHeight, available);
		div.style.maxHeight = height + 'px';
		div.style.top = (openAbove ? Math.max(edge, rect.top - gap - height) : rect.bottom + gap) + 'px';
	},

	/* ── 목록 필터 (한 곳) ───────────────────────────────────────────────────────
	   ★ 기본은 **대소문자를 구분하지 않는다**(2026-08-31 지시). 사용자는 화면코드를
	     소문자로 치는데(tpl024) 목록은 대문자(TPL024)라, 구분하면 "분명히 있는데 안 나온다"가
	     된다 — 에러도 안 나므로 없는 메뉴로 오해하게 된다.
	     구분이 필요한 화면만 data-m-casesensitive="true" 로 켠다.
	   ★ 포커스 시 필터와 타이핑 시 필터가 **같은 규칙**을 써야 하므로 한 함수로 둔다 —
	     두 곳에 따로 적으면 한쪽만 고쳐져 조용히 갈라진다. */
	_comboboxApplyFilter(scmb, lis, kw) {
	    var _cs = moca.$g.nul(scmb.getAttribute('data-m-casesensitive')) === 'true';
	    var _kw = _cs ? String(kw) : String(kw).toLowerCase();
	    for (var i = 0; i < lis.length; i++) {
	        var _txt = _cs ? lis[i].textContent : lis[i].textContent.toLowerCase();
	        lis[i].style.display = (_kw === '' || _txt.includes(_kw)) ? '' : 'none';
	    }
	},

	_comboboxFocus(thisObj) {
	    var scmb = thisObj.closest('[data-m-type=combobox]');
	    var div = scmb.querySelector('.searchCmbTable');
	    div.style.display = '';
	    this._positionComboboxPopup(scmb, div);
	    var v = scmb.getAttribute('data-m-value');
	    if (scmb.prevli) {
	        scmb.prevli.classList.remove('on');
	    }
	    scmb.prevli = div.querySelector('li[data-m-value="' + v + '"]');

	    if (scmb.prevli) {
	        scmb.prevli.classList.add('on');
	    }

	    if (scmb.hasAttribute('text')) {
	        var filterDiv = thisObj.closest('div.filterheader').nextElementSibling;
	        this._comboboxApplyFilter(scmb, filterDiv.querySelectorAll('li'), thisObj.value);
	    }
	},

	_comboboxFilter(thisObj) {
	    try {
	        /* 내비게이션 키는 keydown(_comboboxKeydown)이 처리 — keyup 필터가 다시 돌면
	           Enter 로 닫은 목록이 재오픈되고 ↑/↓ 하이라이트가 첫 항목 선값으로 덮인다(§71) */
	        var _k = (typeof event !== 'undefined' && event) ? event.key : null;
	        if (_k === 'ArrowDown' || _k === 'ArrowUp' || _k === 'Enter' || _k === 'Escape') return;
	        var scmb      = thisObj.closest('[data-m-type=combobox]');
	        var previous  = scmb.getAttribute('data-m-value') || '';
	        var div       = scmb.querySelector('.searchCmbTable');
	        var filterDiv = thisObj.closest('div.filterheader').nextElementSibling;
	        var lis       = filterDiv.querySelectorAll('li');
	        div.style.display = '';
	        this._positionComboboxPopup(scmb, div);
	        this._comboboxApplyFilter(scmb, lis, thisObj.value);
	        var visibleLis = Array.from(lis).filter(function (li) {
	            return li.style.display !== 'none';
	        });
	        if (visibleLis.length > 0) {
	            scmb.setAttribute('data-m-value', visibleLis[0].getAttribute('data-m-value'));
	            scmb.setAttribute('data-m-text',  visibleLis[0].innerHTML);
	            div.style.display = '';
	        } else {
	            div.style.display = 'none';
	        }
	        if (previous !== (scmb.getAttribute('data-m-value') || '')) {
	            Component._refreshSelectboxChildren(scmb._comp || scmb, new Set());
	        }
	    } catch (e) {
	        alert(e);
	    }
	},

	_comboboxFullShow(thisObj) {
	    var scmb      = thisObj.closest('[data-m-type=combobox]');
	    var filterDiv = thisObj.closest('div.filterheader').nextElementSibling;
	    var lis       = filterDiv.querySelectorAll('li');
	    for (var i = 0; i < lis.length; i++) {
	        lis[i].style.display = '';
	    }
	    var div = scmb.querySelector('.searchCmbTable');
	    var willOpen = div.style.display === 'none';
	    div.style.display = willOpen ? '' : 'none';
	    if (willOpen) this._positionComboboxPopup(scmb, div);
	}

};


/*
 * Combobox — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Combobox extends Component {
	/* 정체성 클래스(§25-2) — Component 생성자가 화면 class 와 무관하게 항상 붙인다.
	   스타일 규칙이 .moca_combobox 를 요구하므로 빠지면 테마가 안 먹는다. 화면은 적지 않아도 된다. */
	static identityClass = 'moca_combobox';
	static fieldWidth = true;   // data-m-width 로 폭을 고른다(Component._applyFieldWidth)

	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, COMBOBOX_EL_FACADE);
		div._comp = this;
		this._renderCombobox();
		if (Array.isArray(div['list'])) {
			div['_sourceList'] = div['list'].slice();
			this._applyParentFilter(false, new Set());
		}
	}
}

for (const _k of Object.keys(comboboxProto)) {
	Object.defineProperty(Combobox.prototype, _k, {
		value: comboboxProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

const COMBOBOX_EL_FACADE = Component.buildElementFacade(Combobox);

/* ============================================================
   옵션 목록 외부 클릭 시 닫기 — inputCalendar 와 동일한 전역 위임 방식
   ============================================================ */
document.addEventListener('click', function (e) {
	var clickedSelectbox = e.target.closest('div[data-m-type="combobox"]');
	document.querySelectorAll('div[data-m-type="combobox"] .searchCmbTable').forEach(function (table) {
		if (table.closest('div[data-m-type="combobox"]') !== clickedSelectbox) table.style.display = 'none';
	});
});

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('combobox', Combobox);
