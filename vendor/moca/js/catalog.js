/*
 * MOCA API 카탈로그 — 엔진이 화면에 제공하는 공개 API 의 단일 선언부
 * ==========================================================================
 * 컴포넌트의 attrs/attrValues/events/methods + 전역 오브젝트(com/tran) + 스코프($p) API 를
 * 이 파일 한 곳에 모은다. **API 문서(docs/moca-api.html) 생성과 코드어시스트 플러그인은
 * 이 파일만 보면 되도록** 하는 것이 목적이다.
 *
 * ── 구조 ──────────────────────────────────────────────────────────────────
 *   components : 컴포넌트 공개 API. key=클래스명, types=data-m-type 값들
 *                (InputCalendar 처럼 한 클래스가 여러 타입으로 등록돼 타입을 key 로 쓰면 1:1 이 깨진다)
 *   globals    : 전역 싱글톤 — com(공통 유틸) / tran(Ajax 통신)
 *   scope      : 화면 스코프 $p — 속성과 메서드
 *   patterns   : 화면 유형 색인 — 설계서 말(목록상세·일괄편집·팝업)→ 쓰는 컴포넌트·규칙 절·템플릿 (규칙 본문은 moca-rules.md)
 *
 * ── 규칙 ──────────────────────────────────────────────────────────────────
 * - **런타임 미로드** : index.html 에서 로드하지 않는다. 엔진 동작에 관여하지 않으며
 *   엔진 코드가 이 파일을 참조하지도 않는다(참조하면 즉시 깨진다 — 로드가 안 되므로).
 * - **공개 API 만 싣는다** : 내부 배관은 뺀다. 제외한 것과 사유는 globals 각 절 주석 참고.
 * - **한 항목 = API 하나** : 'doFilter(el) · filterRemoveAll(grd)' 처럼 묶지 않는다.
 *   묶으면 문서 표에서 한 칸에 여러 개가 뭉쳐 나와 읽을 수 없고 개별 검색도 안 된다.
 *   별칭(setData=setValue)도 각자 항목으로 두고 설명에 '별칭'이라 적는다. (catalog-check [9] 가 막는다)
 * - **static defaultValues 는 여기 없다** : `_applyDefaultAttrs`/`Form.getStatus`/`Selectbox` 가
 *   런타임에 실제로 읽는 값이라 컴포넌트 파일에 남겨 두었다.
 * - **aka : 설계서에 적히는 다른 이름** — '표'·'드롭다운'·'첨부파일' 처럼 사람이 쓰는 말. 검색(moca_find·catalog-find)이
 *   글자 포함 검색이라 이게 없으면 설계서 말로는 컴포넌트를 못 찾는다. 한국어 복합어는 붙여 쓴다(docs/moca-engine.md §38-1).
 * - 속성값 끝의 '*' 는 접두어 패턴(예: 'data-m-toolbarbtn*') — 엔진이 indexOf 로 매칭하는 속성군.
 *
 * ※ 수동 동기화다. 엔진의 속성·이벤트·메서드를 고치면 이 파일도 같이 고치고
 *   `node vendor/moca/tools/catalog-check.js` 로 정합성을 확인한다. (docs/moca-engine.md §38)
 */
var MOCA_CATALOG = {

	/* ══════════════════════════════════════════════════════════════════════
	   components — data-m-type 으로 쓰는 UI 컴포넌트
	   ══════════════════════════════════════════════════════════════════════ */
	components: {

		/* ═══ ButtonGroup — buttonGroup.js ═══ */
		ButtonGroup: {
			types: ['buttonGroup'],
			aka: ['버튼영역', '버튼줄', '버튼바', '저장버튼', 'CRUD버튼', 'button bar', 'action buttons'],
			desc: '화면 표준 버튼 영역 — data-m-buttons 에 적은 버튼을 엔진이 정한 정렬·간격·모양으로 나란히 둔다. 폼(data-m-form)을 연결하면 CRUD 버튼(신규·수정·저장·취소·삭제)의 표시/숨김까지 엔진이 폼 상태로 관리한다. ★ 기획 의도: 버튼을 화면마다 따로 만들면 「조회 중엔 신규·수정·삭제, 수정·신규 중엔 저장·취소」 같은 표시/숨김 분기를 화면이 직접 짜야 하고, 경우가 늘수록 코드가 꼬인다 — 그 분기를 엔진 한 곳으로 모아 없앤 것이다. 연동 폼의 상태(R 조회·U 수정·C 신규)와 데이터 유무만 보고 버튼을 자동으로 보이고 숨기며, 누르면 상태전환·초기화·필수검사를 먼저 한 뒤 화면 함수를 부른다 — 그래서 화면은 버튼 display 를 만지지 않는다. 표시 규칙: 신규=R · 수정/삭제=R+데이터 있음 · 저장/취소=U·C · 그 밖의 라벨=항상. 폼 없이 쓰면 적은 버튼(닫기·새 창으로 열기·실행 등)이 항상 보이는 표준 버튼 줄이 된다 — 버튼 모양·간격을 화면에서 맞추지 않아도 된다. ★ 유형(data-m-preset): 프로젝트가 moca_config.js 의 buttonGroupPresets 에 버튼 그룹 유형(모양·표시 규칙·클릭 공통 처리)을 이름으로 정의하고 화면은 그 이름만 고른다 — 승인·반려 같은 프로젝트 업무 버튼도 화면에 분기 코드 없이 쓴다(속성 preset 참조). 유형을 안 고르고 폼을 연결하면 엔진 기본 유형 crud(아래 표시 규칙)이다. pop 상세 구조의 모바일 뷰에선 목록 위 신규 FAB(＋, floatingButton 컴포넌트) 자동 생성',
			cls: '자동(bd_modal_btns)',

			/* attrs — buttonGroup 이 읽는 속성의 단일 선언부. '논리명: 실제 속성명' */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="buttonGroup" id="btg_detail" data-m-form="fom_detail" data-m-title="lbl_panelTitle"
			 *      data-m-buttons="신규|$p.fn_new,수정|$p.fn_edit,저장|$p.fn_save,취소,삭제|$p.fn_delete"></div>
			 * ("라벨|화면함수" 콤마 나열 — 취소처럼 함수 생략 시 공통 동작.
			 *  data-m-form 의 폼 상태(data-m-status R/U/C)에 따라 버튼 표시/숨김·타이틀 문구 자동 전환.
			 *  [data-m-mobileview="pop"] 상세 칸 안에 있고 '신규' 버튼이 선언돼 있으면 모바일/좁은패널에서
			 *  목록 위 신규 FAB(＋)를 자동 렌더 — 탭 시 상세 오버레이를 열고 신규 흐름 진입, 신규 취소 시 목록 자동 복귀)
			 * ─────────────────────────────────────────────────────── */
			attrs: {
			    id: { attr: 'id' },
			    type: { attr: 'data-m-type' },
			    form: { attr: 'data-m-form', desc: '연동할 form 의 id (같은 frame 스코프)' },
			    buttons: { attr: 'data-m-buttons', desc: '"라벨[|화면함수],…" 버튼 정의 목록 — 쉼표로 버튼을 나누고, 라벨 뒤 |화면함수 는 그 버튼을 누르면 엔진 동작에 이어 부를 함수(없으면 엔진 동작만). 라벨이 신규·수정·저장·취소·삭제면 crud 유형(폼 연결 기본)에서 그 역할의 표시 규칙·공통 처리가 붙는다. 다른 유형은 그 유형의 visible·before 가 라벨로 정하고, 규칙 없는 라벨은 항상 보이며 화면 함수만 부른다(폼 없는 [저장]도 그냥 보인다). 필요한 버튼만 적는다(5개 고정 아님). 화면 함수는 (버튼요소, 폼, pCtx) 를 받는다. 예) 상세 폼 CRUD data-m-buttons="신규|$p.fn_new,수정|$p.fn_edit,저장|$p.fn_save,취소,삭제|$p.fn_delete" · 폼 없이 팝업 닫기만 "닫기|$p.fn_close" · 새 창 "새 창으로 열기|$p.fn_openWin"' },
			    preset: { attr: 'data-m-preset', desc: '버튼 그룹 유형 이름 — 프로젝트가 moca_config.js 의 buttonGroupPresets 에 정의한 것을 고른다(엔진 기본은 crud 하나). 생략하면 폼(data-m-form)이 있을 때 crud, 없으면 엔진 기본 모양·전부 표시. 유형 = { cls(그룹 class — 모양은 프로젝트 CSS .bd_modal_btns.{cls} button), state(function(pCtx) → 상태값), visible({라벨: function(pState, pCtx) → 보일지}), before({라벨: function(pCtx) → false 면 화면 함수를 부르지 않음}) } — 전부 선택: cls 만이면 디자인 공통화, state+visible 이면 표시/숨김 공통화. visible 은 state 가 있어야 동작한다. pCtx = { form(연결 폼·없으면 null), group, scope($p), hasData, state, label·button(before 에서) }. 화면은 버튼 display 를 만지지 않는다(다음 applyStatus 가 덮는다). 예) 정의 buttonGroupPresets: { approve: { cls: \'btg_approve\', state: function (pCtx) { return pCtx.form ? (pCtx.form.getRowJSON().APPR_STATUS || \'\') : \'\'; }, visible: { \'승인\': function (pState) { return pState === \'REQ\'; }, \'반려\': function (pState) { return pState === \'REQ\'; } }, before: { \'반려\': function (pCtx) { if (pCtx.form.getRowJSON().REJECT_REASON) return true; moca.$g.alert(\'반려 사유를 입력하세요.\'); return false; } } }, action: { cls: \'btg_action\' } } · 화면 <div data-m-type="buttonGroup" data-m-preset="approve" data-m-form="fom_detail" data-m-buttons="승인|$p.fn_approve,반려|$p.fn_reject"></div> · 프로젝트 CSS .bd_modal_btns.btg_approve button[data-label="반려"] { color: var(--c-danger); } — ★ 선택자는 .bd_modal_btns.{cls} 로 시작(.{cls} 만이면 테마 CSS 에 진다). 프로젝트의 유형 목록은 프로젝트 표준에 있다. moca-engine.md §16-6' },
			    title: { attr: 'data-m-title', desc: '(선택) 상태전환 시 문구를 자동 세팅할 타이틀 요소 id' },
			    scopeId: { attr: 'data-m-scopeid', desc: '스코프(frame) id' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 buttonGroup.js 의 proto 정의부 참고. */
			methods: {
				applyStatus: { sig: 'applyStatus()', desc: '연동 폼의 data-m-status 기준 버튼 표시/타이틀 갱신(수동 재적용) 예) $p.get(\'btg_detail\').applyStatus()' },
				getButton: { sig: 'getButton(label)', desc: '라벨로 버튼 엘리먼트 찾기 예) $p.get(\'btg_detail\').getButton(\'저장\').disabled = true' },
			},
		},

		/* ═══ Calendar — calendar.js ═══ */
		Calendar: {
			types: ['calendar'],
			aka: ['달력', '인라인달력', '날짜고르기', 'calendar'],
			desc: '붙박이 날짜 선택 달력 — 고른 날짜를 달력 위에서 보여준다(연월일/연월/연)',
			cls: '자동(moca_cal)',

			/* attrs / events — calendar 가 읽는 속성·발생 이벤트의 단일 선언부. */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="calendar" id="cal_regDt" data-m-datetype="yyyyMMdd"
			 *      data-m-value="20260731" data-m-weekendoff="true"
			 *      data-m-onselect="$p.fn_sel"                    <!-- 값 확정: fn(comp, value) -->
			 *      data-m-onviewchange="$p.fn_loadHoli"></div>    <!-- 표시 기준 변경: 공휴일 재조회 -->
			 * JS) $p.get('cal_regDt').setValue('20260815');       // 선택 표시(이벤트 미발화)
			 *     $p.get('cal_regDt').getValue();                 // '20260815'
			 *     $p.get('cal_regDt').setData({ dayInfo: { '20260815': { holi:'광복절', off:true } } });
			 * inputCalendar 가 "입력칸 + 달력 팝업"이라면 이쪽은 화면에 늘 펼쳐진 달력이다(선택 확인이 목적).
			 * 값은 어디서나 숫자문자열(20260731 · 202607 · 2026). class 는 컴포넌트가 moca_cal 자동 부여.
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				dateType: { attr: 'data-m-datetype', desc: '무엇을 고르는 달력인가 — 값 자릿수와 시작 뷰가 여기서 파생된다. 미지정 시 yyyyMMdd(일자). 대소문자·구분자 무시' },
				value: { attr: 'data-m-value', desc: '선택값(숫자문자열 — 타입 자릿수). 사용자가 고르거나 setValue 하면 이 속성도 함께 갱신된다' },
				startYm: { attr: 'data-m-startym', desc: '초기 표시 기준 연월(yyyyMM) — 미지정 시 값이 가리키는 달, 값도 없으면 오늘의 달' },
				header: { attr: 'data-m-header', desc: '"false" 면 내부 헤더(이전 · 제목 · 다음 · 오늘) 숨김 — 화면이 이동 UI 를 직접 만들 때' },
				todayButton: { attr: 'data-m-todaybutton', desc: '"false" 면 헤더의 오늘 버튼만 숨김(기본 표시)' },
				weekendOff: { attr: 'data-m-weekendoff', desc: '"true" 면 토·일을 비영업일로 표시(사선 배경). setData 의 dayInfo.off 가 우선이라 "쉬는 토요일만 예외" 같은 지정이 가능하다' },
				legend: { attr: 'data-m-legend', desc: '"true" 면 달력 아래에 범례(오늘 · 선택 · 공휴일 · 비영업일)를 표시한다. 견본이 실제 칸과 같은 모양(원 테두리 / 채운 원 / 빗금 사각)이라 "이 빗금이 뭔지"를 화면 안에서 알 수 있다 — 공휴일·비영업일 표시를 쓰는 화면은 켜는 편이 좋다. 월·연 뷰에서는 자동으로 숨는다(그 격자엔 해당 표시가 없다)' },
				dateMin: { attr: 'data-m-datemin', desc: '선택가능 하한(yyyyMMdd) — 범위 밖 칸은 눌리지 않는다. 우선순위: 엔진 기본(19720101) < mconfig.calendarDateRange < 이 속성' },
				dateMax: { attr: 'data-m-datemax', desc: '선택가능 상한(yyyyMMdd) — 기본 20401231' },
				readonly: { attr: 'data-m-readonly', desc: '"true" 면 선택 잠금(달 이동·둘러보기는 그대로). form 일괄 setReadOnly 대상' },
				ref: { attr: 'data-m-ref', desc: 'form 연동 데이터 키(DB 컬럼명) — setRowJSON 으로 값이 들어오고 상태전환(R/U/C)에 함께 묶인다' },
			},

			attrValues: {
				dateType: ['yyyyMMdd(기본·일자 격자)', 'yyyyMM(연월 — 12개월 격자)', 'yyyy(연 — 한 연대(2020~2029) 격자)', '별칭: date/day=yyyyMMdd · month=yyyyMM · year=yyyy'],
			},

			events: {
				onselect: { attr: 'data-m-onselect', desc: '사용자가 값을 확정했을 때 호출: fn(comp, value, view). setValue()는 발화하지 않는다(초기 바인딩·취소 원복용)' },
				onviewchange: { attr: 'data-m-onviewchange', desc: '표시 기준이 바뀔 때 호출: fn(comp, ym, view) — 이전/다음·오늘·setViewYm·뷰 이동. 공휴일 조회를 여기에 건다. 초기화 시엔 미발화(화면 함수가 아직 정의 전) — 초기 조회는 onpageload 에서 getViewYm() 으로 직접' },
			},

			methods: {
				getValue: { sig: 'getValue()', desc: '선택값(숫자문자열 — 타입 자릿수, 선택 없으면 \'\') 예) var ymd = $p.get(\'cal_regDt\').getValue()' },
				setValue: { sig: 'setValue(value)', desc: '선택값 설정 + 그 값이 보이는 달로 이동(이벤트 미발화). 자릿수 미달 값은 선택 해제로 취급 예) $p.get(\'cal_regDt\').setValue(\'20260815\')' },
				clear: { sig: 'clear()', desc: '선택 해제(이벤트 미발화) 예) $p.get(\'cal_regDt\').clear()' },
				setData: { sig: 'setData({dayInfo})', desc: '업무 표시 데이터 — 넘긴 즉시 다시 그린다. dayInfo {yyyyMMdd:{holi,off,badge,class}} — holi=공휴일명(빨간 날짜 + 칸에 이름 표시) · off=비영업일 여부(true/false — 주말 자동판정보다 우선) · badge=칸 우측 위 표식 · class=그 칸에 덧붙일 클래스 예) $p.get(\'cal_regDt\').setData({ dayInfo: { \'20260815\': { holi:\'광복절\', off:true }, \'20260817\': { off:true } } })' },
				setDateRange: { sig: 'setDateRange(min, max)', desc: '선택가능 범위를 런타임에 지정 — 경계가 다른 값에서 오는 화면용(발주일을 고른 뒤 입고일 하한이 정해지는 식). 고정 범위면 속성(data-m-datemin/datemax)으로 충분하다. 빈값/null 을 주면 그 쪽 속성을 지운다 = 무제한이 아니라 아래 단계(mconfig → 엔진 기본값)로 되돌아간다. 이미 고른 값은 건드리지 않는다 예) $p.get(\'cal_inDt\').setDateRange(orderDt, moca.$g.date.getToday())' },
				getDateRange: { sig: 'getDateRange()', desc: '지금 적용 중인 범위 { min, max } — 화면 속성·mconfig.calendarDateRange·엔진 기본값이 합쳐진 최종값 예) var r = $p.get(\'cal_regDt\').getDateRange()' },
				getDayInfo: { sig: 'getDayInfo(ymd)', desc: '그 날(yyyyMMdd)의 표시 데이터 반환 — setData 로 넘긴 항목 그대로, 없으면 빈 객체 예) if ($p.get(\'cal_regDt\').getDayInfo(v).off) moca.$g.error(\'휴무일입니다.\')' },
				getViewYm: { sig: 'getViewYm()', desc: '지금 보고 있는 기준 연월(yyyyMM) — 공휴일 조회 파라미터 예) $p.fn_loadHoli($p.get(\'cal_regDt\').getViewYm())' },
				setViewYm: { sig: 'setViewYm(ym)', desc: '표시 기준 연월 이동(선택값은 그대로). 기준이 바뀌면 onviewchange 발화 예) $p.get(\'cal_regDt\').setViewYm(\'202609\')' },
				today: { sig: 'today()', desc: '오늘이 속한 달로 이동(선택값은 안 바뀐다 — 이동 전용) 예) $p.get(\'cal_regDt\').today()' },
				next: { sig: 'next()', desc: '다음으로 이동 — 이동 단위는 현재 뷰를 따른다(일=1개월 · 월=1년 · 연=10년(연대 한 장)) 예) $p.get(\'cal_regDt\').next()' },
				prev: { sig: 'prev()', desc: '이전으로 이동(단위는 next 와 동일) 예) $p.get(\'cal_regDt\').prev()' },
				refresh: { sig: 'refresh()', desc: '다시 그리기(이벤트 미발화) — setData 없이 표시만 갱신할 때 예) $p.get(\'cal_regDt\').refresh()' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '읽기전용 전환 — 이동·둘러보기는 되고 선택만 막는다 예) $p.get(\'cal_regDt\').setReadOnly(true)' },
			},
		},

		/* ═══ Checkbox — checkbox.js ═══ */
		Checkbox: {
			types: ['checkboxGroup'],
			aka: ['체크박스', '다중선택', '여러개선택', '복수선택', 'checkbox', 'multiselect', 'multi-select'],
			desc: '체크박스(다중선택 그룹 / 단일) — 값은 배열',
			cls: '자동(checkboxGroup)',

			/* attrs — checkbox / checkboxGroup 이 읽는 속성의 단일 선언부(한 곳 관리). */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <!-- 그룹(기본) -->
			 * <div data-m-type="checkboxGroup" id="cbg_agree" data-m-direction="vertical" data-m-disabled=""
			 *      data-m-itemset='[{"label":"체크1","value":"Y","checked":"true","onclick":"$p.fn_chk"},{"label":"체크2","value":"N"}]'></div>
			 * <!-- 단일 모드 -->
			 * <div data-m-type="checkboxGroup" data-m-checktype="checkbox" id="chk_use" data-m-itemset='[{"label":"사용","value":"Y"}]'></div>
			 * JS) 그룹 getValue() → ['Y'] / 단일 getValue() → true|false
			 *     setValue(['Y','N'])|setValue(true);  setReadOnly(true);  redraw(itemsetStr);
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-checktype', desc: '타입(checkbox: 단일 / checkboxGroup: 다중)' },
				label: { attr: 'data-m-label', desc: '단일 체크박스 라벨 텍스트' },
				direction: { attr: 'data-m-direction', desc: '그룹 정렬 방향("vertical"이면 세로)' },
				itemset: { attr: 'data-m-itemset', desc: '그룹 아이템 목록(JSON 배열) — 아이템 {label(라벨 — HTML 허용), value, checked, onclick(항목 클릭 함수경로), disabled(그 항목만 비활성 — 라벨까지 흐려진다)}. 예) data-m-itemset=\'[{"value":"DEV","label":"개발","checked":true},{"value":"DES","label":"디자인"}]\' · 단일 체크(data-m-checktype="single") \'[{"value":"Y","label":"위 내용에 동의합니다"}]\'' },
				pageId: { attr: 'data-m-pageid', desc: '페이지 id(렌더 시 input id 접두사)' },
				disabled: { attr: 'data-m-disabled', desc: '비활성화 여부' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 checkbox.js 의 proto 정의부 참고. */
			methods: {
				getValue: { sig: 'getValue()', desc: '단일=boolean / 그룹=checked value 배열 예) var arr = $p.get(\'cbg_agree\').getValue() // [\'Y\']' },
				setValue: { sig: 'setValue(value)', desc: '단일=boolean / 그룹=배열·단일값 예) $p.get(\'cbg_agree\').setValue([\'Y\',\'N\'])' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '전체 disabled 전환 예) $p.get(\'cbg_agree\').setReadOnly(true)' },
				redraw: { sig: 'redraw(itemsetStr)', desc: 'itemset 교체 후 재렌더(그룹) 예) $p.get(\'cbg_agree\').redraw(itemsetStr)' },
			},
		},

		/* ═══ Ckeditor — plugins/ckeditor.js (써드파티 래퍼 플러그인) ═══ */
		Ckeditor: {
			types: ['ckeditor'],
			aka: ['웹에디터', '에디터', '위지윅', '본문편집', '서식편집', '게시글작성', 'wysiwyg', 'rich text', 'html editor'],
			desc: '리치 텍스트 에디터(CKEditor 래퍼)',
			cls: '—',

			/* attrs — ckeditor 가 읽는 속성의 단일 선언부 */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="ckeditor" id="cke_body" style="height:300px"
			 *      data-m-readonly="false" data-m-toolbar="Default"></div>   <!-- toolbar 미지정 시 기기별 프리셋 -->
			 * JS) $p.get('cke_body').setValue(html);  getValue();  setReadOnly(true);
			 *     $p.get('cke_body').getEditor(function(ed){ … });   // instanceReady 후 콜백(게으른 초기화)
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				readonly: { attr: 'data-m-readonly', desc: '읽기전용 여부("true" 면 시작 시 잠금)' },
				fill: { attr: 'data-m-fill', desc: '남은 높이 채우기(fauto) 여부. 미지정이면 채운다. 내용만큼만 높이를 쓰려면 "false" 를 준다 — class 를 직접 써서 끄는 방법은 없다 예) <div data-m-type="grid" id="grd_fix" data-m-fill="false">' },
				toolbar: { attr: 'data-m-toolbar', desc: '툴바 프리셋 강제(미지정 시 폭별 — 좁은 창·MDI 분할 칸(isMobileView)은 Mobile, 아니면 Default). "Text" = 글자 전용 — 서식 버튼 없이 되돌리기·다시하기·[최대화]만(순수 글자로 저장하는 칸을 좁은 자리에서 보이고 창 전체로 펼칠 때). "View" = 보기 전용 — 툴바·하단 경로·크기 조절 없이 항상 읽기 전용. 받은 메일·게시글처럼 남이 쓴 HTML 을 화면 CSS 와 격리해(에디터 iframe) 보여 줄 때 쓴다(script 는 CKEditor 내용 필터가 걷어낸다) 예) <div data-m-type="ckeditor" id="edt_view" data-m-toolbar="View"></div>' },
				zoom: { attr: 'data-m-zoom', desc: '본문 글자 확대·축소 단추 [가− 100% 가+] — 기본으로 툴바 오른쪽 끝에 붙는다(80~200%). 본문 iframe 에 zoom 을 걸어 글자·표·그림이 함께 커지고, 저장되는 HTML 은 바뀌지 않는다. 배율은 편집기 id 별로 기억하고 내용을 새로 넣어도 유지된다. 가운데 숫자 = 100%. "false" 면 붙이지 않는다(보기 전용 View 는 툴바가 없어 대상 아님) 예) <div data-m-type="ckeditor" id="edt_body" data-m-zoom="false"></div>' },
			},

			attrValues: {
				toolbar: ['Default(PC 전체 툴바)', 'Mobile(짧은 툴바)', 'Text(글자 전용 — 되돌리기·다시하기·최대화만)', 'View(보기 전용 — 툴바 없음·읽기 전용)'],
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 plugins/ckeditor.js 의 proto 정의부 참고. */
			methods: {
				getValue: { sig: 'getValue()', desc: '본문 HTML 반환 예) var html = $p.get(\'cke_body\').getValue()' },
				setValue: { sig: 'setValue(value)', desc: '본문 HTML 설정 예) $p.get(\'cke_body\').setValue(\'<p>본문</p>\')' },
				setData: { sig: 'setData(value)', desc: 'setValue 별칭 — form.reset 등이 값 비우기를 위임할 때 쓰인다' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '읽기전용 전환 예) $p.get(\'cke_body\').setReadOnly(true)' },
				getEditor: { sig: 'getEditor(cb)', desc: 'instanceReady 후 에디터 인스턴스를 콜백으로 넘긴다(게으른 초기화 — 미생성이면 생성) 예) $p.get(\'cke_body\').getEditor(function(ed){ ed.focus(); })' },
				onReady: { sig: 'onReady(cb)', desc: 'getEditor 별칭' },
				getEditorObj: { sig: 'getEditorObj()', desc: '생성돼 있으면 에디터 인스턴스 즉시 반환 예) var ed = $p.get(\'cke_body\').getEditorObj()' },
			},
		},

		/* ═══ Selectbox — selectbox.js ═══ */
		Selectbox: {
			types: ['selectbox'],
			aka: ['드롭다운', '콤보박스', '콤보', '선택상자', '셀렉트박스', '목록선택', '코드선택', 'dropdown', 'select', 'combo'],
			desc: '선택 콤보(코드/itemset)',
			cls: 'moca_selectbox',

			/* attrs / events — 콤보가 읽는 속성·발생 이벤트의 단일 선언부(한 곳 관리). */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="selectbox" id="cmb_use"
			 *      data-m-itemset='[{"cd":"Y","nm":"사용"},{"cd":"N","nm":"미사용"}]'
			 *      data-m-cdkey="cd" data-m-nmkey="nm"                  <!-- itemset 필드명(기본 cd/nm) -->
			 *      data-m-displayformat="[value] [label]"               <!-- 표시 포맷 -->
			 *      data-m-defaultvalue="Y" data-m-readonly="false"
			 *      data-m-onchange="$p.fn_useChange" data-m-inneronchange="$p.fn_useChange2"></div>
			 * JS) $p.get('cmb_use').setValue('N');  var cd = $p.get('cmb_use').getValue();
			 *     $p.get('cmb_use').getLabel();  $p.get('cmb_use').getList();
			 *     $p.get('cmb_use').draw({list:items,chooseOption:{code:'',name:'선택'}});
			 *     $p.get('cmb_use').setReadOnly(true);
			 * (현재 선택 상태는 data-m-code / data-m-selectedlabel 속성으로 라이브 반영)
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				width: { attr: 'data-m-width', desc: '입력칸 폭 — "fill"(줄의 남은 폭을 채운다 — flex 줄이면 나머지, 칸 안이면 칸 폭 전부) · "200px"·"100%"·"auto"(숫자만 주면 px). 기본은 140px(토큰 --m-field-width). ★ 인라인 style="width:…" 를 쓰지 않는다(page-lint 오류) — 폭도 다른 기본값처럼 전용 속성이 바꾼다. 높이는 바꾸지 않는다 예) 파일 경로 칸 + [파일찾기] 버튼 한 줄: <div class="file_row"><div data-m-type="input" id="ipt_path" data-m-width="fill"></div><button data-m-type="button" class="btn_search">파일찾기</button></div> (file_row 는 프로젝트 CSS: display:flex; gap:6px)' },
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				class: { attr: 'class', desc: '선택 — 정체성 클래스 moca_selectbox 는 엔진이 자동으로 붙이므로 적지 않아도 된다. 여기에는 프로젝트 유틸리티 클래스(fl·tar 등)만 적는다' },
				label: { attr: 'data-m-label', desc: '콤보 라벨(타이틀/빈 옵션 텍스트)' },
				itemset: { attr: 'data-m-itemset', desc: '콤보 아이템 목록(JSON 배열). 필드명 기본은 cd/nm — 다른 이름을 쓰려면 data-m-cdkey/nmkey로 지정. 속성 값은 작은따옴표로 감싼다. 예) data-m-itemset=\'[{"cd":"Y","nm":"사용"},{"cd":"N","nm":"미사용"}]\'' },
				dataset: { attr: 'data-m-dataset', desc: '붙을 데이터셋 id(넥사크로식). 데이터셋의 데이터가 바뀔 때마다 draw({list}) 로 다시 채워진다(삭제 표시 행 제외). 코드/이름 키는 data-m-cdkey/nmkey 로 맞춘다' },
				codeOpt: { attr: 'data-m-codeopt', desc: '코드 옵션(전체/선택 등 기본 옵션 추가 설정)' },
				displayFormat: { attr: 'data-m-displayformat', desc: '표시 형식 — 옵션 라벨 템플릿. [value]/[label] 토큰 치환(예: "[value] [label]" → "01 항목1", "[label]" → "항목1"). 미지정 시 라벨만 표시' },
				cdKey: { attr: 'data-m-cdkey', desc: '선택값 코드 키(기본 cd)' },
				nmKey: { attr: 'data-m-nmkey', desc: '선택값 표시명 키(기본 nm)' },
				parentComp: { attr: 'data-m-parentcomp', desc: '연동할 부모 컴포넌트 id. Selectbox·Radio·Combobox의 값이 바뀌면 이 Selectbox를 자동 필터링하고, chooseOption이 없으면 첫 실제 항목을 선택' },
				parentKey: { attr: 'data-m-parentkey', desc: '각 목록 항목에서 부모 코드가 들어 있는 키. data-m-parentcomp 사용 시 필수' },
				readonly: { attr: 'data-m-readonly', desc: '읽기전용 여부("true")' },
				disabled: { attr: 'data-m-disabled', desc: '비활성화 여부 — setReadOnly 가 라이브 반영' },
				code: { attr: 'code', desc: '현재 선택 코드값' },
				src: { attr: 'data-m-srcid', desc: '데이터 소스 식별자' },
				ref: { attr: 'data-m-ref', desc: 'form 연동 데이터 키(DB 컬럼명) — setRowJSON/그리드 양방향 매핑' },
				defaultValue: { attr: 'data-m-defaultvalue', desc: '기본값' },
			},

			events: {
				change: { attr: 'data-m-onchange', desc: '값 변경 시(외부 핸들러). 핸들러: fn()' },
				innerChange: { attr: 'data-m-inneronchange', desc: '값 변경 시(엔진 내부 처리 후 추가 핸들러)' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 selectbox.js 의 proto 정의부 참고. */
			methods: {
				getValue: { sig: 'getValue()', desc: '선택 코드 반환(readonly 렌더 포함 — data-m-code) 예) var cd = $p.get(\'cmb_use\').getValue()' },
				getLabel: { sig: 'getLabel()', desc: '선택 표시 라벨 반환 예) var nm = $p.get(\'cmb_use\').getLabel()' },
				setValue: { sig: 'setValue(value)', desc: '코드로 선택 변경(null 이면 data-m-defaultvalue, readonly 렌더면 코드/라벨 속성+표시 갱신) 예) $p.get(\'cmb_use\').setValue(\'N\')' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '잠금 전환(읽기 input 렌더) 예) $p.get(\'cmb_use\').setReadOnly(true)' },
				getList: { sig: 'getList()', desc: 'chooseOption을 제외한 원본 목록 배열 반환 예) var items = $p.get(\'cmb_use\').getList()' },
				draw: { sig: 'draw(options)', desc: '전달한 옵션만 현재 상태에 병합해 다시 그림. list, chooseOption:{code,name}(name 을 비우면 data-m-label, 그것도 없으면 「- 선택 -」), data-m-cdkey, data-m-nmkey, data-m-parentkey, data-m-parentcomp 지원 예) $p.get(\'cmb_use\').draw({list:[{cd:\'A\',nm:\'에이\'}],chooseOption:{code:\'\',name:\'선택\'}})' },
				setCdfield: { sig: 'setCdfield(fieldName)', desc: '기존 호환 API. data-m-cdkey를 변경하고 다시 그림 예) $p.get(\'cmb_use\').setCdfield(\'code\')' },
				setNmfield: { sig: 'setNmfield(fieldName)', desc: '기존 호환 API. data-m-nmkey를 변경하고 다시 그림 예) $p.get(\'cmb_use\').setNmfield(\'codeNm\')' },
			},
		},

		/* ═══ Echart — plugins/echart.js (써드파티 래퍼 플러그인) ═══ */
		Echart: {
			types: ['echart'],
			aka: ['그래프', '차트', '막대그래프', '선그래프', '파이차트', '원그래프', '통계', 'chart', 'graph'],
			desc: '차트(Apache ECharts 래퍼)',
			cls: '자동(moca_echart)',

			/* attrs — echart 가 읽는 속성의 단일 선언부 */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="echart" id="cht_sales" class="moca_echart"></div>
			 *     <!-- class 는 컴포넌트가 자동 부여(크기 100%×100%). 높이는 부모(레이아웃 pane 등)가 결정 -->
			 * JS) $p.get('cht_sales').setValue(option);   // option = ECharts option 객체(제품 API 문법 그대로)
			 *     var opt = $p.get('cht_sales').getValue();
			 *     $p.get('cht_sales').getChart(function(chart){ chart.dispatchAction({...}); });  // 제품 API 직접
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				theme: { attr: 'data-m-theme', desc: 'ECharts 테마명(미지정 시 dark — 현행 앱 기조)' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 plugins/echart.js 의 proto 정의부 참고. */
			methods: {
				getValue: { sig: 'getValue()', desc: '현재 option 반환(인스턴스 생성 전이면 대기 option) 예) var opt = $p.get(\'cht_sales\').getValue()' },
				setValue: { sig: 'setValue(option)', desc: 'option 전체 교체 적용(게으른 생성 트리거, JSON 문자열 허용) 예) $p.get(\'cht_sales\').setValue({xAxis:{...},series:[...]})' },
				setData: { sig: 'setData(option)', desc: 'setValue 별칭 — form.reset 등이 값 위임할 때 쓰인다' },
				getData: { sig: 'getData()', desc: 'getValue 별칭' },
				clear: { sig: 'clear()', desc: '차트 비우기 예) $p.get(\'cht_sales\').clear()' },
				getChart: { sig: 'getChart(cb)', desc: 'echarts 인스턴스를 콜백으로 넘긴다(게으른 초기화 — 미생성이면 생성). 제품 API 직접 사용 진입점 예) $p.get(\'cht_sales\').getChart(function(c){ c.dispatchAction({...}); })' },
				onReady: { sig: 'onReady(cb)', desc: 'getChart 별칭' },
				getChartObj: { sig: 'getChartObj()', desc: '생성돼 있으면 echarts 인스턴스 즉시 반환(미생성이면 null) 예) var c = $p.get(\'cht_sales\').getChartObj()' },
				resize: { sig: 'resize()', desc: '수동 리사이즈(크기 변화는 ResizeObserver 가 자동 추종 — 즉시 반영이 필요할 때만) 예) $p.get(\'cht_sales\').resize()' },
				destroy: { sig: 'destroy()', desc: '컴포넌트 제거 전 ResizeObserver와 echarts 인스턴스 해제. source 위젯 onwidgetdestroy 등에서 사용' },
			},
		},

		/* ═══ Pdfviewer — plugins/pdfviewer.js (PDF.js 래퍼) ═══ */
		Pdfviewer: {
			types: ['pdfviewer'],
			aka: ['pdf미리보기', 'pdf보기', 'pdf viewer'],
			desc: 'PDF 문서 뷰어(Mozilla PDF.js 래퍼)',
			cls: '자동(moca_pdfviewer)',

			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="pdfviewer" id="pdf_main" data-m-src="/vendor/moca/docs/moca-guide.pdf"
			 *      data-m-onloaded="$p.fn_loaded"></div>
			 *     <!-- class·툴바·스크롤 영역은 컴포넌트가 만든다. 높이는 부모(레이아웃 pane)가 결정 -->
			 * JS) $p.get('pdf_main').load('/files/계약서.pdf');   // 문서 교체
			 *     $p.get('pdf_main').goPage(3);  $p.get('pdf_main').fitWidth();
			 *     $p.get('pdf_main').getDocument(function(doc){ doc.getMetadata().then(...); });  // 제품 API 직접
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				src: { attr: 'data-m-src', desc: '표시할 PDF 의 URL. 없으면 빈 뷰어로 두고 나중에 load(url)/setValue(url)' },
				name: { attr: 'data-m-name', desc: '파일명 — **내려받기 파일명**에 쓴다. 프록시(…do?name=파일)·blob URL 은 경로 끝이 이름이 아니라서 필요하다. 없으면 URL 의 name 쿼리 → 경로 마지막 조각 순으로 정한다 (openFileViewer 가 자동 전달)' },
				page: { attr: 'data-m-page', desc: '처음 표시할 쪽 번호(기본 1)' },
				zoom: { attr: 'data-m-zoom', desc: '배율 — "fit"(폭맞춤, 기본) · "page"(한쪽맞춤) · 숫자("1.5"=150%)' },
				fill: { attr: 'data-m-fill', desc: '남은 높이 채우기(fauto) 여부. 미지정이면 채운다. 내용만큼만 높이를 쓰려면 "false" 를 준다 — class 를 직접 써서 끄는 방법은 없다 예) <div data-m-type="grid" id="grd_fix" data-m-fill="false">' },
				toolbar: { attr: 'data-m-toolbar', desc: '"false" 면 툴바를 감춘다(화면이 직접 만든 버튼으로 메서드 호출). 기본 표시' },
				download: { attr: 'data-m-download', desc: '"false" 면 툴바의 내려받기 버튼을 감춘다. 기본 표시' },
				textlayer: { attr: 'data-m-textlayer', desc: '"false" 면 텍스트 레이어를 만들지 않는다(선택·복사·브라우저 찾기 불가, 대신 렌더가 가볍다). 기본 사용' },
				keeppages: { attr: 'data-m-keeppages', desc: '현재 쪽 주변으로 항상 살려 둘 쪽 수(기본 3). 화면 밖으로 1.5화면 넘게 멀어진 쪽은 캔버스를 반납하고 자리만 남긴다(가상화) — 스크롤 높이는 그대로라 위치가 튀지 않고, 되돌아오면 다시 그린다. 늘리면 되돌아갈 때 더 빠르고 메모리를 더 쓴다' },
				help: { attr: 'data-m-help', desc: '도움말(?) 버튼에 띄울 화면 설명 — "#요소id" 면 그 요소의 내용을, 아니면 값 자체를 HTML 로 쓴다. 뷰어 조작법은 그 뒤에 항상 함께 나온다(폰에서는 옆 설명 패널이 접히므로 이 모달이 유일한 안내다)' },
			},
			attrValues: {
				zoom: {
					fit: { value: 'fit', desc: '뷰어 폭에 맞춤(기본) — 창 크기가 바뀌면 자동 재계산' },
					page: { value: 'page', desc: '한 쪽 전체가 보이도록 맞춤' },
				},
			},
			events: {
				onloaded: { attr: 'data-m-onloaded', desc: '문서 로드 완료 — fn(comp, {pages, url}) 예) data-m-onloaded="$p.fn_pdfLoaded"' },
				onpagechange: { attr: 'data-m-onpagechange', desc: '보이는 쪽이 바뀔 때 — fn(comp, page) 예) data-m-onpagechange="$p.fn_pageChanged"' },
				onerror: { attr: 'data-m-onerror', desc: '문서 로드 실패 — fn(comp, error) 예) data-m-onerror="$p.fn_pdfError"' },
			},
			methods: {
				load: { sig: 'load(url)', desc: 'PDF 를 연다(교체 시 이전 문서는 해제) 예) $p.get(\'pdf_main\').load(\'/files/계약서.pdf\')' },
				reload: { sig: 'reload()', desc: '같은 URL 을 다시 연다(서버에서 파일이 바뀐 경우) 예) $p.get(\'pdf_main\').reload()' },
				setValue: { sig: 'setValue(url)', desc: 'load 별칭 — 값(=PDF URL) 위임 규약' },
				getValue: { sig: 'getValue()', desc: '현재 문서 URL 반환' },
				setData: { sig: 'setData(url)', desc: 'setValue 별칭' },
				getData: { sig: 'getData()', desc: 'getValue 별칭' },
				clear: { sig: 'clear()', desc: '문서를 닫고 뷰어를 비운다 예) $p.get(\'pdf_main\').clear()' },
				goPage: { sig: 'goPage(n)', desc: 'n 쪽으로 이동(범위를 벗어나면 처음·끝으로 보정) 예) $p.get(\'pdf_main\').goPage(3)' },
				nextPage: { sig: 'nextPage()', desc: '다음 쪽' },
				prevPage: { sig: 'prevPage()', desc: '이전 쪽' },
				getPage: { sig: 'getPage()', desc: '현재 보이는 쪽 번호 예) var p = $p.get(\'pdf_main\').getPage()' },
				getPageCount: { sig: 'getPageCount()', desc: '전체 쪽 수(문서 미로드 시 0)' },
				setZoom: { sig: 'setZoom(v)', desc: '배율 지정 — "fit" | "page" | 숫자 예) $p.get(\'pdf_main\').setZoom(1.5)' },
				getZoom: { sig: 'getZoom()', desc: '배율 설정값 반환("fit"/"page"/숫자)' },
				getScale: { sig: 'getScale()', desc: '실제 적용 중인 픽셀 배율(숫자) — fit/page 는 뷰어 크기에서 계산된다' },
				zoomIn: { sig: 'zoomIn()', desc: '한 단계 확대(0.2씩, 최대 5배)' },
				zoomOut: { sig: 'zoomOut()', desc: '한 단계 축소(0.2씩, 최소 0.2배)' },
				fitWidth: { sig: 'fitWidth()', desc: '폭 맞춤 예) $p.get(\'pdf_main\').fitWidth()' },
				fitPage: { sig: 'fitPage()', desc: '한 쪽 맞춤' },
				rotate: { sig: 'rotate(deg)', desc: '90° 단위 회전(누적) 예) $p.get(\'pdf_main\').rotate(90)' },
				getRotation: { sig: 'getRotation()', desc: '현재 회전각(0/90/180/270)' },
				print: { sig: 'print()', desc: '**원본 PDF 를 그대로** 인쇄한다 — 화면에 그린 캔버스를 이미지로 뜨면 글자가 흐려지고 아직 안 그린 쪽은 빈 종이로 나가기 때문이다 예) $p.get(\'pdf_main\').print()' },
				download: { sig: 'download()', desc: '현재 문서를 브라우저 기본 다운로드로 내려받는다' },
				getDocument: { sig: 'getDocument(cb)', desc: 'PDF.js 의 PDFDocumentProxy 를 콜백으로 넘긴다. 제품 API 직접 사용 진입점 예) $p.get(\'pdf_main\').getDocument(function(doc){ doc.getMetadata().then(m => console.log(m)); })' },
				getDocumentObj: { sig: 'getDocumentObj()', desc: '현재 PDFDocumentProxy 즉시 반환(미로드면 null)' },
				showHelp: { sig: 'showHelp()', desc: '도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). 화면이 data-m-help 로 준 설명 + 뷰어 조작법을 함께 보여준다' },
				destroy: { sig: 'destroy()', desc: '컴포넌트 제거 전 관찰자·렌더작업·문서 해제. 위젯 onwidgetdestroy 등에서 사용' },
			},
		},

		/* ═══ Textviewer — js/textviewer.js (써드파티 의존 없음) ═══ */
		Textviewer: {
			types: ['textviewer'],
			aka: ['텍스트보기', '로그보기', 'xml보기', 'html보기', 'txt'],
			desc: '텍스트·XML·HTML 뷰어 — 인코딩 자동판별(EUC-KR 포함)·찾기(현재 항목 강조)·XML/HTML 접기 트리',
			cls: '자동(moca_textviewer)',

			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="textviewer" id="txv_main" data-m-src="/logs/app.log"></div>
			 *     <!-- 로그·설정·전문·XML 처럼 "그대로 봐야 하는" 파일. 국내 파일이 흔히 EUC-KR 이라
			 *          바이트로 받아 인코딩을 판별한 뒤 디코딩한다(data-m-encoding 으로 못박기도 가능) -->
			 * JS) $p.get('txv_main').load('/files/전문_20260827.txt');
			 *     $p.get('txv_main').find('ERROR');   // 일치 건수 반환 + 첫 일치로 이동
			 *     $p.get('txv_main').setValue(resText);   // 파일이 아니라 문자열을 그릴 때
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				src: { attr: 'data-m-src', desc: '파일 URL. 없으면 빈 뷰어로 두고 load(url) 또는 setValue(text). ★ 내용이 바이너리(NUL 바이트·제어문자 과다)면 깨진 글자를 그리지 않고 **내려받기로 전환**한다 — onloaded 가 {binary:true} 로 발화' },
				name: { attr: 'data-m-name', desc: '파일명 — 내려받기 파일명·바이너리 전환 안내에 쓴다. 프록시(…do?name=파일)·blob URL 은 경로 끝이 이름이 아니라서 필요하다. 없으면 URL 의 name 쿼리 → 경로 마지막 조각 순으로 정한다 (openFileViewer 가 자동 전달)' },
				mode: { attr: 'data-m-mode', desc: '"auto"(기본 — 확장자·내용으로 판별) · "text" · "xml"(접기 트리 — **HTML 소스도 이 모드가 그린다**. HTML 은 닫지 않는 태그가 흔해 XML 파서로는 실패하므로 HTML 파서로 읽고, XML 파싱이 실패해도 HTML 로 한 번 더 시도한다)' },
				encoding: { attr: 'data-m-encoding', desc: '"auto"(기본 — BOM→UTF-8 엄격시도→EUC-KR 순 판별. UTF-16 은 BOM 으로 인식) · "utf-8" · "euc-kr"' },
				linenumber: { attr: 'data-m-linenumber', desc: '"false" 면 줄번호를 숨긴다. 기본 표시' },
				wrap: { attr: 'data-m-wrap', desc: '"true" 면 긴 줄을 접어서 보여준다. 기본 접지 않음(가로 스크롤)' },
				fill: { attr: 'data-m-fill', desc: '남은 높이 채우기(fauto) 여부. 미지정이면 채운다. 내용만큼만 높이를 쓰려면 "false" 를 준다 — class 를 직접 써서 끄는 방법은 없다 예) <div data-m-type="grid" id="grd_fix" data-m-fill="false">' },
				toolbar: { attr: 'data-m-toolbar', desc: '"false" 면 툴바(찾기·인코딩·모드·복사)를 숨긴다. 기본 표시' },
				zoom: { attr: 'data-m-zoom', desc: '초기 배율(1 = 100%). 글자와 줄 높이가 함께 커진다. 툴바의 − ＋ 로 바꾸고, 배율 표시를 누르면 100% 로 돌아온다' },
				help: { attr: 'data-m-help', desc: '도움말(?) 버튼에 띄울 화면 설명 — "#요소id" 면 그 요소의 내용을, 아니면 값 자체를 HTML 로 쓴다. 뷰어 조작법은 그 뒤에 항상 함께 나온다(폰에서는 옆 설명 패널이 접히므로 이 모달이 유일한 안내다)' },
},
			attrValues: {
				mode: {
					auto: { value: 'auto', desc: '확장자(.xml/.xsd/.svg…)와 내용 첫 글자로 판별(기본)' },
					text: { value: 'text', desc: '텍스트 그대로 — 줄번호·찾기' },
					xml: { value: 'xml', desc: 'XML 트리 — 들여쓰기·접기. 파싱 실패 시 텍스트로 자동 전환' },
				},
				encoding: {
					auto: { value: 'auto', desc: 'BOM → UTF-8 엄격 디코딩 시도 → 실패 시 EUC-KR(기본)' },
					'utf-8': { value: 'utf-8', desc: 'UTF-8 로 못박기' },
					'euc-kr': { value: 'euc-kr', desc: 'EUC-KR(CP949)로 못박기 — 구 시스템 전문·로그' },
				},
			},
			events: {
				onloaded: { attr: 'data-m-onloaded', desc: '로드 완료 — fn(comp, {lines, bytes, encoding, mode}) 예) data-m-onloaded="$p.fn_loaded"' },
				onerror: { attr: 'data-m-onerror', desc: '로드 실패 — fn(comp, error)' },
			},
			methods: {
				load: { sig: 'load(url)', desc: '파일을 연다(바이트로 받아 인코딩 판별 후 디코딩) 예) $p.get(\'txv_main\').load(\'/logs/app.log\')' },
				reload: { sig: 'reload()', desc: '같은 파일을 다시 연다' },
				setValue: { sig: 'setValue(text)', desc: '문자열을 직접 그린다(파일이 아닌 응답 본문 등) 예) $p.get(\'txv_main\').setValue(res.body)' },
				getValue: { sig: 'getValue()', desc: '현재 내용 전체(문자열)' },
				setData: { sig: 'setData(text)', desc: 'setValue 별칭' },
				getData: { sig: 'getData()', desc: 'getValue 별칭' },
				clear: { sig: 'clear()', desc: '내용을 비운다' },
				setMode: { sig: 'setMode(mode)', desc: '보기 모드 변경 — "auto"|"text"|"xml" 예) $p.get(\'txv_main\').setMode(\'xml\')' },
				getMode: { sig: 'getMode()', desc: '실제 적용 중인 모드("text"|"xml")' },
				setEncoding: { sig: 'setEncoding(enc)', desc: '인코딩 변경 후 즉시 다시 디코딩(원본 바이트를 갖고 있다) 예) $p.get(\'txv_main\').setEncoding(\'euc-kr\')' },
				getEncoding: { sig: 'getEncoding()', desc: '실제로 사용된 인코딩' },
				setWrap: { sig: 'setWrap(bool)', desc: '긴 줄 접기 켜기/끄기' },
				setLineNumber: { sig: 'setLineNumber(bool)', desc: '줄번호 표시 켜기/끄기' },
				find: { sig: 'find(keyword)', desc: '찾기 — 일치 줄을 표시하고 첫 일치로 이동. 일치 건수 반환 예) var n = $p.get(\'txv_main\').find(\'ERROR\')' },
				findNext: { sig: 'findNext()', desc: '다음 일치로 이동' },
				findPrev: { sig: 'findPrev()', desc: '이전 일치로 이동' },
				clearFind: { sig: 'clearFind()', desc: '찾기 표시를 지운다' },
				setZoom: { sig: 'setZoom(v)', desc: '배율 지정(1 = 100%, 0.6~2.5 로 제한). 글자와 줄 높이가 **함께** 커지므로 창(window) 렌더 계산이 어긋나지 않는다. 보던 줄이 맨 위에 그대로 남는다 예) $p.get(\'txv_main\').setZoom(1.4)' },
				getZoom: { sig: 'getZoom()', desc: '현재 배율(1 = 100%)' },
				zoomIn: { sig: 'zoomIn()', desc: '10% 확대 — 툴바 ＋ 와 같은 동작' },
				zoomOut: { sig: 'zoomOut()', desc: '10% 축소 — 툴바 − 와 같은 동작' },
				goLine: { sig: 'goLine(n)', desc: 'n 번째 줄로 이동(1부터) 예) $p.get(\'txv_main\').goLine(1200)' },
				getLineCount: { sig: 'getLineCount()', desc: '전체 줄 수' },
				copy: { sig: 'copy()', desc: '전체 내용을 클립보드로 복사(비보안 컨텍스트는 execCommand 폴백)' },
				download: { sig: 'download()', desc: '원본 파일을 내려받는다' },
				showHelp: { sig: 'showHelp()', desc: '도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). 화면이 data-m-help 로 준 설명 + 뷰어 조작법을 함께 보여준다' },
				destroy: { sig: 'destroy()', desc: '컴포넌트 제거 전 내부 버퍼 해제' },
			},
		},

		/* ═══ Hwpviewer — plugins/hwpviewer.js (HWPX 직접 렌더 + 구형 .hwp 는 hwp.js) ═══ */
		Zipviewer: {
			types: ['zipviewer'],
			aka: ['압축파일', 'zip미리보기', '압축보기'],
			desc: '압축파일(zip) 뷰어 — 풀지 않고 폴더 구조를 트리로 보고, 항목 [미리보기]로 그 형식의 담당 뷰어를 바로 띄운다',
			cls: '자동(moca_zipviewer)',

			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="zipviewer" id="zip_main" data-m-src="/files/투입서류.zip"></div>
			 * JS) $p.get('zip_main').load('/files/서류.zip');
			 *     // 항목 [미리보기] = moca.$g.openFileViewer 흐름 — 뷰어 없는 형식은 [받기]로 대체
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id:   { attr: 'id' },
				type: { attr: 'data-m-type' },
				src:  { attr: 'data-m-src', desc: 'zip 파일 URL. 없으면 빈 뷰어로 두고 load(url)/loadFile(File). 한글 파일명(CP949)도 자동 판별해 읽는다' },
				name: { attr: 'data-m-name', desc: '파일명 — **내려받기 파일명**에 쓴다. 프록시(…do?name=파일)·blob URL 은 경로 끝이 이름이 아니라서 필요하다. 없으면 URL 의 name 쿼리 → 경로 마지막 조각 순으로 정한다 (openFileViewer 가 자동 전달)' },
				fill: { attr: 'data-m-fill', desc: '남은 높이 채우기(fauto) 여부. 미지정이면 채운다. 내용만큼만 높이를 쓰려면 "false" 를 준다 — class 를 직접 써서 끄는 방법은 없다 예) <div data-m-type="grid" id="grd_fix" data-m-fill="false">' },
				toolbar: { attr: 'data-m-toolbar', desc: '"false" 면 툴바(파일 수·도움말·내려받기)를 숨긴다. 기본 표시' },
				help: { attr: 'data-m-help', desc: '도움말(?) 버튼에 띄울 화면 설명 — "#요소id" 면 그 요소의 내용을, 아니면 값 자체를 HTML 로 쓴다. 뷰어 조작법은 그 뒤에 항상 함께 나온다' },
			},
			events: {
				onloaded: { attr: 'data-m-onloaded', desc: '읽기 완료 — fn(comp, {files, folders, url})' },
				onerror:  { attr: 'data-m-onerror',  desc: '읽기 실패 — fn(comp, error)' },
			},
			methods: {
				load: { sig: 'load(url)', desc: 'zip 을 연다(내려받아 풀지 않고 목차만 해석) 예) $p.get(\'zip_main\').load(\'/files/서류.zip\')' },
				loadFile: { sig: 'loadFile(file)', desc: '사용자가 고른 File 을 그대로 연다(서버 업로드 없이)' },
				reload: { sig: 'reload()', desc: '같은 URL 을 다시 연다' },
				setValue: { sig: 'setValue(url)', desc: 'load 별칭 — 값(=zip URL) 위임 규약' },
				getValue: { sig: 'getValue()', desc: '현재 zip URL' },
				setData: { sig: 'setData(url)', desc: 'setValue 별칭' },
				getData: { sig: 'getData()', desc: 'getValue 별칭' },
				clear: { sig: 'clear()', desc: '내용을 비운다' },
				getFileList: { sig: 'getFileList()', desc: '압축 안 파일 경로 목록(폴더 제외) 예) var list = $p.get(\'zip_main\').getFileList()' },
				preview: { sig: 'preview(path)', desc: '항목을 담당 뷰어 모달로 연다(바이트를 꺼내 blob URL 로 — 서버 왕복 없음). 담당 뷰어가 없으면 그 항목만 내려받는다 예) $p.get(\'zip_main\').preview(\'docs/계약서.pdf\')' },
				downloadEntry: { sig: 'downloadEntry(path)', desc: '압축 전체가 아니라 그 항목 하나만 내려받는다' },
				download: { sig: 'download()', desc: '원본 zip 을 내려받는다' },
				showHelp: { sig: 'showHelp()', desc: '도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). 화면이 data-m-help 로 준 설명 + 뷰어 조작법을 함께 보여준다' },
				destroy: { sig: 'destroy()', desc: '컴포넌트 제거 전 blob URL 해제' },
			},
		},

		Hwpviewer: {
			types: ['hwpviewer'],
			aka: ['한글파일', '한글문서', 'hwp미리보기', 'hwpx'],
			desc: '한글문서 뷰어 — .hwpx 는 엔진이 직접 렌더(텍스트 선택 가능), 구형 .hwp 는 내용 확인용',
			cls: '자동(moca_hwpviewer)',

			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="hwpviewer" id="hwp_main" data-m-src="/files/협조요청.hwpx"></div>
			 *     <!-- 확장자가 아니라 파일 시그니처로 판별한다(.hwp 이름의 hwpx 가 흔하다) -->
			 * JS) $p.get('hwp_main').load('/files/보고서.hwp');   // 구형이면 자동으로 hwp.js 경로
			 *     var txt = $p.get('hwp_main').getText();          // 본문 전체 텍스트(검색·저장용)
			 *     $p.get('hwp_main').loadFile(el.files[0]);        // 서버 업로드 없이 로컬 파일
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				src: { attr: 'data-m-src', desc: '한글문서 URL(.hwpx 권장 · 구형 .hwp 도 가능). 없으면 빈 뷰어로 두고 load(url)/loadFile(File)' },
				name: { attr: 'data-m-name', desc: '파일명 — **내려받기 파일명**에 쓴다. 프록시(…do?name=파일)·blob URL 은 경로 끝이 이름이 아니라서 필요하다. 없으면 URL 의 name 쿼리 → 경로 마지막 조각 순으로 정한다 (openFileViewer 가 자동 전달)' },
				zoom: { attr: 'data-m-zoom', desc: '초기 배율 — "fit"(폭맞춤) 또는 숫자("1.2"). 미지정 시 PC 는 폭맞춤, **모바일은 100%**(폭맞춤은 A4 가 43%로 줄어 못 읽는다)' },
				fill: { attr: 'data-m-fill', desc: '남은 높이 채우기(fauto) 여부. 미지정이면 채운다. 내용만큼만 높이를 쓰려면 "false" 를 준다 — class 를 직접 써서 끄는 방법은 없다 예) <div data-m-type="grid" id="grd_fix" data-m-fill="false">' },
				toolbar: { attr: 'data-m-toolbar', desc: '"false" 면 툴바(배율·인쇄·내려받기)를 숨긴다. 기본 표시' },
				notice: { attr: 'data-m-notice', desc: '"false" 면 구형 .hwp 의 재현 한계 안내를 숨긴다. 기본 표시' },
				help: { attr: 'data-m-help', desc: '도움말(?) 버튼에 띄울 화면 설명 — "#요소id" 면 그 요소의 내용을, 아니면 값 자체를 HTML 로 쓴다. 뷰어 조작법은 그 뒤에 항상 함께 나온다(폰에서는 옆 설명 패널이 접히므로 이 모달이 유일한 안내다)' },
},
			events: {
				onloaded: { attr: 'data-m-onloaded', desc: '렌더 완료 — fn(comp, {format, pages, chars, url}) 예) data-m-onloaded="$p.fn_loaded"' },
				onerror: { attr: 'data-m-onerror', desc: '로드·렌더 실패 — fn(comp, error)' },
			},
			methods: {
				load: { sig: 'load(url)', desc: '한글문서를 연다(포맷은 시그니처로 자동 판별) 예) $p.get(\'hwp_main\').load(\'/files/협조요청.hwpx\')' },
				loadFile: { sig: 'loadFile(file)', desc: '사용자가 고른 File 을 그대로 연다(서버 업로드 없이)' },
				reload: { sig: 'reload()', desc: '같은 URL 을 다시 연다' },
				setValue: { sig: 'setValue(url)', desc: 'load 별칭 — 값(=파일 URL) 위임 규약' },
				getValue: { sig: 'getValue()', desc: '현재 문서 URL' },
				setData: { sig: 'setData(url)', desc: 'setValue 별칭' },
				getData: { sig: 'getData()', desc: 'getValue 별칭' },
				clear: { sig: 'clear()', desc: '문서를 닫고 뷰어를 비운다' },
				getFormat: { sig: 'getFormat()', desc: '"hwpx"(엔진 직접 렌더) 또는 "hwp"(hwp.js 내용확인) 예) if ($p.get(\'hwp_main\').getFormat() === \'hwp\') …' },
				getText: { sig: 'getText()', desc: '본문 전체 텍스트 — 검색·저장·요약에 그대로 쓴다 예) var t = $p.get(\'hwp_main\').getText()' },
				getPageCount: { sig: 'getPageCount()', desc: '종이(쪽) 수 — HWPX 는 문서에 명시된 쪽나눔 기준' },
				goPage: { sig: 'goPage(n)', desc: '지정 쪽으로 스크롤한다(1부터). 배율이 걸려 있어도 화면 좌표로 계산해 정확히 맞춘다' },
				getPage: { sig: 'getPage()', desc: '현재 보이는 쪽 번호(스크롤하면 툴바 표시와 함께 갱신된다)' },
				nextPage: { sig: 'nextPage()', desc: '다음 쪽으로 이동' },
				prevPage: { sig: 'prevPage()', desc: '이전 쪽으로 이동' },
				getContainer: { sig: 'getContainer()', desc: '렌더 결과 DOM(직접 접근 진입점)' },
				setZoom: { sig: 'setZoom(v)', desc: '배율 — "fit" 또는 숫자 예) $p.get(\'hwp_main\').setZoom(1.5)' },
				getZoom: { sig: 'getZoom()', desc: '배율 설정값' },
				zoomIn: { sig: 'zoomIn()', desc: '한 단계 확대' },
				zoomOut: { sig: 'zoomOut()', desc: '한 단계 축소' },
				fitWidth: { sig: 'fitWidth()', desc: '폭 맞춤' },
				print: { sig: 'print()', desc: '문서만 인쇄한다(툴바 등 화면 UI 제외, 화면 배율과 무관하게 실제 크기). 새 창이 아니라 숨은 iframe 을 쓰므로 팝업 차단에 막히지 않는다 예) $p.get(\'doc_main\').print()' },
				download: { sig: 'download()', desc: '원본 파일을 내려받는다' },
				showHelp: { sig: 'showHelp()', desc: '도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). 화면이 data-m-help 로 준 설명 + 뷰어 조작법을 함께 보여준다' },
				destroy: { sig: 'destroy()', desc: '컴포넌트 제거 전 렌더 결과·이미지 Blob·관찰자 해제' },
			},
		},

		/* ═══ Pptviewer — plugins/pptviewer.js (pptx-preview 래퍼) ═══ */
		Pptviewer: {
			types: ['pptviewer'],
			aka: ['파워포인트', '슬라이드', 'ppt미리보기', 'pptx', 'powerpoint'],
			desc: 'PPT 뷰어(내용 확인용) — 텍스트·표·기본 도형. 애니메이션·SmartArt 는 재현 안 됨',
			cls: '자동(moca_pptviewer)',

			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="pptviewer" id="ppt_main" data-m-src="/files/제안서.pptx"></div>
			 *     <!-- ★ 내용 확인용이다. 정확한 재현이 필요하면 PPT→PDF 로 내보내 pdfviewer 를 쓴다 -->
			 * JS) $p.get('ppt_main').goSlide(3);  $p.get('ppt_main').fitWidth();
			 *     $p.get('ppt_main').loadFile(el.files[0]);   // 서버 업로드 없이 로컬 파일 열기
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				src: { attr: 'data-m-src', desc: 'pptx 파일 URL. 없으면 빈 뷰어로 두고 load(url)/loadFile(File)' },
				name: { attr: 'data-m-name', desc: '파일명 — **내려받기 파일명**에 쓴다. 프록시(…do?name=파일)·blob URL 은 경로 끝이 이름이 아니라서 필요하다. 없으면 URL 의 name 쿼리 → 경로 마지막 조각 순으로 정한다 (openFileViewer 가 자동 전달)' },
				width: { attr: 'data-m-width', desc: '슬라이드 기준 가로 픽셀(기본 960) — 이 크기로 그린 뒤 칸 폭에 맞춰 축소한다' },
				height: { attr: 'data-m-height', desc: '슬라이드 기준 세로 픽셀(기본 540 — 16:9)' },
				fill: { attr: 'data-m-fill', desc: '남은 높이 채우기(fauto) 여부. 미지정이면 채운다. 내용만큼만 높이를 쓰려면 "false" 를 준다 — class 를 직접 써서 끄는 방법은 없다 예) <div data-m-type="grid" id="grd_fix" data-m-fill="false">' },
				toolbar: { attr: 'data-m-toolbar', desc: '"false" 면 툴바(슬라이드 이동·배율·내려받기)를 숨긴다. 기본 표시' },
				notice: { attr: 'data-m-notice', desc: '"false" 면 재현 한계 안내 문구를 숨긴다. 기본 표시' },
				help: { attr: 'data-m-help', desc: '도움말(?) 버튼에 띄울 화면 설명 — "#요소id" 면 그 요소의 내용을, 아니면 값 자체를 HTML 로 쓴다. 뷰어 조작법은 그 뒤에 항상 함께 나온다(폰에서는 옆 설명 패널이 접히므로 이 모달이 유일한 안내다)' },
},
			events: {
				onloaded: { attr: 'data-m-onloaded', desc: '렌더 완료 — fn(comp, {slides, url}) 예) data-m-onloaded="$p.fn_loaded"' },
				onerror: { attr: 'data-m-onerror', desc: '로드·렌더 실패 — fn(comp, error)' },
			},
			methods: {
				load: { sig: 'load(url)', desc: 'pptx 를 연다 예) $p.get(\'ppt_main\').load(\'/files/제안서.pptx\')' },
				loadFile: { sig: 'loadFile(file)', desc: '사용자가 고른 File 을 그대로 연다(서버 업로드 없이)' },
				reload: { sig: 'reload()', desc: '같은 URL 을 다시 연다' },
				setValue: { sig: 'setValue(url)', desc: 'load 별칭 — 값(=파일 URL) 위임 규약' },
				getValue: { sig: 'getValue()', desc: '현재 문서 URL' },
				setData: { sig: 'setData(url)', desc: 'setValue 별칭' },
				getData: { sig: 'getData()', desc: 'getValue 별칭' },
				clear: { sig: 'clear()', desc: '문서를 닫고 뷰어를 비운다' },
				getSlideCount: { sig: 'getSlideCount()', desc: '슬라이드 수' },
				goSlide: { sig: 'goSlide(n)', desc: 'n 번째 슬라이드로 이동(1부터) 예) $p.get(\'ppt_main\').goSlide(3)' },
				next: { sig: 'next()', desc: '다음 슬라이드' },
				prev: { sig: 'prev()', desc: '이전 슬라이드' },
				setZoom: { sig: 'setZoom(v)', desc: '배율 — "fit" 또는 숫자(1=원본 크기)' },
				getZoom: { sig: 'getZoom()', desc: '배율 설정값' },
				fitWidth: { sig: 'fitWidth()', desc: '폭 맞춤' },
				getViewer: { sig: 'getViewer()', desc: '벤더 뷰어 인스턴스(제품 API 직접 사용 진입점)' },
				print: { sig: 'print()', desc: '슬라이드만 인쇄한다(툴바 제외, 화면 배율과 무관하게 실제 크기). 슬라이드는 가로가 길어 **가로 방향(landscape)** 으로 인쇄한다 예) $p.get(\'ppt_main\').print()' },
				download: { sig: 'download()', desc: '원본 파일을 내려받는다' },
				showHelp: { sig: 'showHelp()', desc: '도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). 화면이 data-m-help 로 준 설명 + 뷰어 조작법을 함께 보여준다' },
				destroy: { sig: 'destroy()', desc: '컴포넌트 제거 전 렌더 결과·관찰자 해제' },
			},
		},

		/* ═══ Docviewer — plugins/docviewer.js (docx-preview 래퍼) ═══ */
		Docviewer: {
			types: ['docviewer'],
			aka: ['워드', '워드미리보기', 'word', 'docx'],
			desc: '워드(docx) 뷰어 — 쪽·표·머리말/꼬리말을 원본 레이아웃대로',
			cls: '자동(moca_docviewer)',

			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="docviewer" id="doc_main" data-m-src="/files/계약서.docx"></div>
			 *     <!-- 레이아웃 재현형. 편집은 하지 않는다(보기 전용) -->
			 * JS) $p.get('doc_main').load('/files/구매요청서.docx');
			 *     $p.get('doc_main').fitWidth();   $p.get('doc_main').print();
			 *     $p.get('doc_main').loadFile(el.files[0]);   // 서버 업로드 없이 로컬 파일 열기
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				src: { attr: 'data-m-src', desc: 'docx 파일 URL. 없으면 빈 뷰어로 두고 load(url)/loadFile(File)' },
				name: { attr: 'data-m-name', desc: '파일명 — **내려받기 파일명**에 쓴다. 프록시(…do?name=파일)·blob URL 은 경로 끝이 이름이 아니라서 필요하다. 없으면 URL 의 name 쿼리 → 경로 마지막 조각 순으로 정한다 (openFileViewer 가 자동 전달)' },
				zoom: { attr: 'data-m-zoom', desc: '초기 배율 — "fit"(폭맞춤) 또는 숫자("1.2"). 미지정 시 PC 는 폭맞춤, **모바일은 100%**(폭맞춤은 A4 가 43%로 줄어 못 읽는다)' },
				fill: { attr: 'data-m-fill', desc: '남은 높이 채우기(fauto) 여부. 미지정이면 채운다. 내용만큼만 높이를 쓰려면 "false" 를 준다 — class 를 직접 써서 끄는 방법은 없다 예) <div data-m-type="grid" id="grd_fix" data-m-fill="false">' },
				toolbar: { attr: 'data-m-toolbar', desc: '"false" 면 툴바(배율·인쇄·내려받기)를 숨긴다. 기본 표시' },
				header: { attr: 'data-m-header', desc: '"false" 면 머리말을 그리지 않는다. 기본 그림' },
				footer: { attr: 'data-m-footer', desc: '"false" 면 꼬리말을 그리지 않는다. 기본 그림' },
				breakpages: { attr: 'data-m-breakpages', desc: '"false" 면 쪽을 나누지 않고 이어서 그린다(긴 문서를 훑을 때). 기본 쪽 나눔' },
				help: { attr: 'data-m-help', desc: '도움말(?) 버튼에 띄울 화면 설명 — "#요소id" 면 그 요소의 내용을, 아니면 값 자체를 HTML 로 쓴다. 뷰어 조작법은 그 뒤에 항상 함께 나온다(폰에서는 옆 설명 패널이 접히므로 이 모달이 유일한 안내다)' },
},
			events: {
				onloaded: { attr: 'data-m-onloaded', desc: '렌더 완료 — fn(comp, {pages, url}) 예) data-m-onloaded="$p.fn_loaded"' },
				onerror: { attr: 'data-m-onerror', desc: '로드·렌더 실패 — fn(comp, error)' },
			},
			methods: {
				load: { sig: 'load(url)', desc: 'docx 를 연다 예) $p.get(\'doc_main\').load(\'/files/계약서.docx\')' },
				loadFile: { sig: 'loadFile(file)', desc: '사용자가 고른 File 을 그대로 연다(서버 업로드 없이) 예) $p.get(\'doc_main\').loadFile(el.files[0])' },
				reload: { sig: 'reload()', desc: '같은 URL 을 다시 연다' },
				setValue: { sig: 'setValue(url)', desc: 'load 별칭 — 값(=파일 URL) 위임 규약' },
				getValue: { sig: 'getValue()', desc: '현재 문서 URL' },
				setData: { sig: 'setData(url)', desc: 'setValue 별칭' },
				getData: { sig: 'getData()', desc: 'getValue 별칭' },
				clear: { sig: 'clear()', desc: '문서를 닫고 뷰어를 비운다' },
				setZoom: { sig: 'setZoom(v)', desc: '배율 — "fit" 또는 숫자 예) $p.get(\'doc_main\').setZoom(1.5)' },
				getZoom: { sig: 'getZoom()', desc: '배율 설정값' },
				zoomIn: { sig: 'zoomIn()', desc: '한 단계 확대' },
				zoomOut: { sig: 'zoomOut()', desc: '한 단계 축소' },
				fitWidth: { sig: 'fitWidth()', desc: '폭 맞춤' },
				getPageCount: { sig: 'getPageCount()', desc: '렌더된 쪽 수' },
				goPage: { sig: 'goPage(n)', desc: '지정 쪽으로 스크롤한다(1부터). 배율이 걸려 있어도 화면 좌표로 계산해 정확히 맞춘다' },
				getPage: { sig: 'getPage()', desc: '현재 보이는 쪽 번호(스크롤하면 툴바 표시와 함께 갱신된다)' },
				nextPage: { sig: 'nextPage()', desc: '다음 쪽으로 이동' },
				prevPage: { sig: 'prevPage()', desc: '이전 쪽으로 이동' },
				getContainer: { sig: 'getContainer()', desc: '렌더 결과 DOM(제품 DOM 직접 접근 진입점)' },
				print: { sig: 'print()', desc: '문서만 인쇄한다(툴바 등 화면 UI 제외, 화면 배율과 무관하게 실제 크기). 새 창이 아니라 숨은 iframe 을 쓰므로 팝업 차단에 막히지 않는다 예) $p.get(\'doc_main\').print()' },
				download: { sig: 'download()', desc: '원본 파일을 내려받는다' },
				showHelp: { sig: 'showHelp()', desc: '도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). 화면이 data-m-help 로 준 설명 + 뷰어 조작법을 함께 보여준다' },
				destroy: { sig: 'destroy()', desc: '컴포넌트 제거 전 렌더 결과·관찰자 해제' },
			},
		},

		/* ═══ Excelviewer — plugins/excelviewer.js (SheetJS 파싱 + 뷰어 전용 경량 그리드 렌더) ═══ */
		Excelviewer: {
			types: ['excelviewer'],
			aka: ['엑셀미리보기', '엑셀보기', 'xlsx', 'spreadsheet viewer'],
			desc: '엑셀 뷰어(SheetJS 파싱 + 뷰어 전용 경량 그리드(viewgrid) 렌더) — 시트 탭·정렬(원본값 기준)·필터',
			cls: '자동(moca_excelviewer)',

			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="excelviewer" id="xlv_main" data-m-src="/files/매출집계.xlsx"></div>
			 *     <!-- 표는 뷰어 전용 경량 그리드(viewgrid)가 그린다 → 정렬·필터가 그대로 동작 -->
			 * JS) $p.get('xlv_main').setSheet('2분기');            // 시트 전환
			 *     $p.get('xlv_main').getGrid().drawGrid(rows);     // 내부 ViewGrid API(읽기 전용)
			 *     $p.get('xlv_main').loadFile(inputEl.files[0]);   // 업로드 없이 로컬 파일 열기
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				src: { attr: 'data-m-src', desc: '엑셀 파일 URL(xlsx·xls·csv). 없으면 빈 뷰어로 두고 load(url)/loadFile(File)' },
				name: { attr: 'data-m-name', desc: '파일명 — **내려받기 파일명**에 쓴다. 프록시(…do?name=파일)·blob URL 은 경로 끝이 이름이 아니라서 필요하다. 없으면 URL 의 name 쿼리 → 경로 마지막 조각 순으로 정한다 (openFileViewer 가 자동 전달)' },
				header: { attr: 'data-m-header', desc: '"false" 면 첫 행도 데이터로 본다(컬럼 제목은 A·B·C…). 기본은 첫 행을 컬럼 제목으로' },
				sheet: { attr: 'data-m-sheet', desc: '처음 열 시트 — 이름 또는 0부터의 번호. 미지정 시 첫 시트' },
				sheettab: { attr: 'data-m-sheettab', desc: '"false" 면 시트 탭을 숨긴다. 기본은 시트가 2장 이상일 때 표시' },
				maxrows: { attr: 'data-m-maxrows', desc: '그리드에 그릴 최대 행 수(기본 10000) — 넘으면 앞부분만 표시하고 안내' },
				help: { attr: 'data-m-help', desc: '도움말(?) 버튼에 띄울 화면 설명 — "#요소id" 면 그 요소의 내용을, 아니면 값 자체를 HTML 로 쓴다. 뷰어 조작법은 그 뒤에 항상 함께 나온다(폰에서는 옆 설명 패널이 접히므로 이 모달이 유일한 안내다)' },
},
			events: {
				onloaded: { attr: 'data-m-onloaded', desc: '로드 완료 — fn(comp, {sheets, sheet, rows, cols}) 예) data-m-onloaded="$p.fn_loaded"' },
				onsheetchange: { attr: 'data-m-onsheetchange', desc: '시트 전환 — fn(comp, sheetName)' },
				onerror: { attr: 'data-m-onerror', desc: '로드 실패 — fn(comp, error)' },
			},
			methods: {
				load: { sig: 'load(url)', desc: 'URL 에서 엑셀을 연다 예) $p.get(\'xlv_main\').load(\'/files/매출집계.xlsx\')' },
				loadFile: { sig: 'loadFile(file)', desc: '사용자가 고른 File 객체를 그대로 연다(서버 업로드 없이 브라우저에서 파싱) 예) $p.get(\'xlv_main\').loadFile(el.files[0])' },
				reload: { sig: 'reload()', desc: '같은 URL 을 다시 연다' },
				setValue: { sig: 'setValue(url)', desc: 'load 별칭 — 값(=파일 URL) 위임 규약' },
				getValue: { sig: 'getValue()', desc: '현재 파일 URL' },
				setData: { sig: 'setData(url)', desc: 'setValue 별칭' },
				getData: { sig: 'getData()', desc: 'getValue 별칭' },
				clear: { sig: 'clear()', desc: '내용을 비운다' },
				getSheetNames: { sig: 'getSheetNames()', desc: '시트 이름 목록 예) var names = $p.get(\'xlv_main\').getSheetNames()' },
				getSheet: { sig: 'getSheet()', desc: '현재 시트 이름' },
				setSheet: { sig: 'setSheet(nameOrIndex)', desc: '시트 전환(이름 또는 0부터의 번호) 예) $p.get(\'xlv_main\').setSheet(1)' },
				getRows: { sig: 'getRows()', desc: '현재 시트의 행 데이터(컬럼 id 키의 객체 배열)' },
				getColumns: { sig: 'getColumns()', desc: '현재 시트의 컬럼 정의 [{id,label,width}]' },
				getGrid: { sig: 'getGrid()', desc: '내부 뷰어 그리드(ViewGrid — js/viewgrid.js) 인스턴스. 읽기 전용 표시·정렬·필터만 가진 경량 그리드다(업무용 grid.js 아님 — AnyView 단품에 업무 그리드를 싣지 않기 위한 분리, 2026-08-28) 예) $p.get(\'xlv_main\').getGrid().redrawGrid()' },
				getWorkbook: { sig: 'getWorkbook()', desc: 'SheetJS 워크북(제품 API 직접 사용 진입점) 예) $p.get(\'xlv_main\').getWorkbook().Sheets' },
				download: { sig: 'download()', desc: '원본 파일을 내려받는다' },
				showHelp: { sig: 'showHelp()', desc: '도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). 화면이 data-m-help 로 준 설명 + 뷰어 조작법을 함께 보여준다' },
				destroy: { sig: 'destroy()', desc: '컴포넌트 제거 전 내부 그리드·워크북 해제' },
			},
		},

		/* ═══ Imageviewer — plugins/imageviewer.js (Viewer.js 래퍼) ═══ */
		Imageviewer: {
			types: ['imageviewer'],
			aka: ['이미지확대', '사진보기', '이미지미리보기', '갤러리', 'image viewer', 'lightbox'],
			desc: '이미지 뷰어(Viewer.js 래퍼) — 확대·회전·반전·슬라이드쇼·내려받기',
			cls: '자동(moca_imageviewer)',

			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="imageviewer" id="imv_main" data-m-src="/img/도면1.svg,/img/도면2.svg"></div>
			 *     <!-- 기본 inline: 뷰어가 그 칸을 채운다. data-m-mode="modal" 이면 썸네일 격자 + 클릭 시 전체화면 -->
			 * JS) $p.get('imv_main').setValue([{url:'/f/1.jpg', name:'현장사진'}, {url:'/f/2.jpg', name:'도면'}]);
			 *     $p.get('imv_main').view(1);  $p.get('imv_main').rotate(90);  $p.get('imv_main').flipX();
			 *     $p.get('imv_main').getViewer(function(v){ v.zoomTo(1); });   // 제품 API 직접
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				src: { attr: 'data-m-src', desc: '이미지 URL 목록(쉼표 구분). 목록이 동적이면 생략하고 setValue(list)' },
				mode: { attr: 'data-m-mode', desc: '"inline"(기본) 뷰어가 칸을 채움 · "modal" 썸네일 격자 + 클릭 시 전체화면' },
				index: { attr: 'data-m-index', desc: '처음 표시할 이미지 번호(0부터, 기본 0)' },
				name: { attr: 'data-m-name', desc: '파일명 — **내려받기 파일명**에 쓴다(이미지가 하나일 때). 프록시(…do?name=파일)·blob URL 은 경로 끝이 이름이 아니라서 필요하다. 없으면 목록 항목의 name → URL 의 name 쿼리 → 경로 마지막 조각 순 (openFileViewer 가 자동 전달)' },
				fill: { attr: 'data-m-fill', desc: '남은 높이 채우기(fauto) 여부. 미지정이면 채운다. 내용만큼만 높이를 쓰려면 "false" 를 준다 — class 를 직접 써서 끄는 방법은 없다 예) <div data-m-type="grid" id="grd_fix" data-m-fill="false">' },
				toolbar: { attr: 'data-m-toolbar', desc: '"false" 면 툴바(확대·회전·반전 등)를 감춘다. 기본 표시' },
				navbar: { attr: 'data-m-navbar', desc: '"false" 면 하단 썸네일 줄을 감춘다. 기본 표시' },
				title: { attr: 'data-m-title', desc: '"false" 면 이미지 이름 표시를 감춘다. 기본 표시' },
				loop: { attr: 'data-m-loop', desc: '"false" 면 마지막에서 처음으로 순환하지 않는다. 기본 순환' },
				keyboard: { attr: 'data-m-keyboard', desc: '"false" 면 키보드 조작(←→·Esc 등)을 끈다. 기본 사용' },
				help: { attr: 'data-m-help', desc: '도움말(?) 버튼에 띄울 화면 설명 — "#요소id" 면 그 요소의 내용을, 아니면 값 자체를 HTML 로 쓴다. 뷰어 조작법은 그 뒤에 항상 함께 나온다(폰에서는 옆 설명 패널이 접히므로 이 모달이 유일한 안내다)' },
			},
			attrValues: {
				mode: {
					inline: { value: 'inline', desc: '뷰어가 칸을 그대로 채운다(기본) — 도면·스캔 확인용 업무화면' },
					modal: { value: 'modal', desc: '썸네일 격자를 보여주고 클릭 시 전체화면 오버레이 — 첨부 목록형' },
				},
			},
			events: {
				onviewed: { attr: 'data-m-onviewed', desc: '이미지 표시 완료 — fn(comp, index) 예) data-m-onviewed="$p.fn_viewed"' },
				onshow: { attr: 'data-m-onshow', desc: '모달 뷰어가 열림 — fn(comp)' },
				onhide: { attr: 'data-m-onhide', desc: '모달 뷰어가 닫힘 — fn(comp)' },
				onzoomed: { attr: 'data-m-onzoomed', desc: '배율 변경 — fn(comp, ratio)' },
				onrotated: { attr: 'data-m-onrotated', desc: '회전 — fn(comp, degree)' },
			},
			methods: {
				setValue: { sig: 'setValue(list)', desc: '이미지 목록 전체 교체. 문자열("a.jpg,b.jpg")·배열·객체배열([{url,name}]) 허용 예) $p.get(\'imv_main\').setValue([{url:\'/f/1.jpg\',name:\'현장사진\'}])' },
				getValue: { sig: 'getValue()', desc: '현재 목록([{url,name}]) 반환' },
				setData: { sig: 'setData(list)', desc: 'setValue 별칭 — form.reset 등 값 위임 규약' },
				getData: { sig: 'getData()', desc: 'getValue 별칭' },
				add: { sig: 'add(list)', desc: '목록 뒤에 덧붙인다 예) $p.get(\'imv_main\').add(\'/f/3.jpg\')' },
				clear: { sig: 'clear()', desc: '목록을 비운다' },
				show: { sig: 'show([index])', desc: '모달 뷰어를 연다(인라인은 이미 보이는 상태) 예) $p.get(\'imv_main\').show(2)' },
				hide: { sig: 'hide()', desc: '모달 뷰어를 닫는다' },
				view: { sig: 'view(index)', desc: 'index 번째 이미지 표시(0부터) 예) $p.get(\'imv_main\').view(1)' },
				next: { sig: 'next()', desc: '다음 이미지' },
				prev: { sig: 'prev()', desc: '이전 이미지' },
				getIndex: { sig: 'getIndex()', desc: '현재 보고 있는 이미지 번호(0부터)' },
				getCount: { sig: 'getCount()', desc: '목록 개수' },
				zoom: { sig: 'zoom(ratio)', desc: '상대 확대·축소(0.1=10% 확대, -0.1=축소) 예) $p.get(\'imv_main\').zoom(0.2)' },
				zoomTo: { sig: 'zoomTo(ratio)', desc: '절대 배율(1=원본 크기)' },
				rotate: { sig: 'rotate(deg)', desc: '상대 회전 예) $p.get(\'imv_main\').rotate(90)' },
				rotateTo: { sig: 'rotateTo(deg)', desc: '절대 회전각' },
				flipX: { sig: 'flipX()', desc: '좌우 반전(스캔 뒤집힘 보정)' },
				flipY: { sig: 'flipY()', desc: '상하 반전' },
				reset: { sig: 'reset()', desc: '확대·회전·이동을 원래대로' },
				play: { sig: 'play()', desc: '슬라이드쇼 시작' },
				stop: { sig: 'stop()', desc: '슬라이드쇼 정지' },
				full: { sig: 'full()', desc: '브라우저 전체화면 진입' },
				exit: { sig: 'exit()', desc: '전체화면 해제' },
				update: { sig: 'update()', desc: '컨테이너 크기가 바뀐 뒤 뷰어 재계산(레이아웃 비율 변경 등)' },
				download: { sig: 'download()', desc: '지금 보고 있는 이미지를 내려받는다(모서리 ↓ 버튼과 같은 동작). 파일명은 data-m-name → 항목 name → URL 규칙' },
				getViewer: { sig: 'getViewer(cb)', desc: 'Viewer 인스턴스를 콜백으로 넘긴다. 제품 API 직접 사용 진입점 예) $p.get(\'imv_main\').getViewer(function(v){ v.zoomTo(1); })' },
				getViewerObj: { sig: 'getViewerObj()', desc: '현재 Viewer 인스턴스(미생성이면 null)' },
				showHelp: { sig: 'showHelp()', desc: '도움말 모달을 띄운다(툴바 ? 버튼과 같은 동작). 화면이 data-m-help 로 준 설명 + 뷰어 조작법을 함께 보여준다' },
				destroy: { sig: 'destroy()', desc: '컴포넌트 제거 전 Viewer 인스턴스 해제. 위젯 onwidgetdestroy 등에서 사용' },
			},
		},

		/* ═══ FileUpload — fileupload.js ═══ */
		FileUpload: {
			types: ['fileupload'],
			aka: ['첨부파일', '파일첨부', '첨부', '파일올리기', '업로드', 'attachment', 'upload', 'file input'],
			desc: '파일 업로드·목록',
			cls: '—',

			/* attrs / events — fileupload 가 읽는 속성·발생 이벤트의 단일 선언부(한 곳 관리). */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="fileupload" id="fileGrid" style="height:180px" data-m-label="첨부파일"
			 *      data-m-uploadurl="/system/demo/ui/com/POP_FILEUPLOAD_LOCAL.html"  <!-- 기본값 — 생략 가능 -->
			 *      data-m-ondblclick="$p.fn_fileDbl"></div>                       <!-- 미지정 시 기본=파일 다운로드 -->
			 * JS) var f = $p.get('fileGrid');
			 *     f.load(contentId);        // DB 조회 표시      f.setData(files, contentId);  // 조회결과 재활용
			 *     f.setEditable(true);      // 업로드버튼 노출    await f.save(contentId);      // desc UPDATE + 신규 INSERT
			 *     f.reset();  f.getList();
			 * ─────────────────────────────────────────────────────── */
			attrs: {
			  id: { attr: 'id' },
			  label: { attr: 'data-m-label', desc: '첨부 영역 라벨(기본 "첨부파일")' },
			  uploadUrl: { attr: 'data-m-uploadurl', desc: '업로드 팝업 화면 URL(이 화면만 다른 팝업을 쓸 때). 생략하면 프로젝트 설정 mconfig.fileUploadPopup, 그것도 없으면 현재 프로젝트의 ui/com/POP_FILEUPLOAD_LOCAL.html 로 유도한다 — 프로젝트 전체의 업로드 방식은 화면마다 적지 말고 moca_config.js 에서 정한다' },
			  scopeId: { attr: 'data-m-scopeid', desc: '스코프(frame) id' },
			  selectQuery: { attr: 'data-m-selectquery', desc: '파일목록 조회 queryId(기본 selectTerpFileGrid) — 프로젝트별 파일 테이블 사용 시 오버라이드' },
			  insertQuery: { attr: 'data-m-insertquery', desc: '신규 파일 저장 queryId(기본 insertTerpFile)' },
			  updateQuery: { attr: 'data-m-updatequery', desc: '파일 설명 수정 queryId(기본 updateTerpFileDesc)' },
			  deleteQuery: { attr: 'data-m-deletequery', desc: '파일 삭제 queryId(기본 없음 — ★선언한 화면만 save() 가 삭제선택(☑=\'D\') 행을 삭제한다). 미선언이면 D행은 건너뛰고 console.warn — 자체 삭제 엔드포인트를 쓰는 화면(TPL021)이 기본 쿼리로 엉뚱한 테이블을 지우지 않게 하기 위한 규약. 파라미터는 FILE_IDX·CONTENT_ID' },
			  autoHeight: { attr: 'data-m-autoheight', desc: '첨부 개수에 따라 높이를 접고 펴기(기본 true). "false" 면 박스 형태를 유지하고 높이는 CSS/레이아웃이 정한다 — 목록이 항상 보여야 하는 화면용' },
			  ondelete: { attr: 'data-m-ondelete', desc: '(선택) 즉시 삭제 — [저장] 단계가 없는 화면용. 함수 이름을 주면 삭제선택(☑) 대신 줄마다 [✕] 버튼을 두고, 누르면 fn(row, comp) 를 불러 서버에서 지운 뒤 그 줄을 목록에서 뺀다. fn 이 false(또는 Promise 가 false)를 돌려주면 줄을 남긴다. 이때 행상태·삭제선택 특수컬럼은 만들지 않는다 예) data-m-ondelete="$p.fn_attachDel"' },
			  linkcopy: { attr: 'data-m-linkcopy', desc: '(선택) 목록 줄마다 [링크복사] 버튼 칸(파일명 뒤)을 붙인다. 누르면 그 파일 링크를 「파일명」 글자의 a 태그로 클립보드에 넣어, 편집기(ckeditor)에 붙여 넣으면 커서 자리에 파일명 링크가 들어간다. "true" = 기본 주소(구글 드라이브 직접 다운로드), 함수 이름이면 fn(row) 가 돌려준 주소 예) data-m-linkcopy="true"' },
			  folder: { attr: 'data-m-folder', desc: '(선택) 올릴 곳 — 업로드 팝업에 data.folder 로 그대로 넘긴다(해석은 팝업·서버 몫 — ERP 는 구글 드라이브 폴더 ID, 서버가 정해 둔 폴더만 받는다). 생략하면 팝업 기본 폴더 예) data-m-folder="1ONJEt0qX1SClySFKOcpvDWrtUPspZTWu"' },
			  delCheck: { attr: 'data-m-delcheck', desc: '삭제선택(☑) 컬럼 사용 여부(기본 true — 그리드 특수컬럼 규약과 동일). "false" 면 ☑ 자체가 없어 삭제대상 행이 생기지 않는다 → 삭제를 아예 막는 화면은 deleteQuery 도 필요 없다' },
			},

			attrValues: {
			  autoHeight: {
			    true:  { value: 'true',  desc: '기본 — 0개면 툴바만, 1개 이상이면 최대 2행까지 펼침' },
			    false: { value: 'false', desc: '박스 고정 — 부모 칸을 채운다(레이아웃 칸/CSS 로 높이 지정)' },
			  },
			  delCheck: {
			    true:  { value: 'true',  desc: '기본 — ☑ 체크 후 [저장] 시 deleteQuery 로 삭제' },
			    false: { value: 'false', desc: '☑ 컬럼 미생성 — 첨부 삭제를 제공하지 않는 화면(공개 데모 등)' },
			  },
			},

			events: {
			  uploadClick: { attr: 'data-m-onuploadclick', desc: '[파일업로드] 클릭 시(팝업 열기 직전). 핸들러: fn(fileupload인스턴스). ★ false 를 반환하면 팝업을 열지 않는다 — 업로드를 막고 안내만 하는 화면용(공개 데모 등). 툴바 버튼과 openUploadPopup() API 양쪽에 모두 걸린다 예) $p.fn_beforeUpload = function(){ com.alert(\'데모버전에서는 첨부파일 업로드가 제한됩니다.\'); return false; }' },
			  dblClick: { attr: 'data-m-ondblclick', desc: '파일 행 더블클릭 시(PC). 핸들러: fn(grd, rowIndex, colIndex, colId). 미지정이면 기본 = 해당 행 파일 다운로드. ★ 모바일엔 더블클릭이 없어 컴포넌트가 다운로드 아이콘 버튼 컬럼을 자동으로 넣고(대신 [파일크기] 컬럼은 접힘) 그 버튼이 이 핸들러를 같은 인자로 호출한다 — 동작을 바꿔도 PC·모바일이 함께 따라간다' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 fileupload.js 의 proto 정의부 참고. */
			methods: {
				load: { sig: 'load(contentId)', desc: 'DB 파일목록 조회 후 표시 예) $p.get(\'fileGrid\').load(row.BOARD_IDX)' },
				setData: { sig: 'setData(files, contentId)', desc: '조회된 결과 직접 세팅(재활용) 예) $p.get(\'fileGrid\').setData(res.fileList, row.BOARD_IDX)' },
				save: { sig: 'save(contentId[, done])', desc: 'desc UPDATE + 신규 INSERT — Promise 반환(await 가능) 예) await $p.get(\'fileGrid\').save(newIdx)' },
				setEditable: { sig: 'setEditable(bool)', desc: '업로드 버튼 노출/숨김 예) $p.get(\'fileGrid\').setEditable(true)' },
				openUploadPopup: { sig: 'openUploadPopup()', desc: '업로드 팝업 열기 — 화면 버튼에서 바로 띄울 때 예) $p.get(\'fileGrid\').openUploadPopup()' },
				reset: { sig: 'reset()', desc: '초기화 예) $p.get(\'fileGrid\').reset()' },
				getList: { sig: 'getList()', desc: '현재 목록 반환 예) var files = $p.get(\'fileGrid\').getList()' },
			},
		},

		/* ═══ FloatingButton — floatingButton.js ═══ */
		FloatingButton: {
			types: ['floatingButton'],
			aka: ['플로팅버튼', '떠있는버튼', 'fab', 'floating button'],
			desc: '화면 위에 떠 있는 액션 버튼(FAB) — 기본 우하단, 꾹 눌러 드래그 이동. buttonGroup 모바일 신규 FAB 의 실체',
			cls: '자동(moca_fab)',

			/* attrs — floatingButton 이 읽는 속성의 단일 선언부. '논리명: 실제 속성명' */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="floatingButton" id="fab_new" data-m-label="신규"
			 *      data-m-icon="plus" data-m-onclick="$p.fn_new"></div>
			 * (라벨 생략 시 아이콘만 있는 원형, 라벨 지정 시 알약형.
			 *  기본으로 꾹 누르면(350ms) 드래그 모드로 전환돼 버튼을 자유롭게 옮길 수 있다)
			 * ─────────────────────────────────────────────────────── */
			attrs: {
			    id: { attr: 'id' },
			    type: { attr: 'data-m-type' },
			    label: { attr: 'data-m-label', desc: '(선택) 아이콘 옆 텍스트 라벨 — 지정 시 알약형(moca_fab_ext), 생략 시 원형. aria-label 로도 사용(라벨 생략 시 마크업에 직접 준 aria-label 은 보존된다)' },
			    icon: { attr: 'data-m-icon', desc: '아이콘 3형태 — 내장 "plus"(기본, 색 자동추종) / 이미지 경로("/"·"." 포함 시 img — 엔진·프로젝트 아이콘 모두 경로를 그대로 적는다) / 그 외 문자열은 글리프 텍스트(이모지 등, 색 자동추종). img 형태는 파일 원색이라 data-m-color 미적용(색 추종이 필요하면 data-m-iconmode="mask") 예) data-m-icon="/vendor/moca/images/icon_calendar.svg"' },
			    iconmode: { attr: 'data-m-iconmode', desc: '(선택) 경로 아이콘 렌더 방식 — 기본 img(파일 원색). "mask" 면 CSS mask 로 currentColor 를 채워 색(테마·상태)을 자동 추종. 내장 plus·글리프 아이콘에는 무관 예) data-m-iconmode="mask"' },
			    bgcolor: { attr: 'data-m-bgcolor', desc: '(선택) 배경색 — CSS 색상값. 기본 var(--c-primary)(테마 자동 추종)' },
			    color: { attr: 'data-m-color', desc: '(선택) 아이콘·글자색 — CSS 색상값. 기본 var(--c-bg)' },
			    position: { attr: 'data-m-position', desc: '초기 위치 모서리 — 기본 rb(우하)' },
			    draggable: { attr: 'data-m-draggable', desc: '"false" 면 꾹눌러 드래그 이동 끔(기본 켜짐). 이동 위치는 화면이 살아있는 동안만 유지(재로드 시 원위치)' },
			    onclick: { attr: 'data-m-onclick', desc: '클릭 시 화면 함수 — fn(comp). 드래그로 이동한 직후의 클릭은 발화하지 않는다 예) data-m-onclick="$p.fn_new"' },
			    scopeId: { attr: 'data-m-scopeid', desc: '스코프(frame) id' },
			},

			attrValues: {
			    iconmode: {
			        img: { value: 'img', desc: 'img 태그로 파일 원색 렌더(기본)' },
			        mask: { value: 'mask', desc: 'CSS mask + currentColor — 색(테마·상태) 자동 추종' },
			    },
			    position: {
			        rb: { value: 'rb', desc: '우하단(기본)' },
			        lb: { value: 'lb', desc: '좌하단' },
			        rt: { value: 'rt', desc: '우상단' },
			        lt: { value: 'lt', desc: '좌상단' },
			    },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리). */
			methods: {
				show: { sig: 'show()', desc: '표시(인라인 숨김 해제) 예) $p.get(\'fab_new\').show()' },
				hide: { sig: 'hide()', desc: '숨김 예) $p.get(\'fab_new\').hide()' },
			},
		},

		/* ═══ Dataset — plugins/dataset.js ═══
		 * 데이터셋 방식으로 개발해 온 팀을 위한 어댑터. 코어가 아니라 plugins 소속이며,
		 * 그리드에 붙으면 그 그리드의 list·_system.status 를 그대로 가리킨다(사본을 만들지 않는다). */
		Dataset: {
			types: ['dataset'],
			aka: ['데이터셋', '데이터바인딩', '넥사크로', 'dataset', 'binding'],
			file: 'plugins/dataset.js',
			desc: '데이터셋 어댑터 — 이름으로 부르는 데이터 묶음. 데이터 구조(컬럼)를 선언하고 그리드·폼·콤보를 data-m-dataset 으로 붙이는 넥사크로식(그리드 컬럼 id 와 데이터셋 컬럼 id 가 같으면 매칭)과, 그리드를 가리키기만 하는 방식 둘 다 된다. 행 상태(C/U/D)·변경분 수집·행 이동·찾기·집계를 데이터셋 API 로 다룬다(이주 팀용, 신규 화면 표준은 직접 바인딩 — 철학 8)',
			cls: '—',

			/* ── 사용 예 ① 데이터셋 우선(넥사크로식) — 구조를 먼저 선언하고 컴포넌트가 붙는다 ──
			 * <div data-m-type="dataset" id="ds_emp" data-m-onrowposchanged="$p.fn_moved" data-m-onvaluechanged="$p.fn_changed">
			 *   <div data-m-col="EMP_NO" data-m-label="사번"></div>                                  <!-- 데이터 구조만 — 폭·편집은 그리드 몫 -->
			 *   <div data-m-col="EMP_NM" data-m-label="이름" data-m-required="true"></div>
			 *   <div data-m-col="SAL"    data-m-label="급여" data-m-coltype="number" data-m-default="0"></div>
			 * </div>
			 * <div data-m-type="grid"  id="grd_emp" data-m-dataset="ds_emp">                 <!-- 그리드는 종전대로 컬럼을 선언 -->
			 *   <div data-m-col="EMP_NO" data-m-label="사번" data-m-width="110px"></div>          <!-- 컬럼 id 가 같으면 데이터셋 컬럼과 매칭 -->
			 *   <div data-m-col="SAL"    data-m-label="급여" data-m-width="120px" data-m-readonly="false" class="tar"></div>
			 * </div>
			 * <div data-m-type="form"  id="fom_emp" data-m-dataset="ds_emp">…</div>          <!-- 행 이동에 따라 채워진다 -->
			 * <div data-m-type="selectbox" id="cbo_dept" data-m-dataset="ds_dept" data-m-cdkey="DEPT_CD" data-m-nmkey="DEPT_NM"></div>
			 * JS) var ds = $p.get('ds_emp');
			 *     ds.setData(res.list);  ds.rowcount;  ds.getColumn(0,'SAL');  ds.setColumn(0,'SAL',3200000);
			 *     ds.addRow();  ds.insertRow(2,{EMP_NM:'신규'});  ds.deleteRow(2);  ds.restoreRow(0);  ds.rowposition = 3;
			 *     ds.findRow('DEPT','개발팀');  ds.getCaseCount('SAL >= 4000000');  ds.getSum('SAL');
			 *     if (ds.validate()) tran.save({ list: ds.getModified() }, function () { ds.applyChange(); });
			 *
			 * ── 사용 예 ② 그리드 우선 — 그리드가 컬럼을 갖고 데이터셋은 그것을 가리킨다 ──
			 * <div data-m-type="dataset" id="ds_emp" data-m-grid="grd_emp" data-m-form="fom_emp"
			 *      data-m-columns='[{"id":"EMP_NM","required":"true"},{"id":"SAL","type":"number"}]'></div>
			 * ─────────────────────────────────────────────────────── */
			attrs: {
			    id: { attr: 'id' },
			    type: { attr: 'data-m-type' },
			    grid: { attr: 'data-m-grid', desc: '붙일 그리드 id — 붙이면 그 그리드의 데이터가 곧 이 데이터셋이다(사본 없음). 화면 로드 후 자동 연결. 그리드 쪽에서 data-m-dataset 으로 붙여도 같다' },
			    form: { attr: 'data-m-form', desc: '붙일 폼 id(쉼표로 여러 개). 그리드가 함께 붙어 있으면 form 의 data-m-refgrid 연동(§19)에 위임한다' },
			    columns: { attr: 'data-m-columns', desc: '컬럼 정의 JSON 배열 — [{id, label, type:"number"|"string"|"date", default, required:"true"}]. 자식 div(data-m-col) 선언과 같은 뜻이며 자식 div 가 있으면 그것이 우선. 선언한 컬럼은 setData/addRow 때 기본값·타입이 맞춰지고 validate 의 필수검사 기준이 된다. 그리드 컬럼과는 id 가 같으면 매칭된다(표시 속성은 그리드 컬럼에 적는다)' },
			    scopeId: { attr: 'data-m-scopeid', desc: '스코프(frame) id' },
			    /* 컬럼 선언 — 데이터셋의 자식 div. 데이터 구조만 말한다(폭·정렬·편집 여부는 그리드 컬럼 §70 의 몫). 그리드 컬럼 id 와 같으면 매칭 */
			    colDiv: {
			        col: { attr: 'data-m-col', desc: '컬럼 id(필수). 자식 div 하나가 컬럼 하나. 붙은 그리드의 data-m-col 과 id 가 같으면 그 컬럼이 이 데이터셋 컬럼이다 — 그리드에만 있는 컬럼은 행의 그 키를 그대로 보여 주고, 데이터셋에만 있는 컬럼은 화면에 안 보이는 데이터로 실려 다닌다' },
			        colType: { attr: 'data-m-coltype', desc: '컬럼 타입 — "number"(숫자로 맞춤) | "string" | "date"(yyyyMMdd 문자열 그대로). 생략하면 값을 손대지 않는다' },
			        default: { attr: 'data-m-default', desc: '빈 행(addRow/insertRow)이나 값이 빠진 행에 채울 기본값. 없으면 문자열은 "", number 는 null' },
			        label: { attr: 'data-m-label', desc: '컬럼 라벨 — validate 메시지에 쓴다(그리드 헤더는 그리드 컬럼의 data-m-label)' },
			        required: { attr: 'data-m-required', desc: '"true" 면 validate() 가 빈 값을 잡는다(그리드 컬럼에 required 를 안 적어도)' },
			    },
			},

			events: {
			    rowPosChanged: { attr: 'data-m-onrowposchanged', desc: '현재 행이 바뀔 때(그리드 선택·setRowPosition·선택해제). 핸들러: fn({dataset,row,index})' },
			    valueChanged: { attr: 'data-m-onvaluechanged', desc: '값이 바뀔 때(setValue·그리드 셀 편집·refgrid 폼 편집 — 모두 setCellData 를 지난다). 핸들러: fn({dataset,index,column,value})' },
			    columnChanged: { attr: 'data-m-oncolumnchanged', desc: 'valuechanged 의 넥사크로 이름 — 같은 순간, 같은 내용으로 함께 불린다' },
			    load: { attr: 'data-m-onload', desc: 'setData/clear/reset/applyChange 로 데이터가 세팅된 뒤. 핸들러: fn({dataset,count})' },
			},

			properties: {
				rowposition: { prop: 'rowposition', desc: '현재 행 번호(없으면 -1). 대입하면 행 이동 — getRowPosition/setRowPosition 의 넥사크로 이름 예) ds.rowposition = 2' },
				rowcount: { prop: 'rowcount', desc: '행 수(삭제 표시 D 행 포함) — getRowCount 의 넥사크로 이름' },
				ROWTYPE_NORMAL: { prop: 'ROWTYPE_NORMAL', desc: '행 상태 코드 1 — getRowTypeCode 비교용' },
				ROWTYPE_INSERT: { prop: 'ROWTYPE_INSERT', desc: '행 상태 코드 2(신규)' },
				ROWTYPE_UPDATE: { prop: 'ROWTYPE_UPDATE', desc: '행 상태 코드 4(수정)' },
				ROWTYPE_DELETE: { prop: 'ROWTYPE_DELETE', desc: '행 상태 코드 8(삭제)' },
			},

			methods: {
				/* 데이터 */
				setData: { sig: 'setData(list)', desc: '데이터 세팅 — 선언 컬럼대로 기본값·타입을 맞춘 뒤, 그리드가 붙어 있으면 그리드가 그린다 예) $p.get(\'ds_emp\').setData(res.list)' },
				getData: { sig: 'getData()', desc: '현재 데이터 배열(사본 아님, 삭제 표시 D 행 포함)' },
				getRowCount: { sig: 'getRowCount()', desc: '행 수(D 행 포함)' },
				getRow: { sig: 'getRow(index)', desc: '행 객체' },
				getValue: { sig: 'getValue(index, colId)', desc: '셀 값. 행 번호를 빼고 getValue(colId) 로 부르면 0번 행(단건)' },
				setValue: { sig: 'setValue(index, colId, value)', desc: '셀 값 변경 — 행 상태(U)와 valuechanged 통지까지 함께. 행 번호를 빼고 setValue(colId, value) 로 부르면 0번 행(단건)' },
				setMap: { sig: 'setMap(obj)', desc: '단건 세팅 — 행 하나짜리 배열로 바꾼다(선언 컬럼대로 기본값·타입을 맞춘다). 붙은 폼이 채워진다. 종류 구분은 없다: 어느 데이터셋이든 0번 행이 단건이다 예) $p.get(\'ds_cond\').setMap({ DEPT: \'DEV\' })' },
				getMap: { sig: 'getMap()', desc: '단건 객체 = 0번 행(사본 아님, 비어 있으면 선언 기본값 행을 만든다) — 조회조건 body 로 그대로 보낸다 예) tran.select({ body: $p.get(\'ds_cond\').getMap() })' },
				getColumn: { sig: 'getColumn(index, colId)', desc: 'getValue 의 넥사크로 이름' },
				setColumn: { sig: 'setColumn(index, colId, value)', desc: 'setValue 의 넥사크로 이름' },
				getOrgColumn: { sig: 'getOrgColumn(index, colId)', desc: '처음 받았을 때의 원본값(신규행은 undefined)' },
				/* 행 */
				addRow: { sig: 'addRow([data])', desc: '신규행 추가(상태 C) — 맨 앞에. 선언 컬럼은 기본값으로 채워진다' },
				insertRow: { sig: 'insertRow(index[, data])', desc: '신규행을 그 자리에 끼운다(상태 C). 선언 컬럼은 기본값으로 채워진다' },
				deleteRow: { sig: 'deleteRow(index)', desc: '삭제 — 신규행은 빼고, 서버에 있던 행은 D 로 표시' },
				deleteAll: { sig: 'deleteAll()', desc: '전부 삭제 — 신규행은 빼고 나머지는 D 로 표시(한 번만 다시 그린다)' },
				restoreRow: { sig: 'restoreRow(index)', desc: '그 행을 원본값으로 되돌린다' },
				getRowType: { sig: 'getRowType(index)', desc: "행 상태 'C'/'U'/'D'/''" },
				getRowTypeCode: { sig: 'getRowTypeCode(index)', desc: '행 상태를 넥사크로 숫자로 — 1 NORMAL · 2 INSERT · 4 UPDATE · 8 DELETE (ROWTYPE_* 와 비교)' },
				getRowPosition: { sig: 'getRowPosition()', desc: '현재 행 인덱스(없으면 -1)' },
				setRowPosition: { sig: 'setRowPosition(index)', desc: '현재 행 이동(그리드가 붙어 있으면 선택까지)' },
				/* 찾기·집계 — 삭제 표시 D 행은 뺀다. 식은 문자열("SAL >= 4000000 && DEPT == \'개발팀\'") 또는 함수(row, index) */
				findRow: { sig: 'findRow(colId, value[, fromIndex])', desc: '컬럼 값이 같은 첫 행 번호(없으면 -1). 문자열로 비교한다' },
				findRowExpr: { sig: 'findRowExpr(expr[, fromIndex])', desc: '식이 참인 첫 행 번호(없으면 -1) 예) ds.findRowExpr("SAL >= 4000000")' },
				getCaseCount: { sig: 'getCaseCount([expr])', desc: '식이 참인 행 수 — 식이 없으면 D 행을 뺀 전체 행 수' },
				getSum: { sig: 'getSum(colId[, expr])', desc: '컬럼 합계(숫자로 읽히는 값만)' },
				getAvg: { sig: 'getAvg(colId[, expr])', desc: '컬럼 평균' },
				getMax: { sig: 'getMax(colId[, expr])', desc: '컬럼 최대값(없으면 null)' },
				getMin: { sig: 'getMin(colId[, expr])', desc: '컬럼 최소값(없으면 null)' },
				/* 저장 */
				getModified: { sig: 'getModified()', desc: '변경분 전체(C/U/D) — 그리드 getModifiedJSON 과 같은 모양' },
				getCreated: { sig: 'getCreated()', desc: '신규행만' },
				getUpdated: { sig: 'getUpdated()', desc: '수정행만' },
				getDeleted: { sig: 'getDeleted()', desc: '삭제행만' },
				applyChange: { sig: 'applyChange()', desc: '저장 성공 뒤 변경분 확정 — D 행은 없애고 C/U 행은 상태를 비워 지금 값이 새 원본이 된다. 안 부르면 저장한 행이 다음 getModified() 에 또 나온다' },
				validate: { sig: 'validate()', desc: '필수값 검사 — 그리드 검사와 컬럼 선언의 required 를 모두 본다' },
				clear: { sig: 'clear()', desc: '전부 비운다' },
				reset: { sig: 'reset()', desc: '편집분을 버리고 원본 상태로' },
				/* 구조 */
				getColumnInfo: { sig: 'getColumnInfo(colIdOrIndex)', desc: '선언 컬럼 하나 {id,label,type,def,required,cls,extra}(사본, 없으면 null)' },
				getColumnCount: { sig: 'getColumnCount()', desc: '선언 컬럼 수(선언이 없으면 0)' },
				/* 연결·이벤트 */
				bind: { sig: 'bind(componentId)', desc: '그리드/폼/콤보를 붙인다(선언 속성 대신 코드로 붙일 때). 그리드는 하나만' },
				unbind: { sig: 'unbind(componentId)', desc: '붙였던 것을 뗀다' },
				on: { sig: 'on(eventName, fn)', desc: "코드로 이벤트 등록 — 'rowposchanged' | 'valuechanged' | 'columnchanged' | 'load'" },
				off: { sig: 'off(eventName[, fn])', desc: '이벤트 해제' },
				setEnableEvent: { sig: 'setEnableEvent(on)', desc: '통지 켜기/끄기 — 대량 setValue 때 잠깐 끄고 마지막에 켠다(넥사크로 set_enableevent)' },
				getEnableEvent: { sig: 'getEnableEvent()', desc: '통지가 켜져 있는가' },
			},
		},

		/* ═══ Transaction — plugins/transaction.js (선언형 트랜잭션) ═══ */
		Transaction: {
			types: ['transaction'],
			aka: ['서비스호출', '통신선언', '조회요청', '저장요청', 'ajax', 'service call', 'submission'],
			file: 'plugins/transaction.js',
			desc: '선언형 트랜잭션 — 통신할 것(url·queryId·요청 데이터 출처·응답 넣을 곳)을 HTML 에 선언해 두고 execute() 만 부른다. 실제 통신은 moca.$t.exe 에 위임하므로 CSRF·프로그레스·타임아웃은 그대로. 종전의 moca.$t.exe 직접 호출도 계속 된다',
			cls: '—',

			/* ── 사용 예 ──────────────────────────────────────────────
			 * <!-- 조회: ds_cond 의 0번 행 → body, 응답 목록 → ds_code -->
			 * <div data-m-type="transaction" id="tx_list" data-m-url="/common/select.do"
			 *      data-m-queryid="selectTdemoCodeAdminList" data-m-request="ds_cond" data-m-response="ds_code"></div>
			 * <!-- 저장: ds_code 의 변경분(C/U/D) → list, 성공하면 applyChange 후 tx_list 재실행 -->
			 * <div data-m-type="transaction" id="tx_save" data-m-url="/common/save.do"
			 *      data-m-insertqueryid="insertTdemoCodeAdmin" data-m-updatequeryid="updateTdemoCodeAdmin" data-m-deletequeryid="deleteTdemoCodeAdmin"
			 *      data-m-request="ds_code" data-m-confirmmsg="저장하시겠습니까?" data-m-successmsg="저장되었습니다." data-m-applychange="true" data-m-then="tx_list"></div>
			 * JS) $p.get('tx_list').execute();                      // Promise
			 *     var res = await $p.get('tx_list').execute({ USE_YN: 'Y' });   // 조회조건에 덧붙이기
			 *     $p.get('tx_save').execute();
			 * ─────────────────────────────────────────────────────── */
			attrs: {
			    id: { attr: 'id' },
			    type: { attr: 'data-m-type' },
			    url: { attr: 'data-m-url', desc: '요청 URL. 생략하면 /common/select.do' },
			    queryId: { attr: 'data-m-queryid', desc: '조회 queryId(data.queryId). 응답은 moca.$t.exe 규약대로 {queryId: rows} 로 온다' },
			    insertQueryId: { attr: 'data-m-insertqueryid', desc: '저장 — 신규(C) 행에 쓸 queryId(data.insertQueryId)' },
			    updateQueryId: { attr: 'data-m-updatequeryid', desc: '저장 — 수정(U) 행에 쓸 queryId(data.updateQueryId)' },
			    deleteQueryId: { attr: 'data-m-deletequeryid', desc: '저장 — 삭제(D) 행에 쓸 queryId(data.deleteQueryId)' },
			    request: { attr: 'data-m-request', desc: '요청 데이터 출처 컴포넌트 id — 데이터셋(0번 행 또는 변경분)·폼(getRowJSON)·그리드(선택행 또는 getModifiedJSON)' },
			    send: { attr: 'data-m-send', desc: '요청 데이터 만드는 규칙 — "auto"(기본: 저장 쿼리가 있거나 url 에 save 가 있으면 modified, 아니면 map) | "map"(단건을 body 로, _system 제외) | "modified"(변경분 C/U/D 를 list 로 — 없으면 emptymsg 안내 후 보내지 않는다) | "all"(전체 행을 list 로)' },
			    response: { attr: 'data-m-response', desc: '응답을 넣을 컴포넌트 — "id" 또는 "id:응답키", 쉼표로 여러 개. 키 생략 시 queryId → list → list1 → data1 → 배열이 하나뿐이면 그것. 데이터셋은 setData(객체면 setMap), 그리드는 drawGrid, 폼은 setRowJSON' },
			    confirmMsg: { attr: 'data-m-confirmmsg', desc: '실행 전 확인 문구(moca.$g.confirm). 취소하면 null 로 끝난다' },
			    successMsg: { attr: 'data-m-successmsg', desc: '성공 알림 문구(moca.$g.alert). 생략하면 알림 없음' },
			    emptyMsg: { attr: 'data-m-emptymsg', desc: 'send=modified 인데 변경분이 없을 때 안내 문구(기본 "변경된 내용이 없습니다.")' },
			    applyChange: { attr: 'data-m-applychange', desc: '"true" 면 성공 뒤 request 데이터셋의 applyChange() — 저장한 행이 다음 변경분에 또 나오지 않게' },
			    then: { attr: 'data-m-then', desc: '성공 뒤 이어서 실행할 트랜잭션 id(쉼표로 여러 개) — 저장 뒤 재조회 등' },
			    progress: { attr: 'data-m-progress', desc: '"false" 면 프로그레스를 띄우지 않는다' },
			    footer: { attr: 'data-m-footer', desc: '"false" 면 조회결과 푸터 표시를 하지 않는다' },
			    scopeId: { attr: 'data-m-scopeid', desc: '스코프(frame) id' },
			},

			events: {
			    before: { attr: 'data-m-onbefore', desc: '보내기 직전 — fn({transaction, data}). false 를 돌려주면 중단(검증·조건 확인)' },
			    success: { attr: 'data-m-onsuccess', desc: '응답을 넣은 뒤 — fn({transaction, res, data})' },
			    error: { attr: 'data-m-onerror', desc: '실패 — fn({transaction, error, data}). 그 뒤 execute 의 Promise 는 reject 된다' },
			    after: { attr: 'data-m-onafter', desc: '성공·실패 뒤 항상(then 트랜잭션까지 끝난 뒤) — fn({transaction, res|error, data})' },
			},

			methods: {
				execute: { sig: 'execute([extra])', desc: '통신 실행 — Promise(응답). extra 는 조회조건에 덧붙일 객체(map) 또는 data 에 합칠 객체. 중단(변경분 없음·onbefore false·confirm 취소)은 null 예) await $p.get(\'tx_list\').execute({ USE_YN: \'Y\' })' },
				getRequestData: { sig: 'getRequestData([extra])', desc: 'execute 가 보낼 데이터를 미리 본다 — {queryId, body} 또는 {…QueryId, list}' },
				on: { sig: 'on(eventName, fn)', desc: "코드로 이벤트 등록 — 'before' | 'success' | 'error' | 'after'" },
				off: { sig: 'off(eventName[, fn])', desc: '이벤트 해제' },
			},
		},

		/* ═══ Form — form.js ═══ */
		Form: {
			types: ['form'],
			aka: ['입력폼', '상세', '상세영역', '조회조건', '검색조건', '검색영역', '등록폼', '수정폼', '보기폼', 'form'],
			desc: '폼/검색 테이블 래퍼 — 구조는 data-m-body(tbody) · data-m-row(tr) · data-m-cell(th|td) 로 적는다(컴포넌트가 아니라 data-m-type 을 쓰지 않는다)',
			cls: 'moca_table_form / moca_table_search / moca_table_view — data-m-variant 값에 따라 엔진이 자동 부여',

			/* attrs — form 이 읽는 속성의 단일 선언부(한 곳 관리). '논리명: 실제 속성명' */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * ★ data-m-variant 를 빠뜨리지 않는다 — 상세폼 "form" / 조회조건폼 "search".
			 *   이 예제에 variant 가 없던 탓에 AI 가 그대로 베껴 상세폼 세 개가 스타일 없이 나갔다(2026-09-21).
			 * <div data-m-type="form" data-m-variant="form" id="fom_detail" data-m-label="상세" data-m-sublabel="서브라벨"
			 *      data-m-refgrid="grd_main"                          <!-- 그리드 양방향 자동연동(§19) -->
			 *      data-m-toolbarfold="true" data-m-onfoldclick="$p.fn_folded"
			 *      data-m-showrowselection="true" data-m-oncellclick="$p.fn_cellClick" data-m-tdtype="true"
			 *      data-m-addition='[{"type":"button","position":"right","id":"btn_x","label":"버튼","onclick":"$p.fn_x","innerClass":"btn_outline"}]'>
			 *     <div data-m-type="buttonGroup" data-m-slot="header" data-m-form="fom_detail" …></div>   <!-- 제목줄 우측에 버튼그룹 -->
			 *     <div data-m-body="tbody">
			 *         <div data-m-row="tr">
			 *             <div data-m-cell="th">이름</div>
			 *             <div data-m-cell="td"><div data-m-type="input" data-m-ref="NAME"></div></div>
			 *         </div>
			 *     </div>
			 *     <!-- 내부 입력 컴포넌트(input/selectbox/…)는 frame 이 각자 렌더. 필드는 data-m-ref="컬럼명" 로 매핑 -->
			 * </div>
			 * JS) var f = $p.get('fom_detail');
			 *     f.setStatus('U');  f.getStatus();       // R(읽기)/U(수정)/C(신규) — buttonGroup 연동
			 *     f.setRowJSON(row);  f.validate();        // 행 데이터 일괄 세팅 / data-m-required 검증
			 *     f.getFormObj('ipt_nm');  f.setFormValue('ipt_nm','값');  f.setReadOnly(true);
			 * ─────────────────────────────────────────────────────── */
			attrs: {
			    id: { attr: 'id' },
			    variant: { attr: 'data-m-variant', desc: '★ 폼 변형 — "form"(상세 입력용) / "search"(조회조건용) / "view"(보기 전용 요약). 값에 따라 엔진이 moca_table_form · moca_table_search · moca_table_form+moca_table_view 클래스를 붙인다(값 목록은 attrValues.variant). 빠뜨리면 클래스가 하나도 안 붙어 th/td 스타일이 통째로 빠진다 — 에러도 경고도 없다. 단 data-m-refgrid 가 있는 폼은 엔진이 "form" 으로 추론해 되써 준다(그리드에 붙은 폼은 상세폼이다). 그래도 명시가 표준이고, 명시한 값이 언제나 이긴다. 화면이 class 로 직접 써도 동작한다(구 화면 호환) 예) 상세 <div data-m-type="form" data-m-variant="form" id="fom_detail" data-m-refgrid="grd_main"> · 조회 <div data-m-type="form" data-m-variant="search" id="fom_search">' },
			    type: { attr: 'data-m-type' },
			    label: { attr: 'data-m-label', desc: '타이틀 영역 텍스트' },
			    subLabel: { attr: 'data-m-sublabel', desc: '타이틀 옆 서브 라벨(› 아이콘 + 텍스트)' },
			    addition: { attr: 'data-m-addition', desc: '타이틀바 좌/우 버튼 JSON 배열(type/position/id/label/onclick/innerClass …). 예) data-m-addition=\'[{"type":"button","position":"right","id":"btn_read","label":"값 읽기","onclick":"$p.fn_readAll","innerClass":"btn_outline"}]\'' },
			    slot: { attr: 'data-m-slot', desc: '★ 폼 **안**의 노드에 주는 속성(폼 안 어디에 있든 — tbody 안이어도 그 폼의 제목줄로 간다. 폼 밖이면 아무 일도 안 한다) — "header"=타이틀바 우측(접기 버튼 앞), "header-left"=제목 옆. buttonGroup 처럼 컴포넌트를 제목줄에 얹을 때 쓴다(addition 은 단순 버튼만 가능). 슬롯 노드는 폼 필드 스윕(잠금·값세팅·필수검사) 대상에서 제외된다' },
			    showRowSelection: { attr: 'data-m-showrowselection', desc: '"true" 일 때만 행 클릭 활성화 → data-m-oncellclick 동작' },
			    oncellclick: { attr: 'data-m-oncellclick', desc: '행 클릭 시 호출할 함수명(showRowSelection="true" 필요)' },
			    body: { attr: 'data-m-body', desc: '★ 폼 **자식** 구조 표시 — 본문 묶음(구 data-m-type="tbody"). 값은 "tbody". 폼 구조 요소는 컴포넌트가 아니라 data-m-type 을 쓰지 않는다(2026-09-26) — 옛 문법은 page-lint 오류 예) <div data-m-body="tbody">…</div>' },
			    row: { attr: 'data-m-row', desc: '★ 폼 **자식** 구조 표시 — 한 행(구 data-m-type="tr"). 값은 "tr". data-m-body 안에 둔다 예) <div data-m-row="tr">…</div>' },
			    cell: { attr: 'data-m-cell', desc: '★ 폼 **자식** 구조 표시 — 칸(구 data-m-type="th|td"). "th"=라벨 칸, "td"=값 칸(안에 입력 컴포넌트). data-m-row 안에 둔다. data-m-coltype(데이터셋 컬럼 형식)과 다른 속성이다 예) <div data-m-cell="th">이름</div><div data-m-cell="td"><div data-m-type="input" data-m-ref="NAME"></div></div>' },
			    tdType: { attr: 'data-m-tdtype', desc: '지정 시 행 탐색을 div[data-m-row="tr"] 기준으로 함' },
			    toolbarFold: { attr: 'data-m-toolbarfold', desc: '"true" 이면 우측에 접기 버튼 렌더' },
			    folded: { attr: 'data-m-folded', desc: '"true" 면 처음부터 **접힌 채로** 그린다 — 제목줄만 보이고 접기 버튼으로 펼친다. data-m-label 이 있어야 한다(제목줄이 없으면 접을 곳이 없다). 자주 안 보는 정보를 상세 아래에 모아 둘 때 쓴다 예) <div data-m-type="form" id="fom_more" data-m-label="공고 정보" data-m-toolbarfold="true" data-m-folded="true">' },
			    scopeId: { attr: 'data-m-scopeid', desc: '스코프(frame) id' },
			    readOnly: { attr: 'data-m-readonly', desc: 'form 속의 컴포넌트 readonly' },
			    status: { attr: 'data-m-status', desc: '폼 상태 — \'R\'(읽기, 기본) / \'U\'(수정) / \'C\'(신규). setStatus/getStatus 로 접근' },
			    refGrid: { attr: 'data-m-refgrid', desc: '참조 그리드 — 그리드 id 또는 스크립트 표현식(예: "$p.get(\'comTree\').getScope().get(\'menuGrid\')"). 지정 시 양방향 자동 연동: ① 그리드 행선택(moca:rowselect) 관찰 → setRowJSON(선택행) ② 폼 필드 수정(input/change) → 그리드 선택행 setCellData 실시간 반영(+원본비교 status \'U\')' },
			    dataset: { attr: 'data-m-dataset', desc: '붙을 데이터셋 id(넥사크로식). 데이터셋에 그리드가 붙어 있으면 data-m-refgrid 를 심어 §19 연동에 위임하고, 없으면 현재 행(처음엔 0번 — 행이 없으면 선언 기본값 행 하나를 만든다)을 setRowJSON 으로 채우고 폼 편집을 그 행에 되돌린다(조회조건·단건)' },
			},

			/* attrValues — 열거값. variant 는 두 갈래뿐이라 값을 목록으로 둔다(검색·문서·자동완성이 값으로 잡는다). */
			attrValues: {
				cell: {
					th: { value: 'th', desc: '라벨 칸 — 오른쪽 정렬 라벨. 필수값 메시지의 이름도 여기서 읽는다' },
					td: { value: 'td', desc: '값 칸 — 입력 컴포넌트를 담는다' },
				},
				variant: {
					form:   { value: 'form',   desc: '상세 입력용 — 라벨 고정폭 우정렬 + 격자. 그리드와 data-m-refgrid 로 잇는 폼은 이것(refgrid 가 있으면 엔진이 이 값으로 추론)' },
					search: { value: 'search', desc: '조회조건용 — 카드 박스, 라벨·입력이 한 줄에 가로로, 좁아지면 세트 단위 줄바꿈(§87)' },
					view:   { value: 'view',   desc: '보기 전용 요약(이력·결과·상세 보기) — 값은 입력 상자가 아니라 글자. td 안에 output 컴포넌트(data-m-type="output" + data-m-ref="KEY") 하나만 두고 setRowJSON 으로 채운다(구 span data-m-ref 는 폐지 — page-lint 오류). 그리드에 붙은 폼(data-m-refgrid)이면 값이 그리드 컬럼 표시(쉼표·날짜)를 그대로 따른다. 라벨 열은 가장 긴 라벨 폭, 값은 길면 줄바꿈(잘리지 않음), 라벨·값 한 쌍뿐인 행은 값이 줄 끝까지 편다. 빈 값은 「—」. 읽기전용 input 상자로 요약을 보여 주지 않는다(한 줄에 잘리고 흐리다)' },
				},
			},

			/* events — form 이 발생시키는 이벤트(=화면에서 등록하는 콜백 핸들러)의 단일 선언부. */
			events: {
			    cellClick: { attr: 'data-m-oncellclick', desc: '행/셀 클릭 시(showRowSelection="true"). 핸들러: fn(event)' },
			    foldClick: { attr: 'data-m-onfoldclick', desc: '접기/펼치기 후. 핸들러: fn(btnEl, formEl)' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 form.js 의 proto 정의부 참고. */
			methods: {
				setRowJSON: { sig: 'setRowJSON(rowData)', desc: '행 데이터 → data-m-ref 매핑 필드 일괄 세팅. 기간 달력(data-m-ref="시작키,종료키")은 두 키를 {from, to} 로 묶어 넣는다. 모든 필드는 컴포넌트라 setValue 로 채운다(보기 전용 값은 output 컴포넌트) — reset() 은 비운다. getRowJSON 은 output 을 모으지 않는다 예) $p.get(\'fom_detail\').setRowJSON(grd.getSelectedRowJSON())' },
				getRowJSON: { sig: 'getRowJSON()', desc: 'setRowJSON 의 반대 — data-m-ref 필드의 값을 모아 {키: 값} 객체로(없는 값은 ""). 조회조건·단건 저장에. ★ 기간 달력은 data-m-ref="시작키,종료키" 두 키로 나눠 담는다 — 기간 값을 DOM input 으로 직접 읽지 않는다 예) data-m-ref="REG_DATE_FROM,REG_DATE_TO" → {REG_DATE_FROM:\'20140101\', REG_DATE_TO:\'20161231\', …} / tran.select({ body: $p.get(\'fom_search\').getRowJSON() })' },
				setStatus: { sig: 'setStatus(status)', desc: '폼 상태 R/U/C 설정(buttonGroup·readonly 연동) 예) $p.get(\'fom_detail\').setStatus(\'U\')' },
				getStatus: { sig: 'getStatus()', desc: '현재 폼 상태 반환 예) if ($p.get(\'fom_detail\').getStatus() === \'C\') { … }' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '내부 전 컴포넌트 일괄 잠금/해제 예) $p.get(\'fom_detail\').setReadOnly(true)' },
				validate: { sig: 'validate()', desc: 'data-m-required 필수값 검증 → true/false 예) if (!$p.get(\'fom_detail\').validate()) return;' },
				reset: { sig: 'reset()', desc: '폼 초기화 예) $p.get(\'fom_detail\').reset()' },
				getFormObj: { sig: 'getFormObj(compId[, rowIndex])', desc: '폼 안 컴포넌트 인스턴스 찾기 예) $p.get(\'fom_detail\').getFormObj(\'ipt_nm\').setReadOnly(true)' },
				setFormValue: { sig: 'setFormValue(targetId, value)', desc: '폼 안 컴포넌트/셀에 값 주기 예) $p.get(\'fom_detail\').setFormValue(\'ipt_nm\', \'홍길동\')' },
			},
		},

		/* ═══ Frame — moca.js (frame.load) · 의사 컴포넌트 ═══
		 * frame 은 Component 클래스가 아니라 moca.js 코어(frame.load)가 직접 처리하는 화면 로드 컨테이너다.
		 * 그래도 화면 마크업이 data-m-type="frame" 으로 선언하는 공개 표면이라 카탈로그에 싣는다 —
		 * 안 실으면 코드어시스트·API 문서·catalog-find 가 frame 태그에서 전부 침묵한다(2026-08-02 사고:
		 * IntelliSense 가 frame 전용 속성을 하나도 못 내놓음). pseudo 표기를 보고 catalog-check [1] 이
		 * "클래스 1:1" 요건에서 제외한다. 동적 로드·새로고침은 전역 frame.load(el, src[, param]) /
		 * frame.reload(frameEl) — $p.getParent() 와 함께 쓴다(scope 절 참고). */
		Frame: {
			types: ['frame'],
			aka: ['포함화면', '서브화면', '하위화면', '화면넣기', 'iframe', 'include'],
			pseudo: 'js/moca.js',
			desc: '자식 화면(HTML) 로드 컨테이너 — data-m-src 화면을 frame.load 가 이 안에 렌더(화면마다 $p 스코프 생성)',
			cls: '—',

			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="frame" id="frm_comTitle" data-m-src="/system/demo/ui/presets/COM_TITLE.html"
			 *      data-m-label="메뉴권한관리"></div>
			 * (부모 화면이 로드될 때 자식 frame 도 자동 로드. 새로고침: frame.reload($p.getParent())) */
			attrs: {
			    id: { attr: 'id' },
			    type: { attr: 'data-m-type' },
			    src: { attr: 'data-m-src', desc: '로드할 화면 HTML 경로 — frame.load 가 읽으며, 동적 로드 시 갱신도 된다' },
			    label: { attr: 'data-m-label', desc: '자식 화면에 넘기는 라벨 관례 — 자식이 $p.frame.getAttribute(\'data-m-label\') 로 읽는다(COM_TITLE 타이틀 문구 등)' },
			    scopeId: { attr: 'data-m-scopeid', desc: '스코프 id — 엔진(frame.load)이 부여, 화면 선언 불필요(루트 셸만 "mf" 등 시작값을 직접 선언)' },
			    scopePath: { attr: 'data-m-scopepath', desc: '스코프 경로 — frame.load 가 부모 경로에 이어 붙여 부여. 루트 셸(index.html·winpop.html·COM_LOGIN)만 시작값("mf" 등)을 직접 선언, 업무 화면은 선언 불필요' },
			    kind: { attr: 'data-m-kind', desc: '프레임 용도 마커(index/mdi/popbox/winbox 등) — 엔진·셸이 부여, 업무 화면 선언 불필요' },
			},

			/* methods — frame 엘리먼트에 엔진이 붙이는 공개 API (_installFrameApi) */
			methods: {
				getScope: { sig: 'getScope()', desc: 'frame 엘리먼트 → 그 화면의 스코프($p). 화면이 로드되기 전이면 null 예) $p.getParent().getScope()' },
			},
		},

		/* ═══ Grid — grid.js ═══ */
		Grid: {
			types: ['grid'],
			aka: ['표', '테이블', '목록', '리스트', '엑셀형', '시트', '편집그리드', 'table', 'datagrid', 'list', 'sheet'],
			desc: '그리드(목록·편집·엑셀·정렬/필터)',
			cls: 'moca_grid fauto — 엔진이 항상 부여한다(화면 class 와 무관). fauto 를 끄려면 data-m-fill="false"',

			/* attrs / events — 그리드가 읽는 속성·발생 이벤트의 단일 선언부(한 곳 관리).
			 * (현재 _renderGrid 는 동작 보존을 위해 getAttribute 로 직접 읽는다. 추후 이 스키마를
			 *  소비하도록 점진 이관 가능.) */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="grid" id="grd_main" data-m-label="목록" data-m-sublabel="서브라벨"
			 *      data-m-defaultcellheight="26px" data-m-rowselectedcolor="#1090D8"
			 *      data-m-rownum="true" data-m-rowstatus="true" data-m-delcheck="true"   <!-- 특수컬럼(기본 true) -->
			 *      data-m-autoselectfirst="true"                                         <!-- drawGrid 후 첫 행 자동선택(PC) -->
			 *      data-m-toolbarbtnpc='{"detail":"false","exup":"true","exdn":"true","addrow":"true","delrow":"true","full":"true"}'
			 *      data-m-paging='{"type":"numberList","totalCntKey":"TOTAL_CNT","listCntPerPage":20,"pageGroupItemMax":10,"data-m-onpageclick":"$p.fn_pageClick"}'
			 *      (pageGroupItemMax: 페이지번호 개수 — 미지정 기본 10. 뷰포트 ≤768px 또는 MDI 분할 좁은 패널(.mdi_narrow)은 최대 5 자동 상한·전환 실시간 반영)
			 *      data-m-usetree="false" data-m-rowbgcolorfunction="$p.fn_rowBg"
			 *      data-m-editguard="true" data-m-editguardtarget="grd_detail" data-m-editguardmsg="수정 중입니다. 이동할까요?"
			 *      data-m-onrowselected="$p.grd_main__onRowSelected"   data-m-ondblclick="$p.fn_dbl"
			 *      data-m-onbeforeclick="$p.fn_before" data-m-onafterclick="$p.fn_after"
			 *      data-m-onselectchanged="$p.fn_selChange" data-m-onscrollend="$p.fn_more">
			 *     <table>
			 *         <colgroup><col style="width:0px" data-m-hide="true" data-m-columnkey="BOARD_IDX">
			 *                   <col data-m-columnkey="BOARD_TITLE"><col style="width:80px" data-m-mobilehide="true" data-m-columnkey="USE_YN"></colgroup>
			 *         <thead><tr><th id="H_BOARD_IDX">IDX</th>
			 *                    <th id="H_BOARD_TITLE" data-m-sortable="true" data-m-filterable="true" data-m-filterableid="BOARD_TITLE" data-m-required="true">제목</th>
			 *                    <th id="H_USE_YN">사용</th></tr></thead>
			 *         <tbody><tr><td id="BOARD_IDX" data-m-celltype="input" data-m-readonly="true" class="tac"></td>
			 *                    <td id="BOARD_TITLE" data-m-celltype="input" data-m-maxlength="100" data-m-tooltip="제목" class="tal"></td>
			 *                    <td id="USE_YN" data-m-celltype="selectbox" data-m-itemset='[{"cd":"Y","nm":"사용"},{"cd":"N","nm":"미사용"}]' class="tac"></td></tr></tbody>
			 *     </table>
			 * </div>
			 * JS) var g = $p.get('grd_main');
			 *     g.drawGrid(res.list);            // 조회 결과 렌더    g.redrawGrid();  g.setTotalCnt(total);
			 *     g.addRow(0, {USE_YN:'Y'});  g.removeRow(idx);  g.setRowSelect(0);  g.clearSelect();
			 *     g.getSelectedRowJSON();  g.getModifiedJSON();  g.setCellData(idx,'USE_YN','N');  g.restoreRow(idx);
			 *     $p.grd_main__onRowSelected = function(grd, idx, tdObj, inst) { … };   // 행 선택 후속처리(선택)
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				scopeId: { attr: 'data-m-scopeid', desc: '스코프(frame) id' },
				fill: { attr: 'data-m-fill', desc: '남은 높이 채우기(fauto) 여부. 미지정이면 채운다. 내용만큼만 높이를 쓰려면 "false" 를 준다 — class 를 직접 써서 끄는 방법은 없다 예) <div data-m-type="grid" id="grd_fix" data-m-fill="false">' },
				toolbar: { attr: 'data-m-toolbar', desc: '툴바(제목줄) 노출 여부. 미지정이면 노출한다. 조회전용 팝업처럼 툴바가 필요 없으면 "false" 를 준다 예) <div data-m-type="grid" id="grd_pop" data-m-toolbar="false">' },
				defaultCellHeight: { attr: 'data-m-defaultcellheight' },
				label: { attr: 'data-m-label' },
				subLabel: { attr: 'data-m-sublabel' },
				rowSelectedColor: { attr: 'data-m-rowselectedcolor' },
				onRowSelected: { attr: 'data-m-onrowselected' },
				onDblClick: { attr: 'data-m-ondblclick' },
				onBeforeClick: { attr: 'data-m-onbeforeclick' },
				onBeforeAddRow: { attr: 'data-m-onbeforeaddrow' },
				addRowPos: { attr: 'data-m-addrowpos', desc: '툴바 [행추가] 자리 — "below" 면 고른 행이 있으면 그 바로 아래, 없으면 맨 위(순서가 뜻을 갖는 목록 — 대본 줄 등). 주지 않으면 맨 위. 트리 그리드는 해당 없음 예) data-m-addrowpos="below"' },
				onAfterClick: { attr: 'data-m-onafterclick' },
				editGuard: { attr: 'data-m-editguard', desc: '다른 행 이동 시 편집유실 방지 confirm을 사용하는 Grid opt-in("true"). 단건은 현재 선택행 U/C를, editGuardTarget 지정 시 대상 상세 Grid 변경분을 감시' },
				editGuardTarget: { attr: 'data-m-editguardtarget', desc: '1:N 화면에서 변경을 감시하고 확인 시 폐기할 상세 Grid id 또는 스크립트 표현식. 미지정이면 자기 Grid 선택행 U/C 감시. ★ 상세 Grid id 를 주면 **디테일 잠금**도 엔진이 한다 — 마스터 선택 행이 저장 전(status C)이거나 선택이 없으면 그 디테일의 [행추가]·[행삭제]·툴바 화면 버튼(저장 등)을 잠근다(disabled + 까닭 title). 저장 전 부모 키로 디테일을 insert 하면 FK 위반이기 때문이다. 관계는 이 속성 한 곳에만 적는다 — 디테일 쪽에는 아무것도 주지 않는다 예) <div data-m-type="grid" id="grd_group" data-m-editguard="true" data-m-editguardtarget="grd_code">' },
				editGuardLockMsg: { attr: 'data-m-editguardlockmsg', desc: '디테일 잠금 안내(잠긴 버튼의 title) — 기본 「선택한 상위 항목을 먼저 저장하세요.」 마스터에 준다 예) data-m-editguardlockmsg="그룹을 먼저 저장하세요."' },
				editGuardMsg: { attr: 'data-m-editguardmsg', desc: '편집가드 confirm 안내 메시지 커스텀(HTML 허용)' },
				autoSelectFirst: { attr: 'data-m-autoselectfirst', desc: 'drawGrid 후 목록이 있으면 첫 행 자동선택("true") — PC 한정(모바일은 미선택). onRowSelected 도 유발' },
				toolbarBtnPc: { attr: 'data-m-toolbarbtnpc', desc: '[PC] 툴바 버튼 일괄 지정(JSON) — 단일 경로. 값은 "true"/"false" 문자열. 키: detail(행 상세뷰. "true"=내장 상세뷰 — 선택 행의 전 컬럼을 라벨—값으로 펼친다. **기본 3단**·버튼 3·2·1단 순, 모바일은 1단 고정. input/selectbox/combobox/radio/checkbox 셀타입은 상세뷰에서 실제 컴포넌트로 렌더되어 **편집 가능**하고 수정값은 setCellData 경로로 행에 반영(행상태 U·저장 대상 포함) — readonly·displayfunction 컬럼과 그 외 셀타입은 표시 전용. "dblclick"=내장 상세뷰 대신 화면의 data-m-ondblclick 함수를 호출 — 화면 자체 상세 UI 로 진입시킬 때. 미선택 시 선택 안내) / exup(엑셀업로드) / exdn(엑셀다운로드) / addrow(행추가) / delrow(행삭제 — 삭제선택(X) 컬럼이 있으면 버튼을 그리지 않는다(같은 기능). 편집 그리드 판정에는 그대로 쓰이므로 선언은 유지. 버튼을 쓰려면 data-m-delcheck="false") / delrowimd(행삭제 즉시 서버반영) / full(전체화면) / dblclick(더블클릭 동작) / colshowhide(컬럼 표시·숨김) / nextbtn(더보기) / fold(툴바 접기) / searchsize(검색창 크기) 예) {"exdn":"true","addrow":"true","delrow":"true","full":"true"}' },
				toolbarBtnMobile: { attr: 'data-m-toolbarbtnmobile', desc: '[모바일] 툴바 버튼 일괄 지정(JSON) — 키는 toolbarBtnPc 와 동일. 단, detail 상세뷰는 모바일에서 폭이 좁아 **1단 고정**(3단 버튼 없음). 예) data-m-toolbarbtnmobile=\'{"fold":"true"}\' · 편집 그리드 \'{"addrow":"true","delrow":"true","fold":"true"}\'' },
				toolbarLeft: { attr: 'data-m-toolbarleft', desc: '툴바 좌측 영역에 추가할 버튼 정의(JSON 배열) — 항목 {type:"button",id,label,onclick}. ★ type 은 "button" 만 그린다(다른 값은 오류 없이 사라진다). onclick 은 함수 이름만(괄호 없이 — 엔진이 (this) 를 붙인다). 버튼 하나면 data-m-toolbarbtn1 이 표준이다 예) data-m-toolbarleft=\'[{"type":"button","id":"btn_x","label":"실행","onclick":"$p.fn_x"}]\'' },
				toolbarRight: { attr: 'data-m-toolbarright', desc: '툴바 우측 영역에 추가할 버튼 정의(JSON 배열) — 형식은 toolbarLeft 와 같다. ★ type 은 "button" 만("btn" 등은 조용히 안 그려진다). 저장 버튼 하나는 data-m-toolbarbtn1 이 표준 예) data-m-toolbarright=\'[{"type":"button","id":"btn_save","label":"저장","onclick":"$p.fn_save"}]\'' },

				/* ── 커스텀 툴바 아이템 (gridProto._renderToolbarItem) ──────────────────
				 * 그리드 div 에 직접 거는 속성. 값은 JSON 이며 position:"left"|"right" 로 배치를 정한다.
				 * 엔진이 속성명을 indexOf(접두어)로 매칭하므로, 같은 종류를 여러 개 놓을 때는
				 * 번호 접미사로 구분한다 — 그래서 값 끝의 '*' 는 "뒤에 뭐가 붙어도 된다"는 표기다.
				 *   예) data-m-toolbarbtn1='{"position":"left","id":"tlbar_btn","label":"버튼","onclick":"$p.fn_x"}'
				 *       data-m-toolbarbtn2='{...}'
				 * (toolbarBtnPc/toolbarBtnMobile 는 공용버튼 일괄지정이라 이 계열에서 명시 제외된다.) */
				toolbarBtn: { attr: 'data-m-toolbarbtn*', desc: '버튼 — {position,id,label,onclick}. 그리드 저장 버튼의 표준 자리. onclick 은 함수 이름만(괄호 없이 — 엔진이 (this) 를 붙여 부른다. "$p.fn_save()" 로 쓰면 저장 뒤 오류가 난다) 예) data-m-toolbarbtn1=\'{"position":"right","id":"btn_save","label":"저장","onclick":"$p.fn_save"}\'' },
				toolbarLabel: { attr: 'data-m-toolbarlabel*', desc: '라벨 — {position,id,label}' },
				toolbarSpan: { attr: 'data-m-toolbarspan*', desc: '라벨+값 표시 — {position,id,label,value,valueClass,unit}' },
				toolbarInput: { attr: 'data-m-toolbarinput*', desc: '라벨+입력 — {position,id,label,value,width}' },
				toolbarSelectbox: { attr: 'data-m-toolbarselectbox*', desc: '라벨+콤보 — {position,id,label,width,value:[{label,value,selected}]}' },
				toolbarRadio: { attr: 'data-m-toolbarradio*', desc: '라벨+라디오 — {position,id,label,onclick,value:[{label,value,checked}]}' },
				toolbarCheckbox: { attr: 'data-m-toolbarcheckbox*', desc: '라벨+체크박스 — {position,id,label,…}' },
				fullScreen: { attr: 'data-m-fullscreen', desc: '전체화면 모드 상태 플래그(엔진 내부에서 토글)' },
				/* ───── 페이징·데이터·동작 ───── */
				paging: { attr: 'data-m-paging', desc: '페이징 설정(JSON). 예) {"type":"numberList", ...}' },
				dataset: { attr: 'data-m-dataset', desc: '붙을 데이터셋 id(넥사크로식). 그 데이터셋이 이 그리드의 데이터를 가리키게 된다. 컬럼은 종전대로 이 그리드가 선언하고, data-m-col 이 데이터셋 컬럼 id 와 같으면 그 컬럼끼리 매칭된다. 데이터셋 하나에 그리드는 하나만' },
				src: { attr: 'data-m-src', desc: '그리드 데이터 소스 식별자' },
				onScrollEnd: { attr: 'data-m-onscrollend', desc: '스크롤이 끝에 닿았을 때 호출할 함수명(무한 스크롤)' },
				renderingDiv: { attr: 'data-m-renderingdiv', desc: 'input 셀을 div 렌더 모드로("true") — 모바일 편집 UI 최적화' },
				rowBgColorFunction: { attr: 'data-m-rowbgcolorfunction', desc: '행 배경색을 동적으로 반환하는 함수명(행별 조건부 색상)' },
				/* ───── 트리 그리드 ───── */
				useTree: { attr: 'data-m-usetree', desc: '트리 그리드 사용 여부("true"). celltype=tree 셀이 있으면 엔진이 자동 세팅' },
				treeTdId: { attr: 'data-m-treetdid', desc: '트리 셀(td)의 id — 엔진이 자동 세팅' },
				treeLevelId: { attr: 'data-m-treelevelid', desc: '트리 레벨 값을 담는 row 필드 id — 엔진이 자동 세팅' },
				depth1IconClass: { attr: 'data-m-depth1iconclass', desc: '트리 1depth 노드 아이콘 class' },
				depth2IconClass: { attr: 'data-m-depth2iconclass', desc: '트리 2depth 노드 아이콘 class' },
				depth3IconClass: { attr: 'data-m-depth3iconclass', desc: '트리 3depth 노드 아이콘 class' },
				depth4IconClass: { attr: 'data-m-depth4iconclass', desc: '트리 4depth 노드 아이콘 class' },
				depth5IconClass: { attr: 'data-m-depth5iconclass', desc: '트리 5depth 노드 아이콘 class' },
				filterDistinctLimit: { attr: 'data-m-filterdistinctlimit', desc: '[엔진가드] 필터 distinct 임계치 — 고유값이 이 수를 넘는 컬럼은 집계를 중단하고 필터를 비활성화하여 키성(고유값 과다) 컬럼에 실수로 filter 를 줘도 브라우저가 멈추거나 죽지 않게 한다. 화면별로 grid 속성 data-m-filterdistinctlimit 로 조정 가능 (기본 1000).' },
				/* ───── 소계/합계 집계행(§49) — td 의 data-m-calc 와 함께 사용 ───── */
				subtotal: { attr: 'data-m-subtotal', desc: '소계 그룹 기준 컬럼(td id). 지정 시 그룹값이 바뀌는 경계마다 소계행 자동 생성(라벨 "그룹값 소계"). 목록은 그룹 순 정렬 전제 — 다른 컬럼 정렬로 그룹이 흩어지면 소계는 자동 생략(합계는 유지). 콤마 다단 문법은 예약(v1 은 첫 컬럼만)' },
				total: { attr: 'data-m-total', desc: '합계행 자동 생성 — data-m-calc 컬럼이 있으면 기본 "true"(=bottom, 맨 아래 고정). "top"=맨 위(thead 바로 아래) 고정, "false"=끔. 값 종류는 attrValues.total 참고. 합계행은 위치와 무관하게 스크롤에 영향받지 않고 항상 표시된다' },
				subtotalLabel: { attr: 'data-m-subtotallabel', desc: '소계행 라벨(기본 "소계") — 그룹값 뒤에 붙는다(예: "수도권 소계")' },
				totalLabel: { attr: 'data-m-totallabel', desc: '합계행 라벨(기본 "합계")' },
				/* ───── 특수컬럼 자동생성(§24) — 기본 "true", "false" 지정 시에만 미생성 ───── */
				rowNum: { attr: 'data-m-rownum', desc: '행번호(No) 컬럼 자동생성 — displayFunction moca.$g.rownum 표시전용 컬럼을 맨 앞에 추가' },
				rowStatus: { attr: 'data-m-rowstatus', desc: '행상태(C/U/D) 컬럼 자동생성 — _system.status 표시 컬럼(columnkey "status") 추가. 기본 "auto": 편집 그리드(툴바 addrow/delrow · 편집 셀타입 · 폼 refgrid 대상)에만 생기고 조회 전용 목록에는 안 생긴다 — 화면이 판단할 필요 없음. "true"/"false" 명시가 우선' },
				delCheck: { attr: 'data-m-delcheck', desc: '삭제선택 컬럼 자동생성 — 체크=\'D\'/해제=원상태 체크박스 + 헤더 전체선택(columnkey "DEL_CHK") 추가. 기본 "auto": 편집 그리드에만 생긴다(rowStatus 와 같은 판정). "true"/"false" 명시가 우선' },
				type: { attr: 'data-m-type' },
				id: { attr: 'id' },
				class: { attr: 'class' },
				/* colDiv — 컬럼 단축 선언(§70). 그리드 자식 <div data-m-col="…"> 1줄이 col+th+td 3중 선언을
				 * 대체한다(렌더 시 표준 table 템플릿으로 전개 — 이후 동작은 기존 문법과 완전 동일).
				 * <table> 과 혼용 불가(table 이 있으면 단축 선언 무시). 아래 명시 속성 외의 data-m-*
				 * (celltype/displayfunction/itemset/calc/delcheck …)와 class 는 td 로 그대로 전달된다.
				 *   예) <div data-m-type="grid" id="grd_main" data-m-label="목록">
				 *           <div data-m-col="DATA_CODE" data-m-width="130px" data-m-label="코드" data-m-sortable="true" class="tac"></div>
				 *           <div data-m-col="DATA_NAME" data-m-label="데이터명" data-m-filterable="true" class="tal"></div>
				 *       </div> */
				colDiv: {
					col: { attr: 'data-m-col', desc: '[단축 선언 마커·필수] 컬럼 id(DB 컬럼명 대문자) — td id·col columnkey 로 전개되고 th id 는 "H_"+id' },
					width: { attr: 'data-m-width', desc: '컬럼 폭(예 "130px") — col style width 로 전개. 미지정 = auto(flex) 컬럼(여분 폭 흡수). 제목(+정렬·필터 버튼·필수 *)이 안 들어가면 엔진이 그 폭까지 늘린다(줄이지는 않는다 — 제목 길이에 맞춰 화면이 폭을 계산할 필요 없음)' },
					label: { attr: 'data-m-label', desc: '헤더(th) 표시 텍스트 — 미지정 시 컬럼 id 표시, data-m-label="" 이면 빈 머리글' },
					group: { attr: 'data-m-group', desc: '그룹 머리글 이름 — 이웃한 열에 같은 값을 주면 머리글이 2줄이 되어 위 줄에 이 이름의 칸 하나(colspan)로 묶이고, 묶인 열 제목은 아래 줄에, 묶이지 않은 열은 두 줄에 걸친다 예) <div data-m-col="COMPANY" data-m-label="회사" data-m-group="공고 정보"></div><div data-m-col="WORK_PLACE" data-m-label="근무지" data-m-group="공고 정보"></div>' },
					sortable: { attr: 'data-m-sortable', desc: '"true" 면 th 에 정렬 버튼 — th data-m-sortable 로 전개' },
					filterable: { attr: 'data-m-filterable', desc: '"true" 면 th 에 필터 버튼 — filterableid 는 컬럼 id 자동(다르게 줄 때만 data-m-filterableid)' },
					checkAll: { attr: 'data-m-checkall', desc: '"true" 면 헤더에 전체선택 체크박스(§20) — th data-m-celltype="checkbox" 로 전개. 셀이 checkbox 인 컬럼에 준다' },
					hide: { attr: 'data-m-hide', desc: '"true" 면 컬럼 숨김(col 로 전개, 기기 무관 폭 0)' },
					mobilehide: { attr: 'data-m-mobilehide', desc: '"true" 면 모바일에서만 숨김(col 로 전개)' },
					cellType: { attr: 'data-m-celltype', desc: '셀 타입(td 전달) — 미지정 = input. input 셀은 readonly 미지정 시 "true"(조회 목록 기본) — 편집 컬럼만 data-m-readonly="false" 명시' },
					excelIndex: { attr: 'data-m-excelindex', desc: '엑셀 다운로드 순서(td 전달) — 화면이 하나도 안 적으면 숨김 제외 컬럼에 선언 순서대로 자동 채번' },
					dataType: { attr: 'data-m-datatype', desc: '컬럼 데이터 종류 — money | date. 이 속성 하나로 표시 함수와 정렬이 자동으로 붙는다: money → data-m-displayfunction="moca.$g.comma" + class tar(20140101 은 그대로, 1234000 → 1,234,000) / date → data-m-displayfunction="moca.$g.dateFormatter" + class tac(20140101 → 2014-01-01, 시각이 붙은 값도 날짜만 — 시각까지 보이려면 data-m-displayformat="yyyy-MM-dd HH:mm"). 화면이 displayfunction 이나 정렬 class(tal/tac/tar)를 직접 주면 그쪽이 우선. 값은 원본 그대로(모델 불변) — DB 형식은 묻지 않고 숫자 모양이면 된다. inputCalendar 셀에 date 를 주면 정렬만 붙는다(달력 셀이 자체 날짜 표시) 예) <div data-m-col="AMOUNT" data-m-label="금액" data-m-datatype="money" data-m-calc="sum"></div>\n<div data-m-col="REG_DT" data-m-label="등록일" data-m-datatype="date"></div>' },
				},
				col:{
					columnkey: { attr: 'data-m-columnkey', desc: '컬럼의 width을 지정할때 컬럼(td)을 매칭함 예). style="width: 100px" data-m-columnkey="BOARD_TITLE"' },
					mobilehide: { attr: 'data-m-mobilehide', desc: '모바일모드시 컬럼 숨김' },
					hide: { attr: 'data-m-hide', desc: 'PC모드에서 컬럼 숨김 — 기본 "false"(표시). "true" 일 때만 숨기므로 표시 컬럼엔 생략한다' },
					/** 모바일모드에서의 컬럼 너비(예: "120px") */
					"data-m-mobilewidth": "data-m-mobilewidth",
				},
				/* th — 헤더 셀(<th>) 속성. 정렬/필터/체크박스 등 헤더 동작을 결정. */
				th:{
					/** 매칭되는 td(컬럼)의 id. 비면 위치(index)로 매칭 */
					"data-m-thid":       "data-m-thid",
					cellType: { attr: 'data-m-celltype', desc: '헤더 셀 타입. checkbox 이면 전체선택 체크박스로 렌더' },
					required: { attr: 'data-m-required', desc: '필수 컬럼 여부("true") — 헤더에 req class 부여' },
					sortable: { attr: 'data-m-sortable', desc: '정렬 버튼 노출 여부("true")' },
					filterable: { attr: 'data-m-filterable', desc: '필터 버튼 노출 여부("true")' },
					filterableId: { attr: 'data-m-filterableid', desc: '필터 대상 컬럼 식별자(필터 팝업이 참조)' },
					filterApplied: { attr: 'data-m-filterapplied', desc: '필터 적용상태(엔진이 라이브 반영하는 상태값 — 적용="true", 해제=속성 제거). 화면은 읽기/CSS 셀렉터 용도로만 사용, 직접 쓰지 않는다' },
					levelId: { attr: 'data-m-levelid', desc: '트리 레벨 값을 담는 row 필드 id(트리 헤더용)' },
				},
				/* td — 바디 셀(<td>) 속성. 셀 렌더링·편집·표시 형식을 결정. */
				td: {
					cellType: { attr: 'data-m-celltype', desc: '셀 타입(checkbox/input/button/radio/selectbox/combobox/tree 등). attrValues.td.cellType 참고' },
					dataType: { attr: 'data-m-datatype', desc: '컬럼 데이터 종류 — money(쉼표 + 오른쪽 정렬) | date(하이픈 + 가운데 정렬). 표시 함수·정렬 class 를 엔진이 붙인다(화면이 직접 준 값이 우선). attrValues.td.dataType 참고 예) <td id="AMOUNT" data-m-datatype="money"></td>' },
					id: { attr: 'id', desc: '컬럼 식별자(row 데이터 key) 겸 td id' },
					class: { attr: 'class', desc: '셀 class' },
					name: { attr: 'data-m-name', desc: '셀 name' },
					toolTip: { attr: 'data-m-tooltip', desc: '셀 툴팁 텍스트("false"면 미표시)' },
					readOnly: { attr: 'data-m-readonly', desc: '편집 불가 여부("true"/"false")' },
					displayFormat: { attr: 'data-m-displayformat', desc: '표시 형식 — selectbox/combobox/code 셀의 코드→라벨 템플릿. [value]/[label] 토큰 치환(예: "[value] [label]" → "01 항목1"). inputCalendar 셀과 displayFunction=moca.$g.dateFormatter 컬럼에서는 날짜 토큰(yyyy·MM·dd·HH·mm·ss, 예: "yyyy.MM.dd")' },
					displayFunction: { attr: 'data-m-displayfunction', desc: '표시 함수 — 셀 값을 화면 표시용으로만 가공(모델은 원본 유지). 내장: moca.$g.comma · moca.$g.dateFormatter(날짜 — 형식은 컬럼 displayFormat) · moca.$g.phoneWithDashFormatter · moca.$g.percentFormatter · moca.$g.rownum(행번호). 입력제어(keyMask)와 독립. button 셀에서는 fn(값, grd, realIndex, colId) 의 결과가 행별 버튼 라벨이 된다(빈 값이면 btnLabel)' },
					displayFunctionApply: { attr: 'data-m-displayfunctionapply', desc: '"realtime"=keyup 마다 표시 포맷. 모델(getCellData)에는 항상 원본값 저장 — 표시함수에 역변환 companion fn.parse 필요(예: moca.$g.comma.parse), 없으면 입력값 그대로 저장' },
					disabledFunction: { attr: 'data-m-disabledfunction', desc: '비활성화 여부를 동적으로 반환하는 함수명' },
					keyMask: { attr: 'data-m-keymask', desc: '입력제어 마스크(편집 셀) — 키 차단/대소문자 강제만 담당. 값 종류는 Input 의 attrValues.keyMask 와 동일(onlyNumber/onlyMoney/onlyFloat/onlyPhone/upper/lower/enterSearchEvt). 표시 가공은 displayFunction 몫' },
					maxLength: { attr: 'data-m-maxlength', desc: '입력 최대 길이' },
					fixed: { attr: 'data-m-fixed', desc: '열 고정(틀 고정) — "true" 면 이 컬럼과 그 왼쪽 컬럼 전부(상태·행번호 포함)가 가로 스크롤해도 왼쪽에 붙는다. 고정할 컬럼을 맨 앞쪽에 두고 그 마지막 컬럼에 준다(여러 컬럼에 주면 가장 오른쪽 것까지). 붙은 칸 오른쪽에 경계선이 생긴다 예) <div data-m-col="NAME" data-m-label="이름" data-m-fixed="true"></div>' },
					typeable: { attr: 'data-m-typeable', desc: 'inputPop 셀에서 "true" 면 칸에 직접 쓰기도 된다(돋보기는 그대로 data-m-callfunction). 대사처럼 글을 쓰다 목록에서 골라 넣는 칸 — 화면 팝업 callback 에서 setCellData 로 넣는다. 이때 Enter 는 팝업을 열지 않는다 예) <div data-m-col="LINE" data-m-celltype="inputPop" data-m-readonly="false" data-m-typeable="true" data-m-callfunction="$p.fn_pick"></div>' },
					calc: { attr: 'data-m-calc', desc: '집계 대상 컬럼 표시(§49) — sum/count/avg/min/max. 값 종류는 attrValues.td.calc 참고. 컬럼마다 다른 연산을 섞어 쓸 수 있다(수량=sum, 단가=avg …). 하나라도 선언하면 합계행이 자동 생성(data-m-total 기본 true), 소계는 그리드 data-m-subtotal 로. 표시 포맷은 컬럼의 displayFunction 을 그대로 따른다. 빈 값은 어떤 연산에도 세지 않는다' },
					colMerge: { attr: 'data-m-colmerge', desc: '"true"면 이 컬럼에서 연속 같은 값 셀을 진짜 rowspan 으로 세로 병합(§49) — 드래그/복사해도 값이 한 번만 잡힌다. readonly + celltype input 컬럼만 대상(편집 셀 좌표와 충돌 방지). 목록이 이 컬럼 순으로 정렬돼 있을 때 의미가 있고, 소계행이 사이에 끼면 병합이 끊긴다(정상). 병합 셀 클릭은 병합 구간 첫 행을 선택한다' },
					colSpan: { attr: 'data-m-colspan', desc: '본문 칸 가로 병합 — "n" 이면 이 칸이 오른쪽 n-1 칸 자리까지 차지한다(진짜 colspan). 덮인 칸은 본문에 그리지 않고 머리글은 그대로 둔다. 값은 이 칸 컬럼의 값이며, 여러 컬럼 값을 함께 보이려면 data-m-displayfunction 으로 만든다. 읽기전용 input 칸만 대상(편집 칸·합계행은 병합하지 않는다) 예) <div data-m-col="COMPANY" data-m-label="회사" data-m-colspan="2"></div><div data-m-col="WORK_PLACE" data-m-label="근무지"></div>' },
					colMergeAlign: { attr: 'data-m-colmergealign', desc: 'colmerge 병합 셀의 텍스트 세로 위치 — 기본 가운데(middle), "top" 이면 셀 위쪽에 붙인다' },
					editorMode: { attr: 'data-m-editormode', desc: '에디터 모드(편집 컴포넌트 종류)' },
					addRowEditable: { attr: 'data-m-addroweditable', desc: '행 추가(status=C) 시 편집 가능 여부("false"면 추가행에서도 잠금)' },
					defaultValue: { attr: 'data-m-defaultvalue', desc: '새 행(행추가·addRow)의 이 칸 초기값 — 예) 사용여부 "Y". 지정하지 않으면 **필수(data-m-required="true") 콤보 칸은 목록의 첫 항목**, 그 밖은 빈 값으로 시작한다. 값이 채워져 시작하므로 콤보에 「-선택-」 이 나오지 않는다(빈 채 저장돼 DB 에 빈 코드가 쌓이던 것) 예) <div data-m-col="USE_YN" data-m-celltype="selectbox" data-m-defaultvalue="Y" data-m-itemset=…>' },
					align: { attr: 'data-m-align', desc: '셀 정렬(left/center/right)' },
					style: { attr: 'style', desc: '셀 인라인 스타일' },
					required: { attr: 'data-m-required', desc: '필수 입력 여부("true")' },
					/* ── popup / 코드성 셀 ── */
					popupUrl: { attr: 'data-m-popupurl', desc: '팝업 호출 URL' },
					popupData: { attr: 'data-m-popupdata', desc: '팝업에 전달할 파라미터(JSON 등)' },
					callFunction: { attr: 'data-m-callfunction', desc: '셀 클릭/이벤트 시 호출할 함수명' },
					itemset: { attr: 'data-m-itemset', desc: 'selectbox/combobox/code 셀의 아이템 목록(JSON 배열). 항목은 {code,codeNm} 또는 selectbox 와 같은 {cd,nm}(필드명을 안 적으면 엔진이 알아본다). ★ JSON 값은 작은따옴표 속성으로 감싼다(큰따옴표 속성에 넣으면 속성이 [{ 에서 끊겨 화면이 안 열린다) 예) data-m-itemset=\'[{"cd":"Y","nm":"사용"},{"cd":"N","nm":"미사용"}]\'' },
					cdField: { attr: 'data-m-cdfield', desc: 'itemset 항목의 코드(value) 필드명(기본 code — 항목에 code 가 없고 cd 가 있으면 cd)' },
					nmField: { attr: 'data-m-nmfield', desc: 'itemset 항목의 표시명 필드명(기본 codeNm — 위와 같이 cd 로 알아보면 nm)' },
					parentCol: { attr: 'data-m-parentcol', desc: '같은 행에서 이 Selectbox/Combobox 셀의 목록을 결정하는 부모 컬럼 id. 부모 변경 시 chooseOption 또는 첫 실제 항목으로 하위 단계를 재귀 초기화' },
					parentKey: { attr: 'data-m-parentkey', desc: '목록 항목에서 부모 컬럼 코드가 들어 있는 키. data-m-parentcol 사용 시 필수' },
					onSelectChanged: { attr: 'data-m-onselectchanged', desc: 'selectbox/combobox 셀의 변경 이벤트 핸들러 함수명' },
					/* ── tree / label ── */
					levelId: { attr: 'data-m-levelid', desc: '트리 레벨 값을 담는 row 필드 id' },
					labelId: { attr: 'data-m-labelid', desc: '트리 노드 라벨 값을 담는 row 필드 id' },
					treeId: { attr: 'data-m-treeid', desc: '트리 노드의 고유 id 를 담는 row 필드 id (미지정 시 "MENU_ID"). _renderGrid 가 이 값을 그리드 div 로 복사해 트리 구성에 쓴다.' },
					/* ── checkbox ── */
					trueValue: { attr: 'data-m-truevalue', desc: '체크박스 셀의 체크(true) 저장값' },
					falseValue: { attr: 'data-m-falsevalue', desc: '체크박스 셀의 미체크(false) 저장값' },
					/* ── button ── */
					btnLabel: { attr: 'data-m-btnlabel', desc: '버튼 셀의 라벨 텍스트' },
					/* ── 엑셀 다운로드 ── */
					excelIndex: { attr: 'data-m-excelindex', desc: '엑셀 다운로드 시 컬럼 순서 인덱스' },
					excelName: { attr: 'data-m-name', desc: '엑셀 다운로드용 컬럼명' },
					excelWithLabel: { attr: 'data-m-exdnwithlabel', desc: '엑셀 다운로드 시 라벨 포함 여부' },
				}

			},

			attrValues: {
				td : {
					cellType:{
						input: { value: 'input', desc: '일반 입력창 타입(기본) — readonly 면 텍스트 표시, 편집이면 input 렌더' },
						selectbox: { value: 'selectbox', desc: '콤보(선택) 타입(구 select 개명 2026-07-21, 컴포넌트 명칭 selectbox 로 통일) — data-m-itemset 또는 grd[컬럼id] 코드 목록으로 옵션 구성. 클릭 시 네이티브 select 드롭다운' },
						combobox: { value: 'combobox', desc: '검색 필터형 콤보 셀 — selectbox 와 데이터구조(data-m-itemset / grd[컬럼id]) 동일하되, 클릭 시 검색 input + 필터 목록을 연다(항목 많을 때 유용). 값 변경은 data-m-onselectchanged 콜백' },
						inputPop: { value: 'inputPop', desc: '팝업 검색 셀(구 inputButton 개명) — input 은 표시 전용(data-m-typeable="true" 면 직접 쓰기도 됨), 돋보기/Enter 가 data-m-callfunction(el, realRowIndex, colId) 호출. 화면이 $p.openPop 으로 팝업을 열고 callback 에서 setCellData 로 반영' },
					inputCalendar: { value: 'inputCalendar', desc: '날짜 선택 셀 — 달력 버튼/직접입력 모두 지원. 일자범위는 폼과 같은 체인(엔진 기본 → mconfig.calendarDateRange → td data-m-datemin/max)으로 검증' },
						button: { value: 'button', desc: '버튼 타입 — data-m-btnlabel 라벨, data-m-callfunction 호출, data-m-disabledfunction 으로 행별 비활성' },
						checkbox: { value: 'checkbox', desc: '체크박스 타입 — data-m-truevalue/falsevalue 로 도메인 값(Y/N 등) 매핑' },
						radio: { value: 'radio', desc: '라디오 버튼 타입' },
						tree: { value: 'tree', desc: '트리 노드 타입 — data-m-usetree="true" 그리드에서 data-m-levelid/labelid 와 함께 사용' },
					},
					dataType:{
						money: { value: 'money', desc: '금액 — data-m-displayfunction="moca.$g.comma"(천단위 쉼표) + class tar(오른쪽 정렬). 수량·건수에도 쓴다' },
						date: { value: 'date', desc: '날짜 — data-m-displayfunction="moca.$g.dateFormatter"(20140101 → 2014-01-01, 자릿수로 형식 결정·시각이 붙으면 날짜만) + class tac(가운데 정렬). 다른 모양은 data-m-displayformat="yyyy.MM.dd" 처럼 준다' },
					},
					calc:{
						sum: { value: 'sum', desc: '합산 — 숫자 값 세로 합계' },
						count: { value: 'count', desc: '건수 — 비어있지 않은 값의 개수(텍스트 컬럼도 가능)' },
						avg: { value: 'avg', desc: '평균 — 숫자 합÷숫자 건수, 소수 2자리 반올림. 합계행은 전체 데이터 기준(소계 평균들의 평균이 아님)' },
						min: { value: 'min', desc: '최소값 — 숫자는 숫자로, 그 외(날짜 문자열 등)는 문자열로 비교' },
						max: { value: 'max', desc: '최대값 — 비교 규칙은 min 과 동일' },
					},
				},
				total: {
					bottom: { value: 'true', desc: '맨 아래 고정(기본) — "bottom" 도 동일. 스크롤 중에도 뷰포트 하단에 항상 표시(sticky)' },
					top: { value: 'top', desc: '맨 위(thead 바로 아래) 고정 — 스크롤과 무관하게 항상 첫 행으로 표시' },
					off: { value: 'false', desc: '합계행 생성 안 함(소계만 필요할 때)' },
				},
			},

			/* events — 그리드가 발생시키는 이벤트(=화면에서 등록하는 콜백 핸들러)의 단일 선언부.
			 * '이벤트명: 핸들러 속성명' 으로 매핑하며, 각 핸들러는 해당 속성에 함수명(문자열)을 지정하면
			 * 엔진이 eval 로 호출한다. 콜백 시그니처는 각 항목 주석 참고. */
			events: {
				rowSelected: { attr: 'data-m-onrowselected', desc: '행 선택 시. 핸들러: fn(gridEl, realRowIndex, tdObj, gridInstance). 마우스 클릭·setRowSelect()·**키보드 ↑/↓**(행을 한 번 클릭해 포커스를 얻은 뒤 — 화면에 그려진 순서로 이동, 셀 편집 중에는 입력 커서가 우선) 모두 같은 경로로 발화한다' },
				beforeClick: { attr: 'data-m-onbeforeclick', desc: '셀/행 클릭 → 데이터 반영 "전". 핸들러: fn(gridEl, realRowIndex, colId) (false 또는 Promise 반환 가능 — 후속 처리 제어)' },
				beforeAddRow: { attr: 'data-m-onbeforeaddrow', desc: '툴바 [행추가] 직전. 핸들러: fn(grid) — **false 를 돌려주면 행을 추가하지 않는다**. 마스터-디테일에서 마스터가 저장 전(신규)이면 디테일 행 추가를 막는 자리(안내는 핸들러가 한다). 화면이 직접 부르는 addRow() 는 거치지 않는다 예) data-m-onbeforeaddrow="$p.fn_beforeAddCode"' },
				afterClick: { attr: 'data-m-onafterclick', desc: '셀/행 클릭 → 데이터 반영 "후". 핸들러: fn(gridEl, realRowIndex, colId)' },
				dblClick: { attr: 'data-m-ondblclick', desc: '행 더블클릭 시. 핸들러: fn(gridEl, rowIndex, colIndex, colId)' },
				selectChanged: { attr: 'data-m-onselectchanged', desc: 'selectbox/combobox 셀 값 변경 시. 핸들러: fn(realRowIndex, colId, beforeCd, beforeNm, newValue, label)' },
				scrollEnd: { attr: 'data-m-onscrollend', desc: '스크롤이 끝에 닿았을 때(무한 스크롤). 핸들러: fn()' },
				pageClick: { attr: 'data-m-onpageclick', desc: '페이지 버튼 클릭 시. 핸들러: fn(pageNum) — paging 속성(JSON)의 "data-m-onpageclick" 키로 지정' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 grid.js 의 proto 정의부 참고. */
			methods: {
				/* ── 데이터·행 ────────────────────────── */
				drawGrid: { sig: 'drawGrid(list)', desc: '데이터 배열 렌더(0건 → moca:rowclear 발행) 예) $p.get(\'grd_main\').drawGrid(res.list)' },
				redrawGrid: { sig: 'redrawGrid()', desc: '현재 list 재렌더(스크롤 위치 유지) 예) $p.get(\'grd_main\').redrawGrid()' },
				draw: { sig: 'draw(list, response)', desc: '조회응답 렌더(페이징 totalCnt 연동) 예) $p.get(\'grd_main\').draw(res.list, res)' },
				setCellList: { sig: 'setCellList(colId, list, options)', desc: 'Selectbox/Combobox 셀 컬럼의 원본 목록 설정. options는 chooseOption:{code,name}, data-m-cdkey, data-m-nmkey 지원. chooseOption이 없으면 부모 변경 시 첫 실제 항목 선택 예) grd.setCellList(\'SIDO_CD\', sidoList, {chooseOption:{code:\'\',name:\'시/도 선택\'}})' },
				addRow: { sig: 'addRow(index, data)', desc: '행 추가(status C) — index 생략 시 맨 뒤 예) $p.get(\'grd_main\').addRow(0, {USE_YN:\'Y\'})' },
				removeRow: { sig: 'removeRow(rowIndex)', desc: '행 삭제(신규행 제거·기존행 D 처리) 예) $p.get(\'grd_main\').removeRow(3)' },
				restoreRow: { sig: 'restoreRow(realRowIndex)', desc: '편집 전 원본값으로 행 복원 예) $p.get(\'grd_main\').restoreRow(3)' },
				syncRow: { sig: 'syncRow(realRowIndex, data)', desc: '서버에서 다시 읽은 값을 그 행에만 반영 — 원본도 같은 값으로 맞춰 행 상태(C/U/D)를 바꾸지 않고 그 행 하나만 다시 그린다. 진행 상황을 되풀이해 읽는 화면이 drawGrid 로 전체를 다시 그려 깜박이지 않게 쓴다. 행이 없으면 false 예) list.forEach(function(r,i){ $p.get(\'grd_main\').syncRow(i, r); })' },
				setRowSelect: { sig: 'setRowSelect(idx)', desc: '행 선택(클릭 경유 — refgrid/이벤트 발화) 예) $p.get(\'grd_main\').setRowSelect(0)' },
				clearSelect: { sig: 'clearSelect()', desc: '행 선택 해제 예) $p.get(\'grd_main\').clearSelect()' },
				setFocus: { sig: 'setFocus(rowIndex, colId, callback)', desc: '특정 셀 포커스 예) $p.get(\'grd_main\').setFocus(0, \'BOARD_TITLE\')' },
				/* ── 조회 ────────────────────────────── */
				getSelectedRowIndex: { sig: 'getSelectedRowIndex()', desc: '선택 행 인덱스 예) var i = $p.get(\'grd_main\').getSelectedRowIndex()' },
				getSelectedRowJSON: { sig: 'getSelectedRowJSON()', desc: '선택 행 데이터(JSON) 예) var row = $p.get(\'grd_main\').getSelectedRowJSON()' },
				getCellData: { sig: 'getCellData(rowIndex, colId)', desc: '셀 현재값 조회(colId \'status\'=행상태) 예) $p.get(\'grd_main\').getCellData(0, \'USE_YN\')' },
				getCellOriData: { sig: 'getCellOriData(rowIndex, colId)', desc: '셀 원본값(편집 전, ori_list) 조회 — getCellData 와 비교해 변경 여부 판단 예) $p.get(\'grd_main\').getCellOriData(0, \'USE_YN\')' },
				getModifiedJSON: { sig: 'getModifiedJSON()', desc: '변경분(C/U/D) 전체 추출 — 저장 1콜용 예) moca.$t.exe({url:\'/common/save.do\', data:{saveQueryId:\'...\', list: $p.get(\'grd_main\').getModifiedJSON()}})' },
				getCreateJSON: { sig: 'getCreateJSON()', desc: '신규(C) 행만 추출 예) var rows = $p.get(\'grd_main\').getCreateJSON()' },
				getUpdateJSON: { sig: 'getUpdateJSON()', desc: '수정(U) 행만 추출 예) var rows = $p.get(\'grd_main\').getUpdateJSON()' },
				getDeleteJSON: { sig: 'getDeleteJSON()', desc: '삭제(D) 행만 추출 예) var rows = $p.get(\'grd_main\').getDeleteJSON()' },
				/* ── 셀·검증 ──────────────────────────── */
				setCellData: { sig: 'setCellData(realRowIndex, colId, data)', desc: '셀 값 반영(+행 status 자동 판정) 예) $p.get(\'grd_main\').setCellData(0, \'USE_YN\', \'N\')' },
				validate: { sig: 'validate(opts)', desc: 'data-m-required 셀 필수값 검증 예) if (!$p.get(\'grd_main\').validate()) return;' },
				cellAllCheck: { sig: 'cellAllCheck(th, e)', desc: '헤더 전체선택(checkbox 컬럼 일괄 체크/해제) — 보통 th 클릭으로 엔진이 호출 예) $p.get(\'grd_main\').cellAllCheck(thEl, e)' },
				/* ── 페이징 ───────────────────────────── */
				pagingFirst: { sig: 'pagingFirst(btn)', desc: '첫 페이지로 이동' },
				pagingPrev: { sig: 'pagingPrev(btn)', desc: '이전 페이지로 이동' },
				pagingNext: { sig: 'pagingNext(btn)', desc: '다음 페이지로 이동 예) $p.get(\'grd_main\').pagingNext(btnEl)' },
				pagingLast: { sig: 'pagingLast(btn)', desc: '마지막 페이지로 이동' },
				getCurrentPage: { sig: 'getCurrentPage()', desc: '현재 페이지 번호 예) var p = $p.get(\'grd_main\').getCurrentPage()' },
				setTotalCnt: { sig: 'setTotalCnt(cnt)', desc: '총건수 세팅 + 번호버튼 렌더(최초 조회 후) 예) $p.get(\'grd_main\').setTotalCnt(res.TOTAL_CNT)' },
				setNumberListCnt: { sig: 'setNumberListCnt(cnt)', desc: '페이지 그룹/하이라이트 갱신(페이지 이동 후) 예) $p.get(\'grd_main\').setNumberListCnt($p.get(\'grd_main\').totalCnt)' },
				/* ── 툴바·필터·정렬 ────────────────────── */
				getToolbarObj: { sig: 'getToolbarObj(id)', desc: '커스텀 툴바 아이템 인스턴스 접근 예) $p.get(\'grd_main\').getToolbarObj(\'btnAdd\').hide()' },
				getBtn: { sig: 'getBtn(name)', desc: '툴바 버튼 엘리먼트 찾기' },
				clickBtn: { sig: 'clickBtn(name)', desc: '툴바 버튼 클릭 예) $p.get(\'grd_main\').clickBtn(\'저장\')' },
				doFilter: { sig: 'doFilter(el)', desc: '필터 실행' },
				filterRemoveAll: { sig: 'filterRemoveAll()', desc: '필터 전체 해제 예) $p.get(\'grd_main\').filterRemoveAll()' },
				filterRemoveAllConfirm: { sig: 'filterRemoveAllConfirm(el)', desc: '확인창 후 필터 전체 해제 + 원본목록 재드로잉 — 엔진이 생성하는 헤더 해제버튼(i) onclick 용' },
				realtimeSearch: { sig: 'realtimeSearch(el)', desc: '실시간 검색' },
				doSort: { sig: 'doSort(el)', desc: '정렬 실행' },
			},
		},

		/* ═══ Input — input.js ═══ */
		Input: {
			types: ['input'],
			aka: ['입력칸', '텍스트박스', '텍스트입력', 'textbox', 'text field', 'input'],
			desc: '텍스트 입력',
			cls: 'moca_input',

			/* attrs / events — input 이 읽는 속성·발생 이벤트의 단일 선언부(한 곳 관리). */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="input" id="ipt_amt" data-m-ref="AMT"
			 *      data-m-value="1000" data-m-required="true" data-m-readonly="false"
			 *      data-m-maxlength="20" data-m-keymask="onlyNumber" data-m-mobilehide="false"
			 *      data-m-innerstyle="text-align:right" data-m-innerclass="tar" data-m-innerdisabled="false"
			 *      data-m-displayfunction="moca.$g.comma" data-m-displayfunctionapply="realtime"
			 *      data-m-oninnerclick="$p.fn_click" data-m-inneronblur="$p.fn_blur(this)"></div>
			 * JS) $p.get('ipt_amt').setValue('1234');  var v = $p.get('ipt_amt').getValue();
			 *     $p.get('ipt_amt').setReadOnly(true);
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				width: { attr: 'data-m-width', desc: '입력칸 폭 — "fill"(줄의 남은 폭을 채운다 — flex 줄이면 나머지, 칸 안이면 칸 폭 전부) · "200px"·"100%"·"auto"(숫자만 주면 px). 기본은 140px(토큰 --m-field-width). ★ 인라인 style="width:…" 를 쓰지 않는다(page-lint 오류) — 폭도 다른 기본값처럼 전용 속성이 바꾼다. 높이는 바꾸지 않는다 예) 파일 경로 칸 + [파일찾기] 버튼 한 줄: <div class="file_row"><div data-m-type="input" id="ipt_path" data-m-width="fill"></div><button data-m-type="button" class="btn_search">파일찾기</button></div> (file_row 는 프로젝트 CSS: display:flex; gap:6px)' },
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				class: { attr: 'class', desc: '선택 — 정체성 클래스 moca_input 은 엔진이 자동으로 붙이므로 적지 않아도 된다. 여기에는 프로젝트 유틸리티 클래스(tar·fl 등)만 적는다' },
				value: { attr: 'data-m-value', desc: '입력 값' },
				inputType: { attr: 'data-m-inputtype', desc: '내부 input 의 type — "password" 면 마스킹 입력(로그인 비밀번호 등). 그 외 값·미지정은 전부 text. 종류는 attrValues.inputType 참고' },
				required: { attr: 'data-m-required', desc: '필수 입력 여부("true")' },
				readonly: { attr: 'data-m-readonly', desc: '읽기전용 여부("true")' },
				innerDisabled: { attr: 'data-m-innerdisabled', desc: '내부 input 비활성화 여부("true")' },
				innerStyle: { attr: 'data-m-innerstyle', desc: '내부 input 인라인 스타일' },
				innerClass: { attr: 'data-m-innerclass', desc: '내부 input class' },
				style: { attr: 'style', desc: '컨테이너 인라인 스타일' },
				keyMask: { attr: 'data-m-keymask', desc: '입력제어 마스크 — "무엇을 입력할 수 있는가"만 제어(키 차단/대소문자 강제). 종류는 attrValues.keyMask 참고. 표시 가공(콤마 등)은 displayFunction 몫 — 서로 독립이라 병행 선언 가능' },
				maxLength: { attr: 'data-m-maxlength', desc: '입력 최대 길이' },
				placeholder: { attr: 'data-m-placeholder', desc: 'placeholder 문구' },
				mobileHide: { attr: 'data-m-mobilehide', desc: '모바일에서 숨김 여부' },
				displayFunction: { attr: 'data-m-displayfunction', desc: '표시 함수 — 확정된 값을 "화면에 어떻게 보여줄까"만 가공(모델값은 원본 유지, getValue 는 raw). 내장: moca.$g.comma(천단위 콤마) · moca.$g.dateFormatter(날짜 20140101→2014-01-01) · moca.$g.phoneWithDashFormatter(전화 하이픈) · moca.$g.percentFormatter(% 부착). 화면 함수($p.fn_xxx)도 가능 — fn(value)→표시문자열. 입력제어(keyMask)와 독립' },
				displayFunctionApply: { attr: 'data-m-displayfunctionapply', desc: '"realtime"=keyup 마다 표시 포맷. 모델(getValue)에는 항상 원본값 저장 — 표시함수에 역변환 companion fn.parse 필요(예: moca.$g.comma.parse), 없으면 입력값 그대로 저장' },
				ref: { attr: 'data-m-ref', desc: 'form 연동 데이터 키(DB 컬럼명) — setRowJSON/그리드 양방향 매핑' },
				scopeId: { attr: 'data-m-scopeid', desc: '스코프(frame) id' },
			},

			/* keyMask 종류 — 입력제어 전용 값 목록(표시 가공 아님 — 표시는 displayFunction).
			 * 차단형(only*)은 onkeydown(moca.$g.keydown)에서 키를 막고,
			 * 변환형(upper/lower)은 oninput(moca.$g.keyInput)에서 값을 즉시 치환한다(붙여넣기 포함).
			 * 매칭은 문자열 포함(indexOf) — "enterSearchEvt upper" 처럼 성격이 다른 것끼리 조합 가능
			 * (단 차단형 only* 끼리는 첫 매칭 하나만 적용). 그리드 td 의 data-m-keymask 도 같은 값을 쓴다. */
			attrValues: {
				inputType: {
					text: { value: 'text', desc: '일반 텍스트 입력(기본값 — 미지정과 동일)' },
					password: { value: 'password', desc: '비밀번호 입력 — 브라우저 마스킹(●●●) 표시. getValue/setValue 등 메서드 동작은 text 와 동일' },
				},
				keyMask: {
					onlyNumber: { value: 'onlyNumber', desc: '자연수만 — 숫자·키패드숫자만 허용. 콤마·마이너스·소수점·영문·한글·특수문자 차단' },
					onlyMoney: { value: 'onlyMoney', desc: '금액 — 숫자·콤마(,)·마이너스(-) 허용. 영문·한글·특수문자 차단' },
					onlyFloat: { value: 'onlyFloat', desc: '소수 — 숫자·소수점(.) 허용. 콤마·마이너스·영문·한글 차단' },
					onlyPhone: { value: 'onlyPhone', desc: '전화번호 — 숫자·마이너스(-) 허용. 콤마·영문·한글·특수문자 차단' },
					upper: { value: 'upper', desc: '강제 대문자 입력 — 소문자를 타이핑해도 대문자로 바뀌어 "입력"된다(붙여넣기 포함, 캐럿 유지)' },
					lower: { value: 'lower', desc: '강제 소문자 입력 — 대문자를 타이핑해도 소문자로 바뀌어 "입력"된다(붙여넣기 포함, 캐럿 유지)' },
					enterSearchEvt: { value: 'enterSearchEvt', desc: 'Enter 시 같은 검색영역(.moca_table_search)의 조회버튼(.btn_search) 자동 클릭' },
				},
			},

			events: {
				innerClick: { attr: 'data-m-oninnerclick', desc: '내부 버튼/요소 클릭 시. 핸들러: fn(this)' },
				innerBlur: { attr: 'data-m-inneronblur', desc: '내부 input blur 시. 핸들러: fn(this)' },
				callFunction: { attr: 'data-m-callfunction', desc: '검색/팝업 등 사용자 정의 호출 함수명. 핸들러: fn(this)' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 input.js 의 proto 정의부 참고. */
			methods: {
				getValue: { sig: 'getValue()', desc: 'raw 값 반환(displayfunction 적용 전 원본 — 저장·비교용). 표시 변환이 없는 칸은 지금 화면에 보이는 글자 그대로(입력 중·자동 채우기 값도) 예) var v = $p.get(\'ipt_amt\').getValue() // \'1234\'' },
				getDisplayValue: { sig: 'getDisplayValue()', desc: '화면에 표시된 그대로 반환(displayfunction 적용값) 예) $p.get(\'ipt_amt\').getDisplayValue() // \'1,234\'' },
				setValue: { sig: 'setValue(value)', desc: '값 설정(displayfunction 적용해 표시, 모델은 원본 보존) — 입력제어(keyMask)는 관여하지 않음 예) $p.get(\'ipt_amt\').setValue(\'1234\')' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '읽기전용 전환 예) $p.get(\'ipt_amt\').setReadOnly(true)' },
				setPlaceholder: { sig: 'setPlaceholder(text)', desc: '안내 문구(placeholder)를 그린 뒤에 바꾼다 — data-m-placeholder 는 처음 그릴 때만 읽히므로, 조회한 값으로 문구를 정하는 화면이 쓴다. 값은 건드리지 않는다. 빈 값이면 지운다 예) $p.get(\'ipt_name\').setPlaceholder(\'test8\')' },
			},
		},

		/* ═══ InputCalendar — inputCalendar.js ═══ */
		InputCalendar: {
			types: ['inputCalendar', 'inputMultiCalendar'],
			aka: ['날짜입력', '날짜선택', '기간선택', '조회기간', '시작일', '종료일', 'datepicker', 'date range', 'date picker'],
			desc: '날짜 입력 — inputCalendar(단일) / inputMultiCalendar(기간)',
			cls: 'moca_ica',

			/* attrs / events — inputCalendar / inputMultiCalendar 가 읽는 속성·발생 이벤트의 단일 선언부(한 곳 관리). */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <!-- 단일 날짜 -->
			 * <div data-m-type="inputCalendar" id="ipc_cal1"
			 *      data-m-displayformat="####-##-##" data-m-defaultvalue="오늘"
			 *      data-m-ondateselected="$p.fn_dateSel"></div>
			 * <!-- 기간(멀티) — 프리셋/최대기간 옵션 -->
			 * <div data-m-type="inputMultiCalendar" id="ipc_range" data-m-displayformat="####-##-##"
			 *      data-m-selecteritem="오늘,3일전,6일전" data-m-showradiooption="false"
			 *      data-m-maxtermbyday="365" data-m-maxtermbymonth="12" data-m-maxtermbyyear="1"></div>
			 * <!-- 연월만 / 연만 / 일시(초까지) — data-m-datetype 이 값 자릿수·달력 팝업 모드를 함께 정한다 -->
			 * <div data-m-type="inputCalendar" id="ipc_ym" data-m-datetype="yyyyMM"></div>
			 * <div data-m-type="inputCalendar" id="ipc_y"  data-m-datetype="yyyy"></div>
			 * <div data-m-type="inputCalendar" id="ipc_dt" data-m-datetype="yyyyMMdd hh:mm:ss"></div>
			 * JS) $p.get('ipc_cal1').setValue('20260715');  getValue();
			 * (현재 값/표시는 data-m-value / data-m-text 속성으로 라이브 반영)
			 * inputCalendar 기본 폭 140px(인풋/콤보와 동일, 내부 input 이 남는 폭 흡수) — style="width:…" 로 재지정 가능.
			 * inputMultiCalendar 팝업은 from>to 역전 시 방금 선택한 쪽 일자로 반대쪽을 강제 동기화(엔진 자동).
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				width: { attr: 'data-m-width', desc: '입력칸 폭 — "fill"(줄의 남은 폭을 채운다 — flex 줄이면 나머지, 칸 안이면 칸 폭 전부) · "200px"·"100%"·"auto"(숫자만 주면 px). 기본은 140px(토큰 --m-field-width). ★ 인라인 style="width:…" 를 쓰지 않는다(page-lint 오류) — 폭도 다른 기본값처럼 전용 속성이 바꾼다. 높이는 바꾸지 않는다 예) 파일 경로 칸 + [파일찾기] 버튼 한 줄: <div class="file_row"><div data-m-type="input" id="ipt_path" data-m-width="fill"></div><button data-m-type="button" class="btn_search">파일찾기</button></div> (file_row 는 프로젝트 CSS: display:flex; gap:6px)' },
				id: { attr: 'id' },
				type: { attr: 'data-m-type', desc: '컴포넌트 타입(inputCalendar | inputMultiCalendar)' },
				scopeId: { attr: 'data-m-scopeid', desc: '스코프(frame) id' },
				readonly: { attr: 'data-m-readonly', desc: '읽기전용 여부("true")' },
				ref: { attr: 'data-m-ref', desc: 'form 연동 데이터 키(DB 컬럼명). ★ 기간(inputMultiCalendar)은 이름 두 개 "시작키,종료키" — 폼 getRowJSON 이 두 키로 나눠 담고 setRowJSON 이 두 키에서 채운다(하나만 적으면 page-lint 오류) 예) <div data-m-type="inputMultiCalendar" id="imc_schRegDate" data-m-ref="REG_DATE_FROM,REG_DATE_TO"></div>' },
				dateType: { attr: 'data-m-datetype', desc: '무엇을 고르는 달력인가 — 값 자릿수·달력 팝업 모드·기본 표시형식이 여기서 파생된다. 미지정 시 yyyyMMdd(일자). 구분자·대소문자 무시("yyyyMMdd hh:mm:ss" = yyyyMMddHHmmss)' },
				displayFormat: { attr: 'data-m-displayformat', desc: '날짜 표시 형식 — # 자리표시 마스크. 값 숫자를 # 에 순서대로 끼움(예: "####-##-##" → "2026-07-16"). 미지정 시 data-m-datetype 의 기본형식(yyyyMM → "####-##" 등)' },
				defaultValue: { attr: 'data-m-defaultvalue', desc: '초기값' },
				showRadioOption: { attr: 'data-m-showradiooption', desc: '라디오 빠른선택 옵션 노출 여부' },
				selecterItem: { attr: 'data-m-selecteritem', desc: '멀티 캘린더 빠른선택 항목 — 쉼표로 나눈 라벨(JSON 아님 — 엔진이 쉼표로 자른다). 예) data-m-selecteritem="오늘,3일전,6일전" · "당년,전년"' },
				maxTermByMonth: { attr: 'data-m-maxtermbymonth', desc: '최대 선택 기간(개월)' },
				maxTermByDay: { attr: 'data-m-maxtermbyday', desc: '최대 선택 기간(일)' },
				maxTermByYear: { attr: 'data-m-maxtermbyyear', desc: '최대 선택 기간(년)' },
				dateMin: { attr: 'data-m-datemin', desc: '선택가능 최소 일자(yyyymmdd) — 달력 팝업에서 범위 밖 일·월·연은 아예 눌리지 않고(이동·오늘 버튼도 갈 곳이 없으면 잠김), 직접입력은 확정 시 거부된다. 우선순위: 엔진 기본 19720101 < mconfig.calendarDateRange.min < 이 속성' },
				dateMax: { attr: 'data-m-datemax', desc: '선택가능 최대 일자(yyyymmdd) — 동작은 dateMin 과 같다. 우선순위: 엔진 기본 20401231 < mconfig.calendarDateRange.max < 이 속성' },
				calendarId: { attr: 'data-m-calendarid', desc: '내부 캘린더 식별자(엔진 부여)' },
			},

			attrValues: {
				dateType: {
					yyyy:           { value: 'yyyy',           desc: '연 선택 — 값 4자리. 팝업이 연 목록으로 열린다' },
					yyyyMM:         { value: 'yyyyMM',         desc: '연월 선택 — 값 6자리. 팝업이 월 목록으로 열린다' },
					yyyyMMdd:       { value: 'yyyyMMdd',       desc: '기본 — 일자 선택. 값 8자리, 팝업은 일자 격자' },
					yyyyMMddHHmm:   { value: 'yyyyMMddHHmm',   desc: '일시(분까지) — 값 12자리. 일자 격자 + 시·분 선택, [확인] 으로 확정' },
					yyyyMMddHHmmss: { value: 'yyyyMMddHHmmss', desc: '일시(초까지) — 값 14자리. 일자 격자 + 시·분·초 선택, [확인] 으로 확정. "yyyyMMdd hh:mm:ss" 로 써도 같다' },
					year:           { value: 'year',           desc: '별칭 — yyyy (month=yyyyMM · date=yyyyMMdd · datetime=yyyyMMddHHmmss)' },
				},
			},

			events: {
				dateSelected: { attr: 'data-m-ondateselected', desc: '날짜 선택 시. 핸들러: fn()' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 inputCalendar.js 의 proto 정의부 참고. */
			methods: {
				getValue: { sig: 'getValue()', desc: '현재 값(숫자만) 반환 — 자릿수는 data-m-datetype 을 따른다(yyyyMMdd 기본 8자리). ★ 기간(inputMultiCalendar)은 {from, to} 객체 예) var dt = $p.get(\'ipc_cal1\').getValue() / var t = $p.get(\'imc_schRegDate\').getValue(); // {from:\'20140101\', to:\'20161231\'}' },
				getFrom: { sig: 'getFrom()', desc: '기간(멀티) 시작일(숫자만). 단일 달력이면 getValue() 와 같다 예) $p.get(\'imc_schRegDate\').getFrom() // \'20140101\'' },
				getTo: { sig: 'getTo()', desc: '기간(멀티) 종료일(숫자만). 단일 달력이면 getValue() 와 같다 예) $p.get(\'imc_schRegDate\').getTo() // \'20161231\'' },
				setValue: { sig: 'setValue(value)', desc: '값 설정 — data-m-datetype 자릿수로 맞추고(넘치면 자르고 모자라면 월·일 01·시각 00 채움) data-m-displayformat 을 적용해 표시. 기간(inputMultiCalendar)은 {from, to} 를 받는다(getValue 결과를 그대로 되넣을 수 있다 — "" 는 둘 다 비움) 예) $p.get(\'ipc_cal1\').setValue(\'20260715\')' },
				setFrom: { sig: 'setFrom(value)', desc: '기간(멀티) 시작일 설정 예) $p.get(\'ipc_range\').setFrom(\'20260101\')' },
				setTo: { sig: 'setTo(value)', desc: '기간(멀티) 종료일 설정' },
				setMultiCalendar: { sig: 'setMultiCalendar(initJson)', desc: '기간 일괄 초기화 예) $p.get(\'ipc_range\').setMultiCalendar({from:\'20260101\', to:\'20260131\'})' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '잠금 전환 예) $p.get(\'ipc_cal1\').setReadOnly(true)' },
			},
		},

		/* ═══ InputPop — inputPop.js ═══ */
		InputPop: {
			types: ['inputPop'],
			aka: ['검색팝업', '코드찾기', '찾기팝업', '조회팝업', '돋보기', 'lookup', 'search popup'],
			desc: '팝업 검색 입력 — 돋보기가 $p.openPop 호출',
			cls: '—',

			/* attrs / events — inputPop 이 읽는 속성의 단일 선언부 */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="inputPop" id="ipp_menu" data-m-ref="MENU_ID" data-m-value=""
			 *      data-m-placeholder="메뉴 검색" data-m-maxlength="30" data-m-readonly="false"
			 *      data-m-onclick="$p.fn_openMenuPop"></div>
			 * JS) $p.fn_openMenuPop = function(comp) { comp.openPop(…); };  // callback 에서 comp.setValue(v) 로 반영
			 *     $p.get('ipp_menu').getValue();  setValue('v');   // readonly 는 form setReadOnly 에서 제외(항상 잠금)
			 * 기본 폭 140px(인풋/콤보와 동일) — 화면에서 style="width:…" 로 재지정 가능.
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				width: { attr: 'data-m-width', desc: '입력칸 폭 — "fill"(줄의 남은 폭을 채운다 — flex 줄이면 나머지, 칸 안이면 칸 폭 전부) · "200px"·"100%"·"auto"(숫자만 주면 px). 기본은 140px(토큰 --m-field-width). ★ 인라인 style="width:…" 를 쓰지 않는다(page-lint 오류) — 폭도 다른 기본값처럼 전용 속성이 바꾼다. 높이는 바꾸지 않는다 예) 파일 경로 칸 + [파일찾기] 버튼 한 줄: <div class="file_row"><div data-m-type="input" id="ipt_path" data-m-width="fill"></div><button data-m-type="button" class="btn_search">파일찾기</button></div> (file_row 는 프로젝트 CSS: display:flex; gap:6px)' },
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				value: { attr: 'data-m-value', desc: '초기 입력 값' },
				readonly: { attr: 'data-m-readonly', desc: '읽기전용 여부("true") — form 일괄 setReadOnly 에서 제외(항상 잠금)' },
				placeholder: { attr: 'data-m-placeholder', desc: 'placeholder 문구' },
				maxLength: { attr: 'data-m-maxlength', desc: '입력 최대 길이' },
				ref: { attr: 'data-m-ref', desc: 'form 연동 데이터 키' },
				scopeId: { attr: 'data-m-scopeid', desc: '스코프(frame) id' },
			},

			events: {
				onclick: { attr: 'data-m-onclick', desc: '돋보기 클릭/Enter 시 호출할 화면함수명. 핸들러: fn(comp) — comp = 이 인스턴스' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 inputPop.js 의 proto 정의부 참고. */
			methods: {
				openPop: { sig: 'openPop(option)', desc: `팝업을 연다(돋보기 클릭과 같은 경로). 옵션은 $p.openPop 과 동일하고, id('POP_'+컴포넌트id)와 modal('true') 기본값만 자동으로 채워준다 예) comp.openPop({
    url:    '/system/demo/ui/page/POP_MENUSEARCH.html',
    title:  '메뉴 검색',
    width:  '640px',
    data:   { menuParam: comp.getValue() },   // 입력해둔 값을 팝업 초기 검색어로
    callback: function(row) {
        comp.setValue(row.MENU_NM);
    }
});` },
				getValue: { sig: 'getValue()', desc: '값 반환 예) var v = $p.get(\'ipp_menu\').getValue()' },
				setValue: { sig: 'setValue(value)', desc: '값 설정 예) $p.get(\'ipp_menu\').setValue(\'M001\')' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '잠금 전환(form 일괄 setReadOnly 편입) 예) $p.get(\'ipp_menu\').setReadOnly(true)' },
			},
		},

		/* ═══ Layout — layout.js ═══ */
		Layout: {
			types: ['layout'],
			aka: ['화면분할', '영역나누기', '좌우분할', '상하분할', '골격', 'split', 'splitter', 'layout'],
			desc: '레이아웃 와이어프레임 — 화면 골격은 반드시 이걸로',
			cls: '자동(moca_layout)',

			/* attrs — 레이아웃 컴포넌트가 읽는 HTML 속성의 단일 선언부(한 곳 관리).
			 * (현재 _renderLayout 은 동작 보존을 위해 getAttribute 로 직접 읽는다. 이 스키마는 문서·참조용이며
			 *  추후 _renderLayout 이 이 스키마를 소비하도록 점진 이관 가능 — Grid.attrs 와 동일 패턴.) */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-layout="vfit:auto" data-m-layout-part="root" data-m-height="800">   <!-- width/height 는 루트 고정크기(선택) -->
			 *     <div data-m-layout-part="1">검색영역(fit — 내용만큼)</div>
			 *     <div data-m-layout-part="2" data-m-type="layout" data-m-layout="h5:5">
			 *         <div data-m-layout-part="2.1">좌측</div>
			 *         <div data-m-layout-part="2.2" data-m-mobileview="pop">우측(좁은 화면=팝업 전환)</div>
			 *     </div>
			 * </div>
			 * (토큰: 숫자=비율 / "200px"=고정 / "auto"=나머지 / "fit"=내용만큼 — 예 v200px:auto, h3:3:4)
			 * ─────────────────────────────────────────────────────── */
			attrs: {
			    type: { attr: 'data-m-type', desc: '컴포넌트 타입 — \'layout\' 명시 선언(권장). 생략 시 data-m-layout 보유만으로도 layout 으로 인식(하위호환)' },
			    layout: { attr: 'data-m-layout', desc: '레이아웃 방향 + 비율 지정. 문법: "{방향}{토큰:토큰[:토큰…]}" ── 방향(첫 글자) ── v = 세로(위/아래 스택, flex-direction:column) h = 가로(좌/우 분할, flex-direction:row) (구문법 fallback: 상하/세로/col/column/tb/vertical → 세로) ── 비율(방향문자 뒤) ── 자식(칸) 개수만큼 토큰을 ":" 로 나열. 생략 시 균등(1:1:…). · 숫자 : 비율(flex-grow). 남은 공간을 숫자 비율대로 나눠 가짐. 예 "3:7" (0 = 그 칸 접기 — 사이드 토글에 setRatio 와 함께 쓴다) · "숫자px": 고정 크기 칸. 주축(row=폭 / col=높이) 기준 고정. 예 "200px" · "auto" : 남은 공간 전부 채움(grow 1). px·fit 칸과 짝지어 "고정+나머지" 패턴. · "fit" : 내용 높이만큼만 hug(flex:0 0 auto). 헤더·검색영역처럼 컨텐츠만큼만. 예) v5:5 / h3:3:4 / v200px:auto / h240px:auto / vfit:auto / v1(한 칸 100%)' },
			    width: { attr: 'data-m-width', desc: '[루트 전용] 고정 폭 기준(비율 분할의 기준 크기). 숫자만 주면 px. 지정 시 flex 해제(고정크기 모드). 넘치면 부모가 스크롤.' },
			    height: { attr: 'data-m-height', desc: '[루트 전용] 고정 높이 기준. 숫자만 주면 px. 지정 시 flex 해제.' },
			    /* ───── 칸(pane)측 마커 ─────
			     * (_renderLayout 은 DOM 순서로 칸을 처리하므로 아래 두 속성은 비율/분할 동작에 영향 없음.) */
			    layoutPart: { attr: 'data-m-layout-part', desc: '칸 위치 표기(예: "root", "2.1", "2.2.1"). 사람이 중첩 구조를 읽기 위한 마커. 단 "root" 는 layout.js 가 소비 — 그 레이아웃 우측 하단에 골격 미리보기 FAB 를 주입(_injectDebugFab).' },
			    mobileView: { attr: 'data-m-mobileview', desc: '좁은 패널/모바일(≤768px 또는 .mdi_narrow)에서 이 칸을 전체화면 오버레이 팝업으로 전환("pop"). CSS(mobile.css)+mdi.js 가 소비.' },
			    mobileHeight: { attr: 'data-m-mobileheight', desc: '모바일(≤768px) 세로스택에서 이 칸의 높이 고정. 숫자만 주면 px(예 "360"). h(가로) 레이아웃은 토큰이 폭이라 모바일 높이를 명시할 수 없어서 쓰는 마커 — PC 는 완전 무영향. layout.js 가 --m-mbh 변수로 넘기고 모바일 미디어쿼리(moca.css)가 소비. 예) 그리드+차트 h5:5 화면에서 그리드 칸에 "360" (TPL017)' },
			    mobileHide: { attr: 'data-m-mobilehide', desc: '"true" 면 좁은 화면에서 이 칸을 통째로 숨긴다 — 옆 설명·보조 칸을 접고 본문에 공간을 몰아줄 때. PC 무영향. 엔진이 감싸는 래퍼 칸까지 함께 숨긴다(안쪽만 숨기면 래퍼가 비율을 계속 차지해 그 자리가 빈다)' },
			},

			/* attrValues — 위 속성이 가질 수 있는 열거값(토큰 종류). Grid.attrValues 와 동일 패턴. */
			attrValues: {
			    /* data-m-layout 토큰 종류 */
			    layout: {
			        v: { value: 'v', desc: '방향: 세로(column) 예시) v5:5  vfit:auto' },
			        h: { value: 'h', desc: '방향: 가로(row) 예시) h3:7  hfit:fit:auto' },
			        auto: { value: 'auto', desc: '남은 공간 전부 채움(grow 1) — px/fit 칸과 짝지어 씀' },
			        fit: { value: 'fit', desc: '내용 높이만큼만 hug(flex:0 0 auto) — 헤더/검색영역용' },
			    },
			    /* data-m-mobileview 값 */
			    mobileView: {
			        pop: { value: 'pop', desc: '좁은 화면에서 전체화면 오버레이 팝업으로 전환' },
			    },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 layout.js 의 proto 정의부 참고. */
			methods: {
				setRatio: { sig: 'setRatio(ratioStr)', desc: '레이아웃 비율·방향 동적 변경 — 방향 문자를 붙이면 방향까지 바뀌고("v3:7"=세로 3:7), 생략하면("3:7") 현재 방향을 유지한다. 토큰 개수는 칸 수와 맞춘다(한쪽을 0 으로 주면 그 칸이 접힌다 — 사이드 토글). 바뀐 스펙은 data-m-layout 속성·골격 미리보기 라벨에도 반영된다. 예) $p.get(\'lay_main\').setRatio(\'h3:7\')' },
			},
		},

		/* ═══ Mdi — mdi.js ═══ */
		Mdi: {
			types: ['mdi'],
			aka: ['멀티탭', '화면탭', '열린화면탭', 'mdi'],
			desc: 'MDI 탭 컨테이너(셸 전용)',
			cls: 'moca_mdi',

			/* attrs — mdi 가 읽는 속성의 단일 선언부(한 곳 관리).
			 * MDI 탭/패널은 JS API(_init)로 구성한다. 아래는 엔진이 컬럼 너비 복원용으로
			 * 내부에서 부여/조회하는 마커 속성. */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="mdi" id="right" class="right"></div>
			 * (메뉴 클릭 → mdi 인스턴스가 탭/패널을 동적 생성·활성화·핀 고정.
			 *  data-m-kind/data-mdi-w 는 엔진이 부여하는 내부 마커 — 화면 선언 불필요)
			 * ─────────────────────────────────────────────────────── */
			/* 화면 구성 저장 버튼 — data-m-onsave 에 함수명을 주면 주 패널 탭바(제목 숨기기 버튼 앞)에 저장 아이콘이 생긴다(2026-10-08).
			 * <div data-m-type="mdi" id="right" class="right moca_mdi" data-m-onsave="fn_savePerspective"></div>
			 * function fn_savePerspective(state, mdiEl) { … state = getState() 값 — 이름 붙여 서버에 두는 것은 셸 몫 … } */
			events: {
			    save: { attr: 'data-m-onsave', desc: '탭바 저장 버튼을 눌렀을 때 — 속성이 있을 때만 버튼이 생긴다. 핸들러: fn(state, mdiEl) — state 는 getState() 값' }
			},
			attrs: {
			    id: { attr: 'id' },
			    kind: { attr: 'data-m-kind', desc: '패널 구획 종류 마커(엔진이 소비)' },
			    mdiWidth: { attr: 'data-mdi-w', desc: '컬럼 접기/펼치기 시 원래 너비를 보관하는 내부 마커' },
			    multiTab: { attr: 'data-m-multitab', desc: '"true" 면 같은 화면을 여는 만큼 여러 탭으로 연다(종전: 이미 열린 화면이면 그 탭을 활성화만). 두 번째부터 탭 제목 끝에 (2)·(3)… 이 붙고 param._inst 에 사본 번호가 담긴다. param.id 는 메뉴 id 그대로라 getActiveTab().param.id 로 메뉴를 맞추는 셸 코드는 그대로 돈다. setState 복원은 사본을 새로 만들지 않는다 예) <div data-m-type="mdi" id="right" class="right moca_mdi" data-m-multitab="true"></div>' },
			    pinFirst: { attr: 'data-m-pinfirst', desc: '첫 탭 고정(홈) 여부 — 기본은 처음 연 탭을 고정(닫기 단추 없음·늘 맨 앞·전체닫기에서 남김). "false" 면 고정하지 않아 첫 탭도 다른 탭처럼 닫고 끌 수 있고, 탭을 다 닫으면 「왼쪽 메뉴에서 화면을 여세요」 안내가 나온다. 시작 화면을 마지막에 보던 화면으로 여는 셸(ERP)에 쓴다 예) <div data-m-type="mdi" id="right" class="right moca_mdi" data-m-pinfirst="false"></div>' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 mdi.js 의 proto 정의부 참고. */
			methods: {
				openTab: { sig: 'openTab(url, param[, opt])', desc: '화면을 탭으로 열기(기존 탭이면 활성화 — MDI 에 data-m-multitab="true" 면 열 때마다 새 탭). opt.reuse=true 면 multitab 이어도 같은 탭(param.id + param._inst)을 활성화만 한다 예) $p.get(\'right\').openTab(\'/system/demo/ui/page/TPL003.html\', {title:\'게시판\'})' },
				closeTab: { sig: 'closeTab(tabId)', desc: '탭 닫기 예) $p.get(\'right\').closeTab(tabId)' },
				getActiveTab: { sig: 'getActiveTab()', desc: '활성 탭 정보 반환 예) var t = $p.get(\'right\').getActiveTab()' },
				getState: { sig: 'getState()', desc: '지금 MDI 구성을 JSON 으로 저장할 수 있는 값으로 반환 — 열린 화면과 순서, 분할 여부, 주 패널 폭 비율(ratio), 패널마다 보던 화면. 탭 param 은 글자·숫자·참거짓 칸만 담는다. 반환 모양 { version, split, ratio, panes:[{ tabs:[{url, param}], active }, …] }(panes[0]=주 패널, [1]=분할 오른쪽) 예) var st = $p.get(\'right\').getState(); 저장값 = JSON.stringify(st)' },
				setState: { sig: 'setState(state)', desc: 'getState 가 준 값으로 MDI 구성을 되살린다 — 구성에 없는 탭은 확인 없이 닫고(고정탭 제외), 이미 열린 같은 화면(param.id 와 사본 번호 param._inst 가 같은 것)은 다시 열지 않고 자리만 옮겨 작업 상태를 지킨다. 분할·패널 폭·패널마다 보던 화면까지 맞춘다 예) $p.get(\'right\').setState(JSON.parse(저장값))' },
			},
		},

		/* ═══ Radio — radio.js ═══ */
		Radio: {
			types: ['radio'],
			aka: ['라디오', '라디오버튼', '택일', '단일선택', '하나선택', 'radio'],
			desc: '라디오 그룹(단일선택)',
			cls: '— (CSS 훅이 [data-m-type="radio"])',

			/* attrs / events — radio 가 읽는 속성·발생 이벤트의 단일 선언부(한 곳 관리). */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="radio" id="rad_1" data-m-disabled=""
			 *      data-m-itemset='[{"label":"label1","value":"value1","checked":"true"},{"label":"label2","value":"value2"}]'
			 *      data-m-inneronclick="$p.fn_radClick"></div>
			 * JS) $p.get('rad_1').getValue();  getLabel();  setValue('value2');  setReadOnly(true);  redraw(itemsetStr);
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				pageId: { attr: 'data-m-pageid', desc: '페이지 id(렌더 시 input id 접두사)' },
				itemset: { attr: 'data-m-itemset', desc: '라디오 아이템 목록(JSON 배열) — 아이템 {label, value, checked(불리언 true 또는 문자 "true" — checkboxGroup 과 동일)}. 예) data-m-itemset=\'[{"value":"N","label":"일반배송","checked":true},{"value":"F","label":"빠른배송"}]\'' },
				disabled: { attr: 'data-m-disabled', desc: '비활성화 여부' },
			},

			events: {
				innerClick: { attr: 'data-m-inneronclick', desc: '항목 클릭 시. 핸들러: fn(this)' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 radio.js 의 proto 정의부 참고. */
			methods: {
				getValue: { sig: 'getValue()', desc: '선택 value 반환 예) var v = $p.get(\'rad_1\').getValue()' },
				getLabel: { sig: 'getLabel()', desc: '선택 label 반환 예) var l = $p.get(\'rad_1\').getLabel()' },
				setValue: { sig: 'setValue(value)', desc: '특정 value 선택 예) $p.get(\'rad_1\').setValue(\'value2\')' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '전체 disabled 전환 예) $p.get(\'rad_1\').setReadOnly(true)' },
				redraw: { sig: 'redraw(itemsetStr)', desc: 'itemset 교체 후 재렌더 예) $p.get(\'rad_1\').redraw(itemsetStr)' },
			},
		},

		/* ═══ Combobox — combobox.js ═══ */
		Combobox: {
			types: ['combobox'],
			aka: ['자동완성', '검색콤보', '검색드롭다운', '입력콤보', 'autocomplete', 'typeahead'],
			desc: '검색 필터형 콤보 — 항목이 많을 때',
			cls: 'moca_combobox',

			/* attrs / events — combobox 가 읽는 속성·발생 이벤트의 단일 선언부(한 곳 관리). */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="combobox" id="scb_1"
			 *      data-m-displayformat="[label]" data-m-cdkey="cd" data-m-nmkey="nm"
			 *      data-m-parentcomp="scb_parent" data-m-parentkey="parentCd"
			 *      data-m-readonly="false"
			 *      data-m-itemset='[{"cd":"1","nm":"(%)비율"},{"cd":"2","nm":"(원)금액"}]'
			 *      data-m-inneronchange="$p.fn_scbChange"></div>
			 * JS) $p.get('scb_1').getValue();  $p.get('scb_1').setValue('2');
			 * (현재 선택 상태는 data-m-value / data-m-text 속성으로 라이브 반영)
			 * 기본 폭 140px(인풋/콤보와 동일) — 화면에서 style="width:…" 로 재지정 가능.
			 * 좌측 돋보기 아이콘은 "타이핑 검색 가능" 표식(엔진 CSS 자동) — 콤보와 한눈 구분.
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				width: { attr: 'data-m-width', desc: '입력칸 폭 — "fill"(줄의 남은 폭을 채운다 — flex 줄이면 나머지, 칸 안이면 칸 폭 전부) · "200px"·"100%"·"auto"(숫자만 주면 px). 기본은 140px(토큰 --m-field-width). ★ 인라인 style="width:…" 를 쓰지 않는다(page-lint 오류) — 폭도 다른 기본값처럼 전용 속성이 바꾼다. 높이는 바꾸지 않는다 예) 파일 경로 칸 + [파일찾기] 버튼 한 줄: <div class="file_row"><div data-m-type="input" id="ipt_path" data-m-width="fill"></div><button data-m-type="button" class="btn_search">파일찾기</button></div> (file_row 는 프로젝트 CSS: display:flex; gap:6px)' },
				id: { attr: 'id' },
				itemset: { attr: 'data-m-itemset', desc: '아이템 목록(JSON 배열) — 필드 cd/nm(selectbox 와 같다). 예) data-m-itemset=\'[{"cd":"A1","nm":"AAA 대문자"},{"cd":"a1","nm":"aaa 소문자"}]\'' },
				displayFormat: { attr: 'data-m-displayformat', desc: '표시 형식 — 옵션 라벨 템플릿. [value]/[label] 토큰 치환(예: "[value] [label]" → "01 항목1", "[label]" → "항목1"). 미지정 시 라벨만 표시' },
				readonly: { attr: 'data-m-readonly', desc: '읽기전용 여부("true")' },
				caseSensitive: { attr: 'data-m-casesensitive', desc: '검색 시 대소문자 구분 여부. ★ 기본은 "false"(구분하지 않음) — 사용자는 코드를 소문자로 치는데(tpl024) 목록은 대문자(TPL024)라, 구분하면 있는 항목이 안 나오고 에러도 없어 없는 것으로 오해하게 된다. 코드 체계상 대소문자가 서로 다른 값인 화면에서만 "true" 예) data-m-casesensitive="true"' },
				cdKey: { attr: 'data-m-cdkey', desc: '선택값 코드 키(기본 cd)' },
				nmKey: { attr: 'data-m-nmkey', desc: '선택값 표시명 키(기본 nm)' },
				parentComp: { attr: 'data-m-parentcomp', desc: '연동할 부모 컴포넌트 id. Selectbox·Radio·Combobox의 값이 바뀌면 이 Combobox를 자동 필터링하고 첫 실제 항목을 선택' },
				parentKey: { attr: 'data-m-parentkey', desc: '각 목록 항목에서 부모 코드가 들어 있는 키. data-m-parentcomp 사용 시 필수' },
				value: { attr: 'data-m-value', desc: '현재 선택 코드값' },
				text: { attr: 'data-m-text', desc: '현재 선택 표시 텍스트' },
				ref: { attr: 'data-m-ref', desc: 'form 연동 데이터 키(DB 컬럼명)' },
				scopeId: { attr: 'data-m-scopeid', desc: '스코프(frame) id' },
			},

			events: {
				innerChange: { attr: 'data-m-inneronchange', desc: '값 변경 시(엔진 내부 처리 후 추가 핸들러)' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 combobox.js 의 proto 정의부 참고. */
			methods: {
				getValue: { sig: 'getValue()', desc: '선택 코드 반환 예) var cd = $p.get(\'scb_1\').getValue()' },
				getLabel: { sig: 'getLabel()', desc: '선택 표시 텍스트 반환 예) var nm = $p.get(\'scb_1\').getLabel()' },
				getList: { sig: 'getList()', desc: '부모 필터 결과를 제외한 원본 목록의 복사본 반환 예) var list = $p.get(\'scb_1\').getList()' },
				setValue: { sig: 'setValue(value)', desc: '선택 코드 변경 예) $p.get(\'scb_1\').setValue(\'2\')' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '잠금 전환 예) $p.get(\'scb_1\').setReadOnly(true)' },
				draw: { sig: 'draw(options)', desc: '전달한 옵션만 현재 상태에 병합해 다시 그림. list, data-m-cdkey, data-m-nmkey, data-m-parentkey, data-m-parentcomp 지원. Combobox에 chooseOption을 전달하면 TypeError' },
				setList: { sig: 'setList(items)', desc: '기존 호환 API. draw({list:items})로 목록을 교체하고 다시 그림' },
				setCdfield: { sig: 'setCdfield(fieldName)', desc: '기존 호환 API. data-m-cdkey를 변경하고 다시 그림 예) $p.get(\'scb_1\').setCdfield(\'code\')' },
				setNmfield: { sig: 'setNmfield(fieldName)', desc: '기존 호환 API. data-m-nmkey를 변경하고 다시 그림 예) $p.get(\'scb_1\').setNmfield(\'codeNm\')' },
			},
		},

		/* ═══ ScheduleCalendar — plugins/scheduleCalendar.js (Swiper 래퍼 — 써드파티는 plugins/) ═══ */
		ScheduleCalendar: {
			types: ['scheduleCalendar'],
			aka: ['일정', '스케줄', '일정표', '월간달력', '일정달력', 'schedule', 'fullcalendar'],
			desc: '월간 일정 캘린더 — 스와이프·일정 표시(setData). 높이는 내용만큼 자란다(넘치면 문서 스크롤) — 남은 높이까지 채우려면 루트 레이아웃에 class="moca_layout_fill"',
			cls: '자동(moca_schcal) + 채우려면 루트 레이아웃에 moca_layout_fill',

			/* attrs / events — scheduleCalendar 가 읽는 속성·발생 이벤트의 단일 선언부. */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="scheduleCalendar" id="scc_plan"
			 *      data-m-onmonthchange="$p.fn_monthChange"       <!-- 월 변경 시 일정 조회 -->
			 *      data-m-ondayclick="$p.fn_dayClick"
			 *      data-m-dayrenderer="$p.fn_renderDay"></div>    <!-- 일 칸 일정 HTML -->
			 * JS) $p.fn_loadMonth($p.get('scc_plan').getYm());    // 초기 조회는 onpageload 에서 직접
			 *     $p.get('scc_plan').refresh();                   // 조회 완료 후 재렌더(dayrenderer 재적용)
			 * 높이는 부모를 채운다(height:100%) — 레이아웃 auto 칸에 넣으면 남은 높이 전부.
			 * 연월/일자는 어디서나 yyyyMM/yyyyMMdd 문자열. class 는 컴포넌트가 moca_schcal 자동 부여.
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				startYm: { attr: 'data-m-startym', desc: '초기 표시 월(yyyyMM, 기본 오늘의 월)' },
				header: { attr: 'data-m-header', desc: '"false" 면 내부 헤더(이전 아이콘 · 연월 · 다음 아이콘 · 오늘 아이콘) 숨김 — 화면이 이동 UI 를 직접 만들 때' },
				dayRenderer: { attr: 'data-m-dayrenderer', desc: '일 칸 추가 HTML 렌더러 함수경로 — fn(day) 가 반환한 HTML 이 날짜 배지 아래 삽입된다. day={ymd,dd,dow,inMonth,today}' },
				todayFlag: { attr: 'data-m-todayflag', desc: '"true" 면 오늘 칸 위로 펄럭이는 TODAY 깃발 표시 — 셀 경계를 넘어 위쪽에 꽂힌 형태(첫 주 칸은 위 공간이 없어 셀 안쪽에 세운다). 당월 칸에만 달리고(이웃 달 슬라이드의 흐린 칸 제외), 클릭은 아래 셀이 받는다. 모션 최소화 설정에서는 흔들림만 멈춘다' },
				titleEdit: { attr: 'data-m-titleedit', desc: '"true" 면 헤더의 연월을 입력칸으로 바꾼다 — 사용자가 직접 고쳐 포커스아웃(또는 Enter)하면 그 달로 이동한다(setYm 경유라 onmonthchange 발화). 입력은 구분자 무관 5~6자리 숫자로 읽는다("202608"·"2026.8"·"2026-08" 모두 가능), 못 읽거나 범위(연 1900~2999·월 1~12) 밖이면 현재 달로 되돌리고 아무 일도 하지 않는다. Esc 는 되돌리기. 평소 모양은 h2 제목과 같고 hover/focus 에서만 입력칸으로 드러난다(header="false" 면 헤더가 없어 입력칸도 없다)' },
				menuButton: { attr: 'data-m-menubutton', desc: '"true" 면 헤더 맨 앞(이전 달 버튼 왼쪽)에 햄버거 버튼을 둔다 — 화면이 옵션·메뉴 패널을 여는 진입점. 클릭은 data-m-onmenuclick 으로 받는다(header="false" 면 헤더가 없어 버튼도 없다)' },
				barStyle: { attr: 'data-m-barstyle', desc: '일정 바 모양 — "fill"(기본: 색면 칩, bg/fg 로 채움) 또는 "line"(채움 없이 왼쪽 세로 색 바 + 잉크색 제목). line 은 좁은 칸에서 잉크를 줄이고 어떤 달력 색에서도 글자 대비를 보장한다 — 바 색은 아이템의 line > mark > fg, 연속일정도 날마다 [바][제목] 을 반복하고, 오늘은 색면 대신 원형 배지, 이모지(ico)는 작은 원, 세로 칸 경계선은 지운다(가로 주 경계선만)' },
				outsideMove: { attr: 'data-m-outsidemove', desc: '"true" 면 당월 밖 흐린 칸(전월 말·익월 초)을 눌렀을 때 그 달로 이동한다(setYm 경유라 onmonthchange 발화, ondayclick 은 부르지 않는다). 기본은 종전대로 ondayclick 만' },
				barTint: { attr: 'data-m-bartint', desc: '"true" 면 barstyle="line" 의 바에 바에 색면을 깐다 — 세로 바만으로는 달력(채널)이 한눈에 안 갈린다는 취향용. 아이템에 bg 가 있으면(transparent 제외) **그 bg/fg 색면 그대로**(AS-IS 칩 모양, 세로 바는 fg 색), 없으면 바 색(line > mark > fg)의 색상을 빌린 옅은 틴트(글자는 본문색). 완료 일정은 배경 없음, 연속일정은 한 띠로 이어진다. 런타임 토글은 setBarTint(on)(순수 CSS 라 재렌더 없음). fill 모드에서는 무시. 기본 false' },
			},
			attrValues: {
				'data-m-barstyle': ['fill', 'line'],
				'data-m-bartint': ['true', 'false'],
				'data-m-outsidemove': ['true', 'false'],
			},

			events: {
				onmonthchange: { attr: 'data-m-onmonthchange', desc: '표시 월 변경 시(스와이프/버튼/오늘/setYm) 호출: fn(comp, ym). 초기화 시엔 미발화 — 초기 조회는 화면 onpageload 에서 getYm() 으로 직접' },
				ondayclick: { attr: 'data-m-ondayclick', desc: '일 칸 클릭 시 호출: fn(comp, day) — day={ymd,dd,dow,inMonth,today}. 일정 바를 눌렀을 때는 onitemclick 이 선언돼 있으면 그쪽이 대신 불린다' },
				onitemclick: { attr: 'data-m-onitemclick', desc: '일정 바 클릭 시 호출: fn(comp, item, day) — item 은 getDayItems 항목과 같은 모양(원본 행은 item.data), day 는 ondayclick 과 같은 모양. 어느 일정을 눌렀는지는 바 마크업을 소유한 컴포넌트만 알 수 있어 이 이벤트로 넘긴다(화면이 DOM 에 직접 리스너를 걸지 않게). 선언하지 않으면 바를 눌러도 종전대로 ondayclick 만 불린다 예) 목록을 거치지 않고 상세를 바로 열 때 $p.openPop({url:\'…/POP_SCHVIEW.html\', data:{row:item.data}})' },
				onmenuclick: { attr: 'data-m-onmenuclick', desc: '헤더 메뉴(햄버거) 버튼 클릭 시 호출: fn(comp) — data-m-menubutton="true" 와 함께 쓴다' },
			},

			methods: {
				setData: { sig: 'setData({schedules, dayInfo, hideOutside})', desc: '일정 표시 표준 API — 연속일정 일자 전개·정렬(완료 뒤/연속 우선)·바 마크업(미완료 시작·단일·종료 마커/이모지/제목, 완료는 취소선+마커·아이콘 숨김, 시간은 표시하지 않음)·날짜영역 메타(공휴일/날씨/뱃지) 렌더와 refresh 까지 컴포넌트가 수행. schedules 아이템 {start(yyyyMMdd 필수), end, title, ico, done, crucial, span(생략 시 end>start), bg, fg, mark, line(barstyle=line 의 세로 바 색 — 없으면 mark > fg), emph(true 면 채우기 꺼진 line 모드에서 제목 글자도 바 색 — 바 하나로는 구분이 안 되는 「진한 배경 + 밝은 글자」 색면용), time(HHmm — 시작시간 정렬키), endTime(getDayItems 호출측 상세용), seq(동순위 최후 정렬키)} · dayInfo {yyyyMMdd:{holi,wthr,badges[],sub}} — sub 는 날짜 숫자 옆 보조 라벨(음력 8.15·주차 W34 등 그 날의 다른 이름), anniv 는 기념일명(쉬는 날 아님 — 날짜색 그대로 두고 일정 줄 맨 아래에 회색 한 줄, 여러 개면 「 · 」로 이어 넘긴다) · hideOutside(true 면 표시 월 밖 칸 — 전월 말·익월 초 — 에는 일정·메타를 그리지 않고 날짜만 남긴다) 예) $p.get(\'scc_plan\').setData({ schedules: rows.map($p.fn_toItem), dayInfo: { \'20260815\': { holi: \'광복절\' } } })' },
				getDayItems: { sig: 'getDayItems(ymd)', desc: '그 날(yyyyMMdd)의 일정 목록을 화면 순서 그대로 반환 — setData 로 이미 인덱싱해 둔 것이라 서버 재조회가 필요 없다. 각 항목 = setData 아이템 사본 + pos(\'one\'|\'s\'|\'m\'|\'e\' — 그 날이 단일/시작/중간/종료 중 무엇인지) + ymd. 아이템에 data(원본 행)를 담아 넘겼다면 그대로 실려 온다 예) $p.openPop({ url:\'POP_DAYLIST.html\', data:{ ymd:day.ymd, items:comp.getDayItems(day.ymd) } })' },
				getDayInfo: { sig: 'getDayInfo(ymd)', desc: '그 날의 일자메타({holi,anniv,wthr,badges,sub}) 반환 — setData 의 dayInfo 항목 그대로, 없으면 빈 객체. getDayItems 와 대칭으로, 일자 목록에 공휴일·날씨까지 재조회 없이 함께 보여줄 때 쓴다' },
				getYm: { sig: 'getYm()', desc: '현재 표시 월(yyyyMM) 예) $p.fn_loadMonth($p.get(\'scc_plan\').getYm())' },
				setYm: { sig: 'setYm(ym)', desc: '해당 월(yyyyMM)로 즉시 이동(무애니메이션) — 월이 바뀌면 onmonthchange 발화 예) $p.get(\'scc_plan\').setYm(\'202608\')' },
				today: { sig: 'today()', desc: '오늘이 속한 월로 이동(setYm 위임) 예) $p.get(\'scc_plan\').today()' },
				next: { sig: 'next()', desc: '다음 달로 애니메이션 이동(스와이프와 동일 경로) 예) $p.get(\'scc_plan\').next()' },
				prev: { sig: 'prev()', desc: '이전 달로 애니메이션 이동 예) $p.get(\'scc_plan\').prev()' },
				refresh: { sig: 'refresh()', desc: '현재 기준으로 3장 재렌더(이벤트 미발화) — 일정 조회 완료 후 dayrenderer 재적용 예) $p.get(\'scc_plan\').refresh()' },
				setDayRenderer: { sig: 'setDayRenderer(fn)', desc: '일 칸 렌더러 런타임 지정(data-m-dayrenderer 보다 우선) — fn(day)→HTML. 지정 후 refresh() 예) $p.get(\'scc_plan\').setDayRenderer(function(d){ return d.today ? \'<b>오늘</b>\' : \'\'; })' },
				setBarTint: { sig: 'setBarTint(on)', desc: 'line 모드 바 배경 틴트 켜기/끄기(data-m-bartint 의 런타임 판) — 사용자 보기옵션에 연결해 취향대로 색면을 넣고 뺀다. 순수 CSS 토글이라 setData·refresh 없이 즉시 반영, fill 모드에서는 무시 예) $p.get(\'scc_plan\').setBarTint($p.opt[\'일정 색 채우기\'] === \'Y\')' },
				getBarTint: { sig: 'getBarTint()', desc: '현재 배경 틴트 상태(true/false)' },
			},
		},

		/* ═══ Tab — tab.js ═══ */
		Tab: {
			types: ['tab'],
			aka: ['탭', '탭메뉴', '탭화면', 'tabs'],
			desc: '탭 컨테이너',
			cls: 'moca_tab',

			/* attrs / events — tab 이 읽는 속성·발생 이벤트의 단일 선언부(한 곳 관리).
			 * 탭 버튼(.moca_tab_btn)에 지정하는 속성으로 표시 패널/로딩 소스를 결정.
			 * 탭 식별자(tabId) = 버튼의 data-m-target = 패널 id — 모든 메서드가 "인덱스 또는 이 id" 를 받는다. */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="tab" id="tab_main" data-m-ontabclick="$p.fn_tabClick" data-m-ontabchange="$p.fn_tabChange">
			 *     <div class="moca_tab_header">
			 *         <button class="moca_tab_btn" data-m-target="tab2Panel1" data-m-src="/system/demo/ui/page/TPL003.html">게시판1</button>
			 *         <button class="moca_tab_btn" data-m-target="tab2Panel2" data-m-src="/system/demo/ui/page/TPL014.html" data-m-closable="true">컴포넌트</button>
			 *         <button class="moca_tab_btn" data-m-target="tab2Panel3" data-m-src="/system/demo/ui/page/TPL016.html" data-m-disabled="true">준비중</button>
			 *     </div>
			 *     <!-- 패널: data-m-target 과 같은 id 의 div — 활성화 시 data-m-src 화면을 frame.load -->
			 * </div>
			 * JS) var tab = $p.get('tab_main');
			 *     tab.addTab({ id:'tabDetail', text:'상세', src:'/system/demo/ui/page/TPL004.html', param:{ SEQ:10 }, closable:true });
			 *     tab.removeTab('tabDetail');  tab.getTabId();  tab.getTabIds();  tab.setTabTitle(0, '목록');  tab.reloadTab(0);
			 *     tab.setTabDisabled('tab2Panel3', false);     // 비활성 해제 후 선택 가능(인자 2개 모두 필수)
			 * ※ 탭에 담긴 화면 쪽에서는 $p.onactivate / $p.ondeactivate 훅으로 보임/가려짐을 받는다(scope 훅 참조).
			 * ─────────────────────────────────────────────────────── */
			attrs: {
			    id: { attr: 'id' },
			    btn: {
			        target: { attr: 'data-m-target', desc: '활성화할 패널의 id(=탭 식별자 tabId)' },
			        src: { attr: 'data-m-src', desc: '패널에 frame.load 로 로드할 화면 src' },
			        closable: { attr: 'data-m-closable', desc: '탭에 닫기(✕) 표시("true") — 클릭 시 removeTab' },
			        disabled: { attr: 'data-m-disabled', desc: '탭 비활성화("true") — 클릭·selectTab 으로 전환 불가(ontabclick 은 발화). 런타임 변경은 setTabDisabled' },
			    },
			},

			events: {
				tabClick: { attr: 'data-m-ontabclick', desc: '탭 헤더(버튼) 클릭 시 — 선택 확정 전이며 비활성(disabled) 탭에서도 발화. 핸들러: fn(comp, index, tabId), false 반환 시 전환 취소(veto). JS 로 붙일 때는 comp.onTabClick = fn(index, tabId)' },
				tabChange: { attr: 'data-m-ontabchange', desc: '탭이 활성화될 때(클릭·selectTab·addTab 등 코드 선택 포함). 핸들러: fn(comp, index, tabId) — JS 로 붙일 때는 comp.onTabChange = fn(index, tabId). 탭에 담긴 화면 쪽 라이프사이클은 $p.onactivate/$p.ondeactivate(scope 훅) 참조' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 tab.js 의 proto 정의부 참고. */
			methods: {
				selectTab: { sig: 'selectTab(indexOrId)', desc: '탭 활성화(대상 패널에 data-m-src 화면 로드). 비활성(disabled) 탭은 거부 예) $p.get(\'tab_main\').selectTab(0)' },
				addTab: { sig: 'addTab(option)', desc: '탭 추가(버튼+패널 생성) — option {id, text, src, param, closable, index, select(기본 true), disabled}. 같은 id 가 있으면 활성화만. 반환 tabId 예) $p.get(\'tab_main\').addTab({text:\'상세\', src:\'/system/demo/ui/page/TPL004.html\', closable:true})' },
				removeTab: { sig: 'removeTab([indexOrId])', desc: '탭 삭제(활성탭이면 이웃 탭 활성화, 생략 시 선택 탭) 예) $p.get(\'tab_main\').removeTab(\'tabDetail\')' },
				reloadTab: { sig: 'reloadTab([indexOrId])', desc: '탭에 로드된 화면 새로고침(같은 src·파라미터 재로드) 예) $p.get(\'tab_main\').reloadTab(0)' },
				getSelectedIndex: { sig: 'getSelectedIndex()', desc: '선택된 탭의 0-base 인덱스 반환(없으면 -1) 예) var i = $p.get(\'tab_main\').getSelectedIndex()' },
				getTabId: { sig: 'getTabId([index])', desc: '탭 id(=패널 id) 반환, 인덱스 생략 시 선택된 탭 예) var id = $p.get(\'tab_main\').getTabId()' },
				getTabIndex: { sig: 'getTabIndex(id)', desc: '탭 id → 0-base 인덱스(없으면 -1) 예) var i = $p.get(\'tab_main\').getTabIndex(\'tabDetail\')' },
				getTabCount: { sig: 'getTabCount()', desc: '탭 개수 반환 예) var n = $p.get(\'tab_main\').getTabCount()' },
				getTabIds: { sig: 'getTabIds()', desc: '전체 탭 id 배열(표시 순서) 반환 예) var ids = $p.get(\'tab_main\').getTabIds()' },
				getTabTitle: { sig: 'getTabTitle([indexOrId])', desc: '탭 제목 반환(생략 시 선택 탭) 예) var t = $p.get(\'tab_main\').getTabTitle(0)' },
				setTabTitle: { sig: 'setTabTitle(indexOrId, title)', desc: '탭 제목 변경 예) $p.get(\'tab_main\').setTabTitle(0, \'목록(12)\')' },
				setTabDisabled: { sig: 'setTabDisabled(indexOrId, disabled)', desc: `탭 비활성화/해제 — 어느 탭인지(인덱스 또는 tabId)와 잠글지 여부(true/false)를 **둘 다 지정한다**(생략 불가, 생략하면 콘솔 경고 후 무시). 비활성 탭은 클릭·selectTab 으로 전환되지 않지만 ontabclick 은 발화하므로 "왜 안 되는지"를 안내할 수 있다. 현재 선택된 탭을 비활성화해도 선택은 유지되고 이후 재선택만 막힌다 예) $p.get('tab_main').setTabDisabled('tabDetail', true);    // 잠금
$p.get('tab_main').setTabDisabled('tabDetail', false);   // 잠금 해제
$p.get('tab_main').setTabDisabled(1, true);              // 인덱스로도 지정` },
				isTabDisabled: { sig: 'isTabDisabled([indexOrId])', desc: '탭 비활성화 여부(생략 시 선택 탭) 예) if ($p.get(\'tab_main\').isTabDisabled(1)) { … }' },
			},
		},

		/* ═══ Textarea — textarea.js ═══ */
		Textarea: {
			types: ['textarea'],
			aka: ['여러줄입력', '메모', '비고', '내용입력', '긴글', 'multiline'],
			desc: '멀티라인 입력',
			cls: 'moca_textarea',

			/* attrs / events — textarea 가 읽는 속성·발생 이벤트의 단일 선언부(한 곳 관리). */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="textarea" id="txa_memo" data-m-value="초기값"
			 *      data-m-rows="4" data-m-maxlength="500" data-m-placeholder="메모"
			 *      data-m-innerstyle="height:80px" data-m-innerclass="" data-m-innerdisabled="false"
			 *      data-m-readonly="false" data-m-inneronblur="$p.fn_blur(this)"></div>
			 * <div data-m-type="textarea" id="txa_view" data-m-rendertype="div" data-m-readonly="true"></div>  <!-- div 렌더 변형 -->
			 * JS) $p.get('txa_memo').setValue('내용');  getValue();  setReadOnly(true);
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				value: { attr: 'data-m-value', desc: '입력 값' },
				readonly: { attr: 'data-m-readonly', desc: '읽기전용 여부("true")' },
				innerDisabled: { attr: 'data-m-innerdisabled', desc: '비활성화 여부("true")' },
				innerStyle: { attr: 'data-m-innerstyle', desc: '내부 textarea 인라인 스타일' },
				innerClass: { attr: 'data-m-innerclass', desc: '내부 textarea class' },
				placeholder: { attr: 'data-m-placeholder', desc: 'placeholder 문구' },
				maxLength: { attr: 'data-m-maxlength', desc: '입력 최대 길이' },
				rows: { attr: 'data-m-rows', desc: '표시 행 수' },
				ref: { attr: 'data-m-ref', desc: 'form 연동 데이터 키(DB 컬럼명) — setRowJSON/그리드 양방향 매핑' },
				renderType: { attr: 'data-m-rendertype', desc: '렌더 타입(textarea / ckeditor 등)' },
				resize: { attr: 'data-m-resize', desc: '오른쪽 아래 모서리 끌기(크기 조절). 기본은 끔 — 높이가 칸에 묶여 끌어도 레이아웃이 안 늘어나므로, 칸 높이가 내용에 따라 자라는 곳(폼 밖·자유 높이)에서만 켠다. 예) data-m-resize="true"' },
			},

			attrValues: {
				resize: ['true — 세로만(vertical과 같음)', 'vertical — 세로만', 'both — 가로·세로', '(생략) — 끌기 없음(기본)'],
			},

			events: {
				innerBlur: { attr: 'data-m-inneronblur', desc: 'blur 시. 핸들러: fn(this)' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 textarea.js 의 proto 정의부 참고. */
			methods: {
				getValue: { sig: 'getValue()', desc: '본문 반환(rendertype div 포함) 예) var v = $p.get(\'txa_memo\').getValue()' },
				setValue: { sig: 'setValue(value)', desc: '본문 설정 예) $p.get(\'txa_memo\').setValue(\'내용\')' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '읽기전용 전환 예) $p.get(\'txa_memo\').setReadOnly(true)' },
				setPlaceholder: { sig: 'setPlaceholder(text)', desc: '안내 문구(placeholder)를 그린 뒤에 바꾼다 — data-m-placeholder 는 처음 그릴 때만 읽히므로, 다른 칸의 안내를 넘겨받아 보일 때 쓴다. 빈 값이면 지운다(div 렌더는 대상 아님) 예) $p.get(\'txa_big\').setPlaceholder($p.get(\'txa_script\').getAttribute(\'data-m-placeholder\'))' },
			},
		},

		/* ═══ Slider — slider.js ═══ */
		Slider: {
			types: ['slider'],
			aka: ['범위', '범위선택', '슬라이더', 'range', 'slider'],
			desc: '범위 슬라이더 — 연속값을 드래그·키보드로 선택',
			cls: '자동(moca_slider)',

			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="slider" id="sld_size" data-m-min="12" data-m-max="20"
			 *      data-m-step="1" data-m-value="14" data-m-unit="px" data-m-showscale="true"
			 *      aria-label="글자 크기" data-m-onchange="$p.fn_sizeChange"></div>
			 * JS) $p.fn_sizeChange = function(comp, value) { … };
			 *     $p.get('sld_size').setValue(16);  var size = $p.get('sld_size').getValue();
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				label: { attr: 'data-m-label', desc: '슬라이더 위에 표시할 라벨(선택)' },
				ariaLabel: { attr: 'aria-label', desc: '접근성 이름. label이 없으면 명시 권장' },
				min: { attr: 'data-m-min', desc: '최솟값(기본 0)' },
				max: { attr: 'data-m-max', desc: '최댓값(기본 100)' },
				step: { attr: 'data-m-step', desc: '증감 단위(기본 1, 0 이하는 1로 보정)' },
				value: { attr: 'data-m-value', desc: '초기값이자 현재값 — 사용자 조작·setValue 때 라이브 갱신' },
				unit: { attr: 'data-m-unit', desc: '현재값·양끝 눈금에 붙일 단위(예 px, %)' },
				showValue: { attr: 'data-m-showvalue', desc: '현재값 표시 여부(기본 true, "false"면 숨김)' },
				showScale: { attr: 'data-m-showscale', desc: '최솟값·최댓값 눈금 표시 여부(기본 true, "false"면 숨김)' },
				readonly: { attr: 'data-m-readonly', desc: '읽기전용 여부("true"면 조작 비활성)' },
				ref: { attr: 'data-m-ref', desc: 'form 연동 데이터 키(DB 컬럼명)' },
			},

			events: {
				input: { attr: 'data-m-oninput', desc: '드래그 중 값이 바뀔 때 호출. 핸들러: fn(comp, value)' },
				change: { attr: 'data-m-onchange', desc: '드래그·키보드 조작이 확정될 때 호출. 핸들러: fn(comp, value)' },
			},

			methods: {
				getValue: { sig: 'getValue()', desc: '현재값을 문자열로 반환 예) var size = $p.get(\'sld_size\').getValue()' },
				setValue: { sig: 'setValue(value)', desc: '범위·step에 맞춰 값을 설정하고 표시 갱신(이벤트 미발화) 예) $p.get(\'sld_size\').setValue(16)' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '조작 잠금 전환 예) $p.get(\'sld_size\').setReadOnly(true)' },
			},
		},

		/* ═══ Toggle — toggle.js ═══ */
		Toggle: {
			types: ['toggle'],
			aka: ['스위치', '온오프', '사용여부', '켜고끄기', 'switch', 'on off'],
			desc: '온/오프 토글 스위치',
			cls: '자동(moca_toggle)',

			/* attrs / events — toggle 이 읽는 속성의 단일 선언부 */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="toggle" id="tog_use" data-m-label="사용여부" data-m-onoff="on"
			 *      data-m-truevalue="Y" data-m-falsevalue="N" data-m-readonly="false"
			 *      data-m-onchange="$p.fn_useYnChange"></div>
			 * JS) $p.fn_useYnChange = function(comp, onoff) { … };   // 클릭 전환 시에만 발화, onoff='on'|'off'
			 *     $p.get('tog_use').getValue();      // 'Y'|'N' (truevalue/falsevalue)
			 *     $p.get('tog_use').setValue('Y');   // 표시만 변경(onchange 미발화 — 초기 세팅/원복용)
			 * (현재 상태는 data-m-onoff 속성으로 라이브 반영)
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				label: { attr: 'data-m-label', desc: '라벨 텍스트 (생략/"" 시 라벨 없음)' },
				onoff: { attr: 'data-m-onoff', desc: '초기상태("on"|"off", 기본 "off") — 토글 시마다 현재상태로 갱신됨' },
				trueValue: { attr: 'data-m-truevalue', desc: 'ON 일 때 getValue 가 반환할 값 (기본 \'on\')' },
				falseValue: { attr: 'data-m-falsevalue', desc: 'OFF 일 때 getValue 가 반환할 값 (기본 \'off\')' },
				readonly: { attr: 'data-m-readonly', desc: '읽기전용 여부("true" 면 비활성)' },
			},

			events: {
				onchange: { attr: 'data-m-onchange', desc: '클릭으로 상태가 바뀐 뒤 호출할 화면함수명. 핸들러: fn(comp, onoff) — data-m-onoff=\'on\'|\'off\', setValue 로는 미발화' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 toggle.js 의 proto 정의부 참고. */
			methods: {
				isOn: { sig: 'isOn()', desc: '현재 ON 여부(boolean) 예) if ($p.get(\'tog_use\').isOn()) { … }' },
				getValue: { sig: 'getValue()', desc: 'truevalue/falsevalue 반환 예) var v = $p.get(\'tog_use\').getValue() // \'Y\'|\'N\'' },
				setValue: { sig: 'setValue(value)', desc: '상태 표시만 변경(data-m-onchange 미발화) 예) $p.get(\'tog_use\').setValue(\'Y\')' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '잠금 전환 예) $p.get(\'tog_use\').setReadOnly(true)' },
			},
		},

		/* ═══ Output — output.js (2026-09-26) ═══ */
		Button: {
			types: ['button'],
			pseudo: 'js/moca.js',   // 클래스가 아니라 moca.js 가 button[data-m-type="button"] 에 moca_btn 을 붙인다
			aka: ['버튼', '단추', 'button'],
			desc: '표준 버튼 — <button data-m-type="button" class="역할"> 로 적는다(div 가 아니라 button 태그). 크기(높이 = 입력칸 높이 · 패딩 · 글자 12px)는 엔진이 붙이는 moca_btn 이 주고, 색·뜻은 역할 class 하나가 정한다. 클릭은 onclick="$p.fn_xxx()". 여러 개를 한 줄로 나란히 두는 버튼 줄이면 buttonGroup 을 쓴다',
			cls: '자동(moca_btn) — 화면은 역할 class 하나만 적는다',

			/* ── 역할 class — 누르면 무엇이 일어나는가로 고른다(색으로 고르지 않는다) ──────────
			 *   bd_btn_new · bd_btn_edit · bd_btn_save · bd_btn_cancel · bd_btn_del   데이터를 만들고·고치고·저장하고·되돌리고·지운다(CRUD)
			 *   btn_search    조회
			 *   bd_btn_close  닫기
			 *   btn_neutral   ★ 그 밖의 일반 동작 — 데이터를 바꾸지 않는 실행·열기·이동(파일찾기 · 미리보기 · 새 창 · 화면 열기 · 펼치기)
			 *   btn_outline   그 밖의 동작 중 눈에 띄어야 하는 주 동작(테두리 강조 — 한 영역에 하나)
			 *   btn_danger    되돌릴 수 없는 위험 동작(삭제 외)
			 * 이동·순회·열기에 CRUD 색(bd_btn_save 등)을 쓰지 않는다 — 누르면 데이터가 바뀌는 것으로 읽힌다.
			 *
			 * ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-cell="td">
			 *   <div data-m-type="selectbox" id="cmb_design" data-m-width="fill"></div>
			 *   <button data-m-type="button" class="btn_neutral" onclick="$p.fn_pickFile()">파일찾기</button>
			 *   <button data-m-type="button" class="btn_neutral" onclick="$p.fn_preview()">미리보기</button>
			 * </div>
			 * ────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type', desc: '"button" — <button> 태그에 준다. 빠뜨리면 moca_btn 이 안 붙어 색만 입고 찌그러진다(에러 없음)' },
				role: { attr: 'class', desc: '역할 class 하나 — 누르면 무엇이 일어나는가로 고른다(색으로 고르지 않는다). bd_btn_new·bd_btn_edit·bd_btn_save·bd_btn_cancel·bd_btn_del = 데이터를 만들고·고치고·저장하고·되돌리고·지운다(CRUD) · btn_search = 조회 · bd_btn_close = 닫기 · ★ btn_neutral = 그 밖의 일반 동작 — 데이터를 바꾸지 않는 실행·열기·이동(파일찾기·미리보기·새 창·화면 열기·펼치기) · btn_outline = 일반 동작 중 눈에 띄어야 하는 주 동작(한 영역에 하나) · btn_danger = 되돌릴 수 없는 위험 동작(삭제 외). 이동·열기에 CRUD class(bd_btn_save 등)를 쓰지 않는다 — 누르면 데이터가 바뀌는 것으로 읽힌다 예) <button data-m-type="button" class="btn_neutral" onclick="$p.fn_pickFile()">파일찾기</button>' },
			},
		},

		Output: {
			types: ['output'],
			aka: ['읽기전용', '표시전용', '값표시', '보기전용', '라벨값', 'readonly', 'display only'],
			desc: '보기 전용 값 — 값을 입력 상자가 아니라 글자로 보인다. 보기 폼(data-m-variant="view")의 값 자리. 금액·날짜는 data-m-datatype, 그리드에 붙은 폼이면 그리드 컬럼 표시를 물려받는다',
			cls: '자동(moca_output)',

			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="form" data-m-variant="view" id="fom_view" data-m-refgrid="grd_main">
			 *   <div data-m-body="tbody"><div data-m-row="tr">
			 *     <div data-m-cell="th">금액</div>
			 *     <div data-m-cell="td"><div data-m-type="output" data-m-ref="AMOUNT"></div></div>   <!-- 그리드 컬럼 표시(17,340)를 따른다 -->
			 *   </div></div>
			 * </div>
			 * <div data-m-type="output" data-m-ref="REG_DT" data-m-datatype="date"></div>        <!-- 그리드 없이 직접 -->
			 * ────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				type: { attr: 'data-m-type' },
				ref: { attr: 'data-m-ref', desc: '폼 연동 데이터 키(DB 컬럼명) — 폼 setRowJSON 이 이 키의 값을 넣는다. 그리드에 붙은 폼이면 같은 id 의 그리드 컬럼 표시를 물려받는다' },
				dataType: { attr: 'data-m-datatype', desc: '데이터 종류 — money(쉼표) | date(하이픈). 그리드 컬럼과 같은 속성·같은 표시 예) <div data-m-type="output" data-m-ref="AMOUNT" data-m-datatype="money"></div>' },
				displayFunction: { attr: 'data-m-displayfunction', desc: '표시 함수 — 값을 표시용으로만 가공(getValue 는 원본). datatype·그리드 컬럼보다 우선. HTML 을 만드는 함수의 결과는 쓰지 않고 원본을 보인다' },
				displayFormat: { attr: 'data-m-displayformat', desc: 'date 의 표시 형식 토큰(yyyy·MM·dd·HH·mm·ss) 예) data-m-datatype="date" data-m-displayformat="yyyy.MM.dd"' },
			},

			attrValues: {
				dataType: {
					money: { value: 'money', desc: '천단위 쉼표(moca.$g.comma)' },
					date:  { value: 'date',  desc: '날짜 하이픈(moca.$g.dateFormatter) — 시각이 붙어 와도 날짜만. data-m-displayformat 으로 모양 지정' },
				},
			},

			/* methods — 구현은 output.js 의 proto 정의부 */
			methods: {
				setValue: { sig: 'setValue(value)', desc: '값 설정 — 원본을 두고 표시 글자(쉼표·날짜 등)로 보인다. 폼 setRowJSON 이 부른다 예) $p.get(\'out_amt\').setValue(17340)   // 17,340' },
				getValue: { sig: 'getValue()', desc: '원본 값(표시 가공 전) 예) $p.get(\'out_amt\').getValue()   // 17340' },
				setReadOnly: { sig: 'setReadOnly(bool)', desc: '보기 전용이라 동작 없음 — 폼 일괄 잠금에 끼기 위한 자리' },
			},
		},

		/* ═══ Treeview — treeview.js ═══ */
		Treeview: {
			types: ['treeview'],
			aka: ['트리', '계층', '메뉴트리', '조직도', '폴더트리', 'tree', 'hierarchy'],
			desc: '트리뷰',
			cls: '자동(moca_treeview)',

			/* attrs — treeview 가 읽는 속성의 단일 선언부(한 곳 관리).
			 * 트리 데이터는 HTML 속성이 아니라 JS API(setData/setOnSelect)로 주입한다.
			 * 아래는 엔진이 렌더 시 트리 행에 부여/조회하는 마커 속성. */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="treeview" id="trv_menu" style="flex:1;overflow-y:auto;"></div>
			 * JS) $p.get('trv_menu')  // 인스턴스 접근 — 노드 렌더/선택 API 는 아래 메서드 주석 참고
			 * (행 노드 식별은 data-node-id — 엔진이 부여하는 내부 마커)
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				label: { attr: 'data-m-label', desc: '트리 맨 위 **제목 헤더**(폼·그리드와 같은 .moca_grid_toolbar). 이 속성이나 toolbarFold 가 있으면 트리 자체가 카드(테두리)가 되고 스크롤은 안쪽이 맡는다 — 화면이 lay_bd_detail·bd_panel_header 로 감쌀 필요가 없다(그 헤더는 모바일에서 제목이 숨는다). 레이아웃 칸으로 바로 둔다 예) <div data-m-layout-part="2.1" data-m-type="treeview" id="trv_org" data-m-label="조직도" data-m-toolbarfold="true"></div>' },
				toolbarFold: { attr: 'data-m-toolbarfold', desc: '"true" 면 제목 헤더 우측에 **접기 버튼** — 접으면 헤더만 남는다. 트리가 레이아웃 칸이면 칸이 헤더 높이로 줄어 형제 칸이 그 공간을 가져간다(그리드·virtualTree 와 같은 규약)' },
				onFoldClick: { attr: 'data-m-onfoldclick', desc: '접기/펼치기 후 호출할 화면함수명 — fn(btn, el). 그리드·폼과 같은 규약' },
				row: {
					nodeId: { attr: 'data-node-id', desc: '트리 행(.tree-row)에 부여되는 노드 식별자(node.id)' },
				},
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 treeview.js 의 proto 정의부 참고. */
			methods: {
				setData: { sig: 'setData(nodes)', desc: '노드 배열({id, text, children[]}) 세팅 후 렌더 — ★ 라벨 필드는 **text** 다(label·name 을 주면 글자가 빈 채로 그려진다, 에러 없음). virtualTree 와 같은 규약 예) $p.get(\'trv_menu\').setData([{ id:1, text:\'전체\', children:[{ id:2, text:\'시스템\' }] }])' },
				getData: { sig: 'getData()', desc: '현재 노드 데이터({id, text, children[]} 배열) 반환 예) var nodes = $p.get(\'trv_menu\').getData()' },
				setOnSelect: { sig: 'setOnSelect(fn)', desc: '노드 선택 콜백 등록 예) $p.get(\'trv_menu\').setOnSelect(function(node){ … })' },
				selectById: { sig: 'selectById(id)', desc: '특정 노드 선택 예) $p.get(\'trv_menu\').selectById(\'M001\')' },
				fold: { sig: 'fold([folded])', desc: '접기/펼치기 — true 접기 · false 펼치기 · 인자 없음 토글. 헤더(data-m-label/toolbarFold)만 남기고 트리를 숨긴다 예) $p.get(\'trv_org\').fold(true)' },
				isFolded: { sig: 'isFolded()', desc: '접힌 상태인가(true/false)' },
				setLabel: { sig: 'setLabel(label)', desc: '제목 헤더 글자 교체(data-m-label 이 있을 때) — 조회 건수를 제목에 붙이는 등 예) $p.get(\'trv_org\').setLabel(\'조직도 (사원 42명)\')' },
			},
		},

		/* ═══ VirtualTree — virtualTree.js ═══ */
		VirtualTree: {
			types: ['virtualTree'],
			aka: ['대용량트리', '많은트리', 'virtual tree'],
			desc: '가상 렌더링 트리 — 보이는 만큼만 DOM 생성(1만 노드+), depth 라인·+/- 토글',
			cls: '자동(moca_vtree)',

			/* attrs — virtualTree 가 읽는 속성의 단일 선언부(한 곳 관리).
			 * 트리 데이터는 HTML 속성이 아니라 JS API(setData)로 주입한다. */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="virtualTree" id="vtr_cat" data-m-defaultexpand="1"
			 *      data-m-onselect="$p.fn_nodeSelect"></div>
			 * JS) $p.get('vtr_cat').setData(nodes);   // { id, text, children[] } — treeview 와 같은 규약
			 *     $p.get('vtr_cat').expandAll();  collapseAll();  selectById('C001');
			 * (아이콘 클릭 = 접기/펼치기, 행 클릭 = 선택 — 그룹 노드도 선택 이벤트가 발화한다)
			 * ─────────────────────────────────────────────────────── */
			attrs: {
				id: { attr: 'id' },
				rowHeight: { attr: 'data-m-rowheight', desc: '행 높이(px, 기본 30) — 스크롤 위치↔행 인덱스 계산의 상수. CSS 로 행 높이를 바꾸면 어긋난다' },
				indent: { attr: 'data-m-indent', desc: 'depth 1단계 들여쓰기 폭(px, 기본 16)' },
				guideLine: { attr: 'data-m-guideline', desc: 'depth 연결선 표시("false" 면 들여쓰기만, 기본 true)' },
				defaultExpand: { attr: 'data-m-defaultexpand', desc: 'setData 직후 기본 펼침 — "all"(기본) / "none" / 숫자(그 depth 미만까지 펼침)' },
				fill: { attr: 'data-m-fill', desc: '남은 높이 채우기(fauto) 여부. 미지정이면 채운다. 내용만큼만 높이를 쓰려면 "false" 를 준다 — class 를 직접 써서 끄는 방법은 없다 예) <div data-m-type="grid" id="grd_fix" data-m-fill="false">' },
				toolbar: { attr: 'data-m-toolbar', desc: '"true" 면 트리 위에 **전체펼침·전체접기 버튼 + 건수(전체 N · 펼침 M)** 툴바를 컴포넌트가 직접 붙인다(기본 없음). 화면이 버튼을 만들고 expandAll/collapseAll 을 연결하고 건수를 세던 코드가 필요 없다 — 건수는 렌더될 때마다 스스로 갱신한다. 아이콘은 트리 노드의 +/− 와 같은 모양이라 "저 토글을 전부 누른 것"으로 읽힌다. 이때 스크롤은 루트가 아니라 안쪽 .mvt_scroll 이 맡는다(툴바가 함께 스크롤되지 않게) 예) <div data-m-type="virtualTree" id="vtr_cat" data-m-toolbar="true"></div>' },
				rowNoWidth: { attr: 'data-m-rownowidth', desc: '행번호 칸 **고정폭**(px, 기본 34). 자릿수가 넘치면 칸을 넓히지 않고 글자를 가로로 눌러 넣는다(최대 50% — 그리드 행번호와 같은 방식). 칸을 자릿수만큼 넓히면 1만 행에서 본문이 밀려 트리 들여쓰기가 흔들린다' },
				rowNo: { attr: 'data-m-rowno', desc: '행번호 표시 — 기본 true(그리드와 같다). "false" 면 숨긴다. 번호는 **보이는 순서**(펼친 목록 기준)라 접고 펴면 다시 매겨진다. 가상 렌더는 스크롤해도 화면이 비슷해 보여 "지금 어디쯤인지·조금 움직였는지"를 번호로 확인한다. 맨 왼쪽에 고정(sticky)되어 가로 스크롤에도 남는다' },
				onSelect: { attr: 'data-m-onselect', desc: '노드 선택 시 호출할 화면함수명 — fn(node, comp). setOnSelect 와 병행 가능' },
				label: { attr: 'data-m-label', desc: '트리 맨 위 **제목 헤더**(폼·그리드와 같은 .moca_grid_toolbar). 이 속성이나 toolbarFold 가 있으면 트리 자체가 카드(테두리)가 되므로 화면이 lay_bd_detail·bd_panel_header 로 감쌀 필요가 없다 — 그 헤더는 모바일에서 제목이 숨는다. 레이아웃 칸으로 바로 둔다 예) <div data-m-layout-part="2.1" data-m-type="virtualTree" id="vtr_cat" data-m-label="가상트리" data-m-toolbarfold="true"></div>' },
				toolbarFold: { attr: 'data-m-toolbarfold', desc: '"true" 면 제목 헤더 우측에 **접기 버튼** — 접으면 헤더만 남고 툴바·트리가 숨는다. 트리가 레이아웃 칸이면 칸이 내용높이(헤더)로 줄어 형제 칸이 그 공간을 가져간다(그리드 접기와 같은 규약, 모바일 data-m-mobileheight 칸도 헤더 높이로)' },
				onFoldClick: { attr: 'data-m-onfoldclick', desc: '접기/펼치기 후 호출할 화면함수명 — fn(btn, el). 그리드·폼과 같은 규약' },
				row: {
					nodeId: { attr: 'data-node-id', desc: '트리 행(.mvt_row)에 부여되는 노드 식별자(node.id)' },
				},
			},

			attrValues: {
				defaultExpand: {
					all: '전체 펼침(기본)',
					none: '전부 접힘 — 최상위 노드만 보인다',
					'숫자': '그 depth 미만까지 펼침 예) "1" = 최상위의 자식까지',
				},
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * 구현은 virtualTree.js 의 proto 정의부 참고. */
			methods: {
				setData: { sig: 'setData(nodes)', desc: '노드 배열({id,text,children}) 세팅 후 렌더 예) $p.get(\'vtr_cat\').setData(res.list)' },
				getData: { sig: 'getData()', desc: '현재 노드 데이터 반환 예) var nodes = $p.get(\'vtr_cat\').getData()' },
				setOnSelect: { sig: 'setOnSelect(fn)', desc: '노드 선택 콜백 등록 — fn(node, comp) 예) $p.get(\'vtr_cat\').setOnSelect(function(n){ … })' },
				getSelectedNode: { sig: 'getSelectedNode()', desc: '선택된 노드 객체 반환(없으면 null)' },
				selectById: { sig: 'selectById(id)', desc: '특정 노드 선택 — 조상 자동 펼침 + 화면 안으로 스크롤. 콜백은 발화하지 않는다' },
				scrollToId: { sig: 'scrollToId(id)', desc: '그 노드가 보이도록 스크롤(이미 보이면 그대로)' },
				find: { sig: 'find(keyword[, option])', desc: '찾기 — 일치 노드 목록을 만들고 **첫 일치로 이동·선택**한 뒤 일치 건수를 반환한다. 접혀서 안 보이는 노드도 찾아 조상을 펼친다. option {field:\'text\'(기본) 또는 data 필드명, filter:fn(node)→bool, caseSensitive:false}. 콜백(onselect)은 발화하지 않는다(selectById 와 같은 규약). textviewer 와 같은 이름·계약이다 예) $p.get(\'vtr_cat\').find(\'04호\', { filter: function(n){ return n.data.NODE_TYPE === \'ITEM\'; } })' },
				findNext: { sig: 'findNext()', desc: '다음 일치로 이동 — 끝에서 처음으로 돈다(순환). 일치가 없으면 무동작' },
				findPrev: { sig: 'findPrev()', desc: '이전 일치로 이동 — 처음에서 끝으로 돈다(순환)' },
				findGo: { sig: 'findGo(index)', desc: 'n 번째 일치로 바로 이동(1부터) — 순회 UI 의 **입력칸**이 쓰는 계약(pdfviewer 의 goPage 와 같은 자리). 범위를 벗어나면 가까운 끝으로 맞춘다 — 잘못 친 값에 아무 일도 안 일어나면 사용자는 고장으로 본다 예) $p.get(\'vtr_cat\').findGo(41)' },
				clearFind: { sig: 'clearFind()', desc: '찾기 상태 해제' },
				getFindInfo: { sig: 'getFindInfo()', desc: '찾기 현황 — {keyword, total:일치 건수, index:현재 순번(1부터, 없으면 0), id:현재 노드 id}. 화면이 「3 / 12」 표시를 만드는 재료다 예) var i = $p.get(\'vtr_cat\').getFindInfo(); lbl.textContent = i.total ? i.index + \' / \' + i.total : \'0건\'' },
				expand: { sig: 'expand(id)', desc: '그 노드 펼침' },
				collapse: { sig: 'collapse(id)', desc: '그 노드 접기' },
				toggle: { sig: 'toggle(id)', desc: '그 노드 접기/펼치기 전환' },
				expandAll: { sig: 'expandAll()', desc: '전체 펼침' },
				collapseAll: { sig: 'collapseAll()', desc: '전체 접기(스크롤 최상단으로)' },
				getVisibleCount: { sig: 'getVisibleCount()', desc: '현재 보이는(펼쳐진) 노드 수 — 스크롤 길이의 근거' },
				getTotalCount: { sig: 'getTotalCount()', desc: '전체 노드 수' },
				getRenderedCount: { sig: 'getRenderedCount()', desc: '실제로 만들어진 행 DOM 수 — 가상화 확인용' },
				refresh: { sig: 'refresh()', desc: '현재 데이터로 다시 렌더' },
				fold: { sig: 'fold([folded])', desc: '접기/펼치기 — true 접기 · false 펼치기 · 인자 없음 토글. 헤더(data-m-label/toolbarFold)만 남기고 툴바·트리를 숨긴다. 헤더 접기 버튼이 부르는 것과 같은 경로 예) $p.get(\'vtr_cat\').fold(true)' },
				isFolded: { sig: 'isFolded()', desc: '접힌 상태인가(true/false)' },
				setLabel: { sig: 'setLabel(label)', desc: '제목 헤더 글자 교체(data-m-label 이 있을 때) — 조회 건수를 제목에 붙이는 등 예) $p.get(\'vtr_cat\').setLabel(\'가상트리 (\' + n + \')\')' },
				destroy: { sig: 'destroy()', desc: 'ResizeObserver 해제 — DOM 을 런타임에 제거하는 화면(위젯 등)에서 호출' },
			},
		},

		/* ═══ Widget — widget.js ═══ */
		Widget: {
			types: ['widget'],
			aka: ['대시보드', '현황판', 'KPI', '카드', '위젯', 'dashboard', 'widget'],
			desc: '대시보드 위젯 보드 — source HTML 등록·기본/저장 배치·편집·생명주기',
			cls: '—',

			/* attrs — 위젯이 읽는 속성의 단일 선언부(한 곳 관리). */
			/* ── 사용 예 ──────────────────────────────────────────────
			 * <div data-m-type="widget" id="wdg_dash" data-m-pageid="WIDGET_DASHBOARD" data-m-cols="4"></div>
			 * JS) var w=$p.get('wdg_dash'); await w.load([{url:'./ui/widget/WGT_WEATHER.html',title:'오늘 날씨'}]); w.draw();
			 * source HTML) <div data-m-widget-definition data-m-widgetid="weather_today" ...></div>
			 * ─────────────────────────────────────────────────────── */
			attrs: {
			    id: { attr: 'id' },
			    cols: { attr: 'data-m-cols', desc: '그리드 컬럼 수(위젯 보드 레이아웃)' },
			    pageId: { attr: 'data-m-pageid', desc: 'localStorage 배치 저장 식별자. 저장 키는 wdash_layout_<pageId>' },
			    editButton: { attr: 'data-m-editbutton', desc: '조회상태에 표시할 편집 진입 버튼 id. 편집모드에서는 Widget이 자동으로 숨김' },
			    editGroup: { attr: 'data-m-editgroup', desc: '편집상태에 표시할 추가/저장/취소 버튼그룹 id. 조회모드에서는 Widget이 자동으로 숨김' },
			    definition: { attr: 'data-m-widget-definition', desc: 'WGT_*.html의 위젯 정의 루트 마커' },
			    widgetId: { attr: 'data-m-widgetid', desc: 'source 위젯 registry id(영문/숫자/_/-)' },
			    defaultCols: { attr: 'data-m-defaultcols', desc: 'source 위젯 기본 너비 칸 수(기본 1)' },
			    defaultRows: { attr: 'data-m-defaultrows', desc: 'source 위젯 기본 높이 행 수(0=반칸, 기본 1)' },
			    addIcon: { attr: 'data-m-addicon', desc: '위젯 추가 목록 아이콘' },
			    addType: { attr: 'data-m-addtype', desc: '위젯 추가 목록 분류 라벨' },
			    showHeader: { attr: 'data-m-showheader', desc: '공통 카드 제목 헤더 표시 여부. false면 source가 카드 내부 헤더 구성' },
			    defaultVisible: { attr: 'data-m-defaultvisible', desc: 'manifest 기본배치가 없을 때 최초 배치 포함 여부(기본 true)' },
			},

			/* methods — 화면에서 호출하는 공개 API 의 단일 선언부(한 곳 관리).
			 * '메서드명: 시그니처' 매핑 + 각 항목 주석에 사용예 — 구현은 widget.js 의 proto 정의부 참고. */
			methods: {
				load: { sig: 'load(source)', desc: 'WGT 설정({url,title}) 배열을 병렬 로드하고 배열 순서대로 등록(Promise 반환). 단일 URL·manifest도 지원 예) await w.load([{url:\'./ui/widget/WGT_WEATHER.html\',title:\'오늘 날씨\'}])' },
				draw: { sig: 'draw()', desc: '최초 그리기. localStorage 저장 배치를 우선 복원하고 없으면 manifest defaultLayout 적용' },
				setRegistry: { sig: 'setRegistry(registry)', desc: '위젯 정의 등록(상단 헤더 주석 참고) 예) $p.get(\'wdg_dash\').setRegistry({kpi_sale:{title:\'총매출\', render:function(body,ctx){ … }}})' },
				setLayout: { sig: 'setLayout(layout)', desc: '기본 배치 설정(+localStorage 병합 복원) 예) $p.get(\'wdg_dash\').setLayout([{id:\'kpi_sale\', cols:1, rows:0}])' },
				getLayout: { sig: 'getLayout()', desc: '현재 배치 반환 예) var lay = $p.get(\'wdg_dash\').getLayout()' },
				render: { sig: 'render()', desc: '최초 렌더 예) $p.get(\'wdg_dash\').render()' },
				refresh: { sig: 'refresh(id?)', desc: '배치를 유지하고 전체 또는 특정 source 위젯의 onwidgetrefresh(ctx) 호출. inline 위젯은 render/renderCard 재호출' },
				showEmpty: { sig: 'showEmpty(message?)', desc: '로드 실패·등록 없음 등 빈 상태를 공통 마크업으로 표시 예) widget.showEmpty(\'위젯 구성을 불러오지 못했습니다.\')' },
				startEdit: { sig: 'startEdit()', desc: '편집모드 시작 예) $p.get(\'wdg_dash\').startEdit()' },
				saveEdit: { sig: 'saveEdit()', desc: '편집 내용 저장(편집모드 종료)' },
				cancelEdit: { sig: 'cancelEdit()', desc: '편집 취소(편집모드 종료)' },
				showAddPanel: { sig: 'showAddPanel()', desc: '위젯 추가 패널 열기' },
				closeAddPanel: { sig: 'closeAddPanel()', desc: '위젯 추가 패널 닫기' },
				addWidget: { sig: 'addWidget(id)', desc: '위젯 추가 예) $p.get(\'wdg_dash\').addWidget(\'chart_sales\')' },
				removeWidget: { sig: 'removeWidget(id)', desc: '위젯 삭제' },
				moveWidget: { sig: 'moveWidget(id, dir)', desc: '위젯 위치 변경' },
				resizeWidget: { sig: 'resizeWidget(id, cols, rows)', desc: '위젯 크기 변경 예) $p.get(\'wdg_dash\').resizeWidget(\'chart_sales\', 2, 1)' },
			},
		},

	},

	/* ══════════════════════════════════════════════════════════════════════
	   globals — 화면이 전역으로 쓰는 싱글톤 (구현: js/moca.js)
	   ══════════════════════════════════════════════════════════════════════ */
	globals: {

		/* $g — 공통 유틸 싱글톤 (전역 접근: moca.$g).
		 * 구 이름 'com' 은 업무 프로젝트가 흔히 쓰는 별칭이라 충돌 위험이 있어 2026-07-16 moca.$g 로 개명.
		 * 프로젝트는 자기 com(업무 공통)에서 moca.$g 로 위임해 쓸 수 있다(demo: /system/demo/js/com.js).
		 * 내부 배관은 싣지 않는다(코드어시스트가 화면 개발자에게 권하면 안 되는 것들):
		 *   callbacks/cloneDiv/executeScripts(frame.load 배관), keydown/keyInput/default_keyup/isBasisKey(keyMask 배관),
		 *   confirmok/confirmcancel/alertok(모달 버튼 onclick 핸들러), getDoc/getDocAsync(frame.load 전용),
		 *   getObj/createGridHtml(엔진 공통경로 — 화면은 컴포넌트 인스턴스 API 사용;
		 *   구 com.getValue/setValue 는 2026-07-16 삭제 — 각 컴포넌트 인스턴스 getValue/setValue 로 흡수, 그리드 셀은 grid._cellSetValue),
		 *   popup(구 $m 기반 레거시 — 레이어 팝업은 $p.openPop 사용).
		 *   전역 popup 객체 자체도 싣지 않는다(2026-07-21) — 화면은 $p.openPop/$p.getParameter/$p.close 만 쓰고,
		 *   popup.open 은 그 스코프 API 가 위임하는 엔진 내부 경로다(팝업 소유권을 스코프가 갖게 한 개편). */
		$g: {
			file: 'js/moca.js',

			methods: {

				/* ── 알림 · 확인 · 검증 ── */
				alert: { sig: 'alert(msg[, callback])', desc: '알림 레이어(모달) — msg 는 innerHTML 로 삽입. 확인 클릭 후 callback 실행' },
				error: { sig: 'error(msg[, callback])', desc: '오류 알림 레이어 — alert 과 같은 "확인 1개" 구조이되 danger 색 + ✕ 아이콘으로 오류임을 구분. 실패 사유 안내에 사용' },
				confirm: { sig: 'confirm(msg, callback[, cancelCallback][, option])', desc: '확인/취소 레이어. 3번째 인자=취소 콜백, 4번째=옵션 — {radios:[…]} 선택목록 또는 {input:{value,placeholder,maxlength,type}} 한 줄 입력칸(값 입력 프롬프트 — 이름 바꾸기 등). 확인 콜백 인자로 선택값/입력값 전달, Enter=확인 예) com.confirm(\'새 달력명\', function(v){ … }, null, { input:{ value: old, maxlength: 60 } })' },
				isEmpty: { sig: 'isEmpty(v)', desc: '빈값 판정 — null/undefined 또는 trim 결과 \'\' 이면 true (grid/form validate() 공통 코어)' },
				requiredFail: { sig: 'requiredFail(label, focusCb)', desc: '"{label}은(는) 필수입력항목입니다." 알림 + 확인 시 focusCb(포커스 이동) 실행 후 false 반환' },

				/* ── 스코프 · 프레임 ── */
				getScope: { sig: 'getScope(node)', desc: '노드가 속한 frame 의 스코프 객체 반환(엘리먼트.getScope() 와 동일)' },
				getFrame: { sig: 'getFrame(scopeObj)', desc: '스코프 객체 → 그 frame 엘리먼트' },
				getParentFrame: { sig: 'getParentFrame(frameEl)', desc: 'frame 엘리먼트 → 부모 frame 엘리먼트' },
				resolveFn: { sig: 'resolveFn(expr)', desc: '함수명 문자열(점경로 "moca.$g.comma", "m$3.fn")을 함수 참조로 해석 — 함수 아니면 null' },

				/* ── 날짜 유틸 ── */
				date: { sig: 'date.*', desc: '날짜 유틸 네임스페이스 — 함수 목록은 아래 $g.date 절에 전부 있다(구현 js/date.js, 화면 스크립트에 $g.date 가 보이면 자동 로드). 값은 어디서나 숫자 문자열(yyyyMMdd · yyyyMM · yyyyMMddHHmmss) 예) moca.$g.date.getToday()' },

				/* ── 사용자 · 환경 ── */
				getUserInfo: { sig: 'getUserInfo()', desc: '로그인 사용자 정보(U_ID, U_NAME …) — sessionStorage loginInfo 를 파싱해 반환(미로그인 시 null). 스토리지가 막힌 브라우저(iOS 프라이빗·쿠키 전체 차단·일부 인앱)에서는 접근 자체가 SecurityError 를 던지므로 내부에서 가드해 null 을 반환한다 — 화면은 sessionStorage 를 직접 읽지 말고 이 함수를 쓸 것' },
				getDevice: { sig: 'getDevice()', desc: '\'pc\' | \'mobile\' — 기기 판별(screen.width 1280px 미만이면 mobile). 창 리사이즈에 안 반응하므로 반응형 판정엔 isMobileView 를 쓸 것' },
				isMobileView: { sig: 'isMobileView(el)', desc: '반응형(폭 기반 UI 분기) 판정 단일 소스(moca-rules.md §7 반응형) — 뷰포트 ≤768px(@media 와 동일) 또는 el 이 MDI 분할 좁은 패널(.mdi_narrow) 안이면 true. 폭에 따라 다르게 렌더/동작하는 코드는 반드시 이 함수로 판정. 예외: PC 에서 $p.openWin 으로 연 브라우저 창 팝업(html.moca_pcwin)은 창이 좁아도 false — 그 문서는 mobile.css 도 꺼진다(§0-9-1)' },

				chime: { sig: 'chime([kind])', desc: '알림음 — 오래 걸리는 작업이 끝났을 때 다른 탭에 있는 사람을 부른다. 음원 파일 없이 Web Audio 로 짧은 두 음을 합성한다. kind: \'ok\'(기본, 올라가는 두 음) | \'fail\'(내려가는 낮은 두 음). 사람이 그 페이지를 한 번도 누르지 않았으면 브라우저가 소리를 막으므로 조용히 넘어간다(오류 없음) — 버튼으로 시작한 작업의 끝에서 부르면 탭이 뒤에 있어도 울린다 예) moca.$g.chime(ok ? \'ok\' : \'fail\')' },

				/* ── 공통 코드 ── */
				code: { sig: 'code(config, callback, scope)', desc: '공통 코드 바인더 코어 — 화면에서는 $p.code() 로 호출한다(스코프 자동 바인딩)' },
				listToMap: { sig: 'listToMap(list, option[, filterableId])', desc: '배열 → 맵. option.metaInfo:{codeCd,codeNm} 로 code→명칭 맵 생성(기본 code/codeNm 필드), option 없으면 filterableId 값 기준 맵' },

				/* ── 표시 포맷터 (data-m-displayfunction 용) ── */
				comma: { sig: 'comma(n)', desc: '천단위 콤마. 역변환 companion comma.parse(s)(콤마만 제거) 보유 — displayfunctionapply="realtime" 의 원본값 복원용' },
				phoneWithDashFormatter: { sig: 'phoneWithDashFormatter(v)', desc: '전화번호 대시 포맷' },
				percentFormatter: { sig: 'percentFormatter(v)', desc: '퍼센트 포맷' },
				dateFormatter: { sig: 'dateFormatter(v)', desc: '날짜 표시 — 숫자 날짜에 구분자를 붙인다(모델은 원본 유지). 형식은 그리드 컬럼의 data-m-displayformat(토큰 yyyy·MM·dd·HH·mm·ss)이 있으면 그것, 없으면 자릿수로 — 4:yyyy · 6:yyyy-MM · 8:yyyy-MM-dd · 12:yyyy-MM-dd HH:mm · 14:yyyy-MM-dd HH:mm:ss. 숫자만 뽑아 읽어 DB 일시("2021-12-14T01:09:01")도 받고, 14자리를 넘으면(밀리초) 앞 14자리만 읽는다. 컬럼이 data-m-datatype="date" 면 시각이 붙어 와도 날짜(yyyy-MM-dd)만 — 그리드는 보통 이 함수를 직접 적지 않고 data-m-datatype="date" 를 준다. 역변환 companion dateFormatter.parse(숫자만 남김) 보유 예) <div data-m-col="REG_DT" data-m-displayfunction="moca.$g.dateFormatter"></div>  <!-- 20140101 → 2014-01-01 -->' },
				/* displayKeyMask 는 삭제됨(2026-07-16) — keyMask(입력제어)가 표시값을 가공하던 혼재 지점.
				   표시는 displayfunction/displayformat, 입력제어는 keydown/keyInput 으로 분리. */
				longToDate: { sig: 'longToDate(long)', desc: 'long(ms) → 날짜 문자열' },

				/* ── 값 · 타입 ── */
				nul: { sig: 'nul(v[, tobe])', desc: 'null/undefined 를 빈문자(또는 대체값)로' },
				apiUrl: { sig: 'apiUrl(name)', desc: '엔진이 스스로 부르는 서버 주소를 돌려준다 — name 은 \'select\'(공통코드·첨부목록 조회) 또는 \'save\'(첨부 등록·수정·삭제). 프로젝트가 mconfig.api 로 정하고, 미지정이면 기본값(/common/select.do · /common/save.do). ★ 모카는 프론트만 제공하므로 엔진에 서버 규약을 박지 않는다 — 자바가 아닌 서버(PHP·닷넷)나 다른 규약을 쓰는 현장은 설정만 바꾸면 된다 예) mconfig.api = { select:\'/api/query\', save:\'/api/save\' }' },
				escapeHtml: { sig: 'escapeHtml(str)', desc: '&, <, >, ", \' 를 엔티티로 — innerHTML 로 마크업을 조립할 때 서버·사용자에게서 온 문자열(제목·공휴일명 등)을 안전하게 끼워 넣는다. 태그를 통째로 문자로 만든다(마크업 의도까지 죽인다 — 표시 마크업을 살리려면 sanitizeHtml) 예) el.innerHTML = \'<b>\' + moca.$g.escapeHtml(row.TITLE) + \'</b>\'' },
				csrfToken: { sig: 'csrfToken()', desc: 'CSRF 토큰 조회 — 서버가 쿠키(MOCA-CSRF-TOKEN)로 내려준 값. 화면이 직접 부를 일은 거의 없다(tran.exe·tran.upload 가 자동으로 싣는다). fetch 를 직접 쓸 때만 참고' },
				csrfHeaders: { sig: 'csrfHeaders([headers])', desc: '요청 헤더에 CSRF 토큰(X-CSRF-TOKEN)을 얹어 반환 — 기존 헤더는 보존한다. 상태를 바꾸는 요청(POST/PUT/PATCH/DELETE)은 이 헤더가 없으면 서버가 403 으로 거부한다. 엔진 통신함수는 자동 적용되므로 화면이 fetch 를 직접 쓸 때만 필요 예) fetch(url, { method:"POST", headers: moca.$g.csrfHeaders({"Content-Type":"application/json"}), body: b })' },
				escapeAttr: { sig: 'escapeAttr(str)', desc: 'escapeHtml 의 속성 문맥용 별칭 — value="…" title="…" 처럼 따옴표 안에 값을 넣을 때. 홑따옴표 속성(value=\'…\')도 안전하다 예) \'<input value="\' + moca.$g.escapeAttr(v) + \'">\'' },
				sanitizeHtml: { sig: 'sanitizeHtml(html)', desc: 'XSS 무해화 — 굵게·색상 같은 표시용 마크업은 살리고 "실행되는 것"만 제거한다: script/iframe/object/svg 등 실행 태그 · on 으로 시작하는 이벤트 핸들러 속성 전부(onerror·ondrop 등) · javascript: 스크립트 URL · srcdoc. 엔진이 innerHTML 로 외부 데이터를 그릴 때 자동 적용되며(그리드 셀·폼 setValue·탭 제목 등), 화면이 직접 innerHTML 을 조립할 때도 이 함수를 쓴다 예) el.innerHTML = moca.$g.sanitizeHtml(row.CONTENT)' },
				printHtml: { sig: 'printHtml(html[, option])', desc: '완성된 HTML 한 벌을 **인쇄**한다(뷰어 공용). 새 창(window.open)은 사용자 제스처가 없으면 차단되고 폰에서는 제스처가 있어도 막히는 경우가 있어, 화면 안 **숨은 iframe** 으로 인쇄한다 — 어느 기기에서나 같게 동작하고 차단되어 조용히 아무 일도 안 일어나는 일이 없다. 스타일시트·이미지를 다 받은 뒤 인쇄하며(상한 option.timeout, 기본 3000ms), 인쇄가 끝나면 iframe 을 스스로 치운다 예) moca.$g.printHtml(\'<!doctype html><html>…</html>\')' },
				viewerTypeForFile: { sig: 'viewerTypeForFile(name)', desc: '파일명(또는 URL)의 확장자로 담당 뷰어의 data-m-type 을 찾는다 — pdf/이미지/텍스트·XML/워드·엑셀·PPT·한글/zip 전부. **확장자만으로 바이너리가 확실한 것(exe·mp4·jar·구형 doc/ppt 등)만 null** 이고, 그 밖의 확장자(소스·설정·전문·미지)는 전부 \'textviewer\' 로 위임한다 — 뷰어가 내용을 보고 바이너리면 내려받기로 전환하기 때문(2026-08-28). 프록시 URL(…?name=파일.pdf)처럼 확장자가 경로 끝이 아닐 수 있으므로 파일명을 우선 준다 예) moca.$g.viewerTypeForFile(\'보고서.hwpx\') → \'hwpviewer\'' },
				fileIconSrc: { sig: 'fileIconSrc(name)', desc: '파일명(또는 URL)에 맞는 **형식 아이콘 경로**를 돌려준다 — 첨부목록(fileupload)·압축 트리(zipviewer)가 같이 쓰는 그림이라 어디서 보든 같은 아이콘이다. 형식군 분류는 viewerTypeForFile 을 그대로 따르므로 새 확장자를 뷰어에 보태면 아이콘도 따라온다(분류를 두 곳에 두지 않는다). 그림은 앱 아이콘 16종(pdf·이미지·텍스트·XML·HTML·엑셀·워드·PPT·한글·압축·실행설치·영상음성·폰트·디자인이미지·도면DB·미분류). 구형 .doc·.ppt 나 실행·영상처럼 **미리보기는 못 해도 무슨 파일인지는 아는** 확장자는 아이콘 전용 표가 따로 답한다 — 아이콘이 답할 질문은 "열 수 있나"가 아니라 "무슨 파일인가"이기 때문 예) moca.$g.fileIconSrc(\'보고서.xlsx\') → \'<mocaHome>/images/icon_file_excel.png\'' },
				openFileViewer: { sig: 'openFileViewer({url, name[, width, height, target]})', desc: '파일을 **확장자에 맞는 뷰어**로 연다(첨부·게시판 등 파일 목록 공용) — 화면마다 "확장자 보고 뷰어 고르기"를 재작성하지 않는다. 기본은 레이어 모달이고, **target**(Element 또는 id)을 주면 모달 대신 **화면 속 그 영역**에 연다(목록 옆 미리보기 패널 — 이전 뷰어는 destroy 후 교체, 높이는 영역이 책임지므로 레이아웃 칸에 둘 것). url 은 same-origin(외부 파일은 서버 프록시 경유), name 은 확장자 판별·제목·내려받기 파일명(뷰어에 data-m-name 으로 전달). 텍스트성·미지 확장자는 텍스트 뷰어로 열리며 내용이 바이너리면 뷰어가 내려받기로 전환한다. **false 반환은 확장자만으로 바이너리가 확실한 파일(exe·mp4 등)·url 없음·target 미발견뿐** — 그때만 호출한 화면이 내려받기 등으로 폴백한다 예) moca.$g.openFileViewer({url:_url, name:row.FILE_NAME, target:\'pnl_preview\'})' },
				downloadName: { sig: 'downloadName(url[, name][, def])', desc: '**내려받기 파일명**을 정한다 — 뷰어·목록이 같은 규칙을 쓴다. 경로 마지막 조각을 그대로 쓰면 서버 프록시 URL 에서 이름이 뭉개진다(첨부를 뷰어로 열어 내려받으니 "googleFileRaw.do" 로 저장돼 확장자가 사라졌다 — 2026-09-18). 순서는 ① 화면이 준 이름(data-m-name — openFileViewer 가 자동 전달) ② URL 의 name 쿼리 ③ 경로 마지막 조각(파일처럼 생겼을 때만 — .do·.jsp 같은 엔드포인트는 이름이 아니다) ④ def 예) moca.$g.downloadName(url, row.FILE_NAME, "document.pdf")' },
				downloadFile: { sig: 'downloadFile(url[, name][, def])', desc: '파일을 **내려받는다** — a[download] 한 벌을 엔진이 한 곳에서 만든다(뷰어 7종 공용). 파일명은 downloadName 규칙을 따른다. url 이 없으면 아무것도 하지 않고 false 를 반환한다. ★ 다른 출처(cross-origin) 파일은 브라우저가 download 이름을 무시하므로 서버 프록시로 same-origin 을 만들어 준다 예) moca.$g.downloadFile(_url, row.FILE_NAME)' },
				printUrl: { sig: 'printUrl(url[, option])', desc: '**파일 원본을 그대로 인쇄**한다(PDF 등) — 화면에 다시 그린 것이 아니라 원본이 나가므로 글자가 글자로 인쇄된다. printHtml 과 같이 숨은 iframe 을 쓴다. 같은 출처(same-origin) 파일만 가능하며, 다른 출처라 iframe 안을 만질 수 없으면 **새 탭으로 열어** 사람이 인쇄하게 넘긴다(조용히 실패하지 않는다) 예) moca.$g.printUrl(\'/files/계약서.pdf\')' },
				attachDragScrollbar: { sig: 'attachDragScrollbar(scrollEl)', desc: '스크롤 영역에 **잡고 끌 수 있는 두꺼운 막대**를 붙인다(뷰어 공용). 폰의 기본 스크롤바는 얇은 오버레이라 손으로 잡을 수 없고 CSS 로 두껍게 만드는 것도 모바일에서 무시될 수 있어, 엔진이 자기 막대를 그려 어느 기기에서나 같게 동작시킨다 — 막대를 끌거나 빈 곳을 눌러 그 위치로 바로 간다. 스크롤 요소의 **부모**에 얹으므로 부모가 position:relative 여야 한다. 반환값의 sync() 로 갱신, destroy() 로 제거하며 같은 요소에 두 번 붙지 않는다 예) moca.$g.attachDragScrollbar(bodyEl)' },
				isNumeric: { sig: 'isNumeric(v)', desc: '숫자 여부' },
				isTrue: { sig: 'isTrue(v)', desc: 'true 또는 "true" 여부' },
				getNumber: { sig: 'getNumber(v)', desc: 'string → 숫자 변환(숫자가 아니면 0 반환)' },
				toTwoChar: { sig: 'toTwoChar(v)', desc: '1자리 숫자 앞에 0 붙여 2자리로' },
				sortObject: { sig: 'sortObject(o)', desc: 'object 를 키 이름으로 정렬하여 반환' },
				shuffleRandom: { sig: 'shuffleRandom(n)', desc: '난수 생성' },
				now: { sig: 'now([d])', desc: '현재(또는 지정 Date)를 yyyyMMddHHmmss+ms+요일 숫자 문자열로 — 유일 id 생성 등에 사용' },
				getType: { sig: 'getType(el)', desc: '엘리먼트의 data-m-type 값 반환' },
				getTypeObj: { sig: 'getTypeObj(el)', desc: 'data-m-type 을 가진 가장 가까운 상위 엘리먼트 반환' },
				getAttrObj: { sig: 'getAttrObj(el, attr)', desc: '속성값(JSON 문자열)을 파싱해 객체로 반환' },

				/* ── DOM · 이벤트 ── */
				stopEvent: { sig: 'stopEvent(evt)', desc: '이벤트 전파/기본동작 중단' },
				offset: { sig: 'offset(el)', desc: '문서 기준 좌표({top,left}) 조회' },
				getSize: { sig: 'getSize(el)', desc: '크기({width,height}) 조회' },
				fadeTo: { sig: 'fadeTo(el, duration, opacity)', desc: 'jQuery .fadeTo 대체 — opacity 전이' },
				param: { sig: 'param(obj)', desc: '객체 → URL 쿼리스트링(jQuery $.param 호환 직렬화)' },
			},
		},

		/* $g.date — 날짜 유틸 네임스페이스 (전역 접근: moca.$g.date, 구현 js/date.js 의 dateLib).
		 * date.js 는 화면 스크립트에 '$g.date' 가 보이면 자동 로드된다(index.html 에 <script> 불필요).
		 *
		 * ★ 두 가지만 알면 된다.
		 *   ① 시각은 언제나 **서버(WAS) 기준**이다 — getToday() 는 브라우저 PC 시계가 아니다.
		 *      PC 시계는 사용자가 바꿀 수 있어(몇 분 틀어진 PC 가 흔하다) 등록일시·마감판정을 조용히 틀리게 만든다.
		 *      엔진이 화면 로드 때 시차를 1회 받아 두므로 조회는 통신이 없다(서버가 죽으면 PC 시계로 폴백).
		 *   ② 값은 어디서나 **숫자 문자열** — yyyyMMdd(일자) · yyyyMM(연월) · yyyyMMddHHmmss(일시).
		 *      Date 를 주고받지 않는다(그리드·폼 값과 DB 컬럼이 전부 이 문자열이라 변환 왕복이 없어야 한다).
		 *
		 * 표시 형식은 한 곳에서 정한다 — getToday(pattern) / format(value, pattern).
		 * 내부 배관은 싣지 않는다(공개 API 만): _offset/_syncing/_failAt · _now · _parts · _DOW_KO. */
		/* $g.dec — 정밀 10진 연산 (전역 접근: moca.$g.dec).
		 * 자바스크립트 숫자는 2진 부동소수점이라 0.1 + 0.2 가 0.30000000000000004 가 된다.
		 * 이 오차는 **에러를 내지 않아** 합계가 1원 틀린 채로 저장된다 — 금액·수량·세액은 여기로 계산한다.
		 * 값은 문자열로 주고받는다(입력은 숫자·문자열·콤마 포함 문자열 모두 가능). */
		'$g.dec': {
			file:   'js/decimal.js',
			object: 'decLib',

			methods: {
				add: { sig: 'add(...values)', desc: '더하기 — 인자를 몇 개든 받는다(중첩 호출을 줄이려는 의도). 결과는 문자열 예) moca.$g.dec.add(0.1, 0.2)   // \'0.3\' — 일반 연산은 0.30000000000000004' },
				sub: { sig: 'sub(a, b)', desc: '빼기(a − b) 예) moca.$g.dec.sub(0.3, 0.1)   // \'0.2\'' },
				mul: { sig: 'mul(...values)', desc: '곱하기 — 인자를 몇 개든 받는다. 자릿수는 각 값의 자릿수 합이라 오차가 없다 예) moca.$g.dec.mul(1234.56, 3)   // \'3703.68\' — 일반 연산은 3703.6800000000003' },
				div: { sig: 'div(a, b[, scale=10][, mode=\'half-up\'])', desc: '나누기 — 나눗셈만은 끊을 자릿수를 정해야 답이 정해진다(1/3 은 끝나지 않는다). b 가 0 이면 오류를 던진다 예) moca.$g.dec.div(1, 3, 4)   // \'0.3333\' · div(총액, 인원, 0, \'down\')   // 1원 단위 절사' },
				sum: { sig: 'sum(list[, key])', desc: '배열 합계 — 값 배열, 또는 객체 배열 + 필드명. 빈 값(null/undefined/\'\')은 건너뛴다 예) moca.$g.dec.sum([0.1, 0.2, 0.3])   // \'0.6\' · sum($p.get(\'grd_list\').getData(), \'AMT\')' },
				round: { sig: 'round(value[, scale=0][, mode=\'half-up\'])', desc: '반올림 — 자릿수의 끝 0 을 남긴다(금액 표시에 그대로 쓸 수 있게) 예) moca.$g.dec.round(1.005, 2)   // \'1.01\' (toFixed 는 \'1.00\' 이 된다) · round(1.1, 2)   // \'1.10\' · round(부가세, 0, \'floor\')   // 원 단위 내림' },
				cmp: { sig: 'cmp(a, b)', desc: '비교 — a 가 작으면 -1, 같으면 0, 크면 1 예) moca.$g.dec.cmp(0.1 + 0.2, 0.3)   // 1 — 일반 연산 결과는 0.3 보다 크다' },
				eq: { sig: 'eq(a, b)', desc: '같은가 — === 대신 쓴다. 자릿수가 달라도 값이 같으면 true 예) moca.$g.dec.eq(\'10.00\', \'10\')   // true' },
				toNumber: { sig: 'toNumber(value)', desc: '숫자로 — **표시·차트 등 마지막 단계에서만** 쓴다. 여기서부터는 다시 부동소수점이라 이 값을 계산에 넣으면 오차가 되돌아온다 예) moca.$g.dec.toNumber(\'0.3\')   // 0.3' },
			},
		},
		'$g.date': {
			file:   'js/date.js',
			object: 'dateLib',        // 실제 오브젝트 리터럴 이름(정합성 검사기가 이 이름으로 구현을 찾는다)

			methods: {

				/* ── 오늘·지금 / 표시 형식 (여기 둘이 날짜 API 의 입구다) ── */
				getToday: { sig: 'getToday([pattern])', desc: '★ 오늘(지금) — 서버시간 기준. pattern 을 주면 시각까지 뽑는다: getToday()=\'20260731\' · getToday(\'yyyy/MM/dd\')=\'2026/07/31\' · getToday(\'yyyyMMddHHmmss\')=현재일시 · getToday(\'HH:mm:ss\')=현재시각 예) var regDt = moca.$g.date.getToday(\'yyyyMMddHHmmss\')' },
				format: { sig: 'format(value[, pattern])', desc: '값(yyyyMMdd 등 숫자문자열 또는 Date)을 표시 형식으로. 토큰: yyyy·yy·MM·M·dd·d·HH·mm·ss·E(금)·EEEE(금요일). 토큰이 없으면 그 문자열을 구분자로 본다(\'-\' → 2026-07-31) 예) moca.$g.date.format(\'20260731\', \'yyyy년 M월 d일 (E)\')   // \'2026년 7월 31일 (금)\'' },
				ready: { sig: 'ready([force])', desc: '서버시간 동기화 완료를 기다린다(Promise). 엔진이 화면 로드에 걸어 두므로 화면이 부를 일은 거의 없다 — 저장 직전처럼 반드시 서버시각이어야 하는 지점에서만. 서버시각은 백엔드 API 가 아니라 ★HTTP Date 응답 헤더로 받는다(같은 출처 HEAD 1회) — 그래서 해상도는 초 단위이고 표시 시간대는 브라우저 것이다. 2초 타임아웃·실패 시 null(이후 PC 시계 폴백) 예) await moca.$g.date.ready()' },

				/* ── 가감 ── */
				addDay: { sig: 'addDay(ymd, n)', desc: '일 가감 → yyyyMMdd (n 음수 가능) 예) moca.$g.date.addDay(\'20260731\', -7)   // \'20260724\'' },
				addMonth: { sig: 'addMonth(ymd, n)', desc: '월 가감 → yyyyMMdd. 말일을 넘기면 그 달 말일로 맞춘다 예) moca.$g.date.addMonth(\'20260131\', 1)   // \'20260228\'' },
				addYm: { sig: 'addYm(ym, n)', desc: '연월 가감 → yyyyMM 예) moca.$g.date.addYm(\'202601\', -1)   // \'202512\'' },

				/* ── 기간 ── */
				diffDays: { sig: 'diffDays(fromYmd, toYmd)', desc: '두 일자의 차이(일수). ※ 앞뒤 비교는 함수가 필요 없다 — 같은 자릿수 숫자문자열이라 from > to 로 그냥 비교된다 예) moca.$g.date.diffDays(\'20260701\', \'20260731\')   // 30' },
				diffMonths: { sig: 'diffMonths(fromYm, toYm)', desc: '두 연월 사이 개월 수(양끝 포함, from>to 면 0) 예) moca.$g.date.diffMonths(\'202601\', \'202603\')   // 3' },

				/* ── 경계일 (월 · 주 · 분기 · 연) ── */
				getFirstDayOfMonth: { sig: 'getFirstDayOfMonth(ymd)', desc: '그 달 1일 → yyyyMMdd' },
				getLastDayOfMonth: { sig: 'getLastDayOfMonth(ymd)', desc: '그 달 말일 → yyyyMMdd 예) moca.$g.date.getLastDayOfMonth(\'20260201\')   // \'20260228\'' },
				getMonthDays: { sig: 'getMonthDays(ym)', desc: '그 달의 날 수(28~31) — 일자 문자열이 필요하면 getLastDayOfMonth' },
				getFirstDayOfYear: { sig: 'getFirstDayOfYear(ymd)', desc: '그 해 1월 1일 → yyyyMMdd' },
				getLastDayOfYear: { sig: 'getLastDayOfYear(ymd)', desc: '그 해 12월 31일 → yyyyMMdd' },
				getWeekTerm: { sig: 'getWeekTerm(ymd, isStart)', desc: '그 주의 일요일(isStart=true) 또는 토요일(false) → yyyyMMdd' },
				getQuarterTerm: { sig: 'getQuarterTerm(ymd)', desc: '그 분기의 시작·종료일 → { from, to } 예) moca.$g.date.getQuarterTerm(\'20260731\')   // {from:\'20260701\', to:\'20260930\'}' },

				/* ── 요일 · 달력 ── */
				getDow: { sig: 'getDow(ymd)', desc: '요일 번호(0=일 ~ 6=토). 요일 이름은 format 의 E/EEEE 토큰' },
				getMonthMatrix: { sig: 'getMonthMatrix(ym)', desc: '월간 달력 매트릭스 — 7열×6주 고정 42칸 [{ymd, dd, dow, inMonth, today}]. 첫 칸은 1일이 속한 주의 일요일(이웃달 포함)이라 월마다 높이가 일정하다. 렌더링은 화면 몫 예) var cells = moca.$g.date.getMonthMatrix(\'202607\')' },

				/* ── 달력 일자범위 (컴포넌트 공통 규약) ── */
				getDateRange: { sig: 'getDateRange(el)', desc: '그 달력 요소에 적용될 일자범위 → { min, max }. 엔진 기본(19720101~20401231) < mconfig.calendarDateRange < data-m-datemin/datemax' },
				inRange: { sig: 'inRange(value, min, max)', desc: '값이 범위 안인가 — yyyy/yyyyMM/yyyyMMdd 자릿수에 맞춰 min·max 를 잘라 비교(시각까지 있으면 날짜부만). 그 외 자릿수는 판정 보류(통과)' },

				/* ── 검증 · 보조 ── */
				isDate: { sig: 'isDate(ymd)', desc: '실재하는 날짜인가(윤년·말일 반영). 구분자(/-.)는 무시 예) moca.$g.date.isDate(\'20260231\')   // false' },
				isTime: { sig: 'isTime(hhmm)', desc: 'HHmm 4자리 시각 형식인가' },
				isLeapYear: { sig: 'isLeapYear(ymd)', desc: '윤년인가 (yyyy 또는 yyyyMMdd)' },
				pad2: { sig: 'pad2(v)', desc: '1자리 숫자 앞에 0 을 붙여 2자리로 — 날짜 문자열 조립의 기본 도구 예) moca.$g.date.pad2(7)   // \'07\'' },
				getLunar: { sig: 'getLunar(ymd)', desc: '양력 → 음력. {y:음력연, m:월(1~12), d:일, leap:윤달 여부} 반환(형식이 아니면 null). 값은 KST 기준이라 **한국 음력**이다 — 흔한 1900~2100 음력표는 중국 기준이라 합삭이 드는 날 판정이 달라 드물게 하루가 어긋난다(제사·생신에 쓰는 값이라 하루 오차는 오답). 표 대신 합삭·중기를 직접 계산하므로 연도 제한도 없다 예) moca.$g.date.getLunar(\'20260925\')   // {y:2026,m:8,d:15,leap:false} — 추석' },
				getSolar: { sig: 'getSolar({y,m,d,leap})', desc: '음력 → 양력 yyyyMMdd(그 달에 없는 날이면 null). 음력 생일·기일을 그 해 양력으로 바꿀 때 쓴다. leap 생략은 평달이며, 그 해에 해당 윤달이 없으면 같은 번호의 **평달**로 되돌린다(null 을 주면 화면마다 폴백을 다시 짜게 된다) 예) moca.$g.date.getSolar({ y:2026, m:8, d:15 })   // \'20260925\'' },
				formatLunar: { sig: 'formatLunar(ymd[, pattern])', desc: '양력을 음력 표기 문자열로 — 달력 칸·목록에 바로 넣는 용도. 토큰 yyyy·MM·M·dd·d·L(윤달이면 \'윤\', 아니면 빈칸), pattern 생략 시 \'LM.d\' 예) moca.$g.date.formatLunar(\'20260925\')   // \'8.15\' · formatLunar(\'20250725\')   // \'윤6.1\' · formatLunar(\'20260925\', \'음력 yyyy-MM-dd\')   // \'음력 2026-08-15\'' },
			},
		},
		/* $t — Ajax 통신 싱글톤 (전역 접근: moca.$t — 구 tran, 2026-07-16 개명·프로젝트 tran 은 위임 wrapper).
		 * 화면 스크립트의 tran.exe/insert/update/delete 호출에는
		 * 로더가 스코프 객체를 1번째 인자로 자동 주입한다(화면은 옵션 하나만 넘기면 된다).
		 * 내부 배관 제외: setFooterFromRes, _progress* 계열, progressDelay(설정값). */
		$t: {
			file: 'js/moca.js',

			methods: {

				/* ── 통신 ── */
				exe: { sig: 'exe(options)', desc: '공통 조회/저장 — Promise 반환. options: {url, data, callback, progress:false, footer:false, progressMsg, timeout, validate:false, confirm} ★ **저장 확인창은 confirm 옵션으로** — confirm:\'변경된 내용을 저장하시겠습니까?\' 를 주면 필수값 검사를 통과한 **뒤에** 확인/취소를 묻고 확인이면 보낸다(취소면 {result:"CANCEL"}, 콜백 안 부름). moca.$g.confirm 으로 감싸 exe 를 부르면 확인 뒤에야 필수값에 막힌다 — page-lint 가 오류로 잡는다. ★ **저장 전 필수값 자동 검사** — data.list 가 그리드의 변경 행(getModifiedJSON)이면 그 그리드의 data-m-required 칸을 보낼 행(C/U)만 검사해, 비었으면 「OO은(는) 필수입력항목입니다」 알림 + 그 칸 포커스 후 보내지 않는다({result:"FAIL", validated:false} 로 끝나고 콜백은 불리지 않는다). 화면이 grid.validate() 를 따로 부르지 않아도 된다 — 끄려면 validate:false. ★ 응답 대기 상한은 기본 30초(moca.$t.timeout)이고 넘기면 안내 후 실패한다 — options.timeout 으로 건별 조정, 0 이면 무제한. ★ **options.silent=true — 상한 초과(timeout)여도 「서버 응답이 없습니다」 창을 띄우지 않는다(되풀이해 읽는 진행 상황 통신용 — Promise 는 그대로 거절되니 .catch 로 다음 읽기를 건다). options.cancel:true** 면 진행 창에 [취소] 버튼이 생긴다 — 누르면 통신을 끊고 {result:"CANCEL"} 로 끝난다(콜백은 부르지 않는다). 오래 걸리는 조회(생성·변환 등)를 잘못 눌렀을 때 화면이 막히지 않게 쓴다. 서버 쪽 일은 끊기지 않을 수 있어 저장에는 쓰지 않는다. ★ 실패 응답(4xx/5xx)이 {result:"FAIL", error:"문구"} 면 그 문구를 알림으로 띄우고 실패로 끝난다(콜백은 불리지 않는다 — 화면이 따로 알리지 않아도 된다) 예) await moca.$t.exe({ url:\'/common/select.do\', data:{ queryId:\'selectX\', body:{…} } })' },
				insert: { sig: 'insert(options)', desc: '단건 등록 — data.list 에 컬럼객체만 넘기면 _system.status:\'C\' 자동 + 성공알림 \'등록되었습니다.\'(successMsg 로 변경/생략) + (모바일)상세 자동닫기=목록 복귀' },
				update: { sig: 'update(options)', desc: '단건 수정 — _system.status:\'U\' + 기본 성공알림 \'수정되었습니다.\' + (모바일)상세 자동닫기=목록 복귀' },
				delete: { sig: 'delete(options)', desc: '단건 삭제 — _system.status:\'D\' + 기본 성공알림 \'삭제되었습니다.\' + (모바일)상세 자동닫기=목록 복귀' },
				upload: { sig: 'upload(options)', desc: '파일 업로드(키명 formData) — 대기 상한은 기본 무제한(moca.$t.uploadTimeout=0)이다. 업로드 시간은 파일 크기·회선에 비례하므로 고정 상한을 두면 큰 파일이 조용히 끊긴다. 끊을 이유가 분명하면 options.timeout 으로 건별 지정' },

				/* ── 응답 헬퍼 ── */
				getResList: { sig: 'getResList(res, queryIds[, status])', desc: '다중 조회 응답에서 목록 추출 — list 는 콤마구분 queryId명, status 로 행상태 필터(선택)' },
				getResOne: { sig: 'getResOne(res[, key])', desc: '단건 응답 추출 — key 생략 시 res.data1' },

				/* ── 프로그레스 · 푸터 ── */
				showProgress: { sig: 'showProgress([msg][, delay][, limit])', desc: '프로그레스 표시 — msg 생략 시 \'처리중입니다\', delay 생략=기본 지연/0=즉시. limit(ms)을 주면 경과시간을 「12.3초 / 30초」처럼 상한과 함께 보여준다 — 통신 함수가 자기 timeout 을 자동으로 넘기므로 화면이 직접 줄 일은 거의 없다' },
				setProgressMsg: { sig: 'setProgressMsg(msg)', desc: '프로그레스 메시지 변경(지연표시 대기중이면 표시 시점에 반영)' },
				hideProgress: { sig: 'hideProgress([force])', desc: '프로그레스 닫기 — force=true 면 진행건수와 무관하게 강제' },
				setFooterStatus: { sig: 'setFooterStatus(msg)', desc: '메인 푸터 우측 상태영역(#footerStatus)에 텍스트 표시' },
			},
		},

		/* MocaSwiper — Swiper(터치 스와이프·슬라이드) 래퍼 (전역 접근: MocaSwiper — moca.* 하위가 아닌 단독 전역).
		 * 써드파티 래퍼는 plugins/ 에 둔다(엔진 코어와 분리 — 컴포넌트형 래퍼 Ckeditor/Echart/ScheduleCalendar 는
		 * components 에 있고, 이것만 컴포넌트가 아닌 전역 유틸이라 여기 싣는다).
		 * 화면 스크립트에 'MocaSwiper' 식별자가 보이면 frame._vendorSrc 가 Swiper 번들 → 이 래퍼 순으로
		 * 자동 로드한다(<script src> 불필요). 달력 월 이동처럼 "이전/현재/다음"을 좌우로 끝없이 넘기는
		 * 화면 패턴용 — 스와이프가 필요하면 Swiper 를 직접 초기화하지 말고 이것부터 확인한다. */
		/* ViewGrid — 뷰어 전용 경량 그리드 (전역 접근: ViewGrid — 단독 전역, js/viewgrid.js).
		 * excelviewer 의 내부 부품이다(2026-08-28 — 업무용 grid.js 를 AnyView 단품에 싣지 않기 위한 분리).
		 * 읽기 전용 표시·정렬(원본값 기준)·필터(고유값 체크)·표시함수만 가진다 — 편집·행상태·셀타입·페이징 없음.
		 * ★ 업무 화면의 표는 grid(data-m-type="grid")를 쓴다 — 이것은 뷰어가 데이터를 "보여줄" 때만 쓴다. */
		ViewGrid: {
			file: 'js/viewgrid.js',

			methods: {
				constructor: { sig: 'new ViewGrid(div)', desc: 'div 의 자식 div[data-m-col] 들이 컬럼 선언(data-m-col/-label/-width/-sortable/-filterable/-displayfunction + class tal·tar) — 인라인 핸들러가 없어 scopeId 불필요 예) var g = new ViewGrid(div); g.drawGrid(rows)' },
				drawGrid: { sig: 'drawGrid(rows)', desc: '행 배열을 그린다 — rows 는 {컬럼id: 정렬용 원본값, "컬럼id__d": 표시문자열} 규약(excelviewer §77-3 과 동일). 정렬·필터 상태는 초기화된다' },
				redrawGrid: { sig: 'redrawGrid()', desc: '현재 정렬·필터 상태를 유지한 재렌더(칸 크기 변화 대응)' },
				list: { sig: '.list', desc: 'drawGrid 로 받은 원본 배열 — displayfunction 브리지가 realIndex 로 읽는다' },
				destroy: { sig: 'destroy()', desc: '문서 리스너 해제 + DOM 비움' },
			},
		},

		MocaSwiper: {
			file: 'plugins/swiper.js',

			methods: {
				loop: { sig: 'loop(el, opt)', desc: '슬라이드 3장 무한 좌우 스와이퍼 생성 — el 은 .swiper-wrapper > .swiper-slide 3장을 품은 컨테이너. opt: { autoHeight(가운데 슬라이드 높이 반영), onShift(dir — 이동 확정 시 +1/-1), renderSlide(slideEl, offset — 슬라이드 채우기, offset -1|0|+1) }. 반환 핸들: next()/prev()(버튼 이동 — 스와이프와 동일 경로) · refresh()(3장 재렌더+높이 재측정) · destroy() · swiper(원본 인스턴스). ⚠ 슬라이드 DOM 재렌더는 반드시 renderSlide 호출 시점에만 — onShift 안에서 직접 그리면 진행 중 전환이 끊긴다 예) var _cal = MocaSwiper.loop($p.get(\'wpCalSwiper\'), { autoHeight:true, onShift:function(pDir){…}, renderSlide:function(pEl,pOff){…} })' },
			},
		},
	},

	/* ══════════════════════════════════════════════════════════════════════
	   scope — 화면 스코프 $p (frame.load 가 화면마다 1개씩 생성; 구현: js/moca.js frame.load)
	   화면 스크립트의 모든 함수·변수는 $p 하위에 붙인다($p.fn_search = function(){…}).
	   ══════════════════════════════════════════════════════════════════════ */
	scope: {
		file: 'js/moca.js',
		global: '$p',

		properties: {
			frame: { prop: 'frame', desc: '이 화면의 frame 엘리먼트. frame 엘리먼트에서 그 화면의 스코프를 얻을 때는 getScope() 를 쓴다(예: $p.getParent().getScope())' },
			parameter: { prop: 'parameter', desc: '이 화면을 열 때 넘어온 파라미터 원본(없으면 undefined). 읽을 때는 getParameter() 를 쓴다' },
			scopeId: { prop: 'scopeId', desc: '이 스코프의 전역 식별자(예: \'m$3\') — mocaTop[scopeId](같은 오리진 최상위 창, 보통 top) 로 접근 가능' },
			scopePath: { prop: 'scopePath', desc: '부모부터의 스코프 경로 문자열' },
			ispageloaded: { prop: 'ispageloaded', desc: '화면 로드(onpageload) 완료 여부 — onpageload 를 정의하지 않은 화면도 로드 완료 시 true' },
		},

		methods: {
			get: { sig: 'get(id)', desc: '이 화면 안에서 id 로 컴포넌트 인스턴스(없으면 엘리먼트) 반환. 중복 id 는 콘솔 경고 예) $p.get(\'grd_main\').drawGrid(list)' },
			findAllAttr: { sig: 'findAllAttr(attr, value[, idx])', desc: '이 화면 안에서 속성=값 인 엘리먼트들 반환(idx 지정 시 그 하나) 예) $p.findAllAttr(\'data-m-mobileview\', \'pop\')' },
			findAll: { sig: 'findAll(selector)', desc: '이 화면 안에서 CSS 셀렉터로 검색' },
			getParent: { sig: 'getParent()', desc: `부모 화면의 frame 엘리먼트를 돌려준다(최상위 화면이면 null). 부모 화면의 컴포넌트나 함수를 쓰려면 여기에 getScope() 를 이어 붙인다 — 엘리먼트의 내부 속성(.scope 등)을 직접 읽지 않는다 예) // 부모 화면의 컴포넌트 값 읽기
var _pct = $p.getParent().getScope().get('ipt_percent').getValue();

// 부모 화면의 함수 호출
$p.getParent().getScope().fn_search();

// 부모 화면 자체를 새로고침
frame.reload($p.getParent());` },
			getParameter: { sig: 'getParameter()', desc: `이 화면을 열 때 넘어온 값을 돌려준다(없으면 빈 객체 {}). 탭으로 열렸든 팝업으로 열렸든 받는 방법은 같아서, 화면은 자기가 어떻게 열렸는지 몰라도 된다 — 탭 openTab(url, param) · 팝업 $p.openPop({data:…}) · frame.load 3번째 인자가 모두 이 자리로 들어온다. 값이 없어도 {} 라서 "파라미터가 있는지" 판정에는 쓰지 말고(항상 참) 개별 키의 값으로 판정한다 예) $p.onpageload = function() {
    var _init = $p.getParameter();                       // 예) { menuParam: '게시' }
    $p.get('ipt_schKeyword').setValue(_init.menuParam || '');
    $p.fn_search();
};` },
			openPop: { sig: 'openPop(option)', desc: `레이어 팝업을 연다. url(필수) · title · titleIcon(제목 앞 아이콘 주소 — 파일 팝업은 moca.$g.fileIconSrc(name) 를 넘기면 형식 아이콘이 붙고 제목 앞 색막대는 감춰진다) · width · height · modal("true"/"false") · data · callback · closeBtn(헤더 우상단 ✕, 기본 표시 — false 면 안 그린다) · maxBtn(헤더 □ 최대화 — 누르거나 헤더를 더블클릭하면 창 가득 ↔ 원래 크기, 기본 표시 — false 면 안 그린다) 을 옵션으로 받는다. ★ 팝업 화면 몸통에 내용 있는 .panel_hint 가 있으면 엔진이 머리줄에 ⓘ 도움말 단추를 달고 그 설명은 몸통에서 숨긴다 — 누르면 「도움말」 팝업에 설명이 보인다(설명글은 화면에 늘어놓지 않는 MOCA 표준, 2026-10-19). data 에 담아 보낸 값은 팝업 화면이 $p.getParameter() 로 꺼내 쓰고, 팝업이 $p.close(결과) 로 닫으면 callback(결과) 이 호출된다. 높이는 보통 지정하지 않고 팝업 페이지가 data-m-height 로 정한다 예) $p.openPop({
    url:    '/system/demo/ui/page/POP_MENUSEARCH.html',
    title:  '메뉴 검색',
    width:  '640px',
    data:   { menuParam: '게시' },          // 팝업이 $p.getParameter() 로 받는다
    callback: function(row) {               // 팝업이 $p.close(row) 로 닫았을 때
        $p.get('ipt_menuNm').setValue(row.MENU_NM);
    }
});` },
			openWin: { sig: 'openWin(option)', desc: `브라우저 창 팝업(window.open)을 연다 — 레이어 팝업(openPop)의 새 창 버전이라 옵션·규약이 같다(팝업 페이지는 한 벌만 두고 여는 쪽만 바꾼다). url(필수) · title · width/height(숫자 px, 기본 1024×700) · data · callback · name(같은 이름이면 그 창을 재사용) · shell(창 셸 주소 — 기본은 지금 프로젝트의 winpop.html. 다른 프로젝트의 화면을 열 때만 그 프로젝트 셸을 준다: 셸이 그 프로젝트의 CSS·업무 공통을 싣는다). 새 창에서도 $p.getParameter() / $p.close(결과) 가 그대로 동작하고, 창을 X 로 닫으면 취소다. 브라우저가 팝업을 차단하면 안내 후 null 을 반환한다. 새 창은 듀얼 모니터·나란히 보기처럼 원래 화면을 막으면 안 될 때 쓰고, 그 외에는 레이어가 낫다 예) $p.openWin({
    url:    '/system/demo/ui/page/POP_ITEMSEARCH.html',
    title:  '품목 검색',
    width:  760, height: 560,
    data:   { keyword: '마우스' },
    callback: function(row) { $p.get('ipt_itemNm').setValue(row.ITEM_NM); }
});` },
			close: { sig: 'close([결과])', desc: `이 화면을 닫는다. 팝업이면 팝업이 닫히고(레이어·새 창 모두) 탭으로 연 화면이면 탭이 닫히므로, 화면 쪽에서 셋을 구분할 필요가 없다. 값을 넘기면 "확정"이라 이 화면을 연 쪽의 callback 이 그 값과 함께 호출되고, 그냥 close() 로 닫으면 "취소"라 callback 이 호출되지 않는다. 저장만 하고 닫는 팝업처럼 돌려줄 데이터는 없지만 처리됐다는 사실은 알려야 한다면 close(true) 로 아무 값이나 넘기면 된다 예) $p.close(_row);    // 확정 — 연 쪽 callback(_row) 호출
$p.close();        // 취소 — callback 호출 안 함
$p.close(true);    // 돌려줄 값은 없지만 "처리됐다"고 알릴 때` },
			code: { sig: 'code(config[, callback])', desc: `공통 코드 바인더 — 콤보/서치콤보/그리드셀에 코드 데이터를 선언형으로 세팅(대상 검색이 이 화면으로 한정). config 는 { 컴포넌트id 또는 "그리드id.셀id": 옵션 }. 옵션은 두 모양뿐이다 — 공통코드 그룹 { code:'GROUP_CD' } 또는 업무 쿼리 { queryId:'selectXxxCombo', body:{…} }(행의 필드는 cd/nm, 다르면 cdField/nmField). 여기에 allOption·selectedValue 를 더할 수 있다. ★ 이 밖의 키(table·column·codeId 등)는 엔진이 오류 없이 무시해 콤보가 빈 채로 뜬다 — 쓰지 않는다. 호출은 화면 스크립트(첫 <script>)의 onpageload 안에서 한다 예) $p.code({
    'cmb_useYn':    { code: 'USE_YN' },
    'cmb_category': { queryId: 'selectSAM0001CategoryCombo', allOption: { value: '', label: '전체' } }
});`,
				/* 엔진 code() 가 실제로 읽는 옵션 키 — page-lint 가 이 목록으로 없는 키를 막는다(검사기에 베끼지 않는다) */
				options: {
					code: '공통코드 그룹 id — 공통코드 표에서 그 그룹의 코드를 조회한다. 행은 cd/nm 으로 정규화된다',
					queryId: '업무 쿼리 id — 그 쿼리를 조회해 목록으로 쓴다. 쿼리는 cd/nm 필드를 내거나 cdField/nmField 로 알린다',
					body: 'queryId 에 넘길 조회 조건(객체). 같은 queryId 를 여러 콤보가 쓰면 첫 body 만 쓴다',
					allOption: '맨 앞 옵션 { value, label } — 예) { value:\'\', label:\'전체\' }(Selectbox·그리드 셀. Combobox 는 쓰지 않는다)',
					selectedValue: '처음 선택해 둘 값',
					cdField: '행에서 코드로 쓸 필드명(기본 cd)',
					nmField: '행에서 이름으로 쓸 필드명(기본 nm)',
				} },
		},

		/** 화면이 정의하는 훅 — 스코프에 함수만 선언하면 엔진이 있으면 호출하고 없으면 넘어간다 */
		hooks: {
			onpageload: { sig: '$p.onpageload = function() { … }', desc: '화면 로드 완료 시 1회 호출. 조회 등 초기화를 여기서 한다' },
			onactivate: { sig: '$p.onactivate = function() { … }', desc: '이 화면이 보여질 때마다 호출 — 최초 로드 시 onpageload 직후 1회 + 탭(Tab/MDI)으로 다시 돌아올 때마다. 컨테이너(탭/팝업/일반 frame)를 구분하지 않아도 된다. 복귀 시 재조회·갱신을 여기서 한다' },
			ondeactivate: { sig: '$p.ondeactivate = function() { … }', desc: '이 화면이 가려질 때 호출 — 다른 탭으로 전환되거나 탭/화면이 닫힐 때. 타이머 정지 등 정리를 여기서 한다(같은 탭 재클릭은 미발화)' },
			onwidgetrefresh: { sig: '$p.onwidgetrefresh = function(ctx) { … }', desc: 'WGT source frame 선택 훅. 부모 Widget.refresh(id?) 호출 시 실행하며 ctx={id,cfg,cols,rows,widget}' },
			onwidgetresize: { sig: '$p.onwidgetresize = function(ctx) { … }', desc: 'WGT source frame 선택 훅. 카드/대시보드 크기 변경 시 실행. 직접 관리하는 차트 등이 있을 때 사용' },
			onwidgetdestroy: { sig: '$p.onwidgetdestroy = function() { … }', desc: 'WGT source frame 선택 훅. 위젯 제거 전 실행하며 타이머·document 이벤트·외부 인스턴스를 정리' },
		},
	},

	/* ══════════════════════════════════════════════════════════════════════
	   patterns — 화면 유형 색인 (설계서 말 → 무엇으로 짜나)
	   ══════════════════════════════════════════════════════════════════════
	 * 설계서는 컴포넌트가 아니라 **화면 유형**으로 말한다(「목록+상세」「엑셀처럼 입력」). 그 말은 단어 하나로
	 * 컴포넌트에 매핑되지 않아 aka 로도 못 메운다 — 그래서 유형 → 구성의 색인을 둔다.
	 * ★ 색인이지 규칙이 아니다: 만드는 법의 원본은 moca-rules.md 다. 여기에는 무엇을 쓰는지(comps)와 한 줄 요지(use),
	 *   그 규칙이 있는 절(rule)만 적는다 — 규칙 본문을 옮겨 적으면 갈라진다(CLAUDE.md §0).
	 * 필드: title · aka(설계서 말) · use(요지) · comps(components 의 키 — catalog-check [12] 가 실제 있는지 본다)
	 *       · rule(moca_rules 절) · template(복사해 시작할 파일, 있으면) · none(true = 엔진에 없다 — 프로젝트 CSS 로 만든다)
	 */
	patterns: {
		list: {
			title: '조회 목록', aka: ['조회화면', '목록화면', '검색목록', '리스트화면', '조회후목록', 'search list'],
			use: '루트 vfit:fit:auto — 조회조건 폼(data-m-variant="search") + 그리드. 저장이 없으면 그리드 툴바에 addrow/delrow 를 넣지 않는다(편집 컬럼이 자동으로 안 붙는다)',
			comps: ['Layout', 'Form', 'Grid'], rule: '§3, §4, §4-1', template: 'ui/templates/LIST.html',
		},
		listDetail: {
			title: '목록 + 상세 (단건, 마스터-디테일)', aka: ['목록상세', '마스터디테일', 'master-detail', '상세보기', '게시판', '등록수정삭제', 'crud', '첨부있는상세'],
			use: '그리드 + 상세 폼(data-m-variant="form" data-m-refgrid="그리드id", 필드마다 data-m-ref) + buttonGroup(data-m-form). 행 클릭으로 폼을 채우거나 버튼을 숨기는 코드를 화면에 쓰지 않는다. 상세에 첨부·에디터 본문·하위 목록이 있으면 단건 — 템플릿은 다건 저장(툴바 행추가·getModifiedJSON)으로 짜여 있으니 단건이면 §4-2 표대로 바꾼다',
			comps: ['Layout', 'Grid', 'Form', 'ButtonGroup'], rule: '§4-1, §4-2', template: 'ui/templates/LIST_DETAIL.html',
		},
		batchEdit: {
			title: '그리드 일괄 편집 (다건)', aka: ['일괄편집', '일괄저장', '엑셀처럼입력', '그리드편집', '행추가', '코드관리', '배치편집', 'inline edit'],
			use: '그리드 툴바 addrow/delrow + 고칠 컬럼 data-m-readonly="false", 저장은 grd.getModifiedJSON() 한 번으로 C/U/D. 그리드 컬럼이 곧 데이터일 때(코드·메뉴)',
			comps: ['Grid'], rule: '§4-2', template: 'ui/templates/LIST.html',
		},
		viewOnly: {
			title: '보기 전용 요약', aka: ['요약', '결과보기', '상세조회만', '조회전용', '현황표시', '보기화면', 'summary'],
			use: '보기 폼(data-m-variant="view") + td 안 output(data-m-ref) — setRowJSON 으로 채운다. 읽기전용 input 상자로 보이지 않는다',
			comps: ['Form', 'Output'], rule: '§4-2',
		},
		dashboard: {
			title: '대시보드·현황판', aka: ['대시보드', '현황판', 'kpi', '통계화면', '차트화면', '모니터링', 'dashboard'],
			use: 'widget 하나 — 카드 정의는 ui/page/WGT_*.html 로 나누고 화면은 load([{url,title}]) → draw() 만. 차트 한 장이면 echart 를 auto 칸에',
			comps: ['Widget', 'Echart'], rule: '§3',
		},
		popup: {
			title: '팝업 (검색·선택·확인)', aka: ['팝업', '선택팝업', '검색팝업', '모달', '레이어팝업', 'popup', 'modal'],
			use: '여는 쪽 $p.openPop({url,title,width,data,callback}) · 팝업 안 $p.getParameter() · 닫기 $p.close(결과)/$p.close(). 내용 길이가 들쭉날쭉하면 data-m-height 를 주지 않고 레이아웃에 auto 를 쓰지 않는다. 닫기는 푸터 한 곳',
			comps: ['Layout', 'Grid', 'Form', 'InputPop'], rule: '§6-8',
		},
		mobileDetail: {
			title: '모바일에서 상세가 목록을 덮기', aka: ['모바일', '폰', '반응형', '좁은화면', '모바일상세', 'mobile', 'responsive'],
			use: '상세 칸에 data-m-mobileview="pop" — 폭 판정(≤768px·좁은 패널)과 오버레이·신규 FAB 는 엔진이 한다. 화면이 폭을 재거나 matchMedia 를 부르지 않는다',
			comps: ['Layout', 'ButtonGroup', 'FloatingButton'], rule: '§7',
		},
		logView: {
			title: '기록·로그 출력', aka: ['로그', '실행결과', '처리결과', '콘솔', '출력창', 'log'],
			use: '머리줄 있는 표면 grid. 머리줄 없는 평문이면 textarea class="log_view"(읽기전용 data-m-readonly="true"). 줄마다 종류를 색으로 가르면 맨 div + 프로젝트 CSS class',
			comps: ['Grid', 'Textarea'], rule: '§3-1',
		},
		decoration: {
			title: '진행 단계·타임라인·배지·카드·진행 막대', aka: ['진행단계', '단계표시', '스텝', 'stepper', '타임라인', 'timeline', '배지', 'badge', '진행막대', 'progress', '카드목록'],
			use: '엔진에 없다 — 찾지 말고 프로젝트 CSS 에 class 로 만든다. grid·form 같은 비슷한 컴포넌트로 대신하지 않는다(모양도 동작도 달라진다). 줄이 데이터에 따라 늘면 화면 함수가 class 붙인 HTML 을 그린다',
			comps: [], rule: '§3-1, §6-7', none: true,
		},
	},

};
