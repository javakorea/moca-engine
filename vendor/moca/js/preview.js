/*! MOCA Engine — © teammoca (https://teammoca.co.kr) · MIT License */
/* ── preview.js — 레이아웃 미리보기(렌더링 모드) 임베드 브리지 ─────────────────────
 * winpop 셸이 로드한다. **크로스오리진 iframe 에 안겼을 때만**(=VS Code 미리보기) 동작하고,
 * 새 창($p.openWin)·직접 열기에서는 아무 일도 하지 않는다(parent === window).
 *
 * 하는 일 — 렌더 화면을 골격 미리보기처럼 "클릭해서 찾는" 인스펙터로 만든다:
 *   · 선택 모드: hover 시 컴포넌트 윤곽+배지, 클릭 시 화면 동작을 막고 그 컴포넌트의
 *     식별정보 사슬(id / 타입+순번 / 레이아웃 칸)을 부모(웹뷰)에 postMessage → 소스·아웃라인 이동
 *   · 역방향: 부모가 보낸 pick(소스 커서 위치의 컴포넌트)을 화면에서 찾아 선택 윤곽 + scrollIntoView
 *   · 선택 모드를 끄면 화면을 그대로 조작할 수 있다(버튼·검색 동작)
 *   · 텍스트 선택(2026-09-10): 라벨·헤더 같은 일반 텍스트를 클릭하면 컴포넌트 사슬과 함께 그 텍스트(text)도
 *     보낸다 — 확장이 컴포넌트 소스 구간 안에서 그 문자열(텍스트 노드 또는 data-m-label 같은 속성값)을 찾아
 *     커서를 놓는다. 컴포넌트 타입이 없는 요소(th·td·span…)는 여전히 상위 컴포넌트가 대상이고 텍스트만 덧붙는다.
 *   · 초안 렌더링(2026-09-10): URL 에 draft=1 이면 부모가 보낸 편집기 버퍼(저장 전 HTML)를 화면 XHR 응답으로 돌려준다 —
 *     저장 없이 편집 중인 내용이 그려진다. 부모는 뒷면 iframe 에 그린 뒤 바꿔치기(getscroll/setscroll 로 스크롤 유지)해 깜박임이 없다.
 *   · 텍스트 편집(2026-09-10): 선택 모드에서 텍스트를 더블클릭하면 editreq(picks·text·where)를 보낸다 — 입력은 화면 안이
 *     아니라 **디자인뷰 패널(확장 웹뷰) 중앙의 VS Code 테마 모달**에서 한다(화면 속 입력창은 작고 산만하고, VS Code 의
 *     showInputBox 는 상단이라 불편하다는 피드백 — API 에 중앙 텍스트 입력 모달이 없어 패널이 직접 그린다).
 *     확장이 소스의 그 문자열을 교체하고 저장하면 iframe 이 다시 로드되고, 저장하지 못한 경우(미저장 변경 있음)엔
 *     settext 명령으로 화면 글자만 먼저 바꿔 준다.
 *
 * 식별 규칙은 확장의 pickMatch.js 와 한 쌍이다 — id(스코프 접두사 m$N_ 제거) → 타입+순번 → 칸.
 * 순번은 "현재 화면(winRoot 직속) 것"만 센다 — 중첩 frame(공통 타이틀 등) 안은 다른 소스 파일이라,
 * 그 안을 클릭하면 frame 엘리먼트 자체(소스에 있는 것)를 대상으로 삼는다.
 */
(function () {
	if (window.parent === window) return;                 // 미리보기 임베드가 아니다

	/* ── 미리보기 인증 표식 — 서버 PreviewAuth 와 한 쌍 ──
	   웹뷰(vscode-webview://) 아래 iframe 에서 나가는 요청은 브라우저 기준 크로스사이트라 SameSite=Lax 세션 쿠키가
	   실리지 않는다 — iframe 안에서 로그인해도 다음 요청에 세션이 없어 401(AUTH_REQUIRED)이 반복된다.
	   그래서 같은 출처로 나가는 fetch 에 X-MOCA-Preview 헤더를 얹고, 서버는 (미리보기 모드 기동 + 루프백 + 이 헤더)
	   일 때만 미리보기 사용자 세션으로 처리한다. 커스텀 헤더라 타 출처 페이지는 CORS 사전요청 없이 흉내낼 수 없다. */
	var PREVIEW_HEADER = 'X-MOCA-Preview';
	var _fetch = window.fetch;
	if (typeof _fetch === 'function') {
		window.fetch = function (input, init) {
			try {
				if (typeof input === 'string' && new URL(input, location.href).origin === location.origin) {
					init = Object.assign({}, init || {});
					var h = init.headers;
					if (typeof Headers !== 'undefined' && h instanceof Headers) { h = new Headers(h); h.set(PREVIEW_HEADER, '1'); }
					else { h = Object.assign({}, h || {}); h[PREVIEW_HEADER] = '1'; }
					init.headers = h;
				}
			} catch (e) { /* URL 해석 실패 — 표식 없이 그대로 보낸다 */ }
			return _fetch.call(this, input, init);
		};
	}

	/* ── 초안(draft) 렌더링 — 편집기 버퍼(저장 전 HTML)를 화면 요청의 응답으로 ──
	   URL 에 draft=1 이 있으면 부모(웹뷰)가 'draft' 명령으로 화면 HTML 을 보내 준다. 엔진 getDoc 은 동기 XHR 로 화면을
	   받아오므로 XMLHttpRequest 를 감싸, 그 화면 경로(src)의 요청이면 네트워크 대신 초안 텍스트를 응답으로 돌려준다.
	   셸(winpop.html)은 window.mocaPreview.ready 를 await 해 초안이 도착한 뒤 frame.load 를 시작한다(2초 지나면 서버 파일로).
	   → 저장 없이 타이핑·속성 변경이 그대로 그려지고, 웹뷰는 뒷면 iframe 에 그린 뒤 바꿔치기해 깜박임이 없다(2026-09-10). */
	var _q = new URLSearchParams(location.search);
	var draftSrc = _q.get('src') || '';
	var draftMode = _q.get('draft') === '1' && !!draftSrc;
	var draftHtml = null;
	var _readyResolve = null;
	/* 스크립트 끔(디자인뷰 기본, 2026-10-16 「데이터가 나오니 헷갈려 — 스크립트 중단해」) — 화면 스크립트의 함수 정의는 그대로 두고
	   시작 처리($p.onpageload·onactivate)만 건너뛴다. 조회가 안 돌아 데이터가 비고, displayfunction 같은 참조는 살아 있어 오류가 없다.
	   그리드는 빈 줄 하나를 그려 본문 칸을 고를 수 있게 한다(WebSquare 디자이너와 같음) */
	var noScript = draftMode && _q.get('noscript') === '1';
	function designHtml(h) { return noScript ? String(h).replace(/\$p\.(onpageload|onactivate)(\s*=)/g, function (m0, n, eq) { return '$p.__mocaDesignSkip_' + n + eq; }) : h; }
	window.mocaPreview = {
		draft: draftMode,
		noScript: noScript,
		ready: draftMode ? new Promise(function (resolve) { _readyResolve = resolve; setTimeout(resolve, 2000); }) : Promise.resolve(),
		fillBlank: function () {
			if (!noScript) return;
			var r = document.getElementById('winRoot');
			if (!r) return;
			[].slice.call(r.querySelectorAll('[data-m-type="grid"]')).forEach(function (g) {
				if (typeof g.drawGrid !== 'function') return;
				var row = {};
				[].slice.call(g.querySelectorAll('colgroup col[data-m-columnkey]')).forEach(function (c) { row[c.getAttribute('data-m-columnkey')] = ''; });
				try { g.drawGrid([row]); } catch (e) { console.warn('[preview] 빈 줄 그리기 실패', g.id, e); }
			});
		}
	};
	function samePath(u, p) {
		try { return decodeURIComponent(new URL(u, location.href).pathname) === decodeURIComponent(new URL(p, location.href).pathname); }
		catch (e) { return false; }
	}
	if (draftMode && window.XMLHttpRequest) {
		var _xopen = XMLHttpRequest.prototype.open, _xsend = XMLHttpRequest.prototype.send;
		XMLHttpRequest.prototype.open = function (m, url) { this.__mocaUrl = String(url); return _xopen.apply(this, arguments); };
		XMLHttpRequest.prototype.send = function () {
			if (draftHtml != null && this.__mocaUrl && samePath(this.__mocaUrl, draftSrc)) {
				var self = this;
				Object.defineProperty(self, 'readyState', { value: 4, configurable: true });
				Object.defineProperty(self, 'status', { value: 200, configurable: true });
				Object.defineProperty(self, 'statusText', { value: 'OK (draft)', configurable: true });
				var _body = designHtml(draftHtml);
				Object.defineProperty(self, 'responseText', { value: _body, configurable: true });
				Object.defineProperty(self, 'response', { value: _body, configurable: true });
				setTimeout(function () {                                  // 비동기로 쓴 경우를 위해 콜백도 불러 준다
					try { if (typeof self.onreadystatechange === 'function') self.onreadystatechange(); } catch (e) { }
					try { if (typeof self.onload === 'function') self.onload(); } catch (e) { }
				}, 0);
				return;
			}
			return _xsend.apply(this, arguments);
		};
	}

	/* ── 스크롤 위치 — 뒷면 iframe 으로 바꿔치기할 때 옮긴다 ── */
	function pathOf(el) {
		var p = [];
		while (el && el !== document.documentElement) {
			var i = 0, s = el;
			while ((s = s.previousElementSibling)) i++;
			p.unshift(i);
			el = el.parentElement;
		}
		return p.join('/');
	}
	function byPath(path) {
		if (path === 'window') return window;
		var el = document.documentElement;
		var parts = path === '' ? [] : path.split('/');
		for (var i = 0; i < parts.length && el; i++) el = el.children[parseInt(parts[i], 10)];
		return el || null;
	}
	function scrollState() {
		var out = [{ p: 'window', x: window.scrollX, y: window.scrollY }];
		var all = document.querySelectorAll('*');
		for (var i = 0; i < all.length; i++) {
			var el = all[i];
			if (el.scrollTop || el.scrollLeft) out.push({ p: pathOf(el), x: el.scrollLeft, y: el.scrollTop });
		}
		return out;
	}
	function restoreScroll(list) {
		(list || []).forEach(function (s) {
			var t = byPath(s.p);
			if (!t) return;
			if (t === window) window.scrollTo(s.x, s.y);
			else { t.scrollLeft = s.x; t.scrollTop = s.y; }
		});
	}

	var pickMode = false;
	var selEl = null, hoverEl = null, hoverTextEl = null, badge = null;
	var editTextEl = null;                                // 마지막으로 더블클릭한 텍스트 요소 — settext 가 여기에 반영
	var PLUMB = { tbody: 1, tr: 1, th: 1, td: 1, col: 1, option: 1 };

	function post(pState, pData) {
		try { window.parent.postMessage(Object.assign({ moca: 'winpop', state: pState }, pData || {}), '*'); } catch (e) { /* 부모 차단 */ }
	}
	function root() { return document.getElementById('winRoot'); }

	/* 윤곽·배지 스타일 — 화면 CSS 와 충돌하지 않게 outline 만 쓴다(레이아웃 불변) */
	var _st = document.createElement('style');
	_st.textContent =
		'.moca_pv_hover{outline:2px dashed #4a8fd6 !important;outline-offset:-2px;cursor:crosshair !important;}' +
		'.moca_pv_sel{outline:2px solid #e8a33d !important;outline-offset:-2px;}' +
		'.moca_pv_text{outline:1px dotted #e8a33d !important;outline-offset:1px;}' +
		'#moca_pv_badge{position:fixed;z-index:2147483647;background:#1f2430;color:#dfe6f3;' +
		'font:11px/1.7 Consolas,monospace;padding:0 7px;border-radius:3px;pointer-events:none;' +
		'border:1px solid #4a8fd6;white-space:nowrap;}';
	document.head.appendChild(_st);

	/* ── 대상 결정 — 소스에 존재할 법한 엘리먼트로 승격 ── */

	function nearestFrame(el) { return el && el.closest ? el.closest('[data-m-type="frame"]') : null; }

	/* el 이 중첩 frame(winRoot 가 아닌) 안이면, winRoot 바로 아래 단계의 그 frame 을 반환 */
	function frameBelowRoot(el, r) {
		var f = nearestFrame(el), last = null;
		while (f && f !== r) { last = f; f = f.parentElement ? nearestFrame(f.parentElement) : null; }
		return f === r ? last : null;
	}

	function typeOf(el) {
		var t = el.getAttribute && el.getAttribute('data-m-type');
		t = t ? t.toLowerCase() : null;
		if (t && PLUMB[t]) t = null;
		if (!t && el.getAttribute && el.getAttribute('data-m-layout') != null) t = 'layout';   // 하위호환 선언
		return t;
	}

	function resolveTarget(el) {
		var r = root();
		if (!r || !el || !r.contains(el)) return null;
		var f = frameBelowRoot(el, r);
		if (f) return f;                                   // 공통화면(중첩 frame) 안 → frame 자체
		var n = el;
		while (n && n !== r) {
			if (typeOf(n) || (n.getAttribute && n.getAttribute('data-m-layout-part') != null)) return n;
			n = n.parentElement;
		}
		return null;
	}

	/* ── pick 만들기/찾기 — pickMatch.js 와 같은 규칙 ── */

	/* 엘리먼트의 소속 화면 = 자기보다 위의 가장 가까운 frame (자기 자신이 frame 이어도 부모 기준) */
	function ctxOf(el) { return el.parentElement ? nearestFrame(el.parentElement) : null; }

	/* 현재 화면 소속의 타입 t 컴포넌트 전부 (문서순) — 순번(ord)의 기준 집합 */
	function elsOfType(t, r) {
		var sel = t === 'layout' ? '[data-m-type="layout"],[data-m-layout]' : '[data-m-type="' + t + '"]';
		return [].slice.call(r.querySelectorAll(sel)).filter(function (e) { return ctxOf(e) === r && typeOf(e) === t; });
	}

	function pickOf(el, r) {
		var t = typeOf(el);
		return {
			type: t,
			id: el.id ? el.id.replace(/^m\$\d+_/, '') : null,
			part: el.getAttribute ? el.getAttribute('data-m-layout-part') : null,
			ord: t ? elsOfType(t, r).indexOf(el) : null
		};
	}

	function chainOf(el, r) {
		var picks = [], n = el;
		while (n && n !== r) {
			if (typeOf(n) || (n.getAttribute && n.getAttribute('data-m-layout-part') != null)) picks.push(pickOf(n, r));
			n = n.parentElement;
		}
		return picks;                                      // 깊은 것부터
	}

	function findByPick(p) {
		var r = root();
		if (!r) return null;
		if (p.id) {
			var el = document.getElementById(p.id);
			if (!el) {
				var spa = r.querySelectorAll('[id]');       // data-m-spa 접두사(m$N_id) 대응
				for (var i = 0; i < spa.length; i++) if (spa[i].id.replace(/^m\$\d+_/, '') === p.id) { el = spa[i]; break; }
			}
			if (el && r.contains(el)) return el;
		}
		if (p.type) {
			var all = elsOfType(p.type, r);
			if (p.ord != null && all[p.ord]) return all[p.ord];
			if (all.length === 1) return all[0];
		}
		if (p.part != null) {
			var parts = [].slice.call(r.querySelectorAll('[data-m-layout-part="' + p.part + '"]'))
				.filter(function (e) { return ctxOf(e) === r; });
			if (parts.length) return parts[0];
		}
		return null;
	}

	/* ── 텍스트 선택 — 클릭한 자리의 "직접 텍스트" ──
	   엘리먼트 자신의 텍스트 노드만 모은다(자식 엘리먼트의 글자는 제외 — 폼 전체 텍스트가 잡히면 안 된다).
	   클릭 지점에 직접 텍스트가 없으면(아이콘 등) 대상 컴포넌트까지 올라가며 찾는다. */
	function ownText(el) {
		var s = '';
		for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3) s += n.nodeValue;
		return s.replace(/\s+/g, ' ').trim();
	}
	function textElUnder(from, target) {
		var n = from;
		while (n && n.nodeType === 1) {
			var t = ownText(n);
			if (t && t.length <= 80) return n;
			if (n === target) break;
			n = n.parentElement;
		}
		return null;
	}

	/* ── 표시 ── */

	function setHover(el, ev) {
		var tEl = (el && ev) ? textElUnder(ev.target, el) : null;
		if (hoverEl === el && hoverTextEl === tEl) { if (badge && ev) place(ev); return; }
		if (hoverEl) hoverEl.classList.remove('moca_pv_hover');
		if (hoverTextEl) hoverTextEl.classList.remove('moca_pv_text');
		hoverEl = el; hoverTextEl = tEl;
		if (badge) { badge.remove(); badge = null; }
		if (!el) return;
		el.classList.add('moca_pv_hover');
		if (tEl && tEl !== el) tEl.classList.add('moca_pv_text');
		var p = pickOf(el, root());
		badge = document.createElement('div');
		badge.id = 'moca_pv_badge';
		badge.textContent = (p.type || ('칸 ' + (p.part || ''))) + (p.id ? '#' + p.id : '')
			+ (tEl ? ' · "' + ownText(tEl) + '"' : '');
		document.body.appendChild(badge);
		if (ev) place(ev);
	}
	function place(ev) {
		if (!badge) return;
		var x = Math.min(ev.clientX + 12, window.innerWidth - badge.offsetWidth - 6);
		var y = Math.min(ev.clientY + 14, window.innerHeight - badge.offsetHeight - 4);
		badge.style.left = x + 'px'; badge.style.top = y + 'px';
	}
	function setSel(el) {
		if (selEl) selEl.classList.remove('moca_pv_sel');
		selEl = el;
		if (el) el.classList.add('moca_pv_sel');
	}

	/* ── 이벤트 ── */

	document.addEventListener('dblclick', function (e) {
		if (!pickMode) return;
		e.preventDefault(); e.stopPropagation();
		/* 그리드 그룹 머리글 칸(id 없는 th) — 글자가 소스의 data-m-group·그룹 th 에 있으므로 칸 편집(이름 바꾸기)으로 */
		var gci = cellInfo(e.target);
		if (gci && gci.kind === 'grid' && gci.hr != null && (!gci.key || !(gci.el.innerText || '').trim())) {
			/* 그룹 칸 = 그룹 이름 / 글자가 빈 열 머리글 = 열 제목(빈 머리글은 고를 글자가 없어 일반 글자 고치기로는 못 연다) */
			pickCell(gci, {});
			var gp = cellPayload();
			gp.text = (gci.el.innerText || '').trim(); gp.label = cellLabel(); gp.op = gci.key ? 'label' : 'rename';
			post('cellrename', gp);
			return;
		}
		var el = resolveTarget(e.target);
		if (!el) return;
		var tEl = textElUnder(e.target, el);
		if (!tEl) return;
		editTextEl = tEl;
		setSel(el);
		post('editreq', {
			picks: chainOf(el, root()), text: ownText(tEl),
			where: (pickOf(el, root()).type || '칸') + (el.id ? '#' + el.id.replace(/^m\$\d+_/, '') : '')
				+ ' · <' + tEl.tagName.toLowerCase() + (tEl.getAttribute('data-m-type') ? ' data-m-type="' + tEl.getAttribute('data-m-type') + '"' : '') + '>'
		});
	}, true);

	document.addEventListener('mousemove', function (e) {
		if (!pickMode) return;
		setHover(resolveTarget(e.target), e);
	}, true);

	/* ── 칸 선택(2026-10-16 — WebSquare 디자이너의 칸 편집) ──
	   폼 칸(data-m-cell)·그리드 열(th H_키 · td 키)을 누르면 칸을 고른다. Shift = 사각형, Ctrl = 하나씩 더하고 빼기.
	   칸 안의 컴포넌트를 누르면 종전처럼 컴포넌트를 고르고, Shift·Ctrl 을 누른 채면 그 칸을 고른다.
	   부모에게는 「어느 폼·그리드(picks) · 몇 번째 줄·칸(form {r,c}) 또는 열 키(grid {key})」만 넘긴다 — 소스는 확장이 고친다 */
	var GRID_SPECIAL = { ROW_NUM: 1, DEL_CHK: 1, status: 1 };
	var cellSel = null;                                     // { owner, kind, list:[{el,r,c}|{el,key}], anchor }
	function cleanId(id) { return String(id || '').replace(/^m\$\d+_/, ''); }
	function ownedBy(el, sel, owner) { var o = el.closest(sel); return o === owner; }
	function formRowsOf(owner) { return [].slice.call(owner.querySelectorAll('[data-m-row]')).filter(function (r) { return ownedBy(r, '[data-m-type="form"]', owner); }); }
	function rowCellsOf(row) { return [].slice.call(row.querySelectorAll('[data-m-cell]')).filter(function (c) { return c.closest('[data-m-row]') === row; }); }
	function cellInfo(t) {
		var r = root();
		if (!r || !t || !t.closest || !r.contains(t)) return null;
		var fc = t.closest('[data-m-cell]');
		var gc = t.closest('td[id],th');
		if (gc && fc && fc.contains(gc)) fc = null;          // 폼 칸 안의 그리드 → 그리드가 안쪽
		if (gc && !fc) {
			var g = gc.closest('[data-m-type="grid"]');
			if (!g) return null;
			var id = cleanId(gc.id);
			if (gc.tagName === 'TH') {
				/* 머리글 칸 — 그 칸 하나(그룹 칸은 id 가 없다). 줄·칸 순번은 소스 thead 기준(엔진이 앞에 붙인 특수 칸은 뺀다) */
				var tr = gc.parentElement, thead = tr && tr.parentElement;
				if (!thead || thead.tagName !== 'THEAD' || thead.closest('[data-m-type="grid"]') !== g) return null;
				var hkey = id.indexOf('H_') === 0 ? id.slice(2) : '';
				if (GRID_SPECIAL[hkey]) return null;
				var ths = [].slice.call(tr.children).filter(function (x) { return x.tagName === 'TH' && !GRID_SPECIAL[cleanId(x.id).replace(/^H_/, '')]; });
				return { owner: g, kind: 'grid', el: gc, key: hkey || null, hr: [].slice.call(thead.children).indexOf(tr), hc: ths.indexOf(gc) };
			}
			if (!id || GRID_SPECIAL[id]) return null;
			return { owner: g, kind: 'grid', el: gc, key: id };        // 본문 칸 — 그 칸 하나만 칠한다(열 편집은 그 열 기준)
		}
		if (fc) {
			var f = fc.closest('[data-m-type="form"]');
			var row = fc.closest('[data-m-row]');
			if (!f || !row || !ownedBy(row, '[data-m-type="form"]', f)) return null;
			return { owner: f, kind: 'form', el: fc, r: formRowsOf(f).indexOf(row), c: rowCellsOf(row).indexOf(fc) };
		}
		return null;
	}
	function cellEls(ci) { return [ci.el]; }               // 누른 칸 하나만 칠한다(2026-10-16 「컬럼 모든 셀이 선택되자나」)
	function paintCells(on) {
		if (!cellSel) return;
		cellSel.list.forEach(function (ci) { cellEls(ci).forEach(function (x) { x.classList.toggle('moca_pv_cellsel', on); }); });
	}
	function clearCells() { paintCells(false); cellSel = null; }
	function sameCell(a, b) { return a.kind === 'grid' ? a.el === b.el : (a.r === b.r && a.c === b.c); }
	function colSpanOf(el) { return Math.max(1, parseInt(el.getAttribute('colspan'), 10) || 1); }
	function logicalCol(ci) { var cs = rowCellsOf(ci.el.closest('[data-m-row]')), s = 0; for (var i = 0; i < ci.c; i++) s += colSpanOf(cs[i]); return { s: s, e: s + colSpanOf(ci.el) }; }
	function gridKeys(owner) {
		return [].slice.call(owner.querySelectorAll('thead th[id]')).filter(function (x) { return x.closest('[data-m-type="grid"]') === owner; })
			.map(function (x) { var id = cleanId(x.id); return id.indexOf('H_') === 0 ? id.slice(2) : ''; }).filter(function (k) { return k && !GRID_SPECIAL[k]; });
	}
	function rectCells(a, b) {                               // Shift — 두 칸을 꼭짓점으로 하는 사각형
		if (a.kind === 'grid') {
			if (a.hr != null && b.hr != null) {                 // 같은 머리글 줄의 칸들
				if (a.hr !== b.hr) return [b];
				var row = b.el.parentElement, out1 = [];
				[].slice.call(row.children).forEach(function (x) {
					var c = cellInfo(x);
					if (c && c.hc >= Math.min(a.hc, b.hc) && c.hc <= Math.max(a.hc, b.hc)) out1.push(c);
				});
				return out1;
			}
			if (a.hr != null || b.hr != null) return [b];
			var ks = gridKeys(a.owner), i = ks.indexOf(a.key), j = ks.indexOf(b.key);   // 같은 본문 줄의 칸들
			if (i < 0 || j < 0) return [b];
			var tr2 = b.el.parentElement;
			return ks.slice(Math.min(i, j), Math.max(i, j) + 1).map(function (k) {
				var td = [].slice.call(tr2.children).find(function (x) { return cleanId(x.id) === k; });
				return td ? { owner: a.owner, kind: 'grid', key: k, el: td } : null;
			}).filter(Boolean);
		}
		var la = logicalCol(a), lb = logicalCol(b), lo = Math.min(la.s, lb.s), hi = Math.max(la.e, lb.e);
		var rows = formRowsOf(a.owner), out = [];
		for (var r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) {
			var cs = rowCellsOf(rows[r]), s = 0;
			for (var c = 0; c < cs.length; c++) { var w = colSpanOf(cs[c]); if (s < hi && s + w > lo) out.push({ owner: a.owner, kind: 'form', el: cs[c], r: r, c: c }); s += w; }
		}
		return out;
	}
	function pickCell(ci, e) {
		paintCells(false);
		if (cellSel && cellSel.owner === ci.owner && e.shiftKey && cellSel.anchor) cellSel.list = rectCells(cellSel.anchor, ci);
		else if (cellSel && cellSel.owner === ci.owner && (e.ctrlKey || e.metaKey)) {
			var k = cellSel.list.findIndex(function (x) { return sameCell(x, ci); });
			if (k >= 0) cellSel.list.splice(k, 1); else cellSel.list.push(ci);
			cellSel.anchor = ci;
		} else cellSel = { owner: ci.owner, kind: ci.kind, list: [ci], anchor: ci };
		if (!cellSel.list.length) { cellSel = null; return; }
		paintCells(true);
	}
	function cellPayload() {
		if (!cellSel) return null;
		return { picks: chainOf(cellSel.owner, root()), kind: cellSel.kind,
			cells: cellSel.list.map(function (x) { return x.kind === 'grid' ? { key: x.key, hr: x.hr, hc: x.hc } : { r: x.r, c: x.c }; }) };
	}
	function cellLabel() {
		if (!cellSel) return '';
		var o = pickOf(cellSel.owner, root());
		var head = cellSel.list.some(function (x) { return x.hr != null; });
		return o.type + (o.id ? '#' + o.id : '') + ' · ' + (cellSel.kind === 'grid'
			? (head ? '머리글 ' : '열 ') + cellSel.list.map(function (x) { return x.key || '(그룹)'; }).join(', ')
			: cellSel.list.length + '칸');
	}
	/* 칸을 누른 것인가 — 칸 위의 컴포넌트가 폼·그리드 자신이거나(빈 자리), Shift·Ctrl 을 눌렀을 때 */
	function cellClick(e) {
		var ci = cellInfo(e.target);
		if (!ci) return null;
		var t = resolveTarget(e.target);
		if (t === ci.owner || e.shiftKey || e.ctrlKey || e.metaKey) return ci;
		return null;
	}

	document.addEventListener('click', function (e) {
		if (!pickMode) return;
		e.preventDefault(); e.stopPropagation();           // 선택 모드에선 화면 동작을 막는다
		if (splitJustDragged) return;                      // 칸 경계를 끌고 놓은 직후의 click — 선택으로 보지 않는다
		var ci = cellClick(e);
		if (ci) {
			pickCell(ci, e);
			setSel(ci.owner);
			var pl = cellPayload();
			if (pl) post('cellpick', pl);
			return;
		}
		clearCells();
		var el = resolveTarget(e.target);
		if (!el) return;
		setSel(el);
		var tEl = textElUnder(e.target, el);
		post('pick', { picks: chainOf(el, root()), text: tEl ? ownText(tEl) : null });
	}, true);

	/* ── 디자인 편집(2026-10-16 — WebSquare 디자이너와 같은 편집을 실제 화면에서) ──
	   화면 안에서 누른 단축키·우클릭·팔레트 끌어 놓기를 부모(디자인뷰)로 넘긴다. 소스는 부모(확장)가 고친다 —
	   여기서는 「무엇을(picks) · 어디에(where)」만 알린다. 선택 모드일 때만 동작한다 */
	function selPicks() { return selEl ? chainOf(selEl, root()) : null; }

	/* 그리드 열 폭 끌기 → 소스에 남긴다(2026-10-16 「제목 열을 줄였는데 실행하면 그대로」) — 엔진의 끌기(grid.js ③ 확정)는 화면의 col 폭만 바꾼다.
	   머리글을 누를 때 그 그리드 col 폭을 적어 두고, 놓은 뒤(엔진 mouseup 다음 — window 단계) 달라진 열만 부모에 알린다 */
	/* ── 레이아웃 칸 경계 끌기(2026-10-16 「골격에서는 되는데 디자인뷰에서도」) ──
	   칸 사이 틈(gap)에 마우스를 대면 끌 수 있다. 끄는 동안은 두 칸의 flex 만 바꿔 보여 주고, 놓으면 새 비율을 부모에 알린다 —
	   소스(data-m-layout)는 확장이 고친다. 비율 계산은 골격(CANVAS_JS resizePair)과 같은 규칙:
	   숫자/auto 는 두 칸 합을 지켜 다시 나눔(칸이 둘이면 합 10 · 0.5 단위), px 는 px 로, fit 은 px 로 바뀐다 */
	function layoutSpec(L) {
		var m = /^\s*([hv])(.*)$/i.exec(L.getAttribute('data-m-layout') || '');
		return m ? { dir: m[1].toLowerCase(), toks: m[2].split(':').map(function (t) { return t.trim(); }) } : null;
	}
	function layoutParts(L) {
		return [].slice.call(L.children).filter(function (k) {
			if (/^(SPAN|STYLE|SCRIPT|TEMPLATE)$/.test(k.tagName)) return false;
			var cs = getComputedStyle(k);
			return cs.display !== 'none' && cs.position !== 'absolute' && cs.position !== 'fixed';
		});
	}
	function flexOf(tok) {
		if (/^\d+(?:\.\d+)?px$/.test(tok)) return '0 0 ' + tok;
		if (tok === 'fit') return '0 0 auto';
		if (tok === 'auto') return '1 1 0';
		return (parseFloat(tok) || 1) + ' 1 0';
	}
	function resizePair(tA, tB, pxA, pxB, onlyTwo) {
		var isPx = function (t) { return /^\d+(?:\.\d+)?px$/.test(t); };
		var w = function (t) { return t === 'auto' ? 1 : parseFloat(t) || 1; };
		var fmt = function (n) { n = Math.round(n * 10) / 10; return String(n % 1 ? n : Math.round(n)); };
		if (isPx(tA) || tA === 'fit') return [Math.round(pxA) + 'px', tB];
		if (isPx(tB) || tB === 'fit') return [tA, Math.round(pxB) + 'px'];
		if (onlyTwo) { var na = Math.max(0.5, Math.min(9.5, Math.round(pxA / (pxA + pxB) * 20) / 2)); return [fmt(na), fmt(10 - na)]; }
		var S = w(tA) + w(tB), nb = S * pxA / (pxA + pxB);
		return [fmt(nb), fmt(S - nb)];
	}
	/* 마우스 자리의 칸 경계 — 가장 안쪽 레이아웃부터 본다 */
	function splitAt(x, y) {
		var r = root(); if (!r) return null;
		var Ls = [].slice.call(r.querySelectorAll('[data-m-layout]')).reverse();
		for (var li = 0; li < Ls.length; li++) {
			var L = Ls[li], sp = layoutSpec(L);
			if (!sp) continue;
			var lb = L.getBoundingClientRect();
			if (x < lb.left || x > lb.right || y < lb.top || y > lb.bottom) continue;
			var parts = layoutParts(L);
			if (parts.length !== sp.toks.length || parts.length < 2) continue;
			var horiz = sp.dir === 'h' && getComputedStyle(L).flexDirection.indexOf('row') === 0;
			if (sp.dir === 'h' && !horiz) continue;                  // 좁은 폭(모바일)에서 세로로 쌓인 가로 레이아웃 — 끌 경계가 아니다
			for (var i = 0; i < parts.length - 1; i++) {
				var a = parts[i].getBoundingClientRect(), b = parts[i + 1].getBoundingClientRect();
				var lo = horiz ? a.right : a.bottom, hi = horiz ? b.left : b.top, p = horiz ? x : y;
				if (p >= lo - 3 && p <= hi + 3) return { L: L, sp: sp, parts: parts, i: i, horiz: horiz };
			}
		}
		return null;
	}
	var splitDrag = null, splitHover = null, splitJustDragged = false;
	_st.textContent += '.moca_pv_split_h{cursor:col-resize !important;}.moca_pv_split_v{cursor:row-resize !important;}' +
		'.moca_pv_split_line{position:fixed;z-index:2147483646;background:#4a8fd6;opacity:.7;pointer-events:none;}';
	function splitLine(s, at) {
		var ln = document.getElementById('moca_pv_split_line');
		if (!s) { if (ln) ln.remove(); document.documentElement.classList.remove('moca_pv_split_h', 'moca_pv_split_v'); return; }
		if (!ln) { ln = document.createElement('div'); ln.id = 'moca_pv_split_line'; ln.className = 'moca_pv_split_line'; document.body.appendChild(ln); }
		var lb = s.L.getBoundingClientRect();
		if (s.horiz) { ln.style.left = (at - 1) + 'px'; ln.style.top = lb.top + 'px'; ln.style.width = '3px'; ln.style.height = lb.height + 'px'; }
		else { ln.style.top = (at - 1) + 'px'; ln.style.left = lb.left + 'px'; ln.style.height = '3px'; ln.style.width = lb.width + 'px'; }
		document.documentElement.classList.toggle('moca_pv_split_h', s.horiz);
		document.documentElement.classList.toggle('moca_pv_split_v', !s.horiz);
	}
	document.addEventListener('mousemove', function (e) {
		if (!pickMode) return;
		if (splitDrag) {
			var d = splitDrag, p = d.s.horiz ? e.clientX : e.clientY;
			var delta = Math.max(24 - d.sizeA, Math.min(d.sizeB - 24, p - d.start));
			var pair = resizePair(d.s.sp.toks[d.s.i], d.s.sp.toks[d.s.i + 1], d.sizeA + delta, d.sizeB - delta, d.s.sp.toks.length === 2);
			d.s.parts[d.s.i].style.flex = flexOf(pair[0]); d.s.parts[d.s.i + 1].style.flex = flexOf(pair[1]);
			d.last = d.s.sp.toks.slice(); d.last[d.s.i] = pair[0]; d.last[d.s.i + 1] = pair[1];
			splitLine(d.s, d.mid + delta);
			e.preventDefault(); e.stopPropagation();
			return;
		}
		var s = splitAt(e.clientX, e.clientY);
		splitHover = s;
		if (s) {
			var a = s.parts[s.i].getBoundingClientRect(), b = s.parts[s.i + 1].getBoundingClientRect();
			splitLine(s, s.horiz ? (a.right + b.left) / 2 : (a.bottom + b.top) / 2);
		} else splitLine(null);
	}, true);
	document.addEventListener('mousedown', function (e) {
		if (!pickMode || !splitHover || e.button !== 0) return;
		var s = splitHover, a = s.parts[s.i].getBoundingClientRect(), b = s.parts[s.i + 1].getBoundingClientRect();
		splitDrag = { s: s, start: s.horiz ? e.clientX : e.clientY, sizeA: s.horiz ? a.width : a.height, sizeB: s.horiz ? b.width : b.height,
			mid: s.horiz ? (a.right + b.left) / 2 : (a.bottom + b.top) / 2, last: null };
		e.preventDefault(); e.stopPropagation();
	}, true);
	window.addEventListener('mouseup', function (e) {
		if (!splitDrag) return;
		var d = splitDrag; splitDrag = null; splitLine(null);
		if (!d.last) return;
		splitJustDragged = true; setTimeout(function () { splitJustDragged = false; }, 50);   // 놓은 뒤 따라오는 click 은 선택으로 보지 않는다
		post('ratio', { picks: chainOf(d.s.L, root()), dir: d.s.sp.dir, tokens: d.last });
	}, true);
	document.addEventListener('click', function (e) {
		if (splitJustDragged) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); }
	}, true);

	var colSnap = null;
	function colWidths(g) {
		var out = {};
		[].slice.call(g.querySelectorAll('colgroup col[data-m-columnkey]')).forEach(function (c) {
			if (c.closest('[data-m-type="grid"]') !== g) return;
			var k = c.getAttribute('data-m-columnkey');
			if (!k || GRID_SPECIAL[k] || c.getAttribute('data-m-hide') === 'true') return;
			out[k] = c.style.width || '';
		});
		return out;
	}
	document.addEventListener('mousedown', function (e) {
		colSnap = null;
		if (!pickMode || !e.target.closest) return;
		var th = e.target.closest('thead th');
		var g = th && th.closest('[data-m-type="grid"]');
		if (g) colSnap = { grid: g, before: colWidths(g) };
	}, true);
	window.addEventListener('mouseup', function () {
		if (!colSnap) return;
		var s = colSnap; colSnap = null;
		setTimeout(function () {                          // 엔진이 col 에 최종 폭을 쓴 뒤에 잰다
			var after = colWidths(s.grid), widths = {}, n = 0;
			Object.keys(after).forEach(function (k) {
				if (after[k] && after[k] !== s.before[k]) { widths[k] = Math.round(parseFloat(after[k])) + 'px'; n++; }
			});
			if (n) post('colwidth', { picks: chainOf(s.grid, root()), kind: 'grid', widths: widths });
		}, 0);
	});
	/* Ctrl+S — 선택 모드와 무관하게 부모(디자인뷰)의 저장으로 넘긴다. 안 넘기면 브라우저 「페이지 저장」 창이 뜬다(2026-10-16) */
	document.addEventListener('keydown', function (e) {
		if (!(e.ctrlKey || e.metaKey) || String(e.key).toLowerCase() !== 's') return;
		e.preventDefault(); e.stopPropagation();
		post('key', { op: 'save', all: e.shiftKey });
	}, true);
	document.addEventListener('keydown', function (e) {
		if (!pickMode) return;
		var k = (e.key || '').toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
		var op = null;
		/* 칸을 골랐으면 칸 편집 단축키 — 브라우저 단축키(Ctrl+Shift+R 새로고침·I 개발도구)와 겹치지 않게 화살표를 쓴다 */
		if (cellSel) {
			var cop = null;
			/* 그리드 Ctrl+M — 머리글 칸이면 머리글 병합, 본문 칸 두 개 이상이면 본문 가로 병합, 본문 칸 하나면 같은 값 세로 병합 */
			if (ctrl && k === 'm') {
				if (cellSel.kind !== 'grid') cop = 'merge';
				else if (cellSel.list.some(function (x) { return x.hr != null; })) cop = 'merge';
				else cop = cellSel.list.length > 1 ? 'hmerge' : 'colmerge';
			}
			else if (ctrl && e.shiftKey && k === 'arrowleft') cop = 'colL';
			else if (ctrl && e.shiftKey && k === 'arrowright') cop = 'colR';
			else if (ctrl && e.shiftKey && k === 'arrowup') cop = 'rowU';
			else if (ctrl && e.shiftKey && k === 'arrowdown') cop = 'rowD';
			else if (e.altKey && k === 'arrowleft') cop = 'moveL';
			else if (e.altKey && k === 'arrowright') cop = 'moveR';
			else if (e.altKey && k === 'c') cop = 'delCol';
			else if (e.altKey && k === 'r') cop = 'delRow';
			else if (k === 'escape') { e.preventDefault(); clearCells(); return; }
			else if (k === 'delete') { e.preventDefault(); return; }      // 칸 선택 중 Del 로 폼·그리드 통째 삭제를 막는다
			if (cop) {
				e.preventDefault(); e.stopPropagation();
				var pl = cellPayload(); pl.op = cop;
				post('cellkey', pl);
				return;
			}
		}
		if (ctrl && k === 'z') op = e.shiftKey ? 'redo' : 'undo';
		else if (ctrl && k === 'y') op = 'redo';
		else if (ctrl && k === 'c') op = 'copy';
		else if (ctrl && k === 'x') op = 'cut';
		else if (ctrl && k === 'v') op = 'paste';
		else if (ctrl && k === 'd') op = 'dup';
		else if (e.altKey && k === 'arrowup') op = 'up';
		else if (e.altKey && k === 'arrowdown') op = 'down';
		else if (k === 'delete') op = 'delete';
		else if (k === 'escape') { setSel(null); return; }
		if (!op) return;
		e.preventDefault(); e.stopPropagation();
		post('key', { op: op, picks: selPicks() });
	}, true);
	document.addEventListener('contextmenu', function (e) {
		if (!pickMode) return;
		e.preventDefault(); e.stopPropagation();
		/* 칸 위 우클릭 — 고른 칸 밖이면 그 칸 하나를 고르고 칸 메뉴를 연다 */
		var ci = cellInfo(e.target);
		if (ci && (resolveTarget(e.target) === ci.owner || (cellSel && cellSel.owner === ci.owner))) {
			if (!cellSel || cellSel.owner !== ci.owner || !cellSel.list.some(function (x) { return sameCell(x, ci); })) pickCell(ci, {});
			setSel(ci.owner);
			var pl = cellPayload();
			pl.x = e.clientX; pl.y = e.clientY; pl.label = cellLabel(); pl.text = (ci.el.innerText || '').trim();
			post('ctx', pl);
			return;
		}
		clearCells();
		var el = resolveTarget(e.target);
		if (el) setSel(el);
		post('ctx', { picks: el ? chainOf(el, root()) : null, x: e.clientX, y: e.clientY,
			label: el ? ((pickOf(el, root()).type || '칸') + (el.id ? '#' + el.id.replace(/^m\$\d+_/, '') : '')) : '' });
	}, true);

	/* 팔레트 끌어 놓기 — 칸·폼·위젯·탭 같은 그릇이면 「안」, 아니면 위·아래 절반으로 「앞/뒤」 */
	var CONTAINER = { form: 1, widget: 1, tab: 1, mdi: 1 };
	var dropEl = null, dropWhere = null;
	function isMocaDrag(dt) { var t = dt && dt.types ? [].slice.call(dt.types) : []; return t.indexOf('application/vnd.moca.component') >= 0 || t.indexOf('text/plain') >= 0; }
	function clearDropMark() { if (dropEl) dropEl.classList.remove('moca_pv_drop_in', 'moca_pv_drop_before', 'moca_pv_drop_after'); dropEl = null; dropWhere = null; }
	function dropPlan(e) {
		var el = resolveTarget(e.target);
		if (!el) return null;
		var t = typeOf(el);
		if (!t || CONTAINER[t]) return { el: el, where: 'inside' };   // 레이아웃 칸·그릇 → 안
		var r = el.getBoundingClientRect();
		return { el: el, where: (e.clientY - r.top) < r.height / 2 ? 'before' : 'after' };
	}
	document.addEventListener('dragover', function (e) {
		if (!pickMode || !isMocaDrag(e.dataTransfer)) return;
		var p = dropPlan(e);
		if (!p) { clearDropMark(); return; }
		e.preventDefault();
		try { e.dataTransfer.dropEffect = 'copy'; } catch (x) { /* 무시 */ }
		if (dropEl !== p.el || dropWhere !== p.where) {
			clearDropMark();
			dropEl = p.el; dropWhere = p.where;
			dropEl.classList.add(p.where === 'inside' ? 'moca_pv_drop_in' : 'moca_pv_drop_' + p.where);
		}
	}, true);
	document.addEventListener('dragleave', function (e) { if (!e.relatedTarget) clearDropMark(); }, true);
	document.addEventListener('drop', function (e) {
		if (!pickMode) return;
		var p = dropPlan(e);
		clearDropMark();
		if (!p) return;
		var type = '';
		try { type = e.dataTransfer.getData('application/vnd.moca.component'); } catch (x) { /* 없음 */ }
		if (!type) { try { var s = e.dataTransfer.getData('text/plain') || ''; if (s.indexOf('moca:') === 0) type = s.slice(5); } catch (x) { /* 없음 */ } }
		if (!type) return;
		e.preventDefault(); e.stopPropagation();
		post('drop', { picks: chainOf(p.el, root()), where: p.where, type: type });
	}, true);

	/* 가이드 — 선택 모드에서 컴포넌트마다 옅은 점선, 내용이 없어 크기가 0 인 것(빈 그룹·데이터 없는 트리 등)은
	   이름표가 붙은 빗금 칸으로 잡아 준다. 「안 그려져도 영역이 보여야 고르고 끌어 놓을 수 있다」(WebSquare 디자이너와 같음).
	   빈 칸만 최소 크기를 주고 나머지는 outline 이라 화면 배치가 달라지지 않는다. 화면 파일에는 아무것도 남지 않는다 */
	function decorate() {
		var r = root();
		if (!r) return;
		document.body.classList.toggle('moca_pv_guides', !!pickMode);
		var all = r.querySelectorAll('[data-m-type],[data-m-layout-part]');
		for (var i = 0; i < all.length; i++) {
			var el = all[i];
			if (!pickMode) { el.classList.remove('moca_pv_empty'); continue; }
			if (el.classList.contains('moca_pv_empty')) continue;
			var cs = window.getComputedStyle(el);
			if (cs.display === 'none' || cs.visibility === 'hidden') continue;
			var b = el.getBoundingClientRect();
			if (b.width >= 4 && b.height >= 4) continue;
			el.classList.add('moca_pv_empty');
			var p = pickOf(el, r);
			el.setAttribute('data-moca-pv-name', (p.type || ('칸 ' + (p.part || ''))) + (p.id ? ' #' + p.id : ''));
		}
	}
	_st.textContent +=
		'body.moca_pv_guides #winRoot [data-m-type]{outline:1px dashed rgba(74,143,214,.35);outline-offset:-1px;}' +
		'.moca_pv_empty{position:relative;min-height:22px !important;min-width:40px;box-sizing:border-box;' +
		'background:repeating-linear-gradient(45deg,rgba(74,143,214,.08) 0 6px,transparent 6px 12px) !important;}' +
		'.moca_pv_empty::before{content:attr(data-moca-pv-name);position:absolute;left:5px;top:3px;font:11px/1.4 sans-serif;color:#5b7398;pointer-events:none;}' +
		'.moca_pv_cellsel{box-shadow:inset 0 0 0 2px #e8a33d !important;background-color:rgba(232,163,61,.16) !important;}' +
		'.moca_pv_drop_in{outline:2px solid #2fae5b !important;outline-offset:-2px;background-color:rgba(47,174,91,.08) !important;}' +
		'.moca_pv_drop_before{box-shadow:inset 0 3px 0 #2fae5b !important;}' +
		'.moca_pv_drop_after{box-shadow:inset 0 -3px 0 #2fae5b !important;}';

	window.addEventListener('message', function (e) {
		var d = e.data;
		if (!d || d.moca !== 'winpop-cmd' || e.source !== window.parent) return;
		if (d.cmd === 'pickmode') {
			pickMode = !!d.on;
			if (!pickMode) { setHover(null); clearCells(); }
			decorate(); setTimeout(decorate, 700);          // 늦게 그려지는 컴포넌트(위젯·차트)도 한 번 더
		}
		if (d.cmd === 'draft') {                            // 편집기 버퍼(저장 전 HTML) — 화면 요청의 응답으로 쓴다
			draftHtml = String(d.html == null ? '' : d.html);
			if (_readyResolve) { _readyResolve(); _readyResolve = null; }
		}
		if (d.cmd === 'getscroll') post('scroll', { list: scrollState() });   // 바꿔치기 전 스크롤 위치 요청
		if (d.cmd === 'setscroll') restoreScroll(d.list);                     // 새 iframe 에 복원
		if (d.cmd === 'settext') {                          // VS Code 입력창에서 확정한 글자 → 화면에 먼저 반영(저장 전)
			var te = editTextEl;
			if (te && ownText(te) === d.text) {
				for (var n = te.firstChild; n; n = n.nextSibling) {
					if (n.nodeType === 3 && n.nodeValue.trim()) { n.nodeValue = n.nodeValue.replace(n.nodeValue.trim(), d.newText); break; }
				}
			}
		}
		if (d.cmd === 'highlight') {                        // 소스 커서 → 화면 하이라이트
			var el = findByPick(d.pick || {});
			/* 화면에서 방금 고른 것이 소스 이동을 거쳐 되돌아온 신호면 그대로 둔다 — 넓은 그리드는 scrollIntoView 가
			   오른쪽 끝을 맞추느라 화면이 옆으로 밀렸다(2026-10-16). 그 밖에도 조금이라도 보이면 스크롤하지 않는다 */
			if (el && el === selEl) return;
			setSel(el);
			if (el) {
				var rb = el.getBoundingClientRect();
				var seen = rb.bottom > 0 && rb.right > 0 && rb.top < window.innerHeight && rb.left < window.innerWidth;
				if (!seen) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
			}
		}
	});
	/* 셸의 첫 'alive' 는 이 파일보다 먼저 나간다 — 그 답(초안)이 이 리스너가 생기기 전에 도착하면 버려지고 2초 뒤 서버 파일로 그려진다
	   (2026-10-16 엔진 공용 셸에서 실측: 편집이 디자인뷰에 안 나왔다). 듣기 시작한 지금 한 번 더 알려 초안을 다시 받는다 */
	if (draftMode && draftHtml == null) post('alive', {});
})();
