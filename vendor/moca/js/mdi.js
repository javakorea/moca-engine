const mdiProto = {

    _init() {
        var div = this.el;
        div.innerHTML =
			'<div class="mdi_box">'+
				'<div class="mdi_ly">'+
		            '<div class="mdi_tabbar">' +
		                '<button class="mdi_tabnav_btn mdi_tabnav_prev" title="이전 탭"></button>' +
		                '<div class="mdi_tab_scroll"></div>' +
		                '<button class="mdi_tabnav_btn mdi_tabnav_next" title="다음 탭"></button>' +
		                '<button class="mdi_save_btn" title="화면 구성 저장"></button>' +
		                '<button class="mdi_titlehide_btn" title="화면 제목 숨기기"></button>' +
		                '<button class="mdi_split_btn" title="분할"></button>' +
		                '<button class="mdi_closeall_btn" title="전체닫기"></button>' +
		            '</div>' +
		            '<div class="mdi_body">'+
		                '<div class="mdi_drop_hint">'+
		                    '<span>탭을 드래그하여 이곳에 놓으세요</span>'+
		                '</div>'+
		            '</div>'+
				'</div><div class="resizingbar"></div>'+
				'<div class="mdi_ly mdi_ly_sub">'+
		            '<div class="mdi_tabbar">' +
		                '<button class="mdi_tabnav_btn mdi_tabnav_prev" title="이전 탭"></button>' +
		                '<div class="mdi_tab_scroll"></div>' +
		                '<button class="mdi_tabnav_btn mdi_tabnav_next" title="다음 탭"></button>' +
		                '<button class="mdi_closeall_btn" title="전체닫기"></button>' +
		            '</div>' +
		            '<div class="mdi_body">'+
		                '<div class="mdi_drop_hint">'+
		                    '<span>탭을 드래그하여 이곳에 놓으세요</span>'+
		                '</div>'+
		            '</div>'+
				'</div>'+
			'</div>';

        /* 화면 제목(타이틀바) 숨기기 — 각 화면이 품은 COM_TITLE frame 을 한꺼번에 감춰 본문을 넓게 본다(2026-09-26 지시).
           MDI 에 mdi_hide_title 을 달면 CSS 가 감춘다(타이틀바만 든 레이아웃 칸은 칸째로). 새로 여는 탭에도 그대로 걸린다.
           선택은 이 브라우저에 기억한다 — 저장소가 막힌 환경(시크릿 등)에서는 기억만 못 하고 동작은 그대로다. */
        var _thBtn = div.querySelector('.mdi_titlehide_btn');
        var _setTitleHidden = function (on) {
            div.classList.toggle('mdi_hide_title', on);
            _thBtn.classList.toggle('active', on);
            _thBtn.title = on ? '화면 제목 보이기' : '화면 제목 숨기기';
        };
        try { if (localStorage.getItem('moca.mdi.hideTitle') === 'Y') _setTitleHidden(true); } catch (e) { }
        _thBtn.addEventListener('click', function () {
            var on = !div.classList.contains('mdi_hide_title');
            _setTitleHidden(on);
            try { localStorage.setItem('moca.mdi.hideTitle', on ? 'Y' : 'N'); } catch (e) { }
            // 본문 높이가 바뀜 → 그리드·차트 등 재계산
            requestAnimationFrame(function() { window.dispatchEvent(new Event('resize')); });
        });

        /* 화면 구성 저장 버튼 — data-m-onsave 에 함수명을 준 셸에만 보인다(2026-10-08 지시 「저장 버튼이 헤더에 있어서 못 쓴다, MDI 영역으로」).
           누르면 그 함수를 (getState(), MDI 요소) 로 부른다 — 이름 붙여 어디에 둘지(팝업·서버)는 셸이 정한다. 없으면 버튼을 지운다 */
        var _svBtn = div.querySelector('.mdi_save_btn'), _onSave = div.getAttribute('data-m-onsave');
        if (_onSave) {
            _svBtn.addEventListener('click', function () {
                var fn = moca.$g.resolveFn(_onSave);
                if (fn) fn(div.getState(), div);
            });
        } else _svBtn.remove();

        div.querySelector('.mdi_split_btn').addEventListener('click', function() {
            div._setSplit(!div.querySelector('.mdi_box').classList.contains('mdi_split'));
        });

        div.querySelector('.resizingbar').addEventListener('mousedown', function(e) {
            var bar = this;
            var lp  = bar.previousElementSibling;   // 좌측 패널 (.mdi_ly)
            var rp  = bar.nextElementSibling;       // 우측 패널 (.mdi_ly_sub)
            var box = bar.parentElement;            // .mdi_box
            var MIN = 280;                          // 패널 최소 너비(px) — 모바일 폭 기준
            var startX  = e.screenX;
            var startLW = lp.offsetWidth;
            document.body.style.cursor = 'col-resize';
            e.preventDefault();

            function onMove(e) {
                // 두 패널이 나눠 가질 수 있는 총 너비 (리사이징바 폭 제외)
                var total = box.clientWidth - bar.offsetWidth;
                var maxLW = total - MIN;            // 우측 최소 너비 보장
                var w = startLW + (e.screenX - startX);
                // 좌/우 둘 다 최소 사이즈 이상 유지하도록 clamp
                w = Math.max(MIN, Math.min(w, Math.max(MIN, maxLW)));
                lp.style.width = w + 'px';
                /* 비율로 기억 — 박스 폭이 바뀌어도(셸 접기·창 크기) 같은 비율을 지킨다.
                   ★ _init 의 div 는 요소(this.el)라 상태는 인스턴스(div._comp)에 적는다 — getState/setState/_applyRatio 는 this(인스턴스)를 읽는다 */
                div._comp._ratio = total > 0 ? Math.round(w / total * 1000) / 1000 : null;
            }
            function onUp() {
                document.body.style.cursor = '';
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
                // 드래그 종료 → 그리드 등 리사이즈 인지 컴포넌트 재계산
                window.dispatchEvent(new Event('resize'));
            }
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        });

        div.querySelector('.mdi_ly:not(.mdi_ly_sub) .mdi_closeall_btn').addEventListener('click', function() {
            div._closeAllInLy(div.querySelector('.mdi_ly:not(.mdi_ly_sub)'));
        });
        div.querySelector('.mdi_ly_sub .mdi_closeall_btn').addEventListener('click', function() {
            div._closeAllInLy(div.querySelector('.mdi_ly_sub'));
        });


        div.querySelectorAll('.mdi_ly').forEach(function(ly) {
            div._setupDropZone(ly);
        });

        // 탭바 좌우(◀▶) 버튼 — 탭 스트립을 한 칸씩 스크롤(활성 탭 유지)
        div.querySelectorAll('.mdi_tabbar').forEach(function(bar) {
            var scroll = bar.querySelector('.mdi_tab_scroll');
            var prev   = bar.querySelector('.mdi_tabnav_prev');
            var next   = bar.querySelector('.mdi_tabnav_next');
            if (prev)   prev.addEventListener('click', function() { div._scrollTabs(scroll, -1); });
            if (next)   next.addEventListener('click', function() { div._scrollTabs(scroll,  1); });
            if (scroll) scroll.addEventListener('scroll', function() { div._updateTabNav(bar); });
            div._updateTabNav(bar);
        });

        // 패널 폭이 좁아지면 .mdi_narrow 토글 → 내부 화면이 모바일처럼 reflow (PC 반응형)
        // ★ 이 클래스가 곧 「애매한 폭」의 모바일 모드다 — mobile.css 는 폼·그리드 안쪽을, moca.css 의
        //   :where(.mdi_ly.mdi_narrow) 블록은 레이아웃 골격(세로 쌓기·칸 채움)을 뷰포트 ≤768 과 똑같이 바꾼다(반쪽 모바일 금지, 2026-09-23).
        if (window.ResizeObserver) {
            var ro = new ResizeObserver(function(entries) {
                entries.forEach(function(en) {
                    /* 박스(.mdi_box) 폭이 바뀌면(셸 접기·창 크기) 주 패널 폭을 기억한 비율로 다시 맞춘다 — px 로만 두면
                       setState 가 준 비율이 박스가 넓어지는 순간 깨진다(AI 스튜디오 퍼스펙티브 0.699 → 0.622, 2026-10-09) */
                    if (en.target.classList.contains('mdi_box')) { div._applyRatio(); return; }
                    var w = en.contentRect.width;            // 패널 내부 가용 폭
                    div._setPaneNarrow(en.target, w > 0 && w < 768);
                    div._updateTabNav(en.target.querySelector('.mdi_tabbar'));   // 폭 변화 → 좌우버튼 갱신
                });
            });
            div.querySelectorAll('.mdi_ly').forEach(function(ly) { ro.observe(ly); });
            ro.observe(div.querySelector('.mdi_box'));
        }

        // 좁은 패널에 새 화면이 로드되면 상세(pop) 숨김 + 그리드 mobilehide 컬럼 접기
        var mo = new MutationObserver(function(muts) {
            if (window.innerWidth <= 768) return;            // 진짜 모바일은 index.html이 담당
            muts.forEach(function(m) {
                m.addedNodes.forEach(function(n) {
                    if (n.nodeType !== 1) return;
                    var ly = n.closest && n.closest('.mdi_ly');
                    if (!ly) return;
                    var narrow = ly.classList.contains('mdi_narrow');

                    // 상세(pop) 패널 숨김/복원
                    var pops = [];
                    if (n.matches && n.matches('[data-m-mobileview="pop"]')) pops.push(n);
                    if (n.querySelectorAll) n.querySelectorAll('[data-m-mobileview="pop"]').forEach(function(p) { pops.push(p); });
                    pops.forEach(function(pop) {
                        if (narrow) div._hidePop(pop);
                        else        div._restorePop(pop);
                    });

                    // 새로 로드된 그리드: 좁은 패널이면 mobilehide 컬럼 접기
                    if (narrow && n.querySelector && n.querySelector('.moca_grid_body colgroup col[data-m-mobilehide="true"]')) {
                        div._applyGridMobileHide(ly, true);
                    }
                });
            });
        });
        mo.observe(div, { childList: true, subtree: true });

        // 좁은 패널에서 그리드 행 클릭 → 상세 팝업 표시 (PC 한정; 모바일은 index.html이 담당)
        div.addEventListener('click', function(e) {
            if (window.innerWidth <= 768) return;
            var ly = e.target.closest('.mdi_ly');
            if (!ly || !ly.classList.contains('mdi_narrow')) return;
            if (!e.target.closest('.moca_grid_body tbody tr')) return;
            if (e.target.closest('.moca_grid_plus, .moca_grid_minus')) return;
            if (e.target.closest('#DEL_CHK')) return;        // 삭제선택(☑) 컬럼 — 체크만 하고 상세 안 띄움
            var panel = e.target.closest('.mdi_panel');
            var pop = panel && panel.querySelector('[data-m-mobileview="pop"]');
            if (pop) div._showPop(pop);
        }, true);                                            // 캡처 단계

        // ── 레이아웃(.moca_layout) 화면의 상세(pop) 오버레이 — 폭 무관 상시 등록 ──
        //    표시 여부는 mobile.css @media(≤768) 가 .mob_lr_active 클래스로만 제어(로드/리사이즈 동일).
        //    Tier1(index.html)/Tier2(위 mdi_narrow)와 달리 뷰포트 768 단일 기준으로 통일.
        div.addEventListener('click', function(e) {
            // "목록" 복귀 버튼 → 오버레이 닫기 (폭 무관: 프로그램적 click 포함)
            if (e.target.closest('.mob_panel_close_btn')) {
                var op = e.target.closest('[data-m-mobileview="pop"]');
                if (op) op.classList.remove('mob_lr_active');
                return;
            }
            // 그리드 행 + 가상트리 행(.mvt_row, 2026-09-07) — 트리도 「목록 → 행 클릭 → 상세 오버레이」 UX 를 같이 탄다
            var row = e.target.closest('.moca_grid_body tbody tr, .moca_vtree .mvt_row, .moca_treeview .tree-row.tree-leaf');
            if (!row || e.target.closest('.moca_grid_plus, .moca_grid_minus, .mvt_toggle')) return;   // 접기/펼치기 아이콘은 제외
            if (e.target.closest('#DEL_CHK')) return;        // 삭제선택(☑) 컬럼 — 체크만 하고 상세 안 띄움
            var lay = row.closest('.moca_layout');
            if (!lay) return;
            // 모바일 컨텍스트 = 뷰포트 ≤768(진짜 모바일/좁은 창) 또는 패널 폭<768(mdi_narrow: 사이드바 포함 ~1007 이하). 그 외(데스크톱)엔 오버레이 미사용.
            if (window.innerWidth > 768 && !row.closest('.mdi_ly.mdi_narrow')) return;
            // pop 탐색 — 가장 가까운 레이아웃부터 부모 레이아웃으로 거슬러 올라가며 찾는다.
            // 그리드가 include frame(COM_TREE 등) 자체 레이아웃 안에 있고 pop 은 부모 화면 레이아웃에 있는 구조 지원.
            var lpop = null;
            while (lay && !lpop) {
                lpop = lay.querySelector('[data-m-mobileview="pop"]');
                lay = lay.parentElement ? lay.parentElement.closest('.moca_layout') : null;
            }
            if (lpop) lpop.classList.add('mob_lr_active');
        }, true);
    },

    // 탭 스트립을 한 칸(탭 하나)씩 좌우 스크롤. 활성 탭은 바꾸지 않는다.
    // dir > 0: 오른쪽으로 잘린 첫 탭이, dir < 0: 왼쪽으로 잘린 마지막 탭이 완전히 보이도록 그만큼만 이동.
    _scrollTabs(scrollEl, dir) {
        if (!scrollEl) return;
        var tabs = scrollEl.querySelectorAll('.mdi_tab');
        if (!tabs.length) return;
        var box = scrollEl.getBoundingClientRect();
        var EPS = 1;
        if (dir > 0) {
            for (var i = 0; i < tabs.length; i++) {
                var r = tabs[i].getBoundingClientRect();
                if (r.right > box.right + EPS) {
                    scrollEl.scrollBy({ left: r.right - box.right, behavior: 'smooth' });
                    return;
                }
            }
        } else {
            for (var j = tabs.length - 1; j >= 0; j--) {
                var r2 = tabs[j].getBoundingClientRect();
                if (r2.left < box.left - EPS) {
                    scrollEl.scrollBy({ left: r2.left - box.left, behavior: 'smooth' });
                    return;
                }
            }
        }
    },

    // 탭바 좌우 버튼의 표시/비활성 상태를 오버플로·스크롤 위치에 맞춰 갱신.
    // 오버플로가 없으면 버튼을 숨기고, 양 끝에 닿으면 해당 방향 버튼을 비활성화.
    _updateTabNav(bar) {
        if (!bar) return;
        var scroll = bar.querySelector('.mdi_tab_scroll');
        var prev   = bar.querySelector('.mdi_tabnav_prev');
        var next   = bar.querySelector('.mdi_tabnav_next');
        if (!scroll || !prev || !next) return;
        var max = scroll.scrollWidth - scroll.clientWidth;
        var hasOverflow = max > 1;
        prev.style.display = next.style.display = hasOverflow ? '' : 'none';
        if (!hasOverflow) return;
        prev.disabled = scroll.scrollLeft <= 1;
        next.disabled = scroll.scrollLeft >= max - 1;
    },

    // 패널 폭 narrow 상태 전환 + 상세(pop) 표시/복원
    _setPaneNarrow(ly, isNarrow) {
        var div = this;
        isNarrow = isNarrow && window.innerWidth > 768;                  // 모바일은 @media + index.html이 담당
        if (ly.classList.contains('mdi_narrow') === isNarrow) return;   // 변화 없으면 무시
        ly.classList.toggle('mdi_narrow', isNarrow);
        ly.querySelectorAll('.mdi_panel').forEach(function(panel) {
            var pop = panel.querySelector('[data-m-mobileview="pop"]');
            if (!pop) return;
            if (isNarrow) div._hidePop(pop);
            else          div._restorePop(pop);
        });
        div._applyGridMobileHide(ly, isNarrow);
        // numberList 페이징 재렌더 — 페이지번호 5개 상한(grid.js setNumberListCnt)이 .mdi_narrow 기준을 공유
        ly.querySelectorAll('[data-m-type="grid"] .moca_grid_paging > .num').forEach(function(numEl) {
            var g = numEl.closest('[data-m-type="grid"]');
            if (g && g._comp && g._comp.totalCnt != null) g._comp.setNumberListCnt(g._comp.totalCnt);
        });
    },

    // 좁은 패널: 그리드의 data-m-mobilehide 컬럼을 접고(0px), 넓어지면 원복
    _applyGridMobileHide(ly, isNarrow) {
        ly.querySelectorAll('.moca_grid_body colgroup col[data-m-mobilehide="true"]').forEach(function(col) {
            if (isNarrow) {
                if (col.getAttribute('data-mdi-w') === null) {
                    col.setAttribute('data-mdi-w', col.style.width || '');   // 원래 너비 보관
                }
                col.style.width = '0px';
            } else if (col.getAttribute('data-mdi-w') !== null) {
                col.style.width = col.getAttribute('data-mdi-w');            // 원래 너비 복원
                col.removeAttribute('data-mdi-w');
            }
        });
    },

    // 상세(pop) 기본 숨김 + "목록" 닫기 버튼 주입
    _hidePop(pop) {
        if (pop.closest('.moca_layout')) return;   // 레이아웃 화면은 뷰포트 CSS(mobile.css)가 담당 → Tier2 개입 안 함
        pop.classList.remove('mob_lr_active');
        pop.style.display = 'none';
        var header = pop.querySelector('.bd_panel_header');
        if (header && !header.querySelector('.mob_panel_close_btn')) {
            var btn = document.createElement('button');
            btn.className = 'mob_panel_close_btn';
            btn.textContent = '목록';
            btn.addEventListener('click', function() {
                pop.classList.remove('mob_lr_active');
                pop.style.display = 'none';
            });
            header.insertBefore(btn, header.firstChild);
        }
    },

    // 상세(pop) 팝업 오버레이로 표시
    _showPop(pop) {
        if (pop.closest('.moca_layout')) return;   // 레이아웃 화면은 뷰포트 CSS(mobile.css)가 담당
        pop.style.display = '';
        pop.classList.add('mob_lr_active');
        var panel = pop.closest('.mdi_panel');
        if (panel) panel.scrollTop = 0;                                  // 오버레이가 보이는 영역을 덮도록
    },

    // 데스크톱 폭으로 복귀 → 상세(pop) 인라인 표시 복원
    _restorePop(pop) {
        if (pop.closest('.moca_layout')) return;   // 레이아웃 화면은 뷰포트 CSS(mobile.css)가 담당
        pop.classList.remove('mob_lr_active');
        pop.style.display = '';
    },

    /* 같은 화면 여러 개(2026-10-09 지시 「메뉴를 클릭하는 만큼 여러 개 오픈」) — MDI 에 data-m-multitab="true" 를 단 셸만.
       param.id 는 메뉴 id 그대로 두고(메뉴 트리 selectById·getActiveTab 을 쓰는 셸 코드가 그대로 돈다) 두 번째부터 param._inst = 2, 3 … 을 붙인다.
       탭 하나를 가리키는 열쇠는 _tabKey(id + #사본번호). opt.reuse 면 종전처럼 같은 열쇠의 탭을 활성화만 한다(setState 복원용) */
    _tabKey(p) {
        if (!p) return '';
        return String(p.id) + (p._inst > 1 ? '#' + p._inst : '');
    },

    openTab(url, param, opt) {
        var div = this;
        if (!url) return;
        param = param || {};
        var multi = div.getAttribute('data-m-multitab') === 'true' && !(opt && opt.reuse);
        if (multi) {
            /* 새 사본 — 그 화면(같은 param.id)이 쓰지 않는 가장 작은 번호. 1번이면 _inst 를 두지 않는다(첫 탭은 종전과 같은 모양) */
            var used = {};
            div._tabs.forEach(function(t) { if (t.param && t.param.id === param.id) used[t.param._inst > 1 ? t.param._inst : 1] = true; });
            var n = 1; while (used[n]) n++;
            param = Object.assign({}, param);
            if (n > 1) param._inst = n; else delete param._inst;
        } else {
            // 이미 열린 탭 → 활성화만
            var key = div._tabKey(param);
            for (var i = 0; i < div._tabs.length; i++) {
                if (div._tabKey(div._tabs[i].param) === key) {
                    div._activateTab(div._tabs[i].id);
                    return;
                }
            }
        }
        var label = param.text ? param.text
                  : url.split('/').pop().replace(/\.html$/i, '');
		label = `[${param.id}] ${label}` + (param._inst > 1 ? ` (${param._inst})` : '');

        var tabId = 'MDI_' + Date.now() + '_' + (Math.random() * 9999 | 0);
        /* 첫 탭 고정(홈) — 닫기 단추 없음·늘 맨 앞·전체닫기에서 남김. data-m-pinfirst="false" 면 고정하지 않는다(2026-10-16 ERP —
           시작 화면이 「마지막에 보던 화면」이라 홈 고정이 필요 없다). 고정 표시가 없으면 나머지 경로(끌기·전체닫기·되살리기)는 일반 탭으로 다룬다 */
        var isPinned = (div._tabs.length === 0) && div.getAttribute('data-m-pinfirst') !== 'false';

        // 탭 버튼 생성 (메인 패널 기준)
        var tabScroll = div.querySelector('.mdi_ly:not(.mdi_ly_sub) .mdi_tab_scroll');
        var tabEl = document.createElement('div');
        tabEl.className = 'mdi_tab' + (isPinned ? ' mdi_tab_pinned' : '');
        tabEl.dataset.tabId = tabId;
        tabEl.draggable = true;
        var closeHtml = isPinned ? '' : '<button class="mdi_tab_close_btn" title="닫기"></button>';
        // §66 — 탭 제목은 메뉴(DB)에서 온다. 표시 마크업만 허용하고 script·on* 는 제거
        tabEl.innerHTML = '<span class="mdi_tab_label">' + moca.$g.sanitizeHtml(label) + '</span>' + closeHtml;
        tabEl.querySelector('.mdi_tab_label').parentElement.addEventListener('click', function() {
            div._activateTab(tabId);
        });
        tabEl.addEventListener('dragstart', function(e) {
            e.dataTransfer.setData('mdi_tab_id', tabId);
            e.dataTransfer.effectAllowed = 'move';
            /* dragover 중에는 dataTransfer 를 읽을 수 없다(브라우저 보호모드) —
               삽입 위치 표시가 드래그 탭을 알 수 있게 인스턴스에 잡아둔다 */
            div._dragTabId = tabId;
        });
        tabEl.addEventListener('dragend', function() {          // 드롭 불발(Esc·영역 밖)에도 표시 정리
            div._dragTabId = null;
            div._clearTabDropMarks();
        });
        if (!isPinned) {
            tabEl.querySelector('.mdi_tab_close_btn').addEventListener('click', function(e) {
                e.stopPropagation();
				moca.$g.confirm('현재 화면을 닫으시겠습니까?', function() {
					div.closeTab(tabId);
				});
            });
        }
        tabScroll.appendChild(tabEl);

        // 패널 생성 (메인 패널 기준)
        var body = div.querySelector('.mdi_ly:not(.mdi_ly_sub) .mdi_body');
        var panel = document.createElement('div');
        panel.className = 'mdi_panel';
        panel.dataset.tabId = tabId;
        panel.setAttribute('data-m-type','frame');
		panel.setAttribute("data-m-kind","mdi");
        panel.style.display = 'none';
        body.appendChild(panel);

        /* 이 탭의 "닫기" 를 패널 프레임에 심는다 — 화면의 $p.close() 가 이걸 호출한다(moca.js 스코프 close).
           팝업의 popup.open 과 같은 규약이라, 화면은 자기가 탭인지 팝업인지 모르고 $p.close() 만 부르면 된다.
           고정탭은 closeTab 이 자체적으로 무시한다. 탭에는 결과 callback 개념이 없어 result 는 쓰지 않는다. */
        panel._closeSelf = function() { div.closeTab(tabId); };

        div._tabs.push({ id: tabId, url: url, param: param, label: label, pinned: isPinned });
        if (isPinned) div._pinnedId = tabId;
        frame.load(panel, url, param);
        div._activateTab(tabId);

        setTimeout(function() { tabEl.scrollIntoView({ inline: 'nearest' }); div._updateTabNav(tabScroll.parentElement); }, 50);
    },

    _activateTab(tabId) {
        var div = this;
        /* 화면 전환(다른 탭 활성화·메뉴 오픈) 시 레이아웃 골격 미리보기 자동 해제
           — 같은 탭 재클릭은 전환이 아니므로 유지. (layout.js 없는 프로젝트 대비 존재 가드) */
        if (tabId !== div._activeId && window.mocaLayoutDebug) window.mocaLayoutDebug.off();
        document.querySelectorAll('.itemTable').forEach(function(el) { el.remove(); }); //그리드 filter탭 닫기
        var tabEl = div.querySelector('.mdi_tab[data-tab-id="' + tabId + '"]');
        var lyEl  = (tabEl && tabEl.closest('.mdi_ly')) || div;

        lyEl.querySelectorAll('.mdi_tab').forEach(function(el) {
            el.classList.toggle('active', el.dataset.tabId === tabId);
        });
        /* 화면 라이프사이클 훅용 — 전환 전 이 패널그룹(ly)에서 보이던 패널을 잡아둔다.
           _activeId 가 아니라 표시 상태로 판정하는 이유: 분할(split) 모드에선 ly 마다 활성 패널이
           따로 있는데 _activeId 는 MDI 전체에 하나뿐이라 sub 패널 전환을 놓친다. */
        var prevPanel = null, newPanel = null;
        lyEl.querySelectorAll('.mdi_panel').forEach(function(el) {
            if (el.style.display !== 'none') prevPanel = el;
            if (el.dataset.tabId === tabId)  newPanel  = el;
            el.style.display = el.dataset.tabId === tabId ? '' : 'none';
        });
        /* 같은 탭 재클릭(prev===new)은 전환이 아니므로 미발화. 최초 오픈은 로드 중이라 스코프가
           아직 없어 여기선 무발화 — frame.load 완료부가 onpageload 직후 onactivate 를 발화한다. */
        if (prevPanel !== newPanel) {
            frame._fireScreenHook(prevPanel, 'ondeactivate');
            frame._fireScreenHook(newPanel,  'onactivate');
        }

        /* 탭 전환으로 새로 보이게 된 화면의 리사이즈 인지 컴포넌트(echarts·그리드 등) 재계산 —
           숨김(display:none) 중에 패널 크기가 바뀌면(리사이징바/분할/창크기) resize 이벤트를 받아도
           0크기라 무시되어, 다시 활성화했을 때 차트가 안 그려지거나 찌그러진 채 남는다.
           display 반영이 끝난 다음 프레임에 재발화(같은 탭 재클릭은 제외). */
        if (tabId !== div._activeId) {
            requestAnimationFrame(function() { window.dispatchEvent(new Event('resize')); });
        }

        div._activeId = tabId;
    },

    closeTab(tabId) {
        var div = this;
        if (tabId === div._pinnedId) return;

        var tabBtnEl = div.querySelector('.mdi_tab[data-tab-id="' + tabId + '"]');
        var panelEl  = div.querySelector('.mdi_panel[data-tab-id="' + tabId + '"]');
        var lyEl     = tabBtnEl ? tabBtnEl.closest('.mdi_ly') : null;

        /* 보이던 화면이 닫힌다 — 제거 전에 ondeactivate 발화(정리 훅). 백그라운드 탭은 이미
           전환 시점에 받았으므로 표시 중일 때만(분할 모드 대비 _activeId 대신 표시 상태로 판정). */
        if (panelEl && panelEl.style.display !== 'none') frame._fireScreenHook(panelEl, 'ondeactivate');

        if (tabBtnEl) tabBtnEl.remove();
        if (panelEl)  panelEl.remove();

        var idx = -1;
        for (var i = 0; i < div._tabs.length; i++) {
            if (div._tabs[i].id === tabId) { idx = i; break; }
        }
        if (idx !== -1) div._tabs.splice(idx, 1);

        if (div._activeId === tabId) {
            div._activeId = null;
            // 같은 패널 내 남은 탭 중 첫번째 활성화
            var nextTab = lyEl && lyEl.querySelector('.mdi_tab');
            if (nextTab) div._activateTab(nextTab.dataset.tabId);
        }

        if (lyEl) div._updateTabNav(lyEl.querySelector('.mdi_tabbar'));   // 탭 수 감소 → 좌우버튼 갱신
    },

    /* 드롭 X좌표 기준 "이 탭 앞에 삽입" 대상 계산 — 드래그 중인 탭은 제외하고,
       각 탭의 가로 중앙보다 왼쪽에 놓으면 그 탭 앞. null = 맨 뒤.
       고정탭(홈)은 항상 맨 앞이어야 하므로 그 앞 삽입은 다음 위치로 보정한다. */
    _tabDropRef(tabScroll, clientX, dragTabId) {
        var ref = null;
        var tabs = tabScroll.querySelectorAll('.mdi_tab');
        for (var i = 0; i < tabs.length; i++) {
            if (tabs[i].dataset.tabId === dragTabId) continue;
            var r = tabs[i].getBoundingClientRect();
            if (clientX < r.left + r.width / 2) { ref = tabs[i]; break; }
        }
        if (ref && ref.classList.contains('mdi_tab_pinned')) ref = ref.nextElementSibling;
        if (ref && ref.dataset.tabId === dragTabId) ref = ref.nextElementSibling;   // 제자리 앞 = 그대로
        return ref;
    },

    /* 삽입 위치 표시선 정리 (dragover 마다 갱신 + dragend/drop/leave 에서 호출) */
    _clearTabDropMarks() {
        this.querySelectorAll('.mdi_tab_drop_before, .mdi_tab_drop_end').forEach(function(el) {
            el.classList.remove('mdi_tab_drop_before', 'mdi_tab_drop_end');
        });
    },

    _setupDropZone(lyEl) {
        var div = this;
        /* 이벤트 타깃이 이 패널의 탭 스트립 위인지 — 스트립 위 드롭만 위치 삽입(그 외는 맨 뒤/이동) */
        var _overStrip = function(e) {
            var strip = lyEl.querySelector('.mdi_tab_scroll');
            return (strip && e.target && e.target.closest && e.target.closest('.mdi_tab_scroll') === strip) ? strip : null;
        };
        lyEl.addEventListener('dragenter', function(e) {
            e.preventDefault();
            lyEl.classList.add('mdi_drag_over');
        });
        lyEl.addEventListener('dragleave', function(e) {
            if (!lyEl.contains(e.relatedTarget)) { lyEl.classList.remove('mdi_drag_over'); div._clearTabDropMarks(); }
        });
        lyEl.addEventListener('dragover', function(e) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            /* 탭바 위에서는 삽입 위치 표시선 — dataTransfer 는 dragover 에서 못 읽어 _dragTabId 사용 */
            div._clearTabDropMarks();
            var strip = _overStrip(e);
            if (!strip || !div._dragTabId) return;
            var ref = div._tabDropRef(strip, e.clientX, div._dragTabId);
            if (ref) ref.classList.add('mdi_tab_drop_before');
            else {
                var tabs = strip.querySelectorAll('.mdi_tab');
                var last = tabs[tabs.length - 1];
                if (last && last.dataset.tabId !== div._dragTabId) last.classList.add('mdi_tab_drop_end');
            }
        });
        lyEl.addEventListener('drop', function(e) {
            e.preventDefault();
            var tabId = e.dataTransfer.getData('mdi_tab_id');
            if (!tabId) return;

            var tabEl   = div.querySelector('.mdi_tab[data-tab-id="' + tabId + '"]');
            var panelEl = div.querySelector('.mdi_panel[data-tab-id="' + tabId + '"]');
            if (!tabEl || !panelEl) return;

            lyEl.classList.remove('mdi_drag_over');
            div._clearTabDropMarks();
            var srcLy = tabEl.closest('.mdi_ly');
            var strip = _overStrip(e);
            var ref   = strip ? div._tabDropRef(strip, e.clientX, tabId) : null;

            if (srcLy === lyEl) {
                /* 같은 패널: 탭바 위 드롭 = 그 위치로 재배치. 본문 위 드롭은 종전대로 무시 */
                if (!strip) return;
                if (tabEl.classList.contains('mdi_tab_pinned')) return;   // 고정탭(홈)은 항상 맨 앞
                strip.insertBefore(tabEl, ref);                           // ref null = 맨 뒤
                div._activateTab(tabId);
                return;
            }

            // 다른 패널: 탭 버튼 + 패널 이동 (탭바 위 드롭이면 그 위치에, 아니면 맨 뒤에). 양쪽 좌우버튼 갱신까지
            div._moveTab(tabId, lyEl, ref);

            // 이동된 탭 활성화 (대상 패널)
            div._activateTab(tabId);

            // 원본 패널 첫번째 남은 탭 활성화
            var remaining = srcLy.querySelector('.mdi_tab');
            if (remaining) div._activateTab(remaining.dataset.tabId);
        });
    },

    _closeAllInLy(lyEl) {
        var div = this;
        moca.$g.confirm('모든 화면을 닫으시겠습니까?', function() {
            var ids = Array.from(lyEl.querySelectorAll('.mdi_tab')).map(function(el) {
                return el.dataset.tabId;
            });
            ids.forEach(function(id) { div.closeTab(id); });
            var pinnedInLy = lyEl.querySelector('.mdi_tab[data-tab-id="' + div._pinnedId + '"]');
            if (pinnedInLy) div._activateTab(div._pinnedId);
        });
    },

    /* 분할 켜기/끄기 — 분할 버튼과 setState 가 같이 쓴다. 끄면 주 패널 폭(드래그로 정한 것)을 지운다 */
    _setSplit(on) {
        var div = this;
        div.querySelector('.mdi_box').classList.toggle('mdi_split', !!on);
        div.querySelector('.mdi_split_btn').classList.toggle('active', !!on);
        if (!on) { div.querySelector('.mdi_ly:not(.mdi_ly_sub)').style.width = ''; div._ratio = null; }
        // 분할/병합으로 패널 폭이 바뀜 → 레이아웃 반영 후 차트·그리드 등 재계산
        requestAnimationFrame(function() { window.dispatchEvent(new Event('resize')); });
    },

    /* 기억한 주 패널 비율(_ratio — 드래그·setState 가 정한다)을 지금 박스 폭에 다시 적용한다.
       박스 폭이 바뀔 때(ResizeObserver)와 setState 가 부른다. 분할이 아니거나 비율이 없으면 아무것도 안 한다 */
    _applyRatio() {
        var div = this;
        var box = div.querySelector('.mdi_box'), bar = div.querySelector('.mdi_box > .resizingbar');
        var main = div.querySelector('.mdi_ly:not(.mdi_ly_sub)');
        if (!box.classList.contains('mdi_split') || !(div._ratio > 0 && div._ratio < 1)) return;
        var total = box.clientWidth - (bar ? bar.offsetWidth : 0);
        if (total > 0) main.style.width = Math.max(280, Math.min(total - 280, Math.round(total * div._ratio))) + 'px';
    },

    /* 탭 하나를 패널(lyEl)의 탭바 ref 앞(null = 맨 뒤)으로 옮긴다 — 다른 패널이면 화면(패널)도 함께.
       활성화는 하지 않는다(부르는 쪽이 정한다). 탭 드래그 드롭과 setState 가 같이 쓴다 */
    _moveTab(tabId, lyEl, ref) {
        var div = this;
        var tabEl   = div.querySelector('.mdi_tab[data-tab-id="' + tabId + '"]');
        var panelEl = div.querySelector('.mdi_panel[data-tab-id="' + tabId + '"]');
        if (!tabEl || !panelEl || !lyEl) return;
        var srcLy = tabEl.closest('.mdi_ly');
        lyEl.querySelector('.mdi_tab_scroll').insertBefore(tabEl, ref || null);
        if (srcLy !== lyEl) lyEl.querySelector('.mdi_body').appendChild(panelEl);
        div._updateTabNav(lyEl.querySelector('.mdi_tabbar'));
        if (srcLy && srcLy !== lyEl) div._updateTabNav(srcLy.querySelector('.mdi_tabbar'));
    },

    /* 지금 MDI 구성(열린 화면·순서·분할·패널 폭·패널마다 보던 화면)을 JSON 으로 저장할 수 있는 값으로 돌려준다 — setState 로 되살린다.
       탭 param 은 글자·숫자·참거짓 칸만 담는다(메뉴 트리 노드의 children 같은 것은 빠진다) */
    getState() {
        var div = this;
        var box = div.querySelector('.mdi_box'), bar = div.querySelector('.mdi_box > .resizingbar');
        var main = div.querySelector('.mdi_ly:not(.mdi_ly_sub)'), sub = div.querySelector('.mdi_ly_sub');
        var split = box.classList.contains('mdi_split');
        var ratio = null;
        if (split && div._ratio > 0 && div._ratio < 1) ratio = div._ratio;   // 드래그·setState 가 기억한 비율 — 지금 박스 폭(셸 접힘 여부)에 안 흔들린다
        else if (split && main.style.width) {
            var total = box.clientWidth - (bar ? bar.offsetWidth : 0);
            if (total > 0) ratio = Math.round(main.offsetWidth / total * 1000) / 1000;
        }
        var byId = {};
        div._tabs.forEach(function(t) { byId[t.id] = t; });
        var plain = function(p) {
            var o = {};
            Object.keys(p || {}).forEach(function(k) {
                var v = p[k];
                if (v == null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') o[k] = v;
            });
            return o;
        };
        var panes = [main, sub].map(function(ly) {
            var tabs = [], active = -1;
            ly.querySelectorAll('.mdi_tab').forEach(function(el) {
                var t = byId[el.dataset.tabId]; if (!t) return;
                if (el.classList.contains('active')) active = tabs.length;
                tabs.push({ url: t.url, param: plain(t.param) });
            });
            return { tabs: tabs, active: active };
        });
        return { version: 1, split: split, ratio: ratio, panes: panes };
    },

    /* getState 가 준 값으로 MDI 구성을 되살린다. 구성에 없는 탭은 닫고(고정탭 제외 · 확인창 없음),
       이미 열린 같은 화면(param.id 가 같은 것)은 다시 열지 않고 자리만 옮긴다 — 작업 중인 화면의 상태가 날아가지 않게 */
    setState(state) {
        var div = this;
        if (!state || !Array.isArray(state.panes)) return;
        /* 같은 화면 여러 개(data-m-multitab)일 수 있어 탭은 _tabKey(id + 사본번호)로 맞춘다 — 사본이 없으면 종전과 같다 */
        var keep = {};
        state.panes.forEach(function(p) {
            (p.tabs || []).forEach(function(t) { if (t && t.param && t.param.id != null) keep[div._tabKey(t.param)] = true; });
        });
        div._tabs.slice().forEach(function(t) { if (!t.pinned && !(t.param && keep[div._tabKey(t.param)])) div.closeTab(t.id); });

        div._setSplit(!!state.split);
        var lys = [div.querySelector('.mdi_ly:not(.mdi_ly_sub)'), div.querySelector('.mdi_ly_sub')];
        /* 비율은 px 가 아니라 _ratio 로 둔다 — 이 뒤에 셸이 접히거나 창 크기가 바뀌어 박스가 넓어져도 ResizeObserver 가 같은 비율로 다시 맞춘다
           (종전엔 px 한 번만 줘서, 복원 뒤 셸을 접는 AI 스튜디오 퍼스펙티브가 0.699 → 0.622 로 보였다. 2026-10-09) */
        div._ratio = (state.split && state.ratio > 0 && state.ratio < 1) ? state.ratio : null;
        div._applyRatio();
        var find = function(key) {
            for (var i = 0; i < div._tabs.length; i++) if (div._tabs[i].param && div._tabKey(div._tabs[i].param) === key) return div._tabs[i];
            return null;
        };
        var actives = [];
        state.panes.forEach(function(pane, pi) {
            var ly = lys[pi]; if (!ly) return;
            var first = null, act = null;
            (pane.tabs || []).forEach(function(t, ti) {
                if (!t || !t.url || !t.param || t.param.id == null) return;
                div.openTab(t.url, Object.assign({}, t.param), { reuse: true });   // 복원은 새 사본을 만들지 않는다
                var rec = find(div._tabKey(t.param)); if (!rec) return;
                var el = div.querySelector('.mdi_tab[data-tab-id="' + rec.id + '"]');
                /* 고정탭(홈)은 제 패널 안에서는 늘 맨 앞 — 같은 패널이면 옮기지 않는다 */
                if (!(rec.pinned && el && el.closest('.mdi_ly') === ly)) div._moveTab(rec.id, ly, null);
                if (!first) first = rec.id;
                if (ti === pane.active) act = rec.id;
            });
            if (act || first) actives.push(act || first);
        });
        /* 패널마다 보던 화면을 띄운다 — 보조(오른쪽) 먼저, 주 패널을 마지막에(getActiveTab 이 주 패널 것을 돌려주게) */
        actives.reverse().forEach(function(id) { div._activateTab(id); });
        lys.forEach(function(ly) {
            if (ly.querySelector('.mdi_tab.active')) return;
            var t = ly.querySelector('.mdi_tab'); if (t) div._activateTab(t.dataset.tabId);
        });
    },

    getActiveTab() {
        var div = this;
        for (var i = 0; i < div._tabs.length; i++) {
            if (div._tabs[i].id === div._activeId) return div._tabs[i];
        }
        return null;
    }

};

/*
 * Mdi — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 * 탭 상태(_tabs/_activeId/_pinnedId)는 인스턴스에 보유한다.
 * (_init 만 innerHTML·MutationObserver 때문에 this.el 직접 사용,
 *  나머지 메서드는 querySelector 위임 + 인스턴스 상태로 동작.)
 */
class Mdi extends Component {
	/* 정체성 클래스(§25-2) — Component 생성자가 화면 class 와 무관하게 항상 붙인다.
	   스타일 규칙이 .moca_mdi 를 요구하므로 빠지면 테마가 안 먹는다. 화면은 적지 않아도 된다. */
	static identityClass = 'moca_mdi';

    constructor(div) {
        super(div);
        Object.setPrototypeOf(div, MDI_EL_FACADE);
        div._comp = this;
        this._tabs = [];
        this._activeId = null;
        this._pinnedId = null;
        this._init();
    }
}

for (const _k of Object.keys(mdiProto)) {
    Object.defineProperty(Mdi.prototype, _k, {
        value: mdiProto[_k], writable: true, configurable: true, enumerable: false,
    });
}

const MDI_EL_FACADE = Component.buildElementFacade(Mdi);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('mdi', Mdi);
