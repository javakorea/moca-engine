/*! MOCA Engine — © teammoca (https://teammoca.co.kr) · MIT License */
/* ── 스코프 저장소 호스트(mocaTop) — 엔진은 bare top 을 쓰지 않는다 ──────────────
   스코프 레지스트리(mocaTop[scopeId]·scCnt·container)는 같은 오리진 프레임 전부가 공유하도록
   최상위 창에 둔다. 그 "최상위"란 접근 가능한(same-origin) 가장 높은 조상 창 — 보통 top 그 자체다.
   bare top 을 쓰면 화면이 크로스오리진 iframe 에 안겼을 때(VS Code 레이아웃 미리보기 렌더링 모드 등)
   top 속성 접근이 SecurityError 라 엔진이 이 줄에서 통째로 죽는다(2026-08-03 무한 로딩 사고).
   그 경우 자기 쪽 최상위 same-origin 창이 저장소가 된다 — 안긴 세계 안에서는 여전히 유일한 공유점이다. */
var mocaTop = (function () {
	var w = window;
	/* 셸이 <meta name="moca-scope-root"> 로 「이 창이 화면 저장소」라고 밝혔으면 위로 오르지 않는다(2026-10-16).
	   화면 스크립트($p → m$N)는 자기 창의 전역에서 m$N 을 찾는다 — 같은 출처 iframe 에 안긴 셸(웹 스튜디오 디자인뷰의
	   실제 화면 그리기)이 바깥 창에 등록하면 「m$N is not defined」로 화면이 통째로 안 그려졌다. 크로스오리진(VS Code)은 원래 막혀 몰랐다 */
	try { if (document.querySelector('meta[name="moca-scope-root"]')) return w; } catch (e) { /* 문서 준비 전 */ }
	try { while (w.parent !== w && w.parent.document) w = w.parent; } catch (e) { /* 그 위는 크로스오리진 */ }
	return w;
})();
/* 화면 번호 카운터 — 이미 있으면 되돌리지 않는다(2026-10-13). 같은 오리진 iframe(AnyView 문서 뷰어 등)이 엔진을 다시 실으면
   종전엔 여기서 0 으로 돌아가, 다음에 여는 팝업이 살아 있는 화면의 번호(m$N)를 다시 받아 그 화면 객체를 덮어썼다 —
   그 뒤 그 화면의 $p.fn 호출(날짜·메뉴·돋보기)이 resolveFn 에서 조용히 null 이 되어 「누르면 아무 반응 없음」(위드플랜 실사고). */
if (typeof mocaTop.scCnt !== "number") mocaTop.scCnt = 0;

/* 리소스 기준경로 확정 — config.js 에 명시값이 없으면 moca.js 자신의 src 에서 유도한다.
   (.../vendor/moca/js/moca.js → mocaHome=.../vendor/moca, vendorHome=.../vendor)
   유도값은 origin 을 포함한 절대 URL 이라 CDN 분리 배치에도 그대로 쓰인다.
   currentScript 는 실행 시점에만 유효하므로 반드시 최상단에서 읽는다.
   lastIndexOf 인 이유: 사이트를 '/js/' 가 낀 경로에 얹어도 엔진 자신의 js 폴더를 집도록. */
(function () {
	/* 설정은 프로젝트 소유(system/<프로젝트>/js/moca_config.js — 2026-07-31 이관, 구 vendor/moca/js/config.js).
	   부트 페이지가 그 파일을 빠뜨려도 엔진은 기본값으로 떠야 한다 — 없으면 빈 설정으로 채운다.
	   (이 가드가 없으면 mconfig 미정의 시 아래 첫 줄에서 ReferenceError 로 엔진이 통째로 죽는다) */
	if (typeof mconfig === 'undefined') { window.mconfig = {}; }

	if (!mconfig.mocaHome) {
		var src = document.currentScript.src;
		mconfig.mocaHome = src.substring(0, src.lastIndexOf('/js/'));
	}
	if (!mconfig.vendorHome) {
		mconfig.vendorHome = mconfig.mocaHome.substring(0, mconfig.mocaHome.lastIndexOf('/'));
	}

	/* 컴포넌트 기본 폭 재정의(mconfig.componentSize — 키:data-m-type, 값:CSS 폭) — head 말미에 <style> 주입.
	   속성선택자 2회 반복으로 특이도 (0,2,1) 확보: 엔진 css 기본폭 규칙(최고 (0,2,1))과 동급이면서 선언 순서상
	   뒤라 이기고, 그리드 셀 폭 규칙((0,2,2))과 인라인 style 에는 진다 → css < componentSize < 인라인 */
	if (mconfig.componentSize) {
		var rules = '';
		for (var t in mconfig.componentSize) {
			rules += 'div[data-m-type="' + t + '"][data-m-type="' + t + '"] { width: ' + mconfig.componentSize[t] + '; }\n';
		}
		if (rules) {
			var st = document.createElement('style');
			st.id = 'moca_component_size';
			st.textContent = rules;
			document.head.appendChild(st);
		}
	}

	/* ── PC 브라우저 창 팝업은 "좁은 창"이지 모바일이 아니다 (2026-07-31) ──────────────
	   반응형 판정은 뷰포트 폭 기준(@media 768px · isMobileView)인데, $p.openWin 이 띄운 창은
	   PC에서도 폭이 768 미만이기 일쑤라(TPL040 은 560·770px) 모바일 규칙이 통째로 걸렸다.
	   실측(700x560 POP_ITEMSEARCH): 검색 조건행이 한 줄 28px → 2열 grid 91px 로 부풀고,
	   그리드 글꼴이 11px(터치용)로 줄고, 그 바람에 그리드가 355 → 292px 로 깎였다.
	   기기가 PC 면 입력수단도 화면밀도도 PC 다 — 창이 좁을 뿐이므로 모바일 가정을 걷어낸다.

	   판정은 '기기'(screen 기준 getDevice)로 하고, 대상은 팝업 셸 문서 하나로 못박는다
	   (opener 가 있는 문서 전부가 아니라 body.moca_win_body 인 셸만 — target=_blank 로 열린
	    일반 화면까지 모바일 규칙이 꺼지면 창 리사이즈 반응형 테스트가 깨진다: CLAUDE.md 0-4).
	   ★ CSS(mobile.css)와 JS(isMobileView)가 같은 표시(html.moca_pcwin)를 본다 — 판정 단일 소스(moca-rules.md §7 반응형).
	   모바일 기기에서 연 새 창은 getDevice()='mobile' 이라 종전대로 모바일 규칙을 그대로 받는다. */
	document.addEventListener('DOMContentLoaded', function () {
		if (!window.opener || !document.body || !document.body.classList.contains('moca_win_body')) return;
		if (moca.$g.getDevice() !== 'pc') return;
		document.documentElement.classList.add('moca_pcwin');
		var _mob = document.querySelector('link[href*="/css/mobile.css"]');
		if (_mob) _mob.disabled = true;     // 시트 자체를 끈다(규칙 451줄을 개별 스코프하지 않는다)
	});
})();

var mocaConfig = {
	grid:{
		multifilter : false,
		default_cell_height : "26px",
		toolbar_common_btns_pc : {
			priority : 'common',
			attr :'{"detail":"true","exup":"false","exdn":"true","addrow":"false","delrow":"false","full":"true","dblclick":"false"}'
		},
		toolbar_common_btns_mobile : {
			priority : 'common',
			attr :'{"exup":"false","exdn":"false","addrow":"false","delrow":"false"}'
		}
		/*attr :'{"detail":"true","exup":"false","exdn":"false","addrow":"false","delrow":"false","full":"true"}'*/
	}
}

Element.prototype.show = function(){
	this.style.display = "";
	return this;
};
Element.prototype.hide = function(){
	this.style.display = "none";
	return this;
};
Element.prototype.getScope = function(){
	return mocaTop[this.closest('div[data-m-type=frame]').getAttribute("data-m-scopeId")];
};
Element.prototype.setValue = function(_value){
    if(this.tagName == 'SPAN'){
        this.innerText = _value;
    }else{
        this.innerText = _value;
    }
};

var $$grid = {
    /** 그리드 셀타입 */
    celltype: "data-m-celltype",
    
    /** 그리드 셀타입 값들 목록 */
    $celltype : {
        /** 체크박스 타입 */
        "checkbox": "checkbox",
        /** 일반 입력창 타입 */
        "input": "input",
        /** 버튼 타입 */
        "button": "button",
        /** 라디오 버튼 타입 */
        "radio": "radio"
    },
    
    /** 그리드 readonly */
    readonly: "data-m-readonly",
    
    /** true일경우 읽기전용 */
    $readonly : {
        /** 읽기전용 활성화 (true) */
        "true": "true",
        /** 읽기전용 비활성화 (false) */
        "false": "false"
    }
};



var $$ = {
	class:"class",
	id:"id",
	style:"style"
};



/* 형식 아이콘 전용 확장자 표 (moca.$g.fileIconSrc) — **미리보기 가능 여부와 다른 질문**에 답한다.
   viewerTypeForFile 은 "이 파일을 열 수 있나"를 보므로 구형 .doc·.ppt·실행파일·영상이 전부 한 덩어리로
   빠지는데, 아이콘이 답해야 할 것은 "이게 무슨 파일인가"다. 그래서 그 판정보다 **먼저** 이 표를 본다.
   여기 없는 확장자는 종전대로 뷰어 매핑을 따라간다(분류를 두 벌로 만들지 않기 위해서다). */
const FILE_ICON_EXT = {
	doc: 'doc', ppt: 'ppt',                                    // 구형 이진 포맷 — 못 열어도 무슨 파일인지는 안다
	exe: 'exec', dll: 'exec', msi: 'exec', apk: 'exec',
	jar: 'exec', war: 'exec', class: 'exec', bin: 'exec',
	mp3: 'media', mp4: 'media', m4a: 'media', avi: 'media', mov: 'media',
	mkv: 'media', wmv: 'media', wav: 'media', flac: 'media', ogg: 'media',
	ttf: 'font', otf: 'font', woff: 'font', woff2: 'font', eot: 'font',
	psd: 'design', ai: 'design', heic: 'design', tif: 'design', tiff: 'design',   // 디자인·원본 이미지
	dwg: 'tech', db: 'tech', iso: 'tech', dmg: 'tech',                            // 도면·DB·디스크
	tgz: 'zip',                                                                   // 압축 정규식이 못 잡는 하나
	/* 글자 파일 — **여기 적힌 것만** 텍스트 아이콘이다. 뷰어 매핑은 모르는 확장자까지 전부
	   textviewer 로 넘기지만(내용을 보고 판단하므로 그게 맞다), 아이콘까지 "텍스트"라고 말하면
	   실제로는 모르면서 아는 척이 된다 — 표에 없는 확장자는 물음표(etc)로 간다. */
	txt: 'text', log: 'text', csv: 'text', md: 'text', json: 'text',
	xml: 'xml', html: 'html', htm: 'html',
	js: 'text', ts: 'text', jsx: 'text', tsx: 'text', css: 'text', scss: 'text',
	java: 'text', sql: 'text', py: 'text', sh: 'text', bat: 'text', ps1: 'text',
	yml: 'text', yaml: 'text', ini: 'text', conf: 'text', properties: 'text'
};

const $g = {
	callbacks: {},
	/* 날짜 유틸 네임스페이스 — date.js 로드 시 dateLib 이 주입된다(모카 표준 표기: moca.$g.date.addYm 등).
	   화면 스크립트에 '$g.date' 가 보이면 frame._ensureVendors 가 date.js 를 자동 로드한다. */
	date: null,
	/* 정밀 10진 연산 네임스페이스 — decimal.js 로드 시 decLib 이 주입된다(moca.$g.dec.add 등).
	   화면 스크립트에 '$g.dec' 가 보이면 frame._ensureVendors 가 decimal.js 를 자동 로드한다.
	   금액·수량은 반드시 이쪽으로 계산한다 — 부동소수점 오차는 에러 없이 조용히 틀린다(decimal.js 머리말). */
	dec: null,
	cloneDiv(frame) {
		var div = document.createElement("div");
		div.style["display"] = "flex";
		div.style["flex-direction"] = "column";
		div.style["width"] = "100%";
		div.style["height"] = "100%";
		div.style["minHeight"] = "1px";
		div.style["boxSizing"] = "border-box";
		// moca-frame의 속성 복사 (src/type 제외)
		for (var j = 0; j < frame.attributes.length; j++) {
			var attr = frame.attributes[j];
			//if (attr.name === "src" || attr.name === "type") continue;
			div.setAttribute(attr.name, attr.value);
		}
		return div;
	},
	getDocAsync(src) {
		return new Promise(function(resolve, reject) {
			moca.$g.getDoc(src, null, function(doc) {
				resolve(doc);
			});
		});
	},
	getDoc(url, params, callbacks = {}) {
		const xhr = new XMLHttpRequest();
		const query = new URLSearchParams(params).toString();

		xhr.open("GET", url + "?" + query, false); // 동기
		xhr.setRequestHeader("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");

		try {
			xhr.send(null);

			if (xhr.status >= 200 && xhr.status < 300) {
				const parser = new DOMParser();
				const doc = parser.parseFromString(xhr.responseText, "text/html");
				callbacks && callbacks(doc);
			} else {
				callbacks && callbacks(xhr, xhr.status, xhr.statusText);
			}
		} catch (e) {
			callbacks && callbacks(xhr, "exception", e);
		} finally {
			callbacks && callbacks(xhr);
		}
	},

	/* 로그인 사용자 정보(캐시) — 없으면 null.
	   ★ sessionStorage 는 iOS 프라이빗 브라우징·"모든 쿠키 차단"·일부 인앱 브라우저에서
	     접근만으로 SecurityError 를 던진다. 여기서 막지 않으면 이 함수를 부르는 화면이
	     통째로 죽는다 — 스토리지는 캐시일 뿐이므로 실패는 "정보 없음"으로 취급한다
	     (2026-08-19 — 같은 원인으로 demo 부트가 빈 화면이 됐다). */
	getUserInfo () {
		try {
			return JSON.parse(sessionStorage.getItem('loginInfo'));
		} catch (e) {
			return null;
		}
	},
	
	executeScripts(scripts) {
		scripts.forEach(oldScript => {
			const script = document.createElement("script");

			if (oldScript.src) {
				// 외부 script
				script.src = oldScript.src;
			} else {
				// 인라인 script
				script.textContent = oldScript.textContent;
			}

			document.head.appendChild(script);
			script.remove(); // 중복 방지
		});
	},

	/* 함수명 문자열을 함수 참조로 해석한다. (eval(fnStr) 대체)
	 * - 입력: "fn", "m$3.fn", "moca.$g.comma" 처럼 전역 루트의 점경로 문자열(또는 함수 그 자체).
	 *   (화면 함수 $p.fn 은 frame.load 시 m$N.fn 으로 치환되어 전역(window)에 존재한다.)
	 * - 반환: 해석된 값이 함수면 그 함수, 아니면 null. (도중 끊겨도 throw 없이 null)
	 * 호출부는 기존 eval 동작을 보존하기 위해 moca.$g.resolveFn(str)(args) 형태로 그대로 호출한다.
	 *
	 * window 기준 점경로로 해석한다. 해석 대상은 모두 window 에 존재한다:
	 *  - 스코프함수 m$N.fn ($p.fn → frame.load 치환)  → mocaTop[scopeId] 할당으로 window 속성
	 *  - 전역 function 선언, var 전역(mocaConfig 등)    → window 속성
	 *  - 엔진 싱글톤 moca.$g.*                          → 아래 window.moca 등록으로 window 속성
	 * (도중 끊겨도 throw 없이 null — 호출부에서 동일하게 처리) */
	resolveFn(expr) {
		if (typeof expr === 'function') return expr;
		if (typeof expr !== 'string') return null;
		expr = expr.trim();
		if (!expr) return null;
		var parts = expr.split('.');
		var obj = window;
		for (var i = 0; i < parts.length; i++) {
			if (obj == null) return null;
			obj = obj[parts[i]];
		}
		return (typeof obj === 'function') ? obj : null;
	},

	nul(_str, _tobe) {
		['널을 빈문자로 바꾸기 '];
		var str = '';
		if (_str == null || _str == 'undefined') {
			if (_tobe != null) {
				str = _tobe;
			} else {
				str = '';
			}
		} else {
			str = _str;
		}
		return str;
	},

	/* 문자열을 HTML 에 안전하게 끼워 넣기 — 컴포넌트가 innerHTML 로 마크업을 조립할 때 쓴다.
	   서버·사용자에게서 온 문자열(제목·공휴일명 등)을 그대로 넣으면 태그가 실행된다.
	   ★ 작은따옴표(')도 이스케이프한다 — 엔진은 value='...' 처럼 홑따옴표 속성을 쓰는 곳이 있어
	     ' 를 남기면 속성을 닫고 onerror= 를 붙이는 주입이 열린다(2026-08-03 GS인증 보안 패치, §66). */
	/* ═══ 서버 엔드포인트 — 프로젝트가 정한다 (mconfig.api, 2026-09-08) ═══════════════════
	   ★ 모카는 **프론트만** 제공한다. 서버 모듈도, 서블릿도, jar 도 없다 — 폴더를 웹서버에 복사하면 설치가 끝이고
	     뒤가 자바든 PHP 든 닷넷이든 상관없다. 그런데 엔진 코드에 '/common/select.do' 같은 **주소가 박혀 있으면**
	     그 순간 특정 서버 규약을 강제하게 된다(데모가 정한 규약이 제품 규격처럼 굳는 것 — 대외 문서에서도 금하는 일이다).
	   그래서 엔진이 스스로 호출하는 몇 안 되는 주소는 전부 여기를 거친다. 프로젝트는 moca_config.js 에서 바꾼다:
	     mconfig.api = { select:'/api/query', save:'/api/save' }
	   미지정이면 종전 기본값을 그대로 쓴다(기존 프로젝트 무영향).
	   ※ 화면이 tran.exe 로 부르는 업무 주소는 원래 화면이 정한다 — 여기 대상이 아니다. */
	apiUrl(_name) {
		var _def = { select: '/common/select.do', save: '/common/save.do' };
		try {
			var _c = (window.mconfig && mconfig.api) || {};
			return _c[_name] || _def[_name] || '';
		} catch (e) { return _def[_name] || ''; }
	},

	escapeHtml(_str) {
		return String(_str == null ? '' : _str)
			.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
	},

	/* ═══ XSS 무해화 — 마크업은 살리고 "실행되는 것"만 제거 (§66) ════════════════════════
	   escapeHtml 은 태그를 통째로 문자로 만든다(마크업 의도까지 죽는다). sanitizeHtml 은
	   <b>·<span style> 같은 표시용 마크업은 그대로 두고 아래만 걷어낸다:
	     · 실행 태그         script/iframe/object/embed/link/meta/base/form/svg/math
	     · 이벤트 핸들러 속성 on* 전부 (onerror·ondrop·ondragstart … 드래그&드롭 탈취 경로)
	     · 스크립트 URL      href/src/action/formaction/xlink:href 의 javascript: · data:text/html
	     · srcdoc / style 의 expression()·url(javascript:)
	   파서는 <template> 을 쓴다 — 파싱만 하고 **리소스를 불러오지 않아** 훑는 도중 img/onerror
	   가 발화하지 않는다(innerHTML 로 임시 div 에 넣는 방식은 그 자리에서 터진다).
	   반환은 문자열이라 기존 innerHTML 조립부에 그대로 끼워 넣을 수 있다. */
	sanitizeHtml(_html) {
		const src = String(_html == null ? '' : _html);
		if (src === '' || src.indexOf('<') === -1) return src;   // 순수 텍스트 — 파싱 불필요(대다수 셀)

		const tpl = document.createElement('template');
		tpl.innerHTML = src;

		/* ★ 대소문자 무시 필수 — SVG/MathML 네임스페이스 안의 요소는 tagName 이 **소문자**다.
		   대문자 정규식만 쓰면 `<svg><script>…</script></svg>` 가 통째로 살아남는다
		   (2026-08-03 브라우저 실측으로 잡은 실제 우회. HTML 파서가 svg 안의 script 를
		   SVG 네임스페이스로 만들어 tagName 이 'script' 로 나온다). */
		const KILL_TAG = /^(script|iframe|object|embed|link|meta|base|form|svg|math|noscript|template|frame|frameset|applet|portal)$/i;
		const URL_ATTR = /^(href|src|action|formaction|xlink:href|data)$/i;
		const BAD_URL = /^\s*(javascript|vbscript|data\s*:\s*text\/html)/i;

		const walk = (root) => {
			const list = root.querySelectorAll('*');
			for (let i = 0; i < list.length; i++) {
				const el = list[i];
				if (KILL_TAG.test(el.tagName)) { el.remove(); continue; }
				const attrs = el.attributes;
				for (let a = attrs.length - 1; a >= 0; a--) {
					const nm = attrs[a].name, val = attrs[a].value;
					if (/^on/i.test(nm)) { el.removeAttribute(nm); continue; }          // 이벤트 핸들러 전부
					if (nm.toLowerCase() === 'srcdoc') { el.removeAttribute(nm); continue; }
					if (URL_ATTR.test(nm) && BAD_URL.test(val.replace(/[\u0000-\u0020]/g, ""))) {
						el.removeAttribute(nm); continue;
					}
					if (nm.toLowerCase() === 'style' && /expression\s*\(|javascript\s*:/i.test(val)) {
						el.removeAttribute(nm);
					}
				}
			}
		};
		walk(tpl.content);
		return tpl.innerHTML;
	},

	/* ═══ CSRF 토큰 (§67) ═════════════════════════════════════════════════════════════
	   서버(CsrfInterceptor)가 세션 토큰을 쿠키 MOCA-CSRF-TOKEN 으로 내려준다. 상태를 바꾸는
	   요청(POST/PUT/PATCH/DELETE)은 그 값을 헤더 X-CSRF-TOKEN 으로 되돌려줘야 통과한다.
	   공격자 사이트는 동일 출처 정책 때문에 이 쿠키를 읽을 수 없어 헤더를 만들지 못한다.
	   ★ 화면 코드는 이 함수를 부를 일이 없다 — tran.exe/upload 가 자동으로 싣는다. */
	csrfToken() {
		var m = document.cookie.match(/(?:^|;\s*)MOCA-CSRF-TOKEN=([^;]*)/);
		return m ? decodeURIComponent(m[1]) : '';
	},

	/* 요청 헤더에 CSRF 토큰을 얹어 반환 — 기존 헤더는 보존한다.
	   토큰이 아직 없으면(첫 요청 등) 헤더를 넣지 않는다: 서버가 그 요청의 응답으로 쿠키를 내려준다. */
	csrfHeaders(_headers) {
		var h = Object.assign({}, _headers || {});
		var t = moca.$g.csrfToken();
		if (t) h['X-CSRF-TOKEN'] = t;
		return h;
	},

	/* 속성값 문맥 전용 — 표시용 마크업조차 허용하지 않는 자리(value="…", title="…" 등).
	   escapeHtml 의 별칭이지만 호출부에서 "여기는 속성이다"가 드러나게 이름을 나눴다. */
	escapeAttr(_str) {
		return moca.$g.escapeHtml(_str);
	},

	/**
	 * 파일명(또는 URL)의 확장자로 **담당 뷰어의 data-m-type** 을 찾는다. 없으면 null.
	 * 프록시 URL(`…?name=파일.pdf`)처럼 확장자가 경로 끝이 아닐 수 있으므로 파일명을 우선 준다.
	 */
	viewerTypeForFile(_name) {
		var s = String(_name || '').split('?')[0].split('#')[0];
		var dot = s.lastIndexOf('.');
		var ext = dot >= 0 ? s.substring(dot + 1).toLowerCase() : '';
		var hit = {
			pdf: 'pdfviewer',
			png: 'imageviewer', jpg: 'imageviewer', jpeg: 'imageviewer', gif: 'imageviewer',
			svg: 'imageviewer', webp: 'imageviewer', bmp: 'imageviewer',
			txt: 'textviewer', log: 'textviewer', csv: 'textviewer', md: 'textviewer',
			json: 'textviewer', xml: 'textviewer', html: 'textviewer', htm: 'textviewer',
			docx: 'docviewer', xlsx: 'excelviewer', xls: 'excelviewer', pptx: 'pptviewer',
			hwp: 'hwpviewer', hwpx: 'hwpviewer',
			zip: 'zipviewer',        // 압축은 풀지 않고 트리로 — 항목 미리보기가 다시 이 매핑을 탄다
		}[ext];
		if (hit) return hit;
		/* 확장자만으로 바이너리가 확실한 것 — 미리보기 없이 화면 폴백(대개 내려받기)으로 보낸다 */
		if (/^(exe|dll|msi|apk|jar|war|class|7z|rar|gz|tgz|tar|iso|bin|dmg|doc|ppt|mp3|mp4|m4a|avi|mov|mkv|wmv|wav|flac|ogg|ttf|otf|woff2?|eot|psd|ai|heic|tiff?|dwg|db)$/.test(ext)) return null;
		/* 그 밖(소스·설정·전문 등 온갖 텍스트성 확장자와 미지 확장자)은 텍스트 뷰어에 위임한다 —
		   뷰어가 내용 바이트를 보고 텍스트면 그대로 열고, 바이너리면 내려받기로 전환한다(2026-08-28). */
		return 'textviewer';
	},

	/**
	 * 파일 이름 → 형식 아이콘 경로. 첨부목록(fileupload)·압축 트리(zipviewer)가 같이 쓴다.
	 *
	 * 확장자 분류는 viewerTypeForFile 을 그대로 따른다 — 분류를 두 곳에 두지 않으므로
	 * 새 확장자를 뷰어에 보태면 아이콘도 저절로 따라온다. 종전엔 두 파일이 각자
	 * 'icon_file_' + grp + '.svg' 를 조립해서, 아이콘을 갈아끼울 때 한쪽만 바뀔 수 있었다.
	 *
	 * 예) moca.$g.fileIconSrc('보고서.xlsx') → '<mocaHome>/images/icon_file_excel.png'
	 */
	fileIconSrc(_name) {
		var nm  = String(_name || '');
		var s   = nm.split('?')[0].split('#')[0];
		var dot = s.lastIndexOf('.');
		var ext = dot >= 0 ? s.substring(dot + 1).toLowerCase() : '';
		var grp = FILE_ICON_EXT[ext];                       // 아이콘 전용 표가 먼저 (위 주석 참조)
		if (!grp) {
			/* 표에 없으면 뷰어 매핑에 묻는다 — 단 textviewer 는 **모르는 확장자의 종착지**이기도 하므로
			   여기서는 답으로 치지 않는다(글자 파일은 위 표가 이미 답했다). 남는 것은 압축이거나 미상이다. */
			var vt = moca.$g.viewerTypeForFile(nm);
			if (vt && vt !== 'zipviewer' && vt !== 'textviewer') grp = vt.replace('viewer', '');
			else if (/\.(zip|7z|rar|tar|gz|egg|alz)$/i.test(nm)) grp = 'zip';
			else grp = 'etc';
		}
		return mconfig.mocaHome + '/images/icon_file_' + grp + '.png';
	},

	/**
	 * **내려받기 파일명**을 정한다 — 뷰어·목록이 같은 규칙을 쓴다(2026-09-18).
	 *
	 * 경로 마지막 조각을 그대로 쓰면 **프록시 URL 에서 이름이 뭉개진다**. 실제로 게시판 첨부를
	 * 뷰어로 열어 내려받으니 `googleFileRaw.do` 로 저장됐다 — 확장자가 사라져 파일이 열리지 않는다.
	 * blob URL(압축 안 항목·로컬 파일)도 같은 이유로 경로에 이름이 없다.
	 *
	 * 순서: ① 화면이 준 이름(`data-m-name` — openFileViewer 가 자동 전달)
	 *      ② URL 의 `name` 쿼리(서버 프록시 규약) ③ 경로 마지막 조각(파일처럼 생겼을 때만)
	 *      ④ 호출자가 준 기본 이름.
	 * @param {string} _url    파일 주소
	 * @param {string} [_name] 화면이 준 파일명
	 * @param {string} [_def]  못 정했을 때 쓸 기본 이름(뷰어별 'document.pdf' 등)
	 * @returns {string} 내려받기 파일명
	 */
	downloadName(_url, _name, _def) {
		if (_name) return _name;
		var url = _url || '';
		try {
			var q = new URL(url, location.href).searchParams.get('name');
			if (q) return q;
		} catch (e) {}
		var last = (url.split('?')[0].split('#')[0].split('/').pop() || '');
		try { last = decodeURIComponent(last); } catch (e) {}
		/* 서버 엔드포인트(.do·.jsp …)와 확장자 없는 조각은 파일명이 아니다 — 기본 이름이 낫다 */
		if (last && /\.[A-Za-z0-9]{1,8}$/.test(last) && !/\.(do|jsp|jspx|php|asp|aspx|action|cgi)$/i.test(last)) return last;
		return _def || last || 'file';
	},

	/**
	 * 파일을 **내려받는다** — `a[download]` 한 벌을 엔진이 한 곳에서 만든다(뷰어 7종 공용).
	 * 파일명 규칙은 `downloadName` 과 같다.
	 * @returns {boolean} 내려받기를 시작했으면 true (url 이 없으면 false)
	 */
	downloadFile(_url, _name, _def) {
		if (!_url) return false;
		var a = document.createElement('a');
		a.href = _url;
		a.download = moca.$g.downloadName(_url, _name, _def);
		document.body.appendChild(a);
		a.click();
		a.remove();
		return true;
	},

	/**
	 * 파일을 **확장자에 맞는 뷰어 모달**로 연다(첨부·게시판 등 파일 목록 공용).
	 * 화면마다 "확장자 보고 뷰어 고르기"를 재작성하지 않게 엔진이 한 길로 제공한다(2026-08-27).
	 *
	 * 확장자만으로 바이너리가 확실한 파일(exe·mp4 등)이면 **아무것도 열지 않고 false** 를 반환한다 —
	 * 호출한 화면이 내려받기 등으로 폴백한다(조용히 실패하지 않는 계약).
	 * 그 밖의 확장자(소스·설정·전문 등)는 텍스트 뷰어로 열고, 뷰어가 내용을 보고
	 * 바이너리로 판별하면 스스로 내려받기로 전환한다(2026-08-28 — textviewer 바이너리 판별).
	 * @param {object} _opt { url:파일 주소(same-origin), name:파일명(확장자 판별·제목),
	 *                        width/height:팝업 크기(기본 90%/85%),
	 *                        target:화면 속 영역(Element 또는 id) — 주면 모달 대신 그 영역에 연다(2026-08-28) }
	 * @returns {boolean} 뷰어를 열었으면 true
	 */
	openFileViewer(_opt) {
		var o = _opt || {};
		var type = moca.$g.viewerTypeForFile(o.name || o.url);
		if (!type || !o.url) return false;

		/* ── target 경로 — 첨부 목록 옆 미리보기 패널처럼 화면 안에서 바로 연다.
		   확장자 라우팅·바이너리 판별은 모달과 동일하고 렌더 위치만 다르다.
		   높이는 영역(호스트)이 책임진다 — 레이아웃 칸처럼 높이가 관리되는 자리에 둘 것(§79). */
		if (o.target) {
			var host = (typeof o.target === 'string') ? document.getElementById(o.target) : o.target;
			if (!host || !host.appendChild) { console.warn('[openFileViewer] target 영역을 찾지 못했습니다:', o.target); return false; }
			/* 이전 뷰어 정리 — destroy 로 관찰자·인스턴스를 해제한 뒤 갈아끼운다 */
			host.querySelectorAll('div[data-m-type]').forEach(function (v) {
				if (typeof v.destroy === 'function') { try { v.destroy(); } catch (e) {} }
			});
			/* _initComponents 는 container 의 scopeId 를 자식에 물린다 — 맨 div 면 조상 스코프를 상속.
			   (이 코드는 사용자 이벤트 시점에 돌므로 §80 의 "init 중 setAttribute 금지" 함정과 무관하다) */
			if (!host.getAttribute('data-m-scopeId')) {
				var sc = host.closest('[data-m-scopeid]');
				if (sc) host.setAttribute('data-m-scopeId', sc.getAttribute('data-m-scopeId'));
			}
			host.innerHTML = '<div data-m-type="' + type + '" data-m-src="' + moca.$g.escapeAttr(o.url) + '"'
				+ (o.name ? ' data-m-name="' + moca.$g.escapeAttr(o.name) + '"' : '')
				+ ' style="height:100%;min-height:0;"></div>';
			frame._initComponents(host);   // 지연 로드 뷰어(_componentSrc)도 이 경로가 로드한다
			return true;
		}

		var open = function () {
			popup.open({
				title:  (o.name || '문서'),
				/* 제목 앞에 형식 아이콘 — 첨부목록·압축 트리와 같은 그림이라 "이 그림 = 이 형식"이
				   제품 어디서나 같다. 글자로 "PDF 뷰어"라고 적지 않는다(2026-09-01 지시). */
				titleIcon: moca.$g.fileIconSrc(o.name || o.url),
				width:  o.width  || '90%',
				height: o.height || '85%',
				/* 화면 파일 없는 팝업(popup.open 의 html 경로). 뷰어가 몸통 높이를 다 쓰도록 flex 로 감싼다
				   — POP_*VIEW 화면들의 .pop_doc_body 골격과 같은 이유(§79-6). */
				html: '<div style="display:flex;flex-direction:column;height:100%;min-height:0;padding:8px;box-sizing:border-box;">'
					+ '<div data-m-type="' + type + '" data-m-src="' + moca.$g.escapeAttr(o.url) + '"'
					/* 파일명을 뷰어에 알린다 — 내려받기 파일명·바이너리 전환 안내에 쓴다(프록시 URL 은 경로에 이름이 없다) */
					+ (o.name ? ' data-m-name="' + moca.$g.escapeAttr(o.name) + '"' : '')
					+ ' style="flex:1 1 auto;min-height:0;"></div></div>',
			});
		};
		/* popup.js 는 지연로드 대상 — 이 API 는 화면 스크립트 스캔(openPop)과 무관한 경로라 직접 보장한다 */
		if (typeof popup !== 'undefined' && popup && popup.open) open();
		else frame._loadScripts(['popup.js']).then(open);
		return true;
	},

	/**
	 * 완성된 HTML 한 벌을 **인쇄**한다(뷰어 공용).
	 *
	 * 왜 새 창이 아니라 iframe 인가 — `window.open` 은 **사용자 제스처 없이는 차단**되고,
	 * 폰 브라우저는 제스처가 있어도 막는 경우가 있다. 종전 뷰어들은 차단되면
	 * `if (!w) return;` 으로 **아무 말 없이 끝나서**, 인쇄를 눌렀는데 아무 일도 일어나지 않았다.
	 * 화면 안 숨은 iframe 은 차단 대상이 아니라 어느 기기에서나 같게 동작한다(2026-08-27).
	 *
	 * 스타일시트·이미지를 **다 받은 뒤** 인쇄한다 — 기다리지 않으면 CSS 없는 날것이 인쇄된다.
	 * @param {string} _html  <!doctype> 부터 </html> 까지 완성된 문서
	 * @param {object} [_opt] { timeout:자원 대기 상한 ms(기본 3000) }
	 */
	printHtml(_html, _opt) {
		var opt = _opt || {};
		var ifr = moca.$g._printFrame();
		var win = ifr.contentWindow;
		var doc = win.document;
		doc.open(); doc.write(_html); doc.close();

		var fire = function () {
			try { moca.$g._printFire(ifr); }
			catch (e) { console.error('[moca] 인쇄 실패', e); if (ifr.parentNode) ifr.parentNode.removeChild(ifr); }
		};

		/* 자원(스타일·이미지) 대기 — 다 받으면 즉시, 늦으면 상한에서 진행 */
		var waits = [];
		var each = function (list, ok) {
			[].forEach.call(list, function (n) {
				if (ok(n)) return;
				waits.push(new Promise(function (res) {
					n.addEventListener('load', res); n.addEventListener('error', res);
				}));
			});
		};
		each(doc.querySelectorAll('link[rel="stylesheet"]'), function (n) { return !!(n.sheet); });
		each(doc.querySelectorAll('img'), function (n) { return n.complete; });

		Promise.race([
			Promise.all(waits),
			new Promise(function (res) { setTimeout(res, opt.timeout || 3000); })
		]).then(fire, fire);
	},

	/**
	 * **파일 원본을 그대로 인쇄**한다(PDF 등). 화면에 다시 그린 것이 아니라 원본이 나가므로
	 * 글자가 글자로 인쇄된다 — 캔버스를 이미지로 떠 넣는 것보다 훨씬 선명하다.
	 *
	 * 같은 출처(same-origin) 파일만 인쇄할 수 있다. 다른 출처라 iframe 안을 만질 수 없으면
	 * **새 탭으로 열어 사람이 인쇄**하게 넘긴다(조용히 실패하지 않는다).
	 * @param {string} _url   인쇄할 파일 주소
	 * @param {object} [_opt] { delay:파일 표시 후 대기 ms(기본 400) }
	 */
	printUrl(_url, _opt) {
		if (!_url) return;
		var opt = _opt || {};
		var ifr = moca.$g._printFrame();
		ifr.addEventListener('load', function () {
			setTimeout(function () {
				try { moca.$g._printFire(ifr); }
				catch (e) {
					console.error('[moca] 원본 인쇄 실패 — 새 탭으로 엽니다', e);
					if (ifr.parentNode) ifr.parentNode.removeChild(ifr);
					window.open(_url, '_blank');
				}
			}, opt.delay || 400);   // PDF 는 load 직후에도 아직 그리는 중이라 잠깐 기다린다
		});
		ifr.src = _url;
	},

	/** 인쇄용 숨은 iframe 하나 (printHtml·printUrl 공용) */
	_printFrame() {
		var ifr = document.createElement('iframe');
		ifr.setAttribute('aria-hidden', 'true');
		ifr.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
		document.body.appendChild(ifr);
		return ifr;
	},

	/** 인쇄를 걸고 iframe 을 치운다 — 대화상자가 떠 있는 동안 지우면 내용이 사라지므로 afterprint 를 기다린다 */
	_printFire(_ifr) {
		if (_ifr._mFired) return;
		_ifr._mFired = true;
		var win = _ifr.contentWindow;
		win.focus(); win.print();
		var drop = function () { if (_ifr.parentNode) _ifr.parentNode.removeChild(_ifr); };
		try { win.addEventListener('afterprint', function () { setTimeout(drop, 100); }); } catch (e) {}
		setTimeout(drop, 60000);   // afterprint 를 안 주는 브라우저 대비
	},

	/**
	 * 스크롤 영역에 **잡고 끌 수 있는 두꺼운 스크롤바**를 붙인다(뷰어 공용).
	 *
	 * 왜 직접 그리나 — 폰의 기본 스크롤바는 브라우저가 **얇은 오버레이**로 그리고 손을 떼면 사라진다.
	 * CSS(::-webkit-scrollbar)로 두껍게 만드는 것도 모바일에서는 무시되는 경우가 있어 보장이 안 된다.
	 * 수만 줄 로그·수백 쪽 문서에서는 "쓸어 넘기기"보다 **막대를 끄는 편이 훨씬 정확**해서,
	 * 엔진이 자기 막대를 그려 어느 기기에서나 같게 동작시킨다(2026-08-27 지시).
	 *
	 * 스크롤 요소의 **부모**에 얹으므로 부모가 position:relative 여야 한다(뷰어 루트가 그렇다).
	 * 반환값의 sync() 로 갱신, destroy() 로 제거한다. 같은 요소에 두 번 붙이지 않는다.
	 */
	attachDragScrollbar(_el) {
		if (!_el || _el._mDragBar) return _el ? _el._mDragBar : null;
		var host = _el.parentElement;
		if (!host) return null;

		/* ★ 막대(absolute)의 기준은 반드시 host 여야 한다 — host 가 static 이면 막대가
		   더 바깥의 positioned 조상에 얹혀, 조상 좌표가 우연히 같을 때만 맞아 보인다.
		   실제로 폰에서 막대가 뷰어 밖까지 흘러내렸다(2026-08-27 지적). 여기서 굳힌다. */
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative';

		var bar = document.createElement('div');
		bar.className = 'moca_dragbar';
		var thumb = document.createElement('div');
		thumb.className = 'moca_dragbar_thumb';
		bar.appendChild(thumb);
		host.appendChild(bar);

		var dragging = false, startY = 0, startTop = 0;

		function sync() {
			var vh = _el.clientHeight, sh = _el.scrollHeight;
			/* 스크롤할 것이 없으면 막대를 숨긴다 — 있을 때만 보이는 것이 자연스럽다 */
			if (sh <= vh + 2) { bar.style.display = 'none'; return; }
			bar.style.display = '';
			/* 막대는 본문 영역에 딱 맞춘다(툴바 아래부터) — 부모 기준 좌표 */
			bar.style.top    = _el.offsetTop + 'px';
			bar.style.height = vh + 'px';
			var ratio = vh / sh;
			/* ★ 최소 크기는 **내용이 길수록 중요해진다** — 비례 계산대로면 1,910행에서 손잡이가
			   11px 로 줄어 잡을 수가 없다. 손가락 접촉면(약 48px)을 밑바닥으로 둔다.
			   막대 높이의 1/4 은 넘지 않게 해 짧은 목록에서 손잡이가 track 을 다 먹지 않도록 한다. */
			var th = Math.max(Math.min(48, Math.round(vh / 4)), Math.round(vh * ratio));
			var maxTop = vh - th;
			var pos = maxTop <= 0 ? 0 : Math.round((_el.scrollTop / (sh - vh)) * maxTop);
			thumb.style.height = th + 'px';
			thumb.style.transform = 'translateY(' + pos + 'px)';
		}

		function moveTo(_clientY) {
			var vh = _el.clientHeight, sh = _el.scrollHeight;
			var th = thumb.offsetHeight, maxTop = vh - th;
			if (maxTop <= 0) return;
			var top = Math.max(0, Math.min(maxTop, _clientY - bar.getBoundingClientRect().top - th / 2));
			_el.scrollTop = (top / maxTop) * (sh - vh);
		}

		/* ★ **막대 어디를 눌러도 그 자리로 가고 곧바로 잡힌다** (2026-08-31 지시).
		   종전에는 손잡이에만 드래그가 걸려 있어서, 빈 곳을 누르면 이동만 되고 잡히지는 않았다.
		   내용이 길수록 손잡이는 최소 크기까지 작아지는데(1,910행에서 44×10px), 그 얇은 것을
		   손가락으로 다시 겨냥해야 하니 **사실상 끌 수가 없었다**.
		   이제 누르는 순간 손잡이가 손가락 아래로 오고 그대로 드래그가 시작된다 —
		   한 번의 동작으로 끝난다. 그래서 핸들러를 손잡이가 아니라 **막대**에 건다(손잡이는 그 안이라 버블링). */
		bar.addEventListener('pointerdown', function (e) {
			if (e.target !== thumb) moveTo(e.clientY);   // 빈 곳을 눌렀으면 먼저 그 자리로
			dragging = true;
			startY = e.clientY;
			startTop = thumb.getBoundingClientRect().top - bar.getBoundingClientRect().top;
			bar.classList.add('is_drag');
			try { bar.setPointerCapture(e.pointerId); } catch (ignore) {}
			e.preventDefault();                                       // 드래그 중 본문 선택·관성 스크롤 방지
			e.stopPropagation();
		});
		bar.addEventListener('pointermove', function (e) {
			if (!dragging) return;
			var vh = _el.clientHeight, sh = _el.scrollHeight;
			var maxTop = vh - thumb.offsetHeight;
			if (maxTop <= 0) return;
			var top = Math.max(0, Math.min(maxTop, startTop + (e.clientY - startY)));
			_el.scrollTop = (top / maxTop) * (sh - vh);
			e.preventDefault();
		});
		var end = function (e) {
			if (!dragging) return;
			dragging = false;
			bar.classList.remove('is_drag');
			try { bar.releasePointerCapture(e.pointerId); } catch (ignore) {}
		};
		bar.addEventListener('pointerup', end);
		bar.addEventListener('pointercancel', end);

		/* (구 track 전용 pointerdown 은 제거 — 위 핸들러가 이동과 드래그 시작을 함께 처리한다.
		   둘 다 두면 빈 곳을 눌렀을 때 moveTo 가 두 번 돈다.) */

		/* ★ 내용이 채워지는 순간 바로 나타나게 한다.
		   막대는 붙일 때 한 번만 계산했는데, 뷰어는 파일을 **나중에** 받아 그리므로 그 시점엔
		   스크롤할 것이 없어 숨은 상태로 남았다 — 사용자가 한 번 밀어봐야 막대가 나타났다
		   ("처음부터 보이게 해달라", 2026-08-27). 내용 변화를 지켜보다 갱신한다.
		   sync 는 읽기·스타일 지정뿐이고 대상도 스크롤 요소 **밖**(부모의 막대)이라 되먹임이 없다. */
		var pending = false;
		function schedule() {
			if (pending) return;
			pending = true;
			requestAnimationFrame(function () { pending = false; sync(); });
		}

		_el.addEventListener('scroll', sync);
		var ro = null, mo = null;
		if (window.ResizeObserver) { ro = new ResizeObserver(schedule); ro.observe(_el); }
		if (window.MutationObserver) { mo = new MutationObserver(schedule); mo.observe(_el, { childList: true, subtree: true }); }
		sync();

		_el._mDragBar = {
			sync: sync,
			destroy: function () {
				if (ro) ro.disconnect();
				if (mo) mo.disconnect();
				_el.removeEventListener('scroll', sync);
				bar.remove();
				delete _el._mDragBar;
			},
		};
		return _el._mDragBar;
	},

	isNumeric(_val) {
		let _reVal = false;
		if (_val !== null && _val !== '' && !isNaN(_val)) _reVal = true;
		return _reVal;
	},

	isTrue(val) {
		return val === true || val === 'true';
	},

	longToDate(_longValue) {
		if (_longValue != null && _longValue.trim() != '') {
			let d = new Date(parseInt(_longValue));

			let m = d.getMinutes();
			let s = d.getSeconds();
			let nowtime = d.getFullYear() + "-";
			nowtime += (d.getMonth() + 1) + "-";
			nowtime += (d.getDate()) + " ";
			nowtime += (d.getHours()) + ":";
			nowtime += (m < 10 ? '0' + m : String(m)) + ":";
			nowtime += (s < 10 ? '0' + s : String(s));
			return nowtime;
		} else {
			return "";
		}
	},

	getType(_thisObj) {
		var _type = null;

		if (_thisObj) {
			// jQuery 객체면 DOM으로 변환, 아니면 그대로 사용
			var el = _thisObj instanceof Element ? _thisObj : _thisObj[0];
			var parent = el?.closest('div[data-m-type]');
			_type = parent?.getAttribute('data-m-type') ?? null;
		}
		return _type;
	},

	getTypeObj(_thisObj) {
		if (!_thisObj) return null;

		var el = _thisObj instanceof Element ? _thisObj : _thisObj[0];
		return el?.closest('div[type]') ?? null;
	},

	getDevice() {
		['toSingleMdi'];
		var sw = screen.width;
		var _m = 'pc';
		(sw < 1280) ? _m = "mobile" : _m = "pc";
		return _m;
	},

	/* 반응형(폭 기반 UI 분기) 판정 단일 소스 — moca-rules.md §7 반응형 절대 규칙. 판정 2경로:
	   ① 뷰포트 ≤768px — CSS @media(mobile.css 등)와 동일 기준, 창 리사이즈에 반응
	   ② 좁은 패널 .mdi_narrow — MDI 분할 등으로 패널폭 <768px 일 때 mdi.js 가 토글하는 PC 반응형
	   getDevice()(screen.width — 창 리사이즈 무반응)는 기기 판별용이지 반응형 판정용이 아니다.
	   _el(엘리먼트 또는 인스턴스)을 주면 그 요소가 속한 패널의 좁음까지 판정한다. */
	isMobileView(_el) {
		/* PC 에서 연 브라우저 창 팝업(html.moca_pcwin)은 폭이 좁아도 모바일이 아니다 —
		   그 문서는 mobile.css 도 꺼져 있다(부트 참조). CSS·JS 가 같은 표시를 보게 하는 지점. */
		if (!document.documentElement.classList.contains('moca_pcwin')
		    && window.matchMedia('(max-width: 768px)').matches) return true;
		var el = _el && _el.el ? _el.el : _el;
		return !!(el && el.closest && el.closest('.mdi_narrow'));
	},

	/* 알림음 — 오래 걸리는 작업이 끝났을 때 다른 탭·창에 있는 사람을 부른다(2026-09-28, AI 스튜디오 자동화 완료).
	   음원 파일 없이 Web Audio 로 짧은 두 음을 합성한다 — 내려받을 것이 없고 테마·경로와 무관하다.
	   'ok'(기본) = 올라가는 두 음 · 'fail' = 내려가는 낮은 두 음.
	   브라우저는 사람이 그 페이지를 한 번도 누르지 않았으면 소리를 막는다(자동재생 정책) — 그때는 조용히 넘어간다.
	   작업은 보통 버튼을 눌러 시작하므로 끝날 때는 이미 풀려 있고, 탭이 뒤에 숨어 있어도 울린다. */
	chime(_kind) {
		try {
			var AC = window.AudioContext || window.webkitAudioContext;
			if (!AC) return;
			var ctx = moca.$g._chimeCtx || (moca.$g._chimeCtx = new AC());
			if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
			var notes = (_kind === 'fail') ? [440, 330] : [880, 1320];
			var t0 = ctx.currentTime + 0.02;
			notes.forEach(function (hz, i) {
				var at = t0 + i * 0.16;
				var osc = ctx.createOscillator(), gain = ctx.createGain();
				osc.type = 'sine';
				osc.frequency.setValueAtTime(hz, at);
				gain.gain.setValueAtTime(0.0001, at);
				gain.gain.exponentialRampToValueAtTime(0.18, at + 0.015);
				gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
				osc.connect(gain); gain.connect(ctx.destination);
				osc.start(at); osc.stop(at + 0.4);
			});
		} catch (e) { /* 소리는 덤이다 — 못 내도 작업 흐름에 영향을 주지 않는다 */ }
	},

	stopEvent(_evt) {
		_evt.stopPropagation();
		_evt.stopImmediatePropagation();
	},

	offset(el) {
		if (!el) return;
		const rect = el.getBoundingClientRect();
		return {
			top: rect.top + window.pageYOffset,
			left: rect.left + window.pageXOffset
		};
	},

	getSize(el) {
		if (!el) return { width: 0, height: 0 };
		return {
			width: el.clientWidth,
			height: el.clientHeight
		};
	},

	// jQuery $.param 호환 직렬화(deep, traditional=false). 객체를 URL 쿼리스트링으로 변환.
	param(obj) {
		var s = [];
		var add = function(key, value) {
			value = (value == null) ? '' : value;
			s.push(encodeURIComponent(key) + '=' + encodeURIComponent(value));
		};
		var buildParams = function(prefix, val) {
			if (Array.isArray(val)) {
				for (var i = 0; i < val.length; i++) {
					if (/\[\]$/.test(prefix)) {
						add(prefix, val[i]);
					} else {
						buildParams(prefix + '[' + (typeof val[i] === 'object' && val[i] != null ? i : '') + ']', val[i]);
					}
				}
			} else if (val != null && typeof val === 'object') {
				for (var name in val) {
					buildParams(prefix + '[' + name + ']', val[name]);
				}
			} else {
				add(prefix, val);
			}
		};
		for (var k in obj) {
			buildParams(k, obj[k]);
		}
		return s.join('&').replace(/%20/g, '+');
	},

	// jQuery .fadeTo 대체: duration(ms) 동안 opacity 를 목표값으로 전이.
	fadeTo(el, duration, opacity) {
		if (!el) return;
		el.style.transition = 'opacity ' + (duration / 1000) + 's';
		requestAnimationFrame(function() {
			el.style.opacity = opacity;
		});
	},

	/* keyMask 입력제어 — input 이벤트 경로 (keydown 으로 못 잡는 변환형 마스크).
	   upper/lower: 타이핑·붙여넣기·IME 확정 등 모든 입력을 강제 대/소문자로 변환해 "입력값 자체"를 바꾼다.
	   (keydown 은 키 차단만 가능 — 문자 치환은 input 이벤트가 정위치. 캐럿 위치 보존)
	   ※ 표시(displayfunction/displayformat)와 무관한 순수 입력제어다 — 표시 경로에서 호출 금지. */
	keyInput(_comp, _keyMask) {
		var km = (_keyMask || '').trim();
		if (km === '') return;
		var _toUpper = km.indexOf('upper') > -1;
		var _toLower = km.indexOf('lower') > -1;
		if (!_toUpper && !_toLower) return;
		var _v = _comp.value;
		var _nv = _toUpper ? _v.toUpperCase() : _v.toLowerCase();
		if (_nv !== _v) {
			var _s = _comp.selectionStart, _e = _comp.selectionEnd;
			_comp.value = _nv;
			try { _comp.setSelectionRange(_s, _e); } catch (ex) {}
		}
	},

	//addEvent="enterSearchEvt|onlyMoneyEvt"
	keydown(_comp, _value, _keyMask) {
		var keyMask = _keyMask.trim();
		if (event.key == 'Enter') {
			/* Enter 값 확정 — 구 com.setValue(타입분기 공통 디스패치, 삭제됨) 대신 소유 컴포넌트로 위임.
			   그리드 셀 input 이면 그리드의 _cellSetValue, 그 외(input 컴포넌트 등)는 인스턴스 setValue. */
			var _hostEl = _comp.closest('div[data-m-type]');
			var _hostComp = _hostEl ? _hostEl._comp : null;
			if (_hostComp) {
				if (_hostEl.getAttribute('data-m-type') === 'grid') {
					_hostComp._cellSetValue(_comp, _value);
				} else if (typeof _hostComp.setValue === 'function') {
					_hostComp.setValue(_value);
				}
			}
			if (keyMask.indexOf('enterSearch') > -1) {
				this.default_keyup(event.srcElement);
			} else {
				_comp.blur();
				var _curTd = _comp.closest('td');
				var _nextTd = _curTd ? _curTd.nextElementSibling : null;
				if (_nextTd) {
					var _nextInput = _nextTd.querySelector('input');
					if (_nextInput) { _nextInput.focus(); _nextInput.select(); }
				} else {
					var _curTr = _comp.closest('tr');
					var _nextTr = _curTr ? _curTr.nextElementSibling : null;
					if (_nextTr) {
						var _firstInput = _nextTr.querySelector('td:first-child input');
						if (_firstInput) { _firstInput.focus(); _firstInput.select(); }
					}
				}
			}
		} else {
			//자연수
			if (keyMask.indexOf('onlyNumber') > -1) {
				if (moca.$g.isBasisKey(event.keyCode)) {
					return true;
				} else if (event.keyCode == 188) {
					//(,)쉼표차단
					event.preventDefault(); return false;
				} else if (event.shiftKey && event.keyCode > 47 && event.keyCode < 58) {
					//특수문자차단
					event.preventDefault(); return false;
				} else if (event.keyCode > 47 && event.keyCode < 58) {
					//숫자 허용
					return true;
				} else if (event.keyCode > 95 && event.keyCode < 106) {
					//키패드숫자 허용
					return true;
				} else if (event.keyCode == 109 || event.keyCode == 189) {
					//마이너스(-) 차단
					event.preventDefault(); return false;
				} else if (event.keyCode == 110 || event.keyCode == 190) {
					//.(쩜) 차단
					event.preventDefault(); return false;
				} else if (event.keyCode > 64 && event.keyCode < 91) {
					//소문자 차단
					event.preventDefault(); return false;
				} else if (event.keyCode == 229) {
					//한글 차단
					event.preventDefault();
					var o = event.srcElement;
					setTimeout(function() {
						o.value = o.value.replace(/[\ㄱ-ㅎ ㅏ-ㅣ 가-힣]/g, '');
					}, 1);
					return false;
				} else {
					console.log('onlyNumber 기타차단됨--->', event.keyCode);
					//기타 차단
					event.preventDefault();
					//특수문자차단추가수행
					/*
					var o = event.srcElement;
					setTimeout(function(){
						var replaceChar = /[~!@\#$%^&*\()\-=+_'\;<>\/.\`:\"\\,\[\]?|{}]/gi;
						var replaceNotFullKorean = /[ㄱ-ㅎㅏ-ㅣ]/gi;
						o.value = o.value.replace(replaceChar,'');
						o.value = o.value.replace(replaceNotFullKorean,'');
					},1);   
					*/
					return false;
				}
			} else if (keyMask.indexOf('onlyMoney') > -1) {
				if (moca.$g.isBasisKey(event.keyCode)) {
					//편집을 위한 기본적인 허용키
					return true;
				} else if (event.keyCode == 188) {
					//(,)쉼표허용
					return true;
				} else if (event.shiftKey && event.keyCode > 47 && event.keyCode < 58) {
					//특수문자차단
					event.preventDefault();
					return false;
				} else if (event.keyCode == 109 || event.keyCode == 189) {
					//마이너스(-) 허용
					return true;
				} else if (event.keyCode > 47 && event.keyCode < 58) {
					//숫자 허용
					return true;
				} else if (event.keyCode > 95 && event.keyCode < 106) {
					//키패드숫자 허용
					return true;
				} else if (event.keyCode > 64 && event.keyCode < 91) {
					//소문자 차단
					event.preventDefault();
					return false;
				} else if (event.keyCode == 229) {
					//한글 차단
					event.preventDefault();
					var o = event.srcElement;
					setTimeout(function() {
						o.value = o.value.replace(/[\ㄱ-ㅎ ㅏ-ㅣ 가-힣]/g, '');
					}, 1);
					return false;
				} else {
					console.log('onlyMoney 기타차단됨--->', event.keyCode);
					//기타 차단
					event.preventDefault();
					//특수문자차단추가수행
					var o = event.srcElement;
					setTimeout(function() {
						var replaceChar = /[~!@\#$%^&*\()\-=+_'\;<>\/.\`:\"\\,\[\]?|{}]/gi;
						var replaceNotFullKorean = /[ㄱ-ㅎㅏ-ㅣ]/gi;
						o.value = o.value.replace(replaceChar, '');
						o.value = o.value.replace(replaceNotFullKorean, '');
					}, 1);
					return false;
				}
			} else if (keyMask.indexOf('onlyPhone') > -1) {
				if (moca.$g.isBasisKey(event.keyCode)) {
					//편집을 위한 기본적인 허용키
					return true;
				} else if (event.keyCode == 188) {
					//(,)쉼표차단
					event.preventDefault();
					return false;
				} else if (event.shiftKey && event.keyCode > 47 && event.keyCode < 58) {
					//특수문자차단
					event.preventDefault();
					return false;
				} else if (event.keyCode == 109 || event.keyCode == 189) {
					//마이너스(-) 허용
					return true;
				} else if (event.keyCode > 47 && event.keyCode < 58) {
					//숫자 허용
					return true;
				} else if (event.keyCode > 95 && event.keyCode < 106) {
					//키패드숫자 허용
					return true;
				} else if (event.keyCode > 64 && event.keyCode < 91) {
					//소문자 차단
					event.preventDefault();
					return false;
				} else if (event.keyCode == 229) {
					//한글 차단
					event.preventDefault();
					var o = event.srcElement;
					setTimeout(function() {
						o.value = o.value.replace(/[\ㄱ-ㅎ ㅏ-ㅣ 가-힣]/g, '');
					}, 1);
					return false;
				} else {
					console.log('onlyPhone 기타차단됨--->', event.keyCode);
					//기타 차단
					event.preventDefault();
					//특수문자차단추가수행
					var o = event.srcElement;
					setTimeout(function() {
						var replaceChar = /[~!@\#$%^&*\()\-=+_'\;<>\/.\`:\"\\,\[\]?|{}]/gi;
						var replaceNotFullKorean = /[ㄱ-ㅎㅏ-ㅣ]/gi;
						o.value = o.value.replace(replaceChar, '');
						o.value = o.value.replace(replaceNotFullKorean, '');
					}, 1);
					return false;
				}
			} else if (keyMask.indexOf('onlyFloat') > -1) {
				if (moca.$g.isBasisKey(event.keyCode)) {
					//편집을 위한 기본적인 허용키
					return true;
				} else if (event.keyCode == 188) {
					//(,)쉼표차단
					event.preventDefault();
					return false;
				} else if (event.shiftKey && event.keyCode > 47 && event.keyCode < 58) {
					//특수문자차단
					event.preventDefault();
					return false;
				} else if (event.keyCode == 109 || event.keyCode == 189) {
					//마이너스(-) 차단
					event.preventDefault();
					return false;
				} else if (event.keyCode == 110 || event.keyCode == 190) {
					//.(쩜) 허용
					return true;
				} else if (event.keyCode > 47 && event.keyCode < 58) {
					//숫자 허용
					return true;
				} else if (event.keyCode > 95 && event.keyCode < 106) {
					//키패드숫자 허용
					return true;
				} else if (event.keyCode > 64 && event.keyCode < 91) {
					//소문자 차단
					event.preventDefault();
					return false;
				} else if (event.keyCode == 229) {
					//한글 차단
					event.preventDefault();
					var o = event.srcElement;
					setTimeout(function() {
						o.value = o.value.replace(/[\ㄱ-ㅎ ㅏ-ㅣ 가-힣]/g, '');
					}, 1);
					return false;
				} else {
					console.log('onlyFloat 기타차단됨--->', event.keyCode);
					//기타 차단
					event.preventDefault();
					//특수문자차단추가수행
					/*
					var o = event.srcElement;
					setTimeout(function(){
						var replaceChar = /[~!@\#$%^&*\()\-=+_'\;<>\/.\`:\"\\,\[\]?|{}]/gi;
						var replaceNotFullKorean = /[ㄱ-ㅎㅏ-ㅣ]/gi;
						o.value = o.value.replace(replaceChar,'');
						o.value = o.value.replace(replaceNotFullKorean,'');
					},1);
					*/
					return false;
				}
			} 
		}
	},

	default_keyup (_thisInputObj){ 
	    if(event.keyCode == 13){
	        var searchBtn = _thisInputObj.closest(".moca_table_search").querySelector('.btn_search');
	        searchBtn.click();
	    }
	},


	isBasisKey(_kc) {
		if (_kc == 18 || _kc == 8) {
			//<-  허용
		} else if (_kc == 37 || _kc == 39) {
			//<  > 허용
		} else if (_kc == 16) {
			//shift 허용
		} else if (_kc == 17) {
			//ctrl 허용
		} else if (_kc == 46) {
			//delete 허용
		} else if (_kc == 46) {
			//delete 허용 
		} else if (_kc == 36) {
			//home 허용
		} else if (_kc == 35) {
			//end 허용
		} else if (_kc == 9) {
			//tab허용 
		} else if (event.ctrlKey && (event.keyCode == 67 || event.keyCode == 86 || event.keyCode == 65)) {
			//ctrl+ C,V,A 허용
		} else {
			return false;
		}
		return true;
	},

	comma(__num) {
		var _num = '';
		if (__num != null) {
			_num = (__num + '').replace(/,/g, '');
		} else {
			_num = '';
		}
		/* % 여부 체크 */
		var isPercent = false;
		if (_num.indexOf('%') > -1) {
			isPercent = true;
			_num = _num.replace('%', '');
		}
		try {
			Number(_num);
		} catch (e) {
			return _num;
		}

		if (_num == null || _num.trim() == '') {
			_num = '';
		}
		if (isNaN(_num + '')) {
			return _num;
		}
		/* 소수 분리 */
		var arr = _num.split('.');
		var intPart = arr[0];
		var floatPart = arr.length > 1 ? '.' + arr[1] : '';
		var temp = intPart + "";
		var leng = temp.length;
		var re = '';
		for (var i = leng - 1, j = 0; i > -1; i--, j++) {
			if (j != 0 && j % 3 == 0) {
				re = temp.charAt(i) + "," + re;
			} else {
				re = temp.charAt(i) + re;
			}
		}

		/* 소수 + % 복원 */
		return re + floatPart + (isPercent ? '%' : '');
	},

	phoneWithDashFormatter(x) {
		if (x == null) {
			return "";
		}
		x = x.replace(/[^0-9]/g, '');   // 입력값이 숫자가 아니면 공백
		x = x.replace(/-/g, '');          // -값 공백처리
		if (x.length > 10) {
			var a = x.substring(0, 3);
			var b = x.substring(3, 7);
			var c = x.substring(7, 11);
			return a + "-" + b + "-" + c;
		} else {
			return x;
		}
	},
	percentFormatter(x) {
		x = x.replace(/%/g, '');   
		return x+'%';
	},

	/* 날짜 표시 — 숫자 날짜(yyyyMMdd 등)를 구분자 붙은 형식으로. data-m-displayfunction="moca.$g.dateFormatter" 한 줄로 쓴다.
	   형식은 ① 그리드 컬럼에 data-m-displayformat(토큰 yyyy·MM·dd·HH·mm·ss)이 있으면 그것,
	   ② 없으면 값의 자릿수로 정한다 — 4:yyyy · 6:yyyy-MM · 8:yyyy-MM-dd · 12:yyyy-MM-dd HH:mm · 14:yyyy-MM-dd HH:mm:ss.
	   값에서 숫자만 뽑아 읽으므로 DB 일시("2021-12-14T01:09:01")도 받는다. 그 밖의 자릿수는 원래 값을 그대로 보인다.
	   그리드는 (값, 그리드, 행, 컬럼id)로, 입력·보기 폼은 (값)으로 부른다 — 둘째 인자가 그리드일 때만 컬럼 형식을 읽는다.
	   14자리를 넘는 값(밀리초가 붙은 TIMESTAMP "2021-12-14 01:09:01.123")은 앞 14자리(초까지)만 읽는다.
	   그리드 컬럼이 data-m-datatype="date" 이고 형식을 따로 안 줬으면 시각이 붙어 와도 날짜(yyyy-MM-dd)만 보인다.
	   date.js($g.date)는 지연 로드라 여기서 기대지 않는다(엔진 코어만으로 동작). */
	dateFormatter(v, _grd, _row, _colId) {
		if (v == null) return '';
		var d = String(v).replace(/[^0-9]/g, '');
		if (d === '') return String(v);
		if (d.length > 14) d = d.substring(0, 14);
		var f = '', _dtype = '';
		try {
			var _td = (_grd && _grd.cellInfo && _colId != null) ? _grd.cellInfo[_colId] : null;
			var _a = (_td && _td.getAttribute) ? String(_td.getAttribute('data-m-displayformat') || '').trim() : '';
			if (_a !== '' && _a !== 'null' && /yyyy|MM|dd|HH|mm|ss/.test(_a)) f = _a;
			_dtype = (_td && _td.getAttribute) ? String(_td.getAttribute('data-m-datatype') || '').trim().toLowerCase() : '';
		} catch (e) { }
		if (!f && _dtype === 'date' && d.length > 8) f = 'yyyy-MM-dd';
		if (!f) f = ({ 4: 'yyyy', 6: 'yyyy-MM', 8: 'yyyy-MM-dd', 12: 'yyyy-MM-dd HH:mm', 14: 'yyyy-MM-dd HH:mm:ss' })[d.length] || '';
		if (!f) return String(v);
		var p = { yyyy: d.substring(0, 4), MM: d.substring(4, 6) || '01', dd: d.substring(6, 8) || '01',
		          HH: d.substring(8, 10) || '00', mm: d.substring(10, 12) || '00', ss: d.substring(12, 14) || '00' };
		return f.replace(/yyyy|MM|dd|HH|mm|ss/g, function (t) { return p[t]; });
	},

	/* ── 공통 코드 바인더 ────────────────────────────────────────
	   콤보/서치콤보/그리드 select 셀의 데이터를 화면 코드에서 직접 조립하지 않고
	   선언만으로 채운다. 스코프 메서드 $p.code({...}, cb) 로 호출한다(frame.js 에서 바인딩).

	   config 키  : 컴포넌트 id ("cmb_1") 또는 그리드셀 ("grd_1.CELL_ID")
	   config 값  :
	     { code:'GROUP_CD' }                        → 공통코드 테이블(selectTdemoCodeList) 그룹 조회. 행은 cd/nm 으로 정규화됨
	     { queryId:'selectXxxSelectbox', body:{...} }   → 임의 업무 쿼리 조회. 필드매핑은 콤보의 data-m-cdkey/nmkey 또는 cdField/nmField 옵션
	     공통 옵션 : allOption:{value,label} (Selectbox/Grid 맨앞 옵션, Combobox 미사용), selectedValue (초기 선택값),
	                cdField/nmField (그리드셀 metaInfo 용. 기본 cd/nm)

	   서버 호출은 전체 항목을 모아 moca.$t.exe 1회로 처리한다.
	   (같은 queryId 를 여러 컴포넌트가 공유하면 1번만 조회. 단, 같은 queryId 에 서로 다른 body 는 불가 — 첫 body 사용) */
	code(_config, _callback, _scope) {
		var CODE_QID = 'selectTdemoCodeList';
		var entries = Object.keys(_config).map(function(k) { return { target: k, opt: _config[k] || {} }; });
		var queryIds = [];
		var bodyMap  = {};
		var groups   = [];
		entries.forEach(function(e) {
			if (e.opt.code != null) {
				if (groups.indexOf(e.opt.code) < 0) groups.push(e.opt.code);
			} else if (e.opt.queryId != null) {
				if (queryIds.indexOf(e.opt.queryId) < 0) {
					queryIds.push(e.opt.queryId);
					bodyMap[e.opt.queryId] = e.opt.body || {};
				}
			}
		});
		if (groups.length > 0) {
			queryIds.push(CODE_QID);
			bodyMap[CODE_QID] = { GROUP_CDS: groups.join(',') };
		}
		if (queryIds.length === 0) {
			if (_callback) _callback({});
			return;
		}

		moca.$t.exe({
			url: moca.$g.apiUrl('select'),          /* 주소는 프로젝트가 정한다(mconfig.api) — 엔진에 서버 규약을 박지 않는다 */
			data: { queryId: queryIds.join(','), body: bodyMap },
			callback: function(res) {
				// 공통코드 응답을 GROUP_CD 별로 분할
				var byGroup = {};
				(res[CODE_QID] || []).forEach(function(row) {
					(byGroup[row.GROUP_CD] = byGroup[row.GROUP_CD] || []).push(row);
				});

				entries.forEach(function(e) {
					var opt  = e.opt;
					var list = (opt.code != null) ? (byGroup[opt.code] || []) : (res[opt.queryId] || []);
					var codeOpt = { metaInfo: { codeCd: opt.cdField || 'cd', codeNm: opt.nmField || 'nm' } };
					if (opt.allOption)             codeOpt.allOption     = opt.allOption;
					if (opt.selectedValue != null) codeOpt.selectedValue = opt.selectedValue;

					var parts = e.target.split('.');
					if (parts.length === 1) {
						// Selectbox는 선택옵션을 포함하고, Combobox는 실제 목록만 draw한다.
						var comp = _scope.get(parts[0]);
						if (comp == null) return;
						var elObj = comp.el || comp;
						var compType = elObj.getAttribute('data-m-type') || '';
						if (compType === 'selectbox' && typeof comp.draw === 'function') {
							elObj['data-m-codeopt'] = codeOpt;
							var drawOptions = { list: list };
							if (opt.allOption) {
								drawOptions.chooseOption = {
									code: opt.allOption.value,
									name: opt.allOption.label
								};
							}
							comp.draw(drawOptions);
						} else if (compType === 'combobox' && typeof comp.draw === 'function') {
							comp.draw({ list: list });
							if (opt.selectedValue != null && typeof comp.setValue === 'function') {
								var selectedValue = String(opt.selectedValue);
								var cdKey = elObj.getAttribute('data-m-cdkey') || 'cd';
								var visibleList = Array.isArray(elObj.list) ? elObj.list : [];
								if (visibleList.some(function(row) {
									return row != null && String(row[cdKey]) === selectedValue;
								})) comp.setValue(selectedValue);
							}
						} else if (typeof comp.setList === 'function') {
							comp.setList(list);
						}
					} else {
						// 그리드 Selectbox/Combobox 셀 — 공개 setCellList 계약으로 세팅
						var g = _scope.get(parts[0]);
						if (g == null) return;
						var cellId = parts[1];
						if (typeof g.setCellList === 'function') {
							var cellOptions = {
								'data-m-cdkey': codeOpt.metaInfo.codeCd,
								'data-m-nmkey': codeOpt.metaInfo.codeNm
							};
							if (opt.allOption) {
								cellOptions.chooseOption = {
									code: opt.allOption.value,
									name: opt.allOption.label
								};
							} else cellOptions.chooseOption = null;
							g.setCellList(cellId, list, cellOptions);
						}
					}
				});

				if (_callback) _callback(res);
			}
		});
	},

	getObj(componentId, frame) {
		const mainWrap = frame;
		const allP2 = mainWrap.querySelectorAll(`#${componentId}`);
		const targets = Array.from(allP2).filter(p2 => {
		    return p2.closest('div[data-m-type="frame"]') === mainWrap; 
		});
		if(targets.length > 1){
			alert(`중복된 아이디 입니다 : ${componentId}`);
		}
		const _el = targets[0];
		return _el ? (_el._comp || _el) : _el;   // 컴포넌트 인스턴스가 있으면 인스턴스, 없으면 엘리먼트
	},

	getAttrObj(_grdObj, _attr) {
		var attrObj = (_grdObj.getAttribute(_attr) != null) ? JSON.parse(_grdObj.getAttribute(_attr)) : {};
		return attrObj;
	},

	listToMap(_list, _option, filterableId) {
		var re = {};
		if (_option != null) {
			var _code = '';
			var _name = '';
			if (_option.metaInfo != null) {
				_code = _option.metaInfo.codeCd;
				_name = _option.metaInfo.codeNm;
			}
			for (var i = 0, j = _list.length; i < j; i++) {
				var row = _list[i];
				if (_code == '') {
					re[row.code] = row.codeNm;
				} else {
					re[row[_code]] = row[_name];
				}
			}
		} else {
			for (var i = 0, j = _list.length; i < j; i++) {
				var row = _list[i];
				var value = row[filterableId];
				re[value] = value;
			}
		}

		return re;
	},

	alert(_message, _callback) {
		var messageboxId = "MESSAGE_" + this.now() + this.shuffleRandom(6);
		this.callbacks[messageboxId] = _callback;
		var html = '';
		html += '<div class="moca_messagebox alert">';
		html += '<div class="ico">!</div>';
		html += '<div class="moca_message"><p>' + _message + '</p></div>';
		html += '<div class="moca_btnbox">';
		html += '<button type="button" class="moca_btn_confirm" onclick="moca.$g.alertok(\'' + messageboxId + '\');">확인</button>';
		html += '</div>';
		html += '</div>';
		var tmp = document.createElement('div');
		tmp.setAttribute("id", messageboxId);
		tmp.setAttribute("class", "moca_messagebox_modal");
		tmp.innerHTML = html;
		document.body.appendChild(tmp);
	},

	/* 오류 알림 — alert 과 같은 "확인 1개" 구조이되 오류임을 색·아이콘으로 구분한다(danger + ✕).
	   메시지는 alert 과 동일하게 innerHTML 로 삽입되므로 <b>/<br/> 로 사유를 강조할 수 있다.
	   확인 처리는 alert 과 완전히 동일하므로 alertok 을 그대로 재사용한다.
	   예) moca.$g.error('삭제할 수 없습니다.<br/>사유 : <b>하위 메뉴 존재</b>'); */
	error(_message, _callback) {
		var messageboxId = "MESSAGE_" + this.now() + this.shuffleRandom(6);
		this.callbacks[messageboxId] = _callback;
		var html = '';
		html += '<div class="moca_messagebox error">';
		html += '<div class="ico">✕</div>';
		html += '<div class="moca_message"><p>' + _message + '</p></div>';
		html += '<div class="moca_btnbox">';
		html += '<button type="button" class="moca_btn_confirm" onclick="moca.$g.alertok(\'' + messageboxId + '\');">확인</button>';
		html += '</div>';
		html += '</div>';
		var tmp = document.createElement('div');
		tmp.setAttribute("id", messageboxId);
		tmp.setAttribute("class", "moca_messagebox_modal");
		tmp.innerHTML = html;
		document.body.appendChild(tmp);
	},

	/* ── 필수값 검증 공통 코어 (grid/form 공용) ──────────────────
	   빈값 판정과 실패 메시지/포커스를 한 곳에서 관리한다.
	   각 컴포넌트(Grid/Form)의 validate() 가 required 항목을 뽑아 아래를 호출한다. */
	isEmpty(_v) {
		return _v == null || String(_v).trim() === '';
	},
	/* 필수 미충족 안내 + (콜백에서) 포커스 이동 후 false 반환 */
	requiredFail(_label, _focus) {
		this.alert((_label || '필수항목') + '은(는) 필수입력항목입니다.', _focus || null);
		return false;
	},

	/* _message 는 innerHTML 로 삽입된다(강조 <b> 등 사용 가능).
	   _cancelCallback(선택): 취소 클릭 시 호출(신규 취소 후 원복 등). 기존 2-인자 호출은 무영향.
	   _option(선택): { radios: [ { value, label, desc, checked } , … ] }
	     - 메시지 아래에 라디오 선택 목록을 렌더하고, [확인] 시 _callback(선택된 value) 로 넘긴다.
	     - checked 지정이 하나도 없으면 첫 항목이 기본선택. desc 는 생략 가능.
	   예) moca.$g.confirm('어디에 추가할까요?', function(_v){ … }, null,
	         { radios: [ { value:'child', label:'하위 메뉴로 추가', desc:'…', checked:true },
	                     { value:'sibling', label:'같은 레벨로 추가', desc:'…' } ] }); */
	confirm(_message, _callback, _cancelCallback, _option) {
		var messageboxId = "MESSAGE_" + this.now() + this.shuffleRandom(6);
		this.callbacks[messageboxId] = _callback;
		if (_cancelCallback) this.callbacks[messageboxId + '_cancel'] = _cancelCallback;

		/* 라디오 옵션 → 선택 목록 HTML (name 은 messagebox 별 유일) */
		var radioHtml = '';
		var _radios = (_option && _option.radios) || null;
		if (_radios && _radios.length) {
			var _name = messageboxId + '_radio';
			var _hasChecked = _radios.some(function (r) { return r.checked; });
			radioHtml += '<div class="moca_confirm_radio">';
			for (var i = 0; i < _radios.length; i++) {
				var r = _radios[i];
				var _chk = (r.checked || (!_hasChecked && i === 0)) ? ' checked' : '';
				radioHtml += '<label><input type="radio" name="' + _name + '" value="' + r.value + '"' + _chk + '>';
				radioHtml += '<span><b>' + (r.label != null ? r.label : r.value) + '</b>';
				if (r.desc) radioHtml += '<span class="radio_desc">' + r.desc + '</span>';
				radioHtml += '</span></label>';
			}
			radioHtml += '</div>';
		}

		/* 입력 옵션 → 한 줄 입력칸(값 입력 프롬프트 — 이름 바꾸기 등). value 는 확인 콜백 인자로 넘어간다(2026-09-06).
		   화면이 인라인 입력칸을 만들면 팝업마다 모양이 갈리고 좁은 폰에서 자리를 다투므로 딤 모달 하나로 통일한다. */
		var inputHtml = '';
		var _input = (_option && _option.input) || null;
		if (_input) {
			var _esc = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); };
			/* type — 'password' 면 가림 입력(회원탈퇴 비밀번호 확인 등, 2026-09-07). 그 외는 text */
			inputHtml = '<div class="moca_confirm_input"><input type="' + (_input.type === 'password' ? 'password' : 'text') + '" class="moca_confirm_ipt"'
			          + ' value="' + _esc(_input.value) + '"'
			          + (_input.placeholder ? ' placeholder="' + _esc(_input.placeholder) + '"' : '')
			          + (_input.maxlength ? ' maxlength="' + parseInt(_input.maxlength, 10) + '"' : '')
			          + ' autocomplete="off"></div>';
		}

		var html = '';
		html += '<div class="moca_messagebox confirm">';
		html += '<div class="ico">?</div>';
		html += '<div class="moca_message"><p>' + _message + '</p>' + radioHtml + inputHtml + '</div>';
		html += '<div class="moca_btnbox">';
		html += '<button type="button" class="moca_btn_confirm" onclick="moca.$g.confirmok(\'' + messageboxId + '\');">확인</button>';
		html += '<button type="button" class="moca_btn_cancel" onclick="moca.$g.confirmcancel(\'' + messageboxId + '\');">취소</button>';
		html += '</div>';
		html += '</div>';
		var tmp = document.createElement('div');
		tmp.setAttribute("id", messageboxId);
		/* 입력칸이 있는 confirm 은 화면 위쪽에 띄운다(moca_mb_top) — 세로 중앙이면 모바일 키보드가 올라올 때 입력칸·버튼이
		   키보드 뒤로 숨는다(폰 실측 2026-09-06). 처음부터 위에 두면 키보드가 와도 그대로 보인다. */
		tmp.setAttribute("class", "moca_messagebox_modal" + (_input ? " moca_mb_top" : ""));
		tmp.innerHTML = html;
		document.body.appendChild(tmp);
		/* 입력 옵션 — 바로 타이핑할 수 있게 포커스·전체선택, Enter = 확인(줄바꿈 없는 한 줄 입력이라 안전) */
		var _ipt = _input ? tmp.querySelector('.moca_confirm_ipt') : null;
		if (_ipt) {
			_ipt.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); moca.$g.confirmok(messageboxId); } });
			try { _ipt.focus(); _ipt.select(); } catch (e) {}
		}
	},

	confirmok(_messageboxId) {
		var _box = document.getElementById(_messageboxId);
		if (!_box) return;
		/* radios/input 옵션 사용 시 닫기 전에 값을 읽어 확인 콜백 인자로 넘긴다(미사용 시 undefined). input 이 있으면 그 값 */
		var _picked = _box.querySelector('.moca_confirm_radio input[type="radio"]:checked');
		var _ipt = _box.querySelector('.moca_confirm_ipt');
		var _value = _ipt ? _ipt.value : (_picked ? _picked.value : undefined);
		_box.remove();
		if (this.callbacks[_messageboxId]) {
			this.callbacks[_messageboxId](_value);
			delete this.callbacks[_messageboxId];
		}
		delete this.callbacks[_messageboxId + '_cancel'];
	},

	confirmcancel(_messageboxId) {
		document.getElementById(_messageboxId).remove();
		var _cancel = this.callbacks[_messageboxId + '_cancel'];
		if (_cancel) {
			_cancel();
			delete this.callbacks[_messageboxId + '_cancel'];
		}
		delete this.callbacks[_messageboxId];
	},

	alertok(_messageboxId, _tdId, _textAreaObj, _grd) {
		['현재 alert창을 닫음'];
		if (_tdId && _tdId.trim() != '') {
			var _srcId = _grd.getAttribute('data-m-srcid');
			var _realRow = _grd.getAttribute("data-m-selectedrealrowindex");
			var _returnValue = _textAreaObj.innerHTML;
			_grd.setCellData(_grd, _realRow, _tdId, _returnValue);
		}


		document.getElementById(_messageboxId).remove();
		if (this.callbacks[_messageboxId]) {
			this.callbacks[_messageboxId](_returnValue);
			delete this.callbacks[_messageboxId];
		}
	},

	now(_d) {
		['현재시간을 밀리세컨드까지 숫자로만 붙여서가져옴'];
		var d;
		if (_d == null) {
			d = new Date();
		} else {
			d = _d;
		}
		var nowtime = d.getFullYear();
		nowtime += this.toTwoChar(d.getMonth() + 1);
		nowtime += this.toTwoChar(d.getDate());
		nowtime += this.toTwoChar(d.getHours());
		nowtime += this.toTwoChar(d.getMinutes());
		nowtime += this.toTwoChar(d.getSeconds());
		nowtime += d.getMilliseconds();
		nowtime += d.getDay();
		return nowtime;
	},

	toTwoChar(value) {
		['1자리숫자를 앞에 0을 붙여 2자리 숫자로 만듬'];
		var tmp = value + '';
		if (tmp.length == 1) {
			tmp = '0' + tmp;
		}
		return tmp;
	},

	shuffleRandom(n) {
		['난수생성'];
		var ar = new Array();
		var temp;
		var rnum;

		//전달받은 매개변수 n만큼 배열 생성 ( 1~n )
		for (var i = 1; i <= n; i++) {
			ar.push(i);
		}

		//값을 서로 섞기
		for (var i = 0; i < ar.length; i++) {
			rnum = Math.floor(Math.random() * n); //난수발생
			temp = ar[i];
			ar[i] = this.toTwoChar(ar[rnum]);
			ar[rnum] = this.toTwoChar(temp);
		}
		return JSON.stringify(ar).replace(/\,|\"|\[|\]/g, '');
	},

	sortObject(o) {
		['object를 키 이름으로 정렬하여 반환']
		var sorted = {},
			key, a = [];
		// 키이름을 추출하여 배열에 집어넣음
		for (key in o) {
			if (o.hasOwnProperty(key)) a.push(key);
		}
		// 키이름 배열을 정렬
		a.sort();
		// 정렬된 키이름 배열을 이용하여 object 재구성
		for (key = 0; key < a.length; key++) {
			sorted[a[key]] = o[a[key]];
		}
		return sorted;
	},

	getNumber(_value) {
		['string을 숫자로 변환하기']
		if (isNaN(_value)) {
			return 0;
		} else {
			return Number(_value);
		}
	},


	popup(_option, thisObj) {
		['레이어 팝업오픈'];
		if (document.querySelectorAll(_option.id).length > 0 && _option.scopeId.startsWith('MDI')) {
			return;
		}
		if (self !== top) {
			//iframe
			_option.scopeId = parent.$m.pageId;
			parent.moca.$g.popup(_option, thisObj);
			return;
		}
		var _xhr = new XMLHttpRequest();
		_xhr.open("GET", $m._contextRoot + _option.url + "?" + moca.$g.param({
			"header": $m.header,
			"body": _option.data,
			"message": {}
		}), false);
		try {
			_xhr.send();
		} catch (error) {
			console.log(_xhr, _xhr.status, error);
			return;
		}
		if (_xhr.status < 200 || _xhr.status >= 300) {
			console.log(_xhr, _xhr.status, _xhr.statusText);
			return;
		}
		var _htmlContents = _xhr.responseText;
		{
				var pattern = /<head.*?meta_width=(.*).*?meta_height=(.*).*?\\?>/gi;
				var width = 0;
				var height = 0;
				var gep = 0;//중복팝업시 계단형구현에 필요함
				var gep_top = 0;
				if (pattern.test(_htmlContents)) {
					var _width = RegExp.$1;
					var _height = RegExp.$2;
					width = _width.replace(/\"|\'|(px)|\s/gi, '');
					height = _height.replace(/\"|\'|(px)|\s/gi, '');
				} else {
					width = _option.width;
					height = _option.height;
				}

				if (document.body.clientHeight < height) {
					height = document.body.clientHeight;
				}
				if (document.body.clientWidth < width) {
					width = document.body.clientWidth;
				}
				if (moca.$g.getDevice() != 'pc') {
					height = document.body.clientHeight;
				}

				var top = (document.body.offsetHeight / 2) - (parseInt(height) / 2) + window.pageYOffset + gep_top;

				var left = (document.body.offsetWidth / 2) - (parseInt(width) / 2) + window.pageXOffset + gep;

				var o = _option;
				o.srcId = $m.url_to_srcId(_option.url);
				o.htmlContents = _htmlContents;
				o.top = top;
				o.left = left;
				o.width = width;
				o.height = height;
				o.scopeId = _option.scopeId;
				var popObj = $m.rendering(o);
				popObj.obj = o.obj;

				var _firstInput = document.querySelector('.moca_input');
				if (_firstInput) { _firstInput.focus(); _firstInput.blur(); }

				$m.callReady(popObj);
		}
	},
	getFrame(scopeObj) {
		return document.querySelector(`div[data-m-type="frame"][data-m-scopeid="${scopeObj.scopeId}"]`);
	},
	getParentFrame(frame) {
		/* 팝업 프레임은 body 직속으로 포탈되어 DOM 상 부모 프레임이 없다 —
		   popup.open 이 심어준 parentScope(연 화면의 스코프)를 부모로 본다 */
		if(frame.parentScope){
			return frame.parentScope.frame;
		}else{
			return frame.parentElement?.closest('[data-m-type="frame"]');
		}
	},
	getScope(node) {
		return mocaTop[node.closest('div[data-m-type=frame]').getAttribute("data-m-scopeid")]
	},
	createGridHtml(_parent, _nodeObjs) {
		let _grdId = _nodeObjs["gridId"]?_nodeObjs.gridId : "";
		let _scopeId = moca.$g.getScope(_parent).scopeId;
		let onDblClick =_nodeObjs["onDblClick"];
		let onDblClickAttr = onDblClick ? ' data-m-ondblclick="' + onDblClick + '"' : '';
		
		//colArray
		let colArrayStr = '';
		let thArrayStr = '';
		let tdArrayStr = '';
		for(let i=0; i<_nodeObjs["colArray"].length; i++){
			var aCol = _nodeObjs.colArray[i];
			var aTh = _nodeObjs.thArray[i];
			var aTd = _nodeObjs.tdArray[i];

			//colArray
			let _width = aCol["width"] ? `width:${aCol["width"]}` : "";
			let _hide = aCol["data-m-hide"]?`hide=${aCol["data-m-hide"]}` : "";
			let _mobileHide = aCol["data-m-mobilehide"]?`data-m-mobilehide=${aCol["data-m-mobilehide"]}` : "";
			colArrayStr += `<col style="${_width}" ${_hide} data-m-columnkey=${aTd.id} ${_hide} ${_mobileHide}>`;

			//thArray
			let _label = aTh["label"] ? aTh["label"] : "";
			thArrayStr += `<th id="H_${aTd["id"]}">${_label}`;
			if(aTh["type"] && aTh["type"] == "checkbox"){
				thArrayStr += `<div class="moca_checkbox_grid"><input type="checkbox" class="moca_checkbox_input allcheck" id="${_parent.id}_chkAllId" onclick="${_scopeId}.get('${_grdId}')._chkAll(this)"><label class="moca_checkbox_label" for="${_parent.id}_chkAllId">label</label></div>`;
			}
			thArrayStr += `</th>`;

			/* tdArray — class/style 과 **모든 data-m-\* 를 그대로 통과**시킨다.
			   종전엔 readonly/truevalue/falsevalue/editormode 만 하드코딩으로 옮겨 적어,
			   btnlabel·callfunction 같은 새 셀속성을 쓰려면 여기를 고쳐야 했다(실제로
			   fileupload 모바일 다운로드 버튼에서 걸렸다 — 2026-08-19). 값은 escapeAttr. */
			let _tdAttrs = '';
			for (let _k in aTd) {
				if (_k === 'id') continue;
				if (_k !== 'class' && _k !== 'style' && _k.indexOf('data-m-') !== 0) continue;
				_tdAttrs += ` ${_k}="${moca.$g.escapeAttr(aTd[_k])}"`;
			}
			tdArrayStr += `<td id="${aTd.id}"${_tdAttrs}>`;
		};

		/* 그리드 div 로 통과시킬 data-m-* (label·toolbarleft 는 아래에서 따로 출력).
		   toolbarbtnpc/toolbarbtnmobile 처럼 컴포넌트가 정하는 그리드 속성을 여기로 넘긴다. */
		let _gridAttrs = '';
		for (let _k in _nodeObjs) {
			if (_k.indexOf('data-m-') !== 0) continue;
			if (_k === 'data-m-label' || _k === 'data-m-toolbarleft') continue;
			_gridAttrs += ` ${_k}="${moca.$g.escapeAttr(_nodeObjs[_k])}"`;
		}

		return (
			'<div data-m-type="grid" id="' + _grdId + '"'
		+ ' class="moca_grid toolbar"'
		+ ' data-m-scopeid="' + _scopeId + '"'
		+ ' style="height:100%"'
		+ ' data-m-defaultcellheight="30px"'
		+ ' data-m-rowselectedcolor="#1090D8"'
		+ ' data-m-label="' + _nodeObjs["data-m-label"] + '"'
		+ _gridAttrs
		+ onDblClickAttr
		+ ' data-m-toolbarleft=\'' + _nodeObjs["data-m-toolbarleft"] + '\'>'
		+ '<table style="width:100%">'
		+ '<colgroup>'
		+ colArrayStr
		+ '</colgroup>'
		+ '<thead><tr>'
		+ thArrayStr 
		+ '</tr></thead>'
		+ '<tbody><tr>'
		+ tdArrayStr
		+ '</tr></tbody>'
		+ '</table>'
		+ '</div>'
		);
	}


};

/* ── 엔진 전역 네임스페이스: moca.$g ──
 * 'com' 이라는 이름은 업무 프로젝트들이 흔히 쓰는 별칭이라 제품(엔진)이 점유하면 충돌한다.
 * 엔진 싱글톤은 moca.$g 로만 노출하고, window.com 은 프로젝트 몫으로 비워둔다.
 * (프로젝트는 /system/{프로젝트}/js/com.js 같은 업무 공통에서 자기 com 을 정의하고
 *  필요한 것을 moca.$g 로 위임한다 — demo 예: /system/demo/js/com.js)
 * 문자열 함수경로 속성(data-m-displayfunction="moca.$g.rownum" 등)을 resolveFn 의
 * window 점경로 탐색으로 해석할 수 있도록 window.moca 에 등록한다. */
window.moca = window.moca || {};
window.moca.$g = $g;

/* comma 의 역변환(parse companion) — displayfunctionapply="realtime" 에서 표시 텍스트("1,234")를
 * 원본값("1234")으로 되돌릴 때 엔진이 fn.parse 규약으로 호출한다(grid._parseRawValue / Input.setValue).
 * comma() 가 붙이는 것은 콤마뿐이므로 parse 는 콤마만 제거한다(%·부호 등 원본 의미는 보존).
 * 규약: parse 는 포맷 안 된 원본값에는 no-op 이어야 한다. */
$g.comma.parse = function (__num) {
	return (__num == null) ? '' : (__num + '').replace(/,/g, '');
};

/* dateFormatter 의 역변환 — 표시("2014-01-01")를 원본 숫자("20140101")로. 숫자만 남기므로 원본에는 no-op(규약) */
$g.dateFormatter.parse = function (__v) {
	return (__v == null) ? '' : (__v + '').replace(/[^0-9]/g, '');
};

/* 데이터 종류(data-m-datatype) → 표시 함수 — grid(_applyColDataType)와 output 이 함께 쓰는 한 곳(2026-09-26).
   내부용(_) — 화면은 이 표를 읽지 않고 data-m-datatype 속성만 적는다 */
$g._DATATYPE_FN = { money: 'moca.$g.comma', date: 'moca.$g.dateFormatter' };




const $t = {

	// 진행중 통신 건수 (동시 요청 대응 — 0이 될 때만 dim 닫음)
	_progressCount: 0,
	_startTime: 0,
	_progressLimit: 0,    // ms — 진행중 통신의 대기 상한(경과시간 옆 「/ 30초」). 0 이면 무제한이라 미표시
	_timer: null,
	_showDelay: null,     // 지연표시 예약 타이머 — 이 시간 안에 통신이 끝나면 모달을 아예 안 띄움
	_progressMsg: '',     // 지연표시 시점에 사용할 최신 안내문구
	progressDelay: 300,   // ms — 이 시간 이상 걸리는 통신만 프로그레스 표시(짧은 통신의 깜빡임 제거)

	/* ── 통신 타임아웃 (§82) ───────────────────────────────────────────────────────
	   fetch 는 스스로 끊지 않는다 — 서버가 응답하지 않으면 프로그레스만 계속 돌고 사용자는
	   언제까지 기다려야 하는지 알 수 없다(실제로 26초를 세고 있는 화면을 봤다). AbortController 로
	   상한을 둔다.

	   - timeout: 조회·저장(exe/insert/update/delete)의 기본 상한. ms, 0 이면 무제한.
	   - uploadTimeout: 업로드의 기본 상한. **기본 0(무제한)** 이다 — 업로드는 걸리는 시간이
	     파일 크기와 회선 속도에 비례해서, 고정값을 두면 큰 파일이 회선 탓에 조용히 끊긴다.
	     끊을 이유가 분명한 화면에서만 건별로 준다.
	   - 건별 조정은 options.timeout (0 이면 그 통신만 무제한).

	   ★ 서버측 상한과 맞춰 둔다. 클라이언트가 먼저 끊으면 서버는 계속 돌고 있으므로
	     "화면은 실패인데 데이터는 바뀌는" 어긋남이 생긴다 — 특히 저장에서 위험하다.
	     현재 서버 statement timeout 이 30초라 기본값을 30초로 맞췄다. */
	timeout: 30000,
	uploadTimeout: 0,
	timeoutMsg: '서버 응답이 없습니다. 잠시 후 다시 시도해 주세요.',

	/* 타임아웃 상태 한 벌 생성 — 없으면(0·미지원) null 을 돌려 호출부가 그대로 무제한으로 간다.
	   timedOut 플래그가 있어야 "타임아웃"과 "사용자가 취소한 abort"를 구분할 수 있다. */
	_abortCtl: function (ms) {
		if (!ms || typeof AbortController === 'undefined') return null;
		var st = { ctl: new AbortController(), timedOut: false, timer: null };
		st.timer = setTimeout(function () {
			st.timedOut = true;
			try { st.ctl.abort(); } catch (e) { }
		}, ms);
		st.clear = function () { if (st.timer) { clearTimeout(st.timer); st.timer = null; } };
		return st;
	},

	/* 타임아웃으로 끊긴 것이면 사용자에게 알리고 화면이 다시 알리지 않도록 handled 를 세워 돌려준다
	   (401·403 과 같은 규약 — §67). 아니면 원래 오류를 그대로 돌려준다. */
	_timeoutErr: function (st, err, silent) {
		if (!st || !st.timedOut) return err;
		if (!silent) moca.$g.error(moca.$t.timeoutMsg);   // silent — 화면이 뒤에서 되풀이해 읽는 통신(진행 상황 읽기)은 창을 띄우지 않는다(다음 읽기가 다시 한다)
		return { message: 'TIMEOUT', handled: true };
	},

	/* ── 인증·보안 거부 처리 (§67) ─────────────────────────────────────────────────
	   서버가 401(미로그인·세션만료)·403(CSRF 토큰 불일치)을 주면 사용자에게 안내한다.
	   여러 통신이 동시에 실패해도 안내는 한 번만 뜨게 잠금(_authFailed)을 둔다. */
	_authFailed: false,

	_authFail: function() {
		if (moca.$t._authFailed) return;
		moca.$t._authFailed = true;
		moca.$t.hideProgress(true);
		try { sessionStorage.removeItem('loginInfo'); } catch (e) { }
		/* ★ 프로젝트에 세션을 되살릴 기회를 먼저 준다 (mconfig.onAuthFail — 2026-09-01).
		   "자격은 살아 있는데 세션만 만료된" 경우가 있다. 대표적으로 앱 웹뷰다 — 앱은 30일짜리
		   자동로그인 토큰을 갖고 있는데, 이 훅이 없으면 엔진이 무조건 로그인 화면으로 보내고
		   그 화면이 자격을 폐기해 사용자가 아이디·비밀번호를 다시 입력해야 했다.
		   계약 — true 를 돌려주면 엔진은 이동하지 않는다. 그때는 복구든 로그인 화면 이동이든
		   **상황을 끝내는 것이 프로젝트 책임**이다(아무것도 안 하면 사용자가 멈춘 화면에 갇힌다). */
		if (window.mconfig && typeof mconfig.onAuthFail === 'function') {
			var _handled = false;
			try { _handled = (mconfig.onAuthFail() === true); }
			catch (e) { _handled = false; }   // 훅이 깨져도 아래 기본 동작으로 반드시 빠져나간다
			if (_handled) return;
		}
		moca.$g.alert('로그인이 필요합니다. 로그인 화면으로 이동합니다.', function() {
			/* 로그인 화면 경로는 프로젝트마다 다르다 — mconfig.loginUrl 로 지정할 수 있고,
			   미지정이면 현재 프로젝트 경로(/system/<프로젝트>/)에서 표준 위치를 유도한다. */
			var url = (window.mconfig && mconfig.loginUrl) ? mconfig.loginUrl : null;
			if (!url) {
				var m = /^(\/system\/[^/]+)\//.exec(location.pathname);
				url = (m ? m[1] : '') + '/ui/com/COM_LOGIN.html';
			}
			location.replace(url);
		});
	},

	_csrfFail: function() {
		moca.$t.hideProgress(true);
		moca.$g.error('보안 토큰이 만료되었습니다. 화면을 새로고침한 뒤 다시 시도해 주세요.');
	},

	/* ── CSRF 403 자동 재시도 (§67) ────────────────────────────────────────────────
	   서버(CsrfInterceptor)는 토큰을 "검증하기 전에" 쿠키를 먼저 내려준다 — 그래서 403 응답
	   자체가 새 토큰을 싣고 온다. 즉 "세션은 살아 있는데 브라우저 쪽 MOCA-CSRF-TOKEN 쿠키만
	   유실된" 상태는 같은 요청을 한 번 더 보내면 스스로 풀린다.

	   재시도가 없으면 그 세션이 끝날 때까지 모든 POST 가 403 이고, 하필 부트 통신
	   (sessionchk)이 여기서 막히면 셸(#wrap)이 display:none 인 채로 남아 화면이 통째로
	   빈다 — 배경색만 남아 사용자도 개발자도 원인을 알 수 없다(2026-08-19 운영 확인).

	   ★ 재시도는 CSRF 방어를 약화시키지 않는다: 새 토큰도 결국 쿠키에서 읽어야 하고,
	     교차 출처 공격자는 동일 출처 정책 때문에 그 값을 읽을 수 없다. 무한 루프를 막으려
	     재시도는 1회로 고정하고, 403 이 새 토큰을 주지 않았으면(=원인이 토큰 유실이 아님)
	     재시도하지 않고 그대로 실패시킨다.

	   _buildInit 은 "요청 옵션을 만드는 함수"다 — 재시도 때 csrfHeaders() 를 다시 호출해
	   갱신된 쿠키를 싣기 위해서다(옵션 객체를 그대로 재사용하면 옛 토큰이 딸려간다). */
	_fetchCsrf: function(_url, _buildInit) {
		var _before = moca.$g.csrfToken();
		return fetch(_url, _buildInit()).then(function (_res) {
			if (_res.status !== 403) return _res;
			var _after = moca.$g.csrfToken();
			if (!_after || _after === _before) return _res;   // 새 토큰이 안 왔으면 재시도 무의미
			return fetch(_url, _buildInit());
		});
	},

	// 화면 전체 dim + 중앙 프로그레스 모달 표시 (msg: 안내문구, 없으면 "처리중입니다")
	// 즉시 띄우지 않고 delay(기본 moca.$t.progressDelay) 뒤에 표시 — 그 안에 끝나면 표시 자체를 생략.
	// delay 인자: 생략=기본값, 0=즉시 표시.
	// limit 인자(ms): 이 통신의 대기 상한 — 경과시간 옆에 「12.3초 / 30초」로 함께 보여준다(§82).
	//   기다리는 사람에게 필요한 건 "얼마나 지났나"가 아니라 "언제 끝나긴 하나"다.
	showProgress: function(msg, delay, limit) {
	    moca.$t._progressCount++;
	    moca.$t._progressMsg = msg || '처리중입니다';
	    if (moca.$t._progressCount === 1) {
	        moca.$t._startTime = Date.now();
	        moca.$t._progressLimit = limit || 0;
	    } else {
	        /* 동시 요청 — 딤은 전부 끝나야 닫히므로 늦게 끝날 쪽(큰 상한)을 보여준다.
	           하나라도 무제한이면 상한이 없는 것이라 아예 표시하지 않는다(0). */
	        moca.$t._progressLimit = (moca.$t._progressLimit && limit)
	            ? Math.max(moca.$t._progressLimit, limit) : 0;
	    }

	    // 이미 표시중이면 문구만 갱신
	    var dim = document.getElementById('moca_progress_dim');
	    if (dim && dim.style.display === 'flex') {
	        var textEl = dim.querySelector('.moca_progress_text');
	        if (textEl) textEl.innerText = moca.$t._progressMsg + '...';
	        return;
	    }

	    if (moca.$t._showDelay) return;   // 이미 표시 예약됨 (동시 요청)
	    var d = (delay === 0) ? 0 : (delay || moca.$t.progressDelay);
	    if (d <= 0) { moca.$t._showProgressNow(); return; }
	    moca.$t._showDelay = setTimeout(function() {
	        moca.$t._showDelay = null;
	        moca.$t._showProgressNow();
	    }, d);
	},

	// (내부) 프로그레스 모달 실제 표시 — 지연표시 타이머가 발화했거나 delay:0 즉시표시일 때
	_showProgressNow: function() {
	    if (moca.$t._progressCount <= 0) return;   // 그 사이 전부 끝났으면 표시하지 않음 (안전가드)
	    var dim = document.getElementById('moca_progress_dim');
	    if (!dim) {
	        dim = document.createElement('div');
	        dim.id = 'moca_progress_dim';
	        dim.className = 'moca_progress_dim';
	        dim.innerHTML =
	            '<div class="moca_progress_box">' +
	                '<div class="moca_progress_spinner"></div>' +
	                '<div class="moca_progress_text"></div>' +
	                '<div class="moca_progress_time">0.0초</div>' +
	                '<button type="button" class="moca_progress_cancel">취소</button>' +
	            '</div>';
	        /* [취소] — options.cancel 로 연 통신만 보인다(§82-1). 누르면 그 통신을 끊고 {result:'CANCEL'} 로 끝낸다 */
	        dim.querySelector('.moca_progress_cancel').addEventListener('click', function (e) {
	            e.stopPropagation();
	            var fn = moca.$t._cancelFn; moca.$t._cancelFn = null;
	            if (fn) fn();
	        });
	        // dim 위에서의 클릭/입력이 뒤쪽 화면으로 전달되지 않도록 차단
	        dim.addEventListener('mousedown', function(e) { e.preventDefault(); e.stopPropagation(); });
	        document.body.appendChild(dim);
	    }
	    var textEl = dim.querySelector('.moca_progress_text');
	    if (textEl) textEl.innerText = moca.$t._progressMsg + '...';
	    var cancelEl = dim.querySelector('.moca_progress_cancel');
	    if (cancelEl) cancelEl.style.display = moca.$t._cancelFn ? '' : 'none';
	    dim.style.display = 'flex';

	    // 소요시간 실시간 갱신 — 표시 시점이 아니라 요청 시작(_startTime) 기준(지연분 포함 실제 경과)
	    if (!moca.$t._timer) {
	        moca.$t._paintTime(dim.querySelector('.moca_progress_time'));
	        moca.$t._timer = setInterval(function() {
	            moca.$t._paintTime(document.querySelector('#moca_progress_dim .moca_progress_time'));
	        }, 100);
	    }
	},

	/* (내부) 경과시간 칸 그리기 — 「12.3초 / 30초」. 상한이 없으면(무제한) 경과만 쓴다.
	   상한을 함께 보여주는 이유: 기다리는 사람에게 필요한 건 "얼마나 지났나"가 아니라
	   "언제까지 기다리면 되나"다. 숫자만 올라가면 끝이 있는지조차 알 수 없다(§82). */
	_paintTime: function (el) {
	    if (!el) return;
	    var _sec = ((Date.now() - moca.$t._startTime) / 1000).toFixed(1) + '초';
	    var _lim = moca.$t._progressLimit;
	    el.innerHTML = _lim
	        ? _sec + ' <span class="moca_progress_limit">/ ' + Math.round(_lim / 1000) + '초</span>'
	        : _sec;
	},

	// 메인 푸터 우측 상태영역(index.html #footerStatus)에 텍스트 표시
	setFooterStatus: function(msg) {
	    var el = document.getElementById('footerStatus');
	    if (el) el.innerText = msg;
	},

	// 진행중인 프로그레스 모달의 안내문구 갱신 (showProgress 표시 상태에서 호출)
	// 지연표시 대기중이면 저장만 해두고 실제 표시 시점(_showProgressNow)에 반영된다.
	setProgressMsg: function(msg) {
	    moca.$t._progressMsg = msg || '처리중입니다';
	    var el = document.querySelector('#moca_progress_dim .moca_progress_text');
	    if (el) el.innerText = moca.$t._progressMsg + '...';
	},

	// 조회(select.do) 응답이면 총 건수 + 소요시간을 푸터에 표시
	//  - 단일쿼리 그리드 목록만 대상. 다중쿼리(상세+첨부 등)는 목록 건수를 덮어쓰므로 제외.
	//  - 응답 형태 2종 모두 지원:
	//    ① 구형: list1 만 존재(list2 있으면 제외)
	//    ② queryId 재매핑(exe 가 응답키를 queryId 명으로 변환): 키 1개 + 값이 배열.
	//       단, url 이 select.do 일 때만 — save.do 응답(savedList 배열)이 건수로 표시되는 오탐 방지.
	setFooterFromRes: function(res, t0, url) {
	    if (!res) return;
	    var list = null;
	    if (res.list1 !== undefined) {
	        if (res.list2 !== undefined) return;
	        if (!Array.isArray(res.list1)) return;
	        list = res.list1;
	    } else {
	        if (!url || url.indexOf('select.do') === -1) return;
	        var keys = Object.keys(res);
	        if (keys.length !== 1) return;                 // 다중쿼리 제외
	        if (!Array.isArray(res[keys[0]])) return;      // 목록(배열)만 대상
	        list = res[keys[0]];
	    }
	    var sec = ((Date.now() - t0) / 1000).toFixed(2);
	    moca.$t.setFooterStatus('● 총 ' + list.length.toLocaleString() + '건 (' + sec + '초)');
	},

	// 프로그레스 닫기 (force=true 면 진행건수와 무관하게 강제 닫음)
	hideProgress: function(force) {
	    if (force === true) {
	        moca.$t._progressCount = 0;
	    } else {
	        moca.$t._progressCount = Math.max(0, moca.$t._progressCount - 1);
	    }
	    if (moca.$t._progressCount === 0) {
	        // 지연표시 예약이 아직 발화 전이면 취소 — 짧은 통신은 모달 없이 조용히 종료(깜빡임 제거)
	        if (moca.$t._showDelay) { clearTimeout(moca.$t._showDelay); moca.$t._showDelay = null; }
	        if (moca.$t._timer) { clearInterval(moca.$t._timer); moca.$t._timer = null; }
	        moca.$t._progressLimit = 0;   // 다음 통신이 자기 상한을 다시 싣는다(남기면 남의 값이 보인다)
	        moca.$t._cancelFn = null;
	        var dim = document.getElementById('moca_progress_dim');
	        if (dim) dim.style.display = 'none';
	    }
	},

	exe: function(a, b) {
	    // (scope, options) 와 (options) 를 모두 지원 — 로더가 화면의 moca.$t.exe(opt) 호출에 스코프 객체를
	    // 1번째 인자로 자동 주입(moca.$t.exe($scope, opt))하지만, 내부/직접 호출은 여전히 단일 인자다.
	    // options 는 url|data 를 가진 객체로 식별, 단일 인자면 options.scope 도 인식.
	    var _scope, options;
	    if (b && typeof b === 'object' && (b.url !== undefined || b.data !== undefined)) {
	        _scope = a; options = b;
	    } else {
	        options = a || {};
	        _scope  = options.scope;
	    }
		const _options = options;
	    var url      = options.url;
	    var data     = options.data     || {};
	    var callback = options.callback || function() {};
	    var showProg = options.progress !== false;   // 기본 표시, progress:false 면 미표시
	    var showFooter = options.footer !== false;   // 조회결과 푸터표시, footer:false 면 미표시
	    var _t0 = Date.now();

	    /* ★ 저장 전 필수값 자동 검사(2026-09-28, SAM1016) — 보낼 행(data.list)이 그리드의 변경 행이면 그 그리드의
	       data-m-required 칸을 **보낼 행만** 검사하고, 비었으면 「그룹코드은(는) 필수입력항목입니다」 알림 + 그 칸 포커스 후 보내지 않는다.
	       종전엔 화면이 grid.validate() 를 부르지 않으면 빈 값이 서버까지 가서 DB 가 거절했고, 사용자는 「데이터 규칙에 맞지 않아…」
	       같은 뭉뚱그린 문구만 받았다 — 화면은 무엇이 비었는지 이미 알고 있었다. 삭제(D) 행은 보지 않는다.
	       끄려면 options.validate:false. 응답 모양은 서버 실패와 같게 {result:'FAIL'} 로 돌려 콜백은 부르지 않는다 */
	    if (options.validate !== false && Array.isArray(data.list) && data.list.length && moca.$t._requiredFail(data.list)) {
	        return Promise.resolve({ result: 'FAIL', error: '필수값이 비어 있습니다.', validated: false });
	    }
	    /* ★ 확인창은 검사 뒤에(2026-09-28 지시 「유효성검증이 다 끝나고 이 메세지가 나와야」) — options.confirm 에 문구를 주면
	       필수값 검사를 통과한 뒤에 확인/취소를 묻고, 확인이면 그대로 보낸다. 화면이 moca.$g.confirm 으로 감싸 exe 를 부르면
	       「저장하시겠습니까?」 → 확인 → 그제야 「OO은(는) 필수입력항목입니다」 순서가 되어, 확인을 누른 뒤에 막혔다.
	       취소면 {result:'CANCEL'} 로 끝나고 콜백은 부르지 않는다 */
	    if (options.confirm) {
	        var _again = Object.assign({}, options, { confirm: null, validate: false });
	        return new Promise(function (resolve) {
	            moca.$g.confirm(options.confirm, function () { resolve(_scope ? moca.$t.exe(_scope, _again) : moca.$t.exe(_again)); },
	                function () { resolve({ result: 'CANCEL' }); });
	        });
	    }

	    // 응답 대기 상한(§82) — 미지정이면 moca.$t.timeout(기본 30초), 0 이면 무제한
	    var _ms  = (options.timeout === undefined) ? moca.$t.timeout : options.timeout;
	    var _abt = moca.$t._abortCtl(_ms);
	    /* options.cancel(§82-1) — 진행 창에 [취소]를 보인다. 오래 걸리는 조회(목소리 만들기 등)를 잘못 눌렀을 때 화면이 막히지 않게.
	       누르면 통신을 끊고 {result:'CANCEL'} 로 끝난다(콜백은 부르지 않는다). 서버 쪽 일은 끊기지 않을 수 있으니 저장에는 쓰지 않는다 */
	    if (options.cancel && showProg && typeof AbortController !== 'undefined') {
	        if (!_abt) _abt = { ctl: new AbortController(), timedOut: false, clear: function () { } };
	        moca.$t._cancelFn = function () { _abt.cancelled = true; try { _abt.ctl.abort(); } catch (e) { } };
	    }

	    // progressDelay(ms): 이 시간 안에 끝나면 프로그레스를 아예 안 띄움(기본 moca.$t.progressDelay, 0=즉시)
	    // 3번째 인자는 대기 상한 — 프로그레스가 「경과 / 상한」을 함께 보여준다(§82)
	    if (showProg) moca.$t.showProgress(options.progressMsg, options.progressDelay, _ms);

	    // Promise 반환 — 화면은 res = await moca.$t.exe(...) 로 콜백중첩 없이 순차 처리 가능.
	    // (기존 options.callback 도 그대로 호출되므로 콜백형/await형 둘 다 지원)
	    /* CSRF 토큰 자동 첨부(§67) — 화면은 신경 쓸 것이 없다. 통신은 전부 이 함수를 지나므로
	       여기 한 곳이면 전 화면의 저장·삭제 요청이 함께 보호된다.
	       _fetchCsrf 가 "쿠키만 유실된" 403 을 1회 재시도로 자가복구한다(§67). */
	    return moca.$t._fetchCsrf(url, function () {
	        return {
	            method: 'POST',
	            headers: moca.$g.csrfHeaders({ 'Content-Type': 'application/json' }),
	            body: JSON.stringify(data),
	            signal: _abt ? _abt.ctl.signal : undefined
	        };
	    })
	    .then(function(response) {
			/* 인증·보안 거부는 "통신 오류"가 아니라 사용자에게 안내할 상황이다(§67).
			   401 = 세션 만료·미로그인 → 안내 후 로그인 화면으로. 403 = CSRF 토큰 불일치 → 새로고침 안내.
			   콘솔 에러만 남기면 화면이 조용히 비어 사용자가 원인을 모른다. */
			if (response.status === 401) { moca.$t._authFail(); throw { message: 'AUTH_REQUIRED', handled: true }; }
			if (response.status === 403) { moca.$t._csrfFail(); throw { message: 'CSRF_INVALID', handled: true }; }
			/* 서버가 사람이 읽을 까닭을 보냈으면({result:"FAIL", error}) 알림으로 띄운다 — 종전에는 「HTTP 409/500」이 콘솔에만 남아
			   삭제·저장이 안 된 것을 사용자가 몰랐다(2026-09-26 SAM1009 FK 위반). 그런 본문이 없으면 종전대로 조용히 던진다 */
			if (!response.ok) {
				var _st = response.status;
				return response.json().catch(function () { return null; }).then(function (j) {
					if (j && j.result === 'FAIL' && j.error) {
						try { moca.$g.alert(String(j.error)); } catch (e) { }
						throw { message: String(j.error), status: _st, handled: true };
					}
					throw { message: 'HTTP ' + _st, status: _st };
				});
			}
			return response.json().then(function(data){
				if(_options && _options.data && _options.data.queryId){
					let _body = data.body;
					/* selectone.do 는 {result, data1} 꼴이라 body 가 없다 — 종전엔 여기서 Object.keys(undefined) 로 TypeError 가 나
					   「Cannot convert undefined or null to object」 만 남고 화면이 멈췄다(SAM1031, 2026-10-05). data<n> 을 body 로 삼아 같은 규약으로 묶는다.
					   둘 다 없으면(알 수 없는 모양) 받은 그대로 돌려준다 */
					if (!_body || typeof _body !== 'object') {
						_body = {};
						Object.keys(data).filter(function (k) { return /^data\d+$/.test(k); }).forEach(function (k) { _body[k] = data[k]; });
						if (!Object.keys(_body).length) return data;
					}
					let newArray = {};
					let keyArray = _options.data.queryId.split(',');
					let valArray = Object.keys(_body);
					for(let i=0; i < keyArray.length; i++){
						let key = keyArray[i];
						let val = _body[valArray[i]];
						var str = JSON.stringify(val);
						str = str.replace(
							/\{\"/g,
							'{"_system":{"status":"","expand":"true"},"'
						);
						newArray[key] = JSON.parse(str); 
					}
					return newArray;
				}
				return data;
			});
	    })
		.then(function (res) {
	        /* 본문까지 다 받은 시점에 상한을 푼다 — 콜백(그리드 렌더)이 느리다고 통신을 끊으면 안 된다.
	           타이머를 안 풀면 렌더 도중 abort 가 걸려 "응답은 왔는데 실패"가 된다. */
	        if (_abt) _abt.clear();
	        // 콜백(그리드 렌더 등 무거운 동기작업 포함)이 끝난 뒤 dim 을 닫아 작업 전체를 덮는다
	        // 2번째 인자로 스코프 전달 — 필요 시 callback(res, scope) 로 받는다(기존 function(res) 는 무시).
	        try {
	            callback(res, _scope);
	        } finally {
				if (showProg) moca.$t.hideProgress();
	            if (showFooter) moca.$t.setFooterFromRes(res, _t0, url);   // 조회결과 푸터 표시
	        }
	        return res;   // await moca.$t.exe(...) 가 응답으로 resolve
	    })
	    .catch(function(err) {
	        if (_abt) _abt.clear();
	        if (showProg) moca.$t.hideProgress();
	        if (_abt && _abt.cancelled) return { result: 'CANCEL' };   // 사람이 [취소]를 눌렀다 — 오류가 아니다(§82-1)
	        err = moca.$t._timeoutErr(_abt, err, options.silent);   // 상한 초과면 안내 후 handled 로 바꿔 전파(§82) · silent 면 안내 없이
	        console.error('[moca.$t.exe]', err && err.message ? err.message : '통신 오류', err);
	        throw err;    // await 측 try/catch 로 전파 (콜백형 호출은 종전대로 콘솔 로깅만)
	    });
	},

	/* ── 단건 저장 헬퍼(insert/update/delete) ──────────────────────────────────
	   화면 개발자가 엔진 규약(_system.status)을 몰라도 되도록, data.list 에 컬럼 객체 하나만
	   넘기면 여기서 [{ _system:{status}, ...컬럼 }] 형태로 맞춰 실제 통신은 moca.$t.exe 로 위임한다.
	   - list 는 단건 객체 또는 배열 모두 허용(배열이면 각 행에 동일 status 주입).
	   - queryId 키(insertQueryId/updateQueryId/deleteQueryId)·url·progress 등 나머지 옵션은
	     그대로 전달 → moca.$t.exe 와 데이터 맞추는 부분만 다르고 통신 로직은 100% 재사용.
	   - 성공 알림 공통화: 성공(콜백 직전)에 moca.$g.alert(성공문구)를 자동으로 띄운다.
	       · successMsg 미지정 → 기본문구(등록/수정/삭제되었습니다.)
	       · successMsg:'...'  → 지정 문구로 대체
	       · successMsg:false  → 알림 생략(예: 첨부 저장 등 후속작업 뒤에 화면이 직접 띄울 때)
	   - 스코프 자동 주입: 로더가 화면의 moca.$t.insert/update/delete(opt) 호출에 이 화면 스코프 객체를
	     1번째 인자로 끼워넣는다 → moca.$t.delete($scope, opt). 그래서 화면은 스코프를 신경쓸 필요가 없고,
	     tran 이 스코프를 아는 공통 후처리를 대신 해준다. 현재: 단건 저장/삭제(insert/update/delete) 성공 후
	     모바일에서 상세 오버레이 자동 닫기 = 목록 복귀(마스터-디테일 관례 close 버튼 id="btn_list" 를 스코프
	     안에서 찾아 click — 없거나 PC 데스크톱이면 무시). → 화면 콜백은 목록 재조회(fn_search) 등 화면 고유 후처리만 남기면 된다.
	   - 인자 형태는 (scope, options) 와 (options) 모두 허용 — 주입 전/직접호출 대비(options 는 url|data 로 식별,
	     단일 인자면 options.scope 도 계속 인식). 화면 표준 호출은 그냥 moca.$t.delete({ ...opt }).
	   예) moca.$t.delete({ url:'/common/save.do',
	                     data:{ deleteQueryId:'deleteTdemoBoard', list:{ BOARD_IDX: idx } },
	                     callback:fn });   // ← 로더가 scope 를 1번째 인자로 자동 주입 */
	/* 보낼 행들이 속한 그리드를 찾아 필수값을 검사한다 — 비었으면 알림을 띄우고 true(=막음).
	   행 객체는 그리드 변경 행 목록(_dirtyRows)의 그 객체 자체라(getModifiedJSON 이 복사하지 않는다) 소속을 정확히 가린다.
	   그리드 행이 아닌 목록(화면이 직접 만든 배열)은 건드리지 않는다 */
	_requiredFail: function(rows) {
	    var _set = new Set(rows);
	    var _grids = document.querySelectorAll('[data-m-type="grid"]');
	    for (var i = 0; i < _grids.length; i++) {
	        var G = _grids[i]._comp;
	        if (!G || !G._dirtyRows || !G._dirtyRows.size || typeof G._validateRows !== 'function') continue;
	        var _mine = [];
	        G._dirtyRows.forEach(function (r) { if (_set.has(r)) _mine.push(r); });
	        if (_mine.length && !G._validateRows(_mine)) return true;
	    }
	    return false;
	},

	_saveSingle: function(status, a, b, defaultMsg) {
	    // (scope, options) 주입형과 (options) 직접호출을 모두 지원 — options 는 url|data 를 가진 객체로 식별
	    var _scope, options;
	    if (b && typeof b === 'object' && (b.url !== undefined || b.data !== undefined)) {
	        _scope = a; options = b;
	    } else {
	        options = a || {};
	        _scope  = options.scope;   // {scope:$p} 형태도 계속 허용
	    }
	    var src  = options.data || {};
	    var raw  = src.list;
	    var arr  = Array.isArray(raw) ? raw : (raw != null ? [raw] : []);
	    var list = arr.map(function(row) {
	        row = row || {};
	        // 기존 _system 이 있으면 보존하고 status 만 덮어씀(요청 전송용이라 expand 는 불필요)
	        return Object.assign({}, row, { _system: Object.assign({}, row._system, { status: status }) });
	    });
	    var _userCb = options.callback || function() {};
	    var _msg    = (options.successMsg === false) ? null
	                : (options.successMsg != null ? options.successMsg : defaultMsg);
	    var _opt = Object.assign({}, options, {
	        data: Object.assign({}, src, { list: list }),
	        callback: function(res) {
	            if (_msg) moca.$g.alert(_msg);   // 성공 공통 알림 — 화면 콜백 직전
	            // 단건 저장/삭제 성공 후 모바일 상세 오버레이 닫기(목록 복귀) — 스코프가 있을 때만(스코프 없으면 화면 몫).
	            // 저장 후 상세에 남으면 모바일은 목록으로 되돌아갈 길이 저장과 무관한 "목록" 버튼뿐이다(실사용 지적) — 삭제와 동일하게 자동 복귀.
	            // 마스터-디테일 관례 close 버튼 id="btn_list" 를 스코프에서 찾아 click. 닫기 조건 2경로:
	            //   · 레이아웃 pop 오버레이가 실제로 열려 있음(.mob_lr_active — 창축소/좁은패널 포함, 폭 기반 moca-rules.md §7 반응형)
	            //   · 모바일 기기(getDevice — 옛 비레이아웃 화면은 클래스 없이 display 토글이라 기기로 판정)
	            // PC 데스크톱(둘 다 아님)은 click 하지 않는다 — 옛 화면의 close onclick 이 인라인 상세를 숨겨버린다.
	            if (_scope && typeof _scope.get === 'function') {
	                var _bl = _scope.get('btn_list');
	                var _inOverlay = _bl && _bl.closest && _bl.closest('.mob_lr_active');
	                if (_bl && typeof _bl.click === 'function' && (_inOverlay || moca.$g.getDevice() === 'mobile')) _bl.click();
	            }
	            _userCb(res);
	        }
	    });
	    return moca.$t.exe(_opt);
	},
	// a,b = (scope, options) 또는 (options) — 로더 주입 여부와 무관하게 _saveSingle 이 판별.
	/** 단건 등록 — _system.status:'C' + 기본 성공알림 '등록되었습니다.' (successMsg 로 변경/생략) + (모바일)상세 자동닫기 */
	insert: function(a, b) { return moca.$t._saveSingle('C', a, b, '등록되었습니다.'); },
	/** 단건 수정 — _system.status:'U' + 기본 성공알림 '수정되었습니다.' + (모바일)상세 자동닫기 */
	update: function(a, b) { return moca.$t._saveSingle('U', a, b, '수정되었습니다.'); },
	/** 단건 삭제 — _system.status:'D' + 기본 성공알림 '삭제되었습니다.' + (모바일)상세 자동닫기 */
	delete: function(a, b) { return moca.$t._saveSingle('D', a, b, '삭제되었습니다.'); },

	upload: function(options) {
	    var url      = options.url;
	    var formData = options.formData;
	    var callback = options.callback || function() {};
	    var showProg = options.progress !== false;   // 기본 표시

	    // 업로드 상한(§82) — 기본 moca.$t.uploadTimeout(=0, 무제한). 큰 파일이 회선 탓에 끊기지 않게.
	    var _ms  = (options.timeout === undefined) ? moca.$t.uploadTimeout : options.timeout;
	    var _abt = moca.$t._abortCtl(_ms);

	    if (showProg) moca.$t.showProgress(options.progressMsg, options.progressDelay, _ms);

	    /* 업로드는 multipart 라 브라우저가 Content-Type(boundary 포함)을 직접 정해야 한다 —
	       Content-Type 은 지정하지 않고 CSRF 헤더만 얹는다(§67).
	       ★ multipart 는 교차 출처에서 사전요청 없이 보낼 수 있는 형식이라 CSRF 표면이 가장 넓다. */
	    moca.$t._fetchCsrf(url, function () {
	        return {
	            method: 'POST',
	            headers: moca.$g.csrfHeaders(),
	            body: formData,
	            signal: _abt ? _abt.ctl.signal : undefined
	        };
	    })
	    .then(function(response) {
	        if (response.status === 401) { moca.$t._authFail(); throw { message: 'AUTH_REQUIRED', handled: true }; }   // §67
	        if (response.status === 403) { moca.$t._csrfFail(); throw { message: 'CSRF_INVALID', handled: true }; }
	        if (!response.ok) throw { message: 'HTTP ' + response.status };
	        return response.json();
	    })
	    .then(function(res) {
	        if (_abt) _abt.clear();
	        try {
	            callback(res);
	        } finally {
	            if (showProg) moca.$t.hideProgress();
	        }
	    })
	    .catch(function(err) {
	        if (_abt) _abt.clear();
	        if (showProg) moca.$t.hideProgress();
	        err = moca.$t._timeoutErr(_abt, err);
	        console.error('[moca.$t.upload]', err && err.message ? err.message : '파일 업로드 오류', err);
	    });
	},

	getResList: function(_response, _list, _status) {
	    var res;
	    if (typeof _response == 'string') {
	        res = JSON.parse(_response);
	    } else {
	        res = _response;
	    }
	    if (_status == null) {
	        _status = "";
	    }
	    var listNames = _list.split(",");
	    var result = {};
	    for (var i = 0; i < listNames.length; i++) {
	        var keyName = listNames[i].trim();
	        var resKey = "list" + (i + 1);
	        var data = res[resKey];
	        if (data != null) {
	            var str = JSON.stringify(data);
	            str = str.replace(
	                /\{\"/g,
	                '{"_system":{"status":"' + _status + '","expand":"true"},"'
	            );
	            result[keyName] = JSON.parse(str);
	        } else {
	            result[keyName] = null;
	        }
	    }
		if(!result){
			result = [];
		}
	    return result;
	},

	getResOne: function(_response, _key) {
	    var res = (typeof _response == 'string') ? JSON.parse(_response) : _response;
	    var key = _key || 'data1';
	    return res[key] || null;
	},

};

/* 통신 싱글톤도 $g 와 동일하게 moca 네임스페이스로만 노출 — 'tran' 이름은 프로젝트 몫(§42).
 * (프로젝트 위임 예: /system/demo/js/com.js 의 var tran = Object.create(moca.$t)) */
window.moca.$t = $t;


/*
 * MOCA Component 베이스 클래스
 * --------------------------------------------------------------------------
 * 모든 UI 컴포넌트(class) 의 상위. 인스턴스는 DOM 엘리먼트(this.el)를 "보유"하고,
 * 상태(list/ori_list 등)와 메서드는 인스턴스에 둔다. (인스턴스 ↔ 엘리먼트 분리)
 *
 * - el._comp           : DOM → 인스턴스 역참조  ($p.get(id) 가 인스턴스를 반환)
 * - Component.registry : el → 인스턴스 WeakMap (GC 안전)
 * - DOM 위임 메서드     : 기존 메서드 본문이 this.querySelector / grd.getAttribute 처럼
 *                        "this 가 엘리먼트"라고 가정하고 작성되어 있으므로, 인스턴스가
 *                        같은 메서드명을 위임 호출로 제공해 본문을 그대로 보존한다.
 */
class Component {
	constructor(el) {
		this.el = el;
		this.id = el.id;
		/* 선언적 readonly — "화면 HTML 에 data-m-readonly='true' 라고 직접 쓴 필드인가"를
		   생성시점에 1회 스냅샷한다. 대부분의 컴포넌트 setReadOnly 는 런타임 잠금상태를
		   같은 data-m-readonly 속성에 덮어써서 선언값을 지운다 — 따라서 속성을 나중에 읽으면
		   "폼이 잠근 필드"와 "원래부터 잠금인 필드"를 구분할 수 없다.
		   form 일괄토글(§15)이 영구잠금 필드를 가려낼 때 이 스냅샷을 본다. */
		this._declaredReadonly = (el.getAttribute('data-m-readonly') === 'true');
		el._comp = this;                 // 엘리먼트 → 인스턴스 역참조
		Component.registry.set(el, this);
		/* 표준 클래스 부여(§25-2) — 타입이 정해지면 따라오는 정체성 클래스(moca_selectbox 등)를
		   엔진이 붙인다. 화면이 class 를 적는 것은 선택 토큰(tar/fl 등 프로젝트 유틸리티)뿐이다. */
		Component._applyClasses(el, new.target);
		/* 입력칸 폭(data-m-width) — 입력형 컴포넌트(static fieldWidth)만. 그리드 컬럼·레이아웃 루트·pptviewer 의
		   같은 이름 속성은 뜻이 달라 각자 읽는다. 하위 클래스가 그리기 전에 적용한다(종전 인라인 style 과 같은 시점) */
		if (new.target && new.target.fieldWidth) Component._applyFieldWidth(el);
	}

	/* ---- DOM 위임 (메서드 본문의 this.xxx / grd.xxx 호출을 그대로 살린다) ---- */
	getAttribute(n)          { return this.el.getAttribute(n); }
	getAttributeNames()      { return this.el.getAttributeNames(); }
	setAttribute(n, v)       { return this.el.setAttribute(n, v); }
	removeAttribute(n)       { return this.el.removeAttribute(n); }
	hasAttribute(n)          { return this.el.hasAttribute(n); }
	querySelector(s)         { return this.el.querySelector(s); }
	querySelectorAll(s)      { return this.el.querySelectorAll(s); }
	closest(s)               { return this.el.closest(s); }
	contains(n)              { return this.el.contains(n); }
	matches(s)               { return this.el.matches(s); }
	addEventListener(...a)   { return this.el.addEventListener(...a); }
	removeEventListener(...a){ return this.el.removeEventListener(...a); }
	dispatchEvent(e)         { return this.el.dispatchEvent(e); }
}

Component.registry = new WeakMap();

/*
 * 입력칸 폭 — data-m-width (2026-10-02 신설).
 *
 * 입력형 컴포넌트(input·selectbox·inputPop·inputCalendar·inputMultiCalendar·combobox)의 기본 폭은 140px
 * (토큰 --m-field-width)이다. 폭을 바꾸는 것도 다른 기본값처럼 **전용 속성**이 맡는다 — 종전에는 화면이
 * style="width:…" 를 직접 적었고, 「줄의 남은 폭을 채운다」를 말할 방법이 없어 style="width:auto; flex:1" 같은
 * 즉석 처방이 생겼다(test10, AI 가 만든 화면). 이제 page-lint 가 입력형 컴포넌트의 인라인 width 를 막는다.
 *
 *   "fill"          줄의 남은 폭을 채운다(flex 줄이면 나머지를, 칸 안이면 칸 폭 전부)
 *   "200px"·"100%"  그 폭. 숫자만 주면 px. "auto" 도 된다(칸 폭에 맞춤)
 * 높이는 바꾸지 않는다(--m-field-height 표준).
 */
Component._applyFieldWidth = function (el) {
	var w = el.getAttribute('data-m-width');
	if (w == null) return;
	w = String(w).trim();
	if (!w) return;
	if (w === 'fill') {
		el.style.width = 'auto';
		el.style.flex = '1 1 0';
		el.style.minWidth = '0';
		return;
	}
	if (/^\d+(\.\d+)?$/.test(w)) w += 'px';
	el.style.width = w;
};

/*
 * 표준 클래스 부여(§25-2) — 컴포넌트의 class 를 세 갈래로 나눠 다룬다.
 *
 *  ① 정체성 토큰(static identityClass) : 타입이 정해지면 따라오는 값(moca_selectbox·moca_grid fauto…).
 *     스타일 규칙이 '.moca_selectbox select' 처럼 클래스를 요구하므로 빠지면 테마가 통째로 안 먹는다.
 *     화면이 class 에 무엇을 썼든 **항상** 붙인다.
 *  ② 변형 토큰(static variantClass)    : 엔진이 정의한 몇 갈래 중 화면이 **속성으로** 고르는 것.
 *  ③ 프로젝트 유틸리티(tar·fl·td_w30…) : 엔진이 관여하지 않는다. 화면이 class 에 적는 건 이것뿐이다.
 *
 * ★ "화면이 class 를 하나라도 쓰면 기본 토큰을 안 붙인다"는 규칙은 두지 않는다.
 *   그런 조건은 화면을 쓰는 사람이 알 길이 없어서, 색 하나 바꾸려고 class 를 준 그리드가
 *   남은 높이 채우기(fauto)를 조용히 잃는 사고가 난다. 기본값을 끄는 것은 class 유무가 아니라
 *   전용 속성이 맡는다(그리드: data-m-toolbar / data-m-fill).
 *   같은 이유로 종전 Grid._applyDefaultAttrs 의 전부-아니면-전무 병합도 없앴다 —
 *   class="fauto" 만 적은 화면이 정체성 토큰까지 잃어 그리드 높이가 0 이 되던 구멍이었다.
 *
 * 레이아웃 pane 클래스(moca_layout_*)는 layout 이 자식보다 먼저 초기화되며 붙여둔 것이므로
 * "화면이 직접 쓴 토큰"으로 보지 않는다.
 *
 * 판정 결과(화면이 클래스를 직접 골랐는가)는 el._mClassAuthored 에 남긴다 — 구 화면 호환
 * 판정(그리드 툴바 §25-1)이 이 값을 본다.
 */
Component._applyClasses = function (el, Cls) {
	if (!el || !Cls) return;
	var _ident = Cls.identityClass || '';

	var _identSet = {};
	String(_ident).trim().split(/\s+/).forEach(function (t) { if (t) _identSet[t] = 1; });

	/* 화면이 직접 쓴 토큰 — 정체성 토큰과 pane 클래스는 제외하고 센다(정체성 부여 **전에** 판정) */
	var _tokens = (el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean);
	var _authored = _tokens.filter(function (t) {
		return t.indexOf('moca_layout_') !== 0 && !_identSet[t];
	});
	el._mClassAuthored = (_authored.length > 0);

	/* 정체성 — 무조건 */
	for (var _t in _identSet) el.classList.add(_t);


	/* 변형 토큰(static variantClass) — 엔진이 정의한 몇 갈래 중 화면이 속성으로 고르는 것.
	   화면은 class 대신 속성을 쓰고, CSS 가 요구하는 클래스는 엔진이 붙인다
	   (data-m-toolbarfold 가 fold 클래스를 붙이는 것과 같은 방식).
	   속성으로 두면 값이 카탈로그에 실리고 오타를 잡아줄 수 있다 — class 는 틀려도 아무도 안 알려준다.
	   구 화면이 클래스를 직접 쓴 경우도 CSS 는 그대로 걸리므로 계속 동작한다. */
	var _var = Cls.variantClass;
	if (_var && _var.attr && _var.map) {
		var _v = (el.getAttribute(_var.attr) || '').trim();
		/* 맵 값은 클래스 여럿일 수 있다(view = 'moca_table_form moca_table_view' — 상세폼 규칙을 그대로 물려받고 한 겹 더). classList.add('a b') 는 예외라 나눠 붙인다 */
		var _clsOf = function (k) { return String(_var.map[k] || '').trim().split(/\s+/).filter(Boolean); };
		if (_v && _var.map[_v]) _clsOf(_v).forEach(function (c) { el.classList.add(c); });
		else if (_v) {
			console.warn('[moca] ' + (el.id || '(id 없음)') + ' — ' + _var.attr + '="' + _v
				+ '" 는 알 수 없는 값입니다. 가능한 값: ' + Object.keys(_var.map).join(' / '));
		}
		/* 속성이 없을 때 — 컴포넌트가 추론 규칙(static variantClass.infer)을 두었으면 그것으로 정한다.
		   ★ 화면이 변형 클래스를 직접 적어 뒀으면 건드리지 않는다 — classList.add 는 반대편을 지우지 않아,
		     class="moca_table_search" 인 구 화면에 form 이 덧붙으면 두 규칙이 경합한다.
		   ★ 추론한 값은 속성으로 되써 둔다 — DevTools 에서 「무엇으로 판정됐나」가 보여야 한다.
		     조용한 추론이 또 하나의 보이지 않는 동작이 되면, 그게 바로 이 장치를 만든 사고와 같은 종류다. */
		else if (typeof _var.infer === 'function') {
			var _hasVariantCls = Object.keys(_var.map).some(function (k) { return _clsOf(k).every(function (x) { return el.classList.contains(x); }); });
			if (!_hasVariantCls) {
				var _inf = _var.infer(el);
				if (_inf && _var.map[_inf]) {
					_clsOf(_inf).forEach(function (x) { el.classList.add(x); });
					el.setAttribute(_var.attr, _inf);
				}
			}
		}
	}
};

/*
 * 엘리먼트-측 forwarder facade 생성기.
 * 레거시 인라인 핸들러(예: onclick="mainGrid.pagingNext(this)")는 window[id](=엘리먼트)에
 * 컴포넌트 메서드가 있다고 가정한다. 인스턴스 분리 후에도 이를 깨지 않기 위해, 엘리먼트의
 * 프로토타입을 "공유 facade"(전 인스턴스가 단 1벌 공유)로 교체해 호출을 el._comp(인스턴스)로
 * 위임한다. → 핸들러 문자열을 한 줄도 고치지 않아도 된다.
 *
 * 공유 1벌이므로 기존의 "인스턴스마다 메서드 전체 복사" 문제는 발생하지 않는다.
 */
Component.buildElementFacade = function (ComponentClass) {
	const facade = Object.create(HTMLDivElement.prototype);   // 네이티브 DOM 메서드 보존
	const proto = ComponentClass.prototype;
	for (const name of Object.getOwnPropertyNames(proto)) {
		if (name === 'constructor') continue;
		if (typeof proto[name] !== 'function') continue;
		facade[name] = function (...args) { return this._comp[name](...args); };
	}
	return facade;
};

/*
 * 컴포넌트 타입 레지스트리 — frame._initComponents 지연 로딩의 기반.
 * 각 컴포넌트 파일 말미에서 Component.register('grid', Grid) 처럼 자기등록한다.
 * frame 은 클래스 식별자(Grid/Form/…)를 직접 참조하지 않고 이 레지스트리만 조회하므로,
 * 컴포넌트 스크립트를 index.html 에서 빼고 화면 로드 시점에 동적 로드할 수 있다.
 * (같은 클래스를 여러 타입명으로 등록 가능 — inputCalendar/inputMultiCalendar)
 */
Component.types = {};
Component.register = function (type, ComponentClass) {
	Component.types[type] = ComponentClass;
};

/*
 * 값이 바뀐 컴포넌트를 부모로 선언한 연동 Selectbox/Combobox를 갱신한다.
 * 부모 타입을 Selectbox로 제한하지 않고 getValue()를 제공하는 Radio/Combobox까지 허용한다.
 * 내부 배관이므로 화면 공개 API나 카탈로그에는 노출하지 않는다.
 */
Component._refreshSelectboxChildren = function (parent, visited) {
	var parentEl = parent && parent.el ? parent.el : parent;
	if (!parentEl) return;
	var checked = visited || new Set();
	if (checked.has(parentEl)) return;
	checked.add(parentEl);

	var scopeId = parentEl.getAttribute('data-m-scopeid');
	var scope = scopeId ? mocaTop[scopeId] : null;
	if (!scope || typeof scope.findAllAttr !== 'function') return;
	var children = scope.findAllAttr('data-m-parentcomp', parentEl.id) || [];
	for (var i = 0; i < children.length; i++) {
		var childComp = children[i]._comp;
		if (childComp && typeof childComp._applyParentFilter === 'function') {
			childComp._applyParentFilter(true, checked);
		}
	}
};



const frame = {
	callbacks : {},

	/* 컴포넌트 타입 → 스크립트 파일 (지연 로딩용).
	   클래스는 각 파일 말미의 Component.register(type, Class) 로 Component.types 에 등록되며,
	   frame 은 클래스 식별자를 직접 참조하지 않는다 — index.html 에 없는 스크립트는
	   그 타입을 쓰는 화면이 처음 로드될 때 여기 매핑으로 동적 로드된다. */
	_componentSrc : {
		grid              : 'grid.js',
		form              : 'form.js',
		layout            : ['floatingButton.js', 'layout.js'],      // 골격 미리보기 FAB 를 floatingButton 으로 생성 (런타임 의존)
		input             : 'input.js',
		inputPop          : ['popup.js', 'inputPop.js'],              // openPop 이 popup.open 위임 (런타임 의존)
		checkboxGroup     : 'checkbox.js',
		radio             : 'radio.js',
		selectbox             : 'selectbox.js',
		combobox          : 'combobox.js',
		inputCalendar     : ['date.js', 'inputCalendar.js'],          // inputCalendar 는 dateLib(date.js) 런타임 의존
		inputMultiCalendar: ['date.js', 'inputCalendar.js'],
		calendar          : ['date.js', 'calendar.js'],               // 붙박이 달력도 dateLib(매트릭스·일자범위) 런타임 의존
		textarea          : 'textarea.js',
		textviewer        : 'textviewer.js',          // 텍스트·XML 뷰어 — 써드파티 의존 없음(엔진 코어)
		// ── 써드파티 솔루션 래퍼(플러그인)는 js/ 가 아니라 plugins/ 에 둔다 ──
		// 로드 순서: 벤더 본체(vendorHome) → (의존 훅) → 플러그인 래퍼(mocaHome/plugins).
		// 벤더(ckeditor.js) → 다크테마 훅 소유(textarea.js §31) → 컴포넌트 본체 순으로 로드.
		// (화면이 CKEDITOR 를 직접 참조하지 않고 컴포넌트만 쓸 때 벤더가 안 실리는 문제 방지)
		ckeditor          : [mconfig.vendorHome + '/ckeditor_4.22.1_standard/ckeditor/ckeditor.js', 'textarea.js', mconfig.mocaHome + '/plugins/ckeditor.js'],
		// 벤더(echarts.min.js) → 컴포넌트 본체 순으로 로드 (ckeditor 와 동일 방침 —
		// 화면이 echarts 전역을 직접 참조하지 않고 컴포넌트만 쓸 때 벤더가 안 실리는 문제 방지)
		echart            : [mconfig.vendorHome + '/echarts/echarts.min.js', mconfig.mocaHome + '/plugins/echart.js'],
		// 벤더(swiper 번들) → dateLib(달력 매트릭스) → MocaSwiper 래퍼 → 컴포넌트 본체 순으로 로드
		scheduleCalendar  : [mconfig.vendorHome + '/swiper_11.0.6/swiper-bundle.js', 'date.js', mconfig.mocaHome + '/plugins/swiper.js', mconfig.mocaHome + '/plugins/scheduleCalendar.js'],
		// ⚠ pdfviewer 만 벤더를 여기 적지 않는다 — PDF.js 6 은 ESM(.mjs) 전용이라 _loadScript 의
		// classic <script> 로는 실을 수 없다(import 문에서 SyntaxError). 래퍼가 첫 문서를 열 때
		// 동적 import() 로 가져온다(1.7MB 벤더를 선언만 한 화면에서는 아예 안 받는 이득도 있다).
		pdfviewer         : mconfig.mocaHome + '/plugins/pdfviewer.js',
		// 벤더(viewer.min.js UMD) → 컴포넌트 본체 순 — ckeditor·echart 와 같은 표준 순서
		imageviewer       : [mconfig.vendorHome + '/viewerjs_1.12.0/viewer.min.js', mconfig.mocaHome + '/plugins/imageviewer.js'],
		// 그리드(내부에서 new Grid) → 벤더(SheetJS) → 컴포넌트 본체 순. 파싱만 벤더가 하고 표는 MOCA 그리드가 그린다
		excelviewer       : ['viewgrid.js', mconfig.vendorHome + '/sheetjs_0.20.3/xlsx.full.min.js', mconfig.mocaHome + '/plugins/excelviewer.js'], // 뷰어 전용 경량 그리드(§81-1) — 업무용 grid.js 를 단품에 싣지 않는다
		// JSZip → docx-preview → 컴포넌트 본체. docx-preview 의 UMD 가 **전역 JSZip 을 요구**하므로 순서가 강제된다
		docviewer         : [mconfig.vendorHome + '/jszip_3.10.1/jszip.min.js', mconfig.vendorHome + '/docx-preview_0.4.0/docx-preview.js', mconfig.mocaHome + '/plugins/docviewer.js'],
		// 벤더(pptx-preview UMD — JSZip·echarts 를 자체 번들) → 컴포넌트 본체
		pptviewer         : [mconfig.vendorHome + '/pptx-preview_1.0.7/pptx-preview.umd.js', mconfig.mocaHome + '/plugins/pptviewer.js'],
		// JSZip → 컴포넌트 본체. 구형 .hwp 를 만났을 때만 래퍼가 hwp.js 번들을 추가로 지연 로드한다(§78)
		hwpviewer         : [mconfig.vendorHome + '/jszip_3.10.1/jszip.min.js', mconfig.mocaHome + '/plugins/hwpviewer.js'],
		zipviewer         : [mconfig.vendorHome + '/jszip_3.10.1/jszip.min.js', mconfig.mocaHome + '/plugins/zipviewer.js', 'popup.js'], // 항목 미리보기가 openFileViewer(popup) 를 부른다

		// 데이터셋 어댑터 — 코어가 아니다(쓰는 화면이 있을 때만 로드). 그리드의 list·상태를 그대로 가리킨다
		dataset           : mconfig.mocaHome + '/plugins/dataset.js',
		// 선언형 트랜잭션 — 코어가 아니다(쓰는 화면이 있을 때만 로드). 통신은 moca.$t.exe 에 위임한다
		transaction       : mconfig.mocaHome + '/plugins/transaction.js',
		treeview          : 'treeview.js',
		virtualTree       : 'virtualTree.js',
		fileupload        : ['grid.js', 'popup.js', 'fileupload.js'], // 내부에서 new Grid + popup 사용 (런타임 의존)
		tab               : 'tab.js',
		mdi               : 'mdi.js',
		widget            : 'widget.js',
		buttonGroup       : ['floatingButton.js', 'buttonGroup.js'], // 모바일 신규 FAB 를 floatingButton 으로 생성 (런타임 의존)
		floatingButton    : 'floatingButton.js',
		slider            : 'slider.js',
		toggle            : 'toggle.js',
		output            : 'output.js',                // 보기 전용 값(구 <span data-m-ref>, 2026-09-26)
	},
	/* 화면 스크립트가 쓰는 vendor 전역 식별자 → 스크립트 파일(들).
	   화면 스크립트 텍스트에 식별자가 등장하는데 전역에 아직 없으면, 스크립트 실행 전에 로드한다.
	   CKEDITOR 는 textarea.js 를 함께 로드 — 다크테마 instanceReady 훅(§31)이 거기 있다. */
	_vendorSrc : {
		CKEDITOR : [mconfig.vendorHome + '/ckeditor_4.22.1_standard/ckeditor/ckeditor.js', 'textarea.js'],
		echarts  : [mconfig.vendorHome + '/echarts/echarts.min.js'],
		popup    : ['popup.js'],   // 엔진 내부/레거시 경로가 popup 전역을 직접 참조하는 경우 (화면은 $p.openPop 사용 — 아래 openPop 스캔이 담당). const 전역이라 window 체크는 항상 미존재 — 중복은 _loadScript 캐시가 차단
		dateLib  : ['date.js'],    // 화면이 dateLib(달력 매트릭스 등)을 직접 쓰는 경우. const 전역 — popup 과 동일하게 캐시가 중복 차단
		decLib   : ['decimal.js'], // 위와 같은 이유(표준 표기는 moca.$g.dec — 그쪽은 _ensureVendors 토큰 스캔이 잡는다)
		MocaSwiper : [mconfig.vendorHome + '/swiper_11.0.6/swiper-bundle.js', mconfig.mocaHome + '/plugins/swiper.js'],   // swiper 래퍼(무한 회전 스와이프) — 번들 → 래퍼 순
		Viewer   : [mconfig.vendorHome + '/viewerjs_1.12.0/viewer.min.js'],   // 화면이 Viewer 전역을 직접 쓰는 경우(컴포넌트만 쓰면 _componentSrc 가 담당)
		XLSX     : [mconfig.vendorHome + '/sheetjs_0.20.3/xlsx.full.min.js'], // 화면이 SheetJS 로 직접 읽고/쓸 때(예: 화면 데이터를 xlsx 로 저장)
		/* util.js 의 화면용 공개 API(드래그&드롭 업로드 — POP_FILEUPLOAD 가 쓴다).
		   util.js 는 부트 prefetch 대상이라 **그것을 하는 프로젝트에서만** 전역이 생겼다:
		   demo 는 Google SDK 부팅 때문에 index.html 이 미리 실었지만 erp 는 실을 이유가 없어
		   안 실었고, 그 결과 같은 POP_FILEUPLOAD 가 erp 에서만 ReferenceError 로 죽었다(2026-08-03).
		   화면이 쓰는 엔진 API 의 로드 책임은 프로젝트 index.html 이 아니라 여기(지연로딩)에 있다. */
		setDragAndDrop : ['util.js'],
	},
	_scriptLoading : {},

	/* 스크립트 1개 동적 로드 — Promise 캐시로 중복 로드 방지
	   (같은 파일 2회 로드 시 class 재선언 SyntaxError 가 나므로 필수)
	   file 에 '/' 가 없으면 moca 컴포넌트 파일명, 있으면 이미 완성된 경로(vendor) */
	_loadScript(file) {
		if (!frame._scriptLoading[file]) {
			frame._scriptLoading[file] = new Promise(function (resolve, reject) {
				var s = document.createElement('script');
				s.src = (file.indexOf('/') === -1) ? mconfig.mocaHome + '/js/' + file : file;
				s.onload = resolve;
				s.onerror = function () { reject(new Error('[frame] 스크립트 로드 실패: ' + file)); };
				document.head.appendChild(s);
			});
		}
		return frame._scriptLoading[file];
	},

	/* 파일 배열을 앞에서부터 순서대로 로드 — 의존 파일(date.js/popup.js/grid.js 등)이
	   본체보다 먼저 실행됨을 보장한다. 이미 로드된 파일은 _loadScript 캐시가 즉시 resolve.
	   서로 다른 배열이 같은 파일을 품어도 캐시(동일 Promise) 공유로 1회만 로드된다. */
	_loadScripts(files) {
		return files.reduce(function (p, f) {
			return p.then(function () { return frame._loadScript(f); });
		}, Promise.resolve());
	},

	/* 화면 스크립트 실행 직전, 스크립트 본문을 스캔해 필요한 vendor 전역을 로드 */
	async _ensureVendors(scripts) {
		var text = '';
		scripts.forEach(function (s) { text += s.text; });
		var chains = [];
		Object.keys(frame._vendorSrc).forEach(function (g) {
			if (!window[g] && new RegExp('\\b' + g + '\\b').test(text)) {
				chains.push(frame._loadScripts(frame._vendorSrc[g]));
			}
		});
		/* $p.openPop 으로 팝업을 여는 화면 — 'popup' 토큰이 본문에 없으므로 위 스캔에 안 걸린다.
		   (팝업 전역을 화면에서 안 쓰게 만든 대가로 필요한 스캔. inputPop/fileupload 컴포넌트를
		    쓰는 화면은 _componentSrc 가 이미 popup.js 를 싣는다) */
		if (/\.openPop\s*\(/.test(text)) chains.push(frame._loadScripts(['popup.js']));
		/* $p.openWin(브라우저 창 팝업) — 위와 같은 이유로 토큰 스캔이 필요하다 */
		if (/\.openWin\s*\(/.test(text)) chains.push(frame._loadScripts(['winpop.js']));
		/* moca.$g.date(날짜 유틸 표준 표기) — window 전역이 아니라 위 스캔에 안 걸린다. 미주입이면 date.js 로드 */
		if (!moca.$g.date && /\$g\s*\.\s*date\b/.test(text)) chains.push(frame._loadScripts(['date.js']));
		/* moca.$g.dec(정밀 10진 연산) — 같은 이유로 토큰 스캔 */
		if (!moca.$g.dec && /\$g\s*\.\s*dec\b/.test(text)) chains.push(frame._loadScripts(['decimal.js']));
		if (chains.length) {
			await Promise.all(chains);
			/* 날짜 유틸이 실린 화면은 서버시간 동기화까지 마치고 진입한다 — getToday() 는 서버 기준이 기본이라
			   화면 onpageload 의 첫 호출이 PC 시계로 폴백하면 안 된다(ready 는 2초 타임아웃·실패해도 진행). */
			if (moca.$g.date) await moca.$g.date.ready();
			// CKEditor 지연 로드 시 다크테마 훅(textarea.js §31) 즉시 설치 — 훅 내부 가드로 멱등
			if (window.mocaHookCkeReady) window.mocaHookCkeReady();
		}
	},

	/* container 안에서 쓰인 컴포넌트 타입 중 미등록(스크립트 미로드) 타입을 모아 일괄 로드.
	   로드 완료 후 _initComponents 가 기존과 동일하게 문서순서(부모→자식)로 동기 초기화한다. */
	async _ensureComponents(container) {
		var chains = [];
		var seen = new Set();
		container.querySelectorAll('div[data-m-type], div[data-m-layout]').forEach(function (el) {
			var type = el.getAttribute('data-m-type');
			if (!type && el.hasAttribute('data-m-layout')) type = 'layout';
			if (!type || type === 'frame') return;
			var types = [type];
			/* 그리드 커스텀 툴바 아이템(grid.js §29) — 렌더 시 생성되는 MOCA 컴포넌트 타입 선로드.
			   툴바 호스트 div 는 _renderGrid 가 만들므로 이 스캔 시점엔 존재하지 않음 → 그리드 속성으로 판별 */
			if (type === 'grid') {
				el.getAttributeNames().forEach(function (a) {
					if (a.indexOf('data-m-toolbarbtnpc') > -1 || a.indexOf('data-m-toolbarbtnmobile') > -1) return;
					if (a.indexOf('data-m-toolbarcheckbox') > -1)  types.push('checkboxGroup');
					else if (a.indexOf('data-m-toolbarinput') > -1) types.push('input');
					else if (a.indexOf('data-m-toolbarselectbox') > -1) types.push('selectbox');
					else if (a.indexOf('data-m-toolbarradio') > -1) types.push('radio');
				});
				/* 그리드 셀타입 → 의존 스크립트 선로드 — 폼에 해당 컴포넌트가 없는 화면이면 미로드 상태라
				   inputCalendar 셀은 달력 엔진(mocaCalendar), inputPop 셀 화면 콜백은 popup.open 이 없다 */
				if (el.querySelector('td[data-m-celltype="inputCalendar"]')) types.push('inputCalendar');
				if (el.querySelector('td[data-m-celltype="inputPop"]'))      types.push('inputPop');
			}
			types.forEach(function (t) {
				if (Component.types[t] || seen.has(t)) return;
				seen.add(t);
				var src = frame._componentSrc[t];
				if (src) chains.push(frame._loadScripts(Array.isArray(src) ? src : [src]));
			});
		});
		if (chains.length) await Promise.all(chains);
	},

	async _initComponents(container) {
		await frame._ensureComponents(container);
		let pscopeId = container.getAttribute('data-m-scopeId')
		// 자식 frame.load 는 Promise 를 모아 마지막에 일괄 대기 —
		// forEach(async) 는 반환 Promise 를 버려 부모 frame.load 가 자식 로드 완료 전에
		// onpageload 를 발화하는 문제가 있었다. (일반 컴포넌트는 기존대로 문서순서 동기 초기화)
		const loads = [];
		/* ★ 표준 버튼 — <button data-m-type="button"> 에 정체성 클래스 moca_btn 을 엔진이 붙인다(2026-09-23 지시).
		   크기(높이 28px·패딩·글자 12px·줄바꿈 없음)는 moca.css 의 .moca_btn 이 준다. 종전에는 크기가 .bd_modal_btns button 에만 있어
		   폼 칸에 단독으로 둔 버튼이 색만 입은 채 찌그러졌다 — 화면이 크기용 class 를 적지 않는다(정체성 class 는 엔진 몫, moca-rules §4). */
		container.querySelectorAll('button[data-m-type="button"]').forEach((b) => { b.classList.add('moca_btn'); });
		container.querySelectorAll('div[data-m-type], div[data-m-layout]').forEach((el) => {
			var type = el.getAttribute('data-m-type');
			// data-m-type="layout" 명시가 표준. data-m-layout 만 있는 태그도 layout 으로 취급(하위호환)
			if (!type && el.hasAttribute('data-m-layout')) type = 'layout';
			if (type === 'frame') {
				// 실패한 자식은 로그만 남기고 격리 — 부모 onpageload 발화는 막지 않는다
				loads.push(frame.load(el, el.getAttribute("data-m-src")).catch(function(e){
					console.error('[frame.load] child frame load failed:', el.getAttribute("data-m-src"), e);
				}));
				return;
			}
			el.setAttribute("data-m-scopeId", pscopeId);
			var Cls = Component.types[type];
			if (Cls) new Cls(el);
		});
		if (loads.length) await Promise.all(loads);
	},

	/* frame 엘리먼트의 스코프 접근 API — 화면은 `el.scope` 속성을 직접 읽지 않고 `el.getScope()` 를 쓴다.
	   (화면 코드는 API 로만 접근하고, 내부 속성 직접 접근은 엔진 안에서만 한다는 원칙)
	   아직 화면이 로드되지 않았거나 스코프가 없는 프레임(루트 #wrap 등)이면 null. */
	_installFrameApi(el) {
		if (typeof el.getScope === 'function') return;
		el.getScope = function () {
			return this.scope || mocaTop[this.getAttribute('data-m-scopeId')] || null;
		};
	},

	/* 스코프 헬퍼 설치 — 화면 스코프(frame.load)와 루트 셸 스코프(_ensureRootScope)가 공유하는 단일 구현부(§8-7).
	   전부 this(스코프 객체)·인자(el) 기준이라 load 지역변수에 의존하지 않는다. 사본을 만들지 말 것 — 갈라지면 §8 규약이 깨진다. */
	_installScopeHelpers(_scope, el) {
		// 스코프 직속 id 레지스트리 — get() fast-path 용.
		// 순수 프로퍼티 읽기 경로를 만들어 DevTools eager evaluation 을 통과시킨다(콘솔에서 m$N.get('id'). 자동완성).
		// 로드 시점에 존재하는 이 frame 직속 id 만 등록(내부 B-frame 자식 제외). 동적 생성분은 기존 폴백이 처리.
		_scope["_reg"] = {};
		el.querySelectorAll('[id]').forEach(function(n){
			const nearestFrame = n.closest('div[data-m-type="frame"]');
			const isOwn = nearestFrame === el ||
				(n.matches('div[data-m-type="frame"]') && n.parentElement?.closest('div[data-m-type="frame"]') === el);
			if (!isOwn) return;
			// 중복 id 는 null 등록 → fast-path 를 건너뛰고 기존 폴백의 중복 경고가 그대로 동작
			_scope._reg[n.id] = (n.id in _scope._reg) ? null : n;
		});
		_scope["get"] = function(_id){
			// fast-path: 쓰기 없는 순수 조회 → eager evaluation 통과. stale(교체/제거된 엘리먼트)이면 폴백으로.
			const hit = this._reg && this._reg[_id];
			if (hit && hit.isConnected && this.frame.contains(hit)) return hit._comp || hit;

			const mainWrap = this.frame;
			const allP2 = mainWrap.querySelectorAll(`#${_id}`);
			const targets = Array.from(allP2).filter(p2 => {
				const nearestFrame = p2.closest('div[data-m-type="frame"]');

				// mainWrap 직속 영역에 있는 요소
				if (nearestFrame === mainWrap) return true;

				// B-frame 자기 자신은 허용
				if (
					p2.matches('div[data-m-type="frame"]') &&
					p2.parentElement?.closest('div[data-m-type="frame"]') === mainWrap
				) {
					return true;
				}

				// B-frame 내부 자식은 제외
						return false;
				
				
			});
			if (targets && targets.length > 1) {
				console.warn(`중복된 아이디 입니다 : ${_id}`);
			}
			

			const _el = targets[0];
			return _el ? (_el._comp || _el) : _el;   // 컴포넌트 인스턴스가 있으면 인스턴스, 없으면 엘리먼트
		};
		//해당scope안에서만 querySelectorAll하는데 attribute와value 로만 찾기, _idx가 있으면 찾은배열에서 해당번째node만 리턴함!
		_scope["findAllAttr"] = function(key,value,_idx){
			const mainWrap = this.frame; 
			const allP2 = mainWrap.querySelectorAll(`[${key}="${value}"]`);
			const targets = Array.from(allP2).filter(p2 => {
			    return p2.closest('div[data-m-type="frame"]') === mainWrap; 
			});
			if (arguments.length > 2) {
				if(targets && targets.length > _idx){
					return targets[_idx];
				}
			}
			return targets;
		};		
		//해당scope안에서만 querySelectorAll
		_scope["findAll"] = function(_pattern){
			const mainWrap = this.frame; 
			const allP2 = mainWrap.querySelectorAll(_pattern);
			const targets = Array.from(allP2).filter(p2 => {
			    return p2.closest('div[data-m-type="frame"]') === mainWrap; 
			});
			return targets;
		};		
		_scope["getParent"] = function(){
			return moca.$g.getParentFrame(this.frame);
		};
		/* 이 화면을 열 때 넘어온 파라미터 — 여는 방식과 무관하게 같은 통로(frame.load 3번째 인자)다.
		   탭 openTab(url,param) → 메뉴정보 / 팝업 popup.open({data}) → data / 일반 frame.load → 넘긴 값.
		   화면은 "내가 팝업인지 탭인지" 몰라도 되고, 전역(popup.current 등)을 볼 이유도 없다.
		   없으면 {} — $p.getParameter().키 를 널체크 없이 쓰게 함(진위검사는 _scope.parameter 원본을 볼 것). */
		_scope["getParameter"] = function(){
			return this.parameter || {};
		};
		/* 이 화면을 닫는다 — 인자가 있으면 확정(연 쪽 callback 발화), 없으면 취소.
		   "닫는 방법"은 화면을 연 컨테이너가 frame._closeSelf 로 심어둔다(팝업=popup.open, 탭=mdi.openTab).
		   그래서 core 는 popup.js/mdi.js 를 몰라도 되고(지연로딩 역방향 의존 회피),
		   화면도 자기가 팝업인지 탭인지 몰라도 된다 — getParameter 와 같은 방침. */
		_scope["close"] = function(result){
			var _closeSelf = this.frame._closeSelf;
			if (typeof _closeSelf === 'function') return _closeSelf(result);
			console.warn('[moca] $p.close(): 닫을 수 있는 컨테이너(팝업/탭) 안의 화면이 아닙니다 — ' + this.scopeId);
		};
		/* 레이어 팝업 열기 — 여는 스코프(this)를 popup 에 명시적으로 넘긴다.
		   화면이 전역 popup.open 을 직접 부르지 않게 하는 것이 목적(팝업 소유권을 스코프가 갖는다). */
		_scope["openPop"] = function(option){
			if (typeof popup === 'undefined') {
				console.warn('[moca] $p.openPop(): popup.js 미로드 — 화면 스크립트에 openPop 호출이 보이면 자동 로드된다');
				return;
			}
			return popup.open(option, this);
		};
		/* 브라우저 창 팝업 열기(window.open) — 레이어 팝업과 옵션·규약이 같다.
		   팝업 페이지는 그대로 두고 여는 쪽만 openPop↔openWin 을 바꾸면 된다(winpop.js §56). */
		_scope["openWin"] = function(option){
			if (typeof winpop === 'undefined') {
				console.warn('[moca] $p.openWin(): winpop.js 미로드 — 화면 스크립트에 openWin 호출이 보이면 자동 로드된다');
				return;
			}
			return winpop.open(option, this);
		};
		/* ★ 선언형 속성 전용 — JS 코드에서는 쓰지 않는다(화면 코드는 $p.getParent().getScope() 를 쓴다).
		   이게 남아있는 이유는 하나다: 속성 문자열(data-m-onrowselected="$p.parent.fn" → m$N.parent.fn)은
		   moca.$g.resolveFn 의 **window 점경로 탐색**으로 해석되는데, 점경로는 메서드 호출을 못 걷는다
		   — "m$3.getParent().getScope().fn" 은 split('.') 결과가 "getParent()" 같은 조각이라 해석 불가.
		   그래서 선언형 바인딩에 한해 getter 로 길을 터 둔 것이고, 공개 API 목록(catalog)에는 넣지 않는다.
		   부모 frame 이 없으면(최상위 화면) null. */
		Object.defineProperty(_scope, "parent", {
			configurable: true,
			get: function(){
				var _pf = moca.$g.getParentFrame(this.frame);
				return _pf ? _pf.scope : null;
			}
		});
		//공통 코드 바인더 — 콤보/서치콤보/그리드셀 데이터 선언형 세팅 (moca.$g.code, 이 스코프 안에서만 대상 검색)
		_scope["code"] = function(_config, _callback){
			return moca.$g.code(_config, _callback, this);
		};
		
		el["scope"] = _scope;
		frame._installFrameApi(el);   // el.getScope() — 화면이 el.scope 를 직접 읽지 않게 하는 공개 API
		_scope["frame"] = el;
	},

	/* src 없는 루트 셸 프레임(#wrap·winpop 셸 등)에 정식 스코프 등록 — init() 이 호출(§8-7).
	   종전엔 스코프 객체가 frame.load 안에서만 만들어져, 셸이 선언한 data-m-scopeId("mf")는
	   scopePath 시드일 뿐 mocaTop['mf'] 가 없었다 → 헤더에 놓인 컴포넌트의 scopeId.get(id)
	   인라인 핸들러(§8-4)가 전부 미해석(ReferenceError). 이제 셸도 화면과 같은 규칙(직속 한정)의
	   get/findAll 스코프를 갖는다. 로드형 프레임(data-m-src 보유)은 frame.load 가 만드므로 무개입. */
	_ensureRootScope(el) {
		if (el.getAttribute('data-m-src')) return;
		var _sid = el.getAttribute('data-m-scopeId');
		if (!_sid || mocaTop[_sid]) return;
		var _scope = { parameter: undefined, ispageloaded: true, scopeId: _sid,
		               scopePath: el.getAttribute('data-m-scopePath') || _sid };
		mocaTop[_sid] = _scope;
		frame._installScopeHelpers(_scope, el);
	},

	/* 화면 라이프사이클 훅($p.onactivate/$p.ondeactivate) 발화 — tab/MDI 컨테이너가 전환 시 호출한다.
	   ispageloaded 가드: 로드 진행 중(스코프는 생겼지만 onpageload 전)에 컨테이너가 전환을 걸어도
	   onpageload 보다 먼저 onactivate 가 나가지 않게 막는다(최초 발화는 frame.load 완료부가 담당). */
	_fireScreenHook(el, name) {
		var _scope = el && el.scope;
		if (_scope && _scope.ispageloaded && typeof _scope[name] === 'function') _scope[name]();
	},

	init() {
		const frames = document.querySelectorAll('[data-m-type="frame"]');
	    for (var i = frames.length - 1; i >= 0; i--) {
	        frame._installFrameApi(frames[i]);          // src 없는 루트 프레임도 getScope() 를 갖게
	        frame._ensureRootScope(frames[i]);          // src 없는 루트 셸(#wrap 등)에 정식 스코프 등록(mf — §8-7)
	        this.load(frames[i], frames[i].getAttribute("data-m-src"));
	    }
	},

	/** SPA 방식 화면 새로고침 — 프레임을 같은 src·같은 파라미터로 다시 로드한다.
	    브라우저 새로고침 없이 해당 프레임(화면)만 초기 상태로 재구성(스코프/컴포넌트 재생성).
	    containerIdOrEl: 프레임 div 엘리먼트 또는 id. 예) frame.reload($p.getParent()) */
	reload(containerIdOrEl) {
		var el = (typeof containerIdOrEl === 'string')
			? document.getElementById(containerIdOrEl)
			: containerIdOrEl;
		if (!el) return;
		var src = el.getAttribute('data-m-src');
		if (!src) return;
		var scope = mocaTop[el.getAttribute('data-m-scopeId')];
		return this.load(el, src, scope ? scope.parameter : undefined);
	},

	/** 기존 컨테이너에 새 페이지를 동적으로 로드한다 */
	/* 화면 로드 실패 안내 — frame.load 가 화면 HTML 을 받지 못했을 때 그 자리에 그린다(팝업·탭·일반 frame 공통).
	   [다시 시도] 는 같은 인자로 frame.load 를 다시 부른다. getDoc 이 동기 XHR 이라 스피너가 먼저 그려지도록 한 틱 미룬다. */
	_renderLoadError(el, src, param) {
		if (!el) return;
		el.innerHTML = '<div class="moca_load_error" role="alert">'
			+ '<p class="moca_load_error_tit">화면을 불러오지 못했습니다.</p>'
			+ '<p class="moca_load_error_sub">네트워크 상태를 확인한 뒤 다시 시도해 주세요.</p>'
			+ '<button type="button" class="moca_load_error_retry">다시 시도</button></div>';
		var btn = el.querySelector('.moca_load_error_retry');
		if (btn) btn.addEventListener('click', function () {
			el.innerHTML = '<div class="moca_popup_loading"><span></span>로딩 중...</div>';
			setTimeout(function () { frame.load(el, src, param); }, 30);
		});
	},

	async load(containerIdOrEl, src, param) {
		if(!src){
			return;
		}
		var el = (typeof containerIdOrEl === 'string')
			? document.getElementById(containerIdOrEl)
			: containerIdOrEl;
		var kind = el.getAttribute('data-m-kind');
		let doc = await moca.$g.getDocAsync(src);
		/* 화면 HTML 을 못 받으면 한 번 더 받아 본다 — 모바일 인앱 브라우저에서 순간 실패가 실제로 있었다(2026-09-30,
		   WithPlanPlus 가입 직후 마이페이지 팝업이 「로딩 중...」에 멈춤). */
		if (!doc || !doc.body) doc = await moca.$g.getDocAsync(src);
		if (!doc || !doc.body) {
			console.error('[frame.load] failed to load:', src);
			/* 종전엔 여기서 조용히 끝나 팝업·탭이 「로딩 중...」에 영원히 머물렀다 — 알리고 다시 시도할 길을 준다 */
			frame._renderLoadError(el, src, param);
			return;
		}
		el.setAttribute('data-m-src',src);
		let parentFrame = el.parentElement?.closest('[data-m-type="frame"]');
		if(!parentFrame){
			parentFrame = el.parentElement?.closest('[data-m-type="box"]');
		}
		let _menuGubun = '';
		if(!param){
			_menuGubun = "_"+"9999";
		}else{
			// param 은 업무 파라미터(팝업 data 등)이기도 하므로 id 가 없을 수 있다 — scopePath 는 식별 문자열이라 기본값으로 채운다
			_menuGubun = "_"+(param.id ?? "9999");
		}
		//tab scopeid적용
		if(param && !param.id && el.parentElement.getAttribute('data-m-type') == 'tab'){
			let tabControlId = el.parentElement.id;
			let currentTabId = el.id;
			_menuGubun = "_"+tabControlId+"_"+currentTabId;
		}
		let scopePath = parentFrame.getAttribute("data-m-scopePath") +_menuGubun+"_"+src.replace(/\.html/i,'').replace(/\//g,'$');
		let scopeId = "m$"+(++mocaTop.scCnt);
		while (mocaTop[scopeId]) scopeId = "m$"+(++mocaTop.scCnt);   // 이미 쓰는 번호는 건너뛴다 — 살아 있는 화면을 덮어쓰지 않게(위 scCnt 주석)
		
		el.setAttribute("data-m-scopeId",scopeId);
		el.setAttribute("data-m-scopePath",scopePath);
		// $p → 이 화면 스코프 객체(m$N) 치환. 종전엔 '$p.'(속성접근형)만 바꿨으나,
		// 점 없는 bare $p(예: onclick="fn($p)")도 스코프 객체로 해석되도록 토큰단위로 치환한다.
		// 앞뒤가 식별자문자/'$'가 아닌 독립 토큰만 대상 → $product·a$p 등은 보존.
		/* ★ 다 그릴 때까지 투명하게(2026-09-28 지시 「깨짐 현상은 눈에 안 보이게」) — 아래 innerHTML 은 날것 마크업이고,
		   컴포넌트는 그 뒤 비동기(_initComponents — 스크립트 지연 로드·자식 프레임 대기)로 그려져 그 사이가 새로고침마다 보였다.
		   opacity 를 쓴다 — visibility:hidden 은 focus() 를 거부해 onpageload 의 입력 포커스가 죽는다. 자리·크기는 그대로라
		   컴포넌트의 크기 측정도 정상이다. 해제는 맨 끝 finally — 실패해도 화면이 투명한 채 남지 않는다 */
		el.classList.add('moca_rendering');
		try {
		el.innerHTML = doc.body.innerHTML.replace(/(?<![\w$])\$p(?![\w$])/g, function(){ return scopeId; });
		let nl = el.querySelectorAll('[data-m-spa="true"]');
		for(let i=0; i < nl.length; i++){
			let n = nl[i];
			n.setAttribute("id",scopeId+"_"+n.id);//유일아이디가 필요할때(ckEditor사용해야함)
		}
		mocaTop[el.getAttribute("data-m-scopeId")] = {parameter:param,ispageloaded:false,scopeId:scopeId,scopePath:scopePath};
		let _scope = mocaTop[el.getAttribute("data-m-scopeId")];
		mocaTop.container = mocaTop[el.getAttribute("data-m-scopeId")];
		// 스코프 헬퍼(get/findAll/close/openPop …) 설치 — 루트 셸 스코프(_ensureRootScope)와 공유하는 단일 구현부(§8-7)
		frame._installScopeHelpers(_scope, el);
		// 지연 로딩된 컴포넌트 스크립트까지 준비된 뒤 화면 스크립트 실행/onpageload 로 진행.
		// 자식 frame.load 가 이 안에서 전부 완료(await)되므로, 스코프 헬퍼(get 등)와
		// el.scope 할당은 반드시 이 앞에 있어야 한다 — 자식 onpageload 가 부모 스코프
		// ($p.parent / pFrame.scope)를 참조하기 때문.
		await frame._initComponents(el);
		const scripts = doc.querySelectorAll('script');
		//화면에 있는 .scope를 scopeId+.scope로 대체 예시)mf_$system$erp$ui$page$TERP_BOARD_COMDATA
		if (scripts && scripts.length > 0) {
			// 화면 스크립트가 쓰는 vendor 전역(CKEDITOR/echarts)을 실행 전에 로드
			await frame._ensureVendors(scripts);
			var _sid = el.getAttribute("data-m-scopeId");
			var _txt = scripts[0].text;
			// 통신 호출에 이 화면의 스코프 객체(m$N)를 1번째 인자로 자동 주입:
			//   tran.exe(opt)  → moca.$t.exe(m$N, opt)
			//   moca.$t.exe(opt) → moca.$t.exe(m$N, opt)   (exe/insert/update/delete 동일)
			// → 화면은 스코프를 신경쓰지 않고 호출하고, tran 이 스코프를 콜백 2번째 인자로 전달하거나
			//   스코프-인지 후처리(단건 삭제 후 모바일 상세 오버레이 닫기 등)를 대신 수행한다.
			// 프로젝트 위임 표기(tran.)와 엔진 표기(moca.$t.)를 동등하게 취급한다 — API 소개용 샘플처럼
			// 엔진 표기를 그대로 쓰는 화면에서도 주입이 빠지지 않게(2026-07-30).
			//   (앞이 word/$/'.' 이면 미매치 → mytran/obj.tran/a.moca 보호. _saveSingle/upload 등은 대상 아님)
			_txt = _txt.replace(/(?<![\w$.])(?:moca\.\$t|tran)\.(exe|insert|update|delete)\s*\(/g, function(_m, _fn){ return 'moca.$t.' + _fn + '(' + _sid + ', '; });
			// 그 외 $p → 스코프 객체(m$N) 치환(속성접근형 $p. 및 독립 토큰 bare $p 모두)
			_txt = _txt.replace(/(?<![\w$])\$p(?![\w$])/g, function(){ return _sid; });
			scripts[0].text = _txt;
			moca.$g.executeScripts(scripts);
		}
		// mocaTop.container(마지막 로드 화면 별칭)가 아닌 이 load 의 _scope 기준으로 발화 —
		// _initComponents 의 스크립트 지연 로드(await) 동안 다른 frame.load 가
		// mocaTop.container 를 덮어써도 자기 화면의 onpageload 를 정확히 호출한다.
		if(_scope && !_scope.ispageloaded){
			if (_scope.onpageload) _scope.onpageload();
			/* onpageload 유무와 무관하게 세운다 — "로드 완료" 플래그로서 _fireScreenHook 의
			   가드가 이 값을 본다(onpageload 없는 화면도 이후 탭 전환 훅을 받아야 한다). */
			_scope.ispageloaded = true;
		}
		/* 화면 활성화 훅 — 로드 완료 = 화면이 보여진 것. 탭/MDI/팝업/일반 frame 을 구분하지 않고
		   onpageload 직후 1회 발화한다(이후 재활성화는 컨테이너가 _fireScreenHook 으로 발화). */
		/* 설명이 도움말 팝업으로 빠져나가 **내용 없이 자리만 차지하는 칸**을 회수한다(§0-3-9 짝).
		   화면 로드가 끝난 뒤라야 판정이 맞는다 — 컴포넌트가 다 그려지기 전에는 어느 칸이든 비어 보인다.
		   (2026-09-08 지시 "뷰어 오른쪽 빈 공간 제거" — 뷰어 데모 10개가 오른쪽 30% 를 빈 채로 잡고 있었다) */
		if (moca.$g._collapseEmptyPanes && el) moca.$g._collapseEmptyPanes(el);

		if(_scope && typeof _scope.onactivate === 'function'){
			_scope.onactivate();
		}
		} finally {
			el.classList.remove('moca_rendering');
		}
	}

};

/* ═══ 무활동(idle) 화면 전체잠금 — mconfig.idleLock (docs/moca-engine.md §64) ═══════════════════
   설정(프로젝트 moca_config.js — §62):
     idleLock : { use:'true', minutes:10, logoutUrl:'/common/logout.do', url:'...' }
       use       'true' 일 때만 동작(기본 꺼짐)
       minutes   무활동 기준(분) — 마우스·키보드·터치·휠이 이 시간 동안 없으면 잠금
       logoutUrl (선택) 잠금 시 세션 종료 POST 주소 — 지정하면 잠금해제가 곧 재로그인이 된다.
                 엔진은 백엔드를 모르므로(§59-2·§62) 주소는 반드시 프로젝트 설정이 준다.
       url       (선택) [다시 시작] 클릭 시 이동할 주소 — 미지정이면 현재 페이지 새로고침
   동작: 잠금 시 전체 오버레이(블러+딤)로 화면 내용을 가리고, 열려 있던 화면 상태·메모리
   (비밀번호 금고 키 등)는 [다시 시작]의 새로고침/이동으로 전부 파기된다. 오버레이는 표시일 뿐
   보안 경계가 아니다 — 실제 잠금 효력은 logoutUrl 의 세션 종료가 만든다. */
(function () {
	var _cfg = mconfig.idleLock;
	if (!_cfg || _cfg.use !== 'true') return;
	var _ms = (parseFloat(_cfg.minutes) || 10) * 60000;
	var _timer = null, _locked = false, _lastReset = 0;

	function _lock() {
		if (_locked) return;
		_locked = true;
		if (_cfg.logoutUrl) {
			try { fetch(_cfg.logoutUrl, { method: 'POST', headers: moca.$g.csrfHeaders({ 'Content-Type': 'application/json' }), body: '{}' }); } catch (e) { }   // §67
		}
		var _ov = document.createElement('div');
		_ov.id = 'moca_idle_lock';
		_ov.className = 'moca_idle_lock';
		_ov.innerHTML = '<div class="moca_idle_lock_box"><div class="moca_idle_lock_icon">🔒</div>'
			+ '<div class="moca_idle_lock_msg">' + Math.round(_ms / 60000) + '분 동안 활동이 없어 화면을 잠갔습니다.</div>'
			+ '<button type="button" class="moca_idle_lock_btn">다시 시작</button></div>';
		_ov.querySelector('.moca_idle_lock_btn').onclick = function () {
			if (_cfg.url) { location.href = _cfg.url; } else { location.reload(); }
		};
		document.body.appendChild(_ov);
	}

	/* 활동 감지 — 5초에 한 번만 타이머를 리셋(mousemove 폭주 대비). 잠긴 뒤에는 무시 */
	function _reset() {
		if (_locked) return;
		var _now = Date.now();
		if (_now - _lastReset < 5000) return;
		_lastReset = _now;
		clearTimeout(_timer);
		_timer = setTimeout(_lock, _ms);
	}
	['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart'].forEach(function (_ev) {
		document.addEventListener(_ev, _reset, { passive: true, capture: true });
	});
	_lastReset = -Infinity; _reset();
})();
