/*
 * MOCA ButtonGroup 컴포넌트 (demo)
 * --------------------------------------------------------------------------
 * `div[data-m-type="buttonGroup"]` 을 표준 버튼 영역으로 렌더한다 — 적은 버튼을 엔진이 정한 정렬·간격·모양으로 나란히.
 *
 * ★ 기획 의도 — 신규·수정·저장·취소·삭제 버튼을 화면마다 제각각 만들면 상태(조회/수정/신규)와 경우(행 선택·취소·
 *   저장 후·목록 0건·모바일 오버레이)에 따라 서로 보이고 숨기는 분기를 화면이 직접 짜야 해 코드가 얽힌다.
 *   그 분기를 엔진 한 곳으로 모았다 — 화면은 폼 상태만 바꾸고 버튼 display 는 만지지 않는다(moca-engine.md §16-1).
 *
 * ★ 유형(preset, 2026-10-02) — 프로젝트가 버튼 그룹 유형을 정의하고 화면은 이름만 고른다(data-m-preset).
 *   유형 = 모양(cls) + 상태를 읽는 법(state) + 표시 규칙(visible) + 클릭 공통 처리(before) — 전부 선택.
 *   엔진 기본 유형은 crud(아래 CRUD 동작) 하나, 프로젝트 유형은 mconfig.buttonGroupPresets. 자세히 moca-engine.md §16-6.
 *   유형 결정: data-m-preset → 없고 data-m-form 이 있으면 crud → 둘 다 없으면 이름 없음(모양만 기본, 버튼 전부 항상 표시).
 *
 * ── crud 유형(엔진 기본) ───────────────────────────────────────────────────
 * data-m-form 으로 연동한 form 의 status('R'/'U'/'C')와 데이터 유무(form._hasData)에
 * 따라 버튼 표시(display)를 자동 제어하고, 버튼 클릭 시 역할별 공통 처리
 * (form.reset / form.setStatus / 타이틀 변경 / validate)를 먼저 수행한 뒤
 * 화면 함수(data-m-buttons 의 "|함수명")가 선언되어 있으면 이어서 호출한다.
 *
 * ── 지원 속성 ─────────────────────────────────────────────────────────────
 *   data-m-preset  : (선택) 유형 이름 — 엔진 crud 또는 mconfig.buttonGroupPresets 의 키
 *   data-m-form    : 연동할 form 의 id (같은 frame 스코프 안에서 찾는다) — 유형 함수의 pCtx.form
 *   data-m-buttons : "라벨[|화면함수],라벨[|화면함수],…"
 *                    예) "신규|$p.fn_new,수정,저장|$p.fn_save,취소|$p.fn_cancelEdit,삭제|$p.fn_delete"
 *                    crud 유형에서만 라벨 신규/수정/저장/취소/삭제에 역할(new/edit/save/cancel/del)이 부여된다.
 *                    그 외(다른 라벨·다른 유형)는 etc — 유형 규칙이 없으면 항상 표시.
 *   data-m-title   : (선택) 타이틀 문구를 자동 세팅할 요소 id — 폼 status 에 연동
 *                    (applyStatus 가 'C'→"신규 등록", 'U'→"수정", 'R'→"상세" 자동 세팅.
 *                     행선택/취소/신규 등 상태가 바뀌는 모든 경로에서 동기화)
 *
 * ── 역할별 표시 규칙 (form status 기준) ───────────────────────────────────
 *   new    : R                          (읽기 상태에서만)
 *   edit   : R + 폼에 데이터 있음
 *   del    : R + 폼에 데이터 있음
 *   save   : U 또는 C
 *   cancel : U 또는 C
 *   etc    : 항상 표시
 *
 * ── 역할별 클릭 공통 처리 (화면 함수 호출 "이전"에 수행) ───────────────────
 *   new    : form.reset() → form.setStatus('C') → 타이틀 "신규 등록"
 *            단, 연동 폼에 data-m-refgrid 가 있으면 전부 스킵(그리드 주도 신규 —
 *            화면 fn_new 의 grid.addRow 와 refgrid 옵저버/onRowSelected 가 담당)
 *   edit   : form.setStatus('U') → 타이틀 "수정"
 *   save   : form.validate() (실패 시 화면 함수 미호출)
 *   cancel : form.setStatus('R') → 타이틀 "상세" → refgrid 폼이면 선택행 원상복구
 *            (신규행 'C'=removeRow 행 제거+폼 reset / 그 외=restoreRow 원복+폼 재세팅)
 *            → refgrid 화면은 취소 화면 함수 자체가 불필요("취소" 만 선언)
 *   del    : (공통 처리 없음 — 확인/삭제는 화면 몫)
 *
 * ── 지원 API (인스턴스 메서드) ─────────────────────────────────────────────
 *   applyStatus()      : 연동 폼 상태를 다시 읽어 버튼 표시 갱신
 *                        (form.setStatus/reset/setRowJSON 이 자동 호출해 준다)
 *   getButton(label)   : 라벨(또는 역할명)로 버튼 엘리먼트 반환
 *
 * ── 모바일 신규 FAB (자동) ─────────────────────────────────────────────────
 *   buttonGroup 이 상세 오버레이 칸([data-m-mobileview="pop"]) 안에 있고 '신규' 역할
 *   버튼이 선언돼 있으면, 목록 위에 뜨는 "＋" 플로팅 버튼을 pop 밖(부모 레이아웃)에
 *   자동 렌더한다. 모바일에선 신규 버튼이 pop 과 함께 숨어 "행을 열어야 신규가 보이는"
 *   구조가 되는데(목록 0건이면 진입 자체가 불가), FAB 가 목록 상태에서 신규 진입을 연다.
 *   - 탭 시 pop 오버레이를 열고(mob_lr_active) 기존 신규 클릭 흐름(_onButtonClick)을 그대로 탄다.
 *   - 표시는 신규 버튼과 동일 규칙(status 'R')을 따르고, 컨텍스트(모바일/좁은패널 한정)는
 *     CSS 가 결정(기본 display:none — moca.css / 표시 — mobile.css 2컨텍스트, moca-rules.md §7 반응형).
 *   - 신규 취소 시엔 남는 상세가 없으므로 오버레이를 목록으로 자동 복귀시킨다(_closeMobilePop —
 *     mob_lr_active 클래스 제거만이라 PC(클래스 없음)는 no-op).
 *   - "목록" 닫기 버튼으로 나갈 때 편집 중('U'/'C')이면 취소와 동일 흐름을 자동 수행한다(_bindPopClose —
 *     안 하면 'C' 행이 그리드에 남고 폼 상태도 편집으로 남아 FAB 가 안 돌아온다).
 *   - 저장/삭제 후 목록 복귀는 tran(insert/update/delete) 공통이 담당(moca.js _saveSingle).
 * ========================================================================== */

/* ============================================================
   버튼 그룹 유형(preset) — 2026-10-02
   유형 = 모양(cls) + 상태를 읽는 법(state) + 표시 규칙(visible) + 클릭 공통 처리(before).
   전부 선택이다 — cls 만 있으면 디자인 공통화, before 를 더하면 클릭 공통 처리, state+visible 을 더하면 표시/숨김 공통화.
   ・엔진 기본 유형은 crud 하나(폼 연동 CRUD — 종전 동작 그대로). data-m-preset 이 없고 data-m-form 이 있으면 crud.
   ・프로젝트 유형은 mconfig.buttonGroupPresets[이름] — 같은 이름(crud)을 정의하면 엔진 것 위에 덮는다(키 단위).
   ・visible·before 의 키는 버튼 라벨(「승인」). crud 는 역할 이름(new/edit/save/cancel/del)도 키로 쓴다.
   ・함수 인자 pCtx = { group, form, scope, hasData, state, label, button } — moca-engine.md §16-6
   ============================================================ */
const BUTTON_GROUP_ENGINE_PRESETS = {
    crud: {
        roles: true,   // 라벨 신규·수정·저장·취소·삭제를 역할로 읽는다(역할 class·클릭 공통 처리·타이틀·모바일 FAB) — 엔진 전용 키
        state: function (pCtx) { return (pCtx.form && pCtx.form.getStatus) ? pCtx.form.getStatus() : 'R'; },
        visible: {
            'new':    function (pState)       { return pState === 'R'; },
            'edit':   function (pState, pCtx) { return pState === 'R' && pCtx.hasData; },
            'del':    function (pState, pCtx) { return pState === 'R' && pCtx.hasData; },
            'save':   function (pState)       { return pState === 'U' || pState === 'C'; },
            'cancel': function (pState)       { return pState === 'U' || pState === 'C'; },
        },
    },
};

const buttonGroupProto = {

    /* 라벨 → 역할(crud 유형에서만). 역할이 표시 규칙과 클릭 공통 처리를 결정한다 */
    _roleMap: { '신규': 'new', '수정': 'edit', '저장': 'save', '취소': 'cancel', '삭제': 'del' },

    /* 폼 status → 타이틀 문구 (applyStatus 가 data-m-title 요소에 자동 세팅 — crud 유형) */
    _titleMap: { 'C': '신규 등록', 'U': '수정', 'R': '상세' },

    /* 역할별 버튼 CSS 클래스 (기존 화면 버튼 클래스 재사용) — 역할이 없는 버튼(etc)은 btn_neutral */
    _classMap: { 'new': 'bd_btn_new', 'edit': 'bd_btn_edit', 'save': 'bd_btn_save',
                 'cancel': 'bd_btn_cancel', 'del': 'bd_btn_del', 'etc': 'btn_neutral' },

    /* 유형 정하기 — data-m-preset · 없으면 data-m-form 이 있을 때 crud · 둘 다 없으면 이름 없음(모양만 엔진 기본, 전부 항상 표시).
       ★ 종전에는 폼이 없어도 라벨을 역할로 읽어, 폼 없는 「저장」·「수정」이 오류 없이 영영 숨었다 — 이제 역할은 crud 에서만 읽는다 */
    _resolvePreset () {
        var _name = String(this.getAttribute('data-m-preset') || '').trim();
        if (!_name && this.getAttribute('data-m-form')) _name = 'crud';
        var _eng = _name ? BUTTON_GROUP_ENGINE_PRESETS[_name] : null;
        var _prj = (_name && window.mconfig && mconfig.buttonGroupPresets) ? mconfig.buttonGroupPresets[_name] : null;
        if (_name && !_eng && !_prj) {
            console.warn('[buttonGroup] data-m-preset="' + _name + '" — 그런 유형이 없습니다. 엔진 기본은 crud 뿐이고, 프로젝트 유형은 moca_config.js 의 buttonGroupPresets 에 정의합니다. 지금은 모양만 기본으로 그리고 버튼을 전부 보입니다.');
        }
        var _p = { name: _name, roles: !!(_eng && _eng.roles), cls: '', state: null, visible: {}, before: {} };
        [_eng, _prj].forEach(function (_d) {
            if (!_d) return;
            if (_d.cls) _p.cls = _d.cls;
            if (typeof _d.state === 'function') _p.state = _d.state;
            Object.assign(_p.visible, _d.visible || {});
            Object.assign(_p.before, _d.before || {});
        });
        if (!_p.state && Object.keys(_p.visible).length) {
            console.warn('[buttonGroup] 유형 "' + _name + '" 에 visible 은 있는데 state 가 없습니다 — 표시 규칙은 state(상태를 읽는 함수)가 있어야 동작합니다. 지금은 버튼을 전부 보입니다.');
        }
        return _p;
    },

    /* 유형 함수에 넘기는 상황 묶음(pCtx) — 화면마다 다른 것(폼·스코프·누른 버튼)을 여기에 담는다 */
    _ctx (_def) {
        var _form = this._getFormComp();
        var _scope = null;
        try { _scope = moca.$g.getScope(this.el); } catch (e) { _scope = null; }
        return {
            group:   this,                          // 이 버튼 그룹(getButton 등)
            form:    _form,                         // data-m-form 으로 연결한 폼 컴포넌트, 없으면 null
            scope:   _scope,                        // 이 화면의 스코프($p) — 다른 컴포넌트는 pCtx.scope.get('id')
            hasData: !!(_form && _form._hasData),   // 폼에 행이 채워져 있나(setRowJSON=true · reset=false)
            state:   undefined,                     // applyStatus 가 state() 결과를 넣는다
            label:   _def ? _def.label : '',        // 누른 버튼의 라벨(before 에서만)
            button:  _def ? _def.btnEl : null,      // 누른 버튼 요소(before 에서만)
        };
    },

    /* ============================================================
       _renderButtonGroup — data-m-buttons 파싱 후 버튼 렌더
       ============================================================ */
    _renderButtonGroup () {
        var el    = this.el;
        var _self = this;
        el.classList.add('bd_modal_btns');
        this._preset = this._resolvePreset();
        if (this._preset.cls) el.classList.add(this._preset.cls);   // 유형 모양 — 프로젝트 CSS 의 .{cls} button { … }

        this._buttons = [];
        (el.getAttribute('data-m-buttons') || '').split(',').forEach(function (_tok) {
            _tok = _tok.trim();
            if (!_tok) return;
            var _pair  = _tok.split('|');
            var _label = _pair[0].trim();
            var _fn    = (_pair[1] || '').trim();
            var _role  = _self._preset.roles ? (_self._roleMap[_label] || 'etc') : 'etc';

            var _btn = document.createElement('button');
            _btn.type      = 'button';
            _btn.className = _self._classMap[_role];
            _btn.setAttribute('data-m-role', _role);
            _btn.setAttribute('data-label', _label);   // 버튼 하나만 꾸밀 때 — 프로젝트 CSS .{cls} button[data-label="반려"]
            _btn.textContent = _label;

            var _def = { label: _label, role: _role, fn: _fn, btnEl: _btn };
            /* 인라인 핸들러 문자열 대신 클로저 바인딩(스코프 id 불필요, §8-4 참고) */
            _btn.addEventListener('click', function () { _self._onButtonClick(_def); });

            el.appendChild(_btn);
            _self._buttons.push(_def);
        });

        if (this._preset.roles) {          // 모바일 pop 닫기·신규 FAB 은 CRUD 역할이 있어야 뜻이 있다
            this._bindPopClose();
            this._renderMobileFab();
        }
        this.applyStatus();
    },

    /* ============================================================
       모바일 pop "목록" 복귀 = 편집 중이면 취소로 처리
       — 닫기 버튼(.mob_panel_close_btn)은 오버레이 클래스만 제거하므로(mdi.js 상시 핸들러)
         편집 상태가 그대로 남는다: 신규 중이었으면 'C' 행이 그리드에 남고 폼 status 도 'C' 라
         FAB(R 전용)가 안 돌아온다(실사고 2026-08-11). 닫기 시 폼이 'U'/'C' 면
         취소 버튼과 완전히 같은 흐름(공통 처리 + 화면 함수)을 태워 상태를 정리한다.
       ============================================================ */
    _bindPopClose () {
        var _self = this;
        var _pop  = this.el.closest('[data-m-mobileview="pop"]');
        if (!_pop || _pop._btgCloseBound) return;      // pop 당 1회(같은 pop 안 buttonGroup 복수 대비)
        _pop._btgCloseBound = true;
        _pop.addEventListener('click', function (e) {
            if (!e.target.closest('.mob_panel_close_btn')) return;
            var _form = _self._getFormComp();
            var _st   = (_form && _form.getStatus) ? _form.getStatus() : 'R';
            if (_st !== 'U' && _st !== 'C') return;    // 조회 상태면 그냥 닫기(취소할 것 없음)
            var _cancel = (_self._buttons || []).filter(function (_b) { return _b.role === 'cancel'; })[0];
            if (_cancel) _self._onButtonClick(_cancel);                       // 취소 버튼과 동일 흐름
            else { _form.setStatus('R'); _self._cancelRefGrid(_form); }       // 취소 미선언 화면 폴백(공통 처리만)
        }, true);
    },

    /* ============================================================
       모바일 신규 FAB — pop 상세 구조에서 목록 위 "＋" 버튼 자동 렌더
       (파일 상단 "모바일 신규 FAB" 주석 참고. pop 밖 부모 레이아웃에
        붙여야 pop 이 숨은 목록 상태에서도 보인다 — pop 자신이 레이아웃일
        수 있으므로 parentElement 부터 closest 탐색)
       버튼 실체는 floatingButton 컴포넌트다(_componentSrc 의존배열로 선로드 보장) —
       화면 하드코딩 없이 엔진이 data-m-type="floatingButton" 을 생성·초기화한다.
       moca_btg_fab class 는 "모바일 컨텍스트에서만 표시 + 신규 정체색" CSS 게이트.
       ============================================================ */
    _renderMobileFab () {
        var _self = this;
        var _pop  = this.el.closest('[data-m-mobileview="pop"]');
        if (!_pop || !_pop.parentElement) return;
        var _def = (this._buttons || []).filter(function (_b) { return _b.role === 'new'; })[0];
        if (!_def) return;
        var _lay = _pop.parentElement.closest('.moca_layout');
        if (!_lay) return;
        var _Cls = Component.types['floatingButton'];
        if (!_Cls) return;                              // 의존 미로드(비정상) — FAB 없이 동작 유지

        var _old = _lay.querySelector(':scope > .moca_btg_fab');   // 재렌더 중복 방지
        if (_old) _old.remove();

        var _fab = document.createElement('div');
        _fab.className = 'moca_btg_fab';
        _fab.setAttribute('data-m-type', 'floatingButton');
        _fab.setAttribute('data-m-label', '');          // 아이콘 전용(원형)
        _fab.setAttribute('data-m-icon', 'plus');
        _fab.setAttribute('data-m-draggable', 'true');  // 모바일에서만 드래그 가능(PC는 CSS pointer-events:none)
        
        _lay.appendChild(_fab);
        new _Cls(_fab);                                 // 컴포넌트 초기화(aria/아이콘/드래그 포함)
        _fab.setAttribute('aria-label', _def.label);
        _fab.addEventListener('click', function () {
            _pop.classList.add('mob_lr_active');        // 상세 오버레이 열기(§11 상시 핸들러와 동일하게 클래스만 토글)
            _self._onButtonClick(_def);                 // 이후는 기존 신규 클릭 흐름 그대로
        });
        this._fabEl = _fab;
    },

    /* 모바일 pop 오버레이 닫기 — 클래스 제거만(PC 는 클래스가 없어 no-op) */
    _closeMobilePop () {
        var _pop = this.el.closest('[data-m-mobileview="pop"]');
        if (_pop) _pop.classList.remove('mob_lr_active');
    },

    /* ============================================================
       클릭 — 역할별 공통 처리 후 화면 함수 호출
       ============================================================ */
    _onButtonClick (_def) {
        var _form = this._getFormComp();
        /* 유형의 클릭 공통 처리(before) — 라벨 키 먼저, crud 는 역할 키도. false 를 돌려주면 여기서 멈춘다(화면 함수 안 부름) */
        var _p  = this._preset || {};
        var _bf = (_p.before || {})[_def.label] || (_def.role !== 'etc' ? (_p.before || {})[_def.role] : null);
        if (typeof _bf === 'function' && _bf(this._ctx(_def)) === false) return;
        if (_form && _p.roles) {
            switch (_def.role) {
                case 'new':
                    /* 연동 폼이 그리드 실시간 연동(data-m-refgrid)이면 신규는 "그리드 주도" —
                       fn_new → grid.addRow(트리는 위치선택 팝업/비동기) → 행 삽입·선택 →
                       refgrid 옵저버가 폼 채움 → 화면 onRowSelected 가 setStatus('C').
                       클릭 즉시 reset/'C' 하면 팝업 취소 시 빈 폼이 'C' 로 방치되고
                       reset 도 어차피 setRowJSON 으로 덮이므로 공통 처리를 건너뛴다. */
                    if (!_form.getAttribute('data-m-refgrid')) {
                        _form.reset();
                        _form.setStatus('C');   // → applyStatus 가 타이틀 "신규 등록" 자동 세팅
                    } else if (!_def.fn) {
                        /* 설정 실수 가드 — 그리드 주도 신규는 화면 함수(addRow 호출)가 필수 */
                        console.warn('[buttonGroup] 그리드 주도 신규(data-m-refgrid 폼)는 data-m-buttons 에 "신규|$p.fn_xxx" 처럼 화면 함수 선언이 필요합니다 — 지금은 클릭해도 아무 동작이 없습니다.');
                    } else if (typeof _form._resolveRefGrid === 'function' && !_form._resolveRefGrid()) {
                        /* 설정 실수 가드 — refgrid 해석 실패(id 오타/대상 frame 미로드)면 addRow 도 실패한다 */
                        console.warn('[buttonGroup] data-m-refgrid 그리드 해석 실패 — 속성값을 확인하세요: ' + _form.getAttribute('data-m-refgrid'));
                    }
                    break;
                case 'edit':
                    _form.setStatus('U');    // → 타이틀 "수정" 자동
                    break;
                case 'save':
                    if (!_form.validate()) return;   // 필수값 실패 시 화면 함수 미호출
                    break;
                case 'cancel':
                    var _wasNew = _form.getStatus && _form.getStatus() === 'C';
                    _form.setStatus('R');    // → 타이틀 "상세" 자동
                    this._cancelRefGrid(_form);
                    /* 신규 취소는 남는 상세가 없다 — 모바일 pop 오버레이면 목록으로 복귀
                       (수정 취소 'U' 는 원래 글 상세로 원복되므로 오버레이 유지) */
                    if (_wasNew) this._closeMobilePop();
                    break;
            }
        }
        if (_def.fn) {
            var _f = moca.$g.resolveFn(_def.fn);
            if (typeof _f === 'function') _f(_def.btnEl, _form, this._ctx(_def));   // 셋째 인자 pCtx — 종전 두 인자는 그대로
        }
    },

    /* ============================================================
       [취소] 공통 — refgrid 폼이면 그리드 선택행을 원상복구 (화면 함수 불필요)
       · 신규행('C') : removeRow — 행 제거 + 선택해제(moca:rowclear 로 폼 자동 reset)
       · 그 외(U/D)  : restoreRow — 데이터 원복 + moca:rowselect 재발행으로 폼 재세팅
       화면 함수(fn)가 선언돼 있으면 이 공통 처리 "후"에 호출된다(추가 후속처리용).
       refgrid 미선언 폼은 아무것도 하지 않는다(종전 동작 그대로 — 취소 의미는 화면 몫).
       ============================================================ */
    _cancelRefGrid (_form) {
        if (!_form.getAttribute('data-m-refgrid')) return;
        var _grd = (typeof _form._resolveRefGrid === 'function') ? _form._resolveRefGrid() : null;
        if (_grd && _grd._comp) _grd = _grd._comp;             // 엘리먼트면 인스턴스로 승격(§5-6)
        if (!_grd || typeof _grd.restoreRow !== 'function') return;
        var _idx = _grd.getSelectedRowIndex ? _grd.getSelectedRowIndex() : null;
        if (_idx == null || String(_idx).trim() === '' || !_grd.list || _grd.list[_idx] == null) return;
        var _row = _grd.list[_idx];
        if (_row._system && _row._system.status === 'C') _grd.removeRow(_idx);
        else _grd.restoreRow(_idx);
    },

    /* ============================================================
       applyStatus — 연동 폼의 status/데이터 유무로 버튼 표시 + 타이틀 갱신
       (form.setStatus / reset / setRowJSON 이 자동 호출)
       타이틀은 status 의 함수(_titleMap) — 상태가 바뀌는 모든 경로에서 자동 동기화
       ============================================================ */
    applyStatus () {
        var _p   = this._preset || (this._preset = this._resolvePreset());
        var _ctx = this._ctx(null);
        /* 상태 — 유형에 state 가 없으면 표시/숨김을 관리하지 않는다(버튼 전부 표시 — 디자인만 공통화하는 유형) */
        var _st  = _p.state ? _p.state(_ctx) : undefined;
        _ctx.state = _st;
        var _ruleOf = function (_b) {
            if (!_p.state) return null;
            return _p.visible[_b.label] || (_b.role !== 'etc' ? _p.visible[_b.role] : null) || null;
        };
        (this._buttons || []).forEach(function (_b) {
            var _rule = _ruleOf(_b);                       // 규칙이 없는 버튼은 항상 표시
            _b.btnEl.style.display = (typeof _rule === 'function' && !_rule(_st, _ctx)) ? 'none' : '';
        });
        /* 모바일 신규 FAB — 신규 버튼과 동일 규칙. display:'' 는 CSS(컨텍스트 판정)에 위임 */
        if (this._fabEl) {
            var _nr = _p.state ? _p.visible['new'] : null;
            this._fabEl.style.display = (typeof _nr === 'function' && !_nr(_st, _ctx)) ? 'none' : '';
        }
        if (_ctx.form && _p.roles) this._setTitle(this._titleMap[_st] || '상세');
    },

    /* 라벨(또는 역할명)로 버튼 엘리먼트 반환 */
    getButton (_label) {
        var _hit = (this._buttons || []).filter(function (_b) {
            return _b.label === _label || _b.role === _label;
        })[0];
        return _hit ? _hit.btnEl : null;
    },

    /* 연동 form 컴포넌트 인스턴스 (같은 frame 스코프 안에서만) */
    _getFormComp () {
        var _formId = this.getAttribute('data-m-form');
        if (!_formId) return null;
        var _el = this._findInScope(_formId);
        return (_el && _el._comp) ? _el._comp : null;
    },

    /* data-m-title 요소에 타이틀 문구 세팅 (미지정 시 무시) */
    _setTitle (_text) {
        var _titleId = this.getAttribute('data-m-title');
        if (!_titleId) return;
        var _t = this._findInScope(_titleId);
        if (!_t) return;
        var _comp = _t._comp || _t;
        if (_comp.setValue) _comp.setValue(_text);
        else                _t.innerText = _text;
    },

    /* 같은 frame(스코프) 직속에서 id 로 엘리먼트 찾기 — SPA id 중복 안전(§8) */
    _findInScope (_id) {
        var _frameEl = this.closest('div[data-m-type="frame"]');
        var _root    = _frameEl || document;
        var _els     = _root.querySelectorAll('[id="' + _id + '"]');
        for (var i = 0; i < _els.length; i++) {
            if (_els[i].closest('div[data-m-type="frame"]') === _frameEl) return _els[i];
        }
        return null;
    },
};

/*
 * ButtonGroup — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 * 메서드 본문은 buttonGroupProto 에 두고 프로토타입에 1벌 부착(Form 과 동일 패턴).
 */
class ButtonGroup extends Component {
    constructor(div) {
        super(div);          // this.el = div, el._comp = this, 등록
        div._comp = this;
        this._renderButtonGroup();
    }
}

for (const _k of Object.keys(buttonGroupProto)) {
    Object.defineProperty(ButtonGroup.prototype, _k, {
        value: buttonGroupProto[_k], writable: true, configurable: true, enumerable: false,
    });
}

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('buttonGroup', ButtonGroup);
