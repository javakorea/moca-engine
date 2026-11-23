/*
 * floatingButton — 화면 위에 떠 있는 원형/알약형 액션 버튼(FAB) 컴포넌트
 * --------------------------------------------------------------------------
 * <div data-m-type="floatingButton" id="fab_new" data-m-label="신규"
 *      data-m-icon="plus" data-m-onclick="$p.fn_new"></div>
 *
 * - 화면 어디서나 떠 있는 액션 버튼. 기본 위치는 우하단(fixed), data-m-position 으로 4모서리 지정.
 * - 라벨(data-m-label)을 주면 아이콘 옆에 텍스트가 붙는 확장형(알약)이 되고,
 *   생략하면 아이콘만 있는 원형이 된다(라벨은 aria-label 로도 들어간다).
 * - 아이콘(data-m-icon): 내장 'plus'(기본) / 이미지 경로('/' 나 '.' 포함 시 <img> —
 *   예: '/vendor/moca/images/icon_calendar.svg') / 그 외 글리프 텍스트(이모지 등).
 *   경로 아이콘에 data-m-iconmode="mask" 를 주면 <img> 대신 CSS mask 로 currentColor 를
 *   채워 그린다 — 파일 아이콘도 색(테마·상태)을 자동 추종(엔진 아이콘 관례와 동일).
 * - 색: data-m-bgcolor(배경)/data-m-color(아이콘·글자) — CSS 색상값 아무거나. 기본은 테마 변수
 *   (--c-primary/--c-bg)라 테마 3종 자동 추종. 화면 고유색을 줄 때만 지정한다.
 * - 클릭: data-m-onclick="$p.fn_xxx" → fn(comp) 호출(moca.$g.resolveFn 해석).
 *
 * ── 드래그 이동(기본 켜짐, data-m-draggable="false" 로 끔) ────────────────────
 *   꾹 누르면(350ms) 드래그 모드로 전환돼 버튼을 자유롭게 옮길 수 있다(마우스·터치 공통,
 *   Pointer Events). 짧은 탭/클릭은 그대로 onclick. 누른 채 8px 이상 움직이면 드래그 의도가
 *   아니라고 보고(스크롤 등) 대기를 취소한다. 드래그로 이동한 직후의 click 은 캡처 단계에서
 *   차단해 onclick 오발화를 막는다. 이동 위치는 뷰포트(fixed)/offsetParent(absolute) 안으로
 *   클램프하며, 화면이 살아 있는 동안만 유지된다(영속화 없음 — frame 재로드 시 원위치).
 *
 * ── buttonGroup 연계(자동) ─────────────────────────────────────────────────
 *   buttonGroup 이 모바일 신규 FAB(§16)를 만들 때 이 컴포넌트를 생성한다(class 에
 *   moca_btg_fab 를 더해 "모바일 컨텍스트에서만 표시" CSS 게이트를 얹는 것만 다르다).
 *   화면이 직접 선언한 floatingButton 은 PC/모바일 어디서나 보인다.
 *
 * 속성: data-m-label / data-m-icon / data-m-iconmode("img" 기본 | "mask") /
 *       data-m-bgcolor / data-m-color /
 *       data-m-position("rb" 기본 | "lb" | "rt" | "lt") / data-m-draggable / data-m-onclick
 * 메서드: show() / hide()
 */
const floatingButtonProto = {

	_renderFloatingButton () {
		var el = this.el;
		el.classList.add('moca_fab');
		el.setAttribute('role', 'button');
		el.setAttribute('tabindex', '0');

		var _label = moca.$g.nul(el.getAttribute('data-m-label'));
		var _icon  = moca.$g.nul(el.getAttribute('data-m-icon')) || 'plus';
		var _bg    = moca.$g.nul(el.getAttribute('data-m-bgcolor'));
		var _fg    = moca.$g.nul(el.getAttribute('data-m-color'));

		/* 아이콘 — 3형태 해석:
		   ① 내장 'plus' = 인라인 SVG(stroke currentColor 라 data-m-color 를 따라간다)
		   ② 경로('/' 또는 '.' 포함) = <img> 이미지(엔진 아이콘이든 프로젝트 아이콘이든 경로를 그대로 적는다)
		   ③ 그 외 문자열 = 글리프 텍스트로 그대로 출력(이모지 '✏️'·'＋' 등)
		   ② 의 <img> 는 파일 원색으로 그려진다 — data-m-color 를 안 따른다.
		   색 추종이 필요한 파일 아이콘은 data-m-iconmode="mask" — CSS mask 로 currentColor 를 채운다. */
		var _iconHtml;
		if (_icon === 'plus') {
			_iconHtml =
				'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' +
				'<line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' +
				'<line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' +
				'</svg>';
		} else if (_icon.indexOf('/') >= 0 || _icon.indexOf('.') >= 0) {
			if (moca.$g.nul(el.getAttribute('data-m-iconmode')) === 'mask') {
				_iconHtml = '<span class="moca_fab_icon_mask" style="--m-fab-icon:url(\'' + moca.$g.escapeAttr(_icon) + '\')"></span>';
			} else {
				_iconHtml = '<img class="moca_fab_icon_img" src="' + moca.$g.escapeAttr(_icon) + '" alt="">';
			}
		} else {
			_iconHtml = '<span class="moca_fab_icon_txt">' + moca.$g.sanitizeHtml(_icon) + '</span>';
		}
		el.innerHTML = '<span class="moca_fab_icon">' + _iconHtml + '</span>'
			+ (_label ? '<span class="moca_fab_label">' + moca.$g.sanitizeHtml(_label) + '</span>' : '');
		if (_label) el.classList.add('moca_fab_ext');           // 라벨 있으면 알약형
		/* 접근성 이름 — 라벨이 있으면 그것, 없으면 마크업이 직접 준 aria-label 존중(덮어쓰지 않음), 둘 다 없을 때만 폴백 */
		if (_label) el.setAttribute('aria-label', _label);
		else if (!moca.$g.nul(el.getAttribute('aria-label'))) el.setAttribute('aria-label', 'action');

		if (_bg) el.style.background = _bg;
		if (_fg) el.style.color = _fg;

		/* 위치 — 기본 우하단(rb, CSS). 나머지 3모서리는 인라인으로 뒤집는다. */
		var _pos = moca.$g.nul(el.getAttribute('data-m-position'));
		if (_pos === 'lb') { el.style.left = '18px'; el.style.right = 'auto'; }
		else if (_pos === 'rt') { el.style.top = '18px'; el.style.bottom = 'auto'; }
		else if (_pos === 'lt') { el.style.left = '18px'; el.style.right = 'auto'; el.style.top = '18px'; el.style.bottom = 'auto'; }

		/* 클릭 — 화면 함수 호출. buttonGroup 처럼 프로그램 생성이면 attr 없이 addEventListener 로 건다. */
		var _self = this;
		el.addEventListener('click', function () {
			var _fnName = moca.$g.nul(el.getAttribute('data-m-onclick'));
			if (!_fnName) return;
			var _fn = moca.$g.resolveFn(_fnName);
			if (typeof _fn === 'function') _fn(_self);
		});
		el.addEventListener('keydown', function (e) {           // 접근성 — 버튼 관례(Enter/Space)
			if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
		});

		this._bindDrag();
	},

	/* ============================================================
	   꾹 눌러 드래그 이동 — Pointer Events (마우스·터치 공통)
	   파일 상단 "드래그 이동" 주석 참고. touch-action:none 은 CSS(.moca_fab).
	   ============================================================ */
	_bindDrag () {
		if (this.el.getAttribute('data-m-draggable') === 'false') return;
		var el = this.el, _self = this;
		var _timer = null, _sx = 0, _sy = 0, _dragging = false, _moved = false;

		el.addEventListener('pointerdown', function (e) {
			if (!e.isPrimary) return;
			_sx = e.clientX; _sy = e.clientY; _moved = false;
			_timer = setTimeout(function () {
				_dragging = true;
				el.classList.add('moca_fab_dragging');
				try { el.setPointerCapture(e.pointerId); } catch (err) {}
			}, 350);
		});
		el.addEventListener('pointermove', function (e) {
			if (!_dragging) {
				/* 대기 중 8px 이상 이동 = 드래그 의도 아님(스크롤/스침) — 길게누름 취소 */
				if (_timer && (Math.abs(e.clientX - _sx) > 8 || Math.abs(e.clientY - _sy) > 8)) {
					clearTimeout(_timer); _timer = null;
				}
				return;
			}
			_moved = true;
			_self._moveTo(e.clientX, e.clientY);
		});
		var _end = function () {
			if (_timer) { clearTimeout(_timer); _timer = null; }
			if (_dragging) { _dragging = false; el.classList.remove('moca_fab_dragging'); }
		};
		el.addEventListener('pointerup', _end);
		el.addEventListener('pointercancel', _end);
		/* 드래그로 이동했으면 이어지는 click 무시(캡처 — 다른 리스너보다 먼저) */
		el.addEventListener('click', function (e) {
			if (!_moved) return;
			_moved = false;
			e.preventDefault();
			e.stopImmediatePropagation();
		}, true);
		/* 모바일 길게누름 컨텍스트메뉴 차단(드래그와 충돌) */
		el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
	},

	/* 포인터 좌표를 버튼 중심으로 — fixed 는 뷰포트, absolute 는 offsetParent 기준 클램프 */
	_moveTo (_cx, _cy) {
		var el = this.el;
		var r  = el.getBoundingClientRect();
		var x  = _cx - r.width / 2, y = _cy - r.height / 2;
		if (getComputedStyle(el).position === 'absolute' && el.offsetParent) {
			var pr = el.offsetParent.getBoundingClientRect();
			x = Math.max(0, Math.min(x - pr.left, el.offsetParent.clientWidth  - r.width));
			y = Math.max(0, Math.min(y - pr.top,  el.offsetParent.clientHeight - r.height));
		} else {
			x = Math.max(0, Math.min(x, window.innerWidth  - r.width));
			y = Math.max(0, Math.min(y, window.innerHeight - r.height));
		}
		el.style.left = x + 'px'; el.style.top = y + 'px';
		el.style.right = 'auto';  el.style.bottom = 'auto';
	},

	/** 표시 — 인라인 display 제거(표시 여부는 CSS/기본으로 복귀) */
	show () { this.el.style.display = ''; },
	/** 숨김 */
	hide () { this.el.style.display = 'none'; },
};

/*
 * FloatingButton — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 * 메서드 본문은 floatingButtonProto 에 두고 프로토타입에 1벌 부착(ButtonGroup 과 동일 패턴).
 */
class FloatingButton extends Component {
	constructor(div) {
		super(div);          // this.el = div, el._comp = this, 등록
		div._comp = this;
		this._renderFloatingButton();
	}
}

for (const _k of Object.keys(floatingButtonProto)) {
	Object.defineProperty(FloatingButton.prototype, _k, {
		value: floatingButtonProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('floatingButton', FloatingButton);
