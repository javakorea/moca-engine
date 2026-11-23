/**
 * @license Copyright (c) 2003-2023, CKSource Holding sp. z o.o. All rights reserved.
 * For licensing, see https://ckeditor.com/legal/ckeditor-oss-license
 */

CKEDITOR.editorConfig = function( config ) {
	// Define changes to default configuration here.
	// For complete reference see:
	// https://ckeditor.com/docs/ckeditor4/latest/api/CKEDITOR_config.html
	config.versionCheck = false;

	// The toolbar groups arrangement, optimized for two toolbar rows.
	config.toolbarGroups = [
		{ name: 'clipboard',   groups: [ 'clipboard', 'undo' ] },
		{ name: 'editing',     groups: [ 'find', 'selection', 'spellchecker' ] },
		{ name: 'links' },
		{ name: 'insert' },
		{ name: 'forms' },
		{ name: 'tools' },
		{ name: 'document',	   groups: [ 'mode', 'document', 'doctools' ] },
		{ name: 'others' },
		'/',
		{ name: 'basicstyles', groups: [ 'basicstyles', 'cleanup' ] },
		{ name: 'paragraph',   groups: [ 'list', 'indent', 'blocks', 'align', 'bidi' ] },
		{ name: 'styles' },
		{ name: 'colors' },
		{ name: 'about' }
	];

	// 일반 편집용 기본 툴바
	config.toolbar_Default = [
		['Bold', 'Italic', 'Underline', 'Strike', '-', 'TextColor', 'BGColor'],
		['NumberedList', 'BulletedList', '-', 'Outdent', 'Indent'],
		['JustifyLeft', 'JustifyCenter', 'JustifyRight'],
		['Link', 'Unlink'],
		['Image', 'Table', 'HorizontalRule'],
		['Styles', 'Format', 'FontSize'],
		['Undo', 'Redo'],
		['Source', 'Maximize']
	];

	// 모바일용 간소화 툴바
	config.toolbar_Mobile = [
		['Bold', 'Italic', 'Underline', 'Strike'],
		['NumberedList', 'BulletedList'],
		['Link', 'Unlink'],
		['Source']
	];

	// Remove some buttons provided by the standard plugins, which are
	// not needed in the Standard(s) toolbar.
	config.removeButtons = 'Underline,Subscript,Superscript';

	// Set the most common block elements.
	config.format_tags = 'p;h1;h2;h3;pre';

	// Simplify the dialog windows.
	config.removeDialogTabs = 'image:advanced;link:advanced';
};

// 패널 iframe(스타일/문단 드롭다운) 다크 테마 주입
// 패널은 별도 iframe으로 로드되어 외부 CSS가 차단됨 → prototype 패치로 iframe 내부에 직접 주입
CKEDITOR.on( 'instanceReady', function() {
	if ( CKEDITOR._darkPanelPatched || !CKEDITOR.ui || !CKEDITOR.ui.panel ) return;
	CKEDITOR._darkPanelPatched = true;

	var orig = CKEDITOR.ui.panel.prototype._onLoad;
	CKEDITOR.ui.panel.prototype._onLoad = function() {
		orig.apply( this, arguments );
		try {
			var doc = this.document.$;
			var s   = doc.createElement( 'style' );
			s.textContent =
				/* 패널 iframe body — editor.css의 기본 흰 배경 덮어씌우기 */
				'body,html{background:#141f29!important;color:#e2e8f0!important;margin:0!important}' +
				/* 패널 컨테이너 */
				'.cke_panel{background-color:#141f29!important;border:1px solid #1e2f3d!important}' +
				/* 그룹 제목 (블록 스타일 등) */
				'.cke_panel_grouptitle{background:#0f1a23!important;color:#8fa8bc!important;border-bottom:1px solid #1e2f3d!important}' +
				/* 목록 항목 기본 */
				'.cke_panel_listItem a{color:#e2e8f0!important;text-decoration:none!important}' +
				/* 목록 항목 hover/선택/focus/active — editor.css의 #e9e9e9 덮어씌우기 */
				'.cke_panel_listItem.cke_selected a,' +
				'.cke_panel_listItem a:hover,' +
				'.cke_panel_listItem a:focus,' +
				'.cke_panel_listItem a:active{background-color:#1e3040!important;color:#e2e8f0!important}';
			doc.head.appendChild( s );
		} catch ( e ) {}
	};
}, null, null, 1 );
