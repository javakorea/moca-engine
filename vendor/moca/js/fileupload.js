
const fileUploadProto = {
    
    /** DB에서 파일 목록 조회 후 그리드 표시 */
    load(contentId) {
        this._contentId    = contentId;
        this._pendingFiles = [];
        var self = this;
        var selectQuery = this._selectQuery;
        moca.$t.exe({
            url: moca.$g.apiUrl('select'),      /* mconfig.api 로 바꿀 수 있다(엔진에 서버 규약 고정 금지) */
            data: { queryId: selectQuery, body: { CONTENT_ID: String(contentId) } },
            callback: function(res) {
                self._savedFiles = res[selectQuery] || res.list1 || [];
                self._drawList();
            }
        });
    },

    /** 외부에서 데이터 직접 세팅 (이미 조회된 결과 재활용 시) */
    setData(savedFiles, contentId) {
        this._contentId    = contentId;
        this._savedFiles   = savedFiles || [];
        this._pendingFiles = [];
        this._drawList();
    },

    /** 저장: 삭제선택(☑='D') 파일 delete + 기존 파일 desc update + 신규 파일 insert.
     *  삭제는 data-m-deletequery 를 선언한 화면에서만 수행한다(save.do 의 "deleteQueryId 미선언 시
     *  D행 스킵" 규약과 동일 — 자체 삭제 엔드포인트를 쓰는 화면(TPL021)이 기본 쿼리로 엉뚱한
     *  테이블을 지우지 않도록 기본값을 두지 않는다). 대기(_PENDING) 파일의 ☑ 는 insert 제외로 처리.
     *  Promise 반환 → await fileGrid.save(id) 로 순차 처리 가능. done 콜백도 계속 지원(호환). */
    save(contentId, done) {
        var gridList      = this._grid.list || [];
        var isDel         = function(r) { return !!(r._system && r._system.status === 'D'); };
        var existingFiles = gridList.filter(function(r) { return !r._PENDING && r.FILE_IDX && !isDel(r); });
        var deleteFiles   = gridList.filter(function(r) { return !r._PENDING && r.FILE_IDX && isDel(r); });
        var pendingFiles  = gridList.filter(function(r) { return r._PENDING && !isDel(r); });
        this._pendingFiles = [];

        var updateQuery = this._updateQuery;
        var insertQuery = this._insertQuery;
        var deleteQuery = this._deleteQuery;

        function doDelete() {
            if (!deleteFiles.length) return Promise.resolve();
            if (!deleteQuery) {
                // 선언 없이 ☑ 만 체크된 경우 — 조용히 사라지면 "저장했는데 안 지워짐" 으로만 보이므로 경고를 남긴다
                console.warn('[moca fileupload] 삭제선택 행이 있으나 data-m-deletequery 미선언 — 삭제를 건너뜁니다.');
                return Promise.resolve();
            }
            return moca.$t.exe({
                url: moca.$g.apiUrl('save'),       /* mconfig.api 로 바꿀 수 있다 */
                data: {
                    deleteQueryId: deleteQuery,
                    list: deleteFiles.map(function(r) {
                        return { _system: { status: 'D' }, FILE_IDX: r.FILE_IDX, CONTENT_ID: r.CONTENT_ID };
                    })
                }
            });
        }

        function doUpdate() {
            if (!existingFiles.length) return Promise.resolve();
            return moca.$t.exe({
                url: moca.$g.apiUrl('save'),       /* mconfig.api 로 바꿀 수 있다 */
                data: {
                    updateQueryId: updateQuery,
                    list: existingFiles.map(function(r) {
                        return { _system: { status: 'U' }, FILE_IDX: r.FILE_IDX, CONTENT_ID: r.CONTENT_ID, FILE_DESC: r.FILE_DESC || '' };
                    })
                }
            });
        }

        function doInsert() {
            if (!pendingFiles.length) return Promise.resolve();
            return moca.$t.exe({
                url: moca.$g.apiUrl('save'),       /* mconfig.api 로 바꿀 수 있다 */
                data: {
                    insertQueryId: insertQuery,
                    list: pendingFiles.map(function(f) {
                        return {
                            _system:       { status: 'C' },
                            CONTENT_ID:    String(contentId),
                            FILE_NAME:     f.FILE_NAME  || '',
                            FILE_PATH_SUB: f.FILE_ID    || '',
                            FILE_SIZE:     String(f.FILE_SIZE || 0),
                            FILE_ID:       f.FILE_ID    || '',
                            FILE_DESC:     f.FILE_DESC  || ''
                        };
                    })
                }
            });
        }

        // 삭제→수정→신규 순차 실행 후 done 콜백 호출(콜백형 호환). Promise 반환으로 await 도 지원.
        return doDelete().then(doUpdate).then(doInsert).then(function() {
            if (typeof done === 'function') done();
        });
    },

    /** 수정/읽기 모드 전환 (파일업로드 버튼 show/hide) */
    setEditable(flag) {
        let grd = this._grid;
        let btn = grd.getToolbarObj (this._btnAddId);
        if(btn){
            if(flag === true){
                btn.show();
            }else{
                btn.hide();
            }
        }
    },

    /** 그리드 및 내부 상태 초기화 */
    reset() {
        this._pendingFiles = [];
        this._savedFiles   = [];
        this._contentId    = null;
        this._applyHeight(0);
        this._grid.drawGrid([]);
    },

    /** 현재 그리드 데이터 목록 반환 */
    getList() {
        return this._grid.list || [];
    },

    /** 업로드 팝업 열기 — 화면의 자체 버튼에서 바로 띄울 때 사용한다.
     *  (툴바 [파일업로드] 버튼 없이 "파일추가" 한 번으로 팝업까지 여는 화면용 — 예: TPL021) */
    openUploadPopup() {
        this._openUploadPopup();
    },

    /** 내부: 파일업로드 팝업 열기.
     *  data-m-onuploadclick 이 선언돼 있으면 팝업을 열기 전에 화면 핸들러를 부르고,
     *  **false 를 반환하면 팝업을 열지 않는다**(업로드 차단 — 데모 화면 제한 등).
     *  툴바 [파일업로드] 버튼과 공개 API openUploadPopup() 이 모두 이 경로를 타므로 훅은 여기 한 곳. */
    _openUploadPopup() {
        var self = this;

        if (this._onUploadClick) {
            var _fn = moca.$g.resolveFn(this._onUploadClick);
            if (typeof _fn !== 'function') {
                console.warn('[moca fileupload] data-m-onuploadclick 핸들러를 찾을 수 없습니다:', this._onUploadClick);
            } else if (_fn(this) === false) {
                return;   // 화면이 취소 — 팝업 열지 않음
            }
        }

        popup.open({
			id : "POP_"+self.id,
            type:   'POPUP',
            modal:  'true',
            url:    self._uploadUrl,
            title:  '파일업로드',
            width:  '480px',
            height: '460px',
            data:   { boardIdx: self._contentId, folder: self._folder || '' },
            callback: function(savedList) {
                if (!savedList || !savedList.length) return;

				self._pendingFiles = self._pendingFiles.concat(savedList);
                self._drawList();
            }
        }, moca.$g.getScope(self));   // 여는 스코프는 DOM 으로 확정 — 포커스 추측 금지(popup.js 주석)
    },

    /** 내부: savedFiles + pendingFiles 병합하여 그리드 렌더링 */
    _drawList() {
        var savedFiles   = this._savedFiles   || [];
        var pendingFiles = this._pendingFiles  || [];
        var contentId    = this._contentId;

        /* 행번호(ROW_NUM)는 데이터로 넣지 않는다 — 자동 행번호 컬럼이 표시함수(moca.$g.rownum)로
           행 위치에서 계산한다. 삭제선택은 자동 DEL_CHK 컬럼(체크 시 'Y')이 담당한다. */
        var saved = savedFiles.map(function(f, i) {
            return Object.assign({}, f, {
                FILE_IDX_VIEW: f.FILE_IDX
            });
        });
        var pending = pendingFiles.map(function(f, i) {
            var sz  = f.fileSize || 0;
            var fmt = sz < 1024       ? sz + ' Byte'
                    : sz < 1048576    ? (sz / 1024).toFixed(1)    + ' KB'
                    : sz < 1073741824 ? (sz / 1048576).toFixed(1) + ' MB'
                    :                   (sz / 1073741824).toFixed(1) + ' GB';
            return {
                _PENDING:      true,
                FILE_IDX:      '',
                FILE_IDX_VIEW: '대기',
                CONTENT_ID:    String(contentId || ''),
                FILE_NAME:     f.orgFileNm  || f.FILE_NAME  || '',
                FILE_SIZE:     String(sz),
                FILE_SIZE_FMT: fmt,
                FILE_ID:       f.saveFileNm || f.FILE_ID    || '',
                FILE_DESC:     ''
            };
        });
        // 파일 수에 따라 높이 조절 (그리드 가상스크롤 계산 전에 적용)
        this._applyHeight(saved.length + pending.length);
        this._grid.drawGrid(saved.concat( moca.$t.getResList({"list1":pending},'a').a ));
    },

    /**
     * 내부: 첨부 개수에 따라 컴포넌트 높이 조절
     *  - 0개: 버튼(툴바)영역만 노출
     *  - 1개 이상: 헤더 + 최대 2행까지 노출, 나머지는 그리드 내부 스크롤
     *
     * `data-m-autoheight="false"` 면 이 접고/펴기를 하지 않는다 — 첨부 개수와 무관하게
     * 박스 형태를 유지하고 높이는 CSS/레이아웃이 정한다(파일 목록이 늘 보여야 하는 화면용).
     */
    _applyHeight(n) {
        if (this._autoHeight === false) return;

        var TOOLBAR_H = 38, HEADER_H = 32, ROW_H = 30, HSCROLL = 14;
        if (n === 0) {
            this.el.style.height = (TOOLBAR_H + 2) + 'px';
        } else {
            this.el.style.height = (TOOLBAR_H + HEADER_H + Math.min(n, 2) * ROW_H + HSCROLL) + 'px';
        }
    }
};

/*
 * FileUpload — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 * 상태(_pendingFiles/_savedFiles/_grid 등)는 인스턴스에 보유한다.
 */
class FileUpload extends Component {
  constructor(div) {
    super(div);                                       // this.el = div, this.id = div.id
    Object.setPrototypeOf(div, FILEUPLOAD_EL_FACADE); // 레거시 인라인 핸들러(id._openUploadPopup 등) 지원
    div._comp = this;

    var id         = this.id;
    var label      = div.getAttribute('data-m-label')     || '첨부파일';
    /* 업로드 팝업 — 우선순위: 화면(data-m-uploadurl) > 프로젝트 설정(mconfig.fileUploadPopup) > 관례 유도.
       ★ 엔진에 '/system/demo/...' 같은 **프로젝트 경로를 박지 않는다**(§62·§37 원칙). 종전 기본값이
         엔진에 하드코딩돼 있어, demo 가 아닌 프로젝트는 엔진이 남의 화면을 가리키고 있었다(2026-08-03).
       유도 규칙은 현재 화면 경로에서 프로젝트 루트를 뽑아 표준 위치를 만든다 —
         /system/<프로젝트>/... → /system/<프로젝트>/ui/com/POP_FILEUPLOAD_LOCAL.html
       Drive 업로드처럼 다른 팝업을 쓰려면 프로젝트가 mconfig.fileUploadPopup 로 정하거나 화면이 명시한다. */
    var uploadUrl  = div.getAttribute('data-m-uploadurl')
                  || (window.mconfig && mconfig.fileUploadPopup)
                  || (function () {
                        var m = /^(\/system\/[^/]+)\//.exec(location.pathname);
                        return (m ? m[1] : '') + '/ui/com/POP_FILEUPLOAD_LOCAL.html';
                     })();
    // 파일목록 조회/저장 queryId — 프로젝트별 파일 테이블을 쓰려면 화면이 오버라이드한다(기본값 = 기존 하드코딩 값)
    var selectQuery = div.getAttribute('data-m-selectquery') || 'selectTerpFileGrid';
    var insertQuery = div.getAttribute('data-m-insertquery') || 'insertTerpFile';
    var updateQuery = div.getAttribute('data-m-updatequery') || 'updateTerpFileDesc';
    // 삭제 queryId — ★ 기본값 없음(선언한 화면만 save() 가 삭제선택('D') 행을 삭제한다).
    //   기본값을 두면 자체 삭제 엔드포인트를 쓰는 화면(TPL021 등)이 [저장] 때 demo 기본 테이블을 지운다.
    var deleteQuery = div.getAttribute('data-m-deletequery') || '';
    // 더블클릭 기본동작 = 해당 행 파일 다운로드(mocaFileUploadDblDownload). 화면이 data-m-ondblclick 을
    // 지정하면 그것으로 덮어쓴다(오버라이드). → 화면마다 다운로드 핸들러를 반복 정의할 필요 없음.
    var onDblClick = div.getAttribute('data-m-ondblclick') || 'mocaFileUploadDblDownload';
    /* 업로드 팝업 열기 직전 화면 훅 — false 반환 시 취소(§34-3). 업로드를 막아야 하는 화면용
       (예: 공개 데모 화면 — 버튼은 보여 컴포넌트를 설명하되 누르면 제한 안내). */
    var onUploadClick = div.getAttribute('data-m-onuploadclick') || '';
    /* 올릴 곳 — 업로드 팝업에 그대로 넘긴다(팝업·서버가 해석. 예: 드라이브 폴더 ID). 비우면 팝업 기본 */
    var folder = div.getAttribute('data-m-folder') || '';
    /* 삭제선택(☑) 컬럼 on/off — 내부 그리드의 특수컬럼 규약(§24)을 그대로 위임한다.
       "false" 면 ☑ 자체가 없어 D행이 생기지 않는다(삭제를 아예 막는 화면용). */
    var delCheck = div.getAttribute('data-m-delcheck') || '';
    var linkCopy = div.getAttribute('data-m-linkcopy') || '';
    /* 즉시 삭제(2026-10-16 메일쓰기) — [저장] 단계가 없는 화면용. 함수 이름을 주면 ☑ 대신 줄마다 [✕] 버튼을 두고,
       누르면 fn(row, comp) 를 불러(서버 삭제) 성공하면 그 줄을 목록에서 뺀다. fn 은 false·Promise(false) 로 취소할 수 있다.
       D 표시가 생기지 않으므로 행상태(S)·삭제선택(☑) 특수컬럼은 만들지 않는다 */
    var onDelete = div.getAttribute('data-m-ondelete') || '';
    if (onDelete) delCheck = 'false';
	var scopeId	   = (div.getAttribute('data-m-scopeid')) || moca.$g.getScope(div).scopeId;
    var gridId   = id + '__g';
    var btnAddId = 'btnAdd';

    // 첨부 개수에 따라 높이를 접고 펴는 것이 기본. "false" 면 박스 형태로 고정(높이는 CSS/레이아웃이 결정)
    this._autoHeight   = (div.getAttribute('data-m-autoheight') !== 'false');
    this._pendingFiles = [];
    this._savedFiles   = [];
    this._contentId    = null;
    this._uploadUrl    = uploadUrl;
    this._selectQuery  = selectQuery;
    this._insertQuery  = insertQuery;
    this._updateQuery  = updateQuery;
    this._deleteQuery  = deleteQuery;
    this._onUploadClick = onUploadClick;
    this._folder       = folder;
    this._onDelete     = onDelete;
    this._gridId       = gridId;
    this._btnAddId     = btnAddId;

    /* 행상태(S)·행번호(No)·삭제선택(☑) 특수컬럼은 선언하지 않는다 — Grid 가 표준 순서·표준 아이콘으로
       자동 주입한다(grid.js _injectAutoCols, §24). 여기서 직접 만들면 그 자동 주입이 "이미 있다"고
       판단해 건너뛰어, 일반 그리드와 컬럼 순서·모양이 어긋난다(실제로 순번에 아이콘이 안 붙고
       삭제선택이 순번 앞에 오는 상태였다 — 2026-08-03). */
    /* 파일명 앞 [형식] 컬럼 — 확장자 배지(색 칩 + 확장자 글자, 2026-08-27 지시).
       그림 아이콘 대신 배지를 쓴다: 확장자마다 아이콘 파일을 만들면 새 형식이 올 때마다 그림이
       필요하지만, 배지는 글자가 곧 내용이라 어떤 확장자든 그대로 보인다(색은 형식군별 관례색). */
    /* 보이는 컬럼 순서 = [순번(그리드 특수컬럼)] 아이콘 · 파일명 · 파일크기 · ID · 설명(2026-10-16 지시).
       설명만 폭을 비워 남는 폭을 채운다 — 나머지는 고정 폭이라 넓은 화면에서도 파일명이 밀려나지 않는다 */
    var colArray = [
        {"width":"0px", "data-m-hide":"true"},
        {"width":"0px", "data-m-hide":"true"},
        {"width":"0px", "data-m-hide":"true"},
        {"width":"24px"},
        {"width":"320px"},
        {"width":"60px"},
        {"width":"100px", "data-m-mobilehide":"true"},
        {}
    ];
    var thArray = [
        {"label":"IDX"},
        {"label":"FILE_ID"},
        {"label":"CONTENT_ID"},
        {"label":""},   /* 아이콘 폭(24px)에 맞춘 컬럼 — 라벨을 넣으면 잘려 보인다 */
        {"label":"파일명"},
        {"id":"FILE_SIZE_FMT","label":"파일크기"},
        {"label":"ID"},
        {"label":"설명"},
    ];

    var tdArray = [
        {"id":"FILE_IDX",      [$$grid.celltype]:$$grid.$celltype.input,    [$$grid.readonly]:"true"},
        {"id":"FILE_ID",       [$$grid.celltype]:"input",    [$$grid.readonly]:"true"},
        {"id":"CONTENT_ID",    [$$grid.celltype]:"input",    [$$grid.readonly]:"true"},
        {"id":"FILE_TYPE",     [$$grid.celltype]:"input",    [$$grid.readonly]:"true", "class":"tac moca_cell_slim",
                               "data-m-displayfunction":"mocaFileTypeBadge"},
        {"id":"FILE_NAME",     [$$grid.celltype]:"input",    [$$grid.readonly]:"true", "class":"tal"},
        {"id":"FILE_SIZE_FMT", [$$grid.celltype]:"input",    [$$grid.readonly]:"true", "class":"tar"},
        {"id":"FILE_IDX_VIEW", [$$grid.celltype]:"input",    [$$grid.readonly]:"true", "class":"tac"},
        {"id":"FILE_DESC",     [$$grid.celltype]:"input",    [$$grid.readonly]:"true", [$$.class]:"tal"}
    ]

    /* 모바일 전용 다운로드 버튼 컬럼 — 모바일엔 더블클릭이 없어 다운로드 경로가 아예 없었다(2026-08-19).
       버튼에 보이는 건 다운로드 아이콘이고 라벨 "받기" 는 접근성 이름으로만 남는다(moca.css 가 font-size:0).
       그리드는 모바일에서 dblclick 을 바인딩하지 않고(오버레이 click = 스와이프 스크롤, grid.js §50)
       PC 의 "셀 더블클릭 = 다운로드"(§34)가 통째로 죽는다. 그래서 탭 한 번으로 받는 버튼 셀을 둔다.
       - PC 는 컬럼 자체를 만들지 않는다(더블클릭이 살아 있고 좁은 첨부그리드 폭을 아낀다).
       - 모바일에선 대신 [파일크기] 를 접는다(mobilehide) — 폭 보상 + 폰에서 가장 덜 쓰는 정보.
       - 위치는 첫 표시컬럼(숨김 3컬럼 뒤) — 끝에 두면 가로 스와이프를 해야 보인다. */
    if (moca.$g.getDevice() !== 'pc') {
        colArray.splice(3, 0, {"width":"46px"});
        thArray.splice(3, 0, {"label":"받기"});
        tdArray.splice(3, 0, {"id":"FILE_DOWN", [$$grid.celltype]:$$grid.$celltype.button,
                              [$$grid.readonly]:"false", "class":"tac",
                              "data-m-btnlabel":"받기",
                              "data-m-callfunction":"mocaFileUploadCellDownload"});
        colArray[tdArray.findIndex(function (t) { return t.id === 'FILE_SIZE_FMT'; })]["data-m-mobilehide"] = "true";   // 파일크기 — 위치가 바뀌어도 id 로 찾는다
    }

    /* [링크복사] 버튼 컬럼 — data-m-linkcopy 를 준 화면만(2026-10-16 메일쓰기). 누르면 그 파일의 링크를
       「파일명」 글자의 a 태그(HTML)로 클립보드에 넣는다 → 편집기(CKEditor)에 붙여 넣으면 커서 자리에 파일명 링크가 들어간다.
       값이 함수 이름이면 그 함수(row) 가 돌려준 주소를 쓰고, "true" 면 기본(드라이브 직접 다운로드) 주소. 파일명 바로 뒤에 둔다 */
    if (linkCopy) {
        var _at = tdArray.findIndex(function (t) { return t.id === 'FILE_NAME'; }) + 1;
        colArray.splice(_at, 0, {"width":"76px"});
        thArray.splice(_at, 0, {"label":"링크"});
        tdArray.splice(_at, 0, {"id":"FILE_LINK", [$$grid.celltype]:$$grid.$celltype.button,
                               [$$grid.readonly]:"false", "class":"tac",
                               "data-m-btnlabel":"링크복사",
                               "data-m-callfunction":"mocaFileUploadCellLinkCopy"});
    }

    /* [✕] 즉시 삭제 버튼 — data-m-ondelete 화면만. 첫 표시컬럼(숨김 3컬럼 뒤 — 행번호 바로 다음) */
    if (onDelete) {
        colArray.splice(3, 0, {"width":"28px"});
        thArray.splice(3, 0, {"label":""});
        tdArray.splice(3, 0, {"id":"FILE_DEL", [$$grid.celltype]:$$grid.$celltype.button,
                              [$$grid.readonly]:"false", "class":"tac moca_cell_slim",
                              "data-m-btnlabel":"✕",
                              "data-m-callfunction":"mocaFileUploadCellDelete"});
    }

    var gridOpt = {
        "gridId" : id + '__g',
        "data-m-label":label,
        "onDblClick":onDblClick,
        /* 첨부 목록에 엑셀다운로드는 의미가 없다 — 그리드 기본값이 모바일만 exdn:true 라
           첨부그리드에도 엑셀 버튼이 붙어 있었다(Grid.defaultValues, 2026-08-19 제거). */
        "data-m-toolbarbtnmobile":'{"exdn":"false"}',
        "data-m-toolbarleft":'[{"type":"button","id":"btnAdd","label":"파일업로드","onclick":"' + scopeId + '.get(&#39;' + id + '&#39;)._openUploadPopup","innerStyle":"display:none"}]',
        "colArray":colArray,
        "thArray":thArray,
        "tdArray":tdArray,
    };
    // 삭제선택(☑) on/off 는 선언한 화면만 내부 그리드로 전달(미선언이면 그리드 기본값 true 유지)
    if (delCheck !== '') gridOpt['data-m-delcheck'] = delCheck;
    if (onDelete) gridOpt['data-m-rowstatus'] = 'false';   // 즉시 삭제 화면은 D·U 표시가 없어 행상태 컬럼이 필요 없다
    div.innerHTML = moca.$g.createGridHtml(div, gridOpt);

    var innerGridDiv = div.querySelector('#' + gridId);
    this._grid = new Grid(innerGridDiv);   // Grid 는 class — new 로 인스턴스화

    this._applyHeight(0);   // 초기엔 버튼(툴바)영역만
  }
}

/* 기존 fileUploadProto 메서드 구현을 클래스 프로토타입에 단 1벌 부착(비열거). */
for (const _k of Object.keys(fileUploadProto)) {
	Object.defineProperty(FileUpload.prototype, _k, {
		value: fileUploadProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const FILEUPLOAD_EL_FACADE = Component.buildElementFacade(FileUpload);

/* fileupload 행 더블클릭 기본 핸들러 — 해당 행의 파일(FILE_ID = Google Drive 파일ID)을 새 탭 다운로드.
   그리드 dblclick 이 moca.$g.resolveFn(onDblClick)(grd, rowIndex, ...) 로 호출하므로 전역 함수로 노출한다.
   (scopeId.get('id')._method 형태는 resolveFn 의 점경로 해석으로 못 부르므로 인스턴스 비의존 전역으로 둔다) */
window.mocaFileUploadDblDownload = function(grd, rowIndex) {
	var list = (grd && grd.list) || [];
	mocaFileUploadDownloadRow(list[rowIndex]);
};

/* 모바일 [받기] 버튼 셀 핸들러 — 버튼 celltype 규약 fn(buttonEl, rowIndex, colId) 로 호출된다.
   ★ 자체 다운로드를 하지 않고 **그 그리드의 dblclick 핸들러를 그대로 호출**한다 — 화면이
      data-m-ondblclick 으로 동작을 바꿨으면 모바일 [받기] 도 같은 동작이어야 하기 때문이다.
      (미지정 화면은 그 값이 기본 mocaFileUploadDblDownload 라 결과가 기본 다운로드) */
window.mocaFileUploadCellDownload = function(btnEl, rowIndex, colId) {
	var grdEl = btnEl && btnEl.closest('div[data-m-type="grid"]');
	var grd   = grdEl && grdEl._comp;
	if (!grd) return;
	var fnStr = grdEl.getAttribute('data-m-ondblclick');
	var fn    = fnStr ? moca.$g.resolveFn(fnStr) : null;
	if (typeof fn !== 'function') { mocaFileUploadDownloadRow((grd.list || [])[rowIndex]); return; }

	// dblclick 규약과 같은 인자로 넘긴다: (grd, rowIndex, colIndex, colId)
	var td       = btnEl.closest('td');
	var tr       = td && td.closest('tr');
	var colIndex = (tr && td) ? Array.prototype.indexOf.call(tr.children, td) : -1;
	fn(grd, rowIndex, colIndex, colId);
};

/* [형식] 컬럼 displayFunction — 확장자에 맞는 파일 아이콘을 보여준다.
   경로는 moca.$g.fileIconSrc 한 곳에서 만든다(압축 트리 zipviewer 도 같은 것을 쓴다).
   정확한 확장자는 title(툴팁)과 alt 로 남긴다 — 아이콘은 형식군까지만 말해주기 때문이다.
   글자 배지 → 선화 아이콘(2026-08-27) → 앱 아이콘(2026-09-01) 순으로 바뀌었다. */
window.mocaFileTypeBadge = function(cell, grd, realIndex, colId) {
	var row  = ((grd && grd.list) || [])[realIndex] || {};
	var name = row.FILE_NAME || '';
	var dot  = name.lastIndexOf('.');
	var ext  = dot >= 0 ? name.substring(dot + 1).toLowerCase() : '';
	var tip  = moca.$g.escapeAttr((ext || 'file').toUpperCase());
	return '<img class="moca_fileicon" src="' + moca.$g.fileIconSrc(name) + '"'
	     + ' alt="' + tip + '" title="' + tip + '">';
};

/* [링크복사] 버튼 셀 핸들러 — 버튼 celltype 규약 fn(buttonEl, rowIndex, colId).
   클립보드에 text/html(<a href>파일명</a>)과 text/plain(주소)을 함께 넣는다 — 편집기는 HTML 을 받아 링크로,
   일반 입력칸은 주소 글자로 붙는다. 보안 컨텍스트(https·localhost)가 아니면 선택 영역 복사로 대신한다 */
window.mocaFileUploadCellLinkCopy = function(btnEl, rowIndex, colId) {
	var fuEl = btnEl && btnEl.closest('div[data-m-type="fileupload"]');
	var grdEl = btnEl && btnEl.closest('div[data-m-type="grid"]');
	var row = ((grdEl && grdEl._comp && grdEl._comp.list) || [])[rowIndex];
	if (!row || !row.FILE_ID) return;
	var fnStr = fuEl && fuEl.getAttribute('data-m-linkcopy');
	var fn = (fnStr && fnStr !== 'true') ? moca.$g.resolveFn(fnStr) : null;
	var url = (typeof fn === 'function') ? fn(row) : mocaFileUploadLinkUrl(row);
	if (!url) return;
	var name = row.FILE_NAME || row.FILE_ID;
	var html = '<a href="' + moca.$g.escapeAttr(url) + '" target="_blank">' + moca.$g.escapeAttr(name) + '</a>';
	/* 복사됐다는 표시 — 버튼 글자를 잠깐 「복사됨」으로 바꾼다(엔진에 토스트가 없다) */
	var done = function () {
		var b = btnEl.tagName === 'BUTTON' ? btnEl : btnEl.querySelector('button') || btnEl;
		var old = b.textContent;
		b.textContent = '복사됨';
		setTimeout(function () { b.textContent = old; }, 1200);
	};
	if (navigator.clipboard && window.ClipboardItem && window.isSecureContext) {
		navigator.clipboard.write([new ClipboardItem({
			'text/html':  new Blob([html], { type: 'text/html' }),
			'text/plain': new Blob([url],  { type: 'text/plain' })
		})]).then(done, function () { mocaFileUploadCopyFallback(html); done(); });
		return;
	}
	mocaFileUploadCopyFallback(html); done();
};

/* [✕] 즉시 삭제 버튼 셀 핸들러 — data-m-ondelete 의 fn(row, comp) 를 부르고 성공(false 가 아닌 값)하면
   그 줄을 저장분·대기분 목록에서 빼고 다시 그린다. 같은 줄을 두 번 누르지 않게 처리 중엔 버튼을 잠근다 */
window.mocaFileUploadCellDelete = function(btnEl, rowIndex, colId) {
	var fuEl  = btnEl && btnEl.closest('div[data-m-type="fileupload"]');
	var comp  = fuEl && fuEl._comp;
	var grdEl = btnEl && btnEl.closest('div[data-m-type="grid"]');
	var row   = ((grdEl && grdEl._comp && grdEl._comp.list) || [])[rowIndex];
	if (!comp || !row) return;
	var fn = moca.$g.resolveFn(comp._onDelete);
	if (typeof fn !== 'function') { console.warn('[moca fileupload] data-m-ondelete 핸들러를 찾을 수 없습니다:', comp._onDelete); return; }
	var b = btnEl.tagName === 'BUTTON' ? btnEl : (btnEl.querySelector('button') || btnEl);
	if (b.disabled) return;
	b.disabled = true;
	Promise.resolve(fn(row, comp)).then(function (ok) {
		b.disabled = false;
		if (ok === false) return;
		var same = function (f) {
			var fid = f.saveFileNm || f.FILE_ID || '';
			return row.FILE_IDX ? String(f.FILE_IDX) === String(row.FILE_IDX) : (fid && fid === row.FILE_ID);
		};
		comp._savedFiles   = (comp._savedFiles   || []).filter(function (f) { return !same(f); });
		comp._pendingFiles = (comp._pendingFiles || []).filter(function (f) { return !same(f); });
		comp._drawList();
	}, function () { b.disabled = false; });
};

/* 기본 링크 — 드라이브 직접 다운로드(미리보기 대신 바로 받음, confirm=t = 큰 파일의 검사 불가 확인 화면 건너뜀) */
window.mocaFileUploadLinkUrl = function(row) {
	return 'https://drive.usercontent.google.com/download?id=' + encodeURIComponent(row.FILE_ID) + '&export=download&confirm=t';
};

/* 보안 컨텍스트가 아닐 때 — 화면 밖 요소를 선택해 복사(서식 포함으로 복사된다) */
window.mocaFileUploadCopyFallback = function(html) {
	var el = document.createElement('div');
	el.innerHTML = html;
	el.style.cssText = 'position:fixed;left:-9999px;top:0;';
	document.body.appendChild(el);
	var r = document.createRange(); r.selectNodeContents(el);
	var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
	try { document.execCommand('copy'); } catch (e) {}
	sel.removeAllRanges(); el.remove();
};

/* 실제 다운로드 — FILE_ID = Google Drive 파일ID. 새 탭으로 연다(더블클릭·버튼 공용). */
window.mocaFileUploadDownloadRow = function(row) {
	if (row && row.FILE_ID) {
		window.open('https://drive.google.com/uc?export=download&id=' + row.FILE_ID, '_blank');
	}
};

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('fileupload', FileUpload);
