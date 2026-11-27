# MOCA

**MOCA는 업무 화면용 프론트엔드 UI/UX 프레임워크입니다.**
그리드, 폼, 레이아웃, MDI, 팝업, 문서 뷰어 같은 업무 컴포넌트를 HTML 속성(`data-m-type`)으로 선언하면 엔진이 그립니다.

- **표준 HTML·CSS·JavaScript 그대로** — XML 변환도, 전용 런타임도, 빌드도 없습니다. 소스가 곧 런타임입니다.
- **프론트엔드만** — JSP·PHP·ASP.NET·Node 등 어떤 서버든 JSON 요청·응답만 맞추면 됩니다.
- **가볍습니다** — 코어만 먼저 싣고, 컴포넌트는 화면이 쓸 때 불러옵니다.
- **대용량** — 그리드와 트리는 가상 렌더링이라 화면에 보이는 행만 그립니다.
- **문서 뷰어(AnyView)** — PDF·워드·엑셀·PPT·한글(HWPX/HWP)·ZIP·텍스트를 서버 변환 없이 브라우저에서 엽니다.

## 바로 실행해 보기

빌드나 설치 없이 정적 웹서버 하나면 됩니다.

```bash
git clone https://github.com/javakorea/moca-engine.git
cd moca-engine
python -m http.server 8000      # 또는 npx serve .
```

브라우저에서 <http://localhost:8000/examples/index.html> 을 엽니다. 그리드와 상세 폼이 뜨고, 행을 누르면 폼이 그 행으로 바뀝니다.

> `file://` 로 열면 브라우저가 화면 파일을 읽지 못합니다. 꼭 웹서버로 엽니다.

## 화면 한 장의 모양

```html
<script>
$p.onpageload = function () {
	$p.get('grd_user').drawGrid([
		{ ID: 'U001', NAME: '김하나', DEPT: '개발팀' },
		{ ID: 'U002', NAME: '이두리', DEPT: '디자인팀' }
	]);
};
</script>
<body>
	<div data-m-type="layout" data-m-layout="h6:4">
		<div data-m-layout-part="1" data-m-type="grid" id="grd_user" data-m-autoselectfirst="true">
			<div data-m-col="ID"   data-m-label="아이디"></div>
			<div data-m-col="NAME" data-m-label="이름" data-m-sortable="true"></div>
			<div data-m-col="DEPT" data-m-label="부서" data-m-filterable="true"></div>
		</div>
		<div data-m-layout-part="2" data-m-type="form" id="fom_user" data-m-refgrid="grd_user">
			<!-- 행을 고르면 data-m-ref 가 같은 칸이 저절로 채워집니다 -->
		</div>
	</div>
</body>
```

화면 함수는 모두 `$p` 아래에 둡니다. 화면마다 스코프가 나뉘어, 한 SPA 안에 여러 화면을 열어도 변수가 섞이지 않습니다.
서버 호출은 `tran.exe({ url, data, callback })` 하나로 합니다.

## 폴더

| 경로 | 내용 |
|---|---|
| `vendor/moca/js/` | 엔진 코어(`moca.js`)와 컴포넌트 |
| `vendor/moca/plugins/` | 써드파티 래퍼(PDF·이미지·엑셀·워드·PPT·한글 뷰어, 차트, 에디터) |
| `vendor/moca/css/`, `images/`, `fonts/` | 테마·아이콘·글꼴 |
| `vendor/moca/js/catalog.js` | **컴포넌트 API 카탈로그**(속성·이벤트·메서드 전체) |
| `vendor/moca/docs/` | 개발자 가이드(`moca-guide.html`)·API 문서(`moca-api.html`) |
| `vendor/moca/docs/studio/` | **MOCA Studio** — 브라우저에서 도는 웹 IDE(GitHub 저장소 열기·편집·커밋, MOCA 자동완성, 레이아웃 디자인뷰) |
| `vendor/moca/tools/` | 카탈로그 검색·화면 검사(lint)·배포본 빌드·VS Code IntelliSense |
| `vendor/moca/tools/moca-rag/` | **AI 코딩 도구용 MCP 서버** — Claude Code·Cursor·Copilot 이 MOCA 규칙·컴포넌트 API·가이드를 검색하며 코딩하게 한다(node 하나, 의존성 0). 등록법은 `설치방법.txt` |
| `vendor/<라이브러리>/` | 엔진이 쓰는 써드파티(PDF.js, SheetJS, ECharts 등) |
| `examples/` | 서버 없이 도는 예제 |

컴포넌트를 찾을 때:

```bash
node vendor/moca/tools/catalog-find.js 체크박스     # 이름·속성·설명 검색
node vendor/moca/tools/catalog-find.js --list       # 전체 목록
```

## 문서

- 개발자 가이드: `vendor/moca/docs/moca-guide.html` (웹: <https://teammoca.co.kr/vendor/moca/docs/moca-guide.html>)
- API 문서: `vendor/moca/docs/moca-api.html`
- MOCA Studio(웹 IDE): `vendor/moca/docs/studio/index.html` (웹: <https://teammoca.co.kr/vendor/moca/docs/studio/index.html>) — 정적 서버로 열고 GitHub 개인 액세스 토큰으로 저장소를 연다
- 홈페이지: <https://teammoca.co.kr>

## 후원

MOCA는 개인이 만들고 있습니다. 도움이 되셨다면 후원으로 개발을 이어 갈 수 있게 해 주세요.

[![Sponsor](https://img.shields.io/badge/Sponsor-%E2%9D%A4-ea4aaa?logo=githubsponsors)](https://github.com/sponsors/javakorea)

→ <https://github.com/sponsors/javakorea>

## 라이선스

[MIT](LICENSE) © teammoca.
`vendor/` 아래 써드파티 라이브러리는 각자의 라이선스를 따릅니다(목록은 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)).
