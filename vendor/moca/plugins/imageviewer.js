/*
 * imageviewer — Viewer.js(fengyuanchen, MIT)를 감싼 MOCA 컴포넌트
 * --------------------------------------------------------------------------
 * 위치: vendor/moca/plugins/ — 써드파티 솔루션 래퍼는 엔진 코어(js/)와 분리해 여기 둔다(§26-2).
 * 벤더 본체: vendor/viewerjs_1.12.0/ (UMD 빌드 + CSS)
 * --------------------------------------------------------------------------
 * <div data-m-type="imageviewer" id="imv_main" data-m-src="/a.jpg,/b.jpg"></div>
 *
 * - 두 가지 모드
 *     inline(기본) : 뷰어가 그 칸을 그대로 채운다(레이아웃 pane 하나 = 뷰어). 업무화면의
 *                    도면·스캔 확인용. 툴바(확대·축소·회전·반전·원본·슬라이드쇼)가 바로 보인다.
 *     modal        : 썸네일 격자를 보여주고, 클릭하면 전체화면 오버레이로 크게 본다(첨부목록형).
 *
 * - 값(value) = **이미지 목록**이다. setValue 로 배열을 주면 그때마다 뷰어를 다시 만든다.
 *     문자열 'a.jpg,b.jpg' · 배열 ['a.jpg', …] · 객체배열 [{url:'a.jpg', name:'도면'}, …] 모두 받는다.
 *
 * - 제품 API 가 필요하면 getViewer(cb)/getViewerObj() 로 Viewer 인스턴스를 받는다
 *   (echart.getChart · pdfviewer.getDocument 와 같은 관례).
 *
 * 속성: data-m-src(쉼표구분 URL 목록) · data-m-name(내려받기 파일명 — openFileViewer 가 자동 전달) · data-m-mode(inline 기본 | modal) · data-m-index(시작 이미지, 0부터)
 *       data-m-toolbar/navbar/title(기본 true) · data-m-loop(기본 true) · data-m-keyboard(기본 true)
 * 이벤트: data-m-onviewed(이미지 표시 완료: fn(comp, index)) · data-m-onshow/onhide(모달 열림·닫힘: fn(comp))
 *         data-m-onzoomed(배율 변경: fn(comp, ratio)) · data-m-onrotated(회전: fn(comp, deg))
 * 메서드: setValue(list)/getValue(), add(list), clear()
 *         show([index])/hide(), view(index)/next()/prev()/getIndex()/getCount()
 *         zoom(ratio)/zoomTo(ratio)/rotate(deg)/rotateTo(deg)/flipX()/flipY()/reset()
 *         play()/stop(), full()/exit(), update(), download(), getViewer(cb)/getViewerObj(), destroy()
 */
const imageviewerProto = {

	/* 벤더 루트 — 폴더째 옮겨도 무수정(§37 mconfig.vendorHome 기준, 경로 하드코딩 금지) */
	_vendorRoot() { return mconfig.vendorHome + '/viewerjs_1.12.0'; },

	_renderImageviewer() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		this._viewer = null;
		this._items  = [];
		this._mode   = (moca.$g.nul(o.getAttribute('data-m-mode')) === 'modal') ? 'modal' : 'inline';
		this._name   = moca.$g.nul(o.getAttribute('data-m-name')) || '';   // 내려받기 파일명(프록시 …do?name= 은 경로 끝이 이름이 아니다)
		this._index  = parseInt(moca.$g.nul(o.getAttribute('data-m-index')) || '0', 10) || 0;

		if (!o.classList.contains('moca_imageviewer')) o.classList.add('moca_imageviewer');
		o.classList.add(this._mode === 'modal' ? 'moca_imgv_modal' : 'moca_imgv_inline');
		this._ensureStyle();
		this._buildDom();

		var _src = moca.$g.nul(o.getAttribute('data-m-src'));
		if (_src) this.setValue(_src);
		else this._msg('표시할 이미지가 없습니다.');
	},

	/* 벤더 CSS + 전용 스타일 1회 주입 — 선택적 컴포넌트의 CSS 는 코어(moca.css)에 싣지 않는다
	   (ckeditor 가 contentsCss 를 넘기는 것과 같은 방침). */
	_ensureStyle() {
		var self = this;
		[this._vendorRoot() + '/viewer.min.css', mconfig.mocaHome + '/css/imageviewer.css'].forEach(function (href) {
			if (document.querySelector('link[href="' + href + '"]')) return;
			var l = document.createElement('link');
			l.rel = 'stylesheet';
			l.href = href;
			document.head.appendChild(l);
		});
	},

	_buildDom() {
		var self = this;
		this.el.innerHTML = '';
		var ul = document.createElement('ul');
		ul.className = 'moca_imgv_list';
		this.el.appendChild(ul);
		this._list = ul;

		/* 도움말 버튼 — 이 뷰어의 툴바는 벤더(Viewer.js) 것이라 우리 버튼을 얹을 자리가 없다.
		   폰에서는 옆 설명 패널이 접히므로(§79) 모서리에 떠 있는 ? 버튼으로 둔다. */
		var help = document.createElement('button');
		help.type = 'button';
		help.className = 'moca_imgv_help';
		help.title = '도움말';
		help.setAttribute('aria-label', '도움말');
		help.textContent = '?';
		help.addEventListener('click', function () { self.showHelp(); });
		this.el.appendChild(help);

		/* 내려받기 버튼 — 다른 뷰어 6종은 자기 툴바에 있는데 이미지 뷰어만 없었다(2026-11-19 ERP 도장 이미지 지적).
		   툴바가 벤더 것이라 도움말처럼 모서리에 띄운다. 아이콘·테마는 뷰어 공통 .moca_view_down 을 그대로 쓴다. */
		var down = document.createElement('button');
		down.type = 'button';
		down.className = 'moca_imgv_down moca_view_down';
		down.title = '내려받기';
		down.setAttribute('aria-label', '내려받기');
		down.addEventListener('click', function () { self.download(); });
		this.el.appendChild(down);

		var msg = document.createElement('div');
		msg.className = 'moca_imgv_msg';
		this.el.appendChild(msg);
		this._msgEl = msg;
	},

	_msg(_text) {
		this._msgEl.textContent = _text || '';
		this._msgEl.style.display = _text ? '' : 'none';
	},

	/* 입력 형태(문자열/배열/객체배열)를 {url, name} 배열로 정규화한다 */
	_normalize(_v) {
		if (!_v) return [];
		var arr = Array.isArray(_v) ? _v : String(_v).split(',');
		var out = [];
		for (var i = 0; i < arr.length; i++) {
			var it = arr[i];
			if (it == null || it === '') continue;
			if (typeof it === 'string') {
				out.push({ url: it.trim(), name: it.trim().split('/').pop(), _auto: true });   // _auto = 이름을 URL 에서 추정(내려받기 이름으로는 안 씀)
			} else {
				var u = it.url || it.src || it.URL || it.SRC || it.FILE_URL;
				if (!u) continue;
				out.push({ url: String(u), name: String(it.name || it.alt || it.title || it.FILE_NM || u.split('/').pop()) });
			}
		}
		return out;
	},

	/* 목록을 <li><img> 로 그리고 Viewer 인스턴스를 새로 만든다.
	   ★ 목록이 바뀌면 update() 가 아니라 재생성한다 — inline 뷰어는 DOM 을 통째로 다시 짜므로
	     기존 인스턴스를 destroy 하지 않으면 뷰어 컨테이너가 겹쳐 쌓인다. */
	_rebuild() {
		var self = this;
		if (this._viewer) { try { this._viewer.destroy(); } catch (e) {} this._viewer = null; }

		this._list.innerHTML = this._items.map(function (it) {
			return '<li><img src="' + moca.$g.escapeAttr(it.url) + '" alt="' + moca.$g.escapeAttr(it.name) + '"></li>';
		}).join('');

		if (!this._items.length) { this._msg('표시할 이미지가 없습니다.'); return; }
		this._msg('');

		if (typeof Viewer === 'undefined') {
			console.error('[imageviewer] Viewer.js 미로드 — 벤더 스크립트 로드 순서 확인');
			return;
		}

		var o = this.el;
		var bool = function (_attr, _def) {
			var v = moca.$g.nul(o.getAttribute(_attr));
			return v == null ? _def : (v !== 'false');
		};
		this._viewer = new Viewer(this._list, {
			inline          : this._mode === 'inline',
			toolbar         : bool('data-m-toolbar', true),
			navbar          : bool('data-m-navbar', true),
			title           : bool('data-m-title', true),
			loop            : bool('data-m-loop', true),
			keyboard        : bool('data-m-keyboard', true),
			/* ★ 포커스를 훔치지 않는다 — Viewer.js 기본(focus:true)은 초기화 때 자기 컨테이너를 focus 하는데,
			   미리보기 패널(openFileViewer target)에서 그리드가 포커스를 잃어 ↑/↓ 행 이동이 이미지 행에서
			   끊겼다(2026-08-28 실측 — "9행까지는 가는데 10·11 이미지 행부터 안 간다").
			   Viewer.js 키보드 단축키는 document 리스너라 focus 없이도 동작한다. */
			focus           : false,
			initialViewIndex: Math.max(0, Math.min(this._items.length - 1, this._index)),
			// 인라인 뷰어는 레이아웃 pane 안에 들어가므로 화면 다른 요소를 덮지 않게 z-index 를 낮게 둔다
			zIndexInline    : 1,
		});

		// 벤더 이벤트 → data-m-on* 발화(엔진 관례로 통일 — 화면은 Viewer 이벤트명을 몰라도 된다)
		if (!this._bound) {
			this._bound = true;
			this._list.addEventListener('viewed',  function (e) { self._index = e.detail.index; self._fire('data-m-onviewed', e.detail.index); });
			this._list.addEventListener('shown',   function ()  { self._fire('data-m-onshow'); });
			this._list.addEventListener('hidden',  function ()  { self._fire('data-m-onhide'); });
			this._list.addEventListener('zoomed',  function (e) { self._fire('data-m-onzoomed', e.detail.ratio); });
			this._list.addEventListener('rotated', function (e) { self._fire('data-m-onrotated', e.detail.degree); });
		}
	},

	/* data-m-on* 콜백 발화 — 다른 컴포넌트와 동일하게 resolveFn 으로 해석한다(eval 금지) */
	_fire(_attr, _arg) {
		var fn = moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute(_attr)));
		if (fn) { try { fn(this, _arg); } catch (e) { console.error('[imageviewer] ' + _attr + ' 콜백 오류', e); } }
	},

	/* ── 공개 API ─────────────────────────────────────────────────── */

	/** 이미지 목록 설정(전체 교체). 문자열·배열·객체배열 모두 허용. */
	setValue(_list) {
		this._items = this._normalize(_list);
		this._index = Math.max(0, Math.min(this._items.length - 1, this._index));
		this._rebuild();
	},
	/** 현재 목록([{url,name}]) 반환. */
	getValue() { return this._items.slice(); },
	setData(_list) { this.setValue(_list); },
	getData()      { return this.getValue(); },

	/** 목록 뒤에 덧붙인다(그리드 행 추가처럼 누적할 때). */
	add(_list) {
		this._items = this._items.concat(this._normalize(_list));
		this._rebuild();
	},

	/** 목록을 비운다. */
	clear() {
		this._items = [];
		this._index = 0;
		this._rebuild();
	},

	/** 모달 모드에서 뷰어를 연다(인라인은 이미 보이는 상태라 무동작). */
	show(_index) {
		if (!this._viewer) return;
		if (_index != null) this._viewer.view(parseInt(_index, 10) || 0);
		else this._viewer.show();
	},
	/** 모달 뷰어를 닫는다. */
	hide() { if (this._viewer) this._viewer.hide(); },

	/** index 번째 이미지를 표시(0부터). */
	view(_index) { if (this._viewer) this._viewer.view(parseInt(_index, 10) || 0); },
	next()       { if (this._viewer) this._viewer.next(true); },
	prev()       { if (this._viewer) this._viewer.prev(true); },
	/** 현재 보고 있는 이미지 번호(0부터). */
	getIndex()   { return this._index; },
	/** 목록 개수. */
	getCount()   { return this._items.length; },

	/** 상대 확대·축소(0.1 = 10% 확대, -0.1 = 축소). */
	zoom(_ratio)   { if (this._viewer) this._viewer.zoom(parseFloat(_ratio) || 0, true); },
	/** 절대 배율(1 = 원본 크기). */
	zoomTo(_ratio) { if (this._viewer) this._viewer.zoomTo(parseFloat(_ratio) || 1); },
	/** 상대 회전(도 단위, 90 = 시계방향 90°). */
	rotate(_deg)   { if (this._viewer) this._viewer.rotate(parseFloat(_deg) || 0); },
	/** 절대 회전각. */
	rotateTo(_deg) { if (this._viewer) this._viewer.rotateTo(parseFloat(_deg) || 0); },
	/** 좌우 반전(스캔 뒤집힘 보정). */
	flipX() { if (this._viewer) this._viewer.scaleX(-(this._viewer.imageData.scaleX || 1)); },
	/** 상하 반전. */
	flipY() { if (this._viewer) this._viewer.scaleY(-(this._viewer.imageData.scaleY || 1)); },
	/** 확대·회전·이동을 원래대로. */
	reset() { if (this._viewer) this._viewer.reset(); },

	/** 슬라이드쇼 시작/정지. */
	play() { if (this._viewer) this._viewer.play(); },
	stop() { if (this._viewer) this._viewer.stop(); },
	/** 브라우저 전체화면 진입/해제. */
	full() { if (this._viewer) this._viewer.full(); },
	exit() { if (this._viewer) this._viewer.exit(); },

	/** 컨테이너 크기가 바뀐 뒤 뷰어를 다시 계산한다(레이아웃 비율 변경 등). */
	update() { if (this._viewer) this._viewer.update(); },

	/** 지금 보고 있는 이미지를 내려받는다. 파일명 = data-m-name(이미지 하나일 때) → 목록 항목의 name → URL 규칙(moca.$g.downloadName). */
	download() {
		var it = this._items[this._index] || this._items[0];
		if (!it) return false;
		var nm = (this._items.length === 1 && this._name) || (it._auto ? '' : it.name);
		return moca.$g.downloadFile(it.url, nm, 'image.png');
	},

	/** Viewer 인스턴스를 콜백으로 넘긴다(제품 API 직접 사용 진입점). */
	getViewer(cb)  { if (cb && this._viewer) cb(this._viewer); },
	/** 현재 Viewer 인스턴스(미생성이면 null). */
	getViewerObj() { return this._viewer; },

	/* 도움말 — 화면이 data-m-help 로 준 설명을 모달로(§79). 없으면 뷰어가 자기 조작법을 설명한다. */
	_helpHtml() {
		var own = this._helpOwn();
		var v = moca.$g.nul(this.el.getAttribute('data-m-help'));
		if (!v) return own;
		var s = '';
		if (v.charAt(0) === '#') { var el = document.getElementById(v.slice(1)); if (el) s = el.innerHTML; }
		else s = v;
		/* 화면 설명이 있어도 조작법은 늘 뒤에 붙인다 — 폰에서는 이 모달이 유일한 안내다 */
		return s ? (s + '<hr class="moca_view_help_sep">' + own) : own;
	},

	/* 뷰어 자신의 조작법 — 화면이 아무것도 주지 않아도 이것만은 나온다 */
	_helpOwn() {
		return '<b>이미지 뷰어</b>'
			+ '<ul>'
			+ '<li><b>확대·축소</b> — 휠 또는 툴바의 ＋ −, 손가락 <b>핀치 줌</b></li>'
			+ '<li><b>이동</b> — 드래그(확대 상태에서) · <b>이전/다음</b> ← → 키</li>'
			+ '<li><b>회전·좌우/상하 반전</b> — 뒤집혀 스캔된 문서를 바로잡을 때</li>'
			+ '<li><b>내려받기</b> — 모서리 ↓ 버튼으로 지금 보는 이미지를 저장</li>'
			+ '<li><b>원래대로</b> 버튼으로 확대·회전을 한 번에 초기화</li>'
			+ '<li>썸네일 모드에서는 그림을 눌러 전체화면으로 봅니다</li>'
			+ '</ul>';
	},

	/** 도움말 모달을 띄운다(모서리 ? 버튼과 같은 동작). */
	showHelp() {
		com.alert('<div class="moca_view_help">' + this._helpHtml() + '</div>');
	},

	/** 컴포넌트 제거 전 Viewer 인스턴스를 해제한다. */
	destroy() {
		if (this._viewer) { try { this._viewer.destroy(); } catch (e) {} this._viewer = null; }
		this._items = [];
	},
};

/*
 * Imageviewer — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Imageviewer extends Component {
	constructor(div) {
		super(div);                                          // this.el = div, el._comp = this, 등록
		Object.setPrototypeOf(div, IMAGEVIEWER_EL_FACADE);   // 엘리먼트 직접 호출 → 인스턴스 위임(공유 facade)
		div._comp = this;
		this._renderImageviewer();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(imageviewerProto)) {
	Object.defineProperty(Imageviewer.prototype, _k, {
		value: imageviewerProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const IMAGEVIEWER_EL_FACADE = Component.buildElementFacade(Imageviewer);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('imageviewer', Imageviewer);
