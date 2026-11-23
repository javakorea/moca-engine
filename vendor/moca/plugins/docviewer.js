/*
 * docviewer — docx-preview(Apache-2.0)로 워드 문서를 보여주는 MOCA 컴포넌트
 * --------------------------------------------------------------------------
 * 위치: vendor/moca/plugins/ — 써드파티 래퍼는 엔진 코어(js/)와 분리해 여기 둔다(§26-2).
 * 벤더 본체: vendor/docx-preview_0.4.0/docx-preview.js (+ vendor/jszip_3.10.1/jszip.min.js)
 *            docx-preview 의 UMD 는 **전역 JSZip 을 요구**하므로 로드 순서가 JSZip → docx-preview 다.
 * --------------------------------------------------------------------------
 * <div data-m-type="docviewer" id="doc_main" data-m-src="/files/계약서.docx"></div>
 *
 * - 레이아웃 재현형이다. 같은 docx 라도 mammoth 는 "의미 구조(HTML)"로 바꿔 레이아웃을 버리는데,
 *   docx-preview 는 쪽·여백·표·머리말/꼬리말을 그대로 그린다. 문서를 **보는** 것이 목적이라 이쪽을 쓴다.
 *
 * - 못 하는 것(솔직히): 편집·주석 달기·변경내용 추적 편집. 글꼴이 PC 에 없으면 대체 글꼴로 그려져
 *   줄바꿈 위치가 원본과 달라질 수 있다(워드 자체의 글꼴 대체와 같은 한계).
 *
 * - 배율은 CSS transform 으로 준다 — 벤더가 그린 쪽(page) DOM 을 건드리지 않는다.
 *
 * 속성: data-m-src(docx URL) · data-m-toolbar(기본 true) · data-m-zoom(초기 배율, 기본 "fit")
 *       data-m-header/footer(머리말·꼬리말 렌더, 기본 true) · data-m-breakpages(쪽 나눔, 기본 true)
 * 이벤트: data-m-onloaded(렌더 완료: fn(comp, {pages, url})) · data-m-onerror(실패: fn(comp, error))
 * 메서드: load(url)/setValue(url)/getValue(), loadFile(File), reload(), clear()
 *         setZoom(v)/getZoom()/zoomIn()/zoomOut()/fitWidth(), getPageCount(), getContainer()
 *         goPage(n)/getPage()/nextPage()/prevPage(), showHelp()
 *         download(), print(), destroy()
 */
const docviewerProto = {

	_vendorRoot() { return mconfig.vendorHome + '/docx-preview_0.4.0'; },

	_renderDocviewer() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		this._url  = moca.$g.nul(o.getAttribute('data-m-src')) || '';
		this._name = moca.$g.nul(o.getAttribute('data-m-name')) || '';   // 파일명 — 내려받기용(프록시 …do?name=파일 · blob URL 은 경로 끝이 이름이 아니다)
		/* 초기 배율 기본값 — PC 는 폭 맞춤, **폰은 100%**.
		   폰에서 폭 맞춤은 A4(794px)를 화면 폭에 욱여넣어 43% 가 된다 — 글씨가 읽을 수 없이 작아
		   "왜 43%로 시작하냐"는 지적을 받았다(2026-08-27). 100% 면 실제 크기로 시작하고
		   좌우는 쓸어 넘겨 본다. 폭 전체가 보고 싶으면 배율 표시(폭 맞춤 버튼)를 누른다. */
		this._zoom = moca.$g.nul(o.getAttribute('data-m-zoom')) || (moca.$g.isMobileView(o) ? '1' : 'fit');
		this._blob = null;

		if (!o.classList.contains('moca_docviewer')) o.classList.add('moca_docviewer');
		this._ensureStyle();
		this._buildDom();

		if (this._url) this.load(this._url);
		else this._msg('표시할 문서가 없습니다.');
	},

	_ensureStyle() {
		var href = mconfig.mocaHome + '/css/docviewer.css';
		if (document.querySelector('link[href="' + href + '"]')) return;
		var l = document.createElement('link');
		l.rel = 'stylesheet';
		l.href = href;
		document.head.appendChild(l);
	},

	_buildDom() {
		var self = this;
		var showToolbar = moca.$g.nul(this.el.getAttribute('data-m-toolbar')) !== 'false';
		this.el.innerHTML = '';

		if (showToolbar) {
			var tb = document.createElement('div');
			tb.className = 'moca_doc_toolbar';
			tb.innerHTML =
				  '<button type="button" class="moca_doc_btn" data-act="prev" title="이전 쪽" aria-label="이전 쪽">◀</button>'
				+ '<input type="text" class="moca_doc_pageinput" value="1" aria-label="쪽 번호" inputmode="numeric">'
				+ '<span class="moca_doc_pages">/ -</span>'
				+ '<button type="button" class="moca_doc_btn" data-act="next" title="다음 쪽" aria-label="다음 쪽">▶</button>'
				+ '<span class="moca_doc_sp"></span>'
				+ '<button type="button" class="moca_doc_btn" data-act="zoomout" title="축소">−</button>'
				+ '<button type="button" class="moca_doc_zoomval" data-act="fit" title="눌러서 폭 맞춤" aria-label="폭 맞춤">-</button>'
				+ '<button type="button" class="moca_doc_btn" data-act="zoomin" title="확대">＋</button>'
				+ '<button type="button" class="moca_doc_btn moca_view_print" data-act="print" title="인쇄" aria-label="인쇄"></button>'
				+ '<button type="button" class="moca_doc_btn moca_view_down" data-act="download" title="내려받기"></button>';
			this.el.appendChild(tb);
			this._tb = tb;
			tb.addEventListener('click', function (e) {
				var b = e.target.closest('button[data-act]');
				if (!b) return;
				var a = b.getAttribute('data-act');
				if (a === 'zoomin') self.zoomIn();
				else if (a === 'zoomout') self.zoomOut();
				else if (a === 'fit') self.fitWidth();
				else if (a === 'prev') self.prevPage();
				else if (a === 'next') self.nextPage();
				else if (a === 'print') self.print();
				else if (a === 'help') self.showHelp();
				else if (a === 'download') self.download();
			});
			var inp = tb.querySelector('.moca_doc_pageinput');
			inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') self.goPage(parseInt(inp.value, 10)); });
			inp.addEventListener('blur',    function ()  { self.goPage(parseInt(inp.value, 10)); });
		}

		var body = document.createElement('div');
		body.className = 'moca_doc_body';
		body.tabIndex = 0;
		this.el.appendChild(body);
		this._body = body;
		/* 잡고 끌 수 있는 두꺼운 스크롤바 — 폰 기본 오버레이 막대는 얇고 사라져 못 잡는다(§79-8) */
		moca.$g.attachDragScrollbar(body);

		// 스크롤 위치 → 현재 쪽 표시 갱신
		body.addEventListener('scroll', function () {
			if (self._posTimer) return;
			self._posTimer = setTimeout(function () { self._posTimer = null; self._syncPage(); }, 150);
		});

		// 벤더가 그린 결과가 들어갈 자리 — 배율(transform)은 이 래퍼에만 건다
		var stage = document.createElement('div');
		stage.className = 'moca_doc_stage';
		body.appendChild(stage);
		this._stage = stage;

		// 문서 스타일(벤더가 <style> 을 넣는다)이 화면 전체로 새지 않도록 전용 자리를 준다
		var styleBox = document.createElement('div');
		styleBox.className = 'moca_doc_styles';
		this.el.appendChild(styleBox);
		this._styleBox = styleBox;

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
		d.className = 'moca_doc_msg' + (_isError ? ' is_error' : '');
		d.textContent = _text;
		this._stage.appendChild(d);
	},

	/* ── 로드·렌더 ───────────────────────────────────────────────── */

	/** URL 에서 docx 를 연다. */
	async load(_url) {
		if (!_url) { this.clear(); return; }
		this._url = _url;
		this._msg('문서를 불러오는 중입니다…');
		try {
			var res = await fetch(_url);
			if (!res.ok) throw new Error('HTTP ' + res.status);
			this._blob = await res.blob();
			await this._render();
		} catch (err) {
			console.error('[docviewer] 로드 실패', err);
			this._msg('문서를 불러오지 못했습니다. (' + (err && err.message ? err.message : err) + ')', true);
			this._fire('data-m-onerror', err);
		}
	},

	/** 사용자가 고른 File 을 그대로 연다(서버 업로드 없이). */
	async loadFile(_file) {
		if (!_file) return;
		this._url = '';
		this._blob = _file;
		this._msg('문서를 읽는 중입니다…');
		try { await this._render(); }
		catch (err) {
			console.error('[docviewer] 파일 읽기 실패', err);
			this._msg('문서를 읽지 못했습니다. (' + (err && err.message ? err.message : err) + ')', true);
			this._fire('data-m-onerror', err);
		}
	},

	reload() { if (this._url) this.load(this._url); },

	async _render() {
		if (typeof docx === 'undefined' || !docx.renderAsync) {
			console.error('[docviewer] docx-preview 미로드 — 벤더 스크립트 로드 순서(JSZip → docx-preview) 확인');
			this._msg('워드 렌더러를 불러오지 못했습니다.', true);
			return;
		}
		var o = this.el;
		var bool = function (_a, _d) { var v = moca.$g.nul(o.getAttribute(_a)); return v == null ? _d : (v !== 'false'); };

		this._stage.innerHTML = '';
		this._styleBox.innerHTML = '';
		/* ★ 폰은 **흐름(reflow) 모드**로 그린다 — 쪽(A4 794px)을 재현하면 폭 맞춤은 43%라 못 읽고
		   100% 는 좌우가 잘린다(둘 다 폰 실측 지적). 쪽 모양을 포기하고 글을 화면 폭에 흘리면
		   글자는 실제 크기, 가로 스크롤은 없다 — 웹페이지처럼 읽힌다. PC 는 종전대로 쪽 재현. */
		this._flow = moca.$g.isMobileView(o);
		o.classList.toggle('is_flow', this._flow);
		await docx.renderAsync(this._blob, this._stage, this._styleBox, {
			className        : 'moca_docx',      // 벤더가 붙이는 클래스 접두사(우리 CSS 가 이걸로 스코프한다)
			inWrapper        : true,
			breakPages       : this._flow ? false : bool('data-m-breakpages', true),
			renderHeaders    : this._flow ? false : bool('data-m-header', true),
			renderFooters    : this._flow ? false : bool('data-m-footer', true),
			renderFootnotes  : true,
			renderEndnotes   : true,
			ignoreWidth      : this._flow,
			ignoreHeight     : this._flow,
			useBase64URL     : true,             // 이미지가 blob: URL 수명에 얽히지 않게 한다
		});
		this._applyZoom();
		var pages = this.getPageCount();
		if (this._tb) {
			this._tb.querySelector('.moca_doc_pages').textContent = '/ ' + (pages || '-');
			this._tb.querySelector('.moca_doc_pageinput').value = '1';
		}
		this._fire('data-m-onloaded', { pages: pages, url: this._url });
	},

	/* 스크롤 위치에서 현재 쪽을 알아내 입력칸에 반영한다(쪽 나눔이 꺼져 있으면 1쪽뿐이라 의미 없음) */
	_syncPage() {
		if (!this._tb) return;
		var pages = this._stage.querySelectorAll('section');
		if (pages.length < 2) return;
		var top = this._body.getBoundingClientRect().top;
		var cur = 1;
		for (var i = 0; i < pages.length; i++) {
			if (pages[i].getBoundingClientRect().bottom > top + 8) { cur = i + 1; break; }
			cur = i + 1;
		}
		this._tb.querySelector('.moca_doc_pageinput').value = String(cur);
	},

	/* 배율 — 벤더가 그린 쪽 DOM 은 건드리지 않고 래퍼에 transform 만 건다 */
	/* 배율 — **자리(레이아웃)와 그림(transform)을 분리**한다.
	     · 안쪽(벤더 wrapper)에 transform: scale 을 건다 — 그림만 줄인다
	     · 바깥(stage)에는 줄어든 크기를 width/height 로 준다 — 자리를 정확히 차지한다
	   한 요소에 둘을 같이 걸면 **레이아웃 폭 × scale** 로 두 번 줄어든다(실측: 축소 시 좌 102 / 우 260 로 어긋났다).
	   기준점은 왼쪽 위 — 'top center' 로 두면 레이아웃 폭이 그대로라 시각적 중심이 원본 폭의 절반에
	   남아 문서가 오른쪽으로 치우쳐 보인다(폰 실측 지적, 2026-08-27). 남는 폭은 좌우 여백으로 나눈다.
	   크기 기준은 **감싼 것까지 포함한 실제 폭** — 벤더 wrapper 가 쪽 둘레에 자체 여백을 둔다. */
	_applyZoom() {
		var inner = this._stage.firstElementChild;
		if (!inner) return;

		/* 흐름 모드(폰) — transform 은 폭을 유지한 채 그림만 줄여 반응형이 깨진다.
		   CSS zoom 은 **레이아웃째** 커지므로 글자가 커지면 그만큼 다시 흘러내린다(가로 스크롤 없음). */
		if (this._flow) {
			var fscale = this._zoom === 'fit' ? 1 : (parseFloat(this._zoom) || 1);
			/* 흐름 모드의 배율은 80~250% 로 묶는다 — zoom 은 레이아웃 폭을 1/배율로 넓히므로,
			   쪽 모드 하한(20%)까지 내리면 줄이 옆으로 5배 길어지며 깨알이 된다(폰 실측 — "비율이 깨졌다"). */
			fscale = Math.min(2.5, Math.max(0.8, fscale));
			this._zoom  = String(fscale);          // − 연타로 내부값만 계속 내려가는 것 방지
			this._scale = fscale;
			inner.style.transform = 'none';
			this._stage.style.cssText = '';
			this._stage.style.zoom = fscale;
			if (this._tb) this._tb.querySelector('.moca_doc_zoomval').textContent = Math.round(fscale * 100) + '%';
			return;
		}

		inner.style.transform = 'none';
		inner.style.width = '';                    // 이전 적용값을 지우고 자연 폭으로 잰다
		/* ★ 기준 폭은 stage 를 **max-content 로 수축시킨 뒤** 잰다 — 폭을 비워두면(auto) wrapper 가
		   칸 폭만큼 넓게 잡혀 scrollWidth 가 "문서 폭"이 아니라 "화면 폭"이 된다. 그 과대 폭으로
		   자리를 잡으면 확대할수록 stage 만 넓어지고 문서는 그 안 가운데 = 오른쪽으로 밀렸다
		   (PC 팝업 실측: 118% 에서 왼쪽 빈 공간 + 오른쪽 잘림 — "확대할수록 오른쪽으로 갑니다"). */
		this._stage.style.width = 'max-content';
		this._stage.style.height = '';
		this._stage.style.marginLeft = '0px';
		var naturalW = inner.scrollWidth  || inner.offsetWidth;
		var naturalH = inner.scrollHeight || inner.offsetHeight;

		var scale;
		if (this._zoom === 'fit') {
			var avail = this._body.clientWidth - 24;
			scale = (naturalW > 0 && avail > 0) ? Math.max(0.2, avail / naturalW) : 1;
		} else {
			scale = parseFloat(this._zoom) || 1;
		}
		this._scale = scale;

		inner.style.transform = 'scale(' + scale + ')';
		inner.style.transformOrigin = 'top left';
		/* ★ wrapper 의 **레이아웃 폭을 문서 폭으로 고정**한다 — 비워두면(auto) 아래에서 넓힌
		   stage 폭(원본×배율)을 따라가고, 그 위에 배율이 또 곱해져 시각 폭이 원본×배율² 이 된다.
		   wrapper 는 flex 중앙정렬이라 종이가 그 과대 폭의 가운데 = 확대할수록 오른쪽으로 밀렸다
		   (실측 170%: wrapper 시각 2302px, 종이 좌 475 — "확대할수록 오른쪽으로 갑니다"). */
		inner.style.width = naturalW + 'px';
		this._stage.style.transform = 'none';
		this._stage.style.width  = Math.ceil(naturalW * scale) + 'px';
		this._stage.style.height = Math.ceil(naturalH * scale) + 'px';
		this._stage.style.overflow = 'hidden';
		var space = Math.max(0, (this._body.clientWidth - naturalW * scale) / 2);
		this._stage.style.marginLeft = Math.round(space) + 'px';

		/* ★ 마지막으로 **쪽(section) 자체**를 기준으로 미세 보정한다.
		   벤더 wrapper 가 쪽 둘레에 좌우가 다른 여백을 두기 때문에, 자리를 정확히 가운데 놓아도
		   눈에는 쪽이 치우쳐 보인다(실측: 좌 54 / 우 77). 사용자가 보는 것은 쪽이므로 그것을 맞춘다.
		   문서가 화면보다 넓을 때(space 0)는 보정하지 않는다 — 그때는 가로로 스크롤해서 본다. */
		if (space > 0) {
			var pg = this._stage.querySelector('section');
			if (pg) {
				var pr = pg.getBoundingClientRect(), br = this._body.getBoundingClientRect();
				var diff = ((br.right - pr.right) - (pr.left - br.left)) / 2;
				if (Math.abs(diff) > 1) this._stage.style.marginLeft = Math.round(Math.max(0, space + diff)) + 'px';
			}
		}
		if (this._tb) this._tb.querySelector('.moca_doc_zoomval').textContent = Math.round(scale * 100) + '%';
	},

	_fire(_attr, _arg) {
		var fn = moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute(_attr)));
		if (fn) { try { fn(this, _arg); } catch (e) { console.error('[docviewer] ' + _attr + ' 콜백 오류', e); } }
	},

	/* ── 공개 API ─────────────────────────────────────────────────── */

	setValue(_url) { this.load(_url); },
	getValue()     { return this._url; },
	setData(_url)  { this.load(_url); },
	getData()      { return this._url; },

	/** 렌더된 쪽 수(breakPages=false 면 1). */
	getPageCount() { return this._stage.querySelectorAll('section').length; },

	/** 지정 쪽으로 스크롤한다(1부터). 배율이 걸려 있어도 화면 좌표 기준이라 그대로 맞는다. */
	goPage(_n) {
		var pages = this._stage.querySelectorAll('section');
		if (!pages.length) return;
		var n = Math.max(1, Math.min(pages.length, parseInt(_n, 10) || 1));
		this._body.scrollTop += pages[n - 1].getBoundingClientRect().top - this._body.getBoundingClientRect().top;
		if (this._tb) this._tb.querySelector('.moca_doc_pageinput').value = String(n);
	},
	/** 현재 보이는 쪽 번호. */
	getPage() { return this._tb ? (parseInt(this._tb.querySelector('.moca_doc_pageinput').value, 10) || 1) : 1; },
	nextPage() { this.goPage(this.getPage() + 1); },
	prevPage() { this.goPage(this.getPage() - 1); },
	/** 벤더가 그린 결과가 들어 있는 요소(제품 DOM 직접 접근 진입점). */
	getContainer() { return this._stage; },

	/** 배율 — "fit"(폭맞춤) 또는 숫자(1=100%). */
	setZoom(_v) { this._zoom = (_v === 'fit') ? 'fit' : (parseFloat(_v) || 1); this._applyZoom(); },
	getZoom()   { return this._zoom; },
	zoomIn()    { this.setZoom(Math.min(4, (this._scale || 1) + 0.2)); },
	zoomOut()   { this.setZoom(Math.max(0.2, (this._scale || 1) - 0.2)); },
	fitWidth()  { this.setZoom('fit'); },

	/** 원본 파일 내려받기(URL 로 연 경우). */
	download() {
		/* 파일명은 엔진 공통 규칙으로 정한다 — 프록시 URL(…do?name=파일)은 경로 끝이 이름이 아니다(moca.$g.downloadName) */
		moca.$g.downloadFile(this._url, this._name, 'document.docx');
	},

	/** 문서만 인쇄 — 새 창에 렌더 결과와 문서 스타일을 그대로 옮겨 인쇄한다. */
	print() {
		/* 배율(transform)은 stage 에 걸려 있고 여기서는 그 **안쪽만** 가져오므로 인쇄물은 언제나 실제 크기다.
		   ★ 화면용 장식을 종이 규격으로 되돌리는 CSS 를 벤더 스타일 **뒤에** 둔다 — 없으면
		   body 여백 8px + wrapper 패딩 30px + 쪽 사이 30px + 그림자가 그대로 인쇄돼, 쪽(1123px)이
		   A4 와 어긋나고 쪽나눔도 없어 2쪽 문서가 5쪽으로 흩어졌다(폰 실측 — 첫 장이 거의 빈 종이). */
		var css = '<style>@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff}'
			/* transform·width 인라인(화면 배율)이 innerHTML 에 딸려온다 — 인쇄물은 실제 크기여야 하므로 무력화 */
			+ '.moca_docx-wrapper{display:block!important;padding:0!important;background:none!important;transform:none!important;width:auto!important}'
			+ '.moca_docx-wrapper>section{margin:0 auto!important;box-shadow:none!important;page-break-after:always}'
			+ '.moca_docx-wrapper>section:last-child{page-break-after:auto}</style>';
		moca.$g.printHtml('<!doctype html><html><head><meta charset="utf-8"><title>'
			+ moca.$g.escapeHtml(this._url.split('/').pop() || '문서') + '</title>'
			+ this._styleBox.innerHTML + css + '</head><body>' + this._stage.innerHTML + '</body></html>');
	},

	clear() {
		this._blob = null; this._url = '';
		this._styleBox.innerHTML = '';
		this._msg('표시할 문서가 없습니다.');
		if (this._tb) {
			this._tb.querySelector('.moca_doc_pages').textContent = '/ -';
			this._tb.querySelector('.moca_doc_pageinput').value = '1';
		}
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
		return '<b>워드 뷰어</b>'
			+ '<ul>'
			+ '<li><b>쪽 이동</b> — ◀ ▶ 또는 쪽 번호를 입력하고 Enter</li>'
			+ '<li><b>확대·축소</b> − ＋ · <b>배율 표시를 누르면</b> 폭 맞춤으로</li>'
			+ '<li><b>인쇄</b> — 툴바 없이 문서만, 화면 배율과 무관하게 실제 크기로</li>'
			+ '<li><b>내려받기</b> — 원본 docx</li>'
			+ '<li>쪽·표·머리말/꼬리말을 원본 레이아웃대로 그립니다</li>'
			+ '<li>PC 에 없는 글꼴은 대체되어 줄바꿈이 원본과 달라질 수 있습니다</li>'
			+ '</ul>';
	},

	/** 도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). */
	showHelp() {
		com.alert('<div class="moca_view_help">' + this._helpHtml() + '</div>');
	},
	destroy() {
		if (this._ro) { this._ro.disconnect(); this._ro = null; }
		this._blob = null;
		this._stage.innerHTML = '';
		this._styleBox.innerHTML = '';
	},
};

/*
 * Docviewer — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Docviewer extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, DOCVIEWER_EL_FACADE);
		div._comp = this;
		this._renderDocviewer();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(docviewerProto)) {
	Object.defineProperty(Docviewer.prototype, _k, {
		value: docviewerProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const DOCVIEWER_EL_FACADE = Component.buildElementFacade(Docviewer);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('docviewer', Docviewer);
