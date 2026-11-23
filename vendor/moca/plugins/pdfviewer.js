/*
 * pdfviewer — PDF.js(Mozilla, Apache-2.0)를 감싼 MOCA 컴포넌트
 * --------------------------------------------------------------------------
 * 위치: vendor/moca/plugins/ — 써드파티 솔루션 래퍼는 엔진 코어(js/)와 분리해 여기 둔다(§26-2).
 * 벤더 본체: vendor/pdfjs_6.2.108/ (build·cmaps·standard_fonts·wasm·iccs)
 * --------------------------------------------------------------------------
 * <div data-m-type="pdfviewer" id="pdf_main" data-m-src="/vendor/moca/docs/moca-guide.pdf"></div>
 *
 * - 화면은 MOCA 컴포넌트로 선언하고 setValue(url)/getValue() 와 아래 메서드만 쓴다.
 *   PDF.js 제품 API 가 직접 필요하면 getDocument(cb)/getDocumentObj() 로 PDFDocumentProxy 를
 *   받아 쓴다(echart 의 getChart, ckeditor 의 getEditor 와 같은 관례).
 *
 * - 게으른 로드 : PDF.js 는 **첫 문서를 열 때** 처음 import 된다. 컴포넌트를 선언만 해두고
 *   src 가 없으면 1.7MB 짜리 벤더는 내려받지 않는다.
 *
 * - ★ 벤더 로드가 다른 플러그인과 다른 이유 : PDF.js 6 은 ESM 으로만 배포된다.
 *   frame._loadScript 는 classic <script> 를 주입하므로 모듈을 실을 수 없다(브라우저가
 *   import 문에서 SyntaxError). 그래서 _componentSrc 에는 이 래퍼만 적고, 벤더는 래퍼가
 *   동적 import() 로 가져온다. 워커도 모듈 워커라 PDF.js 가 알아서 {type:'module'} 로 만든다.
 *
 * - 렌더 : 세로 연속 스크롤. 페이지마다 canvas 1장 + 텍스트 레이어(선택·복사·브라우저 찾기).
 *   화면에 들어온 페이지만 IntersectionObserver 로 그린다(수백 쪽 문서도 첫 표시가 빠르다).
 *
 * - ★ 가상화 : 그린 것을 **놓아준다**. 멀어진 쪽은 캔버스를 반납하고 자리(placeholder)만 남긴다
 *   (그리드·트리와 같은 원리). 실측(118쪽·8.0MB 가이드)에서 한 번 훑었을 때
 *     캔버스 77장·307MB·DOM 4,962 → **3장·12MB·479** 로 줄었다.
 *   유지 폭은 data-m-keeppages(기본 3쪽) + 화면 위·아래 1.5화면.
 *
 * - ★ 전송 : 파일을 통째로 받지 않고 HTTP Range 로 필요한 구간만 받는다
 *   (disableAutoFetch + **disableStream 둘 다** — 하나만 끄면 배경 스트리밍이 전체를 계속 읽는다).
 *   실측: 첫 표시 전송량 8,069KB → **963KB**.
 *
 * 속성: data-m-src(PDF URL) · data-m-page(시작 페이지, 기본 1)
 *       data-m-zoom(fit=폭맞춤 기본 | page=한쪽맞춤 | 숫자 배율 "1.5")
 *       data-m-toolbar(기본 true) · data-m-download(다운로드 버튼, 기본 true)
 *       data-m-textlayer(텍스트 선택, 기본 true) · data-m-keeppages(가상화 — 항상 살려 둘 주변 쪽 수, 기본 3)
 * 이벤트: data-m-onloaded(문서 로드 완료: fn(comp, {pages, url}))
 *         data-m-onpagechange(보이는 페이지 변경: fn(comp, page))
 *         data-m-onerror(로드 실패: fn(comp, error))
 * 메서드: setValue(url)/getValue(), load(url), reload(), clear()
 *         goPage(n)/nextPage()/prevPage()/getPage()/getPageCount()
 *         setZoom(v)/getZoom()/zoomIn()/zoomOut()/fitWidth()/fitPage()
 *         rotate(deg)/getRotation(), download(), getDocument(cb)/getDocumentObj(), destroy()
 */
/* ── 문서 캐시 — 같은 PDF 를 다시 열 때 처음부터 다시 받지 않는다 ──────────────
   Range 로 받은 응답(206)은 **브라우저 캐시에 얹히지 않는다.** 그래서 팝업 뷰어처럼
   열고 닫기를 반복하면 열 때마다 전량을 다시 받았다(실측: 모달 재오픈 16요청·1,094KB,
   캐시 적중 0 — "화면 속 뷰어보다 모달만 느리다"는 지적의 정체가 이것이었다).
   PDF.js 문서(PDFDocumentProxy)는 이미 받은 청크를 자기 안에 들고 있으므로,
   **같은 URL 이면 그 문서를 그대로 다시 쓴다.**

   - 보관은 **한 벌만** 한다(마지막 URL). 다른 문서를 열면 이전 것은 파기한다 — 폰 메모리를 위해서.
   - 쓰는 쪽이 여럿일 수 있어(화면 속 뷰어 + 모달 팝업) **참조 수**를 센다.
     참조가 남아 있으면 파기하지 않고, 0 이 되어도 곧바로 버리지 않고 **다음 열기를 위해 보관**한다. */
var _pdfDocCache = { url: '', doc: null, refs: 0 };

const pdfviewerProto = {

	/* 캐시에서 문서를 얻거나(있으면 참조만 늘림), 새로 열어 캐시에 넣는다 */
	_acquireDoc(_url, _lib, _opt) {
		if (_pdfDocCache.doc && _pdfDocCache.url === _url) {
			_pdfDocCache.refs++;
			return { cached: true, task: null, doc: _pdfDocCache.doc };
		}
		/* 다른 문서로 갈아탄다 — 아무도 안 쓰고 있을 때만 파기한다 */
		if (_pdfDocCache.doc && _pdfDocCache.refs <= 0) {
			try { _pdfDocCache.doc.destroy(); } catch (e) {}
			_pdfDocCache = { url: '', doc: null, refs: 0 };
		}
		return { cached: false, task: _lib.getDocument(_opt), doc: null };
	},

	/* 이 뷰어가 문서를 놓는다. 참조가 0 이어도 캐시에는 남겨 둔다(다시 열 때 즉시 뜨도록) */
	_releaseDoc() {
		if (!this._doc) return;
		if (_pdfDocCache.doc === this._doc) {
			_pdfDocCache.refs = Math.max(0, _pdfDocCache.refs - 1);
		} else {
			try { this._doc.destroy(); } catch (e) {}   // 캐시에 없는 문서(이미 교체됨)는 바로 파기
		}
		this._doc = null;
	},


	/* 벤더 루트 — 폴더째 옮겨도 무수정(§37 mconfig.vendorHome 기준, 경로 하드코딩 금지) */
	_vendorRoot() { return mconfig.vendorHome + '/pdfjs_6.2.108'; },

	_renderPdfviewer() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		this._pdfjs    = null;   // import 된 PDF.js 모듈 (lazy)
		this._doc      = null;   // PDFDocumentProxy
		this._url      = moca.$g.nul(o.getAttribute('data-m-src')) || '';
		this._name     = moca.$g.nul(o.getAttribute('data-m-name')) || '';   // 파일명 — 내려받기용(프록시 …do?name=파일 · blob URL 은 경로 끝이 이름이 아니다)
		this._page     = parseInt(moca.$g.nul(o.getAttribute('data-m-page')) || '1', 10) || 1;
		this._zoom     = moca.$g.nul(o.getAttribute('data-m-zoom')) || 'fit';
		this._rotation = 0;
		this._pageEls  = [];     // 페이지 래퍼 div 들
		this._tasks    = {};     // 진행 중 renderTask (페이지번호 → task)
		this._io       = null;   // IntersectionObserver (보이는 페이지만 렌더)
		this._ro       = null;   // ResizeObserver (폭맞춤 추종)
		this._useText  = moca.$g.nul(o.getAttribute('data-m-textlayer')) !== 'false';

		if (!o.classList.contains('moca_pdfviewer')) o.classList.add('moca_pdfviewer');
		this._ensureStyle();
		this._buildDom();

		if (this._url) this.load(this._url);
	},

	/* 전용 스타일시트 1회 주입 — ckeditor 가 contentsCss 를 넘기는 것과 같은 방침으로,
	   선택적 컴포넌트의 CSS 를 코어(moca.css)에 싣지 않는다. */
	_ensureStyle() {
		var href = mconfig.mocaHome + '/css/pdfviewer.css';
		if (document.querySelector('link[href="' + href + '"]')) return;
		var l = document.createElement('link');
		l.rel = 'stylesheet';
		l.href = href;
		document.head.appendChild(l);
	},

	/* 툴바 + 본문(스크롤 영역) 골격 */
	_buildDom() {
		var self = this;
		var showToolbar = moca.$g.nul(this.el.getAttribute('data-m-toolbar')) !== 'false';
		var showDown    = moca.$g.nul(this.el.getAttribute('data-m-download')) !== 'false';
		this.el.innerHTML = '';

		if (showToolbar) {
			var tb = document.createElement('div');
			tb.className = 'moca_pdf_toolbar';
			tb.innerHTML =
				  '<button type="button" class="moca_pdf_btn" data-act="prev" title="이전 쪽" aria-label="이전 쪽">◀</button>'
				+ '<input type="text" class="moca_pdf_pageinput" value="1" aria-label="쪽 번호" inputmode="numeric">'
				+ '<span class="moca_pdf_pagetotal">/ -</span>'
				+ '<button type="button" class="moca_pdf_btn" data-act="next" title="다음 쪽" aria-label="다음 쪽">▶</button>'
				+ '<span class="moca_pdf_sp"></span>'
				+ '<span class="moca_pdf_zoomgrp">'
				+ '<button type="button" class="moca_pdf_btn" data-act="zoomout" title="축소" aria-label="축소">−</button>'
				/* 배율 표시가 곧 [폭 맞춤] 버튼이다 — 폰에서 버튼 하나를 줄이려고 표시와 기능을 합쳤다.
				   따로 둔 [폭] 버튼은 옆의 배율 표시("폭")와 글자가 겹쳐 보여 헷갈리기도 했다. */
				/* 로딩 중에도 자리표(-)를 둔다 — 쪽수(/ -)와 짝이 맞고, 빈 칸이 아니라 "아직 모른다"로 읽힌다 */
				+ '<button type="button" class="moca_pdf_zoomval" data-act="fitwidth" title="눌러서 폭 맞춤" aria-label="폭 맞춤">-</button>'
				+ '<button type="button" class="moca_pdf_btn" data-act="zoomin" title="확대" aria-label="확대">＋</button>'
				+ '</span>'
				+ '<button type="button" class="moca_pdf_btn" data-act="help" title="도움말" aria-label="도움말">?</button>'
				+ '<button type="button" class="moca_pdf_btn moca_view_print" data-act="print" title="인쇄" aria-label="인쇄"></button>'
				+ (showDown ? '<button type="button" class="moca_pdf_btn moca_view_down" data-act="download" title="내려받기" aria-label="내려받기"></button>' : '');
			this.el.appendChild(tb);
			this._tb = tb;

			tb.addEventListener('click', function (e) {
				var b = e.target.closest('button[data-act]');
				if (!b) return;
				var act = b.getAttribute('data-act');
				if (act === 'prev')      self.prevPage();
				else if (act === 'next') self.nextPage();
				else if (act === 'zoomin')   self.zoomIn();
				else if (act === 'zoomout')  self.zoomOut();
				else if (act === 'fitwidth') self.fitWidth();
				else if (act === 'print')    self.print();
				else if (act === 'download') self.download();
				else if (act === 'help')     self.showHelp();
			});
			var inp = tb.querySelector('.moca_pdf_pageinput');
			inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') self.goPage(parseInt(inp.value, 10)); });
			inp.addEventListener('blur',    function ()  { self.goPage(parseInt(inp.value, 10)); });
		}

		var body = document.createElement('div');
		body.className = 'moca_pdf_body';
		body.tabIndex = 0;                      // 키보드로 스크롤 가능(접근성)
		this.el.appendChild(body);
		this._body = body;
		/* 잡고 끌 수 있는 두꺼운 스크롤바 — 폰 기본 오버레이 막대는 얇고 사라져 못 잡는다(§79-8) */
		moca.$g.attachDragScrollbar(body);

		// 스크롤 위치 → 현재 쪽 표시 갱신
		body.addEventListener('scroll', function () {
			if (self._scrollTimer) return;
			self._scrollTimer = setTimeout(function () {
				self._scrollTimer = null;
				self._syncCurrentPage();
				self._recycle();               // 지나온 쪽은 놓아준다(가상화)
			}, 120);
		});
	},

	_msg(text, isError) {
		this._body.innerHTML = '';
		var d = document.createElement('div');
		d.className = 'moca_pdf_msg' + (isError ? ' is_error' : '');
		d.textContent = text;
		this._body.appendChild(d);
	},

	/* PDF.js 최초 import (멱등) — ESM 이라 classic script 로는 못 싣는다(파일 머리 주석) */
	async _ensurePdfjs() {
		if (this._pdfjs) return this._pdfjs;
		/* ★ 확장자가 .mjs 가 아니라 .js 다 — 톰캣이 .mjs 에 MIME 매핑이 없으면
		   application/octet-stream 으로 내려주고 브라우저가 모듈 실행을 거부한다(운영에서 실제로 겪었다).
		   벤더 파일명을 .js 로 바꿔 두었다(vendor/pdfjs_6.2.108/BUILD.txt). */
		var lib = await import(this._vendorRoot() + '/build/pdf.min.js');
		lib.GlobalWorkerOptions.workerSrc = this._vendorRoot() + '/build/pdf.worker.min.js';
		this._pdfjs = lib;
		return lib;
	},

	/** PDF 문서를 연다. */
	async load(_url) {
		if (!_url) { this.clear(); return; }
		var self = this;
		this._url = _url;
		this._msg(this._pdfjs ? '문서를 불러오는 중입니다…' : '뷰어를 준비하는 중입니다…');
		try {
			var lib = await this._ensurePdfjs();
			this._msg('문서를 불러오는 중입니다…');
			this._releaseDoc();
			var got = this._acquireDoc(_url, lib, {
				url                : _url,
				cMapUrl            : this._vendorRoot() + '/cmaps/',        // CJK 인코딩(한글 PDF)
				cMapPacked         : true,
				standardFontDataUrl: this._vendorRoot() + '/standard_fonts/',
				wasmUrl            : this._vendorRoot() + '/wasm/',
				iccUrl             : this._vendorRoot() + '/iccs/',
				/* ★ 파일을 통째로 받지 않는다 — 필요한 구간만 HTTP Range 로 가져온다.
				   PDF.js 기본값(disableAutoFetch:false)은 첫 쪽을 그리는 것과 별개로 **문서 전체**를
				   배경에서 내려받는다. 실측: 118쪽 가이드(8.0MB)가 첫 쪽 표시 전에 8,069KB 전송됐다
				   — 사무실에선 안 보이지만 폰 LTE 에서는 그대로 대기 시간이 된다(폰 실측 지적).
				   서버가 Range(206)를 지원하면(톰캣 정적 파일은 지원) 첫 표시에 필요한 청크만 받고
				   나머지는 그 쪽으로 스크롤할 때 받는다. 미지원이면 PDF.js 가 알아서 통째 받기로 되돌린다. */
				disableAutoFetch   : true,   // 배경 프리페치 끔
				disableStream      : true,   // ★ 스트리밍도 꺼야 한다 — 켜두면 프리페치를 꺼도 전체를 순차로 계속 읽는다(실측: 첫 표시 450KB 인데 4초 뒤 8,324KB)
				/* 청크 크기는 "덩어리째 딸려오는 낭비"와 "왕복 수"의 절충이다. 폰은 왕복 하나가 50~100ms 라
				   무작정 작게 하면 손해다. 실측 전송량: 256KB→4요청 962KB · 64KB→11요청 645KB.
				   RTT 80ms 로 환산하면 128KB(6요청 안팎)가 가장 낫다. */
				rangeChunkSize     : 131072,
			});

			if (got.cached) {
				this._doc = got.doc;                               // 이미 받아 둔 문서를 그대로 쓴다(재다운로드 0)
			} else {
				/* 진행률 — 폰에서 3~4초는 "멈춘 것"처럼 보인다. 받은 만큼이라도 보여준다.
				   (Range 모드라 total 을 모를 때가 있어 그때는 받은 양만 KB 로 표시한다) */
				got.task.onProgress = function (p) {
					if (self._doc || !p) return;                   // 문서가 준비되면 자리표가 그려지므로 그만 둔다
					var txt = (p.total > 0)
						? Math.min(99, Math.round(p.loaded / p.total * 100)) + '%'
						: Math.round((p.loaded || 0) / 1024) + 'KB';
					self._msg('문서를 불러오는 중입니다… ' + txt);
				};
				this._doc = await got.task.promise;
				_pdfDocCache = { url: _url, doc: this._doc, refs: 1 };
			}

			await this._layout();
			this.goPage(this._page, true);
			this._fire('data-m-onloaded', { pages: this._doc.numPages, url: _url });
		} catch (err) {
			console.error('[pdfviewer] 문서 로드 실패', err);
			this._msg('문서를 불러오지 못했습니다. (' + (err && err.message ? err.message : err) + ')', true);
			this._fire('data-m-onerror', err);
		}
	},

	/** 같은 URL 을 다시 연다(서버에서 파일이 바뀐 경우 등). */
	reload() { if (this._url) this.load(this._url); },

	/* 페이지 자리(placeholder)를 만들고 보이는 것부터 렌더한다.
	   1쪽 크기로 전체 높이를 먼저 잡아 스크롤바가 렌더 도중 튀지 않게 한다. */
	async _layout() {
		var self = this, doc = this._doc;
		this._cancelAll();
		this._body.innerHTML = '';
		this._pageEls = [];
		if (this._io) { this._io.disconnect(); this._io = null; }

		var first = await doc.getPage(1);
		this._baseVp = first.getViewport({ scale: 1, rotation: this._rotation });
		var scale = this._scale();

		for (var i = 1; i <= doc.numPages; i++) {
			var d = document.createElement('div');
			d.className = 'moca_pdf_page is_pending';
			d.setAttribute('data-page', String(i));
			d.style.width  = Math.floor(this._baseVp.width  * scale) + 'px';
			d.style.height = Math.floor(this._baseVp.height * scale) + 'px';
			this._body.appendChild(d);
			this._pageEls.push(d);
		}

		this._io = new IntersectionObserver(function (entries) {
			entries.forEach(function (en) {
				if (en.isIntersecting) self._renderPage(parseInt(en.target.getAttribute('data-page'), 10));
			});
		}, { root: this._body, rootMargin: '300px 0px' });
		this._pageEls.forEach(function (el) { self._io.observe(el); });

		if (this._tb) this._tb.querySelector('.moca_pdf_pagetotal').textContent = '/ ' + doc.numPages;
		this._updateZoomLabel();

		if (!this._ro) {
			this._ro = new ResizeObserver(function () {
				if (self._zoom !== 'fit' && self._zoom !== 'page') return;   // 고정 배율은 창 크기와 무관
				if (self._body.clientWidth <= 0) return;                     // 숨겨진 상태(탭 전환 등)는 무시(_scale 주석 참조)
				if (self._roTimer) clearTimeout(self._roTimer);
				self._roTimer = setTimeout(function () {
					if (self._body.clientWidth <= 0) return;                 // 대기하는 사이 숨겨졌을 수도 있다
					self._reflow();
				}, 150);
			});
			this._ro.observe(this._body);
		}
	},

	/* 현재 배율(숫자) — 'fit'(폭맞춤)/'page'(한쪽맞춤)는 본문 크기에서 계산한다 */
	_scale() {
		if (!this._baseVp) return 1;
		var pad = 24;   // .moca_pdf_body 좌우 여백 + 스크롤바
		/* ★ 숨겨져 있으면(clientWidth 0) 배율을 다시 계산하지 않는다 — 마지막 값을 그대로 쓴다.
		   탭 전환처럼 화면이 display:none 이 되면 폭이 0 이 되는데, 그걸 배율로 삼으면
		   하한 0.1 로 눌려 **모든 쪽이 썸네일 크기**가 된다. 그 상태로 다시 보이면 화면 안에
		   118쪽이 전부 들어와 IntersectionObserver 가 전부 렌더해 버리고(썸네일 벽), 곧이어
		   제대로 된 폭으로 다시 계산되며 사라진다 — 폰에서 실제로 그렇게 보였다(2026-08-27 지적). */
		if (this._body.clientWidth <= 0) return this._scaleLast || 1;
		var s;
		if (this._zoom === 'fit') {
			s = Math.max(0.1, (this._body.clientWidth - pad) / this._baseVp.width);
		} else if (this._zoom === 'page') {
			s = Math.max(0.1, Math.min((this._body.clientWidth - pad) / this._baseVp.width,
			                           (this._body.clientHeight - pad) / this._baseVp.height));
		} else {
			var n = parseFloat(this._zoom);
			s = (isNaN(n) || n <= 0) ? 1 : n;
		}
		this._scaleLast = s;
		return s;
	},

	/* 배율·회전이 바뀌었을 때 — 자리 크기를 다시 잡고 보이는 페이지만 다시 그린다 */
	async _reflow() {
		if (!this._doc) return;
		var keep = this.getPage();
		var first = await this._doc.getPage(1);
		this._baseVp = first.getViewport({ scale: 1, rotation: this._rotation });
		var scale = this._scale();
		this._cancelAll();
		this._pageEls.forEach(function (el) {
			el.style.width  = Math.floor(this._baseVp.width  * scale) + 'px';
			el.style.height = Math.floor(this._baseVp.height * scale) + 'px';
			el.classList.add('is_pending');
			el.innerHTML = '';
			el.removeAttribute('data-rendered');
		}, this);
		this._updateZoomLabel();
		this.goPage(keep, true);
		this._renderVisible();
	},

	_renderVisible() {
		var self = this, top = this._body.scrollTop, bottom = top + this._body.clientHeight;
		this._pageEls.forEach(function (el, idx) {
			if (el.offsetTop < bottom + 300 && el.offsetTop + el.offsetHeight > top - 300) {
				self._renderPage(idx + 1);
			}
		});
	},

	/* 페이지 1장 렌더 — canvas + (옵션) 텍스트 레이어. 이미 그렸으면 건너뛴다. */
	async _renderPage(_no) {
		var el = this._pageEls[_no - 1];
		if (!el || el.getAttribute('data-rendered') === 'true' || this._tasks[_no]) return;
		var doc = this._doc;
		if (!doc) return;
		/* ★ 진입 즉시 표시를 세운다 — 아래 첫 await 전에 세우지 않으면 IntersectionObserver 와
		   goPage 가 같은 쪽을 동시에 요청했을 때 둘 다 가드를 통과해 캔버스·텍스트레이어가
		   두 벌 붙는다(실제로 겪었다: 1쪽에 텍스트레이어 2개 → 선택 텍스트가 중복). */
		this._tasks[_no] = true;
		try {
			var page = await doc.getPage(_no);
			var scale = this._scale();
			var vp = page.getViewport({ scale: scale, rotation: this._rotation });
			var dpr = Math.min(window.devicePixelRatio || 1, 2);   // 2배까지만 — 고배율에서 메모리 폭주 방지

			var canvas = document.createElement('canvas');
			canvas.width  = Math.floor(vp.width  * dpr);
			canvas.height = Math.floor(vp.height * dpr);
			canvas.style.width  = Math.floor(vp.width)  + 'px';
			canvas.style.height = Math.floor(vp.height) + 'px';

			el.style.width  = Math.floor(vp.width)  + 'px';
			el.style.height = Math.floor(vp.height) + 'px';
			el.innerHTML = '';
			el.appendChild(canvas);

			var task = page.render({
				canvasContext: canvas.getContext('2d'),
				viewport     : vp,
				transform    : dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null,
			});
			this._tasks[_no] = task;
			await task.promise;
			delete this._tasks[_no];
			el.classList.remove('is_pending');
			el.setAttribute('data-rendered', 'true');

			if (this._useText) {
				var layer = document.createElement('div');
				layer.className = 'moca_pdf_textlayer';
				// pdf.js 는 이 CSS 변수로 글자 위치를 계산한다 — 빠뜨리면 선택 영역이 어긋난다
				layer.style.setProperty('--scale-factor', String(scale));
				layer.style.setProperty('--total-scale-factor', String(scale));
				el.appendChild(layer);
				var tl = new this._pdfjs.TextLayer({
					textContentSource: page.streamTextContent(),
					container        : layer,
					viewport         : vp,
				});
				await tl.render();
			}
			/* 한 장 그릴 때마다 멀어진 쪽을 회수한다 — goPage 로 건너뛰면 스크롤 이벤트가
			   거의 안 나므로 스크롤 훅만으로는 회수 시점을 놓친다. */
			this._recycle();
		} catch (err) {
			delete this._tasks[_no];
			if (err && err.name === 'RenderingCancelledException') return;   // 배율 변경 등으로 취소 — 정상
			console.error('[pdfviewer] ' + _no + '쪽 렌더 실패', err);
		}
	},

	/* ── 가상화(캔버스 재활용) ──────────────────────────────────────
	   그리는 것만 지연시키면 절반이다 — **그린 것을 놓아주지 않으면** 스크롤할수록 쌓인다.
	   실측(118쪽 가이드): 문서를 한 번 훑자 캔버스 77장 · 8천만 픽셀 ≒ 307MB, DOM 4,962 노드.
	   폰은 이 지점에서 느려지다 탭이 죽는다. 그래서 그리드·트리와 같은 원리로
	   **보이는 구간 밖은 회수**하고 자리(placeholder)만 남긴다 — 스크롤 높이는 그대로라 위치가 튀지 않는다.
	   되돌아오면 다시 그려지는데, 그때는 문서가 이미 로컬에 있어 순간이다. */
	_recycle() {
		if (!this._pageEls.length) return;
		var keepPx   = this._body.clientHeight * 1.5;            // 화면 위·아래로 1.5화면만 살려 둔다
		var top      = this._body.scrollTop - keepPx;
		var bottom   = this._body.scrollTop + this._body.clientHeight + keepPx;
		var keepMin  = parseInt(moca.$g.nul(this.el.getAttribute('data-m-keeppages')) || '3', 10) || 3;
		var cur      = this.getPage();
		for (var i = 0; i < this._pageEls.length; i++) {
			var el = this._pageEls[i], no = i + 1;
			if (el.getAttribute('data-rendered') !== 'true') continue;
			if (Math.abs(no - cur) <= keepMin) continue;          // 현재 쪽 주변은 무조건 유지
			if (el.offsetTop < bottom && el.offsetTop + el.offsetHeight > top) continue;
			this._unmount(no);
		}
	},

	/* 한 쪽을 자리표 상태로 되돌린다(캔버스 메모리 즉시 반납). 크기는 유지 — 스크롤이 튀면 안 된다. */
	_unmount(_no) {
		var el = this._pageEls[_no - 1];
		if (!el) return;
		var t = this._tasks[_no];
		if (t && t.cancel) { try { t.cancel(); } catch (e) {} }
		delete this._tasks[_no];
		/* ★ 캔버스는 DOM 에서 떼는 것만으로는 곧바로 반납되지 않는다(GC 시점에 달렸다).
		   0×0 으로 줄여 백킹 스토어를 먼저 놓아준다 — 폰에서 체감이 다르다. */
		var c = el.querySelector('canvas');
		if (c) { c.width = 0; c.height = 0; }
		el.innerHTML = '';
		el.classList.add('is_pending');
		el.removeAttribute('data-rendered');
	},

	_cancelAll() {
		var t = this._tasks;
		// 값이 true 인 항목은 "renderTask 생성 전 예약"이라 취소할 대상이 없다(위 경합 가드)
		Object.keys(t).forEach(function (k) { if (t[k] && t[k].cancel) { try { t[k].cancel(); } catch (e) {} } });
		this._tasks = {};
	},

	/* 스크롤 위치에서 현재 쪽을 판정해 툴바·이벤트에 반영 */
	_syncCurrentPage() {
		var cur = this.getPage();
		if (cur === this._page) return;
		this._page = cur;
		if (this._tb) this._tb.querySelector('.moca_pdf_pageinput').value = String(cur);
		this._fire('data-m-onpagechange', cur);
	},

	/* 배율 표시는 **언제나 실수치(%)** 다. 폭맞춤·쪽맞춤도 결국 어떤 배율이라, "폭"/"쪽" 이라고만
	   쓰면 지금 몇 배로 보고 있는지 알 수 없다(폰 실측 지적). 맞춤 상태는 title 로 알린다. */
	_updateZoomLabel() {
		if (!this._tb) return;
		var el = this._tb.querySelector('.moca_pdf_zoomval');
		el.textContent = Math.round(this._scale() * 100) + '%';
		el.title = (this._zoom === 'fit') ? '폭 맞춤 (눌러서 다시 맞춤)'
		         : (this._zoom === 'page') ? '한 쪽 맞춤 (눌러서 폭 맞춤)'
		         : '눌러서 폭 맞춤';
	},

	/* data-m-on* 콜백 발화 — 다른 컴포넌트와 동일하게 resolveFn 으로 해석한다(eval 금지) */
	_fire(_attr, _arg) {
		var fn = moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute(_attr)));
		if (fn) { try { fn(this, _arg); } catch (e) { console.error('[pdfviewer] ' + _attr + ' 콜백 오류', e); } }
	},

	/* ── 공개 API ─────────────────────────────────────────────────── */

	/** 현재 보이는 쪽 번호(스크롤 기준). */
	getPage() {
		if (!this._pageEls.length) return 1;
		var mid = this._body.scrollTop + this._body.clientHeight / 3;
		for (var i = this._pageEls.length - 1; i >= 0; i--) {
			if (this._pageEls[i].offsetTop <= mid) return i + 1;
		}
		return 1;
	},

	/** 전체 쪽 수(문서 미로드 시 0). */
	getPageCount() { return this._doc ? this._doc.numPages : 0; },

	/** n 쪽으로 이동. */
	goPage(_no, _silent) {
		var n = parseInt(_no, 10);
		if (isNaN(n) || !this._pageEls.length) return;
		n = Math.max(1, Math.min(this.getPageCount(), n));
		this._page = n;
		this._body.scrollTop = this._pageEls[n - 1].offsetTop - 6;
		if (this._tb) this._tb.querySelector('.moca_pdf_pageinput').value = String(n);
		this._renderPage(n);
		if (!_silent) this._fire('data-m-onpagechange', n);
	},
	nextPage() { this.goPage(this.getPage() + 1); },
	prevPage() { this.goPage(this.getPage() - 1); },

	/** 배율 지정 — 'fit'(폭맞춤) | 'page'(한쪽맞춤) | 숫자(1=100%). */
	setZoom(_v) {
		this._zoom = (_v === 'fit' || _v === 'page') ? _v : (parseFloat(_v) || 1);
		this._reflow();
	},
	/** 현재 배율 설정값('fit'/'page'/숫자). 실제 픽셀 배율은 getScale(). */
	getZoom()  { return this._zoom; },
	/** 실제 적용 중인 픽셀 배율(숫자). */
	getScale() { return this._scale(); },
	zoomIn()   { this.setZoom(Math.min(5,   Math.round(this._scale() * 10) / 10 + 0.2)); },
	zoomOut()  { this.setZoom(Math.max(0.2, Math.round(this._scale() * 10) / 10 - 0.2)); },
	fitWidth() { this.setZoom('fit'); },
	fitPage()  { this.setZoom('page'); },

	/** 90° 단위 회전(누적). */
	rotate(_deg) {
		var d = parseInt(_deg, 10);
		this._rotation = (((this._rotation + (isNaN(d) ? 90 : d)) % 360) + 360) % 360;
		this._reflow();
	},
	getRotation() { return this._rotation; },

	/* 도움말 — 화면이 data-m-help 로 준 설명을 모달로 띄운다.
	     '#요소id' 면 그 요소의 innerHTML 을, 아니면 값 자체를 내용으로 쓴다.
	   화면이 안 주면 뷰어가 자기 조작법을 설명한다(폰에서는 옆 설명 패널이 접히므로 이게 유일한 안내다). */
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
		return '<b>PDF 뷰어</b>'
			+ '<ul>'
			+ '<li><b>쪽 이동</b> — ◀ ▶ 또는 쪽 번호를 입력하고 Enter</li>'
			+ '<li><b>확대·축소</b> — − ＋ · <b>배율 표시를 누르면</b> 폭 맞춤으로</li>'
			+ '<li><b>인쇄</b> — 원본 PDF 를 그대로 인쇄합니다(화면 배율·안 본 쪽과 무관)</li>'
			+ '<li><b>내려받기</b> — 원본 PDF</li>'
			+ '<li>글자를 <b>드래그해 복사</b>할 수 있고 브라우저 찾기(Ctrl+F)도 됩니다</li>'
			+ '<li>화면에 들어온 쪽만 그려서 수백 쪽 문서도 빠르게 열립니다</li>'
			+ '</ul>';
	},

	/** 도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). */
	showHelp() {
		com.alert('<div class="moca_view_help">' + this._helpHtml() + '</div>');
	},

	/** 현재 문서를 내려받는다(브라우저 기본 다운로드). */
	download() {
		/* 파일명은 엔진 공통 규칙으로 정한다 — 프록시 URL(…do?name=파일)은 경로 끝이 이름이 아니다(moca.$g.downloadName) */
		moca.$g.downloadFile(this._url, this._name, 'document.pdf');
	},

	/**
	 * 인쇄 — **원본 PDF 를 그대로** 보낸다(화면에 그린 캔버스가 아니라).
	 * 캔버스를 이미지로 떠 넣으면 화면 해상도로 굳어 글자가 흐려지고, 지연로딩이라
	 * **아직 안 그린 쪽은 빈 종이로** 나간다. 원본은 글자가 글자로 인쇄된다.
	 */
	print() {
		if (!this._url) return;
		/* ★ 폰 브라우저(안드로이드 크롬 등)는 PDF 를 화면에 그리지 못하고 **내려받아** 버린다 —
		   iframe 에 넣어도 렌더러가 없어 인쇄가 안 되고, 새 탭 폴백은 "다시 다운로드하시겠습니까?"
		   대화상자가 됐다(폰 실측). 브라우저가 스스로 밝히는 표준값(navigator.pdfViewerEnabled)으로
		   미리 판별해, 안 되는 기기에는 되는 길(내려받아 PDF 앱에서 인쇄)을 안내한다. */
		if (navigator.pdfViewerEnabled === false) {
			com.alert('이 기기의 브라우저는 PDF 를 직접 인쇄하지 못합니다.<br>'
				+ '<b>내려받기</b> 버튼으로 저장한 뒤 PDF 앱에서 인쇄해 주세요.');
			return;
		}
		moca.$g.printUrl(this._url);
	},

	/** PDFDocumentProxy 를 콜백으로 넘긴다(제품 API 직접 사용 진입점 — echart.getChart 관례). */
	getDocument(cb) { if (cb && this._doc) cb(this._doc); },
	/** 현재 PDFDocumentProxy(미로드면 null). */
	getDocumentObj() { return this._doc; },

	/** 값 = PDF URL (form.reset 등 값 위임 대응). */
	setValue(_url) { this.load(_url); },
	getValue()     { return this._url; },
	setData(_url)  { this.load(_url); },
	getData()      { return this._url; },

	/** 문서를 닫고 화면을 비운다. */
	clear() {
		this._cancelAll();
		if (this._io) { this._io.disconnect(); this._io = null; }
		this._releaseDoc();
		this._pageEls = [];
		this._url = '';
		if (this._tb) {
			this._tb.querySelector('.moca_pdf_pagetotal').textContent = '/ -';
			this._tb.querySelector('.moca_pdf_pageinput').value = '1';
		}
		this._msg('표시할 문서가 없습니다.');
	},

	/** 컴포넌트 제거 전 관찰자·렌더작업·문서를 해제한다. */
	destroy() {
		this._cancelAll();
		if (this._io) { this._io.disconnect(); this._io = null; }
		if (this._ro) { this._ro.disconnect(); this._ro = null; }
		this._releaseDoc();
		this._pageEls = [];
		this._pdfjs = null;
	},
};

/*
 * Pdfviewer — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Pdfviewer extends Component {
	constructor(div) {
		super(div);                                        // this.el = div, el._comp = this, 등록
		Object.setPrototypeOf(div, PDFVIEWER_EL_FACADE);   // 엘리먼트 직접 호출 → 인스턴스 위임(공유 facade)
		div._comp = this;
		this._renderPdfviewer();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(pdfviewerProto)) {
	Object.defineProperty(Pdfviewer.prototype, _k, {
		value: pdfviewerProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const PDFVIEWER_EL_FACADE = Component.buildElementFacade(Pdfviewer);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('pdfviewer', Pdfviewer);
