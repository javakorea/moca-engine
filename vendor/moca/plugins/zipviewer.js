/*
 * zipviewer — ZIP 압축파일의 내용을 트리로 보여주는 MOCA 컴포넌트
 * --------------------------------------------------------------------------
 * 위치: vendor/moca/plugins/ — 써드파티 래퍼는 엔진 코어(js/)와 분리해 여기 둔다(§26-2).
 * 벤더 본체: vendor/jszip_3.10.1/jszip.min.js (hwpviewer 와 공유)
 * --------------------------------------------------------------------------
 * <div data-m-type="zipviewer" id="zip_main" data-m-src="/files/서류.zip"></div>
 *
 * - **풀지 않고 본다**: 압축을 내려받아 풀어보기 전에는 안에 뭐가 들었는지 알 수 없다 —
 *   폴더 구조를 트리로 보여주고, 각 파일의 [미리보기]를 누르면 **그 형식의 담당 뷰어**가
 *   모달로 또 뜬다(moca.$g.openFileViewer — pdf·워드·엑셀·PPT·한글·이미지·텍스트).
 *   담당 뷰어가 없는 항목은 [받기](그 파일 하나만 내려받기)로 대체된다.
 * - 항목 바이트는 zip 에서 꺼내 blob URL 로 뷰어에 준다 — 서버 왕복이 없다.
 * - **한글 파일명**: 한국 zip 은 파일명이 CP949(EUC-KR)인 것이 많다. UTF-8 로 엄격 시도 후
 *   실패하면 EUC-KR 로 디코딩한다(textviewer 의 인코딩 판별과 같은 순서).
 * - 지원은 .zip 뿐이다(JSZip). 7z·rar 등은 담당 뷰어가 없어 첨부 흐름에서 내려받기로 폴백.
 *
 * 속성: data-m-src(zip URL) · data-m-toolbar(기본 true) · data-m-help(도움말 화면 설명)
 * 이벤트: data-m-onloaded(fn(comp, {files, folders, url})) · data-m-onerror(fn(comp, error))
 * 메서드: load(url)/setValue(url)/getValue(), loadFile(File), reload(), clear()
 *         getFileList(), preview(path), downloadEntry(path), download(), showHelp(), destroy()
 */
const zipviewerProto = {

	_renderZipviewer() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		this._url  = moca.$g.nul(o.getAttribute('data-m-src')) || '';
		this._name = moca.$g.nul(o.getAttribute('data-m-name')) || '';   // 파일명 — 내려받기용(프록시 …do?name=파일 · blob URL 은 경로 끝이 이름이 아니다)
		this._zip  = null;
		this._blobUrls = [];

		if (!o.classList.contains('moca_zipviewer')) o.classList.add('moca_zipviewer');
		this._ensureStyle();
		this._buildDom();

		if (this._url) this.load(this._url);
		else this._msg('표시할 압축파일이 없습니다.');
	},

	_ensureStyle() {
		var href = mconfig.mocaHome + '/css/zipviewer.css';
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
			tb.className = 'moca_zip_toolbar';
			tb.innerHTML =
				  '<span class="moca_zip_cnt">-</span>'
				+ '<span class="moca_zip_sp"></span>'
				+ '<button type="button" class="moca_zip_btn" data-act="help" title="도움말" aria-label="도움말">?</button>'
				+ '<button type="button" class="moca_zip_btn moca_view_down" data-act="download" title="내려받기"></button>';
			this.el.appendChild(tb);
			this._tb = tb;
			tb.addEventListener('click', function (e) {
				var b = e.target.closest('button[data-act]');
				if (!b) return;
				var a = b.getAttribute('data-act');
				if (a === 'help') self.showHelp();
				else if (a === 'download') self.download();
			});
		}

		var body = document.createElement('div');
		body.className = 'moca_zip_body';
		body.tabIndex = 0;
		this.el.appendChild(body);
		this._body = body;
		/* 잡고 끌 수 있는 두꺼운 스크롤바 — 폰 기본 오버레이 막대는 얇고 사라져 못 잡는다(§79-8) */
		moca.$g.attachDragScrollbar(body);

		/* 트리 행의 버튼·폴더 토글 — 행마다 리스너를 달지 않고 위임 한 곳 */
		body.addEventListener('click', function (e) {
			var btn = e.target.closest('button[data-zip-act]');
			if (btn) {
				var act = btn.getAttribute('data-zip-act');
				var path = btn.getAttribute('data-zip-path');
				if (act === 'preview') self.preview(path);
				else if (act === 'down') self.downloadEntry(path);
				return;
			}
			var fold = e.target.closest('.moca_zip_foldrow');
			if (fold) {
				var node = fold.parentElement;                 // .moca_zip_dir
				var open = node.classList.toggle('is_open');
				fold.querySelector('.moca_zip_fold').textContent = open ? '−' : '+';
			}
		});
		/* 파일 행 더블클릭 = 미리보기 — 버튼과 같은 동작(첨부그리드 관례와 통일) */
		body.addEventListener('dblclick', function (e) {
			var row = e.target.closest('.moca_zip_filerow');
			if (row) self.preview(row.getAttribute('data-zip-path'));
		});
	},

	_msg(_text, _isError) {
		this._body.innerHTML = '';
		var d = document.createElement('div');
		d.className = 'moca_zip_msg' + (_isError ? ' is_error' : '');
		d.textContent = _text;
		this._body.appendChild(d);
	},

	_fire(_attr, _arg) {
		var fn = moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute(_attr)));
		if (fn) { try { fn(this, _arg); } catch (e) { console.error('[zipviewer] ' + _attr + ' 콜백 오류', e); } }
	},

	_revokeBlobs() {
		this._blobUrls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
		this._blobUrls = [];
	},

	/* ── 로드 ─────────────────────────────────────────────────────── */

	async load(_url) {
		if (!_url) { this.clear(); return; }
		this._url = _url;
		this._msg('압축파일을 읽는 중입니다…');
		try {
			var res = await fetch(_url);
			if (!res.ok) throw new Error('HTTP ' + res.status);
			await this._open(await res.arrayBuffer());
		} catch (err) {
			console.error('[zipviewer] 로드 실패', err);
			this._msg('압축파일을 읽지 못했습니다. (' + (err && err.message ? err.message : err) + ')', true);
			this._fire('data-m-onerror', err);
		}
	},

	/** 사용자가 고른 File 을 그대로 연다(서버 업로드 없이). */
	async loadFile(_file) {
		if (!_file) return;
		this._url = '';
		this._msg('압축파일을 읽는 중입니다…');
		try { await this._open(await _file.arrayBuffer()); }
		catch (err) {
			console.error('[zipviewer] 파일 읽기 실패', err);
			this._msg('압축파일을 읽지 못했습니다. (' + (err && err.message ? err.message : err) + ')', true);
			this._fire('data-m-onerror', err);
		}
	},

	reload() { if (this._url) this.load(this._url); },

	/* 한국 zip 파일명은 CP949 가 흔하다 — UTF-8 엄격 시도 후 실패하면 EUC-KR(textviewer 와 같은 순서).
	   JSZip 은 UTF-8 플래그가 선 항목은 스스로 UTF-8 로 읽고, 아닌 항목만 이 함수를 부른다. */
	_decodeName(_bytes) {
		try { return new TextDecoder('utf-8', { fatal: true }).decode(_bytes); }
		catch (e) {
			try { return new TextDecoder('euc-kr').decode(_bytes); }
			catch (e2) { return new TextDecoder('utf-8').decode(_bytes); }
		}
	},

	async _open(_buf) {
		if (typeof JSZip === 'undefined') {
			console.error('[zipviewer] JSZip 미로드 — 벤더 스크립트 로드 순서 확인');
			this._msg('압축 해석기를 불러오지 못했습니다.', true);
			return;
		}
		this._revokeBlobs();
		var self = this;
		this._zip = await JSZip.loadAsync(_buf, { decodeFileName: function (b) { return self._decodeName(b); } });
		this._renderTree();
	},

	/* ── 트리 렌더 ────────────────────────────────────────────────── */

	_fmtSize(_n) {
		if (_n == null || isNaN(_n)) return '';
		return _n < 1024       ? _n + ' B'
		     : _n < 1048576    ? (_n / 1024).toFixed(1) + ' KB'
		     :                   (_n / 1048576).toFixed(1) + ' MB';
	},

	_renderTree() {
		var self = this;
		/* zip 항목(평탄 경로)을 폴더 중첩 구조로 접는다. 빈 폴더 항목(dir)도 노드로 남긴다. */
		var root = { dirs: {}, files: [] };
		var files = 0, folders = 0;
		this._zip.forEach(function (path, entry) {
			var parts = path.replace(/\/$/, '').split('/');
			var node = root;
			for (var i = 0; i < parts.length - 1; i++) {
				if (!node.dirs[parts[i]]) { node.dirs[parts[i]] = { dirs: {}, files: [] }; folders++; }
				node = node.dirs[parts[i]];
			}
			var leaf = parts[parts.length - 1];
			if (entry.dir) { if (!node.dirs[leaf]) { node.dirs[leaf] = { dirs: {}, files: [] }; folders++; } }
			else {
				files++;
				/* 원본 크기 — JSZip 공개 API 에 없어 내부 필드를 방어적으로 읽는다(없으면 표기 생략) */
				var sz = (entry._data && entry._data.uncompressedSize != null) ? entry._data.uncompressedSize : null;
				node.files.push({ name: leaf, path: path, size: sz });
			}
		});

		var esc = moca.$g.escapeHtml, escA = moca.$g.escapeAttr;
		/* 아이콘 경로는 엔진 공통(moca.$g.fileIconSrc) — 첨부목록과 같은 그림이어야 한다 */
		function iconOf(name) {
			return '<img class="moca_fileicon" src="' + moca.$g.fileIconSrc(name) + '" alt="">';
		}
		function renderNode(node, depth) {
			var h = '';
			Object.keys(node.dirs).sort().forEach(function (nm) {
				h += '<div class="moca_zip_dir is_open">'
				  +  '<div class="moca_zip_foldrow" style="--d:' + depth + '">'
				  +  '<span class="moca_zip_fold">−</span><span class="moca_zip_dirname">' + esc(nm) + '</span></div>'
				  +  '<div class="moca_zip_children">' + renderNode(node.dirs[nm], depth + 1) + '</div>'
				  +  '</div>';
			});
			node.files.sort(function (a, b) { return a.name.localeCompare(b.name); }).forEach(function (f) {
				/* zip 안의 zip 은 또 뷰어로 열지 않는다(꺼내 받는 것이 실용적) — 미리보기 대신 [받기] */
				var vt = moca.$g.viewerTypeForFile(f.name);
				var canView = vt && vt !== 'zipviewer';
				h += '<div class="moca_zip_filerow" style="--d:' + depth + '" data-zip-path="' + escA(f.path) + '">'
				  +  iconOf(f.name)
				  +  '<span class="moca_zip_filename" title="' + escA(f.name) + '">' + esc(f.name) + '</span>'
				  +  '<span class="moca_zip_size">' + self._fmtSize(f.size) + '</span>'
				  +  (canView
				      ? '<button type="button" class="moca_zip_btn moca_zip_act" data-zip-act="preview" data-zip-path="' + escA(f.path) + '">미리보기</button>'
				      : '<button type="button" class="moca_zip_btn moca_zip_act" data-zip-act="down" data-zip-path="' + escA(f.path) + '">받기</button>')
				  +  '</div>';
			});
			return h;
		}

		this._body.innerHTML = '<div class="moca_zip_tree">' + renderNode(root, 0) + '</div>';
		if (this._tb) this._tb.querySelector('.moca_zip_cnt').textContent =
			'파일 ' + files + '개' + (folders ? ' · 폴더 ' + folders + '개' : '');
		var bar = this._body._mDragBar; if (bar) bar.sync();
		this._fire('data-m-onloaded', { files: files, folders: folders, url: this._url });
	},

	/* ── 항목 미리보기·내려받기 ───────────────────────────────────── */

	_entry(_path) {
		return (this._zip && this._zip.file(_path)) || null;
	},

	/** 항목을 담당 뷰어 모달로 연다 — 바이트를 꺼내 blob URL 로 준다(서버 왕복 없음). */
	async preview(_path) {
		var entry = this._entry(_path);
		if (!entry) return;
		var name = _path.split('/').pop();
		try {
			var blob = await entry.async('blob');
			var url  = URL.createObjectURL(blob);
			this._blobUrls.push(url);
			if (!moca.$g.openFileViewer({ url: url, name: name })) this.downloadEntry(_path);
		} catch (err) {
			console.error('[zipviewer] 항목 미리보기 실패', err);
			com.alert('이 항목을 열지 못했습니다. (' + (err && err.message ? err.message : err) + ')');
		}
	},

	/** 항목 하나만 내려받는다(압축 전체를 받지 않고). */
	async downloadEntry(_path) {
		var entry = this._entry(_path);
		if (!entry) return;
		var blob = await entry.async('blob');
		var url  = URL.createObjectURL(blob);
		moca.$g.downloadFile(url, _path.split('/').pop());
		setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 10000);
	},

	/* ── 공개 API ─────────────────────────────────────────────────── */

	setValue(_url) { this.load(_url); },
	getValue()     { return this._url; },
	setData(_url)  { this.load(_url); },
	getData()      { return this._url; },

	/** 압축 안 파일 경로 목록(폴더 제외). */
	getFileList() {
		var out = [];
		if (this._zip) this._zip.forEach(function (p, e) { if (!e.dir) out.push(p); });
		return out;
	},

	/** 원본 zip 을 내려받는다. */
	download() {
		/* 파일명은 엔진 공통 규칙으로 정한다 — 프록시 URL(…do?name=파일)은 경로 끝이 이름이 아니다(moca.$g.downloadName) */
		moca.$g.downloadFile(this._url, this._name, 'archive.zip');
	},

	clear() {
		this._revokeBlobs();
		this._zip = null; this._url = '';
		this._msg('표시할 압축파일이 없습니다.');
		if (this._tb) this._tb.querySelector('.moca_zip_cnt').textContent = '-';
	},

	_helpHtml() {
		var own = this._helpOwn();
		var v = moca.$g.nul(this.el.getAttribute('data-m-help'));
		if (!v) return own;
		var s = '';
		if (v.charAt(0) === '#') { var el = document.getElementById(v.slice(1)); if (el) s = el.innerHTML; }
		else s = v;
		return s ? (s + '<hr class="moca_view_help_sep">' + own) : own;
	},

	_helpOwn() {
		return '<b>압축파일 뷰어</b>'
			+ '<ul>'
			+ '<li>압축을 <b>풀지 않고</b> 폴더 구조와 파일 목록을 봅니다</li>'
			+ '<li><b>미리보기</b> — 그 파일 형식의 뷰어가 바로 뜹니다(더블클릭도 같음)</li>'
			+ '<li><b>받기</b> — 뷰어가 없는 형식은 그 파일 하나만 내려받습니다</li>'
			+ '<li><b>내려받기</b> — 원본 zip 전체</li>'
			+ '<li>폴더 이름을 누르면 접고 폅니다(+ −)</li>'
			+ '</ul>';
	},

	/** 도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). */
	showHelp() {
		com.alert('<div class="moca_view_help">' + this._helpHtml() + '</div>');
	},

	destroy() {
		this._revokeBlobs();
		this._zip = null;
		this._body.innerHTML = '';
	},
};

/*
 * Zipviewer — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Zipviewer extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, ZIPVIEWER_EL_FACADE);
		div._comp = this;
		this._renderZipviewer();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(zipviewerProto)) {
	Object.defineProperty(Zipviewer.prototype, _k, {
		value: zipviewerProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const ZIPVIEWER_EL_FACADE = Component.buildElementFacade(Zipviewer);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('zipviewer', Zipviewer);
