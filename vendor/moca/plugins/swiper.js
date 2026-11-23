/* ============================================================
 * MocaSwiper — Swiper 11 래퍼 (vendor/swiper_11.0.6/swiper-bundle.js)
 *
 * 써드파티 래퍼는 plugins/ 에 둔다(엔진 코어와 분리 — docs/moca-engine.md §26-2).
 * 로드는 frame._vendorSrc 의 'MocaSwiper' 엔트리가 담당한다 —
 * 화면 스크립트에 MocaSwiper 가 등장하면 swiper 번들 → 이 파일 순으로
 * 실행 전에 자동 로드되므로, 화면은 <script src> 없이 바로 쓴다.
 * ============================================================ */
const MocaSwiper = {

    /* ── 슬라이드 3장 무한 좌우 스와이퍼 ──────────────────────────────
     * 달력 월 이동처럼 "이전/현재/다음 페이지"를 좌우로 끝없이 넘기는 패턴.
     * 화면은 콜백 2개만 구현한다.
     *
     *   var _cal = MocaSwiper.loop($p.get('wpCalSwiper'), {
     *       autoHeight: true,                                      // 현재 가운데 슬라이드 높이만 래퍼에 반영
     *       onShift:     function (pDir) { ... },            // 이동 확정 시 — pDir +1(다음)|-1(이전). 상태·제목 갱신용
     *       renderSlide: function (pSlideEl, pOffset) { ... } // 슬라이드 채우기 — pOffset -1|0|+1 (가운데 기준 상대위치)
     *   });
     *   _cal.next() / _cal.prev()   — 버튼 이동 (스와이프와 동일 경로)
     *   _cal.refresh()              — 3장 전부 재렌더 + update/autoHeight 재측정
     *   _cal.destroy()              — 해제
     *
     * pEl 은 .swiper-wrapper > .swiper-slide 3장을 품은 컨테이너.
     * 슬라이드 DOM 순서 = [이전(-1), 가운데(0), 다음(+1)] 역할 고정.
     *
     * ── 구현 방식: loop 모드가 아니라 "가운데 고정 + 전환 후 순간복귀" ──
     * swiper `loop:true` 는 이동할 때마다 loopFix(슬라이드 DOM 재배열 + 순간이동)를
     * 돌리는데, 3장 구성에선 매번 경계라 전환과 loopFix 가 겹치는 순간
     * transition 이 취소되고 animating 플래그가 true 로 고착돼 이후
     * slideNext/Prev 가 전부 무시된다(2026-07-25 실측 — 타이밍 운에 좌우되는 간헐 버그).
     * 그래서 loop 를 쓰지 않는다: 항상 가운데(1번) 슬라이드에 머물고,
     * 전환이 끝나면(slideChangeTransitionEnd) 이동 방향을 확정(onShift)한 뒤
     * 3장을 새 기준으로 재렌더(renderSlide)하고 무애니메이션·무이벤트로
     * 가운데로 순간복귀한다(slideTo(1,0,false)). DOM 재배열이 없어
     * 이 계열 버그가 구조적으로 없다.
     *
     * ⚠️ 렌더 타이밍 계약: 슬라이드 DOM 재렌더는 반드시 전환 완료 후(이 래퍼의
     * renderSlide 호출 시점)에만 한다. 화면이 onShift 안에서 슬라이드 DOM 을
     * 직접 그리면 진행 중 transition 이 끊겨 같은 사고가 재현된다 — 금지.
     * ────────────────────────────────────────────────────────── */
    loop(pEl, pOpt) {
        var _slides = pEl.querySelectorAll('.swiper-slide');   // [0]=이전, [1]=가운데, [2]=다음

        function renderAll() {
            pOpt.renderSlide(_slides[1], 0);
            pOpt.renderSlide(_slides[2], 1);
            pOpt.renderSlide(_slides[0], -1);
        }

        renderAll();
        var _sw = new Swiper(pEl, {
            slidesPerView: 1,
            initialSlide: 1,
            autoHeight: pOpt.autoHeight === true
        });

        _sw.on('slideChangeTransitionEnd', function (pSw) {
            var _dir = pSw.activeIndex - 1;                    // 2→+1(다음), 0→-1(이전)
            if (_dir === 0) return;                            // 제자리 복귀(스와이프 취소)
            if (pOpt.onShift) pOpt.onShift(_dir);
            renderAll();
            _sw.slideTo(1, 0, false);                          // 가운데로 순간복귀 (무애니·무이벤트)
        });

        return {
            swiper  : _sw,                                     // 원본 인스턴스 (고급 사용)
            next    : function () { if (!_sw.animating) _sw.slideNext(); },
            prev    : function () { if (!_sw.animating) _sw.slidePrev(); },
            refresh : function () {
                renderAll();
                _sw.update();
                if (_sw.params.autoHeight) _sw.updateAutoHeight(0);
            },
            destroy : function () { _sw.destroy(true, false); }
        };
    }
};
