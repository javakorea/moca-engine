/*
 * Calendar — 날짜 선택 달력 컴포넌트 (붙박이·표시형)
 * --------------------------------------------------------------------------
 * <div data-m-type="calendar" id="cal_regDt" data-m-datetype="yyyyMMdd"
 *      data-m-value="20260731" data-m-onselect="$p.fn_sel"></div>
 *
 * - inputCalendar 가 "입력칸 + 눌러서 뜨는 달력 팝업"이라면, 이 컴포넌트는 **화면에 늘 펼쳐진 달력**이다.
 *   용도가 입력이 아니라 "고른 날짜를 달력 위에서 눈으로 확인하는 것"이라 팝업이 아니라 붙박이다.
 *   setValue(값) → 달력에 선택 표시 / getValue() → 선택한 값.
 * - 타입 3종(data-m-datetype): yyyyMMdd(일자·기본) · yyyyMM(연월) · yyyy(연).
 *   값은 어디서나 **숫자문자열**(20260731 · 202607 · 2026) — moca.$g.date 규약과 같다.
 * - 업무 표시(공휴일·비영업일·뱃지)는 **setData({dayInfo})** 로 넘긴다(scheduleCalendar 와 같은 방식).
 *   컴포넌트는 업무를 모른다 — 어떤 날이 공휴일/휴무인지는 화면이 조회해서 알려준다.
 * - ⚠ 초기 조회는 화면 onpageload 에서 직접 한다(예: $p.fn_loadHoli($p.get('cal_x').getViewYm())).
 *   onviewchange 는 "표시 기준이 바뀔 때"만 발화한다 — 컴포넌트 초기화 시점엔 화면 함수($p.fn_*)가
 *   아직 정의 전이기 때문이다(컴포넌트 초기화 → 화면 스크립트 실행 순).
 * - form 편입: getValue/setValue/setReadOnly 를 갖춰 data-m-ref 로 폼 상태전환(R/U/C)에 함께 묶인다.
 *
 * ※ 루트 클래스가 moca_calendar 가 아니라 **moca_cal** 인 이유 — moca_calendar 는 inputCalendar 의
 *   팝업 크롬이 이미 쓰고 있다(moca.css `.moca_calendar_header` 등). 같은 이름을 쓰면 두 달력의
 *   스타일이 서로 새므로 토큰을 분리했다(내부 클래스 접두사는 mcal_).
 */

/* 타입 — 값 자릿수와 시작 뷰가 여기서 파생된다. 대소문자·구분자 무시(inputCalendar 와 같은 규약) */
var MOCA_MCAL_TYPES = {
	'yyyy':     { key: 'yyyy',     digits: 4, view: 'year'  },
	'yyyymm':   { key: 'yyyyMM',   digits: 6, view: 'month' },
	'yyyymmdd': { key: 'yyyyMMdd', digits: 8, view: 'day'   }
};
var MOCA_MCAL_TYPE_ALIAS = { year: 'yyyy', month: 'yyyymm', date: 'yyyymmdd', day: 'yyyymmdd' };

const calendarProto = {

	/* ── 초기화 ───────────────────────────────────────────────────────────── */

	_renderCalendar() {
		var _o = this.el;
		_o.classList.add('moca_cal');

		this._type     = this._resolveType();
		this._dayInfo  = {};
		this._value    = this._norm(_o.getAttribute('data-m-value'));
		this._view     = this._type.view;                 /* 지금 보고 있는 뷰(day/month/year) */
		this._cursor   = this._initCursor();              /* 표시 기준 — 항상 yyyyMM 문자열 */
		this._readonly = (_o.getAttribute('data-m-readonly') === 'true');

		var _html = '';
		if (_o.getAttribute('data-m-header') !== 'false') {
			_html += '<div class="mcal_header">'
			      +    '<button type="button" class="mcal_nav mcal_prev" aria-label="이전"></button>'
			      +    '<button type="button" class="mcal_title"></button>'
			      +    '<button type="button" class="mcal_nav mcal_next" aria-label="다음"></button>'
			      +    (_o.getAttribute('data-m-todaybutton') === 'false'
			            ? '' : '<button type="button" class="mcal_todaybtn" aria-label="오늘"></button>')
			      +  '</div>';
		}
		_html += '<div class="mcal_body"></div>';
		/* 범례 — 빗금·색이 무엇을 뜻하는지 달력 안에서 알려준다(opt-in).
		   업무 사용자는 "이 날이 왜 회색이지?"를 물을 곳이 없으므로, 표시를 쓰는 화면은 켜는 편이 좋다. */
		if (_o.getAttribute('data-m-legend') === 'true') _html += '<div class="mcal_legend"></div>';
		_o.innerHTML = _html;

		/* 클릭은 루트 위임 1곳 — 매 렌더마다 칸이 새로 만들어지므로 칸에 직접 달면 사라진다 */
		var _self = this;
		_o.addEventListener('click', function (pEvt) { _self._onClick(pEvt); });

		this._draw();
	},

	/** data-m-datetype 해석 — 미지정/오타면 yyyyMMdd(일자) */
	_resolveType() {
		var _raw = this.el.getAttribute('data-m-datetype') || '';
		var _key = String(_raw).replace(/[^a-zA-Z]/g, '').toLowerCase();
		if (MOCA_MCAL_TYPE_ALIAS[_key]) _key = MOCA_MCAL_TYPE_ALIAS[_key];
		if (MOCA_MCAL_TYPES[_key]) return MOCA_MCAL_TYPES[_key];
		if (_key !== '') console.warn('calendar data-m-datetype="' + _raw + '" — 지원하지 않는 값이라 yyyyMMdd 로 처리합니다.');
		return MOCA_MCAL_TYPES['yyyymmdd'];
	},

	/** 표시 기준(yyyyMM) 초기값 — data-m-startym > 값이 가리키는 월 > 오늘 */
	_initCursor() {
		var _start = (this.el.getAttribute('data-m-startym') || '').replace(/[^0-9]/g, '');
		if (_start.length >= 6) return _start.substring(0, 6);
		if (_start.length === 4) return _start + '01';
		if (this._value.length >= 6) return this._value.substring(0, 6);
		if (this._value.length === 4) return this._value + '01';
		return moca.$g.date.getToday().substring(0, 6);
	},

	/** 값 정규화 — 숫자만 남기고 타입 자릿수로 자른다(자릿수 미달이면 빈값 취급) */
	_norm(_value) {
		var _v = String(_value == null ? '' : _value).replace(/[^0-9]/g, '');
		if (_v.length < this._type.digits) return '';
		return _v.substring(0, this._type.digits);
	},

	/* ── 렌더 ─────────────────────────────────────────────────────────────── */

	_draw() {
		this.el.setAttribute('data-m-view', this._view);
		var _title = this.el.querySelector('.mcal_title');
		var _body  = this.el.querySelector('.mcal_body');
		var _y     = parseInt(this._cursor.substring(0, 4), 10);

		if (this._view === 'day') {
			if (_title) _title.textContent = _y + '년 ' + parseInt(this._cursor.substring(4, 6), 10) + '월';
			_body.innerHTML = this._weekHtml() + this._dayGridHtml();
		} else if (this._view === 'month') {
			if (_title) _title.textContent = _y + '년';
			_body.innerHTML = this._monthGridHtml(_y);
		} else {
			/* 연 뷰는 "그 연대"(2020~2029)를 한 장으로 본다. 격자는 3×4=12칸이라 앞뒤 한 해씩
			   곁들여 채우고(2019·2030), 연대 밖 칸은 일 뷰의 이웃 달처럼 흐리게 표시한다. */
			var _dec = Math.floor(_y / 10) * 10;
			if (_title) _title.textContent = _dec + ' ~ ' + (_dec + 9);
			_body.innerHTML = this._yearGridHtml(_dec);
		}
		/* 뷰 최상단(day) 에서만 제목 클릭으로 더 올라갈 곳이 없다 — 연 뷰는 제목이 버튼 역할을 하지 않는다 */
		if (_title) _title.disabled = (this._view === 'year');
		/* 범례는 일 뷰에서만 의미가 있다(월·연 격자엔 공휴일·비영업일 표시가 없다).
		   내용도 매번 다시 만든다 — 지금 달력에 실제로 있는 표시만 설명해야 하기 때문(아래 _legendHtml). */
		var _lg = this.el.querySelector('.mcal_legend');
		if (_lg) {
			_lg.style.display = (this._view === 'day') ? '' : 'none';
			if (this._view === 'day') _lg.innerHTML = this._legendHtml();
		}
	},

	/* 범례 — 견본은 실제 칸과 같은 모양(원 테두리 / 채운 원 / 빗금 사각)이라 눈으로 바로 이어진다.
	   ★ "지금 이 달력에 실제로 있는 표시"만 싣는다 — 공휴일을 안 넘긴 화면(예: 대시보드 위젯)에
	   공휴일 항목이 떠 있으면 없는 표시를 설명하는 셈이라 오히려 헷갈린다. */
	_legendHtml() {
		var _html = '<span class="mcal_lg mcal_lg_today"><i></i>오늘</span>'
		          + '<span class="mcal_lg mcal_lg_sel"><i></i>선택</span>';
		var _info = this._dayInfo || {};
		var _hasHoli = false;
		var _hasOff  = (this.el.getAttribute('data-m-weekendoff') === 'true');
		for (var _k in _info) {
			if (!_info[_k]) continue;
			if (_info[_k].holi)       _hasHoli = true;
			if (_info[_k].off === true) _hasOff = true;
		}
		if (_hasHoli) _html += '<span class="mcal_lg mcal_lg_holi"><i></i>공휴일</span>';
		if (_hasOff)  _html += '<span class="mcal_lg mcal_lg_off"><i></i>비영업일</span>';
		return _html;
	},

	_weekHtml() {
		return '<div class="mcal_week">'
		     +   '<span class="mcal_sun">일</span><span>월</span><span>화</span><span>수</span>'
		     +   '<span>목</span><span>금</span><span class="mcal_sat">토</span>'
		     + '</div>';
	},

	_dayGridHtml() {
		var _self     = this;
		var _range    = moca.$g.date.getDateRange(this.el);
		var _weekOff  = (this.el.getAttribute('data-m-weekendoff') === 'true');
		var _html     = '<div class="mcal_grid mcal_grid_day">';

		moca.$g.date.getMonthMatrix(this._cursor).forEach(function (pDay) {
			var _info = _self._dayInfo[pDay.ymd] || {};
			var _off  = (_info.off === true) || (_weekOff && (pDay.dow === 0 || pDay.dow === 6) && _info.off !== false);
			var _dis  = !moca.$g.date.inRange(pDay.ymd, _range.min, _range.max);
			var _cls  = 'mcal_cell mcal_day';
			if (!pDay.inMonth)               _cls += ' mcal_out';
			if (pDay.today)                  _cls += ' mcal_today';
			if (pDay.dow === 0)              _cls += ' mcal_sun';
			if (pDay.dow === 6)              _cls += ' mcal_sat';
			if (_info.holi)                  _cls += ' mcal_holi';
			if (_off)                        _cls += ' mcal_off';
			if (_self._value === pDay.ymd)   _cls += ' mcal_sel';
			if (_info.class)                 _cls += ' ' + _info.class;

			_html += '<button type="button" class="' + _cls + '" data-m-cellvalue="' + pDay.ymd + '"'
			      +  (_dis ? ' disabled' : '')
			      +  (_info.holi ? ' title="' + moca.$g.escapeHtml(_info.holi) + '"' : '') + '>'
			      +    '<span class="mcal_dd">' + pDay.dd + '</span>'
			      +    (_info.holi  ? '<span class="mcal_holinm">' + moca.$g.escapeHtml(_info.holi) + '</span>' : '')
			      +    (_info.badge ? '<span class="mcal_badge">' + moca.$g.escapeHtml(_info.badge) + '</span>' : '')
			      +  '</button>';
		});
		return _html + '</div>';
	},

	_monthGridHtml(_year) {
		var _range = moca.$g.date.getDateRange(this.el);
		var _html  = '<div class="mcal_grid mcal_grid_month">';
		for (var _m = 1; _m <= 12; _m++) {
			var _ym  = String(_year) + moca.$g.date.pad2(_m);
			var _cls = 'mcal_cell mcal_mon';
			if (this._type.digits === 6 && this._value === _ym) _cls += ' mcal_sel';
			if (_ym === moca.$g.date.getToday().substring(0, 6)) _cls += ' mcal_today';
			_html += '<button type="button" class="' + _cls + '" data-m-cellvalue="' + _ym + '"'
			      +  (moca.$g.date.inRange(_ym, _range.min, _range.max) ? '' : ' disabled') + '>'
			      +    _m + '월</button>';
		}
		return _html + '</div>';
	},

	_yearGridHtml(_decade) {
		var _range = moca.$g.date.getDateRange(this.el);
		var _html  = '<div class="mcal_grid mcal_grid_year">';
		for (var _i = -1; _i <= 10; _i++) {
			var _y   = String(_decade + _i);
			var _cls = 'mcal_cell mcal_yr';
			if (_i < 0 || _i > 9) _cls += ' mcal_out';          /* 연대 밖(앞뒤 한 해) */
			if (this._type.digits === 4 && this._value === _y) _cls += ' mcal_sel';
			if (_y === moca.$g.date.getToday().substring(0, 4)) _cls += ' mcal_today';
			_html += '<button type="button" class="' + _cls + '" data-m-cellvalue="' + _y + '"'
			      +  (moca.$g.date.inRange(_y, _range.min, _range.max) ? '' : ' disabled') + '>'
			      +    _y + '</button>';
		}
		return _html + '</div>';
	},

	/* ── 조작 ─────────────────────────────────────────────────────────────── */

	_onClick(pEvt) {
		var _t = pEvt.target.closest('button');
		if (!_t || !this.el.contains(_t)) return;

		if (_t.classList.contains('mcal_prev'))     { this._shift(-1); return; }
		if (_t.classList.contains('mcal_next'))     { this._shift(1);  return; }
		if (_t.classList.contains('mcal_todaybtn')) { this.today();    return; }
		/* 제목 = 한 단계 위 뷰로(일→월→연). 값 타입과 무관한 "이동 수단"이라 값은 안 바뀐다 */
		if (_t.classList.contains('mcal_title')) {
			this._view = (this._view === 'day') ? 'month' : 'year';
			this._draw();
			return;
		}
		if (_t.classList.contains('mcal_cell')) this._onCellClick(_t.getAttribute('data-m-cellvalue'));
	},

	/** 칸 클릭 — 타입 자릿수와 같으면 값 확정, 아니면 그 아래 뷰로 내려간다(이동) */
	_onCellClick(_cellValue) {
		if (_cellValue.length === this._type.digits) {
			if (this._readonly) return;
			var _changed = (this._value !== _cellValue);
			this._value  = _cellValue;
			if (this._view !== 'day') this._cursor = (_cellValue.length >= 6 ? _cellValue.substring(0, 6) : _cellValue + '01');
			this._draw();
			this._syncAttr();
			if (_changed) this._fire('data-m-onselect', this._value);
			return;
		}
		/* 이동 — 연 뷰에서 연 클릭 → 월 뷰 / 월 뷰에서 월 클릭 → 일 뷰 */
		var _prevYm  = this._cursor;
		this._cursor = (_cellValue.length === 4) ? (_cellValue + this._cursor.substring(4, 6)) : _cellValue;
		this._view   = (this._view === 'year') ? 'month' : 'day';
		this._draw();
		if (_prevYm !== this._cursor) this._fire('data-m-onviewchange', this._cursor);
	},

	/** 이전/다음 — 뷰마다 이동 단위가 다르다(일=1개월 · 월=1년 · 연=10년(연대 한 장)) */
	_shift(_dir) {
		var _y = parseInt(this._cursor.substring(0, 4), 10);
		if (this._view === 'day')        this._cursor = moca.$g.date.addYm(this._cursor, _dir);
		else if (this._view === 'month') this._cursor = String(_y + _dir) + this._cursor.substring(4, 6);
		else                             this._cursor = String(_y + (_dir * 10)) + this._cursor.substring(4, 6);
		this._draw();
		this._fire('data-m-onviewchange', this._cursor);
	},

	_syncAttr() {
		if (this._value) this.el.setAttribute('data-m-value', this._value);
		else             this.el.removeAttribute('data-m-value');
	},

	_fire(_attr, _arg) {
		var _fn = moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute(_attr)));
		if (typeof _fn === 'function') _fn(this, _arg, this._view);
	},

	/* ── 공개 API ─────────────────────────────────────────────────────────── */

	/** 선택값(숫자문자열 — 타입 자릿수). 선택 없으면 '' */
	getValue() { return this._value; },

	/** 선택값 설정 + 그 값이 보이는 달로 이동. 이벤트 미발화(초기 바인딩·취소 원복용) */
	setValue(_value) {
		this._value = this._norm(_value);
		if (this._value) this._cursor = (this._value.length >= 6 ? this._value.substring(0, 6) : this._value + '01');
		this._view = this._type.view;
		this._draw();
		this._syncAttr();
	},

	/** 선택 해제(이벤트 미발화) */
	clear() { this._value = ''; this._draw(); this._syncAttr(); },

	/**
	 * 업무 표시 데이터 — 공휴일·비영업일·뱃지. 넘긴 즉시 다시 그린다.
	 *   setData({ dayInfo: { '20260815': { holi:'광복절', off:true },
	 *                        '20260807': { off:true },
	 *                        '20260810': { badge:'●', class:'my_mark' } } })
	 * holi=공휴일명(빨간 날짜 + 이름 표시) · off=비영업일(true/false — 주말 자동판정보다 우선)
	 * badge=칸 우측 위 표식 · class=그 칸에 덧붙일 클래스
	 */
	setData(_data) {
		this._dayInfo = (_data && _data.dayInfo) || {};
		this._draw();
	},

	/** 그 날(yyyyMMdd)의 표시 데이터 — setData 로 넘긴 항목 그대로. 없으면 빈 객체 */
	getDayInfo(_ymd) { return this._dayInfo[_ymd] || {}; },

	/**
	 * 선택가능 범위를 런타임에 지정 — 경계가 다른 값에서 오는 화면용
	 * (발주일을 고른 뒤 입고일 하한이 정해지는 식). 고정 범위면 속성(data-m-datemin/datemax)으로 충분하다.
	 * 빈값/null 을 주면 그 쪽 속성을 지운다 = 무제한이 아니라 **아래 단계(mconfig → 엔진 기본값)로 되돌아간다.**
	 * 이미 고른 값은 건드리지 않는다 — 프로그램 경로에서 값을 조용히 지우지 않는 규약(§48-3)을 따른다.
	 */
	setDateRange(_min, _max) {
		var _d = function (v) { return v == null ? '' : String(v).replace(/[^0-9]/g, ''); };
		var _mn = _d(_min), _mx = _d(_max);
		if (_mn) this.el.setAttribute('data-m-datemin', _mn); else this.el.removeAttribute('data-m-datemin');
		if (_mx) this.el.setAttribute('data-m-datemax', _mx); else this.el.removeAttribute('data-m-datemax');
		this._draw();
	},

	/** 지금 적용 중인 범위 { min, max } — 속성·mconfig·엔진 기본값이 합쳐진 최종값 */
	getDateRange() { return moca.$g.date.getDateRange(this.el); },

	/** 지금 보고 있는 기준 연월(yyyyMM) — 공휴일 조회 파라미터로 쓴다 */
	getViewYm() { return this._cursor; },

	/** 표시 기준 연월 이동(값은 안 바뀜). 기준이 바뀌면 onviewchange 발화 */
	setViewYm(_ym) {
		var _v = String(_ym == null ? '' : _ym).replace(/[^0-9]/g, '').substring(0, 6);
		if (_v.length !== 6 || _v === this._cursor) return;
		this._cursor = _v;
		this._draw();
		this._fire('data-m-onviewchange', this._cursor);
	},

	/** 오늘이 속한 달로 이동(선택값은 그대로 — 이동 전용) */
	today() { this.setViewYm(moca.$g.date.getToday().substring(0, 6)); },

	/** 다음/이전 — 현재 뷰의 이동 단위(일=1개월 · 월=1년 · 연=12년) */
	next() { this._shift(1); },
	prev() { this._shift(-1); },

	/** 다시 그리기 — setData 없이 표시만 갱신할 때(이벤트 미발화) */
	refresh() { this._draw(); },

	/** 읽기전용 — 이동·둘러보기는 되고 선택만 막는다(form 일괄 setReadOnly 편입) */
	setReadOnly(_bool) {
		this._readonly = (_bool === true || _bool === 'true');
		this.el.setAttribute('data-m-readonly', this._readonly ? 'true' : 'false');
	},
};

/*
 * Calendar — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Calendar extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, CALENDAR_EL_FACADE);
		div._comp = this;
		this._renderCalendar();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(calendarProto)) {
	Object.defineProperty(Calendar.prototype, _k, {
		value: calendarProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const CALENDAR_EL_FACADE = Component.buildElementFacade(Calendar);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('calendar', Calendar);
