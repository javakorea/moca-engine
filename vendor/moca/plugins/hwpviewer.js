/*
 * hwpviewer — 한글문서(.hwpx / .hwp) 뷰어 MOCA 컴포넌트
 * --------------------------------------------------------------------------
 * 위치: vendor/moca/plugins/ (§26-2). 벤더: JSZip(필수) + hwp.js 번들(구형 .hwp 일 때만 지연 로드)
 * --------------------------------------------------------------------------
 * <div data-m-type="hwpviewer" id="hwp_main" data-m-src="/files/협조요청.hwpx"></div>
 *
 * ★ 두 포맷을 **한 컴포넌트가 다르게** 처리한다. 화면은 파일만 주면 된다.
 *
 *   .hwpx — **엔진이 직접 파싱한다.** ZIP + XML(OWPML) 이라 우리가 읽을 수 있다:
 *           Contents/section*.xml(본문) · header.xml(글꼴·글자/문단 모양) · BinData/*(그림).
 *           문단·글자서식·정렬·표·그림을 우리 DOM 으로 그린다 → 텍스트 선택·검색·복사가 된다.
 *
 *   .hwp  — 구형 바이너리(HWP 5.0)라 우리가 읽지 않는다. **hwp.js(Apache-2.0)** 에 넘긴다.
 *           "내용 확인용"이며 그림·쪽나눔은 재현되지 않는다(vendor/hwpjs_0.0.3/BUILD.txt 실측 참조).
 *           그래서 .hwp 를 열면 화면에 그 한계를 알리고 HWPX 로 저장해 볼 것을 권한다.
 *
 * - 쪽 나눔: HWPX 는 "쪽"을 저장하지 않는다(문서에 명시된 쪽나눔만 있다). 종이 폭을 지키며
 *   이어서 그리고, 명시적 쪽나눔(hp:p pageBreak="1")에서만 새 종이를 시작한다. 워드·PPT 뷰어와
 *   같은 방침이다 — 정확한 쪽 재현이 필요하면 PDF 로 내보내 pdfviewer(§75)를 쓴다.
 *
 * 속성: data-m-src(.hwpx/.hwp URL) · data-m-toolbar(기본 true) · data-m-zoom(기본 "fit")
 *       data-m-notice("false" 면 .hwp 한계 안내를 숨김)
 * 이벤트: data-m-onloaded(fn(comp, {format, pages, chars, url})) · data-m-onerror(fn(comp, error))
 * 메서드: load(url)/setValue(url)/getValue(), loadFile(File), reload(), clear()
 *         getFormat()('hwpx'|'hwp') · getText() · getPageCount() · getContainer()
 *         goPage(n)/getPage()/nextPage()/prevPage(), showHelp()
 *         setZoom(v)/getZoom()/zoomIn()/zoomOut()/fitWidth(), download(), print(), destroy()
 */
const hwpviewerProto = {

	/* HWPUNIT(1/7200인치) → CSS px(96dpi). 문서 좌표가 전부 이 단위다. */
	_px(_hwpunit) { return (parseFloat(_hwpunit) || 0) / 75; },

	_renderHwpviewer() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		this._url    = moca.$g.nul(o.getAttribute('data-m-src')) || '';
		this._name    = moca.$g.nul(o.getAttribute('data-m-name')) || '';   // 파일명 — 내려받기용(프록시 …do?name=파일 · blob URL 은 경로 끝이 이름이 아니다)
		/* ★ 폰은 **흐름(reflow) 모드** — 쪽(A4 794px)을 재현하면 폭 맞춤은 43%라 못 읽고
		   100% 는 좌우가 잘린다(워드 뷰어와 같은 폰 실측 지적). 쪽 폭을 화면 폭에 흘려
		   글자는 실제 크기, 가로 스크롤은 없다. PC 는 종전대로 쪽 재현. */
		this._flow   = moca.$g.isMobileView(o);
		o.classList.toggle('is_flow', this._flow);
		this._zoom   = moca.$g.nul(o.getAttribute('data-m-zoom')) || (this._flow ? '1' : 'fit');
		this._format = '';
		this._text   = '';
		this._blobUrls = [];

		if (!o.classList.contains('moca_hwpviewer')) o.classList.add('moca_hwpviewer');
		this._ensureStyle();
		this._buildDom();

		if (this._url) this.load(this._url);
		else this._msg('표시할 문서가 없습니다.');
	},

	_ensureStyle() {
		var href = mconfig.mocaHome + '/css/hwpviewer.css';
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
			tb.className = 'moca_hwp_toolbar';
			tb.innerHTML =
				  '<button type="button" class="moca_hwp_btn" data-act="prev" title="이전 쪽" aria-label="이전 쪽">◀</button>'
				+ '<input type="text" class="moca_hwp_pageinput" value="1" aria-label="쪽 번호" inputmode="numeric">'
				+ '<span class="moca_hwp_pages">/ -</span>'
				+ '<button type="button" class="moca_hwp_btn" data-act="next" title="다음 쪽" aria-label="다음 쪽">▶</button>'
				+ '<span class="moca_hwp_sp"></span>'
				+ '<span class="moca_hwp_fmt">-</span>'
				+ '<span class="moca_hwp_sp"></span>'
				+ '<button type="button" class="moca_hwp_btn" data-act="zoomout" title="축소">−</button>'
				/* 배율 표시가 곧 [폭 맞춤] 버튼이다 — 폰에서 버튼 하나를 줄이려고 표시와 기능을 합쳤다(pdf·doc 과 같은 규칙) */
				+ '<button type="button" class="moca_hwp_zoomval" data-act="fit" title="눌러서 폭 맞춤" aria-label="폭 맞춤">-</button>'
				+ '<button type="button" class="moca_hwp_btn" data-act="zoomin" title="확대">＋</button>'
				+ '<button type="button" class="moca_hwp_btn" data-act="help" title="도움말" aria-label="도움말">?</button>'
				+ '<button type="button" class="moca_hwp_btn moca_view_print" data-act="print" title="인쇄" aria-label="인쇄"></button>'
				+ '<button type="button" class="moca_hwp_btn moca_view_down" data-act="download" title="내려받기"></button>';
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
			var inp = tb.querySelector('.moca_hwp_pageinput');
			inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') self.goPage(parseInt(inp.value, 10)); });
			inp.addEventListener('blur',    function ()  { self.goPage(parseInt(inp.value, 10)); });
		}

		var notice = document.createElement('div');
		notice.className = 'moca_hwp_notice';
		notice.style.display = 'none';
		this.el.appendChild(notice);
		this._notice = notice;

		var body = document.createElement('div');
		body.className = 'moca_hwp_body';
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

		var stage = document.createElement('div');
		stage.className = 'moca_hwp_stage';
		body.appendChild(stage);
		this._stage = stage;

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
		d.className = 'moca_hwp_msg' + (_isError ? ' is_error' : '');
		d.textContent = _text;
		this._stage.appendChild(d);
	},

	_setNotice(_text) {
		if (moca.$g.nul(this.el.getAttribute('data-m-notice')) === 'false') return;
		this._notice.textContent = _text || '';
		this._notice.style.display = _text ? '' : 'none';
	},

	/* ── 로드 ─────────────────────────────────────────────────────── */

	async load(_url) {
		if (!_url) { this.clear(); return; }
		this._url = _url;
		this._msg('문서를 불러오는 중입니다…');
		try {
			var res = await fetch(_url);
			if (!res.ok) throw new Error('HTTP ' + res.status);
			await this._open(await res.arrayBuffer(), _url);
		} catch (err) {
			console.error('[hwpviewer] 로드 실패', err);
			this._msg('문서를 불러오지 못했습니다. (' + (err && err.message ? err.message : err) + ')', true);
			this._fire('data-m-onerror', err);
		}
	},

	/** 사용자가 고른 File 을 그대로 연다(서버 업로드 없이). */
	async loadFile(_file) {
		if (!_file) return;
		this._url = '';
		this._msg('문서를 읽는 중입니다…');
		try { await this._open(await _file.arrayBuffer(), _file.name); }
		catch (err) {
			console.error('[hwpviewer] 파일 읽기 실패', err);
			this._msg('문서를 읽지 못했습니다. (' + (err && err.message ? err.message : err) + ')', true);
			this._fire('data-m-onerror', err);
		}
	},

	reload() { if (this._url) this.load(this._url); },

	/* 포맷 판별은 **확장자가 아니라 시그니처**로 한다 — 이름이 .hwp 인 hwpx 파일이 흔하다.
	   PK(zip) = HWPX · D0CF11E0(CFB) = 구형 HWP */
	async _open(_buf, _name) {
		this._revokeBlobs();
		var b = new Uint8Array(_buf);
		var isZip = b[0] === 0x50 && b[1] === 0x4B;
		var isCfb = b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0;

		if (isZip)      { this._format = 'hwpx'; await this._renderHwpx(_buf); }
		else if (isCfb) { this._format = 'hwp';  await this._renderHwp(b); }
		else throw new Error('한글문서(.hwpx/.hwp)가 아닙니다.');

		if (this._tb) {
			var fmtEl = this._tb.querySelector('.moca_hwp_fmt');
			/* 툴바가 좁으므로 배지는 짧게, 뜻은 title 로 — 폰에서 툴바가 두 줄로 접히는 걸 막는다 */
			fmtEl.textContent = (this._format === 'hwpx' ? 'HWPX' : 'HWP');
			fmtEl.title = (this._format === 'hwpx' ? 'HWPX — 엔진이 직접 렌더합니다' : 'HWP(구형) — 내용 확인용입니다');
			this._tb.querySelector('.moca_hwp_pages').textContent = '/ ' + this.getPageCount();
			this._tb.querySelector('.moca_hwp_pageinput').value = '1';
		}
		this._applyZoom();
		this._fire('data-m-onloaded', {
			format: this._format, pages: this.getPageCount(),
			chars: this._text.length, url: this._url || _name || '',
		});
	},

	/* ── HWPX — 엔진이 직접 파싱해 그린다 ───────────────────────── */

	async _renderHwpx(_buf) {
		if (typeof JSZip === 'undefined') throw new Error('JSZip 미로드 — 벤더 로드 순서 확인');
		this._setNotice('');
		var zip = await JSZip.loadAsync(_buf);

		// 그림: content.hpf 가 binaryItemIDRef → BinData 경로를 알려준다
		var hpf = zip.file('Contents/content.hpf') ? await zip.file('Contents/content.hpf').async('string') : '';
		var bin = {};
		var re = /<opf:item[^>]*id="([^"]+)"[^>]*href="([^"]+)"[^>]*media-type="([^"]+)"/g, m;
		while ((m = re.exec(hpf)) !== null) bin[m[1]] = { path: m[2], mime: m[3] };

		var header = zip.file('Contents/header.xml') ? await zip.file('Contents/header.xml').async('string') : '';
		var style = this._parseHeader(header);

		// 본문 섹션 — section0, section1 … 순서대로
		var secNames = Object.keys(zip.files)
			.filter(function (n) { return /^Contents\/section\d+\.xml$/.test(n); })
			.sort(function (a, b) { return parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10); });

		this._stage.innerHTML = '';
		/* 그림(배율 transform)만 담당하는 우리 상자 — 자리(폭·여백)는 stage 가 잡는다(_applyZoom 주석) */
		var box = document.createElement('div');
		box.className = 'moca_hwp_scalebox';
		this._stage.appendChild(box);
		this._box = box;
		this._text = '';
		var pages = 0;
		for (var i = 0; i < secNames.length; i++) {
			var xml = await zip.file(secNames[i]).async('string');
			pages += await this._renderSection(xml, style, bin, zip);
		}
		if (!this._stage.children.length) this._msg('본문이 비어 있습니다.');
		this._pages = Math.max(1, pages);
	},

	/* header.xml → 글자모양(charPr)·문단모양(paraPr)·글꼴 표 */
	_parseHeader(_xml) {
		var doc = new DOMParser().parseFromString(_xml || '<x/>', 'application/xml');
		var fonts = {}, chars = {}, paras = {};

		var fnodes = doc.getElementsByTagName('*');
		for (var i = 0; i < fnodes.length; i++) {
			var n = fnodes[i], ln = n.localName;
			if (ln === 'font') {
				fonts[n.getAttribute('id')] = n.getAttribute('face') || '';
			} else if (ln === 'charPr') {
				var ref = n.getElementsByTagName('*');
				var fontId = null, bold = false, italic = false, underline = false;
				for (var j = 0; j < ref.length; j++) {
					var c = ref[j];
					if (c.localName === 'fontRef') fontId = c.getAttribute('hangul');
					else if (c.localName === 'bold') bold = true;
					else if (c.localName === 'italic') italic = true;
					else if (c.localName === 'underline') underline = true;
				}
				chars[n.getAttribute('id')] = {
					size: (parseInt(n.getAttribute('height'), 10) || 1000) / 100,   // 1/100 pt
					color: n.getAttribute('textColor') || '',
					bold: bold, italic: italic, underline: underline, font: fontId,
				};
			} else if (ln === 'paraPr') {
				var al = n.getElementsByTagName('*'), align = '';
				for (var k = 0; k < al.length; k++) {
					if (al[k].localName === 'align') { align = al[k].getAttribute('horizontal') || ''; break; }
				}
				paras[n.getAttribute('id')] = { align: align };
			}
		}
		return { fonts: fonts, chars: chars, paras: paras };
	},

	/* 섹션 하나 → 종이(page) DOM. 명시적 쪽나눔에서만 새 종이를 시작한다(파일 머리 주석). */
	async _renderSection(_xml, _style, _bin, _zip) {
		var doc = new DOMParser().parseFromString(_xml, 'application/xml');
		if (doc.querySelector('parsererror')) throw new Error('본문 XML 을 해석하지 못했습니다.');

		// 종이 크기·여백 (hp:pagePr / hp:margin)
		var pagePr = doc.getElementsByTagNameNS('*', 'pagePr')[0];
		var pw = pagePr ? this._px(pagePr.getAttribute('width')) : 794;
		var ph = pagePr ? this._px(pagePr.getAttribute('height')) : 1123;
		var mg = pagePr ? pagePr.getElementsByTagNameNS('*', 'margin')[0] : null;
		var ml = mg ? this._px(mg.getAttribute('left'))   : 60;
		var mr = mg ? this._px(mg.getAttribute('right'))  : 60;
		var mt = mg ? this._px(mg.getAttribute('top'))    : 60;
		var mb = mg ? this._px(mg.getAttribute('bottom')) : 60;
		this._paperWidth = pw;

		/* 머리말·꼬리말 — hp:ctrl > hp:header/footer > hp:subList 에 들어 있다.
		   한국 공문서는 여기에 **검토·결재란 표**를 두는 일이 많아(실제 행안부 문서가 그랬다)
		   빠뜨리면 문서의 핵심 한 덩어리가 통째로 사라진다. 쪽마다 같은 내용을 복제해 붙인다. */
		var bands = {};
		for (var t = 0; t < 2; t++) {
			var tag = t === 0 ? 'header' : 'footer';
			var src = doc.getElementsByTagNameNS('*', tag)[0];
			if (!src) continue;
			var band = document.createElement('div');
			band.className = 'moca_hwp_' + tag;
			var sub = src.getElementsByTagNameNS('*', 'subList')[0];
			var ps = sub ? sub.children : [];
			for (var q = 0; q < ps.length; q++) {
				if (ps[q].localName !== 'p') continue;
				var pn = await this._renderParagraph(ps[q], _style, _bin, _zip);
				if (pn) band.appendChild(pn);
			}
			if (band.childNodes.length) bands[tag] = band;
		}

		var self = this;
		var pages = 0;
		var page = null, flow = null;
		function newPage() {
			page = document.createElement('div');
			page.className = 'moca_hwp_page';
			page.style.width = pw + 'px';
			page.style.minHeight = ph + 'px';
			page.style.padding = mt + 'px ' + mr + 'px ' + mb + 'px ' + ml + 'px';
			if (bands.header) page.appendChild(bands.header.cloneNode(true));
			flow = document.createElement('div');
			flow.className = 'moca_hwp_flow';
			page.appendChild(flow);
			if (bands.footer) page.appendChild(bands.footer.cloneNode(true));
			(self._box || self._stage).appendChild(page);
			pages++;
		}
		newPage();

		var body = doc.documentElement;
		var kids = body.children;
		for (var i = 0; i < kids.length; i++) {
			var el = kids[i];
			if (el.localName !== 'p') continue;
			if (el.getAttribute('pageBreak') === '1' && flow.childNodes.length) newPage();
			var node = await this._renderParagraph(el, _style, _bin, _zip);
			if (node) flow.appendChild(node);
		}
		return pages;
	},

	/* 문단 하나 — 글자모양이 다른 run 마다 <span> 으로 나눈다(텍스트 선택이 되도록 DOM 텍스트로 그린다) */
	async _renderParagraph(_p, _style, _bin, _zip) {
		var pr = _style.paras[_p.getAttribute('paraPrIDRef')] || {};
		var box = document.createElement('p');
		box.className = 'moca_hwp_p';
		var align = { LEFT: 'left', RIGHT: 'right', CENTER: 'center', JUSTIFY: 'justify', DISTRIBUTE: 'justify' }[pr.align];
		if (align) box.style.textAlign = align;

		var runs = _p.children, has = false;
		for (var i = 0; i < runs.length; i++) {
			var run = runs[i];
			if (run.localName !== 'run') continue;
			var cp = _style.chars[run.getAttribute('charPrIDRef')] || {};
			var items = run.children;
			for (var j = 0; j < items.length; j++) {
				var it = items[j];
				if (it.localName === 't') {
					var sp = document.createElement('span');
					sp.textContent = it.textContent;
					this._applyCharStyle(sp, cp, _style);
					box.appendChild(sp);
					this._text += it.textContent;
					has = true;
				} else if (it.localName === 'tbl') {
					var tbl = await this._renderTable(it, _style, _bin, _zip);
					if (tbl) { box.appendChild(tbl); has = true; }
				} else if (it.localName === 'pic') {
					var img = await this._renderPic(it, _bin, _zip);
					if (img) { box.appendChild(img); has = true; }
				} else if (it.localName === 'lineBreak') {
					box.appendChild(document.createElement('br'));
				}
			}
		}
		if (!has) { box.innerHTML = '&nbsp;'; this._text += '\n'; return box; }
		this._text += '\n';
		return box;
	},

	_applyCharStyle(_el, _cp, _style) {
		if (_cp.size) _el.style.fontSize = _cp.size + 'pt';
		if (_cp.bold) _el.style.fontWeight = 'bold';
		if (_cp.italic) _el.style.fontStyle = 'italic';
		if (_cp.underline) _el.style.textDecoration = 'underline';
		if (_cp.color && /^#[0-9a-fA-F]{6}$/.test(_cp.color)) _el.style.color = _cp.color;
		var face = _cp.font != null ? _style.fonts[_cp.font] : null;
		// 문서가 지정한 글꼴이 PC 에 없으면 브라우저가 대체한다(한컴 글꼴은 대개 없다) — 대체 글꼴을 함께 준다
		if (face) _el.style.fontFamily = '"' + face + '", "맑은 고딕", sans-serif';
	},

	async _renderTable(_tbl, _style, _bin, _zip) {
		var table = document.createElement('table');
		table.className = 'moca_hwp_table';
		var rows = _tbl.getElementsByTagNameNS('*', 'tr');
		for (var r = 0; r < rows.length; r++) {
			if (rows[r].parentNode !== _tbl) continue;      // 중첩 표의 행을 삼키지 않는다
			var tr = document.createElement('tr');
			var cells = rows[r].children;
			for (var c = 0; c < cells.length; c++) {
				if (cells[c].localName !== 'tc') continue;
				var td = document.createElement('td');
				var span = cells[c].getElementsByTagNameNS('*', 'cellSpan')[0];
				if (span) {
					var cs = parseInt(span.getAttribute('colSpan'), 10) || 1;
					var rs = parseInt(span.getAttribute('rowSpan'), 10) || 1;
					if (cs > 1) td.colSpan = cs;
					if (rs > 1) td.rowSpan = rs;
				}
				var sub = cells[c].getElementsByTagNameNS('*', 'subList')[0];
				if (sub) {
					var ps = sub.children;
					for (var k = 0; k < ps.length; k++) {
						if (ps[k].localName !== 'p') continue;
						var node = await this._renderParagraph(ps[k], _style, _bin, _zip);
						if (node) td.appendChild(node);
					}
				}
				tr.appendChild(td);
			}
			table.appendChild(tr);
		}
		this._text += '\n';
		return table;
	},

	/* 그림 — BinData 의 실제 바이트를 Blob URL 로 만들어 <img> 로 건다(원본 화질 유지) */
	async _renderPic(_pic, _bin, _zip) {
		var imgEl = _pic.getElementsByTagNameNS('*', 'img')[0];
		var id = imgEl ? imgEl.getAttribute('binaryItemIDRef') : null;
		if (!id || !_bin[id]) return null;
		var f = _zip.file(_bin[id].path);
		if (!f) return null;
		var blob = new Blob([await f.async('uint8array')], { type: _bin[id].mime || 'image/png' });
		var url = URL.createObjectURL(blob);
		this._blobUrls.push(url);

		var img = document.createElement('img');
		img.className = 'moca_hwp_img';
		img.src = url;
		var sz = _pic.getElementsByTagNameNS('*', 'curSz')[0] || _pic.getElementsByTagNameNS('*', 'orgSz')[0];
		if (sz) {
			img.style.width = this._px(sz.getAttribute('width')) + 'px';
			img.style.height = this._px(sz.getAttribute('height')) + 'px';
		}
		return img;
	},

	_revokeBlobs() {
		this._blobUrls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
		this._blobUrls = [];
	},

	/* ── 구형 .hwp — hwp.js 에 넘긴다(내용 확인용) ───────────────── */

	async _renderHwp(_u8) {
		if (typeof hwpjs === 'undefined') {
			// 구형 파일을 만났을 때만 벤더를 내려받는다(hwpx 만 쓰는 화면은 292KB 를 아예 안 받는다)
			await frame._loadScript(mconfig.vendorHome + '/hwpjs_0.0.3/hwpjs.bundle.js');
		}
		if (typeof hwpjs === 'undefined') throw new Error('hwp.js 를 불러오지 못했습니다.');

		this._stage.innerHTML = '';
		var box = document.createElement('div');
		box.className = 'moca_hwp_scalebox';
		this._stage.appendChild(box);
		this._box = box;
		var host = document.createElement('div');
		host.className = 'moca_hwp_legacy';
		box.appendChild(host);

		// ★ type:'array' 를 빠뜨리면 내부 cfb 가 문자열을 기대해 죽는다(BUILD.txt 참조)
		this._legacy = new hwpjs.Viewer(host, _u8, { type: 'array' });
		this._text = (host.innerText || '').trim();
		this._pages = 1;
		this._setNotice('구형 한글문서(.hwp)는 내용 확인용으로만 표시합니다 — 그림·쪽나눔·일부 표는 재현되지 않습니다. '
			+ '한글에서 HWPX 로 저장하면 훨씬 정확하게 보입니다.');
	},

	/* ── 배율 ─────────────────────────────────────────────────────── */

	_applyZoom() {
		/* 흐름 모드(폰) — transform 은 폭을 유지한 채 그림만 줄여 반응형이 깨진다.
		   CSS zoom 은 **레이아웃째** 커지므로 글자가 커지면 그만큼 다시 흘러내린다(가로 스크롤 없음). */
		if (this._flow) {
			var fscale = this._zoom === 'fit' ? 1 : (parseFloat(this._zoom) || 1);
			/* 흐름 모드의 배율은 80~250% 로 묶는다 — zoom 은 레이아웃 폭을 1/배율로 넓히므로,
			   쪽 모드 하한(20%)까지 내리면 줄이 옆으로 5배 길어지며 깨알이 된다(폰 실측 — "비율이 깨졌다"). */
			fscale = Math.min(2.5, Math.max(0.8, fscale));
			this._zoom  = String(fscale);          // − 연타로 내부값만 계속 내려가는 것 방지
			this._scale = fscale;
			this._stage.style.cssText = '';
			this._stage.style.zoom = fscale;
			if (this._tb) this._tb.querySelector('.moca_hwp_zoomval').textContent = Math.round(fscale * 100) + '%';
			return;
		}

		/* ★ 자리(stage)와 그림(scalebox)을 **서로 다른 요소**에 건다 — 한 요소에 폭과 transform 을
		   같이 걸면 확대할수록 문서가 오른쪽으로 밀린다(워드 뷰어와 같은 실측 사고, 2026-08-27).
		   기준 폭은 scalebox 를 자연 폭으로 되돌리고 stage 를 max-content 로 수축시켜 잰다 —
		   폭을 비워두면(auto) 칸 폭만큼 넓게 잡혀 "화면 폭"을 재게 된다. */
		var inner = this._stage.querySelector('.moca_hwp_scalebox');
		if (!inner) return;
		inner.style.transform = 'none';
		inner.style.width = '';
		this._stage.style.transform = 'none';
		this._stage.style.width = 'max-content';
		this._stage.style.height = '';
		this._stage.style.marginLeft = '0px';
		var naturalW = inner.scrollWidth || this._paperWidth || 0;

		var scale;
		if (this._zoom === 'fit') {
			var avail = this._body.clientWidth - 24;
			scale = (naturalW > 0 && avail > 0) ? Math.max(0.2, avail / naturalW) : 1;
		} else {
			scale = parseFloat(this._zoom) || 1;
		}
		this._scale = scale;
		var naturalH = inner.scrollHeight;
		inner.style.transform = 'scale(' + scale + ')';
		inner.style.transformOrigin = 'top left';
		inner.style.width = naturalW + 'px';       // 레이아웃 폭 고정 — stage 폭을 따라가며 배율이 이중으로 곱히지 않게
		this._stage.style.overflow = 'hidden';
		this._stage.style.height = Math.ceil(naturalH * scale) + 'px';
		this._stage.style.width  = Math.ceil(naturalW * scale) + 'px';
		var space = Math.max(0, (this._body.clientWidth - naturalW * scale) / 2);
		this._stage.style.marginLeft = Math.round(space) + 'px';

		/* 마지막으로 **쪽 자체**를 기준으로 미세 보정한다 — 사용자가 보는 것은 쪽이다
		   (워드 뷰어와 같은 방식). 문서가 화면보다 넓을 때는 보정하지 않는다. */
		if (space > 0) {
			var pg = this._stage.querySelector('.moca_hwp_page');
			if (pg) {
				var pr = pg.getBoundingClientRect(), br = this._body.getBoundingClientRect();
				var diff = ((br.right - pr.right) - (pr.left - br.left)) / 2;
				if (Math.abs(diff) > 1) this._stage.style.marginLeft = Math.round(Math.max(0, space + diff)) + 'px';
			}
		}
		if (this._tb) this._tb.querySelector('.moca_hwp_zoomval').textContent = Math.round(scale * 100) + '%';
	},

	_fire(_attr, _arg) {
		var fn = moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute(_attr)));
		if (fn) { try { fn(this, _arg); } catch (e) { console.error('[hwpviewer] ' + _attr + ' 콜백 오류', e); } }
	},

	/* ── 공개 API ─────────────────────────────────────────────────── */

	setValue(_url) { this.load(_url); },
	getValue()     { return this._url; },
	setData(_url)  { this.load(_url); },
	getData()      { return this._url; },

	/** 'hwpx'(엔진 직접 렌더) | 'hwp'(hwp.js 내용확인) */
	getFormat()    { return this._format; },
	/** 본문 전체 텍스트(검색·복사용). */
	getText()      { return this._text; },
	/** 종이(쪽) 수 — HWPX 는 명시적 쪽나눔 기준, .hwp 는 1. */
	getPageCount() { return this._pages || (this._stage.querySelectorAll('.moca_hwp_page').length || 1); },

	/* 스크롤 위치에서 현재 쪽을 알아내 입력칸에 반영한다(구형 .hwp 는 쪽 구분이 없어 1쪽 고정) */
	_syncPage() {
		if (!this._tb) return;
		var pages = this._stage.querySelectorAll('.moca_hwp_page');
		if (pages.length < 2) return;
		var top = this._body.getBoundingClientRect().top, cur = 1;
		for (var i = 0; i < pages.length; i++) {
			cur = i + 1;
			if (pages[i].getBoundingClientRect().bottom > top + 8) break;
		}
		this._tb.querySelector('.moca_hwp_pageinput').value = String(cur);
	},

	/** 지정 쪽으로 스크롤한다(1부터). */
	goPage(_n) {
		var pages = this._stage.querySelectorAll('.moca_hwp_page');
		if (!pages.length) return;
		var n = Math.max(1, Math.min(pages.length, parseInt(_n, 10) || 1));
		this._body.scrollTop += pages[n - 1].getBoundingClientRect().top - this._body.getBoundingClientRect().top;
		if (this._tb) this._tb.querySelector('.moca_hwp_pageinput').value = String(n);
	},
	/** 현재 보이는 쪽 번호. */
	getPage()  { return this._tb ? (parseInt(this._tb.querySelector('.moca_hwp_pageinput').value, 10) || 1) : 1; },
	nextPage() { this.goPage(this.getPage() + 1); },
	prevPage() { this.goPage(this.getPage() - 1); },
	/** 렌더 결과 DOM(직접 접근 진입점). */
	getContainer() { return this._stage; },

	setZoom(_v) { this._zoom = (_v === 'fit') ? 'fit' : (parseFloat(_v) || 1); this._applyZoom(); },
	getZoom()   { return this._zoom; },
	zoomIn()    { this.setZoom(Math.min(4, (this._scale || 1) + 0.2)); },
	zoomOut()   { this.setZoom(Math.max(0.2, (this._scale || 1) - 0.2)); },
	fitWidth()  { this.setZoom('fit'); },

	download() {
		/* 파일명은 엔진 공통 규칙으로 정한다 — 프록시 URL(…do?name=파일)은 경로 끝이 이름이 아니다(moca.$g.downloadName) */
		moca.$g.downloadFile(this._url, this._name, 'document.hwpx');
	},

	/** 문서만 인쇄 — 화면 UI 없이 렌더 결과만. 배율은 따라가지 않는다(쪽은 언제나 실제 크기). */
	print() {
		var css = '<link rel="stylesheet" href="' + mconfig.mocaHome + '/css/hwpviewer.css">'
			/* @page 는 인쇄 문서 안에서만 — 브라우저 기본 여백(~12.7mm)이 남으면 쪽(794px=A4 폭)이
			   인쇄 영역을 넘쳐 밀리거나 축소된다(워드 뷰어 실측과 같은 뿌리). */
			+ '<style>@page{size:A4;margin:0}</style>';
		/* scalebox 의 화면 배율(transform 인라인)이 인쇄물에 딸려가지 않게 **상자 안**만 가져간다 */
		var src = this._box ? this._box.innerHTML : this._stage.innerHTML;
		moca.$g.printHtml('<!doctype html><html><head><meta charset="utf-8"><title>'
			+ moca.$g.escapeHtml((this._url || '').split('/').pop() || '한글문서') + '</title>' + css
			+ '</head><body class="moca_hwp_print">' + src + '</body></html>');
	},

	clear() {
		this._revokeBlobs();
		this._url = ''; this._text = ''; this._format = ''; this._legacy = null;
		this._setNotice('');
		if (this._tb) {
			this._tb.querySelector('.moca_hwp_fmt').textContent = '-';
			this._tb.querySelector('.moca_hwp_pages').textContent = '/ -';
			this._tb.querySelector('.moca_hwp_pageinput').value = '1';
		}
		this._msg('표시할 문서가 없습니다.');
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
		return '<b>한글문서 뷰어</b>'
			+ '<ul>'
			+ '<li><b>쪽 이동</b> — ◀ ▶ 또는 쪽 번호를 입력하고 Enter (.hwpx 만)</li>'
			+ '<li><b>확대·축소</b> − ＋ · <b>배율 표시를 누르면</b> 폭 맞춤으로</li>'
			+ '<li><b>인쇄</b> — 툴바 없이 쪽만, 화면 배율과 무관하게 실제 크기로</li>'
			+ '<li><b>내려받기</b> — 원본 파일</li>'
			+ '<li><b>.hwpx</b> — 엔진이 직접 그립니다. 글자를 드래그해 <b>복사</b>할 수 있고 Ctrl+F 로 찾힙니다</li>'
			+ '<li><b>.hwp</b>(구형) — 내용 확인용입니다. 그림·쪽나눔은 재현되지 않습니다</li>'
			+ '<li>구형 파일은 한글에서 <b>HWPX 로 저장</b>하면 훨씬 정확하게 보입니다</li>'
			+ '</ul>';
	},

	/** 도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). */
	showHelp() {
		com.alert('<div class="moca_view_help">' + this._helpHtml() + '</div>');
	},
	destroy() {
		if (this._ro) { this._ro.disconnect(); this._ro = null; }
		this._revokeBlobs();
		this._legacy = null;
		this._stage.innerHTML = '';
	},
};

/*
 * Hwpviewer — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Hwpviewer extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, HWPVIEWER_EL_FACADE);
		div._comp = this;
		this._renderHwpviewer();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(hwpviewerProto)) {
	Object.defineProperty(Hwpviewer.prototype, _k, {
		value: hwpviewerProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const HWPVIEWER_EL_FACADE = Component.buildElementFacade(Hwpviewer);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('hwpviewer', Hwpviewer);
