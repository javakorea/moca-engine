/*
 * scheduleCalendar — 월간 일정 캘린더 컴포넌트 (Swiper 좌우 무한 스와이프)
 * --------------------------------------------------------------------------
 * <div data-m-type="scheduleCalendar" id="scc_plan"
 *      data-m-onmonthchange="$p.fn_monthChange" data-m-ondayclick="$p.fn_dayClick"
 *      data-m-dayrenderer="$p.fn_renderDay"></div>
 *
 * - 내부 구성: 헤더(이전 아이콘 · 연월 · 다음 아이콘 · 오늘 아이콘) + 요일행 + 스와이프 달력(7열×6주 고정 42칸 × 3장).
 *   좌우 스와이프/버튼으로 월을 무한 이동한다 — 회전·재렌더 타이밍은 MocaSwiper.loop(plugins/swiper.js),
 *   달력 매트릭스는 moca.$g.date.getMonthMatrix(date.js) 사용. 연월은 어디서나 yyyyMM 문자열.
 * - 일정 표시는 setData 가 표준이다(2026-07-26 공통화): 화면은 조회 결과를 중립 아이템으로
 *   매핑해 setData({schedules, dayInfo}) 로 넘기기만 하면, 연속일정 일자 전개·정렬(완료 뒤/연속 우선)·
 *   바 마크업(마커/이모지/제목)·날짜영역 메타(공휴일/날씨/뱃지)·재렌더까지 컴포넌트가 수행한다.
 *   dayrenderer 훅은 그 외 추가 HTML 이 필요할 때만 쓴다(바 아래에 덧붙는다).
 * - ⚠ 초기 조회는 화면 onpageload 에서 직접 한다(예: $p.fn_loadMonth($p.get('scc_plan').getYm())).
 *   onmonthchange 는 "월이 바뀔 때"만 발화한다 — 컴포넌트 초기화 시점엔 화면 함수($p.fn_*)가
 *   아직 정의 전이라(컴포넌트 초기화 → 화면 스크립트 실행 순) 초기 발화는 하지 않는다.
 * - ★ 높이는 **내용만큼 자란다**(2026-07-28 규칙 — 넘친 높이는 문서 스크롤이 받는다).
 *   부모를 채우지 않는다: 달력이 든 화면은 루트 레이아웃이 hug(`flex:none`)가 되므로,
 *   **내용이 짧은 달에는 화면 아래가 빈다.** 꽉 채우려면 둘 중 하나를 화면이 명시한다.
 *     ① 루트 레이아웃에 `class="moca_layout_fill"` — 남은 높이를 달력이 받는다(예: 데모 TPL041)
 *     ② 프로젝트 CSS 로 최소높이 앵커 — 예: `.내화면_main .moca_schcal{min-height:calc(100dvh - …)}`
 *   (구 주석의 "부모를 채운다(height:100%)" 는 2026-07-28 이전 동작이라 삭제했다 — docs/moca-engine.md §53)
 *
 * 속성: data-m-startym("yyyyMM" — 초기 표시 월, 기본 오늘의 월)
 *       data-m-header("false" 면 내부 헤더 숨김 — 화면이 이동 UI 를 직접 만들 때)
 *       data-m-menubutton("true" 면 헤더 맨 앞(이전 달 버튼 왼쪽)에 햄버거 버튼 — 화면이 옵션/메뉴 패널을 열 때)
 *       data-m-dayrenderer(일 칸 추가 HTML 렌더러 함수경로: fn(day) → HTML 문자열)
 *       data-m-todayflag("true" 면 오늘 칸 날짜 옆에 펄럭이는 TODAY 깃발 표시)
 *       data-m-titleedit("true" 면 헤더 연월을 입력칸으로 — 직접 고쳐 포커스아웃/Enter 시 그 달로 이동)
 *       data-m-barstyle("line" 이면 색면 칩 대신 왼쪽 세로 색 바 + 잉크색 제목. 오늘은 원형 배지, 이모지는 작은 원.
 *                       바 색은 아이템 line > mark > fg. 기본 "fill" 은 종전 그대로)
 *       data-m-bartint("true" 면 line 모드의 바에 바 색의 옅은 배경 틴트를 깐다 — 색면으로 달력을 한눈에 가르고 싶은 취향용.
 *                      런타임 토글은 setBarTint(on). fill 모드에서는 무시)
 *       data-m-outsidemove("true" 면 당월 밖 흐린 칸을 눌렀을 때 그 달로 이동 — ondayclick 은 부르지 않는다)
 * 이벤트: data-m-onmonthchange(표시 월 변경 시: fn(comp, ym) — 스와이프/버튼/setYm/today)
 *         data-m-ondayclick(일 칸 클릭 시: fn(comp, day) — day={ymd,dd,dow,inMonth,today})
 *         data-m-onitemclick(일정 바 클릭 시: fn(comp, item, day) — item 은 getDayItems 항목과 같은 모양.
 *                            선언하면 바를 누를 때 ondayclick 대신 이것이 불린다(빈 칸은 그대로 ondayclick).
 *                            미선언 화면은 종전과 똑같이 동작한다)
 *         data-m-onmenuclick(헤더 메뉴버튼 클릭 시: fn(comp))
 */
const schCalProto = {

	_renderSchCal() {
		var o = this.el;
		o.classList.add('moca_schcal');
		this._todayFlag = (o.getAttribute('data-m-todayflag') === 'true');
		/* 일정 바 모양(data-m-barstyle) — 기본 'fill'(색면 칩). 'line' 은 채움 없이 왼쪽 세로 색 바 + 잉크색 제목
		   (2026-09-02, 위드플랜 시안 A). 좁은 칸에서 잉크를 줄이고 어떤 달력 색에서도 글자 대비를 보장한다.
		   line 에서는 오늘 표시도 원형 배지, 이모지는 작은 원 — 전부 CSS(.moca_schcal_line) 가 맡는다. */
		this._barStyle = (o.getAttribute('data-m-barstyle') === 'line') ? 'line' : 'fill';
		if (this._barStyle === 'line') o.classList.add('moca_schcal_line');
		/* line 모드 배경 틴트(data-m-bartint) — 바 색을 옅게 깐 색면(CSS .moca_schcal_tint 가 --msc-lc 로 color-mix).
		   "색면이 있어야 달력이 한눈에 갈린다" 는 취향과 "잉크가 적어야 읽힌다" 는 취향이 갈려 사용자 설정으로 둔다(2026-09-06).
		   순수 CSS 라 setBarTint 는 재렌더 없이 루트 클래스만 토글한다. */
		this._barTint = (o.getAttribute('data-m-bartint') === 'true');
		if (this._barTint && this._barStyle === 'line') o.classList.add('moca_schcal_tint');
		/* 당월 밖 칸(전월 말·익월 초) 클릭 시 그 달로 이동(data-m-outsidemove="true") — 기본은 종전대로 ondayclick */
		this._outsideMove = (o.getAttribute('data-m-outsidemove') === 'true');
		this._ym = o.getAttribute('data-m-startym') || moca.$g.date.getToday().substring(0, 6);

		var _html = '';
		if (o.getAttribute('data-m-header') !== 'false') {
			_html += '<div class="msc_header">'
			      +    (o.getAttribute('data-m-menubutton') === 'true'
			            ? '<button type="button" class="msc_nav msc_menubtn" aria-label="메뉴"></button>' : '')
			      +    '<button type="button" class="msc_nav msc_prev" aria-label="이전 달"></button>'
			      +    (o.getAttribute('data-m-titleedit') === 'true'
			            /* 연월 직접입력 — 값은 _syncTitle 이 넣는다(placeholder 는 지웠을 때의 안내) */
			            ? '<input type="text" class="msc_title msc_title_edit" maxlength="7"'
			              + ' inputmode="numeric" autocomplete="off" placeholder="yyyy.mm" aria-label="연월 직접 입력">'
			            : '<h2 class="msc_title"></h2>')
			      +    '<button type="button" class="msc_nav msc_next" aria-label="다음 달"></button>'
			      +    '<button type="button" class="msc_todaybtn" aria-label="오늘"><span class="msc_todaynum" aria-hidden="true"></span></button>'
			      +  '</div>';
		}
		_html += '<div class="msc_week">'
		      +    '<span class="msc_sun">일</span><span>월</span><span>화</span><span>수</span>'
		      +    '<span>목</span><span>금</span><span class="msc_sat">토</span>'
		      +  '</div>'
		      +  '<div class="swiper msc_swiper">'
		      +    '<div class="swiper-wrapper">'
		      +      '<div class="swiper-slide"><div class="msc_grid"></div></div>'
		      +      '<div class="swiper-slide"><div class="msc_grid"></div></div>'
		      +      '<div class="swiper-slide"><div class="msc_grid"></div></div>'
		      +    '</div>'
		      +  '</div>';
		o.innerHTML = _html;

		var self = this;
		this._cal = MocaSwiper.loop(o.querySelector('.msc_swiper'), {
			/* autoHeight 는 쓰지 않는다 — 켜면 Swiper 가 .swiper-wrapper 에 인라인 height 를 박아
			   CSS 가 정한 높이(부모 100% 채움)를 덮어버린다. 높이는 전적으로 CSS 가 정한다. */
			autoHeight: false,
			onShift: function (pDir) {
				self._ym = moca.$g.date.addYm(self._ym, pDir);
				self._syncTitle();
				self._fireMonthChange();
			},
			/* ★ 가운데(현재 달)만 그린다 — 이웃 달(±1)은 비워 둔다.
			   3장을 다 그리면 .swiper-wrapper(가로 flex)의 높이가 "가장 긴 달" 기준으로 잡혀,
			   현재 달이 짧아도 이웃 달만큼 늘어나고 불필요한 문서 스크롤이 생긴다
			   (실측: 4월은 457 이면 되는데 이웃 5월 때문에 633 → 스크롤 82px).
			   비어 있으면 높이 경쟁에서 빠지므로 현재 달이 높이를 정한다.
			   스와이프가 끝나면 MocaSwiper 가 renderAll 을 다시 돌려 새 가운데 달을 그린다. */
			renderSlide: function (pSlideEl, pOffset) {
				var _grid = pSlideEl.querySelector('.msc_grid');
				if (pOffset !== 0) { _grid.innerHTML = ''; return; }
				self._drawMonth(_grid, self._ym);
			}
		});
		this._syncTitle();

		/* 헤더 버튼 */
		var _q = function (sel) { return o.querySelector(sel); };
		if (_q('.msc_prev'))     _q('.msc_prev').addEventListener('click', function () { self.prev(); });
		if (_q('.msc_next'))     _q('.msc_next').addEventListener('click', function () { self.next(); });
		if (_q('.msc_todaybtn')) _q('.msc_todaybtn').addEventListener('click', function () { self.today(); });
		if (_q('.msc_menubtn')) _q('.msc_menubtn').addEventListener('click', function () {
			var _fn = moca.$g.resolveFn(moca.$g.nul(o.getAttribute('data-m-onmenuclick')));
			if (typeof _fn === 'function') _fn(self);
		});

		/* 연월 직접입력(data-m-titleedit) — 이동은 **포커스아웃 한 곳**에서만 한다.
		   타이핑 도중(input 이벤트)에 옮기면 "202" 같은 중간 상태로 달이 튀고 조회가 매 글자 나간다.
		   Enter 는 blur 로 위임해 경로를 하나로 유지하고, Esc 는 값만 되돌린 뒤 blur(같은 달이라 무동작). */
		var _ttl = _q('.msc_title_edit');
		if (_ttl) {
			_ttl.addEventListener('focus',   function () { _ttl.select(); });
			_ttl.addEventListener('blur',    function () { self._applyTitleInput(); });
			_ttl.addEventListener('keydown', function (e) {
				if (e.key === 'Enter')       { e.preventDefault(); _ttl.blur(); }
				else if (e.key === 'Escape') { e.preventDefault(); _ttl.value = self._ymText(); _ttl.blur(); }
			});
		}

		/* 일 칸·일정 바 클릭 위임 */
		o.addEventListener('click', function (e) {
			var _cell = e.target.closest('.msc_day');
			if (!_cell || !o.contains(_cell)) return;
			var _day = self._dayFromCell(_cell);

			/* 일정 바를 눌렀으면 그 일정을 먼저 넘긴다.
			   **어느 일정을 눌렀는지는 컴포넌트만 안다** — 바 마크업을 컴포넌트가 소유하므로
			   화면이 DOM 에 직접 리스너를 걸어 알아내려 하면 내부 구조에 묶인다.
			   onitemclick 을 선언하지 않은 화면은 종전대로 ondayclick 만 받는다(하위호환). */
			var _bar = e.target.closest('.msc_bar');
			if (_bar && _cell.contains(_bar)) {
				var _itemFn = moca.$g.resolveFn(moca.$g.nul(o.getAttribute('data-m-onitemclick')));
				if (typeof _itemFn === 'function') {
					var _item = self.getDayItems(_day.ymd)[parseInt(_bar.getAttribute('data-m-i'), 10)];
					if (_item) { _itemFn(self, _item, _day); return; }
				}
			}
			/* outsidemove — 흐린 이웃 달 칸을 누르면 그 달로 넘어간다(ondayclick 은 부르지 않는다).
			   사용자는 "저 날짜로 가고 싶다" 로 누르는데 종전엔 이번 달 화면에 그 날 목록만 떠서 어색했다. */
			if (self._outsideMove && !_day.inMonth) { self.setYm(_day.ymd.substring(0, 6)); return; }
			var _fn = moca.$g.resolveFn(moca.$g.nul(o.getAttribute('data-m-ondayclick')));
			if (typeof _fn === 'function') _fn(self, _day);
		});

		/* 컨테이너 크기 변경(MDI 분할·탭 표시 등) 시 swiper 재측정 — §0-9 반응형 */
		if (typeof ResizeObserver !== 'undefined') {
			this._ro = new ResizeObserver(function () {
				self._cal.swiper.update();
			});
			this._ro.observe(o);
		}
	},

	/* 한 달 그리드 렌더 — 데이터는 moca.$g.date.getMonthMatrix, 일정 바·메타는 setData, 추가 내용은 dayrenderer 훅 */
	_drawMonth(pEl, pYm) {
		if (!pEl) return;
		var self = this;
		var _renderer = this._dayRenderer
			|| moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute('data-m-dayrenderer')));
		var _html = [];
		var _matrix = moca.$g.date.getMonthMatrix(pYm);
		_matrix.forEach(function (pDay, pIdx) {
			/* 7칸(일~토)마다 주 행(.msc_row)으로 감싼다 — "주"가 DOM 단위여야
			   행 높이(CSS flex 체인, moca.css .msc_row)를 걸 수 있다. 평평한 42칸이면 걸 대상이 없다.
			   ★ 7칸이 전부 당월 밖인 주(여섯째 줄이 통째로 다음 달)는 msc_row_out — 이번 달 일정이
			     들어올 수 없는 줄이라 CSS 가 숫자 한 줄 높이로 접어 그 높이를 일정 있는 주에 돌려준다. */
			if (pIdx % 7 === 0) {
				var _rowOut = _matrix.slice(pIdx, pIdx + 7).every(function (d) { return !d.inMonth; });
				var _open = '<div class="msc_row' + (_rowOut ? ' msc_row_out' : '') + '">';
				_html.push(pIdx === 0 ? _open : '</div>' + _open);
			}
			var _cls = ['msc_day'];
			if (!pDay.inMonth)  _cls.push('msc_out');
			if (pDay.dow === 0) _cls.push('msc_sun');
			if (pDay.dow === 6) _cls.push('msc_sat');
			var _info = (self._dayInfo || {})[pDay.ymd];
			var _bars = (self._schIdx || {})[pDay.ymd];
			/* hideOutside — 당월 밖 칸(전월 말·익월 초)은 날짜만 남긴다(일정·메타 생략) */
			if (self._hideOutside && !pDay.inMonth) { _info = null; _bars = null; }
			if (_info && _info.holi) _cls.push('msc_holiday');
			/* 오늘 깃발 — 당월 칸에만(이웃 달 슬라이드의 흐린 out 칸에는 달지 않는다).
			   깃발이 셀 위로 넘쳐 펄럭이므로 그 칸만 클리핑을 푼다(msc_flagcell — CSS 참조) */
			var _flag = (pDay.today && pDay.inMonth && self._todayFlag);
			if (_flag) {
				_cls.push('msc_flagcell');
				/* 첫 주 칸은 위쪽에 공간이 없다(스와이퍼가 잘라낸다) → 셀 안쪽 위에 세운다 */
				if (pIdx < 7) _cls.push('msc_flagcell_top');
			}
			/* line 모드의 공휴일 — 날짜 영역은 보통 칸과 같은 한 줄로 두고, 공휴일명은 일정 줄 맨 위 고정 행으로 내린다
			   (빨간 글자·빨간 바 — CSS .msc_bar_holi). data-m-i 가 없어 onitemclick 대상이 아니고 getDayItems 에도 없다. */
			var _lineHoli = (self._barStyle === 'line' && _info && _info.holi);
			/* 기념일(dayInfo.anniv, 2026-09-07) — 쉬는 날이 아니라 날짜를 빨갛게 하지 않고, 일정 줄 맨 아래에 회색 글씨 한 줄로만 둔다.
			   공휴일 줄(msc_bar_holi)과 같은 계열 클래스를 함께 달아 틴트·이음매·바 규칙에서 똑같이 제외되고(CSS 가 .msc_bar_holi 로 걸러 둠),
			   색만 .msc_bar_anniv 가 회색으로 덮는다. 두 바 모드 공통. data-m-i 가 없어 클릭 대상이 아니다 */
			var _anniv = (_info && _info.anniv) ? '<span class="msc_bar msc_bar_line msc_bar_holi msc_bar_anniv"><em>' + self._esc(_info.anniv) + '</em></span>' : '';
			var _body = (_lineHoli ? '<span class="msc_bar msc_bar_line msc_bar_holi"><i class="msc_line"></i><em>'
			                       + self._esc(_info.holi) + '</em></span>' : '')
			          + (_bars ? self._barsHtml(_bars) : '')
			          + _anniv   /* 기념일은 맨 아래(2026-09-07 지시) — 위에 두면 연속일정 칩의 행이 날마다 밀려 띠가 끊겨 보였다 */
			          + ((typeof _renderer === 'function') ? (_renderer(pDay) || '') : '');
			_html.push('<div class="' + _cls.join(' ') + '" data-ymd="' + pDay.ymd + '">'
			         +   (_lineHoli ? self._dateHtml(pDay, { sub: _info.sub }) : self._dateHtml(pDay, _info))
			         +   (_flag ? '<i class="msc_flag" aria-hidden="true"></i>' : '')
			         +   ((_info && _info.holi && !_lineHoli) ? '' : self._metaHtml(_info))
			         +   (_body ? '<div class="msc_day_body">' + _body + '</div>' : '')
			         + '</div>');
		});
		pEl.innerHTML = _html.join('') + '</div>';
	},

	/* ── 일정 표시 공통부 (setData) ───────────────────────────── */

	/** 일정·일자메타 지정 — 인덱싱(연속일정 일자 전개·정렬)과 바 렌더까지 수행하고 자동 refresh.
	 * pData = { schedules:[아이템], dayInfo:{ yyyyMMdd:{holi,anniv,wthr,badges[],sub} }, hideOutside:false }
	 *   sub: 날짜 숫자 옆 보조 라벨(음력 '8.15', 주차 'W34' 등 — 그 날의 다른 이름)
	 *   anniv: 기념일명(어버이날 등 — 쉬는 날이 아닌 날). 날짜색은 그대로 두고 일정 줄 맨 위에 회색 한 줄로 표시. 여러 개면 호출측이 ' · ' 로 이어 넘긴다
	 * hideOutside: true 면 표시 월 밖의 칸(전월 말·익월 초)에는 일정·메타를 그리지 않는다(날짜만).
	 * 아이템 = { start:'yyyyMMdd'(필수), end:'yyyyMMdd'(생략=단일), title, ico, done, crucial,
	 *           span(연속 여부 — 생략 시 end>start 로 판정), bg, fg, mark(마커색 — 생략 시 fg),
	 *           time:'HHmm'(시작시간 정렬키), endTime:'HHmm'(getDayItems 호출측 상세용), seq(동순위 최후 정렬키 — 최근 우선),
	 *           data(원본 행 — 컴포넌트는 쓰지 않고 그대로 보관한다. getDayItems 로 되돌려받아
	 *                일자 목록·상세가 업무 필드(PK·작성자·그룹 등)를 재조회 없이 쓴다) } */
	setData(pData) {
		this._schIdx      = this._indexSchedules((pData && pData.schedules) || []);
		this._dayInfo     = (pData && pData.dayInfo) || {};
		this._hideOutside = !!(pData && pData.hideOutside);
		/* 보조 라벨(sub — 음력 등)이 하나라도 있으면 루트에 msc_has_sub — line 모드 CSS 가 날짜 정렬을 가운데→왼쪽으로 바꾼다 */
		var _di = this._dayInfo;
		this.el.classList.toggle('msc_has_sub', Object.keys(_di).some(function (k) { return !!(_di[k] && _di[k].sub); }));
		this.refresh();
	},

	/* 일자별 인덱스 생성 — 연속일정을 시작~종료 일자로 전개(pos: one/s/m/e, 최대 100일)하고 정렬 */
	_indexSchedules(pList) {
		var _idx = {};
		pList.forEach(function (pIt) {
			var _s = pIt.start, _e = pIt.end || _s;
			if (!_s) return;
			if (_e < _s) { var _t = _s; _s = _e; _e = _t; }
			var _span = (pIt.span !== undefined) ? !!pIt.span : (_s !== _e);
			var _ymd = _s, _guard = 0;
			while (_ymd <= _e && _guard++ < 100) {
				(_idx[_ymd] = _idx[_ymd] || []).push({
					it: pIt, _span: _span,
					pos: (_s === _e) ? 'one' : (_ymd === _s ? 's' : (_ymd === _e ? 'e' : 'm'))
				});
				_ymd = moca.$g.date.addDay(_ymd, 1);
			}
		});
		/* 정렬 — 완료는 무조건 뒤, 연속 우선(인접 칸에서 같은 슬롯 유지 → 한 줄로 이어져 보임),
		   시작일·시작시간 빠른 순, seq(최근 우선) */
		var _cmp = function (a, b) {
			var A = a.it, B = b.it;
			if (!A.done !== !B.done) return A.done ? 1 : -1;
			if (a._span !== b._span) return a._span ? -1 : 1;
			if (A.start !== B.start) return A.start < B.start ? -1 : 1;
			var _ta = A.time || '2359', _tb = B.time || '2359';
			if (_ta !== _tb) return _ta < _tb ? -1 : 1;
			var _sa = String(A.seq || ''), _sb = String(B.seq || '');
			return _sa > _sb ? -1 : (_sa < _sb ? 1 : 0);
		};
		Object.keys(_idx).forEach(function (pYmd) { _idx[pYmd].sort(_cmp); });
		return _idx;
	},

	/* 공휴일 날짜영역 — 기존 날짜 높이를 위/아래로 나눠 공휴일명과 일자를 한 열에 배치한다.
	 * 날씨·뱃지는 공휴일명 오른쪽에 남겨 기존 dayInfo 조합도 보존한다. */
	_dateHtml(pDay, pInfo) {
		var _sub = this._subHtml(pInfo);
		if (!pInfo || !pInfo.holi) {
			return '<span class="msc_date' + (pDay.today ? ' msc_now' : '') + '">' + pDay.dd + '</span>' + _sub;
		}
		return '<span class="msc_date msc_date_holiday">'
		     +   '<span class="msc_date_top">'
		     +     '<span class="msc_holi">' + this._esc(pInfo.holi) + '</span>'
		     +     this._metaHtml(pInfo, true)
		     +   '</span>'
		/* 공휴일 칸은 세로 2행(공휴일명 / 날짜)이라 보조 라벨을 형제로 두면 3행이 된다 —
		   날짜 숫자 안에 넣어 같은 행에 붙인다(오늘이면 색면 위라 색은 CSS 가 상속시킨다). */
		     +   '<span class="msc_daynum' + (pDay.today ? ' msc_now' : '') + '">' + pDay.dd + _sub + '</span>'
		     + '</span>';
	},

	/* 보조 날짜 라벨(dayInfo.sub) — 날짜 숫자 옆에 붙는 작은 글씨. 음력·주차 등 「그 날의 다른 이름」용.
	 * ★ .msc_date 안이 아니라 **형제**로 둔다 — 오늘 표시(.msc_now)가 배경 사각형이라
	 *   안에 넣으면 보조 라벨까지 그 색면에 잠겨 읽히지 않는다. */
	_subHtml(pInfo) {
		if (!pInfo || !pInfo.sub) return '';
		return '<span class="msc_datesub">' + this._esc(pInfo.sub) + '</span>';
	},

	/* 날짜영역 메타 — 날씨·뱃지. pInline=true 면 공휴일 첫 줄 안에서 정렬한다. */
	_metaHtml(pInfo, pInline) {
		if (!pInfo || (!pInfo.wthr && !(pInfo.badges && pInfo.badges.length))) return '';
		return '<span class="msc_meta' + (pInline ? ' msc_meta_inline' : '') + '">'
		     + (pInfo.wthr ? '<i class="msc_wthr">' + pInfo.wthr + '</i>' : '')
		     + (pInfo.badges && pInfo.badges.length ? '<i class="msc_badge">' + pInfo.badges.join('') + '</i>' : '')
		     + '</span>';
	},

	/* 일정 바 목록 — span.msc_bar*N 을 .msc_day_body 에 바로 넣는다(래퍼 없음).
	 * [fill] 시작·단일: [마커][◆][이모지][제목] / 종료일: [제목][이모지][마커] 우측정렬 / 중간일: 색깔만.
	 * [line] 매일 [세로 색 바][◆][이모지(작은 원)][제목] — 연속일정도 날마다 제목을 반복한다
	 *        (색면이 이어지지 않으므로 빈 바만 두면 무슨 일정인지 알 수 없다). 바 색 = line > mark > fg.
	 * 완료: 배경 없음+취소선+마커·아이콘 숨김(line 은 바를 흐리게). 제목 공백은 전부 제거(좁은 칸에서 글자 수 확보). */
	_barsHtml(pBars) {
		var self = this;
		var _h = '';
		var _line = (this._barStyle === 'line');
		/* data-m-i = 이 날 목록에서의 순번. getDayItems 가 같은 배열(_schIdx[ymd])을 같은 순서로
		   돌려주므로 onitemclick 이 이 번호로 아이템을 되찾는다 — 바에 업무 데이터를 심지 않는다. */
		pBars.forEach(function (pBar, pIdx) {
			var _it = pBar.it, _pos = pBar.pos, _done = !!_it.done;
			if (_line) {
				var _lc = _it.line || _it.mark || _it.fg || 'var(--c-primary)';
				var _lcls = 'msc_bar msc_bar_line msc_bar_' + _pos + (_done ? ' msc_bar_done' : '');
				/* 아이템이 색면(bg/fg)을 갖고 있으면 msc_bar_own + --msc-bg/--msc-fg — bartint 가 켜졌을 때 옅은 틴트 대신
				   **그 색면을 그대로** 깐다(AS-IS 색면 칩과 같은 모양). 팔레트가 배경/전경 대비를 보증하는 경우를 위한 것이고,
				   bg 가 없거나 transparent 면 종전대로 바 색의 틴트. 끈 상태(line 기본)에서는 아무 영향 없다(2026-09-06). */
				var _own = (!_done && _it.bg && _it.bg !== 'transparent');
				if (_own) _lcls += ' msc_bar_own';
				/* 밝은 글자 칩(msc_bar_own_light) — bartint 색면에서 글자색 세로 바를 1px 들여 2px 로(CSS). 칩 왼쪽 끝의 밝은 3px 줄은
				   흰 칸과 이어져 칩이 깨진 것처럼 보인다(2026-09-06). 어두운 글자 칩은 그 문제가 없어 종전 3px. 판정은 fg 의 상대 휘도. */
				if (_own && self._isLight(_it.fg)) _lcls += ' msc_bar_own_light';
				/* emph — 제목 글자도 바 색으로(채우기 꺼진 line 모드에서만, CSS). 「진한 배경 + 밝은 글자」 색면처럼 바 하나로는
				   다른 단과 구분이 안 되는 아이템에 화면이 준다(위드플랜 「선명한」 단). 채우기가 켜지면 색면(bg/fg)이 우선. */
				if (!_done && _it.emph) _lcls += ' msc_bar_emph';
				/* 바 색은 span 의 --msc-lc 한 곳에 둔다 — 세로 바(.msc_line)와 배경 틴트(bartint)가 같은 값을 나눠 쓴다 */
				var _lin = '<i class="msc_line"></i>'
				         + ((!_done && _it.crucial) ? '<b class="msc_cru">◆</b>' : '')
				         + ((!_done && _it.ico) ? '<i class="msc_ico">' + _it.ico + '</i>' : '')
				         + '<em>' + self._esc(String(_it.title || '').replace(/\s/g, '')) + '</em>';
				var _vars = '--msc-lc:' + _lc + (_own ? ';--msc-bg:' + _it.bg + ';--msc-fg:' + (_it.fg || 'var(--c-text-body)') : '');
				_h += '<span class="' + _lcls + '" data-m-i="' + pIdx + '" style="' + _vars + '">' + _lin + '</span>';
				return;
			}
			var _fg = _it.fg || 'var(--c-text-body)';
			var _cls = 'msc_bar msc_bar_' + _pos + (_done ? ' msc_bar_done' : '');
			var _sty = _done ? '' : ' style="background:' + (_it.bg || 'var(--c-primary-light)') + ';color:' + _fg + '"';
			var _mark = _done ? '' : '<i class="msc_mark" style="background:' + (_it.mark || _fg) + '"></i>';
			var _title = '<em>' + self._esc(String(_it.title || '').replace(/\s/g, '')) + '</em>';
			var _ico = _done ? '' : (_it.ico || '');
			var _in = '';
			if (_pos === 'e') {
				_in = _title + _ico + _mark;
			} else if (_pos !== 'm') {
				_in = _mark + (_it.crucial ? '<b class="msc_cru">◆</b>' : '') + _ico + _title;
			}
			_h += '<span class="' + _cls + '" data-m-i="' + pIdx + '"' + _sty + '>' + _in + '</span>';
		});
		return _h;
	},

	/* HTML 이스케이프 — 본체는 공통(moca.$g.escapeHtml). 이 별칭은 기존 호출부(이 파일 2곳) 유지용 */
	_esc(pStr) { return moca.$g.escapeHtml(pStr); },

	/* 밝은 색인가 — #RGB/#RRGGBB·white/#fff 만 판정(상대 휘도 0.5 이상). 그 외 표기(rgb()·var())는 모른다 → false */
	_isLight(pColor) {
		var _c = String(pColor || '').trim().toLowerCase();
		if (_c === 'white' || _c === '#fff' || _c === '#ffffff') return true;
		var _m = _c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
		if (!_m) return false;
		var _h = _m[1].length === 3 ? _m[1].replace(/./g, function (x) { return x + x; }) : _m[1];
		var _lin = function (i) { var v = parseInt(_h.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
		return (0.2126 * _lin(0) + 0.7152 * _lin(2) + 0.0722 * _lin(4)) >= 0.5;
	},

	/* 헤더에 보일 연월 문자열 — 표시(h2)·입력칸(input) 공용 */
	_ymText() { return this._ym.substring(0, 4) + '.' + this._ym.substring(4, 6); },

	_syncTitle() {
		/* 오늘 버튼 — 오늘이 속한 달을 보고 있으면 비활성(누를 이유가 없다는 상태 표시). 다른 달로 넘어가면 살아난다. */
		var _tb = this.el.querySelector('.msc_todaybtn');
		if (_tb) {
			var _today = moca.$g.date.getToday();
			_tb.disabled = (this._ym === _today.substring(0, 6));
			/* line 모드 아이콘의 숫자(오늘 일) — 매일 바뀌므로 그릴 때마다 넣는다. fill 모드는 CSS 가 숨긴다 */
			var _n = _tb.querySelector('.msc_todaynum');
			if (_n) _n.textContent = String(parseInt(_today.substring(6, 8), 10));
		}
		var _t = this.el.querySelector('.msc_title');
		if (!_t) return;
		/* 입력칸이면 value 로 — 단 사용자가 타이핑 중일 때는 덮지 않는다(스와이프·setYm 이 겹칠 수 있다).
		   포커스아웃 시점엔 이미 blur 라 아래 대입이 그대로 걸린다(잘못 친 값이 되돌아오는 경로). */
		if (_t.tagName === 'INPUT') { if (document.activeElement !== _t) _t.value = this._ymText(); }
		else                        { _t.textContent = this._ymText(); }
	},

	/* 입력칸 → 연월 이동. 못 읽거나 같은 달이면 표시만 되돌린다(무동작 — onmonthchange 도 안 나간다) */
	_applyTitleInput() {
		var _el = this.el.querySelector('.msc_title_edit');
		if (!_el) return;
		var _ym = this._parseYm(_el.value);
		if (!_ym || _ym === this._ym) { this._syncTitle(); return; }
		this.setYm(_ym);            // setYm 이 재렌더·_syncTitle·onmonthchange 까지 수행
	},

	/* 'yyyy.mm' 'yyyy-mm' 'yyyymm' 'yyyy.m' 등 구분자 무관 — 숫자만 남겨 5~6자리로 해석.
	   범위 밖(월 1~12 · 연 1900~2999)이나 자릿수 미달은 빈 문자열 = 되돌림. */
	_parseYm(pStr) {
		var _s = String(pStr == null ? '' : pStr).replace(/[^0-9]/g, '');
		if (_s.length < 5 || _s.length > 6) return '';
		var _y = parseInt(_s.substring(0, 4), 10);
		var _m = parseInt(_s.substring(4), 10);
		if (!(_y >= 1900 && _y <= 2999) || !(_m >= 1 && _m <= 12)) return '';
		return String(_y) + (_m < 10 ? '0' + _m : String(_m));
	},

	_fireMonthChange() {
		var _fn = moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute('data-m-onmonthchange')));
		if (typeof _fn === 'function') _fn(this, this._ym);
	},

	/* 칸 엘리먼트 → day 객체 복원 (매트릭스 필드와 동일 형태) */
	_dayFromCell(pCell) {
		var _ymd = pCell.getAttribute('data-ymd');
		var _d = new Date(parseInt(_ymd.substring(0, 4), 10),
		                  parseInt(_ymd.substring(4, 6), 10) - 1,
		                  parseInt(_ymd.substring(6, 8), 10));
		return { ymd: _ymd, dd: _d.getDate(), dow: _d.getDay(),
		         inMonth: !pCell.classList.contains('msc_out'),
		         today: _ymd === moca.$g.date.getToday() };
	},

	/** 그 날(yyyyMMdd)의 일정 목록 — setData 로 이미 인덱싱해 둔 것을 화면 순서 그대로 돌려준다(서버 재조회 불필요).
	 * 각 항목 = setData 아이템 사본 + pos('one'|'s'|'m'|'e' — 그 날이 단일/시작/중간/종료 중 무엇인지) + ymd.
	 * 아이템에 data(원본 행)를 담아 넘겼다면 그대로 실려 오므로 목록·상세가 업무 필드를 바로 쓴다.
	 * 예) ondayclick 에서 $p.openPop({ …, data:{ ymd:day.ymd, items:comp.getDayItems(day.ymd) } }) */
	getDayItems(pYmd) {
		return ((this._schIdx || {})[pYmd] || []).map(function (pBar) {
			var _o = Object.assign({}, pBar.it);
			_o.pos = pBar.pos;
			_o.ymd = pYmd;
			return _o;
		});
	},

	/** 그 날(yyyyMMdd)의 일자메타 — setData 의 dayInfo 항목({holi,wthr,badges}) 그대로. 없으면 빈 객체.
	 * getDayItems 와 대칭 — 일자 목록 팝업이 공휴일·날씨까지 재조회 없이 함께 보여줄 때 쓴다. */
	getDayInfo(pYmd) { return (this._dayInfo || {})[pYmd] || {}; },

	/** 현재 표시 월(yyyyMM) — 초기 조회 등에 사용 예) $p.fn_loadMonth($p.get('scc_plan').getYm()) */
	getYm() { return this._ym; },

	/** 해당 월(yyyyMM)로 즉시 이동(무애니메이션) — 월이 바뀌면 onmonthchange 발화 */
	setYm(pYm) {
		var _changed = (pYm !== this._ym);
		this._ym = pYm;
		this._cal.refresh();
		this._syncTitle();
		if (_changed) this._fireMonthChange();
	},

	/** 오늘이 속한 월로 이동 — setYm 위임(월이 바뀌면 onmonthchange 발화) */
	today() { this.setYm(moca.$g.date.getToday().substring(0, 6)); },

	/** 다음 달로 애니메이션 이동 (스와이프와 동일 경로 — onmonthchange 발화) */
	next() { this._cal.next(); },

	/** 이전 달로 애니메이션 이동 (스와이프와 동일 경로 — onmonthchange 발화) */
	prev() { this._cal.prev(); },

	/** 현재 기준으로 3장 재렌더 — 일정 조회 완료 후 dayrenderer 재적용용 (이벤트 미발화) */
	refresh() { this._cal.refresh(); },

	/** 일 칸 렌더러 런타임 지정(속성 data-m-dayrenderer 보다 우선) — fn(day) → HTML. 지정 후 refresh() */
	setDayRenderer(pFn) { this._dayRenderer = pFn; },

	/** line 모드 바 배경 틴트 켜기/끄기(data-m-bartint 의 런타임 판) — 순수 CSS 라 재렌더 없이 즉시 반영. fill 모드에서는 무시 */
	setBarTint(pOn) {
		this._barTint = !!pOn;
		this.el.classList.toggle('moca_schcal_tint', this._barTint && this._barStyle === 'line');
	},

	/** 현재 배경 틴트 상태 */
	getBarTint() { return !!this._barTint; },
};

/*
 * ScheduleCalendar — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class ScheduleCalendar extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, SCHCAL_EL_FACADE);
		div._comp = this;
		this._renderSchCal();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(schCalProto)) {
	Object.defineProperty(ScheduleCalendar.prototype, _k, {
		value: schCalProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const SCHCAL_EL_FACADE = Component.buildElementFacade(ScheduleCalendar);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('scheduleCalendar', ScheduleCalendar);
