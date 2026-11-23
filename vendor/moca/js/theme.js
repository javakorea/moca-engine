/*
 * theme.js — 테마 부트 (엔진)
 *
 * 하는 일 하나: **지금 쓸 테마 한 벌의 CSS 만 내려받는다.**
 *   종전에는 index.html 이 theme-light-fix.css 와 theme-hc.css 를 항상 둘 다 정적 로드했다.
 *   테마는 한 번에 하나만 쓰이므로 나머지 한 벌은 언제나 낭비다(실측 gzip 12.6KB 중 절반 이상).
 *   다크 사용자는 두 벌 다 필요 없다.
 *
 * ★ <head> 안에서, 화면 그리기 전에 실행돼야 한다(깜빡임 방지).
 *   파서가 멈춘 상태에서 <link> 를 head 에 넣으면 브라우저가 그 스타일을 받을 때까지 렌더를 미룬다 —
 *   그래서 "라이트로 그려졌다가 다크로 바뀌는" 깜빡임이 생기지 않는다.
 *   비동기로 넣으면(onload 이후 등) 반드시 깜빡인다.
 *
 * 로드 위치: 프로젝트 index.html 의 <head>, moca_config.js 다음 · moca.js 앞
 *   <script src="/vendor/moca/js/theme.js"></script>
 *
 * 테마 판정 순서: 저장값(localStorage) → OS 대비 설정(prefers-contrast: more → 고대비) → light
 *   저장 키는 mconfig.themeKey(프로젝트별). 없으면 'moca-theme'.
 *
 * 공개 API — window.mocaTheme
 *   current()        지금 테마 'dark' | 'light' | 'hc'
 *   apply([theme])   그 테마를 화면에 적용(클래스 + CSS 주입). 인자 없으면 current()
 *   set(theme)       저장만 한다(적용은 새로고침 — 전 컴포넌트 재렌더 보장, 화면 규약과 동일)
 *
 * ⚠ 고대비(hc)는 라이트 보정을 얹지 않고 **단독으로** 쓴다. 종전 로드 순서 주석의
 *   "theme-light-fix 뒤에 와야 덮는다" 는 둘 다 로드하던 시절의 이야기다.
 */
(function () {
	var VALID = { dark: 1, light: 1, hc: 1 };

	/* 엔진 경로 — 이 파일의 src 에서 유도한다(mconfig.mocaHome 과 같은 원리, 하드코딩 금지) */
	function home() {
		try {
			if (window.mconfig && mconfig.mocaHome) return String(mconfig.mocaHome).replace(/\/+$/, '');
			var _s = document.currentScript || (function () {
				var _l = document.getElementsByTagName('script');
				for (var i = _l.length - 1; i >= 0; i--) if (/theme\.js(\?|$)/.test(_l[i].src || '')) return _l[i];
				return null;
			})();
			if (_s && _s.src) return _s.src.replace(/\/js\/theme\.js(\?.*)?$/, '');
		} catch (e) {}
		return '/vendor/moca';
	}

	function key() {
		try { if (window.mconfig && mconfig.themeKey) return mconfig.themeKey; } catch (e) {}
		return 'moca-theme';
	}

	function saved() {
		try { var v = window.localStorage.getItem(key()); return VALID[v] ? v : null; } catch (e) { return null; }
	}

	function current() {
		var v = saved();
		if (v) return v;
		/* OS 에 이미 "대비를 높여 달라" 고 밝힌 사용자에게 매번 다시 고르게 하지 않는다(웹접근성) */
		try { if (window.matchMedia && matchMedia('(prefers-contrast: more)').matches) return 'hc'; } catch (e) {}
		return 'light';
	}

	/* 테마 CSS 주입 — 같은 파일을 두 번 넣지 않는다(화면 전환·재호출 대비) */
	function inject(href) {
		if (document.querySelector('link[data-m-theme-css][href="' + href + '"]')) return;
		var _l = document.createElement('link');
		_l.rel = 'stylesheet';
		_l.href = href;
		_l.setAttribute('data-m-theme-css', '');
		document.head.appendChild(_l);
	}

	function apply(theme) {
		var t = VALID[theme] ? theme : current();
		var de = document.documentElement;
		de.classList.toggle('theme-light', t === 'light');
		de.classList.toggle('theme-hc', t === 'hc');
		if (t === 'light') inject(home() + '/css/theme-light-fix.css');
		if (t === 'hc') inject(home() + '/css/theme-hc.css');
		return t;
	}

	function set(theme) {
		if (!VALID[theme]) return null;
		try { window.localStorage.setItem(key(), theme); } catch (e) {}
		return theme;
	}

	window.mocaTheme = { current: current, apply: apply, set: set, key: key };
	apply();          /* ★ 여기서 바로 적용 — head 파싱 중이라 렌더 차단으로 깜빡임이 없다 */
})();
