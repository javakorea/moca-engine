/*
 * MOCA 날짜 유틸 — moca.$g.date (구현 오브젝트명 dateLib 은 내부/레거시 표기)
 * ---------------------------------------------------------------------------
 * ★ 두 가지 원칙만 알면 된다.
 *
 *  ① **시각은 언제나 서버 기준이다.**
 *     getToday() 는 브라우저 PC 시계가 아니라 서버 시각을 돌려준다. PC 시계는 사용자가 바꿀 수 있고
 *     실제로 몇 분씩 틀어진 PC 가 흔한데, 그걸로 등록일시·마감판정을 하면 에러 없이 조용히 틀린다.
 *     엔진이 화면 로드 때 서버시각을 1회 받아 "시차"만 저장하므로(→ ready), 이후 조회는 통신이 없다.
 *     서버 응답 전이거나 서버가 죽었으면 PC 시계로 폴백한다 — 화면이 멈추지는 않는다.
 *     ★ 받아오는 방법은 **HTTP `Date` 응답 헤더**다(백엔드 API 불필요 — ready 주석 참고).
 *       그래서 두 가지 성질이 따라온다:
 *         · 해상도가 **초 단위**다(±1초). 밀리초 정밀도가 필요한 업무엔 맞지 않는다.
 *         · 헤더는 GMT 라 **표시 시간대는 브라우저 것**이다 — 시각(instant)은 정확하지만,
 *           PC 의 시간대 설정이 서버와 다르면 자릿수가 그만큼 달라진다(해외 접속 등).
 *           서버 시간대의 벽시계가 그대로 필요해지면 그때 프로젝트 엔드포인트를 도입한다(docs/moca-engine.md §59).
 *
 *  ② **값은 어디서나 숫자 문자열**이다 — yyyyMMdd(일자) · yyyyMM(연월) · yyyyMMddHHmmss(일시).
 *     Date 객체를 주고받지 않는다. 그리드·폼 값과 DB 컬럼이 전부 이 문자열이라 변환 왕복이 없어야 한다.
 *
 * 표시 형식은 **한 곳에서** 정한다 — getToday(pattern) / format(value, pattern).
 *     getToday()                     → '20260731'
 *     getToday('yyyy/MM/dd')         → '2026/07/31'
 *     getToday('yyyy년 M월 d일 (E)')  → '2026년 7월 31일 (금)'
 *     getToday('yyyyMMddHHmmss')     → '20260731153012'   (현재일시)
 *     getToday('HH:mm:ss')           → '15:30:12'         (현재시각)
 *     format('20260731', 'yyyy.MM.dd')
 *
 * 공개 API 목록·설명의 단일 소스는 catalog.js 의 globals['$g.date'] 다.
 * ★ 함수를 추가하면 catalog.js 에도 등재한다 — 등재하지 않으면 API 문서에 안 나오고,
 *   화면 개발자는 없는 줄 알고 같은 로직을 화면에 또 쓴다(CLAUDE.md checkboxGroup 사고와 같은 부류).
 *
 * 2026-07-31 정리 — 35종을 23종으로 줄이고 서버시간을 기본값으로 삼았다(docs/moca-engine.md §59).
 *   getDate/getServerToday/getServerTime/getServerDateTime/makeDateFormat/addDayFormat/getDay
 *                          → getToday(pattern) · format(value, pattern) 로 흡수
 *   syncServerTime/isServerTimeSynced/getServerZone/getServerNow/getServerEpoch → 내부화(+ ready)
 *   gfn_* 접두 제거          → isDate · isTime · isLeapYear · pad2 · getMonthDays · getDow
 *   addMonth(y,m,d,n)+gfn_addMonth(ymd,n,type) → addMonth(ymd, n) 하나
 *   minusDates → diffDays · getMonthTerm → diffMonths
 *   compareDate 삭제 — 같은 자릿수 숫자문자열이라 그냥 from > to 로 비교하면 된다
 *   삭제(호출하면 죽던 코드): isDate 구버전(objString) · getYears(WebSquare) · getQuarterTerm(f,t) 중복정의
 *   삭제(사용 0·대체 있음): gfn_isDate8 · gfn_isTime4 · gfn_getLastDateNum · gfn_addDate · addToDay · calcToday · getQuarter · years
 */
/* ══ 음력(태음태양력) 계산 — 아래 getLunar/getSolar/formatLunar 의 내부 배관 ═══════════════════
 *
 * ★ 왜 「음력표」가 아니라 「계산」인가
 *   흔히 쓰는 1900~2100 음력표(lunarInfo 16진 배열)는 **중국 기준**이라 한국 음력(KASI)과 드물게
 *   하루가 어긋난다. 합삭(달이 태양과 겹치는 순간)이 드는 「날」을 어느 표준시로 판정하느냐가 다르기
 *   때문이다 — 중국 UTC+8, 한국 UTC+9. 합삭 시각이 두 시간대의 자정 사이에 떨어지면 그 달의 1일이
 *   나라별로 하루 달라진다. 음력은 제사·생신에 쓰므로 하루 오차는 그냥 오답이다.
 *   그래서 표를 베끼지 않고 **KST 기준으로 합삭과 중기를 직접 계산**한다. 표가 없으니 연도 제한도 없다.
 *
 * ★ 음력 규칙 (한국·중국 공통)
 *   ① 합삭이 드는 날이 그 달의 1일이다.
 *   ② 동지가 든 달이 11월이다.
 *   ③ 동지달에서 다음 동지달까지 달이 13개면 윤년이고,
 *      그중 「중기(태양황경이 30°의 배수가 되는 절기)가 하나도 없는 첫 달」이 윤달이다.
 *
 * ★ 정확도 — 합삭은 Meeus 『Astronomical Algorithms』 49장(주기항 + 행성 섭동항)이라 오차가 분 단위,
 *   태양황경은 25장 저정밀식으로 0.01° 이내(중기 시각 오차 약 15분)다. 날짜 경계를 가르는 데는
 *   충분하지만, 합삭·중기가 자정 몇 분 이내에 떨어지는 극히 드문 해에는 하루 차이가 날 수 있다.
 *   그런 날짜가 보고되면 여기를 고치면 된다 — 표와 달리 고칠 대상이 한 곳이다.
 */
const lunarCalc = (function () {
	var RAD = Math.PI / 180;
	var SYNODIC = 29.530588861;     // 삭망월 평균 길이(일)
	var KST = 9 / 24;               // 한국 표준시 = UTC+9

	function sin(pDeg) { return Math.sin(pDeg * RAD); }

	/* 그레고리력 → 율리우스일(JD, 0시 UT 기준). Meeus 7.1 */
	function toJd(pY, pM, pD) {
		var y = pY, m = pM;
		if (m <= 2) { y -= 1; m += 12; }
		var a = Math.floor(y / 100);
		var b = 2 - a + Math.floor(a / 4);
		return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + pD + b - 1524.5;
	}

	/* 율리우스일 → {y,m,d}. Meeus 7 역변환 */
	function fromJd(pJd) {
		var z = Math.floor(pJd + 0.5), f = pJd + 0.5 - z, a = z;
		if (z >= 2299161) { var al = Math.floor((z - 1867216.25) / 36524.25); a = z + 1 + al - Math.floor(al / 4); }
		var b = a + 1524, c = Math.floor((b - 122.1) / 365.25), d = Math.floor(365.25 * c);
		var e = Math.floor((b - d) / 30.6001);
		var day = b - d - Math.floor(30.6001 * e) + f;
		var mon = (e < 14) ? e - 1 : e - 13;
		return { y: (mon > 2) ? c - 4716 : c - 4715, m: mon, d: Math.floor(day) };
	}

	/* ΔT(역학시 − 세계시) 근사, 초. Espenak·Meeus.
	   70초 남짓이라 평소엔 무시해도 되지만, 합삭이 자정 직전인 해에는 이것 하나로 날짜가 갈린다. */
	function deltaT(pYear) {
		var t;
		if (pYear >= 2005 && pYear < 2050) { t = pYear - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
		if (pYear >= 1986 && pYear < 2005) { t = pYear - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t + 0.000651814 * Math.pow(t, 4) + 0.00002373599 * Math.pow(t, 5); }
		if (pYear >= 1961 && pYear < 1986) { t = pYear - 1975; return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718; }
		if (pYear >= 1941 && pYear < 1961) { t = pYear - 1950; return 29.07 + 0.407 * t - t * t / 233 + t * t * t / 2547; }
		if (pYear >= 1920 && pYear < 1941) { t = pYear - 1920; return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t * t * t; }
		if (pYear >= 1900 && pYear < 1920) { t = pYear - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t * t * t - 0.000197 * Math.pow(t, 4); }
		if (pYear >= 2050 && pYear <= 2150) { t = (pYear - 1820) / 100; return -20 + 32 * t * t - 0.5628 * (2150 - pYear); }
		t = (pYear - 1820) / 100; return -20 + 32 * t * t;
	}

	/* k 번째 합삭의 JDE(역학시). Meeus 49장 */
	function newMoonJde(pK) {
		var k = pK, T = k / 1236.85, T2 = T * T, T3 = T2 * T, T4 = T3 * T;
		var jde = 2451550.09766 + SYNODIC * k + 0.00015437 * T2 - 0.000000150 * T3 + 0.00000000073 * T4;
		var E  = 1 - 0.002516 * T - 0.0000074 * T2;
		var M  = 2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3;
		var Mp = 201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4;
		var F  = 160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4;
		var Om = 124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3;
		jde += -0.40720 * sin(Mp)          + 0.17241 * E * sin(M)
		    +   0.01608 * sin(2 * Mp)      + 0.01039 * sin(2 * F)
		    +   0.00739 * E * sin(Mp - M)  - 0.00514 * E * sin(Mp + M)
		    +   0.00208 * E * E * sin(2 * M)
		    -   0.00111 * sin(Mp - 2 * F)  - 0.00057 * sin(Mp + 2 * F)
		    +   0.00056 * E * sin(2 * Mp + M) - 0.00042 * sin(3 * Mp)
		    +   0.00042 * E * sin(M + 2 * F)  + 0.00038 * E * sin(M - 2 * F)
		    -   0.00024 * E * sin(2 * Mp - M) - 0.00017 * sin(Om)
		    -   0.00007 * sin(Mp + 2 * M)  + 0.00004 * sin(2 * Mp - 2 * F)
		    +   0.00004 * sin(3 * M)       + 0.00003 * sin(Mp + M - 2 * F)
		    +   0.00003 * sin(2 * Mp + 2 * F) - 0.00003 * sin(Mp + M + 2 * F)
		    +   0.00003 * sin(Mp - M + 2 * F) - 0.00002 * sin(Mp - M - 2 * F)
		    -   0.00002 * sin(3 * Mp + M)  + 0.00002 * sin(4 * Mp);
		var A = [299.77 + 0.107408 * k - 0.009173 * T2, 251.88 + 0.016321 * k, 251.83 + 26.651886 * k,
		         349.42 + 36.412478 * k, 84.66 + 18.206239 * k, 141.74 + 53.303771 * k, 207.14 + 2.453732 * k,
		         154.84 + 7.306860 * k, 34.52 + 27.261239 * k, 207.19 + 0.121824 * k, 291.34 + 1.844379 * k,
		         161.72 + 24.198154 * k, 239.56 + 25.513099 * k, 331.55 + 3.592518 * k];
		var W = [0.000325, 0.000165, 0.000164, 0.000126, 0.000110, 0.000062, 0.000060,
		         0.000056, 0.000047, 0.000042, 0.000040, 0.000037, 0.000035, 0.000023];
		for (var i = 0; i < A.length; i++) jde += W[i] * sin(A[i]);
		return jde;
	}

	/* JDE → KST 기준 「날짜번호」(자정에서 자정까지가 정수 하나).
	   음력은 시각이 아니라 **날**을 세는 역법이라 비교는 전부 이 정수로 한다. */
	function dayNo(pJde, pYearHint) { return Math.floor(pJde - deltaT(pYearHint) / 86400 + KST + 0.5); }

	/* 태양의 겉보기 황경(도). Meeus 25장 저정밀식 */
	function sunLon(pJde) {
		var T = (pJde - 2451545) / 36525, T2 = T * T;
		var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T2;
		var M  = 357.52911 + 35999.05029 * T - 0.0001537 * T2;
		var C  = (1.914602 - 0.004817 * T - 0.000014 * T2) * sin(M)
		       + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
		var lon = L0 + C - 0.00569 - 0.00478 * sin(125.04 - 1934.136 * T);
		return ((lon % 360) + 360) % 360;
	}

	/* 태양황경이 pDeg 가 되는 시각(JDE) — pFromJde 근처에서 이분법 */
	function termJde(pFromJde, pDeg) {
		var diff = function (jde) { return ((((sunLon(jde) - pDeg + 180) % 360) + 360) % 360) - 180; };
		var lo = pFromJde, hi = pFromJde, guard = 0;
		while (diff(hi) > 0 && guard++ < 400) hi -= 1;
		guard = 0;
		while (diff(hi) < 0 && guard++ < 400) { lo = hi; hi += 1; }
		for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (diff(mid) < 0) lo = mid; else hi = mid; }
		return (lo + hi) / 2;
	}

	/* [시작일, 마지막날] 안에 중기(황경 30°의 배수)가 있는가 */
	function hasMajorTerm(pStart, pEnd, pHint) {
		var jde = pStart - 0.5 - KST + deltaT(pHint) / 86400;
		var next = Math.ceil(sunLon(jde) / 30) * 30;
		if (next >= 360) next -= 360;
		var t = dayNo(termJde(jde, next), pHint);
		return t >= pStart && t <= pEnd;
	}

	function kNear(pJd) { return Math.round((pJd - 2451550.09766) / SYNODIC); }

	/* 한 「세(歲)」 — 동지달(11월)에서 다음 동지달 직전까지의 달 목록 */
	function buildSui(pWsYear) {
		var ws0 = dayNo(termJde(toJd(pWsYear, 12, 21), 270), pWsYear);
		var ws1 = dayNo(termJde(toJd(pWsYear + 1, 12, 21), 270), pWsYear + 1);
		var startK = function (pDayNo, pHint) {
			var k = kNear(pDayNo - 0.5);
			while (dayNo(newMoonJde(k), pHint) > pDayNo) k--;
			while (dayNo(newMoonJde(k + 1), pHint) <= pDayNo) k++;
			return k;
		};
		var k0 = startK(ws0, pWsYear), cnt = startK(ws1, pWsYear + 1) - k0;
		var starts = [];
		for (var i = 0; i <= cnt; i++) starts.push(dayNo(newMoonJde(k0 + i), pWsYear));

		/* 윤달 — 달이 **13개**면 윤년이고 중기 없는 첫 달이 윤달.
		   j 는 1부터: 동지달 자신은 정의상 반드시 11월이라 윤달 후보가 아니다.
		   두 번째 인자는 그 달의 **마지막 날**이다 — 다음 달 시작일을 넘기면 구간이 하루 길어져
		   다음 달 1일의 중기까지 세고, 결국 어느 달도 「중기 없음」이 되지 않아 윤달이 영영 안 잡힌다. */
		var leapIdx = -1;
		if (cnt === 13) {
			for (var j = 1; j < 13; j++) {
				if (!hasMajorTerm(starts[j], starts[j + 1] - 1, pWsYear)) { leapIdx = j; break; }
			}
		}
		var months = [], no = 11, yr = pWsYear;
		for (var m = 0; m < cnt; m++) {
			if (m === leapIdx && months.length) {
				var p = months[months.length - 1];
				months.push({ start: starts[m], end: starts[m + 1] - 1, no: p.no, ly: p.ly, leap: true });
				continue;
			}
			months.push({ start: starts[m], end: starts[m + 1] - 1, no: no, ly: yr, leap: false });
			if (no === 12) { no = 1; yr += 1; } else { no += 1; }
		}
		return months;
	}

	var cache = {};
	function sui(pWsYear) { return cache[pWsYear] || (cache[pWsYear] = buildSui(pWsYear)); }

	return {
		toJd: toJd, fromJd: fromJd, sui: sui,
		/* 양력 날짜번호가 속한 세를 찾는다 */
		suiFor: function (pDayNo, pYear) {
			for (var y = pYear; y >= pYear - 1; y--) {
				var mo = sui(y - 1);
				if (pDayNo >= mo[0].start && pDayNo <= mo[mo.length - 1].end) return mo;
			}
			return sui(pYear);
		}
	};
})();

const dateLib = {

	/* ══ 서버시간 동기화 (내부 배관 — 화면은 ready() 만 알면 된다) ══════════════════ */

	_offset:  null,   // 서버 시각 - 클라이언트 시계 (ms). null = 아직 동기화 전
	_syncing: null,   // 진행 중인 동기화 Promise (동시 호출은 여기에 합류)
	_failAt:  0,      // 마지막 실패 시각 — 실패 직후 재시도 폭주 방지(60초)

	/**
	 * 서버시간 동기화가 끝날 때까지 기다린다(이미 됐으면 즉시).
	 * 엔진이 date.js 를 로드할 때 자동으로 걸어 두므로 화면이 부를 일은 거의 없다 —
	 * 저장 직전처럼 "반드시 서버시각이어야" 하는 지점에서만 await 한다.
	 *
	 * ★ 백엔드 API 를 쓰지 않는다 — 같은 출처로 HEAD 요청 하나를 보내고 **HTTP `Date` 응답 헤더**를 읽는다.
	 *   모든 HTTP 응답에 서버가 찍어 보내는 표준 헤더라(RFC 9110) 프로젝트가 엔드포인트를 만들 필요도,
	 *   엔진이 그 주소를 알 필요도 없다. MOCA 가 프론트 모듈로만 남는 이유(docs/moca-engine.md §59·§62).
	 *
	 * @param <Boolean> force 시차를 버리고 다시 받는다(오래 열어둔 화면 등)
	 * @return <Promise<Number|null>> 시차(ms). 실패 시 null (이후 조회는 PC 시계로 폴백)
	 */
	ready (force) {
	    if (!force && this._offset !== null) return Promise.resolve(this._offset);
	    if (this._syncing) return this._syncing;
	    if (!force && this._failAt && (Date.now() - this._failAt) < 60000) return Promise.resolve(null);

	    var self = this;
	    var t0   = Date.now();
	    this._syncing = Promise.race([
	        /* 본문 없이 헤더만 받는다(HEAD) + 캐시 금지 — 캐시된 응답을 받으면 과거 Date 가 온다.
	           대상은 현재 문서 자신이라 프로젝트마다 다른 주소를 알 필요가 없다. */
	        fetch(location.href, { method: 'HEAD', cache: 'no-store' }),
	        new Promise(function(_, rej) { setTimeout(function() { rej(new Error('서버시간 응답 지연')); }, 2000); })
	    ]).then(function(res) {
	        var serverMs = Date.parse(res && res.headers ? res.headers.get('Date') : '');
	        if (isNaN(serverMs)) throw new Error('Date 응답 헤더가 없다');
	        // 서버가 시각을 찍은 순간 ≈ 요청 시작 + 왕복지연의 절반
	        var mid = t0 + (Date.now() - t0) / 2;
	        self._offset  = serverMs - mid;
	        self._failAt  = 0;
	        self._syncing = null;
	        return self._offset;
	    }).catch(function(e) {
	        self._syncing = null;
	        self._failAt  = Date.now();
	        console.warn('[moca.$g.date] 서버시간 동기화 실패 — PC 시계로 대체한다.', e);
	        return null;
	    });
	    return this._syncing;
	},

	/** 현재시각 Date (서버 기준. 미동기화면 PC 시계 + 백그라운드 동기화 시작) */
	_now () {
	    if (this._offset === null) { this.ready(); return new Date(); }
	    return new Date(Date.now() + this._offset);
	},

	/** 값(Date | 숫자문자열) → 자리별 조각. 없는 자리는 월·일 01, 시각 00 으로 채운다. */
	_parts (value) {
	    var d;
	    if (value instanceof Date) {
	        d = value;
	    } else {
	        var v = String(value == null ? '' : value).replace(/[^0-9]/g, '');
	        d = new Date(+v.substr(0, 4), (+v.substr(4, 2) || 1) - 1, +v.substr(6, 2) || 1,
	                     +v.substr(8, 2) || 0, +v.substr(10, 2) || 0, +v.substr(12, 2) || 0);
	    }
	    return { yyyy: String(d.getFullYear()), M: String(d.getMonth() + 1), d: String(d.getDate()),
	             H: d.getHours(), m: d.getMinutes(), s: d.getSeconds(), dow: d.getDay() };
	},

	/* ══ 오늘·지금 / 표시 형식 ═══════════════════════════════════════════════════ */

	_DOW_KO: ['일', '월', '화', '수', '목', '금', '토'],

	/**
	 * 값을 표시 형식으로 바꾼다. 형식 토큰이 하나도 없으면 그 문자열을 구분자로 본다('-' → 2026-07-31).
	 *
	 * 토큰: yyyy 연 · yy 연2자리 · MM 월(2) · M 월 · dd 일(2) · d 일 · HH 시 · mm 분 · ss 초 · E 요일(금) · EEEE 요일(금요일)
	 *
	 * @param <String|Date> value 숫자문자열(yyyyMMdd 등) 또는 Date
	 * @param <String> pattern 표시 형식 (미지정 시 yyyyMMdd)
	 * @return <String>
	 */
	format (value, pattern) {
	    var p = this._parts(value);
	    var f = (pattern == null || pattern === '') ? 'yyyyMMdd' : String(pattern);
	    var TOKEN = /EEEE|E|yyyy|yy|MM|M|dd|d|HH|mm|ss/g;

	    if (!TOKEN.test(f)) f = 'yyyy' + f + 'MM' + f + 'dd';   // 구분자만 준 경우(하위호환)
	    TOKEN.lastIndex = 0;

	    var self = this;
	    return f.replace(TOKEN, function(t) {
	        switch (t) {
	            case 'yyyy': return p.yyyy;
	            case 'yy':   return p.yyyy.slice(2);
	            case 'MM':   return self.pad2(p.M);
	            case 'M':    return p.M;
	            case 'dd':   return self.pad2(p.d);
	            case 'd':    return p.d;
	            case 'HH':   return self.pad2(p.H);
	            case 'mm':   return self.pad2(p.m);
	            case 'ss':   return self.pad2(p.s);
	            case 'E':    return self._DOW_KO[p.dow];
	            case 'EEEE': return self._DOW_KO[p.dow] + '요일';
	        }
	        return t;
	    });
	},

	/**
	 * 오늘(지금) — 서버 기준. 형식 토큰을 주면 시각까지 뽑을 수 있다.
	 *
	 * @param <String> pattern 표시 형식 (미지정 시 yyyyMMdd) 예) 'yyyy/MM/dd' · 'HH:mm:ss' · 'yyyyMMddHHmmss'
	 * @return <String>
	 */
	getToday (pattern) {
	    return this.format(this._now(), pattern);
	},

	/* ══ 가감 ════════════════════════════════════════════════════════════════════ */

	/**
	 * 일 가감.
	 * @param <String> pYmd yyyyMMdd · @param <Number> pOffset 더할 일수(음수 가능)
	 * @return <String> yyyyMMdd
	 */
	addDay (pYmd, pOffset) {
	    var d = new Date(+pYmd.substr(0, 4), +pYmd.substr(4, 2) - 1, +pYmd.substr(6, 2) + Number(pOffset));
	    return this.format(d);
	},

	/**
	 * 월 가감 — 말일을 넘기면 그 달 말일로 맞춘다(1/31 + 1개월 = 2/28).
	 * @param <String> pYmd yyyyMMdd · @param <Number> pOffset 더할 월수(음수 가능)
	 * @return <String> yyyyMMdd
	 */
	addMonth (pYmd, pOffset) {
	    var ym  = this.addYm(pYmd.substr(0, 6), pOffset);
	    var dd  = Math.min(+pYmd.substr(6, 2) || 1, this.getMonthDays(ym));
	    return ym + this.pad2(dd);
	},

	/**
	 * 연월 가감.
	 * @param <String> pYm yyyyMM · @param <Number> pOffset 더할 월수(음수 가능)
	 * @return <String> yyyyMM
	 */
	addYm (pYm, pOffset) {
	    var y = +pYm.substr(0, 4);
	    var m = +pYm.substr(4, 2) - 1 + Number(pOffset);
	    y += Math.floor(m / 12);
	    return String(y) + this.pad2(((m % 12) + 12) % 12 + 1);
	},

	/* ══ 기간 ════════════════════════════════════════════════════════════════════ */

	/**
	 * 두 일자의 차이(일수). 같은 자릿수 문자열끼리의 앞뒤 비교는 그냥 from > to 로 하면 된다.
	 * @return <Number> to - from (일)
	 */
	diffDays (pFromYmd, pToYmd) {
	    var f = new Date(+pFromYmd.substr(0, 4), +pFromYmd.substr(4, 2) - 1, +pFromYmd.substr(6, 2));
	    var t = new Date(+pToYmd.substr(0, 4),   +pToYmd.substr(4, 2) - 1,   +pToYmd.substr(6, 2));
	    return Math.round((t - f) / 86400000);
	},

	/**
	 * 두 연월 사이 개월 수 — 양끝을 포함한다(202601~202603 = 3).
	 * @return <Number> from > to 면 0
	 */
	diffMonths (pFromYm, pToYm) {
	    if (String(pFromYm) > String(pToYm)) return 0;
	    return (+pToYm.substr(0, 4) - +pFromYm.substr(0, 4)) * 12
	         + (+pToYm.substr(4, 2) - +pFromYm.substr(4, 2)) + 1;
	},

	/* ══ 경계일 (월 · 주 · 분기 · 연) ════════════════════════════════════════════ */

	/** 그 달 1일 → yyyyMMdd */
	getFirstDayOfMonth (pYmd) {
	    return pYmd.substr(0, 6) + '01';
	},

	/** 그 달 말일 → yyyyMMdd */
	getLastDayOfMonth (pYmd) {
	    var ym = pYmd.substr(0, 6);
	    return ym + this.pad2(this.getMonthDays(ym));
	},

	/** 그 달의 날 수(28~31) — 일자 문자열이 필요하면 getLastDayOfMonth */
	getMonthDays (pYm) {
	    return new Date(+pYm.substr(0, 4), +pYm.substr(4, 2), 0).getDate();
	},

	/** 그 해 1월 1일 → yyyyMMdd */
	getFirstDayOfYear (pYmd) {
	    return pYmd.substr(0, 4) + '0101';
	},

	/** 그 해 12월 31일 → yyyyMMdd */
	getLastDayOfYear (pYmd) {
	    return pYmd.substr(0, 4) + '1231';
	},

	/**
	 * 그 주의 일요일(pIsStart=true) 또는 토요일(false).
	 * @return <String> yyyyMMdd
	 */
	getWeekTerm (pYmd, pIsStart) {
	    var dow = this.getDow(pYmd);
	    return this.addDay(pYmd, pIsStart ? -dow : (6 - dow));
	},

	/**
	 * 그 분기의 시작·종료일.
	 * @return <Object> { from:'yyyyMMdd', to:'yyyyMMdd' }
	 */
	getQuarterTerm (pYmd) {
	    var yyyy = pYmd.substr(0, 4);
	    var q    = Math.floor((+pYmd.substr(4, 2) - 1) / 3);
	    return { from: yyyy + this.pad2(q * 3 + 1) + '01',
	             to:   this.getLastDayOfMonth(yyyy + this.pad2(q * 3 + 3) + '01') };
	},

	/* ══ 요일 · 달력 ═════════════════════════════════════════════════════════════ */

	/** 요일 번호 (0=일 ~ 6=토). 요일 이름은 format 의 E/EEEE 토큰 */
	getDow (pYmd) {
	    return new Date(+pYmd.substr(0, 4), +pYmd.substr(4, 2) - 1, +pYmd.substr(6, 2)).getDay();
	},

	/**
	 * 해당 월의 월간 달력 매트릭스 — 7열×6주 고정 42칸.
	 * 첫 칸은 그 월 1일이 속한 주의 일요일(이웃달 날짜 포함), 항상 42칸이라 월마다 달력 높이가 일정하다.
	 * 렌더링은 화면 몫 — 여기는 데이터만.
	 *
	 * @param <String> pYm yyyyMM
	 * @return <Array> [{ ymd, dd:일(Number), dow:요일(0=일~6=토), inMonth:해당월여부, today:오늘여부 }] × 42
	 */
	getMonthMatrix (pYm) {
	    var y = +pYm.substr(0, 4), m = +pYm.substr(4, 2) - 1;
	    var start = new Date(y, m, 1 - new Date(y, m, 1).getDay());
	    var today = this.getToday();
	    var list  = [];
	    for (var i = 0; i < 42; i++) {
	        var d   = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
	        var ymd = this.format(d);
	        list.push({ ymd: ymd, dd: d.getDate(), dow: d.getDay(),
	                    inMonth: d.getMonth() === m, today: ymd === today });
	    }
	    return list;
	},

	/* ══ 달력 일자범위 (컴포넌트 공통 규약) ══════════════════════════════════════ */

	CAL_DATE_MIN: '19720101',
	CAL_DATE_MAX: '20401231',

	/**
	 * 그 요소에 적용될 일자범위를 우선순위대로 해석한다.
	 * 엔진 기본 < mconfig.calendarDateRange < data-m-datemin/datemax
	 *
	 * @param <Element> pEl 달력 컴포넌트 요소(없으면 엔진 기본값·mconfig 만 반영)
	 * @return <Object> { min:'yyyyMMdd', max:'yyyyMMdd' }
	 */
	getDateRange (pEl) {
	    var cfg = (typeof mconfig !== 'undefined' && mconfig.calendarDateRange) || {};
	    var d = function (v) { return v ? String(v).replace(/[^0-9]/g, '') : ''; };
	    return {
	        min: d(pEl && pEl.getAttribute('data-m-datemin')) || d(cfg.min) || this.CAL_DATE_MIN,
	        max: d(pEl && pEl.getAttribute('data-m-datemax')) || d(cfg.max) || this.CAL_DATE_MAX
	    };
	},

	/**
	 * 값이 범위 안인가 — yyyy(4)/yyyyMM(6)/yyyyMMdd(8) 단위별로 min/max 를 같은 자릿수로 잘라 비교한다
	 * (동일 길이 숫자문자열 비교 = 수치 비교). 시각까지 있는 값(8자리 초과)은 날짜부만 본다.
	 * 그 외 자릿수는 판정 보류(=통과) — 완성되지 않은 입력을 막지 않기 위함이다.
	 */
	inRange (pValue, pMin, pMax) {
	    var v = String(pValue || '').replace(/[^0-9]/g, '');
	    var n = (v.length > 8) ? 8 : v.length;
	    if (n !== 4 && n !== 6 && n !== 8) return true;
	    v = v.substr(0, n);
	    return v >= String(pMin).substr(0, n) && v <= String(pMax).substr(0, n);
	},

	/* ══ 검증 · 보조 ═════════════════════════════════════════════════════════════ */

	/** 실재하는 날짜인가(윤년·말일 반영). 구분자(/-.)는 무시한다 예) '20260231' → false */
	isDate (pYmd) {
	    var v = String(pYmd || '').replace(/[^0-9]/g, '');
	    if (v.length !== 8) return false;
	    var m = +v.substr(4, 2), d = +v.substr(6, 2);
	    if (m < 1 || m > 12) return false;
	    return d >= 1 && d <= this.getMonthDays(v.substr(0, 6));
	},

	/** HHmm 4자리 시각 형식인가 */
	isTime (pHhmm) {
	    return /^([01][0-9]|2[0-3])[0-5][0-9]$/.test(String(pHhmm || ''));
	},

	/** 윤년인가 (yyyy 또는 yyyyMMdd) */
	isLeapYear (pYmd) {
	    var y = +String(pYmd).substr(0, 4);
	    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
	},

	/** 1자리 숫자 앞에 0 을 붙여 2자리로 — 날짜 문자열 조립의 기본 도구 */
	pad2 (pValue) {
	    var v = String(pValue);
	    return v.length === 1 ? '0' + v : v;
	},

	/* ══ 음력 (태음태양력) ═══════════════════════════════════════════════════════
	 * 계산 근거·정확도·한계는 파일 위쪽 lunarCalc 머리말 참조.
	 * 값은 KST 기준이라 **한국 음력**이다(중국 음력표를 쓰면 드물게 하루가 어긋난다). */

	/**
	 * 양력 → 음력. 구분자(/-.)는 무시한다.
	 * @param  <String> pYmd  양력 yyyyMMdd
	 * @return <Object|null>  { y:음력연, m:월(1~12), d:일, leap:윤달 여부 } — 형식이 아니면 null
	 * 예) moca.$g.date.getLunar('20260925') → { y:2026, m:8, d:15, leap:false }   // 추석
	 */
	getLunar (pYmd) {
	    var v = String(pYmd || '').replace(/[^0-9]/g, '');
	    if (v.length < 8) return null;
	    var y = +v.substr(0, 4);
	    var no = Math.floor(lunarCalc.toJd(y, +v.substr(4, 2), +v.substr(6, 2)) + 0.5);
	    var months = lunarCalc.suiFor(no, y);
	    for (var i = 0; i < months.length; i++) {
	        if (no >= months[i].start && no <= months[i].end) {
	            return { y: months[i].ly, m: months[i].no, d: no - months[i].start + 1, leap: months[i].leap };
	        }
	    }
	    return null;
	},

	/**
	 * 음력 → 양력. 음력 생일·기일을 그 해 양력으로 바꿀 때 쓴다.
	 * 그 해에 해당 윤달이 없으면(윤달은 몇 해에 한 번뿐) 같은 번호의 **평달**로 되돌린다 —
	 * null 을 주면 화면마다 폴백을 다시 짜게 되고, 실제 업무(음력 생일)에서 원하는 값도 평달이다.
	 * @param  <Object> pLunar { y, m, d, leap } — leap 생략 = 평달
	 * @return <String|null>   양력 yyyyMMdd — 그 달에 없는 날(29일까지인 달의 30일 등)이면 null
	 * 예) moca.$g.date.getSolar({ y:2026, m:8, d:15 }) → '20260925'
	 */
	getSolar (pLunar) {
	    var o = pLunar || {};
	    var ly = +o.y, lm = +o.m, ld = +o.d, leap = !!o.leap;
	    if (!ly || !lm || !ld) return null;
	    /* 음력 ly 년의 달들은 ly-1 동지에서 시작하는 세와 그 다음 세에 걸쳐 있다 */
	    var months = lunarCalc.sui(ly - 1).concat(lunarCalc.sui(ly));
	    var hit = null, plain = null;
	    for (var i = 0; i < months.length; i++) {
	        var mo = months[i];
	        if (mo.ly !== ly || mo.no !== lm) continue;
	        if (mo.leap === leap) { hit = mo; break; }
	        if (!mo.leap && !plain) plain = mo;
	    }
	    if (!hit) hit = plain;                                      // 그 해에 윤달이 없으면 평달로
	    if (!hit || ld > (hit.end - hit.start + 1)) return null;     // 그 달에 없는 날
	    var g = lunarCalc.fromJd(hit.start + ld - 1 - 0.5);
	    return String(g.y) + this.pad2(g.m) + this.pad2(g.d);
	},

	/**
	 * 양력을 음력 표기 문자열로 — 달력 칸·목록에 바로 넣는 용도.
	 * 토큰: yyyy(연 4자리) · MM(2자리 월) · M(월) · dd(2자리 일) · d(일) · L(윤달이면 '윤', 아니면 빈칸)
	 * @param  <String> pYmd      양력 yyyyMMdd
	 * @param  <String> pPattern  생략 시 'LM.d' (예: '8.15' · 윤달 '윤6.1')
	 * @return <String>           변환할 수 없으면 빈 문자열
	 * 예) moca.$g.date.formatLunar('20260925')                    → '8.15'
	 *     moca.$g.date.formatLunar('20260925', '음력 yyyy-MM-dd')  → '음력 2026-08-15'
	 */
	formatLunar (pYmd, pPattern) {
	    var l = this.getLunar(pYmd);
	    if (!l) return '';
	    var self = this;
	    return String(pPattern || 'LM.d').replace(/yyyy|MM|M|dd|d|L/g, function (t) {
	        switch (t) {
	            case 'yyyy': return String(l.y);
	            case 'MM':   return self.pad2(l.m);
	            case 'M':    return String(l.m);
	            case 'dd':   return self.pad2(l.d);
	            case 'd':    return String(l.d);
	            case 'L':    return l.leap ? '윤' : '';
	        }
	        return t;
	    });
	},

};

/* 모카 표준 표기 등록 — 화면·엔진은 moca.$g.date.* 로 쓴다(dateLib 식별자는 내부/레거시 겸 유지).
 * date.js 는 moca.js 이후에만 로드된다(_componentSrc 의존배열·_vendorSrc·_ensureVendors 전부).
 * 로드 즉시 서버시간 동기화를 시작한다 — 화면이 sync 를 신경 쓰지 않게 하는 것이 이 파일의 규약이다
 * (_ensureVendors 가 date.js 로드에 ready() 를 물려 두므로 화면 onpageload 시점엔 이미 서버 기준이다). */
if (window.moca && moca.$g) {
	moca.$g.date = dateLib;
	dateLib.ready();
}
