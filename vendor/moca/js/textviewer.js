/*
 * textviewer — 텍스트·XML 뷰어 컴포넌트
 * --------------------------------------------------------------------------
 * 위치: js/ — 써드파티 의존이 없다(플러그인이 아니다). 파싱·렌더 전부 엔진 코드다.
 * 스타일만 css/textviewer.css 로 분리해 컴포넌트가 <link> 를 주입한다(뷰어 3형제 공통 방침).
 * --------------------------------------------------------------------------
 * <div data-m-type="textviewer" id="txv_main" data-m-src="/logs/app.log"></div>
 *
 * - 로그·설정·전문(電文)·XML 처럼 "그대로 봐야 하는" 파일을 화면에서 연다.
 *
 * - ★ 인코딩 : 국내 업무파일은 EUC-KR(CP949)이 흔해서 UTF-8 로만 읽으면 전부 깨진다.
 *   그래서 **바이트로 받아서(ArrayBuffer) 판별 후 디코딩**한다:
 *     ① UTF-8 BOM 이 있으면 UTF-8
 *     ② 없으면 UTF-8 엄격모드(fatal)로 시도 — 성공하면 UTF-8
 *     ③ 실패하면 EUC-KR 로 디코딩(사실상 CP949)
 *   화면이 아는 값이 있으면 data-m-encoding 으로 못박을 수 있다.
 *
 * - ★ 큰 파일 : 수십만 줄짜리 로그를 통째로 DOM 에 넣으면 브라우저가 멈춘다.
 *   보이는 구간만 그리고 위·아래는 빈 여백(spacer)으로 높이를 맞추는 창(window) 렌더를 쓴다.
 *
 * - XML·HTML 트리 모드 : 들여쓰기·접기(▸/▾)가 되는 트리로 그린다.
 *   **HTML 소스도 같은 트리로 본다** — HTML 은 닫지 않는 태그(<br>·<img>)가 흔해 application/xml 로는
 *   parsererror 가 나므로, HTML 로 보이면 text/html 파서를 쓰고 XML 파싱이 실패해도 HTML 로 재시도한다.
 *   그래도 해석이 안 되면 조용히 텍스트 모드로 떨어뜨리고 사유를 알린다 — 파일을 못 여는 것보다 낫다.
 *
 * 속성: data-m-src(파일 URL) · data-m-mode(auto 기본 · text · xml — xml 이 HTML 도 담당) · data-m-encoding(auto 기본 · utf-8 · euc-kr)
 *       data-m-linenumber(줄번호, 기본 true) · data-m-wrap(줄바꿈, 기본 false) · data-m-toolbar(기본 true)
 *       data-m-zoom(초기 배율, 1 = 100%)
 * 이벤트: data-m-onloaded(로드 완료: fn(comp, {lines, bytes, encoding, mode}))
 *         data-m-onerror(로드 실패: fn(comp, error))
 * 메서드: setValue(text)/getValue(), load(url), reload(), clear()
 *         setMode(mode)/getMode(), setEncoding(enc)/getEncoding(), setWrap(bool)/setLineNumber(bool)
 *         find(keyword)/findNext()/findPrev()/clearFind(), goLine(n), getLineCount(), copy(), download()
 */
const textviewerProto = {

	_renderTextviewer() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		this._text     = '';
		this._lines    = [];
		this._buffer   = null;     // 원본 바이트 — 인코딩을 바꿔 다시 디코딩할 때 쓴다
		this._url      = moca.$g.nul(o.getAttribute('data-m-src')) || '';
		this._name     = moca.$g.nul(o.getAttribute('data-m-name')) || '';   // 파일명 — 내려받기·바이너리 안내용(프록시·blob URL 은 경로에 이름이 없다)
		this._mode     = moca.$g.nul(o.getAttribute('data-m-mode')) || 'auto';
		this._encoding = moca.$g.nul(o.getAttribute('data-m-encoding')) || 'auto';
		this._wrap     = moca.$g.nul(o.getAttribute('data-m-wrap')) === 'true';
		this._lineNo   = moca.$g.nul(o.getAttribute('data-m-linenumber')) !== 'false';
		this._hits     = [];
		this._hitIdx   = -1;
		this._keyword  = '';
		this._zoom     = parseFloat(moca.$g.nul(o.getAttribute('data-m-zoom'))) || 1;

		if (!o.classList.contains('moca_textviewer')) o.classList.add('moca_textviewer');
		this._ensureStyle();
		this._buildDom();

		if (this._zoom !== 1) this.setZoom(this._zoom);   // 화면이 배율을 지정했으면 먼저 반영
		if (this._url) this.load(this._url);
		else this._msg('표시할 파일이 없습니다.');
	},

	_ensureStyle() {
		var href = mconfig.mocaHome + '/css/textviewer.css';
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
			tb.className = 'moca_txv_toolbar';
			tb.innerHTML =
				/* ★ type="search" + enterkeyhint — 폰 키보드에 [검색] 이 뜨고 지우기(×)도 생긴다.
				   Enter 만 믿지 않는다: 안드로이드 IME 는 조합 중 keydown 의 key 를 주지 않을 때가 있어
				   "Enter 를 눌렀는데 아무 일도 안 난다"가 된다(폰 지적). 그래서 **포커스가 빠질 때**와 ▲▼ 로도 찾는다. */
				  '<input type="search" class="moca_txv_find" placeholder="찾기" aria-label="찾기"'
				+ ' enterkeyhint="search" inputmode="search" autocomplete="off">'
				+ '<span class="moca_txv_hits">-</span>'
				+ '<button type="button" class="moca_txv_btn" data-act="prev" title="이전 찾기">▲</button>'
				+ '<button type="button" class="moca_txv_btn" data-act="next" title="다음 찾기">▼</button>'
				+ '<span class="moca_txv_sp"></span>'
				+ '<select class="moca_txv_sel" data-act="encoding" aria-label="인코딩">'
				+   '<option value="auto">인코딩: 자동</option><option value="utf-8">인코딩: UTF-8</option><option value="euc-kr">인코딩: EUC-KR</option>'
				+ '</select>'
				+ '<select class="moca_txv_sel" data-act="mode" aria-label="보기 모드">'
				+   '<option value="text">보기: 소스</option><option value="xml">보기: 트리</option>'
				+ '</select>'
				/* 확대·축소 — 배율 표시가 곧 [100% 로 되돌리기] 버튼이다(pdfviewer 와 같은 규약) */
				+ '<button type="button" class="moca_txv_btn" data-act="zoomout" title="축소" aria-label="축소">−</button>'
				+ '<button type="button" class="moca_txv_zoomval" data-act="zoomreset" title="눌러서 100%" aria-label="배율">100%</button>'
				+ '<button type="button" class="moca_txv_btn" data-act="zoomin" title="확대" aria-label="확대">＋</button>'
				+ '<button type="button" class="moca_txv_btn moca_view_down" data-act="download" title="내려받기"></button>';
			this.el.appendChild(tb);
			this._tb = tb;

			/* 검색어가 바뀌었으면 먼저 찾고, 같으면 다음/이전으로 넘어간다 —
			   "입력만 하고 ▼ 를 눌렀는데 아무 일도 안 난다"를 없앤다(찾기를 안 돌린 상태였다).
			   ★ 찾기 버튼(🔍)은 없앴다 — 입력칸에서 **포커스가 빠지면** 알아서 찾고, ▲▼ 로도 찾힌다.
			     그래서 ▲▼ 를 누르면 blur 가 **먼저** 일어나 찾기가 돌고, 이어서 클릭이 들어온다.
			     그대로 두면 클릭이 다음 항목으로 넘겨 **첫 항목을 건너뛴다** — 방금 찾은 직후(400ms)의
			     이동 요청은 무시한다. 연타는 그 뒤부터 정상 동작한다. */
			var fi;
			var lastFindAt = 0;
			var doFind = function () { lastFindAt = Date.now(); self.find(fi.value); };
			var step = function (_dir) {
				if (self._keyword !== fi.value) { doFind(); return; }              // find 가 첫 일치로 이동한다
				if (Date.now() - lastFindAt < 400) return;                         // 방금 찾았다 — 첫 항목을 건너뛰지 않는다
				if (_dir < 0) self.findPrev(); else self.findNext();
			};

			tb.addEventListener('click', function (e) {
				var b = e.target.closest('button[data-act]');
				if (!b) return;
				var a = b.getAttribute('data-act');
				if (a === 'next') step(1);
				else if (a === 'prev') step(-1);
				else if (a === 'zoomin')    self.zoomIn();
				else if (a === 'zoomout')   self.zoomOut();
				else if (a === 'zoomreset') self.setZoom(1);
				else if (a === 'download') self.download();
			});
			tb.addEventListener('change', function (e) {
				var s = e.target.closest('select[data-act]');
				if (!s) return;
				if (s.getAttribute('data-act') === 'encoding') self.setEncoding(s.value);
				else self.setMode(s.value);
			});
			fi = tb.querySelector('.moca_txv_find');
			/* ★ 폰 키보드의 [검색]은 keydown 과 search 를 **둘 다** 던진다.
			   그대로 두면 한 번 눌렀는데 찾기가 두 번 돌아 **두 번째 일치부터** 선택된다
			   (실제로 "info 치면 두 번째부터 선택된다"는 지적을 받았다, 2026-08-27).
			   입력칸에서 오는 실행만 짧은 시간 안에서 한 번으로 묶는다 — ▲▼ 버튼 연타는 그대로 동작한다. */
			var fireFromInput = function () {
				if (Date.now() - lastFindAt < 400) return;   // [검색]은 keydown·search 를 둘 다 던진다 — 한 번으로 묶는다
				if (self._keyword !== fi.value) doFind();
				else { lastFindAt = 0; step(1); }            // 같은 낱말로 다시 누르면 다음 항목으로
			};
			/* Enter 는 keyCode 까지 함께 본다(폰 IME 가 key 를 안 줄 때가 있다) */
			fi.addEventListener('keydown', function (e) {
				if (e.key === 'Enter' || e.keyCode === 13) fireFromInput();
			});
			/* type="search" 는 폰 키보드의 [검색]·지우기(×)에서 이 이벤트를 준다 */
			fi.addEventListener('search', fireFromInput);
			/* ★ 포커스가 빠지면 알아서 찾는다 — 찾기 버튼을 없앤 대신이다(폰에서 자리를 아낀다) */
			fi.addEventListener('blur', function () {
				if (self._keyword !== fi.value) doFind();
			});
		}

		var body = document.createElement('div');
		body.className = 'moca_txv_body';
		body.tabIndex = 0;
		this.el.appendChild(body);
		this._body = body;
		/* 잡고 끌 수 있는 두꺼운 스크롤바 — 폰 기본 오버레이 막대는 얇고 사라져 못 잡는다(§79-8) */
		moca.$g.attachDragScrollbar(body);

		// 창(window) 렌더 — 스크롤할 때마다 보이는 구간만 다시 그린다
		body.addEventListener('scroll', function () {
			if (self._mode === 'xml') return;      // 트리는 전체를 한 번에 그린다
			if (self._raf) return;
			self._raf = requestAnimationFrame(function () { self._raf = null; self._paint(); });
		});
	},

	_msg(_text, _isError) {
		this._body.innerHTML = '';
		var d = document.createElement('div');
		d.className = 'moca_txv_msg' + (_isError ? ' is_error' : '');
		d.textContent = _text;
		this._body.appendChild(d);
	},

	/* ── 로드·디코딩 ─────────────────────────────────────────────── */

	/** 파일을 연다(바이트로 받아 인코딩을 판별해 디코딩한다 — 파일 머리 주석 참조). */
	async load(_url) {
		if (!_url) { this.clear(); return; }
		this._url = _url;
		this._msg('파일을 불러오는 중입니다…');
		try {
			var res = await fetch(_url);
			if (!res.ok) throw new Error('HTTP ' + res.status);
			this._buffer = await res.arrayBuffer();
			/* ★ 바이너리 판별 — 이 뷰어는 "담당 뷰어가 없는 온갖 확장자"의 최종 수신자다(viewerTypeForFile
			   가 미지 확장자를 여기로 위임, 2026-08-28). 텍스트가 아니면 깨진 글자를 그리는 대신
			   **내려받기로 전환**한다. UTF-16(BOM)은 NUL 바이트가 많아도 텍스트다 — 먼저 걸러낸다. */
			if (this._isBinary(new Uint8Array(this._buffer))) { this._binaryFallback(); return; }
			this._decode();
			this._fire('data-m-onloaded', {
				lines: this._lines.length, bytes: this._buffer.byteLength,
				encoding: this._usedEncoding, mode: this._effectiveMode(),
			});
		} catch (err) {
			console.error('[textviewer] 로드 실패', err);
			this._msg('파일을 불러오지 못했습니다. (' + (err && err.message ? err.message : err) + ')', true);
			this._fire('data-m-onerror', err);
		}
	},

	/** 같은 파일을 다시 연다. */
	reload() { if (this._url) this.load(this._url); },

	/* 바이트 → 문자열. 판별 규칙은 파일 머리 주석의 ①②③ 그대로. */
	_decode() {
		var buf = this._buffer;
		if (!buf) return;
		var bytes = new Uint8Array(buf);
		var enc = this._encoding;

		if (enc === 'auto') {
			if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
				enc = 'utf-8';
			} else if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
				enc = 'utf-16le';        // 엑셀 「유니코드 텍스트」 내보내기 등 — NUL 이 섞여도 텍스트다
			} else if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
				enc = 'utf-16be';
			} else {
				try {
					new TextDecoder('utf-8', { fatal: true }).decode(buf);
					enc = 'utf-8';
				} catch (e) {
					enc = 'euc-kr';
				}
			}
		}
		this._usedEncoding = enc;
		var txt;
		try { txt = new TextDecoder(enc).decode(buf); }
		catch (e) { txt = new TextDecoder('utf-8').decode(buf); this._usedEncoding = 'utf-8'; }
		if (txt.charCodeAt(0) === 0xFEFF) txt = txt.slice(1);      // BOM 문자 제거

		this.setValue(txt);
		if (this._tb) this._tb.querySelector('select[data-act="encoding"]').value = this._encoding;
	},

	/* ── 렌더 ────────────────────────────────────────────────────── */

	/* auto 모드의 실제 판정 — 확장자와 내용 첫 글자를 함께 본다.
	 *
	 * ★ HTML·XML 은 **트리가 기본**이다. 구조를 접었다 펴며 훑는 것이 첫 화면으로 가장 쓸모 있고,
	 *   원문이 필요하면 툴바에서 「보기: 소스」 한 번이면 된다.
	 * ★ 한때 HTML 기본을 소스로 돌린 적이 있다(2026-08-31) — 트리가 <script> 안의 코드를 텍스트 노드
	 *   하나로 뭉쳐 한 줄로 보여줬기 때문이다. 그건 트리 렌더 쪽을 고쳐서 해결했으므로
	 *   (여러 줄 텍스트는 들여쓴 블록 + white-space:pre-wrap + 접기) 기본을 되돌렸다.
	 *   즉 **증상의 원인을 고쳤지 기본값으로 피해 가지 않는다.** */
	_effectiveMode() {
		if (this._mode !== 'auto') return this._mode;
		var u = (this._url || '').toLowerCase().split('?')[0];
		if (/\.(xml|xsd|xsl|svg|rss|wsdl|pom|config|html?|xhtml)$/.test(u)) return 'xml';   // xml 모드가 HTML 도 그린다
		return /^\s*<\?xml|^\s*<[a-zA-Z]/.test(this._text.slice(0, 200)) ? 'xml' : 'text';
	},

	/* 셀렉트를 **지금 보고 있는 모드**에 맞춘다.
	   ★ 목록에 「자동」을 두지 않는다(2026-08-31 지적: "트리가 있는데 소스 보기 옵션이 왜 필요하냐").
	     자동은 결국 둘 중 하나로 풀리므로, 목록에 두면 사용자가 판단할 상태만 하나 늘고
	     「자동」과 「트리」가 같은 화면을 뜻하는 이름 두 개가 된다.
	     자동 판정(_effectiveMode)은 남는다 — 처음에 어느 쪽으로 열지를 정하는 몫이다.
	   ★ data-m-mode="auto" 도 그대로 유효하다(화면이 지정하는 초기값). */
	_syncModeLabel() {
		if (!this._tb) return;
		var sel = this._tb.querySelector('select[data-act="mode"]');
		if (!sel) return;
		sel.value = this._effectiveMode();   // 자동으로 풀린 결과가 그대로 보인다
	},

	_render() {
		this._hits = []; this._hitIdx = -1;
		if (this._tb) {
			this._tb.querySelector('.moca_txv_hits').textContent = '-';
		}
		if (!this._text) { this._msg('내용이 비어 있습니다.'); return; }
		this._syncModeLabel();
		if (this._effectiveMode() === 'xml') this._renderXml();
		else this._renderText();
	},

	/* 텍스트 — 보이는 구간만 그리고 위·아래는 여백으로 높이를 맞춘다(창 렌더) */
	_renderText() {
		this._body.innerHTML =
			  '<div class="moca_txv_pad_top"></div>'
			+ '<div class="moca_txv_lines"></div>'
			+ '<div class="moca_txv_pad_bottom"></div>';
		this._padTop = this._body.querySelector('.moca_txv_pad_top');
		this._padBot = this._body.querySelector('.moca_txv_pad_bottom');
		this._linesEl = this._body.querySelector('.moca_txv_lines');
		this.el.classList.toggle('is_wrap', this._wrap);
		this.el.classList.toggle('is_lineno', this._lineNo);
		this._body.scrollTop = 0;
		this._pFirst = this._pLast = this._pLh = this._pCur = null;   // 그린 구간 기억을 지운다(위 _paint 의 건너뛰기 조건)
		this._paint();
	},

	/* 한 줄 높이는 CSS 가 정한다(고정) — 그 값으로 어느 구간을 그릴지 계산한다.
	   ★ 이 값이 틀리면 위·아래 자리표(spacer) 높이가 통째로 어긋나 **스크롤이 폭주한다.**
	     폰에서 한 번 튕겼더니 끝없이 위로 올라갔다는 지적(2026-08-27)의 뿌리가 이것이었다:
	     전용 스타일시트는 컴포넌트가 <link> 로 주입하는데, 그게 적용되기 전에 재면
	     엉뚱한 값이 나오고(실측 189px, 실제 20px) 그대로 캐시돼 계속 쓰인다.
	   그래서 ① **이미 그려진 진짜 줄**이 있으면 그것으로 매번 보정하고,
	         ② 상식 범위를 벗어난 값은 캐시하지 않는다(다음 기회에 다시 잰다). */
	_lineHeight() {
		var real = this._linesEl && this._linesEl.querySelector('.moca_txv_line');
		if (real) {
			var rh = real.offsetHeight;
			if (rh >= 10 && rh <= 60) { this._lh = rh; return rh; }
		}
		if (this._lh) return this._lh;

		var probe = document.createElement('div');
		probe.className = 'moca_txv_line';
		probe.innerHTML = '<span class="moca_txv_no">1</span><span class="moca_txv_tx">M</span>';
		this._linesEl.appendChild(probe);
		var h = probe.offsetHeight;
		probe.remove();
		if (h >= 10 && h <= 60) { this._lh = h; return h; }
		return 18;                                   // 아직 못 믿을 값 — 캐시하지 않고 기본값으로 버틴다
	},

	_paint() {
		if (!this._linesEl || this._wrap) {
			// 줄바꿈 모드는 줄 높이가 제각각이라 창 렌더를 쓸 수 없다 — 전량 렌더(큰 파일은 상한을 둔다)
			if (!this._linesEl) return;
			var max = Math.min(this._lines.length, 5000);
			this._padTop.style.height = '0px';
			this._padBot.style.height = '0px';
			this._linesEl.innerHTML = this._lines.slice(0, max).map(this._lineHtml, this).join('')
				+ (this._lines.length > max ? '<div class="moca_txv_more">… 줄바꿈 모드는 ' + max.toLocaleString()
					+ '줄까지만 표시합니다(전체 ' + this._lines.length.toLocaleString() + '줄). 줄바꿈을 끄면 전체를 봅니다.</div>' : '');
			return;
		}
		var lh = this._lineHeight();
		var total = this._lines.length;
		var view = this._body.clientHeight || 400;
		var first = Math.max(0, Math.floor(this._body.scrollTop / lh) - 20);
		var count = Math.ceil(view / lh) + 40;
		var last = Math.min(total, first + count);

		/* ★ 같은 구간이면 손대지 않는다 — 관성 스크롤(폰 스와이프) 중에는 스크롤 이벤트가
		   프레임마다 들어오는데, 그때마다 innerHTML 을 갈아엎으면 폰이 버겁고
		   높이가 미세하게 흔들려 스크롤이 튄다. 구간이 실제로 바뀔 때만 다시 그린다. */
		/* 지금 항목(현재 색)이 바뀌면 같은 구간이라도 다시 그린다 — 안 그러면 색이 안 옮겨간다 */
		var cur = this._hits.length ? this._hits[this._hitIdx] : -1;
		if (this._pFirst === first && this._pLast === last && this._pLh === lh && this._pCur === cur) return;
		this._pFirst = first; this._pLast = last; this._pLh = lh; this._pCur = cur;

		this._padTop.style.height = (first * lh) + 'px';
		this._padBot.style.height = ((total - last) * lh) + 'px';
		var html = '';
		for (var i = first; i < last; i++) html += this._lineHtml(this._lines[i], i);
		this._linesEl.innerHTML = html;
	},

	_lineHtml(_line, _i) {
		var kw = this._keyword ? this._keyword.toLowerCase() : '';
		/* ★ 지금 보고 있는 항목은 **다른 색**으로 칠한다 — 같은 색이면 여러 개가 똑같이 보여
		   ▲▼ 로 옮겨 다닐 때 "지금 어느 것인지" 알 수 없다(폰 지적, 2026-08-27). */
		var isCur = kw && this._hits.length > 0 && this._hits[this._hitIdx] === _i;
		var mk = isCur ? '<mark class="is_cur">' : '<mark>';
		/* 조각 하나를 escape 하고, 찾기 키워드가 있으면 그 안에서 다시 표시한다.
		   ★ 찾기 표시는 **구문 색 안쪽**에서 한다 — 색을 포기하고 통짜 문자열에 mark 를 넣으면
		     검색 중에는 색이 사라진다. 찾은 자리만 잘라 붙이는 것은 종전 그대로(정규식 치환은 특수문자에 약하다). */
		var piece = function (t) {
			if (!kw) return moca.$g.escapeHtml(t);
			var low = t.toLowerCase(), out = '', pos = 0, idx;
			while ((idx = low.indexOf(kw, pos)) > -1) {
				out += moca.$g.escapeHtml(t.slice(pos, idx))
				     + mk + moca.$g.escapeHtml(t.substr(idx, kw.length)) + '</mark>';
				pos = idx + kw.length;
			}
			return out + moca.$g.escapeHtml(t.slice(pos));
		};
		var body = '';
		var toks = this._hl && this._hl[_i];
		if (toks) {
			for (var k = 0; k < toks.length; k++) {
				body += toks[k].c ? '<span class="' + toks[k].c + '">' + piece(toks[k].t) + '</span>'
				                  : piece(toks[k].t);
			}
		} else {
			body = piece(_line);          // 색 대상이 아닌 파일(로그·평문 등)은 종전대로
		}
		return '<div class="moca_txv_line" data-line="' + (_i + 1) + '">'
		     + '<span class="moca_txv_no">' + (_i + 1) + '</span>'
		     + '<span class="moca_txv_tx">' + (body || '&nbsp;') + '</span></div>';
	},

	/* XML — 접기 되는 트리. 파싱 실패는 텍스트 모드로 떨어뜨린다(파일을 못 여는 것보다 낫다). */
	_renderXml() {
		/* ★ HTML 소스도 같은 트리로 본다(2026-08-27).
		   HTML 은 XML 규칙을 지키지 않는 곳이 많아(<br>·<img> 처럼 닫지 않는 태그, 대소문자 혼용)
		   application/xml 로 읽으면 parsererror 가 나 텍스트로 떨어졌다.
		   HTML 로 보이면 text/html 파서를 쓰고, XML 파싱이 실패해도 HTML 로 한 번 더 시도한다
		   (브라우저의 HTML 파서는 깨진 마크업도 관대하게 복구한다). */
		var txt = this._text;
		var u = (this._url || '').toLowerCase().split('?')[0];
		var looksHtml = /\.(html?|xhtml|jsp|asp|php)$/.test(u)
		             || /^\s*<!doctype\s+html/i.test(txt)
		             || /<html[\s>]/i.test(txt.slice(0, 2000));

		var doc = looksHtml ? new DOMParser().parseFromString(txt, 'text/html')
		                    : new DOMParser().parseFromString(txt, 'application/xml');
		var err = doc.querySelector('parsererror');
		if ((err || !doc.documentElement) && !looksHtml) {
			doc = new DOMParser().parseFromString(txt, 'text/html');    // XML 로 실패 → HTML 로 재시도
			err = null;
			if (!doc.body || !doc.body.childNodes.length) err = true;   // 그래도 알맹이가 없으면 포기
		}
		if (err || !doc.documentElement) {
			this._mode = 'text';
			if (this._tb) this._tb.querySelector('select[data-act="mode"]').value = 'text';
			this._renderText();
			var note = document.createElement('div');
			note.className = 'moca_txv_note';
			note.textContent = '태그 구조로 해석하지 못해 텍스트로 표시합니다.';
			this._body.insertBefore(note, this._body.firstChild);
			return;
		}
		var self = this;
		this._body.innerHTML = '<div class="moca_txv_xml"></div>';
		var root = this._body.querySelector('.moca_txv_xml');
		root.innerHTML = this._xmlNodeHtml(doc.documentElement, 0);
		root.addEventListener('click', function (e) {
			var t = e.target.closest('.moca_txv_fold');
			if (!t) return;
			var node = t.closest('.moca_txv_xnode');
			node.classList.toggle('is_closed');
		});
	},

	_xmlNodeHtml(_el, _depth) {
		var esc = moca.$g.escapeHtml;
		/* ★ 태그명은 소스에 쓰인 대로 보여준다 — HTML 파서는 nodeName 을 대문자(HTML·DIV)로 주는데
		   소스 뷰어에서 <HTML> 로 보이면 원본과 달라 어색하다. localName 은 HTML 이면 소문자,
		   XML 이면 원본 대소문자를 그대로 준다. */
		var nm = _el.localName || _el.nodeName;
		var attrs = '';
		for (var i = 0; i < _el.attributes.length; i++) {
			var a = _el.attributes[i];
			attrs += ' <span class="xa">' + esc(a.name) + '</span>=<span class="xv">"' + esc(a.value) + '"</span>';
		}
		var kids = [];
		for (var j = 0; j < _el.childNodes.length; j++) {
			var c = _el.childNodes[j];
			if (c.nodeType === 1) kids.push(c);
			else if (c.nodeType === 3 && c.nodeValue.trim()) kids.push(c);
			else if (c.nodeType === 4) kids.push(c);          // CDATA
			else if (c.nodeType === 8) kids.push(c);          // 주석
		}
		var onlyText = kids.length === 1 && kids[0].nodeType !== 1;
		var pad = 'style="--d:' + _depth + '"';   // 들여쓰기 폭은 CSS 가 정한다(폰에서 좁게)

		if (!kids.length) {
			return '<div class="moca_txv_xnode" ' + pad + '><span class="xt">&lt;' + esc(nm) + '</span>'
			     + attrs + '<span class="xt">/&gt;</span></div>';
		}
		if (onlyText) {
			var v = kids[0].nodeValue.trim();
			var cls = kids[0].nodeType === 8 ? 'xc' : 'xtext';
			/* ★ 여러 줄 텍스트(<script>·<style> 코드, 긴 주석)는 여는 태그 뒤에 이어 붙이지 않고
			   한 단 들여쓴 블록으로 내린다 — 한 줄에 붙이면 코드 전체가 옆으로 흐른다.
			   접기(has_kids)도 함께 붙여 긴 스크립트를 접어둘 수 있게 한다. */
			if (v.indexOf('\n') >= 0) {
				return '<div class="moca_txv_xnode has_kids" ' + pad + '>'
				     + '<span class="moca_txv_fold" role="button" tabindex="0" aria-label="접기/펴기"></span>'
				     + '<span class="xt">&lt;' + esc(nm) + '</span>' + attrs + '<span class="xt">&gt;</span>'
				     + '<div class="moca_txv_xkids"><div class="moca_txv_xnode" style="--d:' + (_depth + 1) + '">'
				     + '<span class="' + cls + '">' + esc(v) + '</span></div></div>'
				     + '<span class="xt xclose">&lt;/' + esc(nm) + '&gt;</span></div>';
			}
			return '<div class="moca_txv_xnode" ' + pad + '><span class="xt">&lt;' + esc(nm) + '</span>' + attrs
			     + '<span class="xt">&gt;</span><span class="' + cls + '">' + esc(v) + '</span>'
			     + '<span class="xt">&lt;/' + esc(nm) + '&gt;</span></div>';
		}
		var inner = '';
		for (var k = 0; k < kids.length; k++) {
			var kid = kids[k];
			if (kid.nodeType === 1) inner += this._xmlNodeHtml(kid, _depth + 1);
			else {
				var txt = kid.nodeValue.trim();
				if (!txt) continue;
				inner += '<div class="moca_txv_xnode" style="--d:' + (_depth + 1) + '">'
				       + '<span class="' + (kid.nodeType === 8 ? 'xc' : 'xtext') + '">' + esc(txt) + '</span></div>';
			}
		}
		return '<div class="moca_txv_xnode has_kids" ' + pad + '>'
		     + '<span class="moca_txv_fold" role="button" tabindex="0" aria-label="접기/펴기"></span>'
		     + '<span class="xt">&lt;' + esc(nm) + '</span>' + attrs + '<span class="xt">&gt;</span>'
		     + '<div class="moca_txv_xkids">' + inner + '</div>'
		     + '<span class="xt xclose">&lt;/' + esc(nm) + '&gt;</span></div>';
	},

	_fire(_attr, _arg) {
		var fn = moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute(_attr)));
		if (fn) { try { fn(this, _arg); } catch (e) { console.error('[textviewer] ' + _attr + ' 콜백 오류', e); } }
	},

	/* ── 공개 API ─────────────────────────────────────────────────── */

	/** 내용을 직접 넣는다(파일이 아니라 문자열을 그릴 때). */
	setValue(_text) {
		this._text = _text == null ? '' : String(_text);
		this._lines = this._text.split(/\r\n|\r|\n/);
		this._lh = null;
		this._prepHighlight();
		this._render();
	},

	/* ── 구문 색 (텍스트=소스 모드) ────────────────────────────────────────────
	 * 색은 원래 트리 모드에만 있었다. HTML 을 소스 모드로 기본 전환하면서 단색이 됐고,
	 * 태그·문자열·주석이 구분되지 않아 읽기가 나빠졌다(2026-08-31 지적).
	 *
	 * ★ 문서 전체를 **한 번** 훑어 줄별 토큰을 만들어 둔다. 이 뷰어는 창 렌더(보이는 구간만 그림)라
	 *   아무 줄이나 먼저 그려질 수 있는데, 줄 하나만 보고 색을 정하면 <script> 안이나 블록주석
	 *   한가운데서 색이 통째로 틀어진다. 상태는 문서 순서로만 알 수 있다.
	 * ★ 아주 큰 파일은 색을 포기한다 — 여는 속도가 읽는 재미보다 먼저다.
	 * ★ 과하게 칠하지 않는다: 마크업은 태그·속성·값·주석, 코드는 문자열·주석·예약어까지만.
	 *   숫자·연산자까지 칠하면 화면이 알록달록해져 오히려 구조가 안 보인다. */
	_prepHighlight() {
		this._hl = null;
		var txt = (this._text || '').replace(/\r\n|\r/g, '\n');
		if (!txt || txt.length > 1500000) return;
		var u = (this._url || '').toLowerCase().split('?')[0];
		var markup = /\.(html?|xhtml|xml|xsd|xsl|svg|rss|wsdl|pom|config)$/.test(u)
		          || /^\s*<[a-zA-Z!?\/]/.test(txt.slice(0, 300));
		var code = /\.(js|mjs|cjs|ts|json|css|java|sql|py|sh|yml|yaml|properties)$/.test(u);
		if (!markup && !code) return;

		var KW = /^(function|var|let|const|return|if|else|for|while|new|this|typeof|null|true|false|async|await|class|extends|import|export|from|try|catch|finally|throw|switch|case|default|break|continue|do|in|of|delete|void|instanceof)$/;
		var lines = [[]];
		function push(t, c) {
			if (!t) return;
			var parts = t.split('\n');
			for (var k = 0; k < parts.length; k++) {
				if (k) lines.push([]);
				if (parts[k]) lines[lines.length - 1].push({ t: parts[k], c: c || null });
			}
		}
		/* 코드 구간 — <script>/<style> 안, 또는 코드 파일 전체 */
		function pushCode(s) {
			var i = 0, n = s.length, plain = 0, e;
			var flush = function (to) { push(s.slice(plain, to), null); };
			while (i < n) {
				var ch = s.charAt(i);
				if (ch === '/' && s.charAt(i + 1) === '/') {
					flush(i); e = s.indexOf('\n', i); if (e < 0) e = n;
					push(s.slice(i, e), 'xc'); i = plain = e; continue;
				}
				if (ch === '/' && s.charAt(i + 1) === '*') {
					flush(i); e = s.indexOf('*/', i + 2); e = e < 0 ? n : e + 2;
					push(s.slice(i, e), 'xc'); i = plain = e; continue;
				}
				if (ch === '"' || ch === "'" || ch === '`') {
					flush(i);
					var j = i + 1;
					while (j < n) {
						if (s.charAt(j) === '\\') { j += 2; continue; }
						if (s.charAt(j) === ch) { j++; break; }
						if (ch !== '`' && s.charAt(j) === '\n') break;   // 따옴표는 줄을 넘지 않는다(템플릿만 예외)
						j++;
					}
					push(s.slice(i, j), 'xs'); i = plain = j; continue;
				}
				if (/[A-Za-z_$]/.test(ch)) {
					var w = i;
					while (w < n && /[\w$]/.test(s.charAt(w))) w++;
					var word = s.slice(i, w);
					if (KW.test(word)) { flush(i); push(word, 'xk'); plain = w; }
					i = w; continue;
				}
				i++;
			}
			flush(n);
		}
		/* 태그 하나 — <이름 속성="값"> */
		function pushTag(s) {
			var m = /^<\/?[^\s/>]*/.exec(s);
			var head = m ? m[0] : '<';
			push(head, 'xt');
			var rest = s.slice(head.length), i = 0, n = rest.length, plain = 0;
			var flush = function (to) { push(rest.slice(plain, to), null); };
			while (i < n) {
				var ch = rest.charAt(i);
				if (ch === '"' || ch === "'") {
					flush(i);
					var j = rest.indexOf(ch, i + 1); j = j < 0 ? n : j + 1;
					push(rest.slice(i, j), 'xv'); i = plain = j; continue;
				}
				if (/[A-Za-z_:@-]/.test(ch) && (i === 0 || /\s/.test(rest.charAt(i - 1)))) {
					var w = i;
					while (w < n && /[\w:.@-]/.test(rest.charAt(w))) w++;
					flush(i); push(rest.slice(i, w), 'xa'); i = plain = w; continue;
				}
				i++;
			}
			flush(n);
		}

		if (!markup) { pushCode(txt); this._hl = lines; return; }

		var p = 0, N = txt.length;
		while (p < N) {
			var lt = txt.indexOf('<', p);
			if (lt < 0) { push(txt.slice(p), null); break; }
			push(txt.slice(p, lt), null);
			if (txt.substr(lt, 4) === '<!--') {
				var ce = txt.indexOf('-->', lt); ce = ce < 0 ? N : ce + 3;
				push(txt.slice(lt, ce), 'xc'); p = ce; continue;
			}
			if (!/[a-zA-Z!?\/]/.test(txt.charAt(lt + 1))) { push('<', null); p = lt + 1; continue; }
			/* 태그 끝 찾기 — 따옴표 안의 '>' 는 끝이 아니다(data-m-itemset='[{"a":">"}]' 같은 값) */
			var q = lt + 1, quote = '';
			while (q < N) {
				var c2 = txt.charAt(q);
				if (quote) { if (c2 === quote) quote = ''; }
				else if (c2 === '"' || c2 === "'") quote = c2;
				else if (c2 === '>') break;
				q++;
			}
			var tagStr = txt.slice(lt, Math.min(q + 1, N));
			pushTag(tagStr);
			p = q + 1;
			/* <script>·<style> 본문은 마크업이 아니라 코드다 — 닫는 태그까지 코드로 칠한다 */
			var nameM = /^<\s*([a-zA-Z][\w-]*)/.exec(tagStr);
			var nm = nameM ? nameM[1].toLowerCase() : '';
			if ((nm === 'script' || nm === 'style') && tagStr.slice(-2) !== '/>') {
				var mm = new RegExp('</\\s*' + nm, 'i').exec(txt.slice(p));
				var end = mm ? p + mm.index : N;
				pushCode(txt.slice(p, end));
				p = end;
			}
		}
		this._hl = lines;
	},
	/** 현재 내용 전체(문자열). */
	getValue() { return this._text; },
	setData(_t) { this.setValue(_t); },
	getData()   { return this.getValue(); },

	/** 내용을 비운다. */
	clear() {
		this._text = ''; this._lines = []; this._buffer = null; this._url = '';
		this._msg('표시할 파일이 없습니다.');
	},

	/** 보기 모드 — 'auto' | 'text' | 'xml'. */
	setMode(_m) { this._mode = (_m === 'text' || _m === 'xml') ? _m : 'auto'; this._render(); },
	getMode()   { return this._effectiveMode(); },

	/** 인코딩 — 'auto' | 'utf-8' | 'euc-kr'. 원본 바이트를 갖고 있어 즉시 다시 디코딩한다. */
	setEncoding(_e) {
		this._encoding = _e || 'auto';
		if (this._buffer) this._decode();
	},
	/** 실제로 사용된 인코딩. */
	getEncoding() { return this._usedEncoding || this._encoding; },

	/** 긴 줄 접기(줄바꿈) 켜기/끄기. */
	setWrap(_b) { this._wrap = !!_b; this.el.classList.toggle('is_wrap', this._wrap); this._paint(); },
	/** 줄번호 표시 켜기/끄기. */
	setLineNumber(_b) { this._lineNo = !!_b; this.el.classList.toggle('is_lineno', this._lineNo); },

	/** 확대·축소 — 1 = 100%. 글자와 줄 높이가 함께 커진다(0.6~2.5). */
	setZoom(_v) {
		var z = Math.max(0.6, Math.min(2.5, parseFloat(_v) || 1));
		/* ★ 배율을 바꾸면 줄 높이가 바뀐다 — 창 렌더가 그 높이로 "어느 구간을 그릴지" 계산하므로
		   ① 지금 맨 위 줄을 기억해 두고 ② 캐시한 줄 높이를 버린 뒤 ③ 다시 그리고 ④ 그 줄로 돌아간다.
		   이 순서를 지키지 않으면 확대할 때마다 보던 위치를 잃는다. */
		var isTree  = !!(this._body && this._body.querySelector('.moca_txv_xml'));
		var topLine = this._lh ? Math.floor(this._body.scrollTop / this._lh) + 1 : 1;
		var ratio   = this._body.scrollHeight > 0 ? this._body.scrollTop / this._body.scrollHeight : 0;

		this._zoom = z;
		this.el.style.setProperty('--z', String(z));
		this._lh = null;
		if (this._tb) this._tb.querySelector('.moca_txv_zoomval').textContent = Math.round(z * 100) + '%';
		this._pFirst = this._pLast = this._pLh = this._pCur = null;
		this._paint();                                   // 새 배율로 한 번 그려 실제 줄 높이를 얻는다

		/* 보던 자리로 돌아간다. 텍스트는 **그 줄이 맨 위에 오도록** 직접 계산한다 —
		   goLine 은 화면 1/3 지점에 놓아서, 확대할 때마다 조금씩 위로 밀린다(실측 481→459행). */
		if (isTree) this._body.scrollTop = ratio * this._body.scrollHeight;
		else {
			this._body.scrollTop = Math.max(0, (topLine - 1) * this._lineHeight());
			this._paint();
		}
	},
	/** 현재 배율(1 = 100%). */
	getZoom()  { return this._zoom || 1; },
	zoomIn()   { this.setZoom(this.getZoom() + 0.1); },
	zoomOut()  { this.setZoom(this.getZoom() - 0.1); },

	/** 찾기 — 일치하는 줄로 이동하며 표시한다. 반환: 일치 건수. */
	find(_kw) {
		this._keyword = _kw || '';
		this._hits = [];
		this._hitIdx = -1;
		if (this._keyword) {
			var kw = this._keyword.toLowerCase();
			for (var i = 0; i < this._lines.length; i++) {
				if (this._lines[i].toLowerCase().indexOf(kw) > -1) this._hits.push(i);
			}
		}
		if (this._tb) this._tb.querySelector('.moca_txv_find').value = this._keyword;
		this._updateHits();
		if (this._effectiveMode() === 'xml') this._mode = 'text';     // 찾기는 텍스트 모드에서만 의미가 있다
		this._renderText();
		if (this._hits.length) this.findNext();
		return this._hits.length;
	},
	/* 찾기 표시 — "3/27"(지금 몇 번째 / 모두 몇 건). 못 찾으면 "없음" 이라고 분명히 알린다. */
	_updateHits() {
		if (!this._tb) return;
		var el = this._tb.querySelector('.moca_txv_hits');
		if (!this._keyword) { el.textContent = '-'; el.classList.remove('is_none'); return; }
		if (!this._hits.length) { el.textContent = '없음'; el.classList.add('is_none'); return; }
		el.classList.remove('is_none');
		el.textContent = (this._hitIdx + 1) + '/' + this._hits.length;
	},

	findNext() {
		if (!this._hits.length) return;
		this._hitIdx = (this._hitIdx + 1) % this._hits.length;
		this.goLine(this._hits[this._hitIdx] + 1);
		this._updateHits();
	},
	findPrev() {
		if (!this._hits.length) return;
		this._hitIdx = (this._hitIdx - 1 + this._hits.length) % this._hits.length;
		this.goLine(this._hits[this._hitIdx] + 1);
		this._updateHits();
	},
	/** 찾기 표시를 지운다. */
	clearFind() { this.find(''); },

	/** n 번째 줄로 스크롤(1부터). */
	goLine(_n) {
		var n = parseInt(_n, 10);
		if (isNaN(n) || !this._lines.length) return;
		n = Math.max(1, Math.min(this._lines.length, n));
		if (this._wrap) {
			var el = this._linesEl && this._linesEl.querySelector('[data-line="' + n + '"]');
			if (el) el.scrollIntoView({ block: 'center' });
			return;
		}
		this._body.scrollTop = Math.max(0, (n - 1) * this._lineHeight() - this._body.clientHeight / 3);
		this._paint();
	},

	/** 전체 줄 수. */
	getLineCount() { return this._lines.length; },

	/** 전체 내용을 클립보드로 복사한다. */
	copy() {
		var t = this._text;
		if (navigator.clipboard && window.isSecureContext) {
			navigator.clipboard.writeText(t).catch(function () {});
			return;
		}
		// 보안 컨텍스트가 아니면(사내망 http 등) execCommand 폴백 — API 문서 복사 버튼과 같은 방침
		var ta = document.createElement('textarea');
		ta.value = t;
		ta.style.position = 'fixed';
		ta.style.opacity = '0';
		document.body.appendChild(ta);
		ta.select();
		try { document.execCommand('copy'); } catch (e) {}
		ta.remove();
	},

	/** 원본 파일을 내려받는다. */
	download() {
		moca.$g.downloadFile(this._url, this._name, 'file.txt');
	},

	/* 내려받기 파일명 — 프록시(…do?name=파일)·blob URL 은 경로 끝이 이름이 아니다.
	   ① data-m-name(openFileViewer 가 전달) ② URL 의 name 쿼리 ③ 경로 마지막 조각 순. */
	_downloadName() {
		return moca.$g.downloadName(this._url, this._name, 'file.txt');
	},

	/* 텍스트/바이너리 판별 — 앞 8KB 만 본다.
	   NUL 바이트가 있으면 바이너리(단, UTF-16 BOM 이면 텍스트 — _decode 가 처리),
	   그 외 제어문자(탭·개행·CR 제외)가 10% 를 넘어도 바이너리로 본다. EUC-KR·UTF-8 의
	   상위 바이트(0x80~)는 제어문자가 아니므로 한글 전문이 바이너리로 오판되지 않는다. */
	_isBinary(_bytes) {
		if (_bytes.length >= 2 && ((_bytes[0] === 0xFF && _bytes[1] === 0xFE) || (_bytes[0] === 0xFE && _bytes[1] === 0xFF))) return false;
		var n = Math.min(_bytes.length, 8192);
		var ctrl = 0;
		for (var i = 0; i < n; i++) {
			var b = _bytes[i];
			if (b === 0) return true;
			if (b < 0x09 || (b > 0x0D && b < 0x20)) ctrl++;
		}
		return n > 0 && ctrl / n > 0.1;
	},

	/* 바이너리 파일 — 깨진 글자를 그리는 대신 내려받기로 전환하고 그 사실을 알린다 */
	_binaryFallback() {
		var name = this._downloadName();
		this._msg('텍스트 파일이 아니어서 내려받기로 전환했습니다 — ' + name);
		this.download();
		this._fire('data-m-onloaded', { binary: true, bytes: this._buffer.byteLength, name: name });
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
		return '<b>텍스트·XML 뷰어</b>'
			+ '<ul>'
			+ '<li><b>찾기</b> — 낱말을 넣고 <b>입력칸 밖을 누르거나</b> 키보드 Enter/[검색] 을 누릅니다.'
			+ ' 옆에 <b>3/27</b> 처럼 <b>지금 몇 번째 / 모두 몇 건</b>이 뜨고, <b>▲▼</b> 로 앞뒤로 옮겨 갑니다.'
			+ ' 찾은 낱말은 본문에서 <b>색으로 표시</b>됩니다. 대소문자는 가리지 않습니다</li>'
			+ '<li><b>위치 이동</b> — 오른쪽 <b>막대를 끌거나</b> 막대의 빈 곳을 누르면 그 위치로 바로 갑니다</li>'
			+ '<li><b>인코딩</b> — 자동 판별(구 시스템 파일은 대개 EUC-KR). 틀리면 직접 고를 수 있습니다</li>'
			+ '<li><b>확대·축소</b> — − ＋ 로 글자를 키우고 줄입니다. <b>배율 표시를 누르면</b> 100% 로 돌아옵니다</li>'
			+ '<li><b>보기</b> — 텍스트 / <b>XML·HTML 트리</b>(태그를 접었다 폈다) 전환</li>'
			+ '<li><b>내려받기</b> — 는 원본 그대로</li>'
			+ '<li>보이는 구간만 그려서 수만 줄 로그도 끊기지 않습니다</li>'
			+ '</ul>';
	},

	/** 도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). */
	showHelp() {
		com.alert('<div class="moca_view_help">' + this._helpHtml() + '</div>');
	},
	/** 컴포넌트 제거 전 정리. */
	destroy() {
		this._text = ''; this._lines = []; this._buffer = null;
	},
};

/*
 * Textviewer — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Textviewer extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, TEXTVIEWER_EL_FACADE);
		div._comp = this;
		this._renderTextviewer();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(textviewerProto)) {
	Object.defineProperty(Textviewer.prototype, _k, {
		value: textviewerProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const TEXTVIEWER_EL_FACADE = Component.buildElementFacade(Textviewer);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('textviewer', Textviewer);
