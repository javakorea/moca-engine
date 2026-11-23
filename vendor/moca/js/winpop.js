/* ============================================================
 * winpop.js — 브라우저 창 팝업(window.open)
 *
 * 레이어 팝업(popup.js)의 "새 창" 버전이다. 화면 규약을 레이어와 똑같이 맞춰서
 * **같은 팝업 페이지를 레이어로도, 새 창으로도** 띄울 수 있게 하는 것이 목적이다.
 *
 *   여는 쪽   $p.openWin({ url, title, width, height, data, callback, shell })
 *   팝업 쪽   $p.getParameter()  ← option.data
 *             $p.close(결과)     → 창이 닫히고 여는 쪽 callback 발화(인자 없으면 취소)
 *
 * 구조: window.open 으로 **프로젝트 셸**(mconfig.winShell, 기본 = SPA 와 같은 폴더의 winpop.html)을 열고,
 *       셸이 ?src= 의 화면을 frame.load 한다. 셸이 프로젝트 소유인 이유는 그 창에도 프로젝트의
 *       CSS·테마·com.js(업무 공통)가 그대로 있어야 화면이 똑같이 동작하기 때문이다.
 *
 * 창 사이 연결은 window.opener 로 한다(같은 오리진). 자식 창은 opener 의 moca.$w 를 통해
 * 파라미터를 가져가고 결과를 돌려준다 — 엔진 전역은 const 라 window 에 안 붙으므로
 * moca 네임스페이스(moca.$w)로 노출한다.
 * ============================================================ */
const winpop = {

    _seq : 0,
    _ctx : {},        /* window.name → { option, scope } — 연 쪽에서만 보관(자식은 이름만 안다) */

    /* 셸 URL — mconfig.winShell 우선, 없으면 지금 문서와 같은 폴더의 winpop.html
       (SPA 진입점이 /system/demo/index.html 이면 /system/demo/winpop.html) */
    _shell () {
        if (typeof mconfig !== 'undefined' && mconfig.winShell) return mconfig.winShell;
        return location.pathname.replace(/[^/]*$/, '') + 'winpop.html';
    },

    /* 여는 쪽 — 화면은 $p.openWin(option) 으로 부른다(전역 winpop 직접 호출 금지: 소유권은 스코프) */
    open (option, openerScope) {
        var _name = option.name || ('mocaWin_' + (++this._seq));
        var _w = parseInt(option.width, 10)  || 1024;
        var _h = parseInt(option.height, 10) || 700;
        /* 화면 가운데. 듀얼 모니터에서 주 모니터로 튀지 않게 availLeft/Top 을 더한다 */
        var _left = Math.max(0, Math.round((screen.availWidth  - _w) / 2) + (screen.availLeft || 0));
        var _top  = Math.max(0, Math.round((screen.availHeight - _h) / 2) + (screen.availTop  || 0));
        var _feat = option.features ||
            ('popup=yes,width=' + _w + ',height=' + _h + ',left=' + _left + ',top=' + _top + ',resizable=yes,scrollbars=yes');

        /* option.shell — 다른 프로젝트의 화면을 열 때 그 프로젝트의 셸을 지정한다(2026-10-02). 셸이 그 프로젝트의 CSS·com.js 를 싣기 때문에,
           AI 스튜디오 셸로 demo 화면을 열면 demo.css 가 없어 프로젝트 CSS 로 그린 부분이 맨 글자로 나왔다(SAM1030) */
        var _shell = option.shell || this._shell();
        var _url = _shell + (_shell.indexOf('?') > -1 ? '&' : '?') + 'src=' + encodeURIComponent(option.url)
                 + (option.title ? '&title=' + encodeURIComponent(option.title) : '');

        var _win = window.open(_url, _name, _feat);
        /* 차단은 "조용한 실패"라 반드시 알린다 — 사용자가 주소창 차단해제를 해야 열린다 */
        if (!_win) {
            moca.$g.error('브라우저가 팝업 창을 차단했습니다.<br/>주소창의 팝업 차단을 해제한 뒤 다시 시도하세요.');
            return null;
        }
        this._prune();
        this._ctx[_name] = { option: option, scope: openerScope, win: _win };
        try { _win.focus(); } catch (e) { /* 포커스 실패는 무시 */ }
        return _win;
    },

    /* 이미 닫힌 창의 컨텍스트 정리 — 자식의 pagehide 통보가 못 온 경우(브라우저/타이밍)의 안전망.
       창 핸들의 closed 는 창이 사라지면 즉시 true 라 판정이 확실하다. */
    _prune () {
        var _self = this;
        Object.keys(this._ctx).forEach(function (n) {
            var _c = _self._ctx[n];
            if (_c && _c.win && _c.win.closed) delete _self._ctx[n];
        });
    },

    /* ── 아래 둘은 자식 창(셸)이 window.opener.moca.$w 로 호출한다 ── */

    /* 파라미터 꺼내기 — 셸이 frame.load 의 param 으로 넘긴다 */
    param (name) {
        var _c = this._ctx[name];
        return _c ? _c.option.data : undefined;
    },

    /* 결과 전달 + 정리 — result 가 있을 때만 확정으로 보고 callback 발화(레이어 팝업과 같은 규약).
       사용자가 창의 X 로 닫으면 셸이 result 없이 호출하므로 callback 은 안 불린다(= 취소). */
    done (name, result) {
        var _c = this._ctx[name];
        if (!_c) return;
        delete this._ctx[name];
        if (_c.option.callback && result !== undefined) _c.option.callback(result);
    },

    /* 열어둔 창 목록(디버그용) — 이미 닫힌 창은 걸러서 돌려준다 */
    names () { this._prune(); return Object.keys(this._ctx); },
};

/* 엔진 네임스페이스에 노출 — 자식 창이 window.opener.moca.$w 로 접근한다.
   (const 전역은 window 프로퍼티가 아니라 창 밖에서 볼 수 없다) */
if (window.moca) window.moca.$w = winpop;
