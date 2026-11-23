/*
 * MOCA 정밀 10진 연산 — moca.$g.dec (구현 오브젝트명 decLib 은 내부 표기)
 * ---------------------------------------------------------------------------
 * ★ 왜 필요한가 — 자바스크립트의 숫자는 **2진 부동소수점**(IEEE 754)이라 10진 소수를 정확히 담지 못한다.
 *
 *     0.1 + 0.2                     // 0.30000000000000004
 *     0.1 + 0.2 === 0.3             // false
 *     (1.005).toFixed(2)            // '1.00'   ← 반올림도 어긋난다
 *     1234.56 * 3                   // 3703.6800000000003
 *
 *   0.1 을 2진수로 쓰면 0.0001100110011… 로 무한히 반복된다(10진수에서 1/3 을 못 쓰는 것과 같다).
 *   그래서 저장되는 값은 0.1 이 아니라 "가장 가까운 2진수"이고, 더할수록 오차가 쌓인다.
 *   **이 오차는 에러를 내지 않는다** — 합계가 1원 틀린 채로 조용히 저장된다. 금액·수량·세액처럼
 *   틀리면 안 되는 값은 반드시 이 모듈로 계산한다.
 *
 * ★ 어떻게 푸는가 — 값을 「정수(BigInt) + 소수 자릿수」로 쪼개 **정수 연산**만 한다.
 *   1.05 는 {정수 105, 자릿수 2} 다. 정수에는 오차가 없으므로 +−× 는 완전히 정확하고,
 *   나눗셈만 자릿수와 반올림 방식을 정해서 끊는다(그것이 10진 나눗셈의 본질이다).
 *
 * ★ 값은 **문자열로 주고받는다.**
 *     moca.$g.dec.add(0.1, 0.2)     // '0.3'      ← 문자열
 *     moca.$g.dec.add('0.1', '0.2') // '0.3'
 *   입력은 숫자·문자열 아무거나 되고(콤마 포함 '1,234.5' 도 그대로 받는다), 결과는 언제나 문자열이다.
 *   ⚠ 결과를 Number 로 바꿔서 다시 계산에 넣지 않는다 — 그 순간 오차가 다시 들어온다.
 *     계산은 문자열로 이어 붙이고, Number 는 **표시·차트 등 마지막 단계**에서만 쓴다(toNumber).
 *
 * ★ 반올림 방식(mode) — 업무마다 다르므로 기본값에 기대지 말고 명시한다.
 *     'half-up'   (기본) 5 는 올린다 — 한국 상거래의 사사오입
 *     'half-even'       5 는 짝수 쪽으로 — 은행·회계(반복 합산 시 편향이 생기지 않는다)
 *     'floor'           작은 쪽(-∞ 방향)        'ceil'  큰 쪽(+∞ 방향)
 *     'down'            0 방향 절사             'up'    0 반대 방향
 *   ⚠ 음수에서 floor 와 down 은 다르다: -1.5 → floor -2, down -1.
 *
 * 공개 API 목록·설명의 단일 소스는 catalog.js 의 globals['$g.dec'] 다.
 * ★ 함수를 추가하면 catalog.js 에도 등재한다 — 등재하지 않으면 API 문서에 안 나오고,
 *   화면 개발자는 없는 줄 알고 같은 로직을 화면에 또 쓴다.
 */

/* ── 내부 표현: { n: BigInt(부호 포함 정수), s: Number(소수 자릿수) } ──
   값 = n / 10^s. 예) 1.05 → { n: 105n, s: 2 } */
const decCalc = (function () {

	function pow10(pExp) { return 10n ** BigInt(pExp); }

	/* 입력(숫자·문자열) → 내부 표현. 콤마는 제거하고 지수표기(1e-7)도 받는다. */
	function parse(pValue) {
		if (pValue && typeof pValue === 'object' && typeof pValue.n === 'bigint') return pValue;
		if (pValue === null || pValue === undefined || pValue === '') return { n: 0n, s: 0 };
		/* 숫자는 String() 으로 받는다 — 개발자가 적은 그대로의 10진 표기가 나온다(String(0.1) === '0.1').
		   이미 오차가 낀 숫자(0.1+0.2 의 결과 등)를 넣으면 그 오차를 그대로 읽는다 — 쓰레기가 들어오면
		   쓰레기가 나간다. 그래서 계산 중간값은 Number 로 되돌리지 말라고 하는 것이다(머리말). */
		var _str = String(pValue).trim().replace(/,/g, '');
		var _m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(_str);
		if (!_m || (!_m[2] && !_m[3])) throw new Error('moca.$g.dec: 숫자로 볼 수 없는 값 — ' + _str);
		var _sign = _m[1] === '-' ? '-' : '';
		var _int = _m[2] || '', _frac = _m[3] || '', _exp = _m[4] ? parseInt(_m[4], 10) : 0;
		var _digits = (_int + _frac) || '0';
		var _n = BigInt(_sign + _digits);
		var _s = _frac.length - _exp;
		if (_s < 0) { _n *= pow10(-_s); _s = 0; }      // 1e3 처럼 자릿수가 음수면 정수 쪽으로 흡수
		return { n: _n, s: _s };
	}

	/* 두 값을 같은 자릿수로 맞춘다(정수 확대라 오차 없음) */
	function align(pA, pB) {
		var _s = Math.max(pA.s, pB.s);
		return [pA.n * pow10(_s - pA.s), pB.n * pow10(_s - pB.s), _s];
	}

	/* 정수 나눗셈 + 반올림 — 10진 반올림의 전부가 여기에 있다.
	   나머지의 2배를 제수와 비교해 「절반을 넘었는가」를 판정한다(분수 비교를 정수로 바꾼 것). */
	function divRound(pQ, pD, pMode) {
		if (pD === 0n) throw new Error('moca.$g.dec: 0 으로 나눌 수 없다');
		var _neg = (pQ < 0n) !== (pD < 0n);
		var _q = pQ < 0n ? -pQ : pQ, _d = pD < 0n ? -pD : pD;
		var _quo = _q / _d, _rem = _q % _d;
		if (_rem !== 0n) {
			var _twice = _rem * 2n, _inc;
			switch (pMode) {
				case 'down':      _inc = false; break;                                  // 0 방향 절사
				case 'up':        _inc = true;  break;                                  // 0 반대 방향
				case 'floor':     _inc = _neg;  break;                                  // -∞ 방향
				case 'ceil':      _inc = !_neg; break;                                  // +∞ 방향
				case 'half-down': _inc = _twice > _d; break;
				case 'half-even': _inc = _twice > _d || (_twice === _d && (_quo % 2n) === 1n); break;
				default:          _inc = _twice >= _d;                                  // 'half-up'(기본)
			}
			if (_inc) _quo += 1n;
		}
		return _neg ? -_quo : _quo;
	}

	/* 내부 표현 → 문자열. 자릿수만큼 소수점을 찍는다(round 로 정한 자릿수의 끝 0 은 남긴다 — 금액 '1.10') */
	function str(pDec) {
		var _neg = pDec.n < 0n;
		var _abs = (_neg ? -pDec.n : pDec.n).toString();
		if (pDec.s === 0) return (_neg ? '-' : '') + _abs;
		while (_abs.length <= pDec.s) _abs = '0' + _abs;
		var _out = _abs.slice(0, _abs.length - pDec.s) + '.' + _abs.slice(_abs.length - pDec.s);
		return (_neg && pDec.n !== 0n ? '-' : '') + _out;
	}

	function addDec(pA, pB) { var a = align(pA, pB); return { n: a[0] + a[1], s: a[2] }; }
	function mulDec(pA, pB) { return { n: pA.n * pB.n, s: pA.s + pB.s }; }

	function roundDec(pDec, pScale, pMode) {
		var _sc = pScale === undefined ? 0 : (pScale | 0);
		if (pDec.s <= _sc) return { n: pDec.n * pow10(_sc - pDec.s), s: _sc };
		return { n: divRound(pDec.n, pow10(pDec.s - _sc), pMode), s: _sc };
	}

	return { parse: parse, str: str, addDec: addDec, mulDec: mulDec, roundDec: roundDec, divRound: divRound, pow10: pow10 };
})();

/* 공개 API — 화면·엔진은 moca.$g.dec.* 로 쓴다 */
const decLib = {

	/**
	 * 더하기 — 인자를 몇 개든 받는다(중첩 호출을 줄이려는 의도).
	 * @param  <Number|String> ...  더할 값들
	 * @return <String>             정확한 합
	 * 예) moca.$g.dec.add(0.1, 0.2)          // '0.3'   (일반 연산은 0.30000000000000004)
	 *     moca.$g.dec.add('1,234.5', 0.5)    // '1235.0'
	 */
	add () {
		var _r = { n: 0n, s: 0 };
		for (var i = 0; i < arguments.length; i++) _r = decCalc.addDec(_r, decCalc.parse(arguments[i]));
		return decCalc.str(_r);
	},

	/**
	 * 빼기 (a - b)
	 * 예) moca.$g.dec.sub(0.3, 0.1)   // '0.2'
	 */
	sub (pA, pB) {
		var _b = decCalc.parse(pB);
		return decCalc.str(decCalc.addDec(decCalc.parse(pA), { n: -_b.n, s: _b.s }));
	},

	/**
	 * 곱하기 — 인자를 몇 개든 받는다. 자릿수는 각 값의 자릿수 합이다(오차 없음).
	 * 예) moca.$g.dec.mul(1234.56, 3)        // '3703.68'  (일반 연산은 3703.6800000000003)
	 *     moca.$g.dec.mul(단가, 수량, 1.1)
	 */
	mul () {
		var _r = { n: 1n, s: 0 };
		for (var i = 0; i < arguments.length; i++) _r = decCalc.mulDec(_r, decCalc.parse(arguments[i]));
		return decCalc.str(_r);
	},

	/**
	 * 나누기 — 나눗셈만은 **끊을 자릿수를 정해야** 답이 정해진다(1/3 은 끝나지 않는다).
	 * @param  <Number|String> pA, pB  피제수 · 제수(0 이면 오류)
	 * @param  <Number> pScale         소수 자릿수 (생략 10)
	 * @param  <String> pMode          반올림 방식 (생략 'half-up' — 머리말 참조)
	 * @return <String>
	 * 예) moca.$g.dec.div(1, 3, 4)              // '0.3333'
	 *     moca.$g.dec.div(총액, 인원, 0, 'down') // 1원 단위 절사(남는 금액은 따로 처리)
	 */
	div (pA, pB, pScale, pMode) {
		var _a = decCalc.parse(pA), _b = decCalc.parse(pB);
		var _sc = pScale === undefined ? 10 : (pScale | 0);
		/* a/b 를 소수 _sc 자리까지: (a.n × 10^(b.s+_sc)) / (b.n × 10^a.s) */
		return decCalc.str({ n: decCalc.divRound(_a.n * decCalc.pow10(_b.s + _sc), _b.n * decCalc.pow10(_a.s), pMode), s: _sc });
	},

	/**
	 * 배열 합계 — 그리드 행 배열을 그대로 넘길 수 있다.
	 * @param  <Array>  pList  값 배열, 또는 객체 배열
	 * @param  <String> pKey   객체 배열일 때 합산할 필드명
	 * @return <String>
	 * 예) moca.$g.dec.sum([0.1, 0.2, 0.3])                  // '0.6'
	 *     moca.$g.dec.sum($p.get('grd_list').getData(), 'AMT')
	 */
	sum (pList, pKey) {
		var _r = { n: 0n, s: 0 };
		var _l = pList || [];
		for (var i = 0; i < _l.length; i++) {
			var _v = pKey ? (_l[i] || {})[pKey] : _l[i];
			if (_v === null || _v === undefined || _v === '') continue;
			_r = decCalc.addDec(_r, decCalc.parse(_v));
		}
		return decCalc.str(_r);
	},

	/**
	 * 반올림 — 자릿수의 끝 0 을 남긴다(금액 표시에 그대로 쓸 수 있게).
	 * @param  <Number|String> pValue
	 * @param  <Number> pScale  소수 자릿수 (생략 0)
	 * @param  <String> pMode   반올림 방식 (생략 'half-up')
	 * @return <String>
	 * 예) moca.$g.dec.round(1.005, 2)            // '1.01'   (toFixed 는 '1.00' 이 된다)
	 *     moca.$g.dec.round(1.1, 2)              // '1.10'
	 *     moca.$g.dec.round(부가세, 0, 'floor')   // 원 단위 내림
	 */
	round (pValue, pScale, pMode) {
		return decCalc.str(decCalc.roundDec(decCalc.parse(pValue), pScale, pMode));
	},

	/**
	 * 비교 — a<b 면 -1, 같으면 0, a>b 면 1.
	 * 예) moca.$g.dec.cmp(0.1 + 0.2, 0.3)   // 1  ← 일반 연산 결과는 0.3 보다 크다
	 *     moca.$g.dec.cmp('10.00', '10')    // 0
	 */
	cmp (pA, pB) {
		var _b = decCalc.parse(pB), _d = decCalc.addDec(decCalc.parse(pA), { n: -_b.n, s: _b.s });
		return _d.n < 0n ? -1 : (_d.n > 0n ? 1 : 0);
	},

	/**
	 * 같은가 — === 대신 쓴다(자릿수가 달라도 값이 같으면 true: '10.00' === '10').
	 * 예) moca.$g.dec.eq(moca.$g.dec.add(0.1, 0.2), 0.3)   // true
	 */
	eq (pA, pB) { return this.cmp(pA, pB) === 0; },

	/**
	 * 숫자로 — **표시·차트 등 마지막 단계에서만** 쓴다.
	 * 여기서부터는 다시 부동소수점이라, 이 값을 계산에 넣으면 오차가 되돌아온다.
	 * 예) moca.$g.dec.toNumber('0.3')   // 0.3
	 */
	toNumber (pValue) { return Number(decCalc.str(decCalc.parse(pValue))); },

};

/* 모카 표준 표기 등록 — 화면·엔진은 moca.$g.dec.* 로 쓴다.
 * 화면 스크립트에 '$g.dec' 가 보이면 frame._ensureVendors 가 이 파일을 자동 로드한다
 * (date.js 와 같은 방식 — 화면에 <script src> 를 적을 필요가 없다). */
if (window.moca && moca.$g) {
	moca.$g.dec = decLib;
}
