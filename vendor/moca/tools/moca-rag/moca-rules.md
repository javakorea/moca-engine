# MOCA 화면 개발 핵심 규칙

MOCA 는 웹표준 기반 프론트엔드 UI/UX 프레임워크다(SPA). 화면은 HTML 에 `data-m-*`
속성으로 **선언**하고, 렌더링과 제어는 엔진이 담당한다. 프론트엔드만 담당하므로
백엔드 언어·환경에 종속되지 않는다.

이 문서는 MOCA 화면을 코딩하는 개발자·AI 코딩 도구가 지켜야 할 핵심 계약이다.
아래 규칙의 공통점: **어기면 에러가 나는 게 아니라 조용히 잘못 동작한다.**

## 0. 코드를 내기 전 스스로 확인할 네 가지

실제 검사에서 **가장 많이 틀린 순서**다. 아래 넷은 어겨도 에러가 안 나서 아무도 알려주지 않는다.

1. **동작을 가르는 값을 class 로 쓰지 않았는가.** 컴포넌트의 정체성 class(`moca_input`·`moca_selectbox`·`moca_grid` 등)는
   **엔진이 자동으로 붙인다 — 화면이 적지 않는다.** 툴바·높이채우기·폼 변형 같은 스위치는 class 가 아니라 전용 속성
   (`data-m-toolbar`·`data-m-fill`·`data-m-variant`)으로 고른다. 속성은 page-lint 가 오타를 잡지만 class 는 틀려도 아무도 안 알려준다.
   화면이 `class` 에 적는 것은 프로젝트 유틸리티(`tar`·`fl`·`td_w30`·`btn_search`)와 컴포넌트가 아닌 맨 `div` 의 스타일 클래스뿐이다.
2. **쓴 `data-m-*` 속성이 명세에 있는가 — 이것은 저장할 때 `page-lint` 가 확인한다.** 그럴듯한 이름을
   지어내면 엔진이 그냥 무시한다 — 화면은 뜨는데 기능만 조용히 빠진다. 그래서 HTML 을 저장하면 `page-lint` 가
   자동으로 검사해 없는 속성·타입·타이틀바 누락을 오류로 돌려준다(가까운 이름을 제안한다).
   **속성을 하나씩 미리 검색하지 않는다** — 쓰고 저장하면 검사기가 대조한다. 오류가 온 이름만 `moca_component` 로
   확인하고 고쳐 다시 저장한다. 수동 검사: `node src/main/webapp/vendor/moca/tools/page-lint.js <파일|폴더>`.
3. **화면 함수를 `$p.` 아래에 붙였는가.** `function fn() {}` 로 전역에 두면 같은 화면이 두 번
   열렸을 때 서로를 덮어쓴다.

4. **입력칸을 폼 밖의 맨 `div` 줄에 두지 않았는가.** 라벨 + 입력 묶음은 그림에서 카드로 보여도 `form` → `data-m-row="tr"` → `data-m-cell="th|td"` 로 적는다(§3-2).
   화면 class(`…_row`·`…_th`·`…_td`)로 줄을 직접 짜면 화면은 뜨는데 textarea 가 칸을 못 채우고 라벨 폭·필수 표시가 빠진다. page-lint 가 저장을 거부한다.

## 1. 철칙 — 직접 구현하기 전에 검색한다 (검색은 구현을 대신할 것이 있나 볼 때만)

- 화면에 **로직이나 UI 를 직접 구현하려 할 때**(달력·차트·에디터·스와이프·날짜 계산·포맷·팝업 등)
  그 전에 `moca_find` 로 엔진에 이미 있는지 **한 번** 검색한다. 있으면 그것을 쓴다.
  같은 로직을 화면마다 재작성하면 수정도 화면 수만큼 반복된다.
- 카탈로그에는 컴포넌트·전역 API·플러그인 래퍼(에디터·차트·일정달력·스와이프)까지
  전부 실려 있다 — **검색 0건이면 엔진에 정말 없는 것**이다. 그때만 새로 만들되,
  재사용 가능성이 있는 로직은 화면이 아니라 공통 계층에 두는 것을 먼저 검토한다.
- **검색하지 않는 것**: 쓸 속성 하나하나(저장 때 page-lint 가 대조한다 — §0-2) · 장식(진행 막대·배지·아이콘·카드 —
  프로젝트 CSS class, §6-7) · 쓰지 않을 컴포넌트. 카탈로그를 훑어보는 검색은 화면을 한 줄도 앞당기지 않는다.
- 컴포넌트는 **쓰기로 정한 것만** `moca_component` 로 한 번 본다 — 메서드 호출 모양(sig)·값은 검사기가 다 못 잡으므로
  조회 결과를 근거로 쓴다. **추측하거나 다른 화면에서 복사하지 않는다** — 다른 화면은 기본값을 바꿔 놓았을 수
  있어, 복사하면 그 화면의 사정까지 딸려온다.

## 2. 화면 골격 (SPA 프레임 로드 화면)

**★ 새 업무 화면은 `/newpage <부모메뉴> "<화면명>" [list|detail]` 로 만든다.** 스크립트가 메뉴 ID·파일명(`{화면ID}.html` — 화면 ID = 최상위 그룹 접두어 + 메뉴 ID, 예 `SAM1110`)·메뉴 등록·매퍼 뼈대(`select{화면ID}List`·`select{화면ID}Period`)를 규칙대로 만들고
템플릿(`ui/templates/` 목록 `LIST.html` · 목록+상세 `LIST_DETAIL.html`)을 복사해 준다. 빈 파일에서 골격을 새로 쓰지 않고, 파일명·메뉴 ID·쿼리 id 를 바꾸지 않는다.
템플릿은 `ui/presets/` 의 프리셋(타이틀바·조회조건 폼·목록 그리드)을 조립해 둔 것이라 아래 골격이 이미 들어 있다 — 채우고 지울 뿐, 골격은 손대지 않는다.
**조회 기간 기본값: 템플릿의 `fn_initPeriod` 가 정한다** — 오늘 기준 1년으로 첫 조회를 하고, 그 첫 조회가 0건이면 `fn_fitPeriod` 가 매퍼 `select{화면ID}Period`(MIN_DT·MAX_DT, yyyyMMdd)로 실제 데이터가 있는 기간(최대 1년)을 다시 세팅해 한 번 더 조회한다. 기간 조건이 없는 화면은 그 블록과 Period 쿼리를 지운다.
**기간 값 읽기:** 기간 달력에 `data-m-ref="시작키,종료키"`(예 `REG_DATE_FROM,REG_DATE_TO`)를 달고 폼 `getRowJSON()` 으로 받는다 — 값은 숫자만(`yyyyMMdd`). 단독으로는 `getFrom()`·`getTo()`·`getValue()`(=`{from, to}`). 내부 input 을 DOM 으로 직접 읽지 않는다.

```html
<!DOCTYPE html>
<html lang="ko">
<head><meta charset="UTF-8"><title>[화면명]</title></head>
<script>
$p.onpageload = function () { /* 화면 로딩 완료 시 — 초기 조회 등 */ };
</script>
<body>

<!-- 데이터 선언(dataset·transaction)을 쓰면 여기, 루트 레이아웃 **밖**에 둔다 -->

<!-- 골격은 레이아웃 컴포넌트로 짠다. v=세로, h=가로, 숫자=비율, fit=내용 높이, auto=남는 높이.
     영역 하나 = 칸 하나(§3) — 타이틀 / 조회조건 / 본문을 루트의 칸으로 각각 나눈다 -->
<div data-m-type="layout" data-m-layout="vfit:fit:auto" data-m-layout-part="root">
    <!-- ★ 타이틀바(프리셋 titlebar) — 업무 화면 필수(제목·메뉴 경로·화면 설명·소스보기). 팝업(POP_*)·서브 프레임만 예외 -->
    <div data-m-layout-part="1" data-m-type="frame" id="frm_comTitle" data-m-src="/system/demo/ui/presets/COM_TITLE.html" data-m-label="[화면명]"></div>
    <div data-m-layout-part="2" data-m-type="form" data-m-variant="search" id="fom_search"> <!-- 조회조건 --> </div>
    <div data-m-layout-part="3" data-m-type="grid" id="grd_main"> <!-- 본문: 남는 높이를 다 쓴다(목록+상세면 이 칸을 h6:4 레이아웃으로) --> </div>
</div>

</body>
</html>
```

- `<body>` 에는 속성을 붙이지 않는다 — 엔진이 `$p.onpageload` 를 알아서 부른다.
- **화면 스크립트는 위의 `<script>` 하나뿐이다.** 엔진은 첫 `<script>` 에만 `$p` 를 이 화면에 묶는다 —
  `<body>` 안에 둘째 `<script>` 를 두면 그 안의 `$p` 가 정의되지 않아 블록째 실패한다(page-lint 가 저장을 거부한다).
- 타이틀바 `frm_comTitle` 이 없는 업무 화면은 page-lint 가 저장을 거부한다(moca-project.json 의 lint 규칙).

- **모든 함수·변수는 `$p` 하위에 붙인다** (`$p.fn_search = function () { … }`).
  SPA 구조에서 화면마다 스코프(`$p`)가 격리되어 있으며, 전역에 붙이면 화면 간 충돌한다.
- 컴포넌트 접근은 `$p.get('id')` — DOM 을 직접 뒤지지 않는다.
- **`<script src>` 태그를 넣지 않는다.** 엔진은 셸(index.html)이 이미 로드했고,
  써드파티 래퍼는 화면 스크립트에 식별자가 보이면 엔진이 자동 로드한다.
- 컴포넌트는 `<div data-m-type="…">` 로 선언한다. `<moca-*>` 같은 커스텀 태그는 없다.
- HTML `onclick` 도 `$p.fn_xxx()` 형태다. `window[id]`·`document.getElementById`·전역 함수 호출은 쓰지 않는다.
- **두 번 이상 쓰는 컴포넌트 핸들은 `onpageload` 안에서 한 번 담아 재사용한다** — `$p.grd = $p.get('grd_main')`.
  스크립트 최상단(로드 시점)에서 `$p.get()` 하면 컴포넌트가 아직 없어 null 이다. 한 번만 쓰는 필드는 캐싱하지 않는다.
- 화면 함수의 인자는 `p` 접두사(`pIdx`, `pRow`)로 지역변수와 구분한다.

## 2-1. 네이밍

- 화면 업무 함수는 `$p.fn_<동사camelCase>`(`fn_search`, `fn_save`). **`fn_` 은 화면 소스 전용 접두사**다 — 엔진·공통 코드에는
  `fn_` 함수를 만들지 않는다. 화면의 `fn_` 이 렌더링·범용 로직을 품기 시작하면 공통 API 로 옮길 때다.
- 파일명: 업무 화면은 `/newpage` 가 정한 화면 ID(§2), 공통 화면은 `COM_<이름>.html`(`ui/com/` 또는 `ui/presets/`), 팝업은 `POP_<이름>.html`.
- 컴포넌트 id 는 **타입 접두사 + 의미이름(camelCase)** 이다.

| 컴포넌트 | 접두사 | 컴포넌트 | 접두사 | 컴포넌트 | 접두사 |
|---|---|---|---|---|---|
| input | `ipt_` | selectbox | `cmb_` | combobox | `scb_` |
| radio | `rdo_` | checkbox | `cbx_` | checkboxGroup | `cbg_` |
| button | `btn_` | buttonGroup | `btg_` | toggle | `tog_` |
| grid | `grd_` | form | `fom_` | frame | `frm_` |
| inputCalendar | `ipc_` | inputMultiCalendar | `imc_` | calendar | `cal_` |
| textarea | `txa_` | ckeditor | `edt_` | echart | `cht_` |
| fileupload | `upd_` | inputPop | `ipp_` | tab | `tab_` |
| widget | `wdg_` | treeview | `trv_` | virtualTree | `vtr_` |
| scheduleCalendar | `scc_` | label | `lbl_` | dataset / transaction | `ds_` / `tx_` |

## 3. 레이아웃

- **모든 화면은 `<body>` 아래 첫 컴포넌트가 루트 레이아웃이다 — 예외 없음.** 업무 화면·팝업(`POP_*`)·대시보드·서브 프레임 모두. 그 앞에 올 수 있는 것은 데이터셋·트랜잭션 선언과 `<style>` 만이다. 검사기가 어기면 오류로 되돌린다.
- **★ 레이아웃 우선 — 영역 하나 = 칸 하나.** 화면은 루트 레이아웃으로 시작하고, 영역을 나눌 때는 언제나 레이아웃의 칸으로 나눈다.
  1. **칸에는 둘 중 하나만 둔다** — ① 컴포넌트 하나(`grid`·`form`·`frame`·`tab`·`echart`·`widget` …) ② 다시 레이아웃.
  2. **칸 안에 두 덩어리 이상을 놓아야 하면 그 칸을 레이아웃으로 만들어 토큰으로 나눈다**(`data-m-layout-part` 와 `data-m-layout` 을 같은 div 에).
     내용만큼인 영역(타이틀·조회조건·버튼줄)은 `fit`, 남은 높이를 채울 영역은 `auto`.
     예) 타이틀 / 조회조건 / 본문 → 루트 `vfit:fit:auto` · 본문이 목록+상세면 그 칸을 `h6:4` · 본문 3단이면 `h좌:중:우`(숫자는 설계서에서 잰다 — §3-1 1번. 정해진 값이 없다).
  3. 왜 — 레이아웃이 아닌 칸에 덩어리를 쌓으면 엔진이 높이를 나눌 기준이 없다. 레이아웃은 남은 높이를 채우므로(flex:1)
     그런 칸에 레이아웃이 둘이면 높이를 **반씩** 나눠 한 줄짜리 버튼줄이 화면 절반을 차지한다(위가 텅 빈다).
  4. 한 덩어리로 보는 것 — **한 줄짜리 버튼·글자 줄**(`fit` 칸에 그냥 둔다, 좌우는 `fl`·`fr`). 이것을 레이아웃으로 만들지 않는다.
  5. `data-m-type="frame"` 인 칸에는 `data-m-layout` 을 같이 주지 않는다(엔진이 frame 으로만 본다) — 프레임 칸은 칸 하나 = 프레임 하나.
  `v1`(칸 하나)은 칸에 컴포넌트가 **하나뿐**일 때만 쓴다. 템플릿(`ui/templates/`)이 이 원칙대로 짜여 있다.
- 업무 화면(그리드+상세, 검색+목록, 폼 등)의 골격은 **반드시 레이아웃 컴포넌트
  (`data-m-layout`)로 구성한다.** 인라인 flex·절대배치·수동 높이계산으로 골격을 짜지 않는다.
- **업무 화면은 MDI 영역을 세로 스크롤 없이 꽉 채운다**(모든 화면 기본 원칙). 내용이 넘치면
  화면 전체가 스크롤되는 것이 아니라 **안쪽 영역(그리드·패널·목록)이 스크롤**되게 한다.
  - 채워야 할 콘텐츠에 **고정 px 높이를 주지 않는다** — 레이아웃 토큰 `auto`(남는 높이 채움)로 채운다.
    차트(echart 등)는 컨테이너 높이를 읽으므로 높이를 확보한 뒤 그리고 `resize` 로 갱신한다.
  - 고정 영역(조회조건·타이틀)은 `fit`, 본문(그리드·차트)은 `auto`.
  - **상세폼(`data-m-variant="form"`)·그리드·차트는 칸 안에서 저절로 남는 높이를 채운다** — 그 컴포넌트를 칸 자체로 두든
    맨 `div` 칸 안에 두든 같다. 폼은 textarea·에디터가 든 행이 늘어난다(그런 행이 없으면 카드만 채운다). 다른 행을 늘리려면 §6-3-2.
    높이를 px 로 박거나 화면 CSS 로 늘리지 않는다. 조회조건 폼(`search`)은 내용 높이가 맞다.
- **레이아웃의 직계 자식은 전부 칸이다.** 데이터셋·트랜잭션처럼 그려지지 않는 선언을 레이아웃 안에 넣으면
  칸으로 세어져 뒤 칸의 비율 토큰이 밀린다(`v3:7` 사이에 끼면 두 번째 칸이 균등 1 이 된다). 선언은 `<body>` 바로 뒤,
  루트 레이아웃 앞에 모아 둔다. 안에 두면 page-lint 가 경고한다.
- **레이아웃과 형제 레벨에 다른 컴포넌트를 두지 않고, 레이아웃 직계 자식은 반드시 칸(`data-m-layout-part`)이다.**
  형제로 놓인 form/grid 나 칸으로 감싸지 않은 콘텐츠는 칸 수집이 어긋나 골격이 깨진다.
- 대시보드·현황판(KPI·차트·목록 카드)은 위젯 컴포넌트(`data-m-type="widget"`) 권장.
  위젯 정의는 `ui/page/WGT_*.html` 로 분리하고 화면은 `load([{url,title}])` → `draw()` 만 부른다(편집·드래그·크기·배치 저장은 컴포넌트 몫).
  예제 `TPL007.html`·`TPL008.html`. API 는 `moca_component`(Widget), 내부 동작은 `docs/moca-engine.md` §12.

## 3-1. 그림 설계서(화면 캡처 포함)를 화면으로 옮기는 순서

그림은 **모양을 보여 줄 뿐 만드는 법은 MOCA 가 정한다.** 그림을 픽셀대로 베끼지 말고 아래 순서로 옮긴다.

1. **영역부터 나눈다 — 파일을 쓰기 전에 골격을 한 줄로 적는다.** 세로 영역(§3: 내용만큼 `fit`, 채울 곳 `auto`) →
   그 안의 가로 단(`h좌:중:우`) → 단 안의 세로 영역. 예) `root vfit:fit:auto` / `본문 h좌:중:우` / `좌 vfit:auto`.
   **★ 가로 단의 숫자는 그림에서 잰다 — 규칙·다른 화면의 숫자를 옮겨 적지 않는다.** 순서대로 한다:
   ① 단이 몇 개인지 센다 ② **가장 좁은 단과 가장 넓은 단**을 먼저 말한다 ③ 단마다 폭을 전체의 %로 어림한다(합 100)
   ④ 10으로 나눠 토큰으로 적는다. 예) 좌 40% · 중 23% · 우 37% → 가장 좁은 것은 중 → `h4:2:4`.
   적은 토큰에서 가장 작은 숫자가 ②의 가장 좁은 단에 붙었는지 확인한다 — 어긋나면 다시 잰다.
2. **영역마다 엔진 컴포넌트를 고른다.** 그림 속 요소 → 컴포넌트:
   | 그림에 보이는 것 | 쓰는 것 |
   |---|---|
   | 라벨 + 입력칸 묶음(카드 모양이어도 — 제목·버튼 줄 포함) | `form`(`data-m-variant="form"`) 의 행 — 맨 div 줄로 짜지 않는다(§3-2) |
   | **표** — 머리줄(컬럼 제목)이 있고 줄마다 같은 칸이 세로로 맞춰 늘어선 목록·기록·로그 | `grid` — 칸이 곧 컬럼 |
   | 머리줄 없는 **평문 기록**(색 구분 없이 글만 쌓이는 로그·결과 출력) | `textarea` + `class="log_view"`(엔진의 고정폭 기록 상자 — 읽기전용이면 `data-m-readonly="true"`) |
   | 머리줄 없이 줄마다 **종류를 색으로 구분**하는 기록(시각 · 정보/경고 같은 색 글자 · 내용) | **grid 도 textarea 도 아니다** — 맨 `div` 하나에 화면 함수가 줄마다 class 를 붙인 HTML 을 덧붙이고, 모양(시각 폭·종류 색)은 프로젝트 CSS(아래 3번) |
   | 단계·타임라인 — 줄마다 동그라미·체크 아이콘이나 잇는 선, 제목 아래 작은 부제 | **엔진에 없다** — 아래 3번(프로젝트 CSS). 줄에 시각이 있어도 grid 가 아니다 |
   | 읽기만 하는 값·숫자 카드·상태 글자 | `form`(`data-m-variant="view"`) + `output` |
   | 버튼 줄 | `fit` 칸에 `buttonGroup` — 적은 버튼을 표준 정렬·간격·모양으로. 프로젝트 유형이 있으면 `data-m-preset` 으로 고른다 · 상세 폼의 CRUD 면 `data-m-form` 을 연결 |
   | KPI 카드 여러 장·차트 | `widget` · `echart` |
   | 탭 | `tab` |
   **칸 하나하나의 종류는 칸 안의 표시로 정한다** — 옆 버튼이나 들어 있는 값으로 추측하지 않는다
   (실제로 [파일찾기] 옆에 `.png` 파일명이 든 콤보를 「파일 경로 입력칸」으로 읽어 input 으로 만들었다 — 오른쪽 끝 ▼ 를 놓쳤다).
   | 칸 안에 보이는 것 | 컴포넌트 |
   |---|---|
   | 오른쪽 끝 ▼(꺾쇠) · 「- 선택 -」 | `selectbox`(골라 쓰는 목록) — 글을 쳐서 고르면 `combobox` |
   | 달력 아이콘 · `YYYY-MM-DD` 모양 | `inputCalendar`(기간 `~` 이면 `inputMultiCalendar`) |
   | 오른쪽 끝 돋보기 | `inputPop` |
   | □ / ☑ 와 라벨 | `checkboxGroup` · ○ / ◉ 면 `radio` |
   | 켜기/끄기 스위치 | `toggle` |
   | 여러 줄 큰 상자 | `textarea` |
   | 표시가 없는 한 줄 상자 | `input` |
   | 상자 없이 글자만 | `output`(보기 폼) |
   표시가 그림에서 흐려 정할 수 없으면 짐작으로 고르지 말고 계획의 「불확실한 것」에 그 칸을 적는다.
3. **위 표에 없는 모양(진행 막대·둥근 단계 아이콘·타임라인·카드·배지 등)은 엔진에 없다 — 찾지 말고 바로 프로젝트 CSS 에 class 로 만든다**(§6-7) — 화면에는 그 class 만.
   **비슷한 컴포넌트로 대신하지 않는다** — 단계 목록을 grid 로, 카드를 form 으로 채우면 모양도 동작(헤더·선택·편집)도 그림과 달라진다.
   **★ 단, 카드 안에 입력칸(입력·콤보·체크·textarea)이 하나라도 있으면 그 카드는 장식이 아니라 폼이다** — 카드 테두리·제목줄·버튼까지 `form` 이 그린다(§3-2).
   프로젝트 CSS 로 만드는 카드는 **보여 주기만 하는 것**(숫자·상태·단계·기록)뿐이다.
   줄이 데이터에 따라 늘면 맨 `div` 묶음을 화면 함수가 class 를 붙인 HTML 로 그린다(값만 바꾸고 모양은 class 가 정한다).
   인라인 `style`·화면 `<style>`·지어낸 CSS 변수(`var(--c-bg-2, #2a2a2a)` 처럼 테마에 없는 이름)로 그리면 테마를 따라가지 않고
   화면마다 모양이 갈린다. 마지막 보고에 **프로젝트 CSS 에 더한 class** 를 적는다(제품에 넣을지는 사람이 고른다).
4. 그림 속 글자는 **보이는 그대로** 옮기되, 지시가 「글자는 해석하지 말라」면 그 글자를 따라 다른 화면·설계서를 찾지 않는다.

## 3-2. 라벨 + 입력 묶음은 반드시 폼이다 — 맨 div 줄로 짜지 않는다

그림에서 입력 영역이 **카드(제목 + 버튼 + 라벨·입력 줄)** 로 보여도 그것은 장식이 아니라 **폼**이다.
프로젝트 CSS 에 `…_row`·`…_th`·`…_td`·`…_form_body` 같은 class 를 만들어 라벨·입력 줄을 직접 짜지 않는다 —
그렇게 짜면 **textarea 가 2줄 높이에서 멈추고**(칸을 못 채운다) 라벨 폭 맞춤·필수 표시·모바일 쌓기가 전부 빠진다(에러 없음).
page-lint 가 저장을 거부한다(폼 밖 입력 컴포넌트 2개 이상 · `<input type="checkbox|radio">` · 맨 `<textarea>`·`<select>`).

```html
<!-- 3단 본문의 왼쪽 칸 = 폼 하나. 폼을 칸 자체로 둔다(data-m-layout-part 와 data-m-type="form" 을 같은 div 에) -->
<div data-m-layout-part="1" data-m-type="form" data-m-variant="form" id="fom_make" data-m-label="새 화면 만들기">
    <div data-m-body="tbody">
        <div data-m-row="tr">
            <div data-m-cell="th">화면명</div>
            <div data-m-cell="td"><div data-m-type="input" id="ipt_name" data-m-width="fill" data-m-required="true"></div></div>
        </div>
        <div data-m-row="tr">
            <div data-m-cell="th">설계</div>
            <div data-m-cell="td">   <!-- 한 줄: td 에 직접 나열 — 입력칸이 남은 폭을 채운다 -->
                <div data-m-type="selectbox" id="cmb_design" data-m-width="fill"></div>
                <button data-m-type="button" class="btn_neutral" onclick="$p.fn_pick()">파일찾기</button>
            </div>
        </div>
        <div data-m-row="tr">
            <div data-m-cell="th">추가옵션<span class="th_sub">(선택)</span></div>
            <div data-m-cell="td">   <!-- 위·아래 두 줄: 줄마다 moca_row. textarea 줄이 남는 높이를 전부 갖는다 -->
                <div class="moca_row"><div data-m-type="checkboxGroup" id="cbg_think" data-m-itemset='[{"value":"Y","label":"깊이 생각"}]'></div></div>
                <div class="moca_row"><div data-m-type="textarea" id="txa_note" data-m-placeholder="예) 사용할 테이블명"></div></div>
            </div>
        </div>
    </div>
    <!-- 카드 제목줄의 버튼 = 폼 안에 두고 data-m-slot="header" -->
    <button data-m-type="button" class="bd_btn_save" data-m-slot="header" onclick="$p.fn_run()">생성</button>
</div>
```

- **카드 제목 = 폼의 `data-m-label`**, **제목줄 버튼 = `data-m-slot="header"`**(§6-3-1). 제목·버튼 줄을 맨 div 로 따로 만들지 않는다.
- **채우기는 두 축이고 맡는 것이 다르다.**
  | 채울 것 | 쓰는 것 |
  |---|---|
  | **가로**(줄의 남은 폭) | 입력 컴포넌트에 `data-m-width="fill"` — 값은 `fill` 이다(`full` 은 없는 값이라 무시된다). textarea 는 적지 않아도 가로를 채운다 |
  | **세로**(칸의 남는 높이) | **속성이 없다 — 구조가 정한다.** 폼이 레이아웃 칸(또는 칸 안)에 있고 그 폼의 행에 textarea·에디터가 있으면 그 행이 늘어난다. `data-m-rows`·`height`·`flex`·`data-m-width` 로는 세로가 차지 않는다 |
- textarea 가 칸 아래까지 안 차면 CSS 를 더하지 말고 **구조를 본다** — ① 폼(`data-m-type="form" data-m-variant="form"`) 안인가 ② 그 폼이 레이아웃 칸인가 ③ textarea 가 `td` 바로 안 또는 `td > .moca_row` 바로 안인가(다른 div 로 한 겹 더 감싸면 끊긴다).
- 체크박스·라디오는 `checkboxGroup`·`radio` 컴포넌트다 — `<label><input type="checkbox"></label>` 을 적지 않는다. 처음부터 체크된 항목은 itemset 에 `"checked":true`.
- 폼 밖 입력이 맞는 곳은 **하나짜리**(채팅 입력줄·패널 머리의 콤보)와 공통·팝업 화면(`COM_`·`POP_`)의 조회 줄뿐이다.

## 4. class 는 세 갈래 — 정체성은 엔진이 붙인다

| 갈래 | 예 | 누가 쓰나 |
|---|---|---|
| 정체성 | `moca_selectbox`·`moca_input`·`moca_grid`·`moca_table_form` | **엔진이 자동 부여**. 화면은 적지 않는다(적어도 해롭지 않지만 빠뜨릴 걱정도 없다) |
| 엔진이 정의한 변형·스위치 | 그리드 툴바·높이채우기, 폼 form/search | **속성으로 고른다** — `data-m-toolbar`·`data-m-fill`·`data-m-variant` |
| 프로젝트 유틸리티 | `tar`·`fl`·`td_w30`·`btn_search` | 화면이 `class` 에 적는다 |

```html
<div data-m-type="form" data-m-variant="search" id="fom_search">   <!-- 조회조건 폼: 변형은 속성 -->
<div data-m-type="input" id="ipt_x" data-m-ref="NAME"></div>         <!-- class 없음 — moca_input 은 엔진이 붙인다 -->
<div data-m-cell="th" class="tar">이름</div>                          <!-- 유틸리티 class 는 적는다 -->
```

- 예전에는 화면이 `class="moca_selectbox"` 를 직접 적어야 했고 빠뜨리면 테마가 조용히 안 먹었다 — 그 구멍은 엔진이 막았다.
- **`data-m-type` 은 컴포넌트에만 쓴다.** 폼의 구조는 컴포넌트가 아니다 — `data-m-body="tbody"` · `data-m-row="tr"` · `data-m-cell="th|td"` 로 적는다.
  옛 `data-m-type="tbody|tr|th|td"` 는 page-lint 오류다(2026-09-26 폐지).
- **버튼도 같다** — `<button data-m-type="button" class="bd_btn_save">` 처럼 `data-m-type="button"` + 역할 class 만 적는다.
  크기(높이 28px·패딩·글자 12px)는 엔진이 붙이는 `moca_btn` 이 주므로, 어디(폼 칸·툴바·팝업 푸터)에 두든 같은 모양이다.
  `bd_modal_btns` 같은 크기용 class 를 태그에 적지 않는다. `data-m-type` 을 빠뜨리면 색만 입고 찌그러진다(에러 없음).
- **"화면이 class 를 쓰면 기본 토큰을 안 붙인다" 식의 규칙은 없다.** 기본값을 끄는 것은 class 유무가 아니라 전용 속성이 맡는다.
- 컴포넌트가 아닌 **맨 `div`** 에 쓰는 `moca_table_search` 같은 것은 프로젝트 스타일 클래스다. 엔진이 관여하지 않으므로 그대로 `class` 로 둔다.
- **입력형 컴포넌트 기본 크기 표준** — input·selectbox·inputPop·inputCalendar·inputMultiCalendar(각 칸)의 기본은 **140×26**(토큰 `--m-field-width`·`--m-field-height`). 폭은 데이터가 요구할 때만 **`data-m-width`** 로 바꾼다 — `"200px"`·`"100%"` 또는 `"fill"`(줄의 남은 폭을 채운다: `[입력칸][파일찾기]` 한 줄이면 입력칸에 `data-m-width="fill"`, 줄은 프로젝트 CSS 의 `display:flex` class). **인라인 `style="width:…"`·`flex` 는 page-lint 오류다.** 높이는 바꾸지 않는다. 같은 행의 컴포넌트가 높이가 다르면 화면이 아니라 엔진 토큰을 의심한다.
- **조회조건 간격 표준** — `[라벨]─10px─[입력]─20px─[라벨]─10px─[입력]─20px─[조회 버튼]`. 라벨 상자는 글자 폭이고 두 간격은 moca.css 토큰(`--m-search-gap-label`·`--m-search-gap-set`)이 정한다. 화면은 조회폼의 `th`·`td` 에 **style·class(`tar` 제외)를 주지 않는다**(page-lint 오류). 입력 폭은 컴포넌트 기본값(140px)을 그대로 두고, 데이터가 요구할 때만 컴포넌트 속성으로 넓힌다. moca.css 를 쓰는 모든 화면의 조회조건 간격은 같아야 한다.
- **조회조건이 여러 줄이어도 줄 간격은 엔진이 준다 — 화면은 아무것도 하지 않는다.**
  가로와 세로는 **값이 다르다** — 세트 사이 20px(`--m-search-gap-set`), **줄 사이 6px**(`--m-search-gap-row`).
  줄 간격은 PC·모바일·좁은 패널이 **모두 같은 토큰**을 쓰므로, `tr` 을 두 개 쓰든 한 줄이 접히든 간격이 같다.
  줄을 벌리려고 `margin`·인라인 `style`·화면 `<style>` 을 넣지 않는다 — 토큰 위에 더해져 **두 배로 벌어지고**,
  나중에 토큰 값을 바꿔도 그 화면만 따라오지 않는다.
  설계서가 두 줄로 그렸으면 `tr` 을 두 개 쓰면 그만이다(간격은 저절로 맞는다).
- 조회조건 폼(`data-m-variant="search"`)은 엔진이 `th` 와 바로 뒤 `td` 를 `div.moca_form_set` 로 묶어, 폭이 줄어 줄바꿈될 때 라벨과 입력이 **한 세트로** 다음 줄로 내려간다. 화면은 이 div 를 적지 않고, `[data-m-row="tr"] > [data-m-cell="td"]` 같은 **tr 직계 자식 셀렉터**에 의존하는 CSS·JS 를 쓰지 않는다(세트가 끼어 있다).

## 4-1. 목록 + 상세는 배선을 직접 짜지 않는다

그리드에서 행을 고르면 폼이 채워지는 화면은 **엔진이 이어 준다.** 행 클릭 이벤트를 받아
폼에 값을 넣는 코드를 화면에 쓰지 않는다.

```html
<!-- 그리드 컬럼은 그리드의 **직계 자식 div** 로 적는다. 컬럼에는 data-m-type 을 주지 않는다
     (thead/tr 로 감싸지 않는다 — 감싸면 행은 생기고 셀이 비어 보인다) -->
<div data-m-type="grid" id="grd_main" data-m-label="부서 목록">
    <div data-m-col="DEPT_CD" data-m-width="120px" data-m-label="부서코드" class="tal"></div>
    <div data-m-col="DEPT_NM"                      data-m-label="부서명"   class="tal"></div>
    <div data-m-col="USE_YN"  data-m-width="80px"  data-m-label="사용여부" class="tac"></div>
</div>

<!-- ★ 상세폼은 data-m-variant="form" — 빠뜨리면 th/td 스타일이 통째로 빠진다(경고 없음).
     refgrid 가 있으면 엔진이 form 으로 추론해 주지만, 명시가 표준이다 -->
<div data-m-type="form" data-m-variant="form" id="fom_detail" data-m-refgrid="grd_main">
    <div data-m-body="tbody">
        <div data-m-row="tr">
            <div data-m-cell="th">부서명</div>
            <div data-m-cell="td">
                <!-- ★ data-m-ref 가 그 필드와 그리드 컬럼을 잇는다 — refgrid 와 반드시 짝이다 -->
                <div data-m-type="input" id="ipt_nm" data-m-ref="DEPT_NM"></div>   <!-- class 없음 — moca_input 은 엔진이 붙인다(§3) -->
            </div>
        </div>
    </div>
</div>
```

- **조회 전용인가 편집인가는 툴바 버튼 하나로 정해진다.** 저장이 없는 조회 화면은 그리드 툴바에 `addrow`/`delrow` 를 넣지 않는다
  (`data-m-toolbarbtnpc='{"fold":"true"}'` 정도만). 행상태(C/U/D)·삭제선택(☑) 컬럼은 엔진이 **편집 그리드에만 자동으로** 붙인다 —
  툴바에 행추가/행삭제가 있거나, 편집 셀타입 컬럼이 있거나, 폼이 `data-m-refgrid` 로 그 그리드를 가리킬 때다. 화면이 `data-m-rowstatus`·`data-m-delcheck` 를
  적어 판단하지 않는다. 템플릿의 `addrow`/`delrow` 는 저장 로직(`fn_save`)을 지울 때 함께 지운다.
  X(삭제선택) 컬럼이 생기면 툴바 [행삭제] 버튼은 엔진이 그리지 않는다(같은 기능) — 그래도 `delrow` 선언은 편집 판정용으로 둔다.
- `data-m-refgrid` 만 주고 `data-m-ref` 를 안 붙이면 **연동은 걸렸는데 값이 안 들어온다**(에러 없음).
- 상세의 [신규][수정][저장][취소][삭제] 는 `buttonGroup` 이 폼 상태(R/U/C)와 함께 관리한다.
- **버튼의 표시/숨김을 화면 코드로 짜지 않는다** — 승인·반려처럼 상태에 따라 보이고 숨는 업무 버튼 묶음은 **버튼 그룹 유형**(`data-m-preset`)으로 고른다.
  프로젝트의 유형 목록은 프로젝트 표준에 있다. 맞는 유형이 없으면 `moca_config.js` 의 `buttonGroupPresets` 에 하나 더한다 —
  { cls, state(pCtx), visible{라벨: fn(pState, pCtx)}, before{라벨: fn(pCtx) → false 면 멈춤} }(`moca_component` buttonGroup 의 preset 에 예시).
  모양은 프로젝트 CSS 에 `.bd_modal_btns.{cls} button`(이 접두가 없으면 테마 CSS 에 져 색이 안 먹는다).

## 4-2. 목록 + 상세 화면은 먼저 「단건」인지 「다건」인지 정한다

판단 기준은 **상세에 1:N 데이터(첨부·리치에디터 본문·하위 목록)가 있는가** 하나다.

| | 다건(배치 편집) | 단건(마스터-디테일) |
|---|---|---|
| 언제 | 그리드 컬럼이 곧 데이터(코드·메뉴·트리) | 상세에 그리드 한 행에 못 담는 데이터가 하나라도 있다 |
| 저장 | `grd.getModifiedJSON()` 으로 C/U/D 를 한 번에 | 선택행 한 건씩 `insert/update`(첨부는 그 뒤 `fileGrid.save(pk)`) |
| 신규·삭제 | 그리드 툴바 [행추가]·삭제선택 체크 → `getDeleteJSON()` | `buttonGroup` [신규]=`addRow(0,{시드})`, [삭제]=선택행 |
| 행상태·삭제선택 컬럼 | 보임(기본) | 숨김 — `data-m-rowstatus="false" data-m-delcheck="false"` |
| 툴바 addrow/delrow | 선언 | 선언하지 않는다(단건 화면이 다건처럼 보인다) |
| 편집 유실 방지 | 안 줌 | 목록 그리드에 `data-m-editguard="true"` |
| 고칠 칸 | 수정할 컬럼에 `data-m-readonly="false"`(input 셀 기본은 읽기전용 — 빠뜨리면 기존 행을 못 고친다). 키는 그대로(신규행에서만 입력), 집계·등록일은 `data-m-addroweditable="false"`, 코드값은 `data-m-celltype="selectbox" data-m-itemset='[{"cd":"Y","nm":"사용"}]'`(JSON 은 작은따옴표 속성 — 큰따옴표 속성에 넣으면 화면이 안 열린다) | 상세 폼이 편집한다(그리드 컬럼은 잠근 채) |

- 상세 폼은 `data-m-refgrid` + `data-m-readonly="true"`(조회 기본 잠금), 필드는 `data-m-ref="DB_COLUMN"`(대문자), 필수는 `data-m-required="true"`.
  자동채번 PK 는 `data-m-readonly="true"` 로 항상 잠근다.
- **바뀌지 않는 값(요약·이력·결과·상세 보기)은 보기 전용 폼으로 보인다** — `data-m-variant="view"` + td 안에 `<div data-m-type="output" data-m-ref="KEY"></div>` 만 두고 `setRowJSON` 으로 채운다
  (`<span data-m-ref>` 는 폐지 — page-lint 오류). 그리드에 붙은 폼이면 그리드 컬럼 표시(쉼표·날짜)를 그대로 따르고, 아니면 금액·날짜 칸에 `data-m-datatype` 을 준다.
  읽기전용 input 상자로 요약을 보여 주지 않는다(한 줄에 잘리고 흐리다). 값은 **중요한 것을 앞에** 쓴다(예: 시간은 「총 13분 51초」 먼저, 몇 시~몇 시는 뒤).
  라벨·값 한 쌍뿐인 행(긴 값)은 그대로 두면 엔진이 줄 끝까지 편다. 레이아웃 토큰은 **칸 수만큼** 적는다 — 남는 토큰은 버려지고 뒤 칸 크기가 밀린다(page-lint 오류).
- `buttonGroup` 은 `data-m-form` + `data-m-buttons="신규|$p.fn_new,수정,저장|$p.fn_save,취소,삭제|$p.fn_delete"`.
  화면 후속처리가 없는 버튼(수정·취소)은 **함수 없이 라벨만** 적는다.
- **화면에 수정/취소/폼채움/readonly 토글/버튼 표시 코드가 있으면 패턴을 잘못 쓴 것이다.** 남는 화면 코드는 조회·콤보·신규 시드·저장·삭제 트랜잭션뿐이다.
- 콤보 데이터는 `$p.code({...})` 선언형으로 채운다(option 수기 조립 금지). 옵션은 두 모양뿐이다 —
  공통코드 `{ cmb_x: { code:'GROUP_CD' } }` · 업무 쿼리 `{ cmb_x: { queryId:'select{화면ID}XxxCombo', allOption:{value:'',label:'전체'} } }`(쿼리는 cd·nm 을 낸다).
  **그 밖의 키(table·column·codeId…)는 엔진이 조용히 무시해 빈 콤보가 된다**(page-lint 가 저장을 거부한다). 전체 옵션은 `moca_component("$p")`.
- **상세 PK 를 상태변수(`$p._pkId`)로 따로 들고 있지 않는다** — 상세에 보이는 레코드는 곧 그리드 선택행이므로 `getSelectedRowJSON()` 에서 읽는다
  (선택이 없으면 `undefined` 를 돌려주니 `(sel && sel.PK)` 가드). 저장·삭제 콜백에서 `fn_search()` 가 선택을 옮기므로
  PK 는 **액션 시작 시점에 지역변수로 확보**해 콜백에서 쓴다. 신규 저장 뒤 채번된 PK 는 `res.savedList[0].PK컬럼`.
- 단건 화면의 행선택 상세조회는 **그리드에 없는 데이터(본문·첨부)만** 채운다 — 폼은 refgrid 가 이미 채웠으므로 `setRowJSON`/`setStatus` 를 다시 부르지 않는다.

## 5. 데이터 통신

- Ajax 통신은 `moca.$t`(화면에서는 `tran` 별칭) — `tran.exe / insert / update / delete / upload`.
  CSRF 토큰은 엔진 통신 함수가 자동으로 싣는다. **`fetch`·`XMLHttpRequest` 를 직접 쓰지 않는다.**
- 엔드포인트는 다섯 개뿐이고 도메인별 API 를 만들지 않는다 — `/common/select.do`(조회 — 다건·단건·복수 쿼리 전부), `/common/selectone.do`(단건 — 조회 전 UPDATE 옵션),
  `/common/save.do`(C/U/D), `/common/file/upload`, `/common/file/download/{fileId}`.
  **조회 표준은 `select.do` 하나다 — 단건이어도 `select.do` 로 하고 `pRes['selectXxx'][0]` 로 읽는다.** `selectone.do` 는 응답이 배열이 아니라 **행 객체**(`pRes['selectXxx']`)이고
  「조회 전에 UPDATE 를 먼저 실행」(`preUpdateQueryId`)할 때만 쓴다 — 요청·응답 규약은 프로젝트 개발표준(moca_rules 끝 — 「서버 통신 규약」 절)에 있다.
- 요청은 `{ queryId, body }`. `body` 의 키는 **UPPER_SNAKE_CASE(DB 컬럼명 그대로)**. 여러 쿼리는 `queryId:'a,b'` + `body:{ a:{…}, b:{…} }`.
- **응답은 queryId 키로 온다** — `callback(pRes)` 에서 `pRes['selectXxxList']` 로 바로 읽는다. 콜백 키는 `callback:` 이다(`success:` 없음).
  재매핑된 응답에 `getResList` 를 다시 부르면 전부 null 이 된다. `tran.exe` 는 Promise 도 돌려주므로 `await` 로 순차 처리할 수 있다.
- 저장은 `/common/save.do` 에 `insertQueryId/updateQueryId/deleteQueryId` + `list:[{ _system:{status:'C'|'U'|'D'}, …컬럼 }]`.
  그리드 화면은 `list: grd.getModifiedJSON()` 한 번(수동 조립 금지). 단건은 `tran.insert/update/delete({ url, data:{ …QueryId, list:{ 컬럼 } } })`
  — status 와 성공 알림을 헬퍼가 붙인다(`successMsg:false` 로 생략). INSERT 로 채번된 PK 는 `res.savedList[0].PK컬럼`.
- 신규·수정·삭제·저장 같은 데이터 변경은 **`moca.$g.confirm('…하시겠습니까?', fn)` 뒤에** 실행한다. 알림은 `moca.$g.alert / error`
  — 브라우저 `alert/confirm` 은 쓰지 않는다(모달이 뜨면 자동화·테스트 도구가 멈춘다).
- 공통코드 바인딩은 `$p.code()`.
- **진행 상황을 되풀이해 읽는 화면은 바뀐 값만 바꾼다** — 그리드는 `drawGrid` 로 통째로 다시 그리지 말고 행 수·키가 같으면 `grd.syncRow(i, 행)`(바뀐 행만, 행 상태 유지),
  그림은 주소에 매번 새 시각을 붙이지 말고 **내용이 바뀔 때만 바뀌는 값**(서명·수정 시각)을 붙인다. 상태 글자만 바뀌면 그 글자만 고친다 — 통째로 다시 그리면 깜박인다.
- **오래 걸리는 작업(번역·생성 등)은 진행을 화면에 보인다 — 화면을 나갔다 들어와도 보이게.** 진행은 DB 에서 셀 수 있으면 DB 로(예: 비어 있는 결과 칸 수 → 진행바 n/m),
  도는 동안은 그 대상의 편집을 잠그고 `[중지]` 를 보이며, 중지하면 다시 고칠 수 있게 푼다. `[중지]`·`[저장]` 의 결과(이미 끝남·멈춤)는 반드시 알린다 — 아무 말이 없으면 「안 된다」로 읽힌다.
  한 요청이 프록시 한도(예: 터널 100초)를 넘길 수 있으면 서버는 일을 뒤에서 돌리고 화면은 짧게 여러 번 묻는다 — 한 번 오래 기다리면 끊겨 화면이 멈춘다.
- **응답 대기 상한은 기본 30초**(`moca.$t.timeout`). 넘기면 안내 후
  `{ message:'TIMEOUT', handled:true }` 로 실패한다 — 화면의 `catch` 는 `handled` 를 보고
  중복 알림을 건너뛴다(401·403 과 같은 규약). 건별 조정은 `options.timeout`, `0` 이면 무제한.
  `progressDelay` 는 **진행 모달을 언제 띄울지**이지 통신을 끊는 값이 아니다 — 혼동하지 않는다.
- 진행 모달은 경과시간을 **상한과 함께**(「12.3초 / 30초」) 보여준다. 기다리는 사람에게 필요한 건
  「얼마나 지났나」가 아니라 **「언제까지 기다리면 되나」** 다 — 숫자만 올라가면 끝이 있는지조차
  알 수 없어 계속 기다릴지 새로고침할지 판단할 수 없다. 오래 걸리는 처리를 화면이 직접 표시할
  때도 같은 원칙을 따른다.
- **업로드만 기본 무제한**(`moca.$t.uploadTimeout`). 업로드 시간은 파일 크기·회선 속도에
  비례해서, 고정 상한을 두면 큰 파일이 회선 탓에 조용히 끊긴다.
- ★ **클라이언트 상한은 서버 상한과 맞춘다.** 클라이언트가 먼저 끊으면 서버는 그대로 처리를
  이어가므로 **화면은 실패인데 데이터는 바뀌는** 어긋남이 생긴다 — 저장에서 특히 위험하다.
  한쪽을 바꾸면 반드시 다른 쪽도 본다.

## 6. 날짜

- 날짜 로직은 `moca.$g.date` — 값은 어디서나 `yyyyMMdd` 계열 **숫자 문자열**이고,
  `getToday()` 는 **서버 시각 기준**이다(사용자 PC 시계가 아니다).
  화면에서 `Date` 계산·포맷을 직접 짜지 않는다.
- 음력도 여기에 있다 — `getLunar` / `getSolar` / `formatLunar`.
  KST 기준으로 계산하므로 한국 음력과 일치하고, 연도 제한이 없다.

## 6-1. 금액·수량 계산 — `moca.$g.dec`

- 자바스크립트 숫자는 2진 부동소수점이라 `0.1 + 0.2` 가 `0.30000000000000004` 다.
  **이 오차는 에러를 내지 않아** 합계가 1원 틀린 채로 저장된다.
- 금액·수량·세액은 `moca.$g.dec` 로 계산한다 —
  `add / sub / mul / div / sum / round / cmp / eq / toNumber`.
  값은 **문자열로 주고받고**, 계산 중간값을 `Number` 로 되돌리지 않는다(그 순간 오차가 돌아온다).
- 비교는 `===` 가 아니라 `dec.eq()`. 반올림은 `dec.round(v, 자릿수, 방식)` 이며
  방식(`half-up`·`half-even`·`floor`·`ceil`·`down`·`up`)을 **업무에 맞게 명시**한다.
- 프론트에서 정확히 계산해도 서버가 `double` 이면 거기서 다시 깨진다 —
  금액 컬럼은 `DECIMAL`, Java 는 `BigDecimal` 로 받아야 앞뒤가 맞는다.

## 6-2. 반복되는 조작은 컴포넌트가 갖는다

화면마다 다시 만들지 않는다. 아래는 **컴포넌트가 제공하는 계약**이므로 그대로 쓴다.

- **파일 열기**: `moca.$g.openFileViewer({url, name})` 한 길. 확장자별 뷰어 선택은 엔진 몫이라
  화면이 "확장자 보고 뷰어 고르기"를 다시 쓰지 않는다.
- **리치 에디터(ckeditor)**: 상세 폼 `td`(또는 `.moca_row`) **바로 안**에 `<div data-m-type="ckeditor" id="edt_body"></div>` — 폭·높이를 적지 않는다(엔진이 칸 가로 전체 + 에디터 행의 남는 높이로 채운다. 다른 div 로 감싸면 툴바 폭으로 줄어 오른쪽이 빈다). 값은 `getValue()`/`setValue(html)`(`data-m-ref` 없음 — 저장 때 따로 읽어 싣는다).
  ★ **게으르게 생성된다** — 값 있는 `setValue` 나 `getEditor()` 전에는 맨 textarea 로 남는다(에러 없음). 빈 본문으로 시작하는 화면은 `onpageload` 에서 `getEditor()` 를 부른다.
남이 쓴 HTML(받은 메일 등)을 보일 때는 `data-m-toolbar="View"`(툴바 없음·읽기 전용 — 에디터 iframe 이 화면 CSS 와 격리) + `setValue(moca.$g.sanitizeHtml(html))`. 레이아웃 칸에 바로 둬도 칸을 채운다.
- **파일 내려받기**: `moca.$g.downloadFile(url, name)`. `a[download]` 를 화면이 만들지 않는다 —
  이름은 엔진이 정한다(준 이름 → URL 의 `name` 쿼리 → 경로 조각 순). 경로 마지막 조각을 그대로 쓰면
  프록시로 중계되는 파일이 `…do` 로 저장돼 확장자를 잃는다.
- **찾기 순회**: `find / findNext / findPrev / findGo / clearFind / getFindInfo`
  (textviewer·VirtualTree 가 **같은 이름·같은 계약**). 화면이 일치 목록을 만들고
  인덱스를 돌리지 않는다. 조회 결과가 있으면 **첫 일치로 자동 이동**한다.
- **트리 전체펼침·접기**: `data-m-toolbar="true"` 면 버튼과 건수(`전체 N · 펼침 M`)를
  컴포넌트가 붙이고 스스로 갱신한다. 화면이 버튼을 만들고 건수를 세지 않는다.

## 6-3. 버튼·정렬 표준

- **설명글(조작법·사용 안내 문장)은 화면에 나열하지 않는다 — 반드시 「도움말」 단추를 눌러 여는 팝업 속에 둔다.** 업무 화면은 제목줄 ⓘ,
  팝업은 머리줄 ⓘ(몸통에 `panel_hint` 가 있으면 엔진이 자동으로 단다 — 팝업 화면은 단추를 만들지 않는다). `txt_desc`·안내 `span` 으로 설명 문장을 화면에 늘어놓지 않는다.
  화면 설명은 `panel_hint` 요소에 적어 두면 제목줄 도움말이 그 내용을 띄우고, 뷰어 컴포넌트는 `data-m-help`(+ `showHelp()`)로 준다. 입력 바로 옆에 꼭 있어야 하는 짧은 조건만 `th_sub`.
- 버튼은 뜻에 맞는 class 를 쓴다 — CRUD 는 `bd_btn_new / edit / save / cancel / del`,
  조회는 `btn_search`, 닫기는 `bd_btn_close`, **그 밖의 일반 동작**(파일찾기·미리보기·새 창·화면 열기 — 데이터를 바꾸지 않는 실행·열기·이동)은 `btn_neutral`
  (그중 눈에 띄어야 하는 주 동작 하나는 `btn_outline`). 버튼 명세는 `moca_component("button")`. **이동·순회에 CRUD 색을 쓰지 않는다**(누르면 데이터가 바뀌는 것으로 읽힌다).
- 문자열(innerHTML)로 그리는 버튼은 엔진이 손대지 못해 `moca_btn` 이 안 붙는다 — **`class="moca_btn 역할"` 을 직접 적는다**. 가능하면 문자열 버튼 대신 마크업의 `data-m-type="button"` 을 쓴다.
- **강조도는 「지금 단계에서 고를 행동의 우선순위」로 정한다.** 조회 단계의 신규·수정·삭제는 동등한 선택지라 셋 다 보더형이고,
  신규·수정에 들어간 뒤에는 저장만 면 채움형, 취소는 중립 보더형이다. 테마는 색만 바꾸고 이 관계를 뒤집지 않는다.
- 그리드 저장 버튼은 `data-m-toolbarbtn1='{"position":"right","id":"btn_save","label":"저장","onclick":"$p.fn_save"}'` —
  `onclick` 은 **함수 이름만**(괄호 없이). `toolbarright` 배열을 쓰면 항목 `type` 은 `"button"` 이어야 한다(`"btn"` 은 안 그려진다).
- 유틸리티 class(`base.css`): 정렬 `tal / tac / tar`, 배치 `fl / fr`, 여백 `mt5 / mt10 / mt12 / mr5 / ml2 / mb5 / p5 / p10`.
  글자 강조는 `txt_blue`(값·상태·건수), `txt_red`(위험), 설명 문장은 `txt_desc`(문장은 낮은 톤으로 두고 그 안의 값만 강조색).
  실행 로그 textarea 는 `class="log_view"`(컴포넌트에 — innerclass 아님)이고 엔진이 읽기전용 입력 색·본문색 글자로 배경과 구분한다(화면이 칠하지 않는다), **방금 한 동작 한 건만** `setValue` 한다(쌓지 않는다). 화면 설명란 `panel_hint` 는 상단이 아니라 우측 칸에 둔다.
- **색이 「누가 시키는 일인가」를 말한다.** 주색은 화면의 동작(조회·저장)이다.
  컴포넌트가 **자기를 조작하는 부품**(스크롤바·전체펼침·행번호 등)에 주색을 쓰면
  컴포넌트 기능인데도 화면이 붙인 외부 버튼처럼 읽힌다 — 이런 부품끼리는 중성색으로 묶는다.
- 찾기 순회 UI 는 `[◀] [입력칸] / 총건수 [▶]` — class 는 `moca_find_bar` / `moca_find_btn` /
  `moca_find_input` / `moca_find_total`. **순번은 입력칸**이고 포커스가 빠지면 바로 이동한다
  (900개 중 500번째로 가려고 ▶ 를 459번 누르게 하지 않는다).
  갈 곳이 없으면 입력칸·버튼을 잠그고, 못 찾았음을 눈에 띄게 알린다.
- **시작선은 하나다.** 툴바·머리글·라벨의 첫 항목은 같은 화면의 다른 시작선
  (조회 버튼, 목록 행)과 세로로 맞춘다. 보기 좋으라고 준 좌우 여백이 시작선을 둘로 만든다.
  헤더처럼 본문 바깥에 있는 영역도 같다 — **좌우 여백은 한 곳(CSS 변수)에 두고 함께 쓴다.**
  영역마다 따로 적으면 조용히 갈라진다.
- **줄맞춤의 기준은 「눌리는 박스」가 아니라 「보이는 잉크」다.** 아이콘 버튼은 손가락 크기(36px 등)로
  만들고 그 안에 작은 그림을 가운데 두는데, 박스를 기준으로 맞추면 **그림은 그만큼 안쪽에서 시작해**
  본문보다 들어가 보인다. 박스 크기는 그대로 두고 **그림만 끝에 붙인다** —
  박스를 줄이면 누르기 어려워지고, 음수 여백으로 당기면 박스가 화면 밖으로 나간다.
- 좁은 폭에서 **라벨은 왼쪽 정렬**이고 입력 컴포넌트가 남는 폭을 채운다.
  이때 라벨 칸을 고정폭으로 두면 글자 뒤에 빈칸이 남아 입력이 그만큼 좁아진다 —
  칸은 **글자 폭(max-content)** 으로 두고 라벨과 입력 사이 간격만 유지한다.
- **값 입력칸과 이동 버튼이 함께 있으면** 두 가지를 확인한다.
  ① 숫자를 치고 화살표를 누르면 **그 번호로 가야 한다**(친 값을 버리고 다음으로 넘기지 않는다).
  ② 포커스 아웃으로 이미 이동한 직후의 클릭은 **한 칸 더 넘기지 않는다**(짧은 시간 무시).
- **스크롤 영역에는 `moca.$g.attachDragScrollbar` 를 붙인다.** 폰의 기본 스크롤바는 얇은
  오버레이라 손으로 잡을 수 없고, CSS 로 두껍게 하는 것도 모바일에서 무시될 수 있다.
  막대는 스크롤 요소의 **부모**에 얹히므로 스크롤 요소 바깥에 감쌀 것이 있어야 한다.
  ★ 막대를 그리는 것으로 끝이 아니라 **잡을 수 있는지**까지 확인한다 — 내용이 길수록
  손잡이가 비례해 작아지므로 최소 크기를 손가락 접촉면으로 보장하고, 막대의 빈 곳을 눌렀을 때
  **이동과 동시에 잡히게** 한다(이동만 되면 결국 작은 손잡이를 다시 겨냥해야 한다).

## 6-3-3. 한 줄 균형 — 가로로 놓인 컨트롤은 높이가 같다

- 한 줄(폼 `td`·`.moca_row`)에 놓이는 입력·콤보·달력·버튼은 **높이가 같다** — 전부 토큰 하나(`--m-field-height`)이며 화면이 높이를 적지 않는다.
  높이가 다른 것을 나란히 두면 균형이 깨진다(작은 버튼이 큰 칸 옆에 매달린다). 아래 순서로 고른다.
  1. **같은 높이 한 줄** — `td` 안에 **직접** 나열한다(`selectbox + button + button`). 버튼을 맨 `div` 로 감싸지 않는다 — 감싸면 flex 행에서
     블록 하나가 되어 좁은 폭에서 **세로로 쌓인다**.
  2. **폭이 모자라면 줄바꿈해 폭을 채운다** — 버튼들을 `<div class="moca_btn_row">` 로 감싸 다음 줄로 내린다. 각 버튼이 `td` 폭을 나눠 갖는다.
  3. **큰 컴포넌트 옆은 그 높이로 늘린다** — textarea·에디터 옆의 버튼은 같은 높이로 늘어난다(폼 `td` 는 자동, 폼 밖은 `<div class="moca_row">`).
     버튼을 큰 칸 아래에 작게 붙이지 않는다.
- **칸 안 배치는 화면이 선언한다 — 엔진은 적힌 구조대로만 그린다.** 폼 `td` 는 **가로 한 줄**이 기본이다.
  - **나란히** — `td` 안에 바로 나열한다(`textarea + 체크박스` 면 체크박스가 textarea 옆에 선다).
  - **줄을 나눔(위·아래)** — **줄마다 `<div class="moca_row">` 로 감싼다.** `td` 에 `moca_row` 가 있으면 줄들을 위→아래로 쌓고,
    큰 입력(textarea·에디터)이 든 줄이 남는 높이를 갖는다. 예) 옵션 체크 위 · 지시 입력 아래:
    `<div data-m-cell="td"><div class="moca_row">체크박스들</div><div class="moca_row">textarea</div></div>`
  - 설계서에서 칸 안의 것들이 **위·아래로** 놓였으면 `moca_row` 로 줄을 나눈다. 그냥 나열하면 옆으로 선다(체크박스가 textarea 높이로 늘어나 항목이 흩어진다).
  - `moca_btn_row` 는 **버튼 전용**(2번 — 버튼이 폭을 나눠 갖는 줄)이다. 버튼이 아닌 것의 줄은 `moca_row`.
- **체크박스·라디오와 그 라벨은 한 줄이다.** 표시와 라벨 사이에서 줄이 넘어가지 않고, 칸이 모자라면 라벨 끝이 「…」 로 줄어든다(전체 글은 마우스를 올리면 보인다).
  엔진이 보장하므로 화면은 `<br>`·`style`·감싸는 div 로 손대지 않는다. **라벨은 짧게 쓴다** — 무엇을 켜는지 한 마디(「thinking 켜기」 「작업까지만 하기」)로 적고,
  설명·조건은 `th` 의 `th_sub` 나 화면 도움말로 보낸다. 항목이 여러 개면 항목 단위로 다음 줄로 내려간다.
- **라벨 칸 폭은 적지 않는다** — 상세 폼은 엔진이 그 폼에서 가장 긴 라벨에 맞추고, 조회 폼은 글자 폭이다. th 에 `style="width:…"` 는 page-lint 오류.
- **`th` 라벨은 한 줄 주 라벨이다.** 보조 문구(선택·단위·형식 — `(선택)`·`(원)`·`(yyyy-mm-dd)`)는 `<span class="th_sub">` 로 **둘째 줄**에 둔다
  (엔진이 작은 글씨로 내린다 — 괄호는 화면이 적은 그대로). 필수는 문구가 아니라 `data-m-required="true"` 로 표시한다.
  `<div data-m-cell="th">추가 프롬프트<span class="th_sub">(선택)</span></div>`
- **placeholder 는 라벨을 되풀이하지 않는다** — 라벨이 「아이디」인 칸에 placeholder 「아이디」는 같은 말을 두 번 한다. 예시·형식·범위처럼 **라벨에 없는 정보**가 있을 때만 쓰고, 없으면 비운다.

## 6-3-1. 제목줄은 하나만 둔다

- 폼의 **실행 버튼**(CRUD `buttonGroup` 이든 저장·생성·실행·적용 같은 단일 `button` 이든)은 **폼 제목줄 우측**에 둔다 —
  폼 안의 노드에 `data-m-slot="header"`(제목줄 우측) 또는 `"header-left"`(제목 옆)를 주면 폼이 그 노드를 타이틀 바로 옮긴다 — 폼 안 어디에 있든(tbody 안이어도) 옮긴다. 폼 밖에 두면 아무 일도 하지 않는다(page-lint 오류).
  `<button data-m-type="button" class="bd_btn_save" data-m-slot="header" onclick="$p.fn_generate()">생성</button>`
- **버튼만 있는 행(빈 `th` + 버튼 `td`)을 만들지 않는다** — 한 줄을 통째로 먹고 버튼이 왼쪽 구석에 떠 균형이 깨진다. page-lint 가 경고한다.
- 폼 **위에** 별도 헤더를 하나 더 두지 않는다. 제목줄이 둘이 되어(위 「상세」, 아래 「품목」)
  세로를 두 배로 먹고, 그만큼 아래 칸(로그·목록)의 자리를 빼앗는다.
- `data-m-addition` 은 단순 버튼만 만든다 — **컴포넌트**를 제목줄에 얹을 때는 슬롯을 쓴다.
- 예외: 모바일 상세 오버레이(`data-m-mobileview="pop"`) 화면은 별도 헤더를 유지한다.
  거기 있는 [목록] 버튼이 오버레이를 닫는 장치다.

## 6-3-2. 한 행이 주인공인 폼은 그 행이 남는 높이를 갖는다

- **기본은 자동이다** — 상세폼은 칸 안에서 저절로 채우고 textarea·에디터가 든 행이 늘어난다(§3). `class="flex"` + 늘릴 행 `class="flex-grow1"` 은
  **다른 행**을 주인공으로 고를 때만 준다(`flex`·`flex-grow1` 은 프로젝트 유틸리티라 class 로, 폼 변형은 속성으로 — §4 표).
  그 행의 에디터·textarea 는 **높이를 px 로 박지 않는다** — 카드 높이에 맞춰 늘어난다.
- textarea 모서리 끌기(크기 조절)는 **기본 끔**이다 — 칸에 묶인 높이라 끌어도 안 늘어난다. 높이가 내용 따라 자라는 곳에서만 `data-m-resize="true"`(세로) / `"both"` 를 준다. `innerstyle` 로 `resize` 를 쓰지 않는다.
- 자리가 모자라면 행을 줄인다. 화면 안 안내 문구는 도움말 팝업에 이미 있으므로 폼에 또 두지 않는다.
- 화면을 자식으로 싣는 구조에서는 **실행 로그·안내 칸을 자식마다 두지 않는다** —
  자식은 `$p.getParent().getScope()` 로 부모의 칸 하나에 쓴다. 자식이 여럿이면 그 칸들이 화면을 뭉갠다.

## 6-4. 검색

- **대소문자를 구분하지 않는 것이 기본이다.** 사용자는 코드를 소문자로 치는데(`tpl024`)
  목록은 대문자(`TPL024`)인 일이 흔하다 — 구분하면 **있는 항목이 안 나오고 에러도 없어서**
  없는 것으로 오해하게 된다. 구분이 필요한 경우에만 옵션으로 켠다
  (combobox: `data-m-casesensitive="true"`).
- 같은 규칙을 쓰는 곳이 둘 이상이면(예: 포커스 시 필터 / 타이핑 시 필터) **함수 하나로 합친다.**
  따로 적으면 한쪽만 고쳐져 조용히 갈라진다.

## 6-5. 딤(모달 배경)·보조 칸

- **딤에 초점 흐림(`backdrop-filter: blur`)을 쓰지 않는다.** 「뒤쪽은 지금 못 만진다」는
  어둡게 덮는 것만으로 전달된다. 흐림을 얹으면 뒤 글자가 읽힐 듯 말 듯해 **눈이 계속 초점을
  맞추려 들고**, 오래 떠 있는 통신 진행 모달에서는 피로·어지러움으로 이어진다.
  예외는 **가리는 것이 목적인 화면**(자리 비움 잠금 등)뿐이다. 저사양 기기에서 비싸기도 하다.
- **목록의 행번호 칸은 고정폭으로 두고, 자릿수가 넘치면 글자를 축소해서 넣는다.**
  자릿수에 맞춰 칸을 넓히면 본문이 그만큼 밀려 스크롤 도중 들여쓰기·열이 흔들린다 —
  부수 정보가 본문 위치를 흔들면 앞뒤가 바뀐 것이다.
  ★ 축소의 기준점은 오른쪽이어야 하는데 **내용이 칸보다 넓으면 `text-align` 은 기준점을 잡지
  못한다**(오른쪽으로 넘친다) — 정렬이 아니라 flex 끝맞춤으로 붙인다.

## 6-6. 데이터는 정의 없이 그대로 붙인다 (데이터셋이 필요하면 어댑터)

- 기본은 **직접 바인딩**이다 — 서버가 준 JSON 을 컴포넌트에 그대로 넣는다. 사전 정의가 없다.
  저장할 행은 그리드가 이미 알고 있다: `getModifiedJSON()`(C/U/D 행만), `getCreateJSON`/`getUpdateJSON`/`getDeleteJSON`.
- 데이터셋 방식(넥사크로·웹스퀘어 등)에 익숙한 팀은 `data-m-type="dataset"` 어댑터를 쓸 수 있다. 두 가지 순서를 지원한다.
  - **데이터셋 우선(넥사크로식)**: 데이터셋이 자식 `<div data-m-col="…">` 로 데이터 구조를 선언하고(`data-m-label`·`data-m-coltype`·`data-m-default`·`data-m-required` — 데이터만, 표시 속성은 그리드 컬럼에),
    그리드·콤보가 `data-m-dataset="ds_id"` 로 붙는다. **폼은 그리드에 `data-m-refgrid` 로 붙고**, 폼이 데이터셋에 직접 붙는 건 단건(0번 행 = map)일 때뿐이다. 그리드는 종전대로 컬럼을 직접 선언하고 **컬럼 id 가 데이터셋 컬럼 id 와 같으면 매칭**된다 —
    그리드에만 있는 컬럼은 행의 그 키를 그대로 보여 주고, 데이터셋에만 있는 컬럼은 안 보이는 데이터로 실려 다닌다. 그리드는 데이터셋 하나에 하나만.
  - **그리드 우선**: 그리드가 컬럼을 갖고 데이터셋은 `data-m-grid="grd_id"` 로 그것을 가리킨다.
  - 이름으로 부르고(`$p.get('ds_emp')`) setData/getColumn/setColumn·addRow/insertRow/deleteRow·rowposition·getRowType/getRowTypeCode·
    findRow/findRowExpr/getCaseCount·getSum/getAvg/getMax/getMin·getModified·applyChange(저장 성공 뒤 확정)·validate 를 제공한다.
  - 들어오는 행은 선언대로 맞춰진다(없는 컬럼은 기본값, number 는 숫자). 선언에 없는 키는 그대로 통과한다(서버 계약 보존).
  ★ 그리드의 데이터를 **가리킬 뿐 사본을 만들지 않는다** — 데이터는 한 벌이다.
  - **단건**: 종류를 따로 두지 않는다 — 어느 데이터셋이든 **0번 행이 곧 단건**(웹스퀘어 dataMap 자리). 그리드 없이 폼만 붙은 데이터셋은 기본값 행 하나로 시작하고 양방향이며, `getMap()` 을 그대로 조회 body 로 보낸다(`getValue('키')`/`setValue('키', 값)` = 0번 행).
    데이터셋을 안 쓰는 화면은 `form.getRowJSON()` 으로 `data-m-ref` 필드를 한 번에 모은다(필드를 하나씩 읽지 않는다).
- **신규 화면의 표준은 직접 바인딩**이다. 어댑터는 이주 통로이지 권장 경로가 아니다 — 한 프로젝트에서 두 방식을 섞지 않는다.
- 데이터셋·트랜잭션 선언은 **루트 레이아웃 밖(`<body>` 바로 뒤)** 에 모아 둔다(§3). 소비자(그리드·폼·콤보)는 같은 화면 안에서 id 로 찾으므로 위치가 떨어져 있어도 연결된다.
- 통신도 선언형으로 할 수 있다: `data-m-type="transaction"`(`data-m-url`·`data-m-queryid` 또는 `data-m-insertqueryid/updatequeryid/deletequeryid`·`data-m-request`(단건은 body, 변경분은 list)·`data-m-response`·`data-m-then`)을 선언하고 `$p.get('tx_id').execute()` 만 부른다. 실제 통신은 `moca.$t.exe` 가 하며, 종전 직접 호출도 그대로 표준이다.

## 6-7. 스타일·폰트·CSS

- **CSS 는 두 층이다 — 엔진 CSS(제품) 와 프로젝트 CSS.**
  - **엔진 CSS**(`vendor/moca/css` — `moca.css`·`base.css`·`mobile.css`)는 MOCA 제품이다. 화면을 만들며 고치지 않는다
    (AI 에이전트는 쓰기가 거절된다). 엔진에 있어야 할 것이 없으면 마지막 보고에 「엔진에 필요한 것」으로 적는다.
  - **프로젝트 CSS**(프로젝트마다 한 파일 — 위치는 프로젝트 표준에 있다)가 그 프로젝트 화면의 모양을 소화한다.
    엔진 class·토큰에 없는 모양이 필요하면 **여기에 class 를 추가하거나 고치고, 화면에서는 그 class 만 고른다.**
    한 화면만 쓰면 화면 ID 접두(`.sam1032_step`) · 여러 화면이 쓰면 기능 이름.
  - **장식은 엔진에서 찾지 않는다.** 엔진에는 컴포넌트 37종(§3-1 표의 것들)만 있고 진행 막대·단계·타임라인·카드·배지·칩·아이콘·
    구분선·점·원 같은 **장식 컴포넌트는 없다** — 검색해도 0건이고, 이름을 바꿔 다시 찾으면 도구 한도에 걸려 판이 끊긴다.
    이런 것은 **바로** 프로젝트 CSS 에 class 로 만든다. `moca_find`·`moca_component` 는 쓰기로 정한 컴포넌트의 속성을 확인할 때만 쓴다.
    반응형은 같은 파일 안의 `@media` 로.
- 화면 HTML 의 인라인 `style` 은 `display:none/block` 같은 동적 제어와 컴포넌트가 요구하는 크기(`height:180px` 등)로 한정한다.
  입력형 컴포넌트의 폭은 인라인이 아니라 `data-m-width`(§6 입력형 크기 표준).
  JS 로 만드는 HTML 문자열도 같다 — `class` 로 고른다. 동적 색(순위·평균 등)도 값을 인라인에 넣지 말고 프로젝트 CSS 의 색 class 를 고른다.
  화면 `<style>` 은 쓰지 않는다 — 그 화면만의 모양도 프로젝트 CSS 에 화면 ID 접두 class 로 둔다.
- **`font-size` 10px·11px 는 쓰지 않는다** — 최소 12px, 본문·데이터 13px(권장 14px), 제목 14~16px. `0.75rem` 이하도 같다.
  `<em>`·`<i>`·`font-style: italic` 은 쓰지 않는다 — 강조는 `<span class="txt_blue">`.
- **같은 줄에 놓이는 컨트롤(input·달력·콤보·버튼)은 높이를 통일한다.** 토큰 하나(`--m-field-height`)가 정하므로 화면이 높이를 적지 않는다(배치 규칙은 §6-3-3).
  통일 범위는 한 줄이 아니라 그 화면에서 함께 보이는 컨트롤 전부다. 글자 배율을 쓰는 프로젝트는 높이도 `calc(기준px * var(--배율,1))` 로 잡는다.
- 색은 리터럴이 아니라 CSS 변수(`var(--c-*)`)로 쓴다 — **테마(`base.css`)에 있는 이름만**. 없는 이름에 리터럴 기본값을 붙여(`var(--c-bg-2, #2a2a2a)`) 쓰면 늘 그 리터럴만 나온다. 강조 배경(`--c-grid-selected` 등)을 쓰면 글씨도 짝(`--c-text-selected`)으로 맞춘다.
  아이콘을 `filter` 로 재색상하는 요소는 `background-color: transparent` 를 함께 준다(filter 는 배경까지 칠한다).
  **CSS 를 고쳤으면 다크·라이트(`theme-light`)·고대비(`theme-hc`) 세 테마에서 그 요소만 확인한다** — `<html>` 클래스를 토글하고
  200~300ms 뒤 computed 값을 읽는다(transition 중인 값을 바로 읽으면 이전 테마 값이 나온다).
- CSS 파일 형식: **선언 전체를 한 줄로**(`.a { padding: 20px; height: 100%; }`), `@media`·`@keyframes` 는 바깥만 여러 줄이고 안의 규칙은 한 줄.
  주석 `/* … */` 바로 위에는 빈 줄 하나. 예외는 `base.css` 의 `:root` 변수 블록(변수 하나당 한 줄).
- 완성 뒤 파일에서 `10px`·`11px`·`style="` 을 검색해 남은 것을 정리한다.

## 6-8. 팝업 화면(POP_*.html)

- 열기·읽기·닫기는 **전부 스코프 API** — `$p.openPop({url, title, width, data, callback})`, 팝업 안에서 `$p.getParameter()`,
  `$p.close(결과)`(확정) / `$p.close()`(취소). 전역 `popup.*` 은 화면에서 쓰지 않는다. `$p.close()` 는 탭에서도 동작하므로
  화면은 자기가 팝업인지 탭인지 알 필요가 없다. 돌려줄 값은 없지만 처리됐음을 알려야 하면 `$p.close(true)`.
- **높이는 「고정」과 「내용맞춤」 중 내용 길이로 고른다.**
  - 길이가 늘 비슷하면(검색+그리드, 정형 폼) 루트에 `data-m-height="430"` 처럼 기준높이를 준다.
  - **짧거나 들쭉날쭉하면(요약·안내·확인, 건수에 따라 늘어나는 목록) `data-m-height` 를 주지 않는다.**
    엔진이 내용만큼 키우고 `max-height:90vh` 에서 멈춘다. 고정으로 열면 **화면 절반이 빈칸**이 된다(실사고).
  - ⚠ 높이를 안 줬으면 레이아웃 토큰에 **`auto` 를 쓰지 않는다** — `auto` 는 남는 공간 채움이라
    부모가 auto 인 팝업에서 채울 공간이 0 이 되어 그 칸이 **에러 없이 통째로 사라진다**. `vfit:fit` 처럼 `fit`/`px` 로 짠다.
- **모바일(폭 768px 이하)에서 팝업은 화면을 꽉 채운다 — 표준.** 엔진(mobile.css)이 `width`·`data-m-height`·`max-height` 를 무시하고
  화면 전체로 열며 고정 높이 루트도 화면 높이로 늘린다(최대화 □ 는 감춘다). 화면이 모바일 팝업 크기를 따로 정하지 않는다 — 위아래 여백은 쓸 데가 없다.
- **한 팝업이 여러 상태를 갖는다면(실행 전/후, 연결 전/후) 화면을 나눈다.** 스크롤을 줄이는 가장 좋은 방법은
  스크롤을 잘 만드는 것이 아니라 보여 줄 것을 줄이는 것이다 — 상태마다 필요한 정보도 주된 행동도 다르다.
- 골격은 업무 화면과 같이 루트 레이아웃이고, 높이를 고정할 때는 **루트에 `data-m-height="기준높이"`** 를 준다
  (본문 + gap 15 + 버튼줄 28 에 5~10px 여유. 크면 빈 칸, 모자라면 마지막 행이 잘린다).
- **닫기는 푸터 한 곳** — 마지막 칸 `bd_modal_btns pop_btn_area` 에 `[선택]/[저장]`(`$p.close(결과)`) 과 `[닫기]`(`$p.close()`).
  팝업 머리줄은 제목 + 엔진이 다는 도구(ⓘ 도움말 — 몸통에 `panel_hint` 가 있을 때 · □ 최대화 · ✕)뿐이다. 화면이 머리줄에 단추를 넣지 않는다.
  **사용 안내는 팝업 안 `<div class="panel_hint">`(제목 `hint_title` + `ul`)에 적는다** — 몸통에서는 숨고 ⓘ 를 누르면 도움말 팝업으로 보인다.
- 팝업 안 폼·그리드에는 `data-m-label` 을 주지 않는다(제목은 헤더 한 곳 — 주면 제목이 둘, 카드가 한 겹 더, 접기 버튼이 뜬다).
  조회용 그리드는 `data-m-rowstatus="false" data-m-delcheck="false"`.
- 동시에 써야 하는 팝업(참조용 목록 등)은 `modal:'false'` 로 연다 — 모달은 「맨 위 하나만 쓴다」는 뜻이라 두 개를 겹쳐 열면 먼저 연 것이
  눌리지 않는다. 확인·저장처럼 끝내고 넘어가는 팝업은 모달(기본). 중첩 팝업은 id 없이 그냥 열면 된다(엔진이 부여).
- **그리드·그림이 주인공인 팝업은 화면을 거의 다 쓴다** — `width:'96vw'`, 루트 `data-m-height="calc(94vh - 100px)"`. 960·1200 같은 고정 폭으로 열어 칸이 잘리고 가로 스크롤이 생기면 안 된다.
  그림 여러 장은 줄바꿈·세로 스크롤 대신 남은 높이·폭에 맞춰 한 줄로(`object-fit:contain`) — 넘치면 스크롤이 아니라 줄여서 맞춘다.
- **목록 줄로 상세 팝업을 열 때 PC 는 더블클릭(`data-m-ondblclick`), 모바일(`moca.$g.getDevice()==='mobile'`)은 탭(`data-m-onrowselected`)** — PC 에서 한 번 누르면 줄만 고른다(고르기·복사·삭제하려고 누를 때마다 팝업이 뜨면 안 된다).
- **상세·미리보기는 화면 아래 칸으로 덧붙이지 않고 팝업으로 연다** — 그리드 아래에 그림·버튼 줄을 붙이면 그리드를 가려 행 고르기가 힘들다. 그리드에 `[보기]` 버튼 칸(`data-m-celltype="button"`)을 두고 팝업에서 보고 처리한다.
- 참조 구현 `POP_MENUSEARCH.html`·`POP_DEPT.html`.

## 7. 반응형

- **모바일 모드 = 뷰포트 ≤768px 또는 화면이 놓인 패널 폭 <768px(`.mdi_narrow`).** 둘 중 하나면 엔진이 **레이아웃 골격(세로 쌓기)까지**
  폼·그리드와 함께 모바일로 바꾼다 — 「안은 모바일, 골격은 PC」인 반쪽 화면은 없다. 화면은 폭을 따로 판정하거나 레이아웃을 CSS 로 고치지 않는다.
  h 레이아웃의 보조 칸이 모바일에서 갈 자리는 칸 마커(`data-m-mobileview="pop"` · `data-m-mobilehide` · `data-m-mobileheight`)로 정한다.
- 폭 기반 UI 분기는 `moca.$g.isMobileView(el)` 가 단일 판정 소스다. 창 폭(≤768px)과 **MDI 분할로 좁아진 패널**(`.mdi_narrow`)을
  한 번에 본다. `screen.width`·`matchMedia` 직접 호출·`.mdi_narrow` 개별 확인을 흩뿌리지 않는다.
  `moca.$g.getDevice()` 는 모니터 폭 기반이라 창 크기·패널 분할에 반응하지 않는다 — 기기 고유 기능(터치 등) 판별 전용이다.
- CSS 는 `@media (max-width:768px)` 블록과 `.mdi_narrow` 스코프 규칙을 **쌍으로** 쓴다(`mobile.css` 의 기존 패턴).
  전환 시 다시 그려야 하는 JS 렌더물(페이징 버튼 수 등)은 창 경계(`matchMedia` change)와 패널 경계 두 훅에 건다.
- PC 에서 `$p.openWin` 으로 연 브라우저 창 팝업은 「좁은 창」이지 모바일이 아니다 — 엔진이 `moca_pcwin` 표시를 달아 모바일 규칙을 끄고
  `isMobileView()` 도 같은 표시를 본다. 화면이 따로 판정하지 않는다.
- **글자는 커지고 사이 여백은 고정이다.** 글자 크기 배율을 올렸을 때 gap·margin 까지 같이
  부풀면 그 여백이 버튼을 밀어내 정작 눌러야 할 것이 찌그러진다. 여백은 고정 px,
  누르는 것(버튼·아이콘)은 글자를 따라 커지게 둔다.
- 좁아지면 **무엇을 먼저 줄일지 정한다.** 잘려도 알아볼 수 있는 것(제목)이 먼저 양보하고,
  잘리면 목적이 사라지는 것(경로·건수)은 지킨다. 한 줄에 안 들어간다고 줄바꿈으로 넘기지 말고
  한 줄 + `…` 로 자른다.

## 8. 확인 습관

- MOCA 의 잘못된 사용은 대부분 "조용한 오동작"(기본 스타일 렌더, 옵션 미적용,
  기본값 증발)으로 나타난다. 코딩 후 실제 브라우저 렌더 결과를 확인한다.
