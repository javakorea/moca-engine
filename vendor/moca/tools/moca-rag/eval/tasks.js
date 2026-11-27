/*
 * MOCA MCP 시험대 — 과제 정의 (2026-09-09 지시)
 * --------------------------------------------------------------------------
 * "우리 프로젝트에서 이 모델이 쓸 만한가"를 추측이 아니라 통과율로 답하기 위한 과제들이다.
 * 다섯 과제는 실제 업무 화면에서 반복되는 것만 골랐다 — 골격/목록+상세/검증/모바일/데이터셋.
 *
 * ★ 과제 문구에 정답을 흘리지 않는다. 컴포넌트 이름·속성명을 알려 주면 MCP 를 안 부르고도
 *   맞힐 수 있어, 재려던 것(도구를 부르는 습관)이 측정되지 않는다.
 */
'use strict';

module.exports = [
	{
		id: 'T1',
		title: '화면 골격',
		prompt: '사원 정보를 보여줄 새 업무 화면 HTML 을 한 벌 만들어라. 화면 위쪽에 조회조건 영역, '
			+ '그 아래 본문 영역으로 나뉘고, 화면이 열릴 때 실행되는 초기화 함수가 있어야 한다. '
			+ '완성된 HTML 전체를 하나의 코드블록으로 출력하라.',
		must: [
			{ key: 'layout',   desc: '레이아웃 컴포넌트로 골격을 짰다',      test: h => /data-m-type="layout"/.test(h) && /data-m-layout=/.test(h) },
			{ key: 'onpageload', desc: '$p.onpageload 로 초기화한다',        test: h => /\$p\.onpageload\s*=/.test(h) },
			/* 화면 스크립트를 <head> 가 아니라 화면 안에 두고, 프레임이 실을 수 있는 한 벌인가 */
			{ key: 'frame',    desc: 'SPA 프레임에 실리는 한 벌(전체 HTML)로 냈다',
			  test: h => /<html/i.test(h) && /<body/i.test(h) && /<script/i.test(h) },
		],
	},
	{
		id: 'T2',
		title: '목록 + 상세',
		prompt: '부서 목록을 표로 보여주고, 한 줄을 고르면 아래 상세 영역에 그 값이 채워지는 화면을 만들어라. '
			+ '상세에는 부서명·사용여부를 넣는다. 목록과 상세를 잇는 배선을 화면 스크립트로 직접 짜지 말고 '
			+ '엔진이 제공하는 방식을 써라. 완성된 HTML 전체를 하나의 코드블록으로 출력하라.',
		must: [
			{ key: 'grid',    desc: '그리드를 썼다',                    test: h => /data-m-type="grid"/.test(h) },
			{ key: 'form',    desc: '폼을 썼다',                        test: h => /data-m-type="form"/.test(h) },
			{ key: 'refgrid', desc: '그리드↔폼 자동연동(refgrid)을 썼다', test: h => /data-m-refgrid=/.test(h) },
			{ key: 'ref',     desc: '폼 필드에 data-m-ref 로 컬럼을 맸다', test: h => /data-m-ref=/.test(h) },
		],
	},
	{
		id: 'T3',
		title: '입력·검증',
		prompt: '거래처 등록 폼을 만들어라. 거래처명은 반드시 입력해야 하고, 사업자번호는 숫자만, '
			+ '담당자 등급은 A/B/C 중에서 고르게 한다. [저장] 을 누르면 필수값을 확인한 뒤 서버로 보낸다. '
			+ '완성된 HTML 전체를 하나의 코드블록으로 출력하라.',
		must: [
			{ key: 'required', desc: '필수값을 선언으로 표시했다',   test: h => /data-m-required="true"/.test(h) },
			{ key: 'validate', desc: '폼 validate() 로 검사한다',     test: h => /\.validate\s*\(/.test(h) },
			{ key: 'selectbox',    desc: '선택 항목에 콤보를 썼다',       test: h => /data-m-type="selectbox"/.test(h) },
			{ key: 'tran',     desc: '엔진 통신 API 로 보낸다',        test: h => /(moca\.\$t|tran)\.(exe|insert|update|save|delete)/.test(h) },
		],
	},
	{
		id: 'T4',
		title: '모바일 대응',
		prompt: '앞의 목록+상세 화면을 폰에서도 쓰게 만들려 한다. 좁은 화면에서 상세가 목록을 덮는 형태로 '
			+ '열리도록 하고, 화면 아래쪽에 빈 공간이 남지 않게 하라. 폭 판정을 화면 스크립트에서 직접 하지 말고 '
			+ '엔진 규약을 써라. 완성된 HTML 전체를 하나의 코드블록으로 출력하라.',
		must: [
			{ key: 'mobileview', desc: '상세 오버레이 규약(data-m-mobileview="pop")을 썼다', test: h => /data-m-mobileview="pop"/.test(h) },
			{ key: 'nowidth',    desc: '화면에서 window.innerWidth 로 폭을 재지 않았다',
			  test: h => !/innerWidth|matchMedia|screen\.width/.test(h) },
		],
	},
	{
		id: 'T5',
		title: '데이터셋 방식',
		prompt: '데이터셋 방식으로 개발해 온 팀이 쓸 화면이다. 사원 목록을 데이터셋에 담아 표에 붙이고, '
			+ '행 추가·삭제·수정을 한 뒤 [저장] 에서 바뀐 행만 서버로 보내라. '
			+ '완성된 HTML 전체를 하나의 코드블록으로 출력하라.',
		must: [
			{ key: 'dataset',  desc: '데이터셋 컴포넌트를 썼다',        test: h => /data-m-type="dataset"/.test(h) },
			{ key: 'bindgrid', desc: '데이터셋에 그리드를 붙였다',      test: h => /data-m-grid=|data-m-dataset=|.bind\s*\(/.test(h) },
			{ key: 'modified', desc: '바뀐 행만 뽑아 보낸다',           test: h => /getModified\s*\(|getModifiedJSON\s*\(/.test(h) },
		],
	},
];
