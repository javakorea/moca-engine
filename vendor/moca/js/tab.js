/*
 * Tab — 탭 컨테이너 (data-m-type="tab")
 * ==========================================================================
 * 탭 하나 = [버튼(.moca_tab_btn) + 패널(.moca_tab_panel)] 한 쌍이고,
 * 둘을 잇는 것은 버튼의 data-m-target(=패널 id)이다. 그래서 **탭 식별자(tabId)는 패널 id** 이며
 * selectTab/removeTab/getTabId … 공개 API 는 전부 "인덱스 또는 이 id" 를 받는다.
 *
 * 선언(정적) 탭과 addTab(동적) 탭은 같은 구조를 만든다 — 화면은 둘을 구분하지 않는다.
 */
const tabProto = {

    /* ── 내부 조회 헬퍼 ────────────────────────────────────────────────── */

    /** 탭 버튼이 들어가는 헤더. 선언에 없으면(동적 탭만 쓰는 화면) 만들어 준다. */
    _header() {
        var _hd = this.el.querySelector(':scope > .moca_tab_header');
        if (!_hd) {
            _hd = document.createElement('div');
            _hd.className = 'moca_tab_header';
            this.el.insertBefore(_hd, this.el.firstChild);
        }
        return _hd;
    },

    _btns()   { return Array.from(this.el.querySelectorAll(':scope > .moca_tab_header > .moca_tab_btn')); },
    _panels() { return Array.from(this.el.querySelectorAll(':scope > .moca_tab_panel')); },

    /** 인덱스(number) 또는 탭 id(string) → 버튼. 생략하면 선택된 탭. */
    _btnOf(_indexOrId) {
        var _btns = this._btns();
        if (_indexOrId === undefined || _indexOrId === null) _indexOrId = this._selectedId;
        if (typeof _indexOrId === 'number') return _btns[_indexOrId] || null;
        for (var i = 0; i < _btns.length; i++) {
            if (_btns[i].getAttribute('data-m-target') === _indexOrId) return _btns[i];
        }
        return null;
    },

    _panelOf(_btn) {
        if (!_btn) return null;
        var _id = _btn.getAttribute('data-m-target');
        var _panels = this._panels();
        for (var i = 0; i < _panels.length; i++) if (_panels[i].id === _id) return _panels[i];
        return document.getElementById(_id);   // 패널을 tab 바깥에 둔 구식 선언 대비
    },

    /** 버튼의 표시문구 — 닫기(✕)가 붙으면 textContent 에 섞이므로 라벨 span 을 본다. */
    _textOf(_btn) {
        if (!_btn) return '';
        var _label = _btn.querySelector(':scope > .moca_tab_label');
        return (_label || _btn).textContent.trim();
    },

    /** 화면 로드 파라미터 — addTab({param}) 이 준 값 + 탭 문구(text). frame.load 3번째 인자. */
    _paramOf(_btn) {
        var _param = this._params[_btn.getAttribute('data-m-target')];
        return Object.assign({ text: this._textOf(_btn) }, _param || {});
    },

    /** 탭 비활성화 여부 — 버튼의 data-m-disabled="true".
     *  네이티브 button.disabled 를 쓰지 않는 이유: disabled 버튼은 클릭 이벤트 자체가 죽어
     *  헤더 위임이 못 받는다 — "비활성 탭도 ontabclick 은 발화"가 요구사항이라 속성으로 든다. */
    _isDisabled(_btn) { return !!_btn && 'true' === _btn.getAttribute('data-m-disabled'); },

    /** 선언 마크업/동적 생성 버튼을 같은 구조로 맞춘다(라벨 span · 닫기 · target 보정). */
    _decorate(_btn) {
        if (!_btn.getAttribute('data-m-target')) {
            _btn.setAttribute('data-m-target', (this.el.id || 'moca_tab') + '_panel' + (++Tab._seq));
        }
        _btn.type = 'button';
        if (!_btn.querySelector(':scope > .moca_tab_label')) {
            var _label = document.createElement('span');
            _label.className = 'moca_tab_label';
            _label.textContent = _btn.textContent.trim();
            _btn.textContent = '';
            _btn.appendChild(_label);
        }
        _btn.setAttribute('aria-disabled', this._isDisabled(_btn) ? 'true' : 'false');
        var _closable = ('true' === _btn.getAttribute('data-m-closable'));
        var _close = _btn.querySelector(':scope > .moca_tab_close');
        if (_closable && !_close) {
            _close = document.createElement('span');
            _close.className = 'moca_tab_close';
            _close.title = '닫기';
            _btn.appendChild(_close);
        } else if (!_closable && _close) {
            _close.remove();
        }
    },

    _fire(_attr, _arg1, _arg2) {
        var _fn = moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute(_attr)));
        if (typeof _fn === 'function') return _fn(this, _arg1, _arg2);   // 반환값: ontabclick veto(false) 판정용
    },

    _renderTab() {
        var _self = this;
        var _hd = this._header();

        this._panels().forEach(function (p) { p.style.display = 'none'; });
        this._btns().forEach(function (b) { _self._decorate(b); });

        /* 클릭은 헤더에 한 번만 위임한다 — 버튼별 바인딩이면 addTab/removeTab 으로
           버튼 배열이 바뀔 때마다 인덱스를 잡아둔 클로저가 어긋난다(구 구현이 그랬다). */
        _hd.addEventListener('click', function (e) {
            var _btn = e.target.closest('.moca_tab_btn');
            if (!_btn || !_hd.contains(_btn)) return;
            if (e.target.closest('.moca_tab_close')) {
                _self.removeTab(_btn.getAttribute('data-m-target'));
                return;
            }
            var _id = _btn.getAttribute('data-m-target');
            /* ontabclick — 헤더 클릭 시 항상 발화(비활성 탭 포함, 선택 확정 전).
               핸들러가 false 를 반환하면 전환 취소(veto — 폼 dirty 체크 등). */
            var _r1 = (typeof _self.onTabClick === 'function') ? _self.onTabClick(_self._btns().indexOf(_btn), _id) : undefined;
            var _r2 = _self._fire('data-m-ontabclick', _self._btns().indexOf(_btn), _id);
            if (_r1 === false || _r2 === false) return;
            if (_self._isDisabled(_btn)) return;             // 비활성 탭 — 클릭 알림만 하고 전환 안 함
            _self.selectTab(_id);
        });

        var _first = this._btns().find(function (b) { return !_self._isDisabled(b); });
        if (_first) this.selectTab(_first.getAttribute('data-m-target'));
    },

    /* ── 공개 API ──────────────────────────────────────────────────────── */

    /** 탭 활성화 — 대상 패널을 보이게 하고 첫 활성화 때 data-m-src 화면을 로드한다.
     *  비활성(data-m-disabled) 탭은 코드 호출에서도 거부한다 — 필요하면 setTabDisabled(id, false) 후 선택. */
    selectTab(_indexOrId) {
        var _btn = this._btnOf(_indexOrId);
        if (!_btn || this._isDisabled(_btn)) return;

        var _id  = _btn.getAttribute('data-m-target');
        var _src = _btn.getAttribute('data-m-src');
        var _prevId = this._selectedId;
        var _prevPanel = this._panelOf(this._btnOf(_prevId));

        this._btns().forEach(function (b) { b.classList.remove('active'); });
        this._panels().forEach(function (p) { p.style.display = 'none'; });
        _btn.classList.add('active');

        var _panel = this._panelOf(_btn);
        var _loading = false;                    // 이번 호출에서 frame.load 를 시작했나
        if (_panel) {
            _panel.style.display = '';
            if (_src && !_panel.dataset.mLoaded) {
                _loading = true;
                _panel.dataset.mLoaded = 'true';
                _panel.setAttribute('data-m-type', 'frame');
                /* 이 탭 안 화면의 $p.close() 가 자기 탭을 닫게 한다 — 팝업(popup.open)·
                   MDI(openTab)와 같은 _closeSelf 규약이라 화면은 자기가 무엇에 담겼는지 몰라도 된다. */
                _panel._closeSelf = function () { this.removeTab(_id); }.bind(this);
                frame.load(_panel, _src, this._paramOf(_btn));
            }
        }

        this._selectedId = _id;
        this._selectedIndex = this._btns().indexOf(_btn);

        /* 숨김(display:none) 중 패널 크기가 바뀌면 화면의 resize 핸들러가 0크기라 무시된다 —
           다시 보이게 된 다음 프레임에 재발화(MDI _activateTab 과 같은 이유, PART C §1-28). */
        if (_prevId && _prevId !== _id) {
            requestAnimationFrame(function () { window.dispatchEvent(new Event('resize')); });
        }

        /* 화면 라이프사이클 훅 — 같은 탭 재선택은 전환이 아니므로 제외.
           최초 활성화(_loading)의 onactivate 는 frame.load 완료부가 onpageload 직후에 발화한다. */
        if (_prevId !== _id) {
            if (_prevPanel) frame._fireScreenHook(_prevPanel, 'ondeactivate');
            if (!_loading)  frame._fireScreenHook(_panel, 'onactivate');
        }

        if (typeof this.onTabChange === 'function') this.onTabChange(this._selectedIndex, _id);
        this._fire('data-m-ontabchange', this._selectedIndex, _id);
    },

    /** 선택된 탭의 0-base 인덱스. 탭이 없으면 -1 */
    getSelectedIndex() {
        var _btn = this._btnOf(this._selectedId);
        return _btn ? this._btns().indexOf(_btn) : -1;
    },

    /** 탭 id(=패널 id). 인덱스를 생략하면 선택된 탭의 id. 없으면 null */
    getTabId(_index) {
        var _btn = this._btnOf(_index);
        return _btn ? _btn.getAttribute('data-m-target') : null;
    },

    /** 탭 id → 0-base 인덱스. 없으면 -1 */
    getTabIndex(_id) {
        var _btn = this._btnOf(_id);
        return _btn ? this._btns().indexOf(_btn) : -1;
    },

    /** 탭 개수 */
    getTabCount() { return this._btns().length; },

    /** 전체 탭 id 배열(표시 순서) */
    getTabIds() {
        return this._btns().map(function (b) { return b.getAttribute('data-m-target'); });
    },

    /** 탭 제목. 생략하면 선택된 탭 */
    getTabTitle(_indexOrId) { return this._textOf(this._btnOf(_indexOrId)); },

    /** 탭 제목 변경 */
    setTabTitle(_indexOrId, _title) {
        var _btn = this._btnOf(_indexOrId);
        if (!_btn) return false;
        _btn.querySelector(':scope > .moca_tab_label').textContent = _title ?? '';
        return true;
    },

    /**
     * 탭 추가 — 버튼과 패널을 함께 만든다. 반환값은 탭 id.
     * option: { id, text, src, param, closable, index, select, disabled }
     *   id       탭 id(=패널 id). 생략하면 자동 생성. 같은 id 가 이미 있으면 새로 만들지 않고 활성화만 한다.
     *   text     탭 문구(기본: id)
     *   src      패널에 로드할 화면. 활성화 시점에 frame.load 된다(선언 탭과 동일 — 안 누른 탭은 안 받는다)
     *   param    그 화면의 $p.getParameter() 로 넘길 값
     *   closable 탭에 닫기(✕) 표시 — 클릭 시 removeTab
     *   index    끼워넣을 위치(0-base, 생략하면 맨 뒤)
     *   select   추가 후 활성화 여부(기본 true)
     *   disabled 비활성 상태로 추가(선택 불가 — setTabDisabled 로 해제)
     */
    addTab(_option) {
        var _opt = _option || {};
        var _id  = _opt.id || ((this.el.id || 'moca_tab') + '_panel' + (++Tab._seq));

        if (this._btnOf(_id)) {          // 이미 있는 탭 → 활성화만(mdi.openTab 과 같은 규약)
            if (_opt.select !== false) this.selectTab(_id);
            return _id;
        }

        var _btn = document.createElement('button');
        _btn.className = 'moca_tab_btn';
        _btn.setAttribute('data-m-target', _id);
        if (_opt.src) _btn.setAttribute('data-m-src', _opt.src);
        if (_opt.closable) _btn.setAttribute('data-m-closable', 'true');
        if (_opt.disabled) _btn.setAttribute('data-m-disabled', 'true');
        _btn.textContent = (_opt.text ?? _id);
        this._decorate(_btn);
        this._header().insertBefore(_btn, (typeof _opt.index === 'number') ? this._btns()[_opt.index] : null);

        /* 패널은 tab 의 직속 자식이어야 한다 — frame.load 가 부모가 tab 인지로 스코프 경로를 짓는다 */
        var _panel = document.getElementById(_id);
        if (!_panel) {
            _panel = document.createElement('div');
            _panel.id = _id;
            _panel.className = 'moca_tab_panel';
            this.el.appendChild(_panel);
        }
        _panel.style.display = 'none';

        if (_opt.param) this._params[_id] = _opt.param;
        if (_opt.select !== false) this.selectTab(_id);
        return _id;
    },

    /**
     * 탭 삭제 — 버튼·패널을 제거하고, 지우는 탭이 활성탭이면 이웃 탭(오른쪽 우선)을 활성화한다.
     * 인덱스를 생략하면 선택된 탭. 없는 탭이면 false.
     */
    removeTab(_indexOrId) {
        var _btn = this._btnOf(_indexOrId);
        if (!_btn) return false;

        var _id    = _btn.getAttribute('data-m-target');
        var _idx   = this._btns().indexOf(_btn);
        var _panel = this._panelOf(_btn);
        var _wasSelected = (_id === this._selectedId);

        /* 보이던 화면이 닫힌다 — 제거 전에 ondeactivate 발화(정리 훅).
           비선택 탭은 이미 전환 시점에 받았으므로 중복 발화하지 않는다. */
        if (_wasSelected && _panel) frame._fireScreenHook(_panel, 'ondeactivate');

        _btn.remove();
        /* 패널 DOM 만 제거하고 화면 스코프(mocaTop['m$N'])는 지우지 않는다 — popup/MDI 도 같다.
           화면이 document 에 건 리스너가 $p(=m$N)를 **이름으로** 참조하는 경우가 있어(COM_TITLE 의
           툴팁 닫기 리스너), 전역에서 지우면 이후 아무 클릭에서나 ReferenceError 로 죽는다(실측). */
        if (_panel) _panel.remove();
        delete this._params[_id];

        if (_wasSelected) {
            this._selectedId = null;
            this._selectedIndex = -1;
            /* 오른쪽 탭 → 없으면 왼쪽 탭. 비활성(disabled) 탭은 건너뛴다 — selectTab 이 거부해
               "아무 탭도 선택 안 됨"으로 끝나는 것을 막는다. */
            var _rest = this._btns(), _next = null, i;
            for (i = _idx; i < _rest.length && !_next; i++)  if (!this._isDisabled(_rest[i])) _next = _rest[i];
            for (i = _idx - 1; i >= 0 && !_next; i--)        if (!this._isDisabled(_rest[i])) _next = _rest[i];
            if (_next) this.selectTab(_next.getAttribute('data-m-target'));
        }
        return true;
    },

    /**
     * 탭 비활성화/해제 — **인자 2개 모두 필수**(생략 불가).
     * 비활성 탭은 클릭·selectTab 으로 전환되지 않는다(ontabclick 은 발화).
     * 현재 선택된 탭을 비활성화해도 선택은 유지된다(이후 재선택만 막힘).
     */
    setTabDisabled(_indexOrId, _disabled) {
        /* 생략을 허용하지 않는다 — 둘 다 선택적이면 호출부에서 무엇을 생략했는지가 안 읽혀 헷갈리고,
           setTabDisabled(false) 처럼 첫 자리에 boolean 을 넘긴 실수가 "탭 매칭 실패"로 조용히
           지나간다. 다른 탭 메서드의 [indexOrId] 생략 관례와 달리 여기만 필수로 둔다. */
        if (_indexOrId === undefined || _indexOrId === null || typeof _disabled !== 'boolean') {
            console.warn('[MOCA] setTabDisabled(indexOrId, disabled) — 인자 2개를 모두 지정하세요.');
            return false;
        }
        var _btn = this._btnOf(_indexOrId);
        if (!_btn) return false;
        if (_disabled) _btn.setAttribute('data-m-disabled', 'true');
        else           _btn.removeAttribute('data-m-disabled');
        _btn.setAttribute('aria-disabled', _disabled ? 'true' : 'false');
        return true;
    },

    /** 탭 비활성화 여부. 생략하면 선택된 탭. 없는 탭이면 false */
    isTabDisabled(_indexOrId) { return this._isDisabled(this._btnOf(_indexOrId)); },

    /** 탭에 로드된 화면 새로고침(같은 src·같은 파라미터로 재로드). 아직 로드 전이면 아무 것도 하지 않는다. */
    reloadTab(_indexOrId) {
        var _panel = this._panelOf(this._btnOf(_indexOrId));
        if (!_panel || !_panel.dataset.mLoaded) return false;
        frame.reload(_panel);
        return true;
    }

};

/*
 * Tab — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 * 상태(_selectedId/_params/onTabClick/onTabChange)는 인스턴스에 보유($p.get(id) 가 인스턴스 반환).
 */
class Tab extends Component {
	/* 정체성 클래스(§25-2) — Component 생성자가 화면 class 와 무관하게 항상 붙인다.
	   스타일 규칙이 .moca_tab 를 요구하므로 빠지면 테마가 안 먹는다. 화면은 적지 않아도 된다. */
	static identityClass = 'moca_tab';

    constructor(div) {
        super(div);
        Object.setPrototypeOf(div, TAB_EL_FACADE);
        div._comp = this;
        this._selectedId = null;
        this._selectedIndex = -1;
        this._params = {};          // 탭 id → frame.load 파라미터(addTab({param}))
        this._renderTab();
    }
}

Tab._seq = 0;                        // 자동 생성 탭 id 일련번호

for (const _k of Object.keys(tabProto)) {
    Object.defineProperty(Tab.prototype, _k, {
        value: tabProto[_k], writable: true, configurable: true, enumerable: false,
    });
}

const TAB_EL_FACADE = Component.buildElementFacade(Tab);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('tab', Tab);
