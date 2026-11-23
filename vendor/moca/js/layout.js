/*
 * MOCA Layout 컴포넌트 (demo)
 * --------------------------------------------------------------------------
 * data-m-layout 속성 하나로 자식 div 들을 반응형(비율) 분할 배치한다.
 *
 * ── 문법: data-m-layout="{방향}{비율}" ────────────────────────────────────
 *   방향 : v = 세로(vertical)  → 자식을 위/아래로 쌓음 (flex-direction:column)
 *          h = 가로(horizontal)→ 자식을 좌/우로 나눔 (flex-direction:row)
 *   비율 : 방향문자 뒤 "토큰:토큰[:토큰…]" (자식 개수만큼). 생략 시 균등(1:1:…).
 *          토큰 종류 3가지 —
 *            · 숫자    : 비율(flex-grow). 남은 공간을 숫자 비율대로 나눠 가짐.
 *            · "숫자px": 고정 크기 칸(주축=row 폭/col 높이). 예 "200px".
 *            · "auto"  : 남은 공간을 전부 채움(grow 1). px 고정 칸과 짝지어 쓰는 용도.
 *
 *   v5:5      → 세로 50% / 50%        v3:3:4  → 세로 30% / 30% / 40%
 *   h5:5      → 가로 50% / 50%        h1      → 한 칸 100%
 *   v200px:auto → 위=200px 고정(헤더), 아래=남은 높이 전부 (여백 없음)
 *   h240px:auto → 좌=240px 고정(사이드), 우=남은 폭 전부
 *
 *   <div data-m-layout="v5:5">      ← 위/아래 두 칸
 *     <div>...</div>
 *     <div>...</div>
 *   </div>
 *
 * ── 계층(중첩) ────────────────────────────────────────────────────────────
 *   칸(자식 div)에 다시 data-m-layout 을 주면 그 칸 안에서 재분할된다.
 *   frame._initComponents 가 중첩 div[data-m-layout] 을 모두 개별 Layout 으로
 *   초기화하므로 여기서 재귀할 필요는 없다.
 *
 *     <div data-m-layout="v5:5">        ← 위/아래 5:5
 *       <div data-m-layout="h3:3:7">    ← 위 칸을 다시 좌우 3:3:7
 *         <div/><div/><div/>
 *       </div>
 *       <div/>                          ← 아래 칸
 *     </div>
 *
 *   칸 안에는 어떤 컴포넌트든 넣을 수 있다(include frame / form / grid / span …).
 *
 * ── 크기 기준(반응형) ─────────────────────────────────────────────────────
 *   기본  : 루트 레이아웃이 화면(부모 영역)을 "스크롤 없이 꽉" 채운다.
 *           → CSS 체인(.page_wrap:has([data-m-layout]) height:100% +
 *             .moca_layout flex:1)이 처리하므로 창 크기 변화에 자동 대응.
 *   고정  : 루트에 data-m-width / data-m-height 를 주면 그 크기를 기준으로
 *           비율 분할한다. 예) data-m-width="2000px" data-m-height="2000px"
 *           (숫자만 주면 px 로 간주. 넘치면 부모가 스크롤됨.)
 *
 * 인스턴스 모델: this = Layout 인스턴스, this.el = DOM(div). (Grid/Form 과 동일 패턴)
 * ========================================================================== */

const layoutProto = {

    _renderLayout () {
        var el   = this.el;

        /* 루트 레이아웃이면 .page_wrap 부모를 자동 삽입 —
           화면 작성자가 .page_wrap 없이 data-m-layout 부터 바로 짜도 높이 체인
           (.page_wrap:has([data-m-layout]){height:100%} → .moca_layout{flex:1})이 성립하게 함. */
        this._ensurePageWrap();

        var spec = (el.getAttribute('data-m-layout') || '').trim();

        /* 방향 — 첫 글자 v=세로(col) / h=가로(row).
           (구문법 호환: 상하·세로→세로, 좌우·가로→가로) */
        var isCol = this._isColumn(spec);
        el.classList.add('moca_layout');
        el.classList.add(isCol ? 'moca_layout_col' : 'moca_layout_row');

        /* 비율 — 방향문자 뒤 "5:5" / "3:3:4" / "1". 없으면 균등(각 1). */
        var ratios = this._parseRatios(spec);

        /* 직계 자식 = 칸(pane). 비율을 flex-grow 인라인으로 부여(임의 비율 지원).
           단, 골격 미리보기용으로 주입된 요소(tag/guide)는 pane 대상에서 제외. */
        var kids = [];
        for (var i = 0; i < el.children.length; i++) {
            var _c = el.children[i];
            if (_c.classList.contains('moca_layout_tag') || _c.classList.contains('moca_layout_guide')
                || _c.classList.contains('moca_layout_debug_fab')) continue;
            kids.push(_c);
        }
        for (var j = 0; j < kids.length; j++) {
            var kid = kids[j];
            /* bare 래퍼(=컴포넌트도 중첩레이아웃도 아니고 class 없는 순수 그룹핑 div)는
               자체 gap 을 못 먹으므로, 레이아웃과 '같은' gap 을 물려받는 스택으로 만든다.
               → 칸 안에 쌓은 블록도 칸 사이와 동일 여백(어떻게 감싸도 균일, 중첩돼도 안 겹침). */
            var isBareWrapper = !kid.hasAttribute('data-m-type')
                             && !kid.hasAttribute('data-m-layout')
                             && !((kid.getAttribute('class') || '').trim());
            kid.classList.add('moca_layout_pane');
            if (isBareWrapper) kid.classList.add('moca_layout_pane_stack');
            this._applyPane(kid, ratios[j]);
        }
        this._markLastPane();

        /* 루트(다른 레이아웃에 중첩되지 않은) 레이아웃만 고정크기 옵션 처리. */
        if (!el.parentElement || !el.parentElement.closest('.moca_layout')) {
            this._applyRootSize();
        }

        /* 골격 미리보기용 스펙 라벨(실제 요소) 주입 — hover 트리거로 쓰기 위함. */
        this._injectDebugTag(spec);

        /* 골격 미리보기 토글 FAB — data-m-layout-part="root" 레이아웃에만 주입(레이아웃별 1개) */
        this._injectDebugFab();

        /* 이미 디버그가 켜진 루트 안에서 렌더된 레이아웃이면 칸 화살표 가이드도 주입
           (단, 그 디버그 루트와 같은 화면 스코프일 때만 — 탭/프레임 속은 다른 화면) */
        var _dbgRoot = el.closest('.moca_layout_debug');
        if (_dbgRoot && inDebugScope(el, _dbgRoot)) injectPaneGuides(el);
    },

    /* 모든 data-m-layout 요소에 .page_wrap 부모를 자동 삽입(루트·중첩 공통).
       - 이미 .page_wrap 안이면(화면이 직접 감쌌거나 재렌더) 그대로 둔다(기존 화면 무영향).
       - 중첩 레이아웃이면: 부모 레이아웃이 이 el 에 이미 부여한 'pane 역할'
         (moca_layout_pane* 클래스 + --m-grow/--m-basis + data-m-token)을 새 래퍼로 옮겨,
         래퍼(page_wrap)가 부모 레이아웃의 flex 칸이 되고 그 안에서 el 이 꽉 차게 한다.
         → 비율 분할이 그대로 유지되면서 .page_wrap:has([data-m-layout]){height:100%} 체인이 성립.
       (_renderLayout 은 문서순서상 부모 레이아웃이 먼저 실행되어 el 에 pane 클래스를 이미 붙였음.) */
    _ensurePageWrap () {
        var el = this.el;
        var parent = el.parentElement;
        if (!parent) return;
        if (parent.classList.contains('page_wrap')) return;   // 이미 감싸짐 → skip

        var wrap = document.createElement('div');
        wrap.className = 'page_wrap';
        parent.insertBefore(wrap, el);
        wrap.appendChild(el);

        /* 부모가 부여한 pane 역할을 래퍼로 이관(중첩 레이아웃일 때만 해당 클래스가 존재) */
        /* moca_layout_pane_last(모바일 바닥 채움 표식)도 함께 옮긴다 — 빠뜨리면 래퍼가 생기는 칸에서만 규칙이 조용히 빠진다(2026-09-07 실측) */
        var paneCls = ['moca_layout_pane', 'moca_layout_pane_fixed', 'moca_layout_pane_fit', 'moca_layout_pane_stack', 'moca_layout_pane_last'];
        var moved = false;
        for (var i = 0; i < paneCls.length; i++) {
            if (el.classList.contains(paneCls[i])) { wrap.classList.add(paneCls[i]); el.classList.remove(paneCls[i]); moved = true; }
        }
        if (moved) {
            var g = el.style.getPropertyValue('--m-grow');
            var b = el.style.getPropertyValue('--m-basis');
            var mh = el.style.getPropertyValue('--m-mbh');
            if (g) { wrap.style.setProperty('--m-grow', g);  el.style.removeProperty('--m-grow'); }
            if (b) { wrap.style.setProperty('--m-basis', b); el.style.removeProperty('--m-basis'); }
            if (mh) { wrap.style.setProperty('--m-mbh', mh); el.style.removeProperty('--m-mbh'); }
            if (el.hasAttribute('data-m-token')) { wrap.setAttribute('data-m-token', el.getAttribute('data-m-token')); el.removeAttribute('data-m-token'); }
            if (el.hasAttribute('data-m-mobileheight')) { wrap.setAttribute('data-m-mobileheight', el.getAttribute('data-m-mobileheight')); el.removeAttribute('data-m-mobileheight'); }
            /* 모바일 숨김 마커도 래퍼로 옮긴다 — 안쪽만 숨기면 **래퍼 칸이 비율을 계속 차지해** 그 자리가 빈다(실측 2026-08-28) */
            if (el.hasAttribute('data-m-mobilehide')) { wrap.setAttribute('data-m-mobilehide', el.getAttribute('data-m-mobilehide')); el.removeAttribute('data-m-mobilehide'); }
        }
    },

    /* 골격 미리보기 라벨 — 좌상단 실제 요소(pane 아님, 절대배치).
       칸(pane)들보다 앞(첫 자식)에 넣어 CSS `.moca_layout_tag:hover ~ .moca_layout_pane::before`
       형제결합자로 '이 레이아웃의 칸 토큰만' hover 시 표시하기 위함. 평소엔 CSS 로 display:none. */
    _injectDebugTag (spec) {
        var el  = this.el;
        var txt = (spec || '').trim() || '(auto)';
        var tag = el.querySelector(':scope > .moca_layout_tag');
        if (tag) { tag.textContent = txt; return; }     // 재렌더 시 갱신만(중복 방지)
        tag = document.createElement('span');
        tag.className = 'moca_layout_tag';
        tag.textContent = txt;
        el.insertBefore(tag, el.firstChild);            // 칸들보다 앞에 = 형제결합자 도달
    },

    /* 골격 미리보기 토글 FAB — 전역 1개가 아니라 data-m-layout-part="root" 레이아웃마다
       그 div 좌측 하단에 1개씩 주입. 토글도 그 루트 레이아웃 범위에만 적용(화면별 독립).
       frame.load 가 화면을 갈아끼우면 FAB 도 화면과 함께 소멸/재생성된다(수명 자동 일치).
       버튼 실체는 floatingButton 컴포넌트다(_componentSrc 의존배열로 선로드 보장 — buttonGroup §16 과
       동일 패턴). moca_layout_debug_fab class 가 기존 외형(40px 원형·모서리 절대배치·상태색)을 그대로
       입히고, 아이콘은 인라인 SVG 대신 엔진 아이콘 파일 + mask 모드(currentColor 추종 — hover/.on 색 유지). */
    _injectDebugFab () {
        var el = this.el;
        /* 개발용 버튼 — mconfig.wireframeBtn 'hide' 면 미주입(운영 숨김, config.js. 기본 'show') */
        if (typeof mconfig !== 'undefined' && String(mconfig.wireframeBtn).toLowerCase() === 'hide') return;
        if (el.getAttribute('data-m-layout-part') !== 'root') return;
        if (el.querySelector(':scope > .moca_layout_debug_fab')) return;   // 재렌더 중복 방지
        var _Cls = Component.types['floatingButton'];
        if (!_Cls) return;                              // 의존 미로드(비정상) — FAB 없이 동작 유지
        var btn = document.createElement('div');
        btn.className = 'moca_layout_debug_fab';
        btn.setAttribute('data-m-type', 'floatingButton');
        btn.setAttribute('data-m-icon', mconfig.mocaHome + '/images/icon_layout_debug.svg');
        btn.setAttribute('data-m-iconmode', 'mask');
        btn.setAttribute('data-m-draggable', 'true');   // 꾹 눌러 이동 가능(absolute 라 루트 레이아웃 안으로 클램프)
        el.appendChild(btn);
        new _Cls(btn);                                  // 컴포넌트 초기화(role/키보드 접근성 포함)
        btn.title = '레이아웃 구조 보기 (Alt+L)';
        btn.setAttribute('aria-label', '레이아웃 구조 보기');
        btn.setAttribute('aria-pressed', 'false');
        btn.addEventListener('click', function () { setLayoutDebug(el); });
    },

    /* 방향 판별 — v/세로/상하 계열이면 column(true), 그 외 row(false) */
    _isColumn (spec) {
        var c = spec.charAt(0).toLowerCase();
        if (c === 'v') return true;
        if (c === 'h') return false;
        return /상하|세로|col|column|tb|vertical/i.test(spec); // legacy fallback
    },

    /* 비율 파싱 — 토큰은 숫자 / '숫자px' / 'auto' / 'fit'.
       "v5:5"→['5','5'], "h3:3:4"→['3','3','4'], "v200px:auto"→['200px','auto'],
       "vfit:auto"→['fit','auto'], 없으면 []
       (px 토큰을 숫자보다 먼저 매치해야 '200px' 가 '200'+'px' 로 잘리지 않는다) */
    _parseRatios (spec) {
        /* 소수 비율(6.5:3.5)도 받는다 — 종전 \d+ 는 「6」 까지만 읽고 뒤 칸을 기본값 1 로 그렸다(디자인뷰 경계 끌기가 0.5 단위를 쓴다, 2026-10-16) */
        var m = spec.match(/(?:\d+(?:\.\d+)?px|\d+(?:\.\d+)?|auto|fit)(?::(?:\d+(?:\.\d+)?px|\d+(?:\.\d+)?|auto|fit))*/i);
        return m ? m[0].split(':') : [];
    },

    /* 칸 하나에 비율/고정px/auto/fit 적용.
       - '숫자px' : 고정 크기 칸(주축 basis 고정) → moca_layout_pane_fixed + --m-basis 로 전달.
       - 'fit'    : 내용 높이로 hug(flex:0 0 auto) → moca_layout_pane_fit. 헤더/검색영역용.
       - 'auto'   : 남은 공간 전부 채움(grow 1). px·fit 칸과 짝지어 '고정+나머지' 패턴.
       - 숫자     : --m-grow 로 비율 전달(CSS flex:var(--m-grow) 1 0).
       (인라인 flex 가 아니라 CSS 변수로 넘기는 이유 = 모바일 미디어쿼리가 인라인에 안 눌리게 하기 위함) */
    _applyPane (paneEl, token) {
        var t = String(token == null ? '' : token).trim();
        var isFixed = /^\d+(?:\.\d+)?px$/i.test(t);
        var isFit   = /^fit$/i.test(t);

        /* 골격 미리보기(개발용)에서 CSS 라벨(content:attr)로 노출할 토큰값. 미지정=균등이면 '1'. */
        paneEl.setAttribute('data-m-token', t || '1');

        /* 칸 마커 data-m-mobileheight="360"(px 생략 가능): 모바일 세로스택에서 이 칸의 높이를 고정.
           h(가로) 레이아웃은 토큰이 '폭'이라 모바일 높이를 명시할 방법이 없어서 생긴 마커(§10-3-3).
           값은 --m-mbh 변수로 넘기고 소비는 모바일 미디어쿼리가 한다(PC 무영향). */
        var mbh = paneEl.getAttribute('data-m-mobileheight');
        if (mbh) paneEl.style.setProperty('--m-mbh', /^\d+$/.test(mbh.trim()) ? mbh.trim() + 'px' : mbh.trim());

        paneEl.classList.toggle('moca_layout_pane_fixed', isFixed);
        paneEl.classList.toggle('moca_layout_pane_fit',   isFit);
        if (isFixed) {
            paneEl.style.setProperty('--m-basis', t.toLowerCase());
            paneEl.style.removeProperty('--m-grow');
            return;
        }
        if (isFit) {                          // 내용 높이 hug — grow/basis 미지정(CSS flex:0 0 auto)
            paneEl.style.removeProperty('--m-basis');
            paneEl.style.removeProperty('--m-grow');
            return;
        }
        /* auto = 남은 공간(grow 1) / 숫자 = 비율. 둘 다 grow 로 처리. */
        paneEl.style.removeProperty('--m-basis');
        paneEl.style.setProperty('--m-grow', /^auto$/i.test(t) ? 1 : this._weight(t));
    },

    /* 비중값 정규화 — 양수만 허용, 유효하지 않으면 1(균등) */
    /* 비율 토큰 → flex-grow.
       빈 토큰(칸 수보다 토큰이 적거나 비율 생략)·음수·숫자아님 = 균등(1).
       단 '0' 은 유효한 값으로 인정한다 — grow 0 = 그 칸 접기(사이드 패널 토글).
       종전엔 `!r` 가드가 '' 와 '0' 을 함께 걸러 0 이 조용히 1 이 됐다(2026-07-30 수정). */
    _weight (r) {
        var s = String(r == null ? '' : r).trim();
        if (s === '') return 1;
        var n = Number(s);
        return (isNaN(n) || n < 0) ? 1 : n;
    },

    /* 루트 고정크기 옵션 — data-m-width / data-m-height 있으면 flex 해제 후 고정.
       크기는 인라인 style 이 아니라 CSS 변수(--m-fixed-w/h)로 넘기고 적용은 CSS 가 한다(moca.css §Layout).
       칸(pane)의 --m-basis 와 같은 이유다(moca.css 고정 px 칸 주석): 인라인으로 쓰면 미디어쿼리·
       컨텍스트별 규칙이 그걸 못 눌러 조용히 무시된다. 실제로 새 창 팝업(winpop)에서 "고정높이를
       창 크기로 늘린다"는 CSS(body.moca_win_body …)가 인라인 flex/height 에 눌려 한 번도 발화하지
       못했고, 팝업 페이지가 창 아래에 빈 공간을 남겼다(2026-07-31 POP_ITEMSEARCH 실측). */
    _applyRootSize () {
        var el = this.el;
        var w = el.getAttribute('data-m-width');
        var h = el.getAttribute('data-m-height');
        if (!w && !h) return;                 // 기본(꽉채움)은 CSS flex 체인이 처리

        el.classList.add('moca_layout_fixed'); // flex:1 해제 → 고정 크기 모드(CSS)
        if (w) el.style.setProperty('--m-fixed-w', /^\d+$/.test(w) ? w + 'px' : w);
        if (h) el.style.setProperty('--m-fixed-h', /^\d+$/.test(h) ? h + 'px' : h);
    },

    /* 런타임에 비율(+방향) 변경 (예: 접기/펼치기) — $p.get('lay').setRatio('7:3') 또는 'h7:3'
       방향 문자를 붙이면 방향까지 바뀐다('v3:7' → 세로 3:7). 생략하면 현재 방향을 유지한다.
       종전엔 방향 문자를 파싱에서 버려 'v…' 를 줘도 가로 그대로였다 — 문서 예시('h7:3')와
       어긋나는데 에러가 안 나 조용히 무시되던 것을 맞춘다(2026-07-30).
       바뀐 스펙은 data-m-layout 속성과 골격 미리보기 라벨에도 반영해 상태를 한 곳으로 유지한다. */
    setRatio (_ratioStr) {
        var spec = String(_ratioStr == null ? '' : _ratioStr).trim();
        var hasDir = /^(v|h|상하|좌우|세로|가로|col|column|row|tb|lr|vertical|horizontal)/i.test(spec);
        if (hasDir) {
            var isCol = this._isColumn(spec);
            this.el.classList.toggle('moca_layout_col', isCol);
            this.el.classList.toggle('moca_layout_row', !isCol);
        } else {
            spec = (this.el.classList.contains('moca_layout_col') ? 'v' : 'h') + spec;
        }
        this.el.setAttribute('data-m-layout', spec);
        this._injectDebugTag(spec);

        var ratios = this._parseRatios(spec);
        var kids = this.el.querySelectorAll(':scope > .moca_layout_pane');
        for (var j = 0; j < kids.length; j++) {
            this._applyPane(kids[j], ratios[j]);
        }
        this._markLastPane();
    },

    /* 마지막 칸 표시(모바일 바닥 채움용, 2026-09-07 지시 "바닥까지 채워야 표준").
       ★ CSS :last-child 를 쓸 수 없다 — 레이아웃이 개발용 FAB(§10-6)와 골격 라벨을 자식으로 주입해
         마지막 자식이 칸이 아닌 경우가 있다(실측: FAB 때문에 규칙이 통째로 빗나갔다).
       소비는 모바일 미디어쿼리(moca.css)가 한다 — PC 무영향. */
    _markLastPane () {
        var _kids = this.el.querySelectorAll(':scope > .moca_layout_pane');
        for (var i = 0; i < _kids.length; i++) _kids[i].classList.toggle('moca_layout_pane_last', i === _kids.length - 1);
    },

};

/*
 * Layout — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Layout extends Component {
    constructor(div) {
        super(div);          // this.el = div, el._comp = this, 등록
        div._comp = this;
        this._renderLayout();
    }
}

for (const _k of Object.keys(layoutProto)) {
    Object.defineProperty(Layout.prototype, _k, {
        value: layoutProto[_k], writable: true, configurable: true, enumerable: false,
    });
}

/* 골격 미리보기: 각 칸(pane)에 화살표 가이드 요소를 1개씩 주입(없을 때만).
 * guide 는 CSS 가 부모 레이아웃 방향(row=가로/col=세로)에 맞춰 점선+양끝 화살촉을
 * 칸 끝까지 그린다. 절대배치+pane 아님이라 실제 레이아웃엔 영향 없음(평소 display:none). */
function injectPaneGuides(root) {
    if (!root || !root.querySelectorAll) return;
    var panes = root.querySelectorAll('.moca_layout_pane');
    for (var i = 0; i < panes.length; i++) {
        var p = panes[i];
        if (!inDebugScope(p, root)) continue;                           // 탭/프레임 경계 밖(다른 화면)은 잎 취급
        if (p.querySelector(':scope > .moca_layout_guide')) continue;   // 중복 방지
        var g = document.createElement('div');
        g.className = 'moca_layout_guide';
        p.appendChild(g);
    }
}

/* el 이 rootEl 디버그 스코프 안인가 — 사이에 탭패널/프레임(다른 화면이 로드되는 경계)이
   있으면 false. 바깥 디버그가 탭/프레임 속 화면의 구조까지 그리던 사고의 방지책(moca.css
   '디버그 스코프 경계' 무효화 블록과 세트). */
function inDebugScope(el, rootEl) {
    var p = el.parentElement;
    while (p && p !== rootEl) {
        if (p.classList.contains('moca_tab_panel') || p.getAttribute('data-m-type') === 'frame') return false;
        p = p.parentElement;
    }
    return p === rootEl;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 레이아웃 골격 미리보기 토글 (개발용) — 루트 레이아웃별 독립
 *  - data-m-layout-part="root" 레이아웃마다 좌측 하단에 FAB 1개(_injectDebugFab).
 *  - 클릭(또는 Alt+L)하면 '그 루트 레이아웃'에만 .moca_layout_debug 를 토글한다.
 *    → 다른 화면(MDI 탭·팝업)은 영향 없음. 켜진 화면만 골격 표시.
 *  - 켜지면 CSS(moca.css)가 그 루트 하위 레이아웃/칸에 가이드라인 + 스펙 라벨
 *    (vfit:auto, fit, auto, 3, 200px …)을 그리고 실제 컴포넌트는 감춘다.
 *  - 화면 코드 0줄: 루트에 data-m-layout-part="root" 만 있으면 자동 동작.
 * ──────────────────────────────────────────────────────────────────────────── */

/* 루트 레이아웃 1개의 미리보기 on/off — FAB 표시상태(.on/aria-pressed) 동기화 포함.
   on 생략 시 토글. 화면 전환 시 엔진(mdi)이 강제 off 하는 데도 쓴다. */
function setLayoutDebug(rootEl, on) {
    if (!rootEl) return;
    var CLS = 'moca_layout_debug';
    var has = rootEl.classList.contains(CLS);
    if (on === undefined) on = !has;
    if (on === has) return;                       // 상태 동일 → no-op
    rootEl.classList.toggle(CLS, on);
    if (on) injectPaneGuides(rootEl);             // 켤 때 그 루트 하위 칸에만 화살표 가이드 주입
    var btn = rootEl.querySelector(':scope > .moca_layout_debug_fab');
    if (btn) {
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
}

(function initLayoutDebugToggle() {
    /* 엔진 훅 — mdi._activateTab 이 화면 전환 시 호출해 모든 루트의 미리보기를 해제한다.
       (디버그는 '지금 화면'을 검사하는 순간 도구 → 다른 화면으로 넘어가면 원래 화면이 보여야 함) */
    window.mocaLayoutDebug = {
        off: function () {
            document.querySelectorAll('.moca_layout_debug').forEach(function (el) { setLayoutDebug(el, false); });
        },
        set: setLayoutDebug
    };

    // Alt+L 단축키 — 현재 화면에 보이는 루트 레이아웃(FAB 보유)들을 일괄 토글
    document.addEventListener('keydown', function (e) {
        if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'l' || e.key === 'L')) {
            e.preventDefault();
            var roots = [], anyOn = false;
            document.querySelectorAll('.moca_layout > .moca_layout_debug_fab').forEach(function (b) {
                if (b.offsetParent === null) return;   // 비활성 MDI 탭 등 안 보이는 화면 제외
                var root = b.parentElement;
                roots.push(root);
                if (root.classList.contains('moca_layout_debug')) anyOn = true;
            });
            roots.forEach(function (r) { setLayoutDebug(r, !anyOn); });
        }
    });
})();

/* ★ 안이 통째로 숨겨진 칸은 자리를 비켜 준다 — moca.$g._collapseEmptyPanes(root)  (2026-09-08 지시)
   화면 설명(.panel_hint)이 도움말 팝업으로 옮겨가면서(§0-3-9), 설명만 들어 있던 옆 칸이
   **내용 없이 폭 30% 를 계속 차지**했다 — 뷰어 데모 전부가 오른쪽 절반이 빈 채로 보였다.
   칸을 display:none 하면 형제가 그 폭을 그대로 가져간다(flex-grow 재분배).

   판단 기준은 「보이는 자식이 하나도 없다」 하나다. 레이아웃이 스스로 끼워 넣은 개발용
   오버레이(골격 라벨·FAB·가이드)는 내용으로 치지 않는다 — 그걸 세면 어떤 칸도 비지 않는다.
   안쪽 칸부터 판정한다: 자식 칸이 접히면 그 부모도 비게 되기 때문이다(칸 안에 칸이 있는 구조).
   ⚠ 이 함수는 **숨기기만 한다**. 설명을 화면에 도로 보여주는 프로젝트
   (mconfig.pageInfoPopup='false')에서는 애초에 호출되지 않으므로 칸이 그대로 남는다. */
moca.$g._collapseEmptyPanes = function (pRoot) {
	var _root   = pRoot || document;
	var _chrome = 'moca_layout_tag moca_layout_debug_fab moca_layout_guide'.split(' ');

	/* 이 노드가 「내용」인가 — 칸 안에 칸이 겹쳐 있으므로 재귀로 본다.
	   칸을 감싸는 래퍼(page_wrap)와 중첩 레이아웃은 스스로는 내용이 아니고,
	   그 안에 보이는 것이 하나라도 있을 때만 내용이 된다. */
	function _isContent(el) {
		if (_chrome.some(function (c) { return el.classList.contains(c); })) return false;
		if (el.classList.contains('moca_pane_empty')) return false;
		if (getComputedStyle(el).display === 'none') return false;
		var _wrapper = el.classList.contains('moca_layout') || el.classList.contains('page_wrap')
		            || el.classList.contains('moca_layout_pane');
		if (!_wrapper) return true;                 /* 실제 컴포넌트·마크업 */
		return _hasContent(el);
	}

	function _hasContent(el) {
		for (var k = el.firstElementChild; k; k = k.nextElementSibling) if (_isContent(k)) return true;
		/* 글자만 든 칸(자식 태그 없이 텍스트)도 내용이다 — 안 보면 안내문 한 줄짜리 칸이 사라진다 */
		for (var t = el.firstChild; t; t = t.nextSibling)
			if (t.nodeType === 3 && t.nodeValue.trim() !== '') return true;
		return false;
	}

	/* 대상은 **설명(.panel_hint)만 들어 있던 칸**으로 좁힌다 — 그래야 안전하다.
	   "비어 보이는 칸"을 전부 접으면, 화면이 통신 뒤에 채우는 칸까지 접어 버린다(로드 시점엔 비어 있다).
	   .page_hint_in_help 안이라는 조건도 함께 본다 — 설명을 화면에 그대로 두는 프로젝트에서는
	   그 칸이 실제로 보이므로 접을 이유가 없다. */
	var _panes = Array.prototype.slice.call(_root.querySelectorAll('.moca_layout_pane'))
		.filter(function (n) { return n.querySelector('.panel_hint') && n.closest('.page_hint_in_help'); });
	/* 깊은 칸부터 — 부모보다 자식을 먼저 접어야 부모의 "비었는가" 판정이 맞는다 */
	_panes.sort(function (a, b) {
		var _d = function (n) { var i = 0; for (var x = n; x; x = x.parentElement) i++; return i; };
		return _d(b) - _d(a);
	});
	_panes.forEach(function (pane) {
		if (pane.classList.contains('moca_pane_empty')) return;
		if (!_hasContent(pane)) pane.classList.add('moca_pane_empty');
	});
};

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('layout', Layout);
