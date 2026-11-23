const textareaProto = {

	_renderTextarea() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		var _id          = moca.$g.nul(o.getAttribute('id'));
		var _value       = moca.$g.nul(o.getAttribute('data-m-value'));
		var _readonly    = moca.$g.nul(o.getAttribute('data-m-readonly')) === 'true' ? 'readonly' : '';
		var _disabled    = moca.$g.nul(o.getAttribute('data-m-innerdisabled')) === 'true' ? 'disabled' : '';
		var _innerStyle  = moca.$g.nul(o.getAttribute('data-m-innerstyle'));
		var _innerClass  = moca.$g.nul(o.getAttribute('data-m-innerclass'));
		var _innerOnblur = moca.$g.nul(o.getAttribute('data-m-inneronblur'));
		var _placeholder = moca.$g.nul(o.getAttribute('data-m-placeholder'));
		var _maxLength   = moca.$g.nul(o.getAttribute('data-m-maxlength'));
		var _rows        = moca.$g.nul(o.getAttribute('data-m-rows'));
		var _type		 = moca.$g.nul(o.getAttribute('data-m-rendertype'));

		this.value = _value ? _value : '';

		var _attrs = '';
		if (_maxLength)   _attrs += ' maxlength="' + _maxLength + '"';
		if (_placeholder) _attrs += ' placeholder="' + _placeholder + '"';
		if (_rows)        _attrs += ' rows="' + _rows + '"';

		var _onblur = _id + '.setValue(this.value);' + _innerOnblur;
		var _onblurDiv = _id + '.setValue(this.innerHTML);' + _innerOnblur;

		if(_type == 'div'){
			var _html = '<div'
			          + ' id="ta_' + _id + '"'
			          + ' contenteditable="' + (_readonly ? 'false' : 'true') + '"'
			          + ' style="' + _innerStyle + '"'
			          + ' class="' + _innerClass + '"'
			          + ' onblur="' + _onblurDiv + '"'
			          + (_disabled ? ' disabled' : '')
			          + '>' + _value + '</div>';
		} else {
			var _html = '<textarea'
			          + ' id="ta_' + _id + '"'
			          + _attrs
			          + ' style="' + _innerStyle + '"'
			          + ' class="' + _innerClass + '"'
			          + ' onblur="' + _onblur + '"'
			          + (_readonly ? ' readonly' : '')
			          + (_disabled ? ' disabled' : '')
			          + '>' + _value + '</textarea>';
		}


		o.innerHTML = _html;
	},

	getValue() {
		let _type = this.getAttribute('data-m-rendertype');
		if (_type === 'div') {
			var dv = this.querySelector('#ta_' + this.id);
			return dv ? dv.innerHTML : (this.value || '');
		}
		var ta = this.querySelector('textarea');
		return ta ? ta.value : (this.value || '');
	},

	setValue(_value) {
		_value = _value != null ? String(_value) : '';
		this.value = _value;
		let _type = this.getAttribute('data-m-rendertype');
		if (_type === 'div') {
			var dv = this.querySelector('#ta_' + this.id);
			if (dv) dv.innerHTML = moca.$g.sanitizeHtml(_value);   // §66 — 본문은 외부 데이터다
		} else {
			var ta = this.querySelector('textarea');
			if (ta) ta.value = _value;
		}
	},

	setReadOnly(_bool) {
		let _type = this.getAttribute('data-m-rendertype');
		if (_type === 'div') {
			var dv = this.querySelector('#ta_' + this.id);
			if (dv) dv.contentEditable = _bool ? 'false' : 'true';
			if (_bool) this.setAttribute('data-m-readonly', 'true');
			else this.removeAttribute('data-m-readonly');
			return;
		}
		var ta = this.querySelector('textarea');
		if (!ta) return;
		if (_bool) {
			this.setAttribute('data-m-readonly', 'true');
			ta.setAttribute('readonly', '');
		} else {
			this.removeAttribute('data-m-readonly');
			ta.removeAttribute('readonly');
		}
	},

	/* 안내 문구(placeholder)를 그린 뒤에 바꾼다(2026-10-23) — Input.setPlaceholder 와 같다. data-m-placeholder 는 처음 그릴 때만 읽혀,
	   다른 칸의 안내를 넘겨받는 화면(예: 대본 확대 창)은 바꿀 길이 없었다. 빈 값이면 지운다. div 렌더(contenteditable)는 대상이 아니다 */
	setPlaceholder(_text) {
		var _t = _text == null ? '' : String(_text);
		if (_t) this.setAttribute('data-m-placeholder', _t); else this.removeAttribute('data-m-placeholder');
		var ta = this.querySelector('textarea');
		if (!ta) return;
		if (_t) ta.setAttribute('placeholder', _t); else ta.removeAttribute('placeholder');
	},

};

/*
 * Textarea — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Textarea extends Component {
	/* 정체성 클래스(§25-2) — Component 생성자가 화면 class 와 무관하게 항상 붙인다.
	   스타일 규칙이 .moca_textarea 를 요구하므로 빠지면 테마가 안 먹는다. 화면은 적지 않아도 된다. */
	static identityClass = 'moca_textarea';

	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, TEXTAREA_EL_FACADE);
		div._comp = this;
		this._renderTextarea();
	}
}

for (const _k of Object.keys(textareaProto)) {
	Object.defineProperty(Textarea.prototype, _k, {
		value: textareaProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

const TEXTAREA_EL_FACADE = Component.buildElementFacade(Textarea);

/* ── CKEditor 로딩 화이트 플래시 방지(다크 테마) ──
   편집 iframe 은 CKEditor 기본 contents.css(흰 배경)가 먼저 적용되고 그 뒤에
   ckeditor-theme.css(다크)가 덮으므로 로드/새로고침 때 흰색이 잠깐 노출된다.
   → CSS(moca.css)가 .cke_contents 를 기본 숨김 처리하고, 여기서 전역 instanceReady 훅으로
   컨테이너에 .moca_cke_ready 를 붙여 다크 CSS 적용 완료 후에만 표시한다(1.2s 폴백은 CSS 담당).
   화면별 코드 수정 불필요 — CKEDITOR.replace 를 쓰는 모든 화면에 공통 적용. */
(function() {
	function hookCkeReady() {
		if (!window.CKEDITOR || window.CKEDITOR._mocaDarkReadyHook) return;
		window.CKEDITOR._mocaDarkReadyHook = true;
		/* 4.22 버전체크 nag 비활성 — 지연 로드(문서 로드 완료 후 주입)에서는 버전체크가 발동해
		   "This CKEditor 4.22.1 version is not secure" 빨간 배너가 뜬다(숨김 탭 에디터 소속이면
		   화면 좌상단에 고아로 노출). eager 로드 시절엔 안 뜨던 것 — 기존 동작으로 되돌림.
		   인스턴스 생성(CKEDITOR.replace) 전에 실행되므로 전역 config 로 전 인스턴스에 적용된다. */
		window.CKEDITOR.config.versionCheck = false;
		/* 자동 인라인 에디터화 차단 — CKEditor 는 domReady 때 문서의 모든 contenteditable 요소를
		   인라인 에디터로 자동 변환한다(eager 로드 시절엔 빈 문서라 대상 0 → 무증상).
		   지연 로드에서는 화면(그리드 편집셀 contenteditable 등)이 이미 렌더된 뒤 발동해
		   셀마다 인라인 에디터 + body 말미 플로팅 UI(cke_fl, 푸터 아래 거대 영역)가 생긴다.
		   auto-inline 은 ckeditor.js 평가 중 setTimeout 으로 예약되고 이 훅은 textarea.js
		   로드 후에야 실행되므로 플래그만으로는 경합에서 진다 → 플래그(향후 차단) +
		   이미 생성된 인라인 인스턴스 전부 파기(사후 정리)로 타이밍 무관하게 처리.
		   MOCA 는 인라인 에디터를 쓰지 않는다(화면은 전부 CKEDITOR.replace = REPLACE 모드). */
		window.CKEDITOR.disableAutoInline = true;
		Object.keys(window.CKEDITOR.instances).forEach(function(k) {
			var ed = window.CKEDITOR.instances[k];
			if (ed.elementMode === window.CKEDITOR.ELEMENT_MODE_INLINE) {
				try { ed.destroy(); } catch (err) {}
			}
		});
		/* 핵심: addCss 는 iframe 문서 생성 시 인라인 <style> 로 주입되어(네트워크 로드 없음)
		   외부 contentsCss(link) 로드 타이밍과 무관하게 첫 페인트부터 테마 배경 적용.
		   라이트(1c Warm Paper)/다크 모두 대응 — 테마 토글 시 mocaApplyCkeThemeAll 로 재적용 */
		var _mocaLight = function () { return document.documentElement.classList.contains('theme-light'); };

		/* 첫 페인트 플래시 방지용 초기 배경 — 인스턴스 생성 시점의 테마 기준 */
		window.CKEDITOR.addCss(
			'html,body{background:' + (_mocaLight() ? '#fffdf9' : '#090f14') + ' !important;' +
			'color:' + (_mocaLight() ? '#2c2a24' : '#e2e8f0') + ' !important;}'
		);

		/* iframe 내부 본문(별도 문서)에 테마별 스타일 주입 — instanceReady + 테마 토글 시 재적용 */
		window.mocaApplyCkeTheme = function (ed) {
			try {
				var doc = ed.document.$, id = 'moca_cke_theme', old = doc.getElementById(id);
				if (old) old.parentNode.removeChild(old);
				var s = doc.createElement('style'); s.id = id;
				if (_mocaLight()) {
					s.textContent =
						'html{color-scheme:light;}html,body{background:#fffdf9 !important;color:#2c2a24 !important;}' +
						'a{color:#0f766e !important;}a:hover{color:#0b5d56 !important;}' +
						'h1,h2,h3,h4,h5,h6{color:#0b5d56 !important;}hr{border-top-color:#e7e0d4 !important;}' +
						'blockquote{color:#6b6455 !important;border-color:#0f766e !important;}ol,ul,dl{color:#4a463c !important;}' +
						'pre{background:#f6f2ea !important;border-color:#e7e0d4 !important;color:#0b5d56 !important;}' +
						'::selection{background:rgba(15,118,110,0.18);color:#2c2a24;}';
				} else {
					s.textContent = 'html{color-scheme:dark;}html,body{background:#090f14 !important;color:#e2e8f0 !important;}';
				}
				doc.head.appendChild(s);
			} catch (err) {}
		};

		/* 열려있는 모든 에디터에 현재 테마 재적용 (테마 토글 버튼에서 호출) */
		window.mocaApplyCkeThemeAll = function () {
			if (!window.CKEDITOR) return;
			Object.keys(window.CKEDITOR.instances).forEach(function (k) {
				window.mocaApplyCkeTheme(window.CKEDITOR.instances[k]);
			});
		};

		window.CKEDITOR.on('instanceReady', function (e) {
			try { e.editor.container.$.classList.add('moca_cke_ready'); } catch (err) {}
			window.mocaApplyCkeTheme(e.editor);
		});
	}
	hookCkeReady();                                                        // ckeditor.js 가 먼저 로드된 경우
	if (!window.CKEDITOR) window.addEventListener('load', hookCkeReady);   // 이후 로드된 경우
	// ckeditor.js 가 지연 로드(frame._ensureVendors)되는 경우 window load 는 이미 지나갔으므로
	// frame 이 vendor 로드 완료 직후 직접 호출할 수 있게 전역으로 노출 (내부 가드로 멱등)
	window.mocaHookCkeReady = hookCkeReady;
})();

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('textarea', Textarea);
