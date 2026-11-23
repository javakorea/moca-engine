/*
 * ckeditor — CKEditor(리치 텍스트 에디터)를 감싼 MOCA 컴포넌트
 * --------------------------------------------------------------------------
 * 위치: vendor/moca/plugins/ — 써드파티 솔루션 래퍼 컴포넌트는 엔진 코어(js/)와 분리해
 *       plugins/ 에 둔다. 로드는 frame._componentSrc 가 벤더 본체 → 래퍼 순으로 지연 로드.
 * --------------------------------------------------------------------------
 * <div data-m-type="ckeditor" id="fldCont" name="fldCont" style="width:100%;"></div>
 *
 * - 종전 화면마다 복붙하던 CKEditor 초기화(lazy replace + instanceReady 대기 + 유일ID 채번 +
 *   다크테마 훅) 로직($p.fn_getCk 류)을 이 컴포넌트 하나로 통합한다. 화면은 $p.get('fldCont')
 *   로 setValue/getValue/setReadOnly 만 쓰면 된다.
 *
 * - 게으른 초기화(lazy) : CKEDITOR 인스턴스는 실제로 값을 넣거나(setValue 비어있지 않은 값)
 *   getEditor/onReady 로 명시 요청할 때 최초 1회 생성한다. 모바일 상세 오버레이처럼 처음엔
 *   숨겨져 있는 곳에서 불필요하게 미리 생성하지 않도록 — setReadOnly/빈 setValue 는 상태만
 *   저장하고 인스턴스를 만들지 않는다(생성 시 instanceReady 에서 저장된 상태를 반영).
 *   ★ 생성 요청 시점에 컨테이너가 숨김(display:none)이면 보일 때까지 생성을 미룬다
 *   (_ensureEditor 의 IntersectionObserver) — 숨김 상태 replace 는 iframe 이 빈 채로
 *   초기화돼 본문이 안 보이는 CKEditor4 고질이 있다(모바일 상세 "본문 종종 안 나옴" 실사고).
 *
 * - form 편입(duck-typing) : getValue/setValue/setReadOnly 를 제공하므로 상위 form 의
 *   setReadOnly/setStatus(R/U/C)·reset 이 타입분기 없이 이 컴포넌트를 함께 제어한다(PART C §15).
 *   단, data-m-ref 는 주지 않는다 — 리치 본문은 목록(그리드)에 없는 "그리드 밖 데이터"라
 *   refgrid 자동채움 대상이 아니고, 값은 화면이 상세조회 후 setValue 로 직접 넣는다(§19).
 *
 * 속성: data-m-readonly("true" 면 읽기전용으로 시작, 기본 false)
 *       data-m-toolbar(툴바 프리셋 강제 지정. 미지정 시 PC='Default' / 모바일='Mobile')
 * 메서드: setValue(html)/getValue(), setReadOnly(bool),
 *         getEditor(cb)/onReady(cb)(인스턴스 준비 후 cb(editor) — 종전 fn_getCk 대체),
 *         getEditorObj()(현재 CKEDITOR 인스턴스, 미생성이면 null)
 */
const ckeditorProto = {

	_renderCkeditor() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		this._ck         = null;   // CKEDITOR 인스턴스 (lazy)
		this._ready      = false;  // instanceReady 완료 여부
		this._pending    = '';     // 준비 전 setValue 로 들어온 값 (준비 시 반영)
		this._readonly   = moca.$g.nul(o.getAttribute('data-m-readonly')) === 'true';
		this._cbs        = [];     // 준비 전 getEditor/onReady 콜백 대기열
		this._createWait = null;   // 숨김 상태 생성 대기(IntersectionObserver — 보이면 생성)

		// CKEDITOR.replace 대상 — 패널별 유일 ID(같은 화면이 MDI/탭에 여러 번 열려도 충돌 방지).
		// 컴포넌트 div 의 id(fldCont)는 $p.get/_comp 조회용이라 그대로 두고, 내부 textarea 를 대체한다.
		var _scopeId = moca.$g.nul(o.getAttribute('data-m-scopeId'));
		this._ckId   = (_scopeId || o.id || 'mcke') + '_' + (o.id || 'cke') + '_cke';
		o.innerHTML  = '<textarea id="' + this._ckId + '" style="width:100%;"></textarea>';
	},

	/* CKEDITOR 인스턴스 최초 생성 요청 (멱등 — 이미 있거나 대기 중이면 무시)
	   ★ 숨김 상태(display:none — 모바일 상세 pop 이 닫혀 있을 때 등)면 즉시 만들지 않고
	   보일 때까지 미룬다(IntersectionObserver). CKEDITOR.replace 를 숨김 컨테이너에서 실행하면
	   wysiwyg iframe 이 빈 채로 초기화돼 이후 보여도 본문이 안 나오는 CKEditor4 고질이 있다 —
	   실사고: 좁은 창/패널에서 autoselectfirst(PC 판정)가 pop 숨김 상태로 상세를 채우면서
	   에디터가 숨김 생성 → 행을 눌러 상세를 열면 본문이 "종종" 비어 보였다(2026-08-11).
	   값/읽기전용은 _pending/_readonly 가 들고 있다가 생성 시 instanceReady 에서 반영된다. */
	_ensureEditor() {
		if (this._ck || this._createWait) return;
		if (typeof CKEDITOR === 'undefined') {
			console.error('[ckeditor] CKEDITOR 미로드 — 벤더 스크립트 로드 순서 확인');
			return;
		}
		if (this.el.getClientRects().length === 0 && 'IntersectionObserver' in window) {
			var self = this;
			this._createWait = new IntersectionObserver(function (ents) {
				if (!ents.some(function (en) { return en.isIntersecting; })) return;
				self._createWait.disconnect(); self._createWait = null;
				self._createEditor();
			});
			this._createWait.observe(this.el);
			return;
		}
		this._createEditor();
	},

	/* 실제 생성 — _ensureEditor(가시성 판단)를 통해서만 호출된다 */
	_createEditor() {
		if (this._ck) return;
		// 다크테마/versionCheck/auto-inline 차단 훅 설치(멱등) — textarea.js §31 에 정의
		if (window.mocaHookCkeReady) window.mocaHookCkeReady();

		if (CKEDITOR.instances[this._ckId]) CKEDITOR.instances[this._ckId].destroy(true);

		var _toolbar = moca.$g.nul(this.el.getAttribute('data-m-toolbar'))
			|| (moca.$g.isMobileView(this.el) ? 'Mobile' : 'Default');   /* 폭 판정은 isMobileView — 모니터 크기(getDevice)로 고르면 좁은 창·MDI 분할 칸에서 PC 툴바가 두 줄로 감겼다(2026-09-29) */

		var self = this;
		var _cfg = {
			language    : 'ko',
			versionCheck: false,
			toolbar     : _toolbar,
			contentsCss : [
				mconfig.vendorHome + '/ckeditor_4.22.1_standard/ckeditor/contents.css',
				mconfig.mocaHome + '/css/ckeditor-theme.css'
			]
		};
		/* 보기 전용 프리셋 — 받은 메일·게시글 본문처럼 남이 쓴 HTML 을 **격리해서** 보여 줄 때(2026-09-29 ERP 웹메일 보기).
		   에디터 iframe 이 화면 CSS 와 본문 CSS 를 서로 섞지 않고, CKEditor 내용 필터가 script 를 걷어낸다.
		   툴바·하단 경로·크기 조절을 없애고 항상 읽기 전용이다 */
		/* ★ removePlugins:'toolbar' 는 안 먹는다 — 다른 버튼 플러그인이 toolbar 를 요구해 CKEditor 가 도로 싣는다(실측: 툴바 두 줄 75px 그대로).
		   그래서 빈 툴바를 주고, 틀(container)에 moca_cke_view 를 달아 moca.css 가 윗단·아랫단을 숨긴다 */
		var _view = _toolbar === 'View';
		/* "Text" = 글자 전용 — 되돌리기·다시하기·[최대화]만(2026-10-14). config.js 의 toolbar_X 로 두지 않고 여기서 배열로 준다 —
		   config.js 는 브라우저가 오래 캐시해 새 프리셋 이름을 몰라 전체 툴바로 떨어졌다(실측). View 와 같은 방식 */
		if (_toolbar === 'Text') _cfg.toolbar = [['Undo', 'Redo'], ['Maximize']];
		/* ★ 버튼이 적은 툴바(Mobile 등)도 허용 내용은 Default 와 같게 둔다(2026-10-20).
		   CKEditor 내용 필터는 툴바에 버튼이 있는 기능만 허용해서, Mobile 툴바로 열면 그림·표·구분선·글자색·정렬을 **조용히 지운다**.
		   좁은 창·MDI 분할 칸도 isMobileView 라 Mobile 이 된다 — 실제로 분할 칸의 ERP 서명관리에서 명함 그림이 사라져 빈 서명으로 보였고,
		   그대로 저장했으면 서명이 지워졌다. 폰에서 그림 든 게시글을 고쳐 저장해도 같은 일이 난다. Text(글자 전용)·View(보기)는 대상이 아니다 */
		if (_toolbar !== 'Default' && _toolbar !== 'Text' && !_view) {
			_cfg.extraAllowedContent = 'img[alt,!src,width,height,border,hspace,vspace]{*}(*); hr;'
				+ ' table[align,border,cellpadding,cellspacing,summary,width]{*}(*); caption; thead; tbody; tfoot;'
				+ ' tr{*}(*); th[colspan,rowspan,scope]{*}(*); td[colspan,rowspan]{*}(*); col[span,width]{*}; colgroup[span,width]{*};'
				+ ' h1; h2; h3; pre; blockquote; u; s; span{*}(*); p{*}(*); div{*}(*)';
		}
		if (_view) {
			_cfg.toolbar        = [];
			_cfg.removePlugins  = 'elementspath';
			_cfg.resize_enabled = false;
			this._readonly = true;
		}
		this._ck = CKEDITOR.replace(this._ckId, _cfg);
		if (_view) this._ck.on('uiReady', function () { try { self._ck.container.addClass('moca_cke_view'); } catch (e) {} });
		/* 본문 글자 확대·축소(2026-10-16 「상세 글자 확대보기」) — 툴바에 [가− 100% 가+]. 본문 iframe 의 body 에 zoom 을 걸어
		   글자·표·그림이 함께 커진다(저장되는 HTML 은 그대로). 배율은 화면별·편집기별로 기억하고, setData 로 문서가 새로 만들어져도(contentDom) 다시 건다.
		   data-m-zoom="false" 면 붙이지 않는다. 툴바가 없는 보기 전용(View)은 대상이 아니다 */
		var _zoomOn = !_view && moca.$g.nul(this.el.getAttribute('data-m-zoom')) !== 'false';
		if (_zoomOn) {
			var ZOOMS = [80, 90, 100, 110, 125, 150, 175, 200];
			var _zKey = 'moca.ckzoom.' + location.pathname + '#' + (this.el.id || '').replace(/^m\$\d+_/, '');
			var _z = 100;
			try { _z = parseInt(localStorage.getItem(_zKey), 10) || 100; } catch (e) { /* 저장소 차단 */ }
			var _applyZoom = function () {
				try { var _b = self._ck.document && self._ck.document.getBody(); if (_b) _b.setStyle('zoom', String(_z / 100)); } catch (e) {}
				var _l = self._zoomLabel; if (_l) _l.textContent = _z + '%';
			};
			var _setZoom = function (n) {
				_z = n; _applyZoom();
				try { localStorage.setItem(_zKey, String(_z)); } catch (e) {}
			};
			this._ck.on('contentDom', _applyZoom);
			this._ck.on('uiReady', function () {
				try {
					var _top = self._ck.ui.space('top');
					if (!_top) return;
					var _box = document.createElement('span');
					_box.className = 'moca_cke_zoom';
					_box.title = '본문 글자 확대·축소(저장되는 내용은 바뀌지 않는다) — 가운데 숫자를 누르면 100%';
					var mk = function (txt, fn, cls) {
						var b = document.createElement('button'); b.type = 'button'; b.className = cls || ''; b.textContent = txt;
						b.addEventListener('mousedown', function (e) { e.preventDefault(); });   // 편집기 선택(커서)을 잃지 않게
						b.addEventListener('click', function (e) { e.preventDefault(); fn(); });
						_box.appendChild(b); return b;
					};
					mk('가−', function () { var i = ZOOMS.indexOf(_z); _setZoom(ZOOMS[Math.max(0, (i < 0 ? 2 : i) - 1)]); }, 'zo');
					self._zoomLabel = mk(_z + '%', function () { _setZoom(100); }, 'zp');
					mk('가+', function () { var i = ZOOMS.indexOf(_z); _setZoom(ZOOMS[Math.min(ZOOMS.length - 1, (i < 0 ? 2 : i) + 1)]); }, 'zi');
					_top.$.appendChild(_box);
				} catch (e) { /* 툴바 구조가 다르면 조용히 생략 */ }
			});
		}
		this._ck.once('instanceReady', function () {
			self._ready = true;
			try { self._ck.setData(self._pending || ''); } catch (e) {}
			try { self._ck.setReadOnly(self._readonly);   } catch (e) {}
			var _cbs = self._cbs; self._cbs = [];
			_cbs.forEach(function (fn) { try { fn(self._ck); } catch (e) {} });
		});
	},

	/** CKEDITOR 인스턴스를 준비 후 콜백으로 넘긴다(종전 $p.fn_getCk 대체). 미생성이면 생성. */
	getEditor(cb) {
		this._ensureEditor();
		if (this._ready && this._ck) { if (cb) cb(this._ck); }
		else if (cb) this._cbs.push(cb);
	},
	/** getEditor 별칭 */
	onReady(cb) { this.getEditor(cb); },

	/** 현재 CKEDITOR 인스턴스 반환(아직 생성 전이면 null) */
	getEditorObj() { return this._ck; },

	/** 본문 HTML 반환 — 준비 전이면 대기 중인 값 */
	getValue() {
		return (this._ready && this._ck) ? this._ck.getData() : (this._pending || '');
	},

	/* 본문 HTML 설정. 빈 값이면 상태만 저장(인스턴스 미생성) — 값이 있으면 게으른 생성 트리거.
	   준비 전이면 _pending 에 담아 두고 instanceReady 에서 최종값을 반영(중간값은 자동 무시). */
	setValue(_value) {
		_value = _value != null ? String(_value) : '';
		this._pending = _value;
		if (this._ck && this._ready) {
			this._ck.setData(_value);
		} else if (_value !== '') {
			/* 숨김 대기 중에 보이는 상태가 됐으면(옵저버 발화 전 호출 경합) 즉시 생성으로 전환 */
			if (this._createWait && this.el.getClientRects().length > 0) {
				this._createWait.disconnect(); this._createWait = null;
				this._createEditor();
			} else {
				this._ensureEditor();
			}
		}
	},

	/* form 일괄 setReadOnly(§15 duck-typing) 편입 — 상태만 저장/반영하고 인스턴스는 만들지 않는다
	   (숨겨진 상세에서 불필요 생성 방지). 인스턴스 생성 시 instanceReady 에서 _readonly 를 적용. */
	setReadOnly(_bool) {
		this._readonly = (_bool === true || _bool === 'true');
		if (this._ck && this._ready) this._ck.setReadOnly(this._readonly);
	},

	/* form.reset 등에서 값 비우기 위임 대비 별칭(있으면 자연스럽게 동작) */
	setData(_value) { this.setValue(_value); },
	getData()       { return this.getValue(); },
};

/*
 * Ckeditor — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Ckeditor extends Component {
	constructor(div) {
		super(div);                                        // this.el = div, el._comp = this, 등록
		Object.setPrototypeOf(div, CKEDITOR_EL_FACADE);    // 엘리먼트 직접 호출 → 인스턴스 위임(공유 facade)
		div._comp = this;
		this._renderCkeditor();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(ckeditorProto)) {
	Object.defineProperty(Ckeditor.prototype, _k, {
		value: ckeditorProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const CKEDITOR_EL_FACADE = Component.buildElementFacade(Ckeditor);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('ckeditor', Ckeditor);
