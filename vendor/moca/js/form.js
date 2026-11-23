/*
 * MOCA Form 컴포넌트 (demo)
 * --------------------------------------------------------------------------
 * `div[data-m-type="form"]` 을 컴포넌트로 렌더한다. 폼 자체는 타이틀/서브라벨/
 * 툴바(addition)/접기 UI 만 그리고, 내부 입력 컴포넌트(input/selectbox/checkbox 등)는
 * frame._initComponents 가 각자 렌더하므로 여기서 다시 렌더하지 않는다.
 *
 * 헤더/본문은 그리드(.moca_grid) 와 통일된 룩:
 *   헤더 = .moca_grid_toolbar(.lta 타이틀 · .rta 툴바, 고정 높이 38px)
 *   본문 = .moca_form_body(접기 대상)
 *
 * 인스턴스 모델: this = Form 인스턴스, this.el = DOM(div). $p.get('formId') 는
 * el._comp(=Form 인스턴스)를 반환하므로, 폼 API 는 인스턴스 메서드로 호출한다.
 *
 * ── 지원 속성 ─────────────────────────────────────────────────────────────
 *   data-m-label     : 타이틀 영역 텍스트
 *   data-m-sublabel  : 타이틀 옆 서브 라벨(› 아이콘 + 텍스트)
 *   data-m-addition  : 타이틀바 좌/우 버튼 JSON 배열 (스타일은 업무 버튼 클래스 innerClass 키로 지정)
 *                      예) '[{"type":"button","position":"right","id":"btn_reply",
 *                            "label":"버튼","onclick":"$p.fn_reply","innerClass":"btn_outline"}]'
 *   data-m-showrowselection : "true" 일 때만 행 클릭이 활성화되고 data-m-oncellclick 이 동작한다.
 *   data-m-oncellclick : 행 클릭 시 호출할 함수명(data-m-showrowselection="true" 필요)
 *   data-m-tdtype    : 지정 시 행 탐색을 div[data-m-row="tr"] 기준으로 한다.
 *   (폼 안) data-m-slot="header" | "header-left" : 그 노드를 타이틀 바 우측 / 제목 옆으로 옮긴다(폼 안 어디에 있든 — tbody 안이어도).
 *                            예) <div data-m-type="buttonGroup" data-m-slot="header" …> — 폼 위에 헤더를 또 두지 않는다.
 *   data-m-toolbarfold : "true" 이면 우측에 접기 버튼을 렌더한다.
 *   data-m-folded    : "true" 면 처음부터 접힌 채로 그린다(data-m-label 필요 — 제목줄이 있어야 펼칠 수 있다).
 *   data-m-onfoldclick : 접기/펼치기 후 호출할 함수명
 *
 * ── 지원 API (인스턴스 메서드) ─────────────────────────────────────────────
 *   getFormObj(compId[, rowIndex])  : 폼 안의 컴포넌트(인스턴스) 찾기
 *   setFormValue(targetId, value)   : 폼 안의 컴포넌트/셀에 값 주기
 *   getValue(id) / setValue(id,v)
 *   setReadOnly(bool)  : 폼 안 모든 컴포넌트 일괄 readonly 토글(타입 무관, 각 컴포넌트 setReadOnly 위임)
 *   setStatus(st) / getStatus()     : 폼 상태 'R'(읽기)/'U'(수정)/'C'(신규) — data-m-status 속성.
 *                                     setStatus 는 일괄 readonly(R=잠금) + 연동 buttonGroup 표시 자동 갱신
 *   validate()                      : data-m-required="true" 컴포넌트 필수값 검증(grid 와 공통) → true/false
 *   _foldGrid(btn)                  : 폼 본문 접기/펼치기
 * ========================================================================== */

/* 기본 row 클릭 핸들러 — showRowSelection="true" 이고 data-m-oncellclick 미지정 시 사용 */
function formOnRowClick(e) {
    var row = e.target.closest('[data-m-row="tr"], tr');
    if (!row) return;
    var form = e.currentTarget;
    if (form.prevRow) {
        form.prevRow.querySelectorAll('[data-m-cell="td"], td').forEach(function (td) {
            td.style.borderColor = '';
            td.style.borderStyle = '';
            td.style.borderWidth = '';
        });
    }
    row.querySelectorAll('[data-m-cell="td"], td').forEach(function (td) {
        td.style.borderColor = 'rgb(243, 169, 94)';
        td.style.borderStyle = 'solid';
        td.style.borderWidth = '1px';
    });
    form.prevRow = row;
}

/* data-m-ref 키 목록 — 쉼표로 여럿. 기간 달력은 "시작키,종료키" 두 개를 쓴다(2026-09-26).
   값 한 개짜리 컴포넌트는 종전처럼 한 개다. 빈 조각·공백은 버린다 */
function formRefKeys(_node) {
    var _ref = _node && _node.getAttribute ? (_node.getAttribute('data-m-ref') || '') : '';
    return _ref.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
}

const formProto = {

    /* ============================================================
       _wrapSets — 조회폼(search 변형)의 th 와 바로 뒤 td 를 세트(.moca_form_set)로 묶는다
       tr 이 flex-wrap 으로 줄바꿈될 때 th 와 td 가 따로 떨어졌다 — 라벨 「등록일」은 윗줄 끝에 남고
       기간달력만 다음 줄 첫머리로(SAM1110 실측, 2026-09-16). CSS 만으로는 형제 둘을 한 덩어리로
       줄바꿈시킬 수 없어 엔진이 DOM 에서 묶는다. 화면은 이 div 를 적지 않는다(엔진 소유 클래스).
       · th + 바로 뒤 td 하나 = 한 세트. th 없이 오는 td(조회 버튼 칸·설명 칸)는 단독 세트(.moca_form_set_nolabel).
       · PC 폭: moca.css 가 세트를 nowrap flex 로 — 세트가 통째로 다음 줄로 내려간다.
       · 좁은 폭(mobile.css @media·.mdi_narrow): 세트를 display:contents 로 풀어 기존 grid(라벨|입력) 규칙이 그대로 본다.
       · 상세폼(form 변형)은 td 가 tr 폭을 비율(flex:1·td_w70)로 나누므로 묶지 않는다.
       · 재호출해도 이미 묶인 행은 건너뛴다(멱등). 중첩 폼의 행은 그 폼이 맡는다.
       ============================================================ */
    _wrapSets () {
        var _form = this.el;
        _form.querySelectorAll('[data-m-row="tr"]').forEach(function (tr) {
            if (tr.closest('[data-m-type="form"]') !== _form) return;
            if (tr.querySelector(':scope > .moca_form_set')) return;
            var cells = Array.prototype.filter.call(tr.children, function (c) {
                return c.matches('[data-m-cell="th"], [data-m-cell="td"]');
            });
            var set = null;
            cells.forEach(function (c) {
                var isTh = c.matches('[data-m-cell="th"]');
                if (isTh || !set) {
                    set = document.createElement('div');
                    set.className = 'moca_form_set' + (isTh ? '' : ' moca_form_set_nolabel');
                    tr.insertBefore(set, c);
                    set.appendChild(c);
                } else {
                    set.appendChild(c);   // th 뒤의 첫 td — 세트 완성
                    set = null;
                }
            });
        });
    },

    /* ============================================================
       _fitLabelWidth — 상세폼(form 변형) 라벨 칸 폭 = 이 폼에서 가장 긴 라벨 (2026-09-26 지시)
       종전엔 글자 수와 무관한 고정 120px(--m-th-label-width 60px + 60px)에 오른쪽 정렬이라, 「모델」 같은 짧은 라벨은
       왼쪽이 80px 넘게 비었고 화면마다 style="width:…" 로 제각각 고쳤다(샘플 39곳). 보기 폼(view)의 「가장 긴 라벨 폭」과 같은 원칙.
       · 이 폼 소속 th 만 잰다(중첩 폼 제외). 재는 순간만 class 로 width:max-content — 인라인 폭을 남기지 않는다.
       · 결과는 CSS 변수 --m-form-th-w 로 폼에 단다(moca.css 가 th 폭으로 쓴다. 못 재면 종전 값이 폴백).
       · 숨은 폼(비활성 탭·아직 안 뜬 팝업)·숨은 행은 폭이 0 이라 건너뛴다 — ResizeObserver 가 보일 때 다시 잰다.
       · 모바일·좁은 패널은 mobile.css 의 92px 가 뒤에서 이긴다(대상 아님).
       ============================================================ */
    _fitLabelWidth () {
        var el = this.el;
        if (!el.classList.contains('moca_table_form') || el.classList.contains('moca_table_view')
            || el.classList.contains('moca_table_search')) return;
        var ths = Array.prototype.filter.call(el.querySelectorAll('[data-m-cell="th"]'),
            function (th) { return th.closest('[data-m-type="form"]') === el; });
        if (!ths.length) return;
        el.classList.add('moca_th_measure');
        var max = 0;
        ths.forEach(function (th) {
            if (th.offsetParent === null) return;               // 숨은 행 — 못 잰다
            var w = th.getBoundingClientRect().width;
            var cs = getComputedStyle(th);
            if (cs.boxSizing !== 'border-box') {                // content-box 면 width 는 안쪽 폭 — 패딩·테두리를 뺀다
                w -= parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
            }
            if (w > max) max = w;
        });
        el.classList.remove('moca_th_measure');
        if (max > 0) {
            var v = Math.ceil(max) + 'px';
            if (el.style.getPropertyValue('--m-form-th-w') !== v) el.style.setProperty('--m-form-th-w', v);
        }
    },

    /* ============================================================
       _renderForm — 타이틀/서브라벨/addition/접기 UI 렌더
       (내부 입력 컴포넌트는 frame 이 렌더하므로 본문 노드는 보존한다)
       ============================================================ */
    _renderForm () {
        var el       = this.el;
        var _id      = el.id;
        var _scopeId = el.getAttribute('data-m-scopeId');
        var _label       = el.getAttribute('data-m-label');
        var _subLabel    = el.getAttribute('data-m-sublabel');
        var _addition    = el.getAttribute('data-m-addition');
        var _oncellclick = el.getAttribute('data-m-oncellclick');
        var _showRowSel  = el.getAttribute('data-m-showrowselection');
        var _toolbarFold = el.getAttribute('data-m-toolbarfold');

        /* 행 클릭 — showRowSelection="true" 일 때만 바인딩 */
        if (_showRowSel === 'true') {
            if (_oncellclick && _oncellclick.trim() !== '') {
                el.addEventListener('click', function (e) { moca.$g.resolveFn(_oncellclick)(e); });
            } else {
                el.addEventListener('click', formOnRowClick);
            }
        }

        /* addition → 좌/우 버튼 HTML */
        var addLeft = '', addRight = '';
        if (_addition) {
            try {
                var addObj = this._getAdditionTag(JSON.parse(_addition));
                addLeft  = addObj.left;
                addRight = addObj.right;
            } catch (e) {}
        }

        /* ★ 헤더 슬롯 — 화면이 준 자식 중 data-m-slot="header"(우측) / "header-left"(제목 옆)를
           타이틀 바로 옮긴다. buttonGroup 처럼 **컴포넌트**를 폼 제목줄에 얹기 위한 통로다
           (data-m-addition 은 단순 버튼 HTML 만 만들 수 있어 컴포넌트를 못 얹는다).
           노드를 그대로 옮기므로 프레임이 렌더한 컴포넌트도 그대로 살아 있다.
           ─ 왜 필요한가: 종전에는 폼 위에 별도 헤더(.bd_panel_header)를 하나 더 두고 거기에
             버튼그룹을 놓았다. 제목줄이 둘(상세 / 품목)이 되어 세로를 두 배로 먹고,
             모바일에서는 그만큼 본문이 밀린다(2026-09-08 지시로 신설). */
        /* 폼 안 **어디에 있든** 이 폼에 속한 슬롯을 모은다(2026-10-02) — data-m-slot 은 「제목줄에 둔다」는 선언이고,
           놓인 깊이로 그 선언을 무시하면 화면은 알 길이 없다. 종전엔 직계 자식만 봐서, tbody 안에 둔 버튼그룹이
           오류 없이 그 자리(폼 맨 아래)에 남았다(test10). 안쪽에 다른 폼이 있으면 그 폼의 슬롯은 그 폼이 가져간다. */
        var _slotL = [], _slotR = [];
        el.querySelectorAll('[data-m-slot]').forEach(function (_c) {
            if (_c.parentElement && _c.parentElement.closest('div[data-m-type="form"]') !== el) return;
            var _slot = _c.getAttribute('data-m-slot');
            if (_slot === 'header')           _slotR.push(_c);
            else if (_slot === 'header-left') _slotL.push(_c);
        });

        var hasFold  = (_toolbarFold === 'true');
        var hasChrome = (_label != null) || (_subLabel != null) || addLeft || addRight || hasFold || _slotL.length > 0 || _slotR.length > 0;

        if (hasChrome) {
            /* 헤더는 그리드 툴바(.moca_grid_toolbar)를 그대로 재사용 → 그리드와 높이/룩 통일 */
            var h = '<div class="moca_grid_toolbar" data-m-grdkey="' + _id + '">';
            h += '<div class="lta" data-m-grdkey="' + _id + '">';
            if (_label != null)    h += '<div class="grid_title" data-m-grdkey="' + _id + '">' + _label + '</div>';
            if (_subLabel != null) h += '<div class="moca_table_title" data-m-grdkey="' + _id + '"><i class="fas fa-angle-right"></i><span>' + _subLabel + '</span></div>';
            h += addLeft;
            h += '</div>';
            h += '<div class="rta" data-m-grdkey="' + _id + '">';
            h += addRight;
            /* 접기 — 화면이 켠 경우(hasFold)는 항상 보이고, 안 켰어도 **모바일 표준**(2026-09-07 지시)이라
               버튼을 만들되 tb_fold_auto 로 표시만 CSS(미디어쿼리)에 맡긴다. 렌더 시점 폭 판정은 리사이즈에서 어긋난다. */
            h += '<button type="button" id="' + _id + '_btn_fold" class="button grid_fold' + (hasFold ? '' : ' tb_fold_auto') + '" title="폼 접기" data-m-grdkey="' + _id + '"'
               + ' onclick="' + _scopeId + '.get(\'' + _id + '\')._foldGrid(this)"></button>';
            h += '</div>';
            h += '</div>';

            /* 본문 노드를 .moca_form_body 로 이동(라이브 노드 보존) → 접기 대상 */
            var body = document.createElement('div');
            body.className = 'moca_form_body';
            while (el.firstChild) body.appendChild(el.firstChild);
            el.insertAdjacentHTML('afterbegin', h);
            el.appendChild(body);

            /* 슬롯 노드를 타이틀 바로 이동 — 좌측은 제목 뒤, 우측은 접기 버튼 앞에 둔다 */
            var _lta = el.querySelector(':scope > .moca_grid_toolbar > .lta');
            var _rta = el.querySelector(':scope > .moca_grid_toolbar > .rta');
            var _fold = _rta ? _rta.querySelector('#' + CSS.escape(_id + '_btn_fold')) : null;
            for (var _i = 0; _i < _slotL.length; _i++) if (_lta) _lta.appendChild(_slotL[_i]);
            for (var _j = 0; _j < _slotR.length; _j++) if (_rta) _rta.insertBefore(_slotR[_j], _fold);

            /* data-m-folded="true" — 처음부터 접힌 채로 그린다(접기 버튼으로 펼친다). _foldGrid 가 접은 상태와 같다 */
            if (el.getAttribute('data-m-folded') === 'true') {
                el.classList.add('fold');
                body.style.display = 'none';
            }
        }

        el.setLabel = function (_lbl) {
            var t = el.querySelector('.grid_title');
            if (t) t.innerHTML = _lbl;
        };
    },

    /* 폼 **필드** 노드만 고른다 — 헤더 슬롯(data-m-slot)에 얹은 컴포넌트는 제외한다.
       버튼그룹을 타이틀 바에 넣을 수 있게 되면서 생긴 규칙이다: 슬롯 노드도 폼의 자손이라
       종전 일괄 스윕에 그대로 걸렸고, setRowJSON 이 값 없는 컴포넌트에 setValue 를 불러
       화면이 죽는다. 잠금(setReadOnly)·값 채움·필수검사 전부 이 목록을 쓴다. */

    _fieldNodes (_sel) {
        var _all = this.querySelectorAll(_sel || '[data-m-type]'), _out = [];
        for (var i = 0; i < _all.length; i++) if (!_all[i].closest('[data-m-slot]')) _out.push(_all[i]);
        return _out;
    },

    /* addition 배열 → 좌/우 HTML */
    _getAdditionTag (_additionArr) {
        var _left = '', _right = '';
        for (var i = 0; i < _additionArr.length; i++) {
            var o = _additionArr[i];
            var tag = (o.type === 'button') ? this._renderAdditionButton(o) : '';
            if (o.position === 'left') _left += tag;
            else                      _right += tag;
        }
        return { left: _left, right: _right };
    },
    
    _renderAdditionButton (o) {
        var id         = o.id      || '';
        var label      = o.label   || '';
        var onclick    = o.onclick || '';
        /* 스타일은 인라인이 아니라 업무 버튼 규칙(.btn 베이스 + .btn_outline 등 변형)을 따른다.
           화면에서는 innerClass 에 변형 클래스만 지정한다. 예) "btn_outline" */
        var innerClass = ('btn ' + (o.innerClass || 'btn_neutral')).trim();
        var disabled   = (o.innerDisabled === true || o.innerDisabled === 'true') ? 'disabled' : '';
        var onclickStr = onclick ? 'onclick="' + onclick + '(this)"' : '';
        var html  = '<div id="' + id + '" class="mocaButton" ' + onclickStr + '>';
        html += '<button id="button_' + id + '" class="' + innerClass + '" ' + disabled + '>' + label + '</button>';
        html += '</div>';
        return html;
    },

    /* ============================================================
       폼 내부 컴포넌트 접근 API
       ============================================================ */

    /* 폼 안의 컴포넌트(인스턴스) 찾기.
       rowIndex(1-base) 지정 시 해당 행에서만 검색. tdType 지정 시 div[data-m-row="tr"] 기준 */
    getFormObj (_compId, _rowIndex) {
        if (_rowIndex == null) {
            var el = this.querySelector('[id="' + _compId + '"]');
            return el ? (el._comp || el) : null;
        }
        var rows = this.getAttribute('data-m-tdtype')
            ? this.querySelectorAll('[data-m-row="tr"]')
            : this.querySelectorAll('tbody tr');
        var row = rows[_rowIndex - 1];
        if (!row) return null;
        var target = row.querySelector('[id="' + _compId + '"]');
        return target ? (target._comp || target) : null;
    },

    /* 폼 안의 컴포넌트/셀에 값 주기 (SPAN=텍스트, 컴포넌트=setValue, 그 외=내부 input) */
    setFormValue (_targetId, _value) {
        var el = this.querySelector('[id="' + _targetId + '"]');
        if (!el) {
            console.log('[form.setFormValue] target not found ->', _targetId, _value);
            return;
        }
        var comp = el._comp;
        if (comp && comp.setValue) { comp.setValue(_value); return; }
        /* §66 — innerHTML 경로는 무해화한다(표시 마크업은 보존, script·on* 제거).
           input.value 경로는 브라우저가 텍스트로만 다뤄 주입 위험이 없다. */
        if (el.tagName === 'SPAN')  { el.innerHTML = moca.$g.sanitizeHtml(_value); return; }
        if (el.setValue)            { el.setValue(_value); return; }
        var inner = el.querySelector('input[type=text], select, textarea');
        if (inner) inner.value = _value;
        else       el.innerHTML = moca.$g.sanitizeHtml(_value);
    },

    /* ============================================================
       필수값 검증 (grid 와 공통 규약: validate() → true/false)
       required="true" 컴포넌트가 비어있으면 moca.$g.requiredFail 로 안내 + 포커스 후 false.
       ============================================================ */
    validate () {
        var reqs = this._fieldNodes('[data-m-type][required="true"], [data-m-type][data-m-required="true"]');
        for (var i = 0; i < reqs.length; i++) {
            var el   = reqs[i];
            var comp = el._comp || el;
            var val  = comp.getValue ? comp.getValue() : (el.value != null ? el.value : '');
            /* 기간 달력은 {from, to} — isEmpty 는 문자열로 바꿔 보므로 객체는 늘 「채움」이 된다.
               시작·종료 둘 다 있어야 채운 것으로 본다(2026-09-26 — 그대로 두면 필수 기간이 비어도 통과) */
            if (val && typeof val === 'object' && !Array.isArray(val) && ('from' in val || 'to' in val)) {
                val = (val.from && val.to) ? 'Y' : '';
            }
            if (moca.$g.isEmpty(val)) {
                var _target = el;
                return moca.$g.requiredFail(this._requiredLabel(el), function () {
                    var f = _target.querySelector('input, select, textarea');
                    if (f) f.focus();
                });
            }
        }
        return true;
    },

    /* 필수 컴포넌트의 라벨(같은 행에서 앞쪽 th 텍스트) 해석 — 없으면 id */
    _requiredLabel (el) {
        var td = el.closest('[data-m-cell="td"], td');
        if (td) {
            var prev = td.previousElementSibling;
            while (prev && !prev.matches('[data-m-cell="th"], th')) prev = prev.previousElementSibling;
            var t = prev ? (prev.textContent || '').trim() : '';
            if (t) return t;
        }
        return el.id || '필수항목';
    },

    /* ============================================================
       접기/펼치기 — .moca_form_body 토글
       ============================================================ */
    _foldGrid (_btn) {
        var body = this.querySelector('.moca_form_body');
        if (!body) return;
        var el = this.el;
        if (el.classList.contains('fold')) {
            el.classList.remove('fold');
            body.style.display = '';
            if (_btn) { _btn.classList.remove('grid_fold');   _btn.classList.add('grid_unfold'); }
        } else {
            el.classList.add('fold');
            body.style.display = 'none';
            if (_btn) { _btn.classList.remove('grid_unfold'); _btn.classList.add('grid_fold'); }
        }
        var onFold = this.getAttribute('data-m-onfoldclick');
        if (onFold && onFold.trim() !== '') {
            try { moca.$g.resolveFn(onFold)(_btn, el); } catch (e) {}
        }
    },

    /* displayFormat / displayFunction 으로 표시값 가공 (셀 값 표시용 헬퍼) */
    _getDisplayFormat_value (_obj, _dt) {
        if (_dt == null) return '';
        _dt = (_dt + '').replace(/-/g, '');
        var _displayFormat  = _obj.getAttribute('data-m-displayformat');
        var displayFunction = _obj.getAttribute('data-m-displayfunction');
        if (_displayFormat != null) {
            var arr = _displayFormat.split('-');
            var rx_str = '';
            for (var k = 0; k < arr.length; k++) rx_str += '(.{' + arr[k].length + '})';
            return String(_dt).replace(new RegExp(rx_str, 'gi'), '$1-$2-$3');
        } else if (displayFunction != null) {
            return moca.$g.resolveFn(displayFunction)(_dt);
        }
        return _dt;
    },
	
    reset() {
        //1. 폼에 data-m-readonly 가 있으면 그 값이 Form.defaultValues.readOnly 보다 우선
        //2. 선언적 readonly 필드(_declaredReadonly)는 일괄토글 제외 — 이미 잠긴 채로 유지된다
        //   (setReadOnly 와 동일 규칙. 판단근거는 속성이 아니라 생성시점 스냅샷 — 사유는 setReadOnly 주석)
        let formReadonlyAttr = this.getAttribute("data-m-readonly");
        let _ro = (formReadonlyAttr != null)
                ? (formReadonlyAttr === 'true')
                : (Form.defaultValues.readOnly === 'true' || Form.defaultValues.readOnly === true);
        this._fieldNodes().forEach((node) => {
            var comp = node._comp;
            if (comp) {
                if (typeof comp.setReadOnly === 'function' && !comp._declaredReadonly) {
                    comp.setReadOnly(_ro);
                }
                if (typeof comp.setValue === 'function') comp.setValue('');
            }
		});
        /* 데이터 비움 → 연동 buttonGroup 표시 갱신(수정/삭제 숨김) */
        this._hasData = false;
        this._notifyButtonGroups();
	},

	/* 폼 안의 모든 컴포넌트에 일괄 readonly 토글 (타입분기 없이 각자 setReadOnly 위임 = duck-typing).
	   화면 HTML 에 data-m-readonly="true" 로 선언된 필드(영구잠금)는 대상에서 제외 —
	   판단은 반드시 생성시점 스냅샷(_declaredReadonly)으로 한다. 속성을 그때그때 읽으면
	   잠글 때 컴포넌트가 스스로 써넣은 data-m-readonly="true" 를 선언값으로 오인해
	   두 번 다시 못 푼다(= 수정 눌러도 안 풀리는 증상). */
	setReadOnly (_bool) {
		var _ro = (_bool === true || _bool === 'true');   // 'false' 문자열이 truthy 로 새는 것 차단
		this._fieldNodes().forEach((node) => {
            var comp = node._comp;
            if (comp && typeof comp.setReadOnly === 'function' && !comp._declaredReadonly) {
                comp.setReadOnly(_ro);
            }
		});
	},

    /* ============================================================
       폼 상태(status) — 'R'(읽기) / 'U'(수정) / 'C'(신규)
       setStatus 는 ① data-m-status 저장 ② 일괄 readonly(R=잠금, U/C=해제)
       ③ 연동 buttonGroup(data-m-form=이 폼 id) 버튼 표시 자동 갱신.
       ============================================================ */
    getStatus () {
        return this.getAttribute('data-m-status') || Form.defaultValues.status;
    },

    setStatus (_status) {
        _status = String(_status || '').toUpperCase();
        if (_status !== 'U' && _status !== 'C') _status = 'R';
        this.setAttribute('data-m-status', _status);
        this.setReadOnly(_status === 'R');
        this._notifyButtonGroups();
    },

    /* 같은 frame(스코프) 안의 연동 buttonGroup 들에 표시 갱신 요청 */
    _notifyButtonGroups () {
        if (!this.id) return;
        var _frameEl = this.closest('div[data-m-type="frame"]');
        var _root    = _frameEl || document;
        var _list    = _root.querySelectorAll('[data-m-type="buttonGroup"][data-m-form="' + this.id + '"]');
        for (var i = 0; i < _list.length; i++) {
            if (_list[i].closest('div[data-m-type="frame"]') !== _frameEl) continue;   // 자식 frame 제외
            var _bg = _list[i]._comp;
            if (_bg && _bg.applyStatus) _bg.applyStatus();
        }
    },

    /* ============================================================
       data-m-refgrid — 참조 그리드 해석 (observer 연동)
       속성값이 단순 id 면 같은 frame 스코프에서, 스크립트 표현식이면
       ($p. 는 frame.load 가 m$N. 으로 치환해 둠) 평가해서 그리드를 찾는다.
       대상 frame 미로드 등 해석 실패 시 null — 다음 rowselect 에서 재시도.
       ============================================================ */
    _resolveRefGrid () {
        var _expr = this.getAttribute('data-m-refgrid');
        if (!_expr || !(_expr = _expr.trim())) return null;
        try {
            if (/^[A-Za-z_$][\w$]*$/.test(_expr)) {
                var _sc = moca.$g.getScope(this.el);
                return _sc ? _sc.get(_expr) : null;
            }
            return new Function('return (' + _expr + ')')();
        } catch (e) { return null; }
    },

    /* data-m-refgrid 역방향 동기화 — 폼 필드 수정 시 참조 그리드 선택행에 setCellData 로 실시간 반영.
       값 반영/셀 렌더/원본(ori_list) 비교에 의한 status('U' ↔ '') 판정은 grid.setCellData 가 전담한다.
       setRowJSON/setValue 등 프로그램 세팅은 네이티브 input/change 이벤트가 없으므로 순환이 생기지 않는다. */
    _syncRefGrid (e) {
        if (this.getStatus() === 'C') {
            // 신규 작성 중 — 기존 행 오염 방지. 단, 선택행 자신이 신규행('C', grd.addRow)이면
            // 그 행이 곧 작성 대상이므로 동기화 계속 → getModifiedJSON 에 'C' 로 수집된다.
            var _g0 = this._resolveRefGrid();
            if (_g0 && _g0._comp) _g0 = _g0._comp;
            var _i0 = (_g0 && _g0.getSelectedRowIndex) ? _g0.getSelectedRowIndex() : null;
            var _r0 = (_i0 != null && String(_i0).trim() !== '' && _g0.list) ? _g0.list[_i0] : null;
            if (!(_r0 && _r0._system && _r0._system.status === 'C')) return;
        }
        var _t = e.target;
        var _node = _t && _t.closest ? _t.closest('[data-m-type][data-m-ref]') : null;
        if (!_node || !this.contains(_node)) return;
        var _comp = _node._comp;
        if (!_comp) return;

        /* 값 읽기 — 텍스트류(select 포함)는 이벤트 타깃의 라이브 값
           (input 컴포넌트의 value 는 inner input 의 blur/keyup 핸들러에서나 갱신되므로 getValue 는 이 시점에 stale),
           checkbox/radio 는 컴포넌트 getValue(체크 상태 → 값 해석) */
        var _val;
        var _tag = _t.tagName;
        if (_tag === 'SELECT' || _tag === 'TEXTAREA'
            || (_tag === 'INPUT' && _t.type !== 'checkbox' && _t.type !== 'radio')) {
            _val = _t.value;
        } else if (typeof _comp.getValue === 'function') {
            _val = _comp.getValue();
        } else {
            return;
        }

        var _grd = this._resolveRefGrid();
        if (_grd && _grd._comp) _grd = _grd._comp;            // 엘리먼트면 인스턴스로 승격(§5-6)
        if (!_grd || typeof _grd.setCellData !== 'function') return;
        var _idx = _grd.getSelectedRowIndex ? _grd.getSelectedRowIndex() : null;
        if (_idx == null || String(_idx).trim() === '' || !_grd.list || _grd.list[_idx] == null) return;
        /* 기간 달력(data-m-ref="시작키,종료키") — 고친 쪽 input 이 몇 번째인지로 키를 고른다 */
        var _keys = formRefKeys(_node);
        var _key = _keys[0];
        if (_keys.length > 1) {
            var _pos = Array.prototype.indexOf.call(_node.querySelectorAll('input'), _t);
            if (_pos < 0) return;
            _key = _keys[_pos] || _keys[0];
        }
        _grd.setCellData(_idx, _key, _val);
    },

    /* setRowJSON 의 반대 방향 — 폼 안 data-m-ref 필드의 값을 모아 { 키: 값 } 객체로.
       조회조건을 body 로 보내거나 단건을 저장할 때 필드를 하나씩 읽던 것을 한 줄로(2026-09-11 지시, 웹스퀘어 dataMap 대응).
       값이 없는 필드는 '' 로 넣는다(키가 빠지면 서버 매퍼의 #{} 가 못 찾는다). */
    getRowJSON () {
        var _out = {};
        this._fieldNodes('[data-m-type][data-m-ref]').forEach((node) => {
            var comp = node._comp;
            var _keys = formRefKeys(node);
            if (!comp || !_keys.length || typeof comp.getValue !== 'function') return;
            /* 보기 전용 값(output)은 모으지 않는다 — 보여 주기만 하는 값이라 보낼 것이 아니다(구 <span data-m-ref> 와 같은 동작) */
            if (node.getAttribute('data-m-type') === 'output') return;
            var _v = comp.getValue();
            /* 기간 달력 — getValue 가 {from, to}. data-m-ref="시작키,종료키" 두 키로 나눠 담는다 */
            if (_v && typeof _v === 'object' && !Array.isArray(_v) && ('from' in _v || 'to' in _v)) {
                _out[_keys[0]] = _v.from || '';
                if (_keys[1]) _out[_keys[1]] = _v.to || '';
                return;
            }
            _out[_keys[0]] = (_v === undefined || _v === null) ? '' : _v;
        });
        return _out;
    },

    /* 폼 안의 컴포넌트/셀에 값 주기 (SPAN=텍스트, 컴포넌트=setValue, 그 외=내부 input) */
    setRowJSON (rowData) {
        this._fieldNodes().forEach((node) => {
            var comp = node._comp;
            //data-m-ref="MENUID
            if (comp) {
                /* 기간 달력(data-m-ref="시작키,종료키") — 두 키를 {from, to} 로 묶어 넘긴다.
                   그대로 두면 rowData["시작키,종료키"] 를 찾아 기간을 비워 버린다 */
                let _keys = formRefKeys(node);
                /* data-m-ref 가 없는 컴포넌트는 그리드와 묶이지 않은 것 — 건드리지 않는다(2026-10-14).
                   종전엔 rowData[undefined] 로 빈 값을 넣어, 화면이 손으로 채우는 CKEditor 가 행 선택마다 비워졌다
                   (빈 setData 와 화면의 setData 가 비동기로 겹쳐 빈 쪽이 이겼다 — ERP 구인 공고 본문이 두 번째 클릭부터 안 보임) */
                if (_keys.length === 0) return;
                if (_keys.length > 1) {
                    node.setValue({ from: rowData[_keys[0]] || '', to: rowData[_keys[1]] || '' });
                } else {
                    let _data = rowData[_keys[0]];
                    /* output 은 0 도 값이다 — 「_data||""」 는 금액 0 을 빈칸으로 만든다(구 span 경로는 0 을 그대로 보였다) */
                    if (node.getAttribute('data-m-type') === 'output') node.setValue(_data == null ? '' : _data);
                    else node.setValue(_data||"");
                }
            }
		});
        /* 데이터 채움 → 연동 buttonGroup 표시 갱신(수정/삭제 노출) */
        this._hasData = true;
        this._notifyButtonGroups();
    },
};

/*
 * Form — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 * 메서드 본문은 formProto 에 두고 프로토타입에 1벌 부착(Grid/Input 과 동일 패턴).
 */
class Form extends Component {
	/* 폼 변형(§88) — 상세입력용(form)과 조회조건용(search) 두 갈래. 화면은 data-m-variant 로 고르고,
	   CSS 가 요구하는 클래스는 Component._applyClasses 가 붙인다. 구 화면의 class 직접 지정도 계속 동작한다.
	   ※ 같은 클래스를 컴포넌트가 아닌 맨 div(검색 상자)에 쓰는 화면도 있는데, 거기는 엔진이 관여하지 않는
	     프로젝트 스타일 클래스이므로 class 로 그대로 둔다.

	   ★ infer — 속성이 없을 때 **그리드에 붙은 폼(data-m-refgrid)은 상세폼으로 본다** (2026-09-22 지시).
	     variant 가 없으면 클래스가 하나도 안 붙어 th/td 가 맨 div 로 쌓이는데, 경고조차 안 나서
	     AI 가 만든 화면 세 개가 그 상태로 나갔다. 근거는 저장소 138개 폼 전수 — refgrid 있는 28건 중
	     search 는 0 이다. 그리드에 붙어 있는데 조회폼인 것은 없다.
	     화면이 직접 적은 속성만 본다(데이터셋이 나중에 심는 refgrid 는 이 시점에 없다). 명시가 언제나 이긴다. */
	static variantClass = {
		attr: 'data-m-variant',
		/* view(보기 전용 요약, 2026-09-23) — 상세폼 규칙(moca_table_form)을 그대로 물려받고 moca_table_view 한 겹을 더한다.
		   값은 입력 상자가 아니라 글자(output 컴포넌트 — js/output.js)로 보인다 — 읽기전용 input 은 한 줄에 잘리고 흐리다(POP_RUNLOG) */
		map: { form: 'moca_table_form', search: 'moca_table_search', view: 'moca_table_form moca_table_view' },
		infer: function (el) { return el.hasAttribute('data-m-refgrid') ? 'form' : null; }
	};
	static defaultValues = {
		readOnly:'false',
		status:'R'
	};
	
    constructor(div) {
        super(div);          // this.el = div, el._comp = this, 등록
        div._comp = this;
        this._hasData = false;   // setRowJSON=true / reset=false → buttonGroup 수정·삭제 표시 근거
        this._renderForm();
        if (div.classList.contains('moca_table_search')) this._wrapSets();   // 조회폼만 — th+td 세트 줄바꿈
        /* 상세폼 라벨 칸 폭(_fitLabelWidth) — 처음 한 번 + 폼이 보이거나 크기가 바뀔 때(숨은 탭에서 열린 경우·글자 배율)
           + 웹폰트가 늦게 도착했을 때. 재는 동안 th 폭이 잠깐 바뀌므로 다음 프레임으로 미뤄 ResizeObserver 되먹임을 피한다 */
        if (div.classList.contains('moca_table_form') && !div.classList.contains('moca_table_view')) {
            var _fitSelf = this, _fitQ = false;
            var _fit = function () {
                if (_fitQ) return; _fitQ = true;
                requestAnimationFrame(function () { _fitQ = false; _fitSelf._fitLabelWidth(); });
            };
            _fit();
            if (typeof ResizeObserver === 'function') new ResizeObserver(_fit).observe(div);
            if (document.fonts && document.fonts.ready) document.fonts.ready.then(_fit);
        }
        this._notifyButtonGroups();   // 폼보다 먼저 렌더된 buttonGroup 과 초기 상태 동기화

        /* data-m-refgrid 역방향 동기화 — 폼 내부 네이티브 input/change(버블링)를 위임 수신해
           참조 그리드 선택행에 실시간 반영. 미선언 폼은 리스너 자체를 달지 않는다. */
        if (div.getAttribute('data-m-refgrid')) {
            var _self = this;
            var _syncFn = function (e) { _self._syncRefGrid(e); };
            div.addEventListener('input', _syncFn);
            div.addEventListener('change', _syncFn);
            /* 늦게 뜬 폼의 따라잡기 — 참조 그리드가 폼보다 먼저 행을 선택했으면(onpageload 에서 바로 drawGrid +
               autoselectfirst) 그때 나간 moca:rowselect 를 이 폼은 못 받았다. 다음 틱에 선택행이 있으면 스스로 채운다.
               서버 응답을 기다려 그리는 화면은 폼이 먼저 떠 있어 원래 경로(observer)로 채워진다. */
            setTimeout(function () {
                var _ref = _self._resolveRefGrid();
                if (!_ref || typeof _ref.getSelectedRowJSON !== 'function' || _self._hasData) return;
                var _row = _ref.getSelectedRowJSON();
                if (_row == null) return;
                _self.setRowJSON(_row);
                _self.setStatus((_row._system && _row._system.status === 'C') ? 'C' : 'R');
            }, 0);
        }
    }
}

for (const _k of Object.keys(formProto)) {
    Object.defineProperty(Form.prototype, _k, {
        value: formProto[_k], writable: true, configurable: true, enumerable: false,
    });
}

/* ============================================================
   data-m-refgrid observer — 그리드 행선택 자동 폼 채움 + 상태 추종
   grid 가 행선택 시 발행하는 버블링 CustomEvent('moca:rowselect') 를
   document 에서 1곳으로 수신 → data-m-refgrid 선언 폼 중 참조 그리드가
   이벤트 그리드와 일치하는 폼에 setRowJSON(선택행) 을 자동 수행하고,
   폼 status 가 선택행 상태를 무조건 따라간다 — 신규행('C')=작성모드 'C',
   그 외=읽기 'R'(편집 'U' 중 다른 행 클릭 시 자동 읽기 복귀).
   타이틀("신규 등록"/"수정"/"상세")은 buttonGroup.applyStatus 가 상태 연동.
   (그리드가 다른 frame 에 있어도 같은 document 라 수신됨 — 로드 순서 무관)
   ============================================================ */
document.addEventListener('moca:rowselect', function (e) {
    var _grd = e.detail && e.detail.grid;
    if (!_grd || typeof _grd.getSelectedRowJSON !== 'function') return;
    var _grdEl = _grd.el || _grd;
    document.querySelectorAll('[data-m-type="form"][data-m-refgrid]').forEach(function (formEl) {
        var _form = formEl._comp;
        if (!_form) return;
        var _ref = _form._resolveRefGrid();
        if (_ref && (_ref.el || _ref) === _grdEl) {
            // 선택행이 해석되지 않으면(빈 그리드/비데이터 행 클릭) 폼을 건드리지 않는다
            var _row = _grd.getSelectedRowJSON();
            if (_row != null) {
                _form.setRowJSON(_row);
                _form.setStatus((_row._system && _row._system.status === 'C') ? 'C' : 'R');
            }
        }
    });
});

/* ============================================================
   moca:rowclear observer — 선택해제 시 자동 폼 리셋 (rowselect 의 대칭)
   grid 가 0건 drawGrid/clearSelect/removeRow(행 삭제 시 항상)에서 발행하는
   CustomEvent('moca:rowclear') 를 수신 → 참조 그리드가 일치하는
   data-m-refgrid 폼에 reset() + setStatus('R') 을 자동 수행한다
   (값 비움 + _hasData=false + 읽기 복귀 + buttonGroup 표시/타이틀 갱신).
   ============================================================ */
document.addEventListener('moca:rowclear', function (e) {
    var _grd = e.detail && e.detail.grid;
    if (!_grd) return;
    var _grdEl = _grd.el || _grd;
    document.querySelectorAll('[data-m-type="form"][data-m-refgrid]').forEach(function (formEl) {
        var _form = formEl._comp;
        if (!_form) return;
        var _ref = _form._resolveRefGrid();
        if (_ref && (_ref.el || _ref) === _grdEl) {
            _form.reset();
            _form.setStatus('R');   // 선택 없음 = 읽기 상태 — 폼이 그리드 선택 상태를 무조건 따라감
        }
    });
});

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('form', Form);
