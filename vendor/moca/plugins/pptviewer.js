/*
 * pptviewer — pptx-preview(ISC)로 파워포인트 내용을 보여주는 MOCA 컴포넌트
 * --------------------------------------------------------------------------
 * 위치: vendor/moca/plugins/ — 써드파티 래퍼는 엔진 코어(js/)와 분리해 여기 둔다(§26-2).
 * 벤더 본체: vendor/pptx-preview_1.0.7/pptx-preview.umd.js (JSZip·echarts 를 자체 번들)
 * --------------------------------------------------------------------------
 * <div data-m-type="pptviewer" id="ppt_main" data-m-src="/files/제안서.pptx"></div>
 *
 * - ★ 기대치를 먼저 적는다: **"내용 확인용"이지 발표자료 재현기가 아니다.**
 *   텍스트·표·기본 도형·이미지는 나오지만 애니메이션·전환효과·SmartArt·일부 도형/글꼴은
 *   원본과 다르게 보인다. 정확한 재현이 필요하면 PPT 를 PDF 로 내보내 pdfviewer 로 본다(§75).
 *   이 한계를 감수하고 쓰기로 한 결정이라, 화면에도 그대로 알려 준다(안내 문구 기본 표시).
 *
 * - 슬라이드 크기는 컴포넌트가 정한다(기본 960×540, 16:9). 벤더가 그 크기로 그리므로
 *   칸 폭에 맞춰 CSS transform 으로 축소해 보여준다(원본 비율 유지).
 *
 * 속성: data-m-src(pptx URL) · data-m-width/height(슬라이드 기준 크기, 기본 960×540)
 *       data-m-toolbar(기본 true) · data-m-notice("false" 면 재현 한계 안내를 숨김)
 * 이벤트: data-m-onloaded(렌더 완료: fn(comp, {slides, url})) · data-m-onerror(실패: fn(comp, error))
 * 메서드: load(url)/setValue(url)/getValue(), loadFile(File), reload(), clear()
 *         getSlideCount(), goSlide(n)/next()/prev(), setZoom(v)/getZoom()/fitWidth()
 *         getViewer()(벤더 인스턴스), download(), destroy()
 */
const pptviewerProto = {

	_vendorRoot() { return mconfig.vendorHome + '/pptx-preview_1.0.7'; },

	_renderPptviewer() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		this._url    = moca.$g.nul(o.getAttribute('data-m-src')) || '';
		this._name    = moca.$g.nul(o.getAttribute('data-m-name')) || '';   // 파일명 — 내려받기용(프록시 …do?name=파일 · blob URL 은 경로 끝이 이름이 아니다)
		this._w      = parseInt(moca.$g.nul(o.getAttribute('data-m-width'))  || '960', 10) || 960;
		this._h      = parseInt(moca.$g.nul(o.getAttribute('data-m-height')) || '540', 10) || 540;
		this._zoom   = 'fit';
		this._viewer = null;

		if (!o.classList.contains('moca_pptviewer')) o.classList.add('moca_pptviewer');
		this._ensureStyle();
		this._buildDom();

		if (this._url) this.load(this._url);
		else this._msg('표시할 문서가 없습니다.');
	},

	_ensureStyle() {
		var href = mconfig.mocaHome + '/css/pptviewer.css';
		if (document.querySelector('link[href="' + href + '"]')) return;
		var l = document.createElement('link');
		l.rel = 'stylesheet';
		l.href = href;
		document.head.appendChild(l);
	},

	_buildDom() {
		var self = this;
		var showToolbar = moca.$g.nul(this.el.getAttribute('data-m-toolbar')) !== 'false';
		var showNotice  = moca.$g.nul(this.el.getAttribute('data-m-notice')) !== 'false';
		this.el.innerHTML = '';

		if (showToolbar) {
			var tb = document.createElement('div');
			tb.className = 'moca_ppt_toolbar';
			tb.innerHTML =
				  '<button type="button" class="moca_ppt_btn" data-act="prev" title="이전 슬라이드">◀</button>'
				+ '<input type="text" class="moca_ppt_pageinput" value="1" aria-label="슬라이드 번호" inputmode="numeric">'
				+ '<span class="moca_ppt_pos">/ -</span>'
				+ '<button type="button" class="moca_ppt_btn" data-act="next" title="다음 슬라이드">▶</button>'
				+ '<span class="moca_ppt_sp"></span>'
				+ '<button type="button" class="moca_ppt_btn" data-act="zoomout" title="축소">−</button>'
				/* 배율 표시가 곧 [폭 맞춤] 버튼이다 — 폰에서 버튼 하나를 줄이려고 표시와 기능을 합쳤다(pdf·doc 과 같은 규칙) */
				+ '<button type="button" class="moca_ppt_zoomval" data-act="fit" title="눌러서 폭 맞춤" aria-label="폭 맞춤">-</button>'
				+ '<button type="button" class="moca_ppt_btn" data-act="zoomin" title="확대">＋</button>'
				+ '<button type="button" class="moca_ppt_btn" data-act="help" title="도움말" aria-label="도움말">?</button>'
				+ '<button type="button" class="moca_ppt_btn moca_view_print" data-act="print" title="인쇄" aria-label="인쇄"></button>'
				+ '<button type="button" class="moca_ppt_btn moca_view_down" data-act="download" title="내려받기"></button>';
			this.el.appendChild(tb);
			this._tb = tb;
			tb.addEventListener('click', function (e) {
				var b = e.target.closest('button[data-act]');
				if (!b) return;
				var a = b.getAttribute('data-act');
				if (a === 'prev') self.prev();
				else if (a === 'next') self.next();
				else if (a === 'zoomin') self.setZoom(Math.min(3, (self._scale || 1) + 0.15));
				else if (a === 'zoomout') self.setZoom(Math.max(0.2, (self._scale || 1) - 0.15));
				else if (a === 'fit') self.fitWidth();
				else if (a === 'print') self.print();
				else if (a === 'download') self.download();
				else if (a === 'help') self.showHelp();
			});
			var inp = tb.querySelector('.moca_ppt_pageinput');
			inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') self.goSlide(parseInt(inp.value, 10)); });
			inp.addEventListener('blur',    function ()  { self.goSlide(parseInt(inp.value, 10)); });
		}

		if (showNotice) {
			var note = document.createElement('div');
			note.className = 'moca_ppt_notice';
			note.textContent = '내용 확인용 뷰어입니다 — 애니메이션·전환효과·SmartArt·일부 글꼴은 원본과 다르게 보일 수 있습니다.';
			this.el.appendChild(note);
		}

		var body = document.createElement('div');
		body.className = 'moca_ppt_body';
		body.tabIndex = 0;
		this.el.appendChild(body);
		this._body = body;
		/* 잡고 끌 수 있는 두꺼운 스크롤바 — 폰 기본 오버레이 막대는 얇고 사라져 못 잡는다(§79-8) */
		moca.$g.attachDragScrollbar(body);

		var stage = document.createElement('div');
		stage.className = 'moca_ppt_stage';
		body.appendChild(stage);
		this._stage = stage;

		body.addEventListener('scroll', function () {
			if (self._posTimer) return;
			self._posTimer = setTimeout(function () { self._posTimer = null; self._syncPos(); }, 150);
		});

		if (!this._ro) {
			this._ro = new ResizeObserver(function () {
				if (self._zoom !== 'fit') return;
				if (self._roTimer) clearTimeout(self._roTimer);
				self._roTimer = setTimeout(function () { self._applyZoom(); }, 150);
			});
			this._ro.observe(body);
		}
	},

	_msg(_text, _isError) {
		this._stage.innerHTML = '';
		var d = document.createElement('div');
		d.className = 'moca_ppt_msg' + (_isError ? ' is_error' : '');
		d.textContent = _text;
		this._stage.appendChild(d);
	},

	/* ── 로드·렌더 ───────────────────────────────────────────────── */

	async load(_url) {
		if (!_url) { this.clear(); return; }
		this._url = _url;
		this._msg('문서를 불러오는 중입니다…');
		try {
			var res = await fetch(_url);
			if (!res.ok) throw new Error('HTTP ' + res.status);
			await this._render(await res.arrayBuffer());
		} catch (err) {
			console.error('[pptviewer] 로드 실패', err);
			this._msg('문서를 불러오지 못했습니다. (' + (err && err.message ? err.message : err) + ')', true);
			this._fire('data-m-onerror', err);
		}
	},

	/** 사용자가 고른 File 을 그대로 연다(서버 업로드 없이). */
	async loadFile(_file) {
		if (!_file) return;
		this._url = '';
		this._msg('문서를 읽는 중입니다…');
		try { await this._render(await _file.arrayBuffer()); }
		catch (err) {
			console.error('[pptviewer] 파일 읽기 실패', err);
			this._msg('문서를 읽지 못했습니다. (' + (err && err.message ? err.message : err) + ')', true);
			this._fire('data-m-onerror', err);
		}
	},

	reload() { if (this._url) this.load(this._url); },

	async _render(_buf) {
		if (typeof pptxPreview === 'undefined' || !pptxPreview.init) {
			console.error('[pptviewer] pptx-preview 미로드 — 벤더 스크립트 로드 순서 확인');
			this._msg('PPT 렌더러를 불러오지 못했습니다.', true);
			return;
		}
		/* ★ 벤더에게 stage 를 직접 주지 않는다 — 벤더는 자기 wrapper 에 고정 높이(한 장 크기)·
		   overflow-y:auto·창 폭 기준 transform 을 **스스로 계속 다시 쓴다.** 그래서 wrapper 에 우리
		   배율을 걸면 벤더가 되덮고, 슬라이드는 wrapper 한 장 높이 안에서 잘렸다(폰 실측 — 마지막
		   슬라이드가 중간에서 끊기고 아래는 빈 공간). 우리 소유의 상자(scalebox)를 사이에 끼워
		   배율은 scalebox 에 걸고, wrapper 의 벤더 인라인은 CSS !important 로 무력화한다. */
		this._stage.innerHTML = '';
		var box = document.createElement('div');
		box.className = 'moca_ppt_scalebox';
		this._stage.appendChild(box);
		this._viewer = pptxPreview.init(box, { width: this._w, height: this._h });
		await this._viewer.preview(_buf);

		/* ★ 파서가 슬라이드를 0장으로 읽어도 예외를 던지지 않는다 — 그대로 두면 **빈 화면**이 나오고
		   사용자는 "로딩 중인가?" 하고 기다리게 된다. 실제로 겪었다(슬라이드마다 마스터가 하나씩 들어간
		   비표준 구조의 pptx). 읽지 못한 것을 화면에 알리고 대안(PDF 로 내보내기)을 안내한다. */
		if (!this._slides().length || !(this._viewer.pptx && (this._viewer.pptx.slides || []).length)) {
			this._msg('이 파일의 구조를 읽지 못했습니다. PPT 를 PDF 로 내보낸 뒤 PDF 뷰어로 보시면 원본 그대로 확인할 수 있습니다.', true);
			if (this._tb) this._setPos(0, 0);
			this._fire('data-m-onerror', new Error('슬라이드를 읽지 못했습니다(0장)'));
			return;
		}

		this._applyZoom();
		var n = this.getSlideCount();
		if (this._tb) this._setPos(1, n);
		this._fire('data-m-onloaded', { slides: n, url: this._url });
	},

	/* 배율 — 벤더가 그린 슬라이드(고정 픽셀)를 칸 폭에 맞춰 축소한다 */
	_applyZoom() {
		var scale;
		if (this._zoom === 'fit') {
			var avail = this._body.clientWidth - 24;
			scale = avail > 0 ? Math.max(0.2, avail / this._w) : 1;
		} else {
			scale = parseFloat(this._zoom) || 1;
		}
		this._scale = scale;

		/* ★ 자리(레이아웃)와 그림(transform)을 **서로 다른 요소**에 건다.
		   한 요소에 `width = 원본×배율` 과 `transform: scale(배율)` 을 같이 걸면 **두 번 줄어들어**
		   실제 폭이 원본×배율² 이 되고, 남는 자리를 오른쪽에 몰아 둔 것처럼 보인다
		   (폰 폭 실측: 좌 12 / 우 250 — 워드 뷰어에서 먼저 겪고 고친 것과 같은 문제, 2026-08-27).
		   → 그림은 **우리 상자(scalebox)** 가 줄이고, 자리는 stage 가 스케일된 크기로 잡는다.
		   벤더 wrapper 에 직접 걸지 않는다 — 벤더가 자기 transform 으로 되덮는다(_render 주석). */
		var inner = this._stage.querySelector('.moca_ppt_scalebox');
		if (!inner) return;
		inner.style.transform = 'scale(' + scale + ')';
		inner.style.transformOrigin = 'top left';

		/* ★ 높이는 **슬라이드 배치**에서 구한다.
		   벤더 wrapper 는 init 에 넘긴 높이(한 장 크기, 540px)로 고정돼 있고(CSS 로 auto 로 되돌리지만
		   벤더가 인라인을 다시 쓸 수 있다) 슬라이드는 그 밖으로 넘쳐 그려진다 — scrollHeight 를 믿으면
		   4장짜리도 한 장 높이만 스크롤된다(실제로 겪었다). transform 은 레이아웃 크기를 바꾸지
		   않으므로 배율을 곱해 직접 보정한다. */
		var list = this._slides();
		var last = list[list.length - 1];
		var natural = last ? (last.offsetTop + last.offsetHeight) : this._stage.scrollHeight;
		this._stage.style.transform = 'none';
		this._stage.style.overflow  = 'hidden';
		this._stage.style.height = Math.ceil(natural * scale) + 'px';
		this._stage.style.width  = Math.ceil(this._w * scale) + 'px';
		var space = Math.max(0, (this._body.clientWidth - this._w * scale) / 2);
		this._stage.style.marginLeft = Math.round(space) + 'px';
		if (this._tb) this._tb.querySelector('.moca_ppt_zoomval').textContent = Math.round(scale * 100) + '%';
	},

	/* 슬라이드 목록 — 벤더는 stage 바로 아래가 아니라 자기 wrapper 안에 슬라이드를 넣는다.
	   stage.children 만 보면 항상 1장으로 세어진다(실제로 겪었다). */
	_slides() {
		var wrap = this._stage.querySelector('.pptx-preview-wrapper') || this._stage;
		return [].slice.call(wrap.children);
	},

	/* 슬라이드 위치는 화면 좌표로 잰다 — stage 에 transform(scale)이 걸려 있어
	   offsetTop 은 배율을 반영하지 않는다(그대로 쓰면 확대할수록 어긋난다). */
	/* 툴바의 "현재 / 전체" 표시를 갱신한다(전체가 0 이면 이동칸을 비운다) */
	_setPos(_cur, _total) {
		if (!this._tb) return;
		this._tb.querySelector('.moca_ppt_pageinput').value = _total ? String(_cur) : '';
		this._tb.querySelector('.moca_ppt_pos').textContent = '/ ' + (_total || '-');
	},

	_syncPos() {
		var n = this.getSlideCount();
		if (!n || !this._tb) return;
		var bodyTop = this._body.getBoundingClientRect().top;
		var list = this._slides();
		var cur = 1;
		for (var i = 0; i < list.length; i++) {
			if (list[i].getBoundingClientRect().top <= bodyTop + 40) cur = i + 1;
		}
		/* 맨 아래까지 내렸으면 마지막 장이다 — 짧은 마지막 장은 top 이 판정선을 못 넘어 n-1 로 남는다 */
		if (this._body.scrollTop + this._body.clientHeight >= this._body.scrollHeight - 2) cur = n;
		this._setPos(cur, n);
		this._cur = cur;
	},

	_fire(_attr, _arg) {
		var fn = moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute(_attr)));
		if (fn) { try { fn(this, _arg); } catch (e) { console.error('[pptviewer] ' + _attr + ' 콜백 오류', e); } }
	},

	/* ── 공개 API ─────────────────────────────────────────────────── */

	setValue(_url) { this.load(_url); },
	getValue()     { return this._url; },
	setData(_url)  { this.load(_url); },
	getData()      { return this._url; },

	/** 슬라이드 수. */
	getSlideCount() { return this._slides().length; },

	/** n 번째 슬라이드로 이동(1부터). */
	goSlide(_n) {
		var list = this._slides();
		if (!list.length) return;
		var n = Math.max(1, Math.min(list.length, parseInt(_n, 10) || 1));
		// 화면 좌표 차이만큼 스크롤을 옮긴다 — transform·wrapper 구조와 무관하게 정확하다
		var delta = list[n - 1].getBoundingClientRect().top - this._body.getBoundingClientRect().top;
		this._body.scrollTop += delta - 8;
		this._cur = n;
		if (this._tb) this._setPos(n, list.length);
	},
	next() { this.goSlide((this._cur || 1) + 1); },
	prev() { this.goSlide((this._cur || 1) - 1); },

	/** 배율 — "fit" 또는 숫자(1=원본 크기). */
	setZoom(_v) { this._zoom = (_v === 'fit') ? 'fit' : (parseFloat(_v) || 1); this._applyZoom(); },
	getZoom()   { return this._zoom; },
	fitWidth()  { this.setZoom('fit'); },

	/** 벤더 뷰어 인스턴스(제품 API 직접 사용 진입점). */
	getViewer() { return this._viewer; },

	download() {
		/* 파일명은 엔진 공통 규칙으로 정한다 — 프록시 URL(…do?name=파일)은 경로 끝이 이름이 아니다(moca.$g.downloadName) */
		moca.$g.downloadFile(this._url, this._name, 'slides.pptx');
	},

	/** 슬라이드만 인쇄 — 벤더가 인라인 스타일로 다 그리므로 외부 CSS 없이 그대로 나간다. */
	print() {
		var wrap = this._stage.querySelector('.pptx-preview-wrapper');
		if (!wrap) return;
		/* 화면 배율(transform)과 스크롤 상자는 인쇄물에 따라가면 안 된다 — 사본을 만들어 지운다. */
		var copy = wrap.cloneNode(true);
		copy.style.transform = 'none';
		copy.style.width = ''; copy.style.height = '';
		copy.style.overflow = 'visible';
		copy.style.background = '#fff';
		/* 슬라이드는 가로가 길다 — 세로로 인쇄하면 절반이 빈다. */
		var css = '<style>@page{size:landscape;margin:0}'
			+ 'body{margin:0;background:#fff}'
			+ '.pptx-preview-slide-wrapper{page-break-after:always;margin:0 auto!important}'
			+ '.pptx-preview-slide-wrapper:last-child{page-break-after:auto}</style>';
		moca.$g.printHtml('<!doctype html><html><head><meta charset="utf-8"><title>'
			+ moca.$g.escapeHtml((this._url || '').split('/').pop() || '슬라이드') + '</title>' + css
			+ '</head><body>' + copy.outerHTML + '</body></html>');
	},

	clear() {
		this._viewer = null; this._url = '';
		this._msg('표시할 문서가 없습니다.');
		if (this._tb) this._setPos(1, 0);
	},

	/* 도움말 — 화면이 data-m-help 로 준 설명을 모달로 띄운다(pdfviewer 와 같은 규약, §79).
	     '#요소id' 면 그 요소의 innerHTML 을, 아니면 값 자체를 내용으로 쓴다.
	   화면이 안 주면 뷰어가 자기 조작법을 설명한다 — 폰에서는 옆 설명 패널이 접히므로 이게 유일한 안내다. */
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
		return '<b>PPT 뷰어 (내용 확인용)</b>'
			+ '<ul>'
			+ '<li><b>슬라이드 이동</b> ◀ ▶ 또는 번호를 입력하고 Enter</li>'
			+ '<li><b>확대·축소</b> − ＋ · <b>배율 표시를 누르면</b> 폭 맞춤으로</li>'
			+ '<li><b>인쇄</b> — 슬라이드만, 가로 방향으로 한 장에 한 슬라이드</li>'
			+ '<li><b>내려받기</b> — 원본 pptx</li>'
			+ '<li>나오는 것 — 텍스트·글머리·표·기본 도형·이미지</li>'
			+ '<li>안 나오는 것 — <b>애니메이션·전환효과·SmartArt</b>, 일부 글꼴</li>'
			+ '<li>정확한 재현이 필요하면 PPT 를 <b>PDF 로 내보내</b> PDF 뷰어로 보세요</li>'
			+ '</ul>';
	},

	/** 도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). */
	showHelp() {
		com.alert('<div class="moca_view_help">' + this._helpHtml() + '</div>');
	},
	destroy() {
		if (this._ro) { this._ro.disconnect(); this._ro = null; }
		this._viewer = null;
		this._stage.innerHTML = '';
	},
};

/*
 * Pptviewer — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Pptviewer extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, PPTVIEWER_EL_FACADE);
		div._comp = this;
		this._renderPptviewer();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(pptviewerProto)) {
	Object.defineProperty(Pptviewer.prototype, _k, {
		value: pptviewerProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const PPTVIEWER_EL_FACADE = Component.buildElementFacade(Pptviewer);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('pptviewer', Pptviewer);
