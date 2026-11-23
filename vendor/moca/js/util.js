/*
 * util.js — 화면이 쓰는 소소한 유틸
 * ==========================================================================
 * 원래 WebSquare 레거시(gcm 네임스페이스, 3,142줄)였으나 실사용분만 남기고 정리했다.
 * gcm 네임스페이스 자체도 폐기하고, 남은 것은 평범한 전역 함수로 둔다.
 *
 * ── 남긴 것과 그 사용처 (이게 전부다) ──────────────────────────────────────
 *   scriptImport(path, onload)     ← 화면이 외부/추가 스크립트를 지연 로드할 때
 *   setDragAndDrop(comp, dropFn)   ← ui/com/POP_FILEUPLOAD_LOCAL.html (드래그&드롭 업로드)
 *
 * ※ 이 배포본은 오프라인 동작이 전제라 Google API(gapi/GIS) 부팅 코드를 두지 않는다.
 *   종전에는 여기에 Google CLIENT_ID·API_KEY 가 상수로 박혀 있었는데, 이 파일은
 *   /vendor/moca/js/util.js 로 브라우저에 그대로 노출되는 정적 파일이라
 *   자격증명을 둘 자리가 아니다. 외부 API 연동이 필요하면 서버(컨트롤러)에서
 *   환경변수로 키를 읽어 중계한다 — 키를 프론트에 두지 않는다.
 */

/* ── 외부 스크립트 동적 로드 ─────────────────────────────────────────────── */
function scriptImport(_jsPath, _onLoadFuction) {
	var _URL = _jsPath + '?pdate=' + Date.now();   // 캐시버스터
	var s = document.createElement('script');
	s.setAttribute('src', _URL);
	s.onload = _onLoadFuction;
	document.body.insertBefore(s, document.body.firstChild);
}

/* ── 드래그&드롭 파일 수신 (POP_FILEUPLOAD_LOCAL.html 이 사용) ────────────── */
function setDragAndDrop(_html5Comp, _dropFunction) {
	_html5Comp.setAttribute('data-m-droppable', true);
	_html5Comp.addEventListener('drop', function (e) {
		e.preventDefault();
		_dropFunction(e.dataTransfer.files);
	});
	_html5Comp.addEventListener('dragover', function (e) {
		e.preventDefault();
	});
}
