
/* 레이어 팝업 — 화면은 이 전역을 직접 부르지 않는다.
   열기는 $p.openPop(option)(또는 inputPop comp.openPop), 닫기는 팝업 화면의 $p.close([결과]).
   전역 API 를 화면에서 쓰면 "지금 열려있는 팝업" 같은 전역 상태에 의존하게 되고,
   팝업이 겹쳐 열리는 순간 남의 팝업을 조작한다. 소유권은 스코프가 갖는다. */
const popup = {
	/* 열린 순서(z-order 기록). 소유권 판별에는 쓰지 않는다 —
	   각 팝업은 자기 frame 의 _closeSelf 클로저가 자기 ctx 를 잡고 있어 스택을 뒤질 일이 없다. */
	_stack: [],

	/* id 미지정 팝업의 자동 번호 — open() 의 고유 id 폴백에 쓴다 */
	_autoId: 0,

	/* 겹친 팝업의 앞뒤(z-order) — 열 때 한 번, 비모달을 누를 때마다 한 번 올린다.
	   DOM 을 옮기지 않고 z-index 만 바꾼다(재삽입은 포커스·스크롤을 잃는다).
	   상한 3900 — 메시지박스·드롭다운 계층(6200 이상)을 넘지 않기 위해서다. */
	_z: 0,
	_nextZ() { return 3000 + Math.min(++this._z, 900); },

	/* 팝업 위치 = 오버레이 flex 중앙 + transform 이동량(dx,dy).
	   top/left 로 바꾸지 않는 이유: 중앙정렬을 유지해야 창 크기가 바뀌어도 기준이 살아 있고,
	   계단식 배치(비모달)와 드래그가 같은 한 값을 쓰게 된다. */
	_moveTo(modalEl, dx, dy) {
		var _r = modalEl.getBoundingClientRect();
		/* 화면 밖으로 내보내지 않는다 — 중앙 기준이라 좌우·상하 여유는 (뷰포트-팝업)/2 가 한계 */
		var _maxX = Math.max(0, (window.innerWidth  - _r.width)  / 2);
		var _maxY = Math.max(0, (window.innerHeight - _r.height) / 2);
		modalEl._dx = Math.max(-_maxX, Math.min(_maxX, dx));
		modalEl._dy = Math.max(-_maxY, Math.min(_maxY, dy));
		modalEl.style.transform = 'translate(' + modalEl._dx + 'px, ' + modalEl._dy + 'px)';
	},

	/* 최대화 ↔ 복원(2026-09-28) — 크기·위치는 CSS 클래스(bd_modal_maxed)가 정하고, 복원은 클래스만 떼면 원래 인라인 크기·이동량으로 돌아온다.
	   레이아웃·그리드는 창 크기 변화로 다시 재므로 resize 를 한 번 알린다 */
	_toggleMax(modalEl) {
		var on = modalEl.classList.toggle('bd_modal_maxed');
		var b = modalEl.querySelector('.bd_modal_max');
		if (b) { b.textContent = on ? '❐' : '□'; b.title = on ? '원래 크기' : '최대화'; b.setAttribute('aria-label', b.title); }
		if (!on && modalEl._dx != null) modalEl.style.transform = 'translate(' + (modalEl._dx || 0) + 'px, ' + (modalEl._dy || 0) + 'px)';
		setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 0);
	},

	/* 헤더를 잡아 팝업 이동 — 모달·비모달 모두. 포인터 이벤트라 마우스·터치·펜이 같은 코드로 처리된다. */
	_enableDrag(modalEl, headerEl) {
		var _sx = 0, _sy = 0, _bx = 0, _by = 0, _on = false;
		headerEl.classList.add('bd_modal_drag');
		headerEl.addEventListener('pointerdown', function (e) {
			if (e.button !== 0 && e.pointerType === 'mouse') return;
			if (modalEl.classList.contains('bd_modal_maxed')) return;             // 최대화 중에는 옮기지 않는다
			if (e.target.closest('button, a, input, select, textarea')) return;   // 헤더에 조작요소가 생겨도 안전
			_on = true;
			_sx = e.clientX; _sy = e.clientY;
			_bx = modalEl._dx || 0; _by = modalEl._dy || 0;
			/* 포인터 캡처 — 커서가 헤더 밖으로 나가도 move/up 을 계속 받는다.
			   캡처는 "실제 활성 포인터"에만 걸려서 합성 이벤트·이상 상태에서 던진다 → 실패해도 드래그는 진행 */
			try { headerEl.setPointerCapture(e.pointerId); } catch (ignore) {}
			headerEl.classList.add('bd_modal_dragging');
			e.preventDefault();                                                   // 드래그 중 텍스트 선택 방지
		});
		headerEl.addEventListener('pointermove', function (e) {
			if (!_on) return;
			popup._moveTo(modalEl, _bx + (e.clientX - _sx), _by + (e.clientY - _sy));
		});
		var _end = function (e) {
			if (!_on) return;
			_on = false;
			headerEl.classList.remove('bd_modal_dragging');
			try { if (headerEl.hasPointerCapture(e.pointerId)) headerEl.releasePointerCapture(e.pointerId); } catch (ignore) {}
		};
		headerEl.addEventListener('pointerup', _end);
		headerEl.addEventListener('pointercancel', _end);
	},

	/**
	 * 레이어 팝업 열기 — 화면에서는 $p.openPop(option) 으로 호출한다(openerScope 자동 전달).
	 *
	 * option = {
	 *   type     : "POPUP"          // 식별자 (현재 미사용, 예약)
	 *   modal    : "true"|"false"   // 배경 dim 처리 여부 (기본 true)
	 *   url      : "/system/demo/ui/page/XXX.html"   // 팝업 페이지 경로
	 *   title    : "팝업 제목"
	 *   titleIcon: "/vendor/moca/images/icon_file_pdf.png"   // 제목 앞 아이콘(생략 가능)
	 *                                                        // 파일 팝업은 moca.$g.fileIconSrc(name) 를 넘기면 된다
	 *   width    : "800px"          // 생략 시 860px (CSS 기본)
	 *   height   : "600px"          // 생략 시 max-height 90vh
	 *   callback : fn_callback      // 팝업이 $p.close(result) 로 닫힐 때 호출
	 *   data     : { key: value }   // 팝업 페이지에서 $p.getParameter() 로 읽음(스코프 소유 — 전역 조회 아님)
	 * }
	 * openerScope : 이 팝업을 연 화면의 스코프($p). 부모 연결·close 후 복귀의 기준이다.
	 */
	open(option, openerScope) {
		/* 여는 쪽 스코프는 호출자가 준다. 예전엔 document.activeElement 로 "추측"했는데,
		   포커스가 없는 경로(tran 콜백·타이머·프로그램 호출)에서 body 를 잡아 그 자리에서 터졌다(실측 2026-07-20). */
		var _scope = openerScope;
		/* activeElement 가 스코프(frame) 밖이면 getScope 가 터진다 — 엔진이 프로그램으로 여는 팝업
		   (moca.$g.openFileViewer 등)은 포커스 문맥이 없을 수 있다. 그땐 문서의 첫 frame 스코프로. */
		if (!_scope) { try { _scope = moca.$g.getScope(document.activeElement); } catch (e) {} }
		if (!_scope) {
			var _anyFrame = document.querySelector('div[data-m-type="frame"][data-m-scopeid]');
			_scope = (_anyFrame && mocaTop[_anyFrame.getAttribute('data-m-scopeid')]) || { scopeId: 'm$pop' };
		}
		/* ★ id 미지정이면 고유 id 를 만들어 준다 — 화면 대부분이 id 없이 연다(§15 표준 옵션에도 없음).
		   예전엔 popId 가 undefined 로 남아 overlay.id/bodyEl.id 가 전부 "undefined(_body)" 였는데,
		   팝업 하나일 땐 우연히 돌아가지만 **팝업 위에 팝업을 열면 bodyEl.id 가 충돌**해
		   두 번째 페이지가 첫 팝업 몸통에 로드되고 닫기·callback 소유가 뒤엉켰다(2026-07-29 실측 —
		   POP_MYCAL 위 POP_CALCOLOR: 색 선택이 내달력 팝업을 닫고 부모 callback 에 색 결과가 갔다). */
		var popId   = option.id || ('mocaPop_' + (++this._autoId));
		var isModal = (option.modal !== 'false' && option.modal !== false);
		/* ── 오버레이 ──
		   비모달은 클래스 하나로 처리한다(구 인라인 style 2줄 대체) — 배경을 가리지 않는 것에 더해
		   **오버레이가 클릭을 가로채지 않는다**(pointer-events:none, 팝업 박스만 auto).
		   종전엔 투명해도 화면 전체를 덮는 요소라 먼저 연 팝업·뒤 화면을 누를 수 없었다(실측). */
		var overlay       = document.createElement('div');
		overlay.id        = popId;
		overlay.className = 'bd_overlay on' + (isModal ? '' : ' bd_overlay_nomodal');
		overlay.style.zIndex = this._nextZ();

		/* ── 팝업 박스 ── */
		var modal       = document.createElement('div');
		modal.setAttribute("data-m-type","frame");
		modal.setAttribute("data-m-kind","popbox");
		modal.setAttribute("data-m-scopeId",_scope.scopeId+"$"+popId);
		modal.className = 'bd_modal';
		if (option.width)    modal.style.width     = option.width;
		if (option.height)   modal.style.height    = option.height;
		if (!option.height)  modal.style.maxHeight = '90vh';
		/* 비모달은 "겹쳐 열어도 둘 다 쓴다"가 목적이라 정중앙에 포개지 않고 계단식으로 어긋나게 둔다
		   (모달은 종전대로 정중앙 — 어차피 맨 위 하나만 쓴다). 드래그 이동량과 같은 값을 쓴다. */
		modal._dx = 0;
		modal._dy = 0;
		if (!isModal && this._stack.length) {
			var _off = (this._stack.length % 6) * 28;
			modal._dx = _off;
			modal._dy = _off;
			modal.style.transform = 'translate(' + _off + 'px, ' + _off + 'px)';
		}

		/* ── 헤더 — 타이틀 + 닫기(✕) ──
		   닫기는 팝업 페이지 푸터([닫기] → $p.close())가 담당하는 것이 원래 방침이었는데,
		   **화면이 온통 뷰어인 팝업**(문서 뷰어)에서는 그 푸터가 곧 군더더기가 된다 — 뷰어 툴바에
		   이미 배율·내려받기가 있어서 팝업 줄이 통째로 중복이었다(폰 실측 지적, 2026-08-27).
		   그래서 모달 자신이 닫기를 갖는다. 푸터 [닫기] 가 있는 기존 팝업과 겹쳐도 무해하고
		   (모달 우상단 ✕ 는 보편 관례다), 필요하면 option.closeBtn:false 로 끌 수 있다. */
		var headerEl       = document.createElement('div');
		headerEl.className = 'bd_modal_header';
		headerEl.innerHTML =
			/* 제목 아이콘은 엔진이 <img> 를 만든다 — 화면이 마크업을 조립해 넘기지 않게(주소만 받아 escape).
			   아이콘이 있으면 CSS 가 제목 앞의 색막대(::before)를 감춘다 — 표식이 둘이면 지저분하다. */
			'<div class="bd_modal_title">'
			+ (option.titleIcon ? '<img class="moca_pop_title_icon" src="' + moca.$g.escapeAttr(option.titleIcon) + '" alt="">' : '')
			+ moca.$g.sanitizeHtml(option.title || '') + '</div>'   // §66
			/* 우측 도구 — 최대화 □(2026-09-28) + 닫기 ✕. 로그·뷰어처럼 내용이 긴 팝업을 크게 보려는 요구 — option.maxBtn:false 로 끈다 */
			+ '<div class="bd_modal_tools">'
			+ (option.maxBtn === false ? '' : '<button type="button" class="bd_modal_max" title="최대화" aria-label="최대화">□</button>')
			+ (option.closeBtn === false ? ''
			   : '<button type="button" class="bd_modal_close" title="닫기" aria-label="닫기">✕</button>')
			+ '</div>';

		/* ── 바디 (frame.load 의 대상 컨테이너) ── */
		var bodyEl       = document.createElement('div');
		bodyEl.className = 'bd_modal_body moca_popup_body';
		bodyEl.id        = popId + '_body';
		bodyEl.setAttribute("data-m-type","frame");
		bodyEl.setAttribute("data-m-kind","popbody");
		bodyEl.setAttribute("data-m-scopeId",bodyEl.id);
				
		bodyEl.innerHTML = '<div class="moca_popup_loading"><span></span>로딩 중...</div>';

		modal.appendChild(headerEl);
		modal.appendChild(bodyEl);
		overlay.appendChild(modal);
		document.body.appendChild(overlay);

		/* 헤더를 잡아 옮긴다 — 모달·비모달 공통(팝업이 가린 화면을 잠깐 보고 싶을 때가 있다) */
		this._enableDrag(modal, headerEl);

		/* 비모달은 겹친 채로 둘 다 쓰기 때문에 "지금 만지는 팝업"이 앞으로 와야 한다 —
		   누를 때마다 z-index 만 올린다(캡처 단계라 팝업 안 입력·버튼 동작을 방해하지 않는다).
		   ★ mousedown 이 아니라 pointerdown 이다 — 헤더 드래그가 pointerdown 에서 preventDefault 를 부르면
		   호환 mousedown 이 아예 발생하지 않아, 정작 헤더(=사용자가 팝업을 고르는 자리)를 눌렀을 때 안 올라왔다(실측). */
		if (!isModal) {
			modal.addEventListener('pointerdown', function () { overlay.style.zIndex = popup._nextZ(); }, true);
		}

		/* ── 스택 등록 ── */
		var ctx = { id: popId, option: option, overlay: overlay };
		this._stack.push(ctx);

		/* ── 이 팝업의 "닫기" 를 프레임에 심는다 — $p.close() 가 이걸 호출한다(core 는 popup 을 모른다).
		   ctx 를 클로저로 잡으므로 팝업이 몇 개 겹쳐 열려도 각자 자기 것만 닫는다(전역 current 불필요). ── */
		bodyEl._closeSelf = function(result) {
			popup._closeById(ctx.id);
			/* 결과가 있을 때만 확정으로 보고 callback 발화 — 인자 없는 close() 는 취소다 */
			if (ctx.option.callback && result !== undefined) ctx.option.callback(result);
		};

		/* 헤더 ✕ — 화면의 $p.close() 와 같은 길(취소 close)로 보낸다.
		   _closeSelf 가 위에서 만들어진 뒤에 붙인다(헤더 생성 시점엔 아직 없다). */
		var closeBtnEl = headerEl.querySelector('.bd_modal_close');
		if (closeBtnEl) closeBtnEl.addEventListener('click', function () { bodyEl._closeSelf(); });

		/* 최대화 □ — 누르거나 헤더를 더블클릭하면 창 가득 ↔ 원래 크기·위치 */
		var maxBtnEl = headerEl.querySelector('.bd_modal_max');
		if (maxBtnEl) {
			maxBtnEl.addEventListener('click', function () { popup._toggleMax(modal); });
			headerEl.addEventListener('dblclick', function (e) { if (!e.target.closest('button, a, input, select, textarea')) popup._toggleMax(modal); });
		}

		/* ── 콘텐츠 로드 & MOCA 컴포넌트 초기화 ──
		   기본은 화면 URL(frame.load). ★ option.html 이 있으면 **화면 파일 없이** 그 마크업을
		   바로 몸통에 넣고 컴포넌트만 초기화한다 — 엔진이 만드는 범용 팝업(문서 뷰어 등)은
		   프로젝트 소속 화면 HTML 을 가질 수 없어서다(2026-08-27, moca.$g.openFileViewer).
		   이 경로는 화면 스코프($p)를 만들지 않으므로 **스코프 비의존 컴포넌트만** 넣는다. */
		bodyEl.parentScope = _scope;
		/* 화면 설명(.panel_hint)은 팝업 몸통에 펼치지 않는다 — 머리줄 「도움말」 단추를 눌러야 보인다(업무 화면 제목줄 ⓘ 와 같은 표준, 2026-10-19 지시
		   「설명글은 화면에 그냥 나열하지 않는다. 반드시 도움말 버튼을 클릭하면 오픈되는 팝업 속에」). 클래스는 로드 전에 단다 —
		   레이아웃이 설명만 든 칸을 처음부터 빈 칸으로 회수하게(layout.js 빈 칸 회수가 .page_hint_in_help 를 본다) */
		if (!option._helpView) bodyEl.classList.add('page_hint_in_help');   // 도움말 팝업 자신은 설명을 보여야 한다
		if (option.html != null) {
			bodyEl.setAttribute('data-m-scopeId', _scope.scopeId);   // 자식 컴포넌트가 물려받을 스코프 = 연 화면
			bodyEl.innerHTML = option.html;
			frame._initComponents(bodyEl);
			if (!option._helpView) popup._helpBtn(headerEl, bodyEl, _scope);
			return;
		}
		/* option.data 는 frame.load 의 param 통로로 넘긴다 → 팝업 화면에서 $p.getParameter() 로 읽는다.
		   (전역 popup.current 를 보는 방식은 팝업이 겹쳐 열리면 남의 data 를 읽게 되므로 폐기) */
		Promise.resolve(frame.load(bodyEl.id, option.url, option.data))
			.then(function () { popup._helpBtn(headerEl, bodyEl, _scope); })
			.catch(function () { /* 로드 실패는 frame.load 가 알린다 */ });
	},

	/* 머리줄 「도움말」 단추 — 몸통에 .panel_hint 가 있을 때만 붙는다. 누르면 그 설명들을 작은 팝업으로 보인다.
	   설명은 누를 때 읽는다(화면이 onpageload 에서 설명을 고쳐도 그대로 따라간다) */
	_helpBtn(headerEl, bodyEl, scope) {
		var hints = function () { return Array.prototype.filter.call(bodyEl.querySelectorAll('.panel_hint'), function (h) { return h.textContent.trim(); }); };
		if (!hints().length || headerEl.querySelector('.bd_modal_help')) return;   // 비어 있는 설명 상자만 있으면 단추를 달지 않는다
		var tools = headerEl.querySelector('.bd_modal_tools');
		if (!tools) return;
		var b = document.createElement('button');
		b.type = 'button'; b.className = 'bd_modal_help'; b.title = '도움말'; b.setAttribute('aria-label', '도움말');
		tools.insertBefore(b, tools.firstChild);
		b.addEventListener('click', function () {
			var html = hints().map(function (h) {
				return '<div class="panel_hint">' + moca.$g.sanitizeHtml(h.innerHTML) + '</div>';
			}).join('');
			popup.open({ title: '도움말', width: 560, maxBtn: false, _helpView: true, html: '<div class="bd_modal_help_body">' + html + '</div>' }, scope);
		});
	},

	/* 내부 — DOM 철거 + 스택 제거. 결과 전달·callback 발화는 _closeSelf 가 맡는다.
	   화면에서 직접 부르지 않는다($p.close() 사용). */
	_closeById(popId) {
		var idx = this._stack.findIndex(function(p) { return p.id === popId; });
		if (idx === -1) return;
		var item = this._stack.splice(idx, 1)[0];
		item.overlay.remove();
	}
};
