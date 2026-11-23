



/* 화면 배율(CSS zoom)을 걷어낸 높이 — getBoundingClientRect 는 조상에 걸린 zoom 만큼 커진 값을 주는데
   clientHeight·셀 높이는 배율 전 값이라 둘을 빼면 확대할수록 「보일 행 수」가 줄다 0 이 됐다(2026-10-13, ERP 250% 에서 그리드가 빈 채로 그려짐).
   배율 = rect 높이 ÷ offsetHeight 로 재서 나눈다(배율이 없으면 1 — 소수점 높이는 그대로 살린다) */
function _gridLayoutH(el) {
    if (!el) return 0;
    var r = el.getBoundingClientRect().height, o = el.offsetHeight;
    return (o > 0 && r > 0) ? r / (Math.round(r / o * 100) / 100 || 1) : r;
}
function _gridZoomOf(el) {
    if (!el) return 1;
    var r = el.getBoundingClientRect().height, o = el.offsetHeight;
    return (o > 0 && r > 0) ? (Math.round(r / o * 100) / 100 || 1) : 1;
}

const gridProto = {
	codeCd : 'code',
	codeNm : 'codeNm',
	/* 행선택 기본색 — data-m-rowselectedcolor 미지정 그리드의 폴백.
	   defaultValues.rowSelectedColor(§25)와 반드시 같은 값 유지(레거시 "rowselectedcolor" 속성 경로가 이 값을 씀) */
	rowSelectedColor : '#1090D8',
	/* 행선택색 테마 해석 — 라이트 테마에서 기본색(#1090D8)은 팔레트 변수(--c-grid-selected/--c-text-selected)로 치환.
	   화면이 기본색이 아닌 커스텀 색을 지정한 경우는 그대로 존중(글자색 흰색 유지). 다크 테마는 동작 불변 */
	/* 선택행 색 해석 — 화면이 색을 직접 지정했으면 그대로 존중하고,
	   기본색(#1090D8)이면 **테마 변수**(--c-grid-selected/--c-text-selected)로 해석한다.
	   테마마다 대비를 맞춘 값이 변수에 들어 있으므로, 이 해석을 건너뛰면 그 테마는
	   하드코딩 #1090D8 + 흰글씨(3.5:1)가 되어 WCAG AA(4.5:1) 미달이 된다.
	   ※ 종전엔 theme-light 일 때만 해석해서 다크·고대비가 3.5:1 이었다(2026-07-15 수정).
	     테마 이름을 조건에 넣지 말 것 — 새 테마가 생기면 같은 버그가 재발한다. */
	_resolveRowSelectColors (_bgcolor) {
		var _isDefault = (_bgcolor == null || String(_bgcolor).trim().toUpperCase() === '#1090D8');
		if (!_isDefault) return { bg: _bgcolor, fg: '#FFF' };   // 화면 지정색 존중

		var _rs = getComputedStyle(document.documentElement);
		var _bg = (_rs.getPropertyValue('--c-grid-selected') || '').trim();
		var _fg = (_rs.getPropertyValue('--c-text-selected') || '').trim();
		return { bg: _bg || '#1090D8', fg: _fg || '#FFF' };
	},
	_renderGrid() {
	    ['_renderGrid'];
		let _divObj = this;
		/* 컬럼 단축 선언(data-m-col) 전개 — table 템플릿 생성이므로 가장 먼저(§70) */
		this._expandColShorthand();
		/* 컬럼 데이터 종류(data-m-datatype) → 표시 함수·정렬 — 기본속성·렌더가 td 를 읽기 전에(§70-7) */
		this._applyColDataType();
		/* 기본속성 적용(§25) — 아래 모든 getAttribute 읽기 전에 수행해야 함 */
		this._applyDefaultAttrs();
		/* 남은 높이 채우기 해제(§25-3) — 정체성으로 늘 붙는 fauto 를 화면이 끄는 유일한 방법.
		   class 를 직접 쓰는 것으로는 꺼지지 않는다(그건 쓰는 사람이 알 수 없는 규칙이다). */
		if (String(this.getAttribute('data-m-fill') || '').trim().toLowerCase() === 'false') {
			this.el.classList.remove('fauto');
		}
		/* 특수컬럼(행번호/행상태/삭제선택) 자동생성 — 원본 테이블 캡처(_header_body) 전에 수행해야 함(§24) */
		this._injectAutoCols();
		/* flex 컬럼 보장 — px 고정 컬럼(특수컬럼 포함)이 그리드 폭 변화에 따라 늘어나지 않게 함(§24) */
		this._ensureFlexCol();
	    var _id = _divObj.id;
		var _scopeId = _divObj.getAttribute("data-m-scopeId");
	    var _default_cell_height = _divObj.getAttribute("data-m-defaultcellheight");
	    var _label = _divObj.getAttribute("data-m-label");
	    var _subLabel = _divObj.getAttribute("data-m-sublabel");
	    /* 툴바 노출 판정(§25-1) — data-m-toolbar 가 표준 API 다.
	       종전에는 class 토큰 "toolbar" 로 켜고 껐다. 기본 class(moca_grid toolbar fauto)가
	       통째로 붙으면 켜지고, 화면이 class 를 직접 쓰면 기본값 전체가 건너뛰어져 꺼지는
	       구조였다 — 끄는 방법이 "class 를 직접 쓰기" 뿐이라 정체성 토큰까지 같이 잃었다.
	       이제 속성으로 끈다. 속성이 없는 구 화면은 종전 판정을 그대로 따른다. */
	    var _toolbarAttr = _divObj.getAttribute("data-m-toolbar");
	    var _toolbar;
	    if (_toolbarAttr != null && String(_toolbarAttr).trim() !== "") {
	        _toolbar = (String(_toolbarAttr).trim().toLowerCase() !== "false");
	    } else if (_divObj.el._mClassAuthored) {
	        _toolbar = _divObj.el.classList.contains("toolbar");   // 구 화면 호환
	    } else {
	        _toolbar = true;                                       // 기본 노출
	    }
	    var _header_body = _divObj.el.innerHTML;
	    var _rowSelectedColor = _divObj.getAttribute("data-m-rowselectedcolor");
	    var _onRowSelectedFunc = _divObj.getAttribute("data-m-onrowselected");
	    var _onDblClickFunc = _divObj.getAttribute("data-m-ondblclick");
	    var _onBeforeClick = _divObj.getAttribute("data-m-onbeforeclick");
	    var _onAfterClick = _divObj.getAttribute("data-m-onafterclick");
	    
	    
	    /* 툴바 버튼 — data-m-toolbarbtnpc / data-m-toolbarbtnmobile(JSON) 단일 경로(§25).
	       키: detail("true"|"dblclick") / exup / exdn / addrow / delrow / full / dblclick
	           / colshowhide / nextbtn / fold / searchsize (구 개별 data-m-toolbar* 속성은 폐기) */
	    var toolbar_search_size = null, toolbar_col_showhide = null, toolbar_detail = null,
	        toolbar_exup = null, toolbar_exdn = null, toolbar_addrow = null, toolbar_delrow = null,
	        toolbar_nextbtn = null, toolbar_full = null, toolbar_dblclick = null, toolbar_fold = null;
	    var _applyToolbarBtns = function (_o) {
	        if (!_o) return;
	        if (_o.detail == 'true' || _o.detail == 'dblclick') toolbar_detail = _o.detail;
	        if (_o.exup == 'true')        toolbar_exup = 'true';
	        if (_o.exdn == 'true')        toolbar_exdn = 'true';
	        if (_o.addrow == 'true')      toolbar_addrow = 'true';
	        if (_o.delrow == 'true')      toolbar_delrow = 'true';
	        if (_o.full == 'true')        toolbar_full = 'true';
	        if (_o.dblclick == 'true')    toolbar_dblclick = 'true';
	        if (_o.colshowhide == 'true') toolbar_col_showhide = 'true';
	        if (_o.nextbtn == 'true')     toolbar_nextbtn = 'true';
	        if (_o.fold == 'true')        toolbar_fold = 'true';
	        if (_o.searchsize != null && _o.searchsize !== '') toolbar_search_size = _o.searchsize;
	    };
	    if (moca.$g.getDevice() == 'pc') {
	        _applyToolbarBtns(moca.$g.getAttrObj(_divObj, 'data-m-toolbarbtnpc'));
	    } else {
	        _applyToolbarBtns(moca.$g.getAttrObj(_divObj, 'data-m-toolbarbtnmobile'));
	        if (mocaConfig.grid.toolbar_common_btns_mobile
	            && mocaConfig.grid.toolbar_common_btns_mobile.priority == 'config') {
	            _applyToolbarBtns(JSON.parse(mocaConfig.grid.toolbar_common_btns_mobile.attr));
	        }
	    }
	    /* 삭제선택(X) 컬럼이 있으면 툴바 [행삭제]를 그리지 않는다(2026-09-28 지시) — 둘은 같은 일(D 표시·해제,
	       신규행 제거)을 하고 X 쪽은 여러 행·전체선택까지 되므로, 함께 두면 무엇을 눌러야 할지 헷갈린다.
	       툴바 [행삭제]를 쓰려면 그리드에 data-m-delcheck="false" 를 준다. _injectAutoCols 가 위에서 먼저 돌아
	       자동생성·수동코딩 두 경우 모두 td[data-m-delcheck="true"] 로 판정된다. */
	    if (toolbar_delrow == 'true' && _divObj.querySelector('tbody td[data-m-delcheck="true"]') != null) {
	        toolbar_delrow = null;
	    }

	    var paging = (_divObj.getAttribute('data-m-paging') != null)? JSON.parse(_divObj.getAttribute('data-m-paging')):{};
	    var _html = '';
	    if(_toolbar){
	        _html += '<div class="moca_grid_toolbar" data-m-grdkey="'+_id+'" data-m-defaultcellheight="'+_default_cell_height+'" >';
	        _html += '<div class="lta" data-m-grdkey="'+_id+'">';
	        if(_label != null){
	            _html += '<div class="grid_title" data-m-grdkey="'+_id+'">';               
	            _html += _label;                            
	            _html += '</div>';
	        } 
	        if(_subLabel != null){
	            _html += '<div class="moca_table_title" data-m-grdkey="'+_id+'">';             
	            _html += '<i class="fas fa-angle-right"></i>'+'<span>'+_subLabel+'</span>';                         
	            _html += '</div>';
	        } 
	        _html += '<div class="mr5 grid_total" data-m-grdkey="'+_id+'">';
	        if(paging.type == 'numberList'){
	        	 _html += '<span>총<span class="txt_blue ml2"></span>건</span>';
	        }else{
	        	if(_label != null || _subLabel != null){
	                _html += '<span><span class="txt_blue"></span>건</span>';
	            }else{
	                _html += '<span>Fetch : <span class="txt_blue"></span>건</span>';
	            }
	        }
	        
	        _html += '</div>';
	        var attArray = _divObj.getAttributeNames();
	        for(var k=0; k <attArray.length; k++){
	            var attrName = attArray[k];
	            var attValue = _divObj.getAttribute(attrName);

				if (attValue?.trim()) {
					
	                try{
	                    var x1Obj = JSON.parse(attValue);
						
						if (attrName == "data-m-toolbarleft") {
							if(Array.isArray(x1Obj)){
								for(let i=0; i<x1Obj.length; i++){
									var _type = x1Obj[i]["type"];
									if(_type == 'button'){
										_html += this._renderToolbarButton(x1Obj[i],_divObj.id);
									}
								}
							}
						} 
						
	                    if(x1Obj.position == 'left'){
	                        _html += this._renderToolbarItem(attrName, x1Obj, _divObj.id);
	                    }


						
	                }catch(e){
	                    
	                }
	            }
	        }
	        
	        if(toolbar_search_size == "true") {
	            _html += '<div class="moca_selectbox" style="width:60px" data-m-grdkey="'+_id+'">';
	            _html += '<select class="moca_select" id="_grid_count_per_page">';
	            _html += '<option value="800" selected>800건</option>';  
	            _html += '<option value="20">20건</option>';     
	            _html += '<option value="50">50건</option>';
	            _html += '<option value="100">100건</option>';
	            _html += '<option value="400">400건</option>';
	            _html += '</select>';
	            _html += '</div>';
	        }


	        _html += '</div>';
	        _html += '<div class="rta" data-m-grdkey="'+_id+'">';
			if(toolbar_col_showhide == "true") _html += `<button type="button" id="${_id}_col_showhide" class="button col_showhide" title="컬럼숨기기" data-m-grdkey="${_id}" onclick="${_scopeId}.get('${_id}')._col_showhide(this)"></button>`;
			if(toolbar_detail == "true") _html += `<button type="button" id="${_id}_btn_detail" class="button grid_detail" title="디테일뷰" data-m-grdkey="${_id}" onclick="${_scopeId}.get('${_id}')._detailview(this)"></button>`;
			else if(toolbar_detail == "dblclick") _html += `<button type="button" id="${_id}_btn_detail" class="button grid_detai
l" title="디테일뷰" data-m-grdkey="${_id}" onclick="${_onDblClickFunc}(this)"></button>`;

			if(toolbar_exup == "true") _html += `<button type="button" id="${_id}_btn_exup" class="button excel_up" title="엑셀업로드" data-m-grdkey="${_id}" onclick="${_scopeId}.get('${_id}')._excel_up(this)"></button>`;
			if(toolbar_exdn == "true") _html += `<button type="button" id="${_id}_btn_exdn" class="button excel_dn" title="엑셀다운로드" data-m-grdkey="${_id}" onclick="${_scopeId}.get('${_id}')._excel_down(this)"></button>`;
			if(toolbar_addrow == "true") _html += `<button type="button" id="${_id}_btn_addrow" class="button add_row" title="행추가" data-m-grdkey="${_id}" onclick="${_scopeId}.get('${_id}')._row_add(this)"></button>`;
			if(toolbar_delrow == "true") _html += `<button type="button" id="${_id}_btn_delrow" class="button del_row" title="행삭제" data-m-grdkey="${_id}" onclick="${_scopeId}.get('${_id}')._row_del(this)"></button>`;
			if(toolbar_nextbtn == "true") _html += `<button type="button" id="${_id}_btn_nextbtn" class="button read_next" title="다음" data-m-grdkey="${_id}" onclick="${_scopeId}.get('${_id}')._next(this)"></button>`;
			if(toolbar_full == "true") _html += `<button type="button" id="${_id}_btn_full" class="button grid_full" title="그리드 전체화면"  data-m-grdkey="${_id}" onclick="${_scopeId}.get('${_id}')._fullScreenGrid(this)"></button>`;
			if(toolbar_dblclick == "true") _html += `<button type="button" id="${_id}_btn_dblclick" class="button grid_dblclick" title="그리드 더블클릭"  data-m-grdkey="${_id}" onclick="${_onDblClickFunc}(this)"></button>`;
			/* 접기 — 화면이 켠 경우(toolbar_fold)는 항상 보이고, 안 켰어도 **모바일 표준**(2026-09-07 지시:
			   "각 레이아웃 박스는 모바일에서 접기가 붙어야 표준")이라 버튼을 만들되 tb_fold_auto 로 표시만 CSS 에 맡긴다.
			   렌더 시점에 폭으로 판정하면 창 크기를 바꿨을 때 어긋나므로, 마크업은 항상 두고 보이기는 미디어쿼리가 정한다. */
			if(toolbar_fold == "true") _html += `<button type="button" id="${_id}_btn_fold" class="button grid_fold" title="그리드 접기"  data-m-grdkey="${_id}" onclick="${_scopeId}.get('${_id}')._foldGrid(this)"></button>`;
			else                       _html += `<button type="button" id="${_id}_btn_fold" class="button grid_fold tb_fold_auto" title="그리드 접기"  data-m-grdkey="${_id}" onclick="${_scopeId}.get('${_id}')._foldGrid(this)"></button>`;
			/* ★ 모바일 도구 버튼 — 좁은 화면에서는 툴바의 조작부·버튼을 **이 버튼 하나**로 접고,
			   누르면 화면 가운데 모달로 펼친다(2026-09-08 지시: "모바일은 복잡해서 정상적인 표현이 안 된다").
			   표시는 CSS 가 정한다(tb_tools_auto) — 렌더 시점 폭 판정은 창 크기를 바꾸면 어긋난다. */
			_html += `<button type="button" id="${_id}_btn_tools" class="button grid_tools tb_tools_auto" title="그리드 도구" aria-label="그리드 도구" data-m-grdkey="${_id}" onclick="${_scopeId}.get('${_id}')._toolsOpen(this)"></button>`;
			
	        for(var k=0; k <attArray.length; k++){
	            var attrName = attArray[k];
	            var attValue = _divObj.getAttribute(attrName);
				if (attValue?.trim()) {
	                try{
	                    var x1Obj = JSON.parse(attValue);
						if (attrName == "data-m-toolbarright") {
							if(Array.isArray(x1Obj)){
								for(let i=0; i<x1Obj.length; i++){
									var _type = x1Obj[i]["type"];
									if(_type == 'button'){
										_html += this._renderToolbarButton(x1Obj[i],_divObj.id);
									}
								}
							}
						}
						
	                    if(x1Obj.position == 'right'){
	                        _html += this._renderToolbarItem(attrName, x1Obj, _divObj.id);
	                    } 
	                }catch(e){
	                    
	                }

	            }
	        }



	        _html += '</div>';
	        _html += '</div>';



	    }
	    
	    var __onclick = '';
	    var __ondblclick = '';
	    var __swipeStyle = '';
	    var __ontouch = '';
	    /* 엔진이 직접 그리는 세로 스크롤 썸 — PC/모바일 공통(기기 구분 없음).
	       iOS 는 ::-webkit-scrollbar 미지원, 안드로이드는 커스텀 상시표시, PC 는 9px 스트립의
	       네이티브 스크롤바(숨김 처리) 대신 이 썸으로 모양을 통일한다. PC 는 드래그 조작 지원. */
	    var __swipebar = `<div class="moca_grid_swipethumb" data-m-grdkey="${_id}" onpointerdown="${_scopeId}.get('${_id}')._swipeThumbDragStart(this, event)"></div>`;
	    if(moca.$g.getDevice() != 'pc'){
	    	__onclick = `onclick="${_scopeId}.get('${_id}')._swaipClickScroll(this)"`;
	    	__ondblclick = '';
	    	/* touch-action: pan-y — 세로 팬만 브라우저 native 에 맡기고,
	    	   가로 팬은 touchmove 로 받아 _swipeXMove 가 .moca_grid_body.scrollLeft 로 위임한다.
	    	   (오버레이는 body 의 형제라 스크롤 체이닝이 안 되므로 JS 위임이 필요 — docs/moca-engine.md §50) */
	    	/* scrollbar-width:none — 가짜 썸(swipethumb)으로 일원화. 안드로이드의 커스텀 스크롤바와
	    	   이중 표시되는 것 방지 (iOS 는 원래 안 보이므로 무해) */
	    	__swipeStyle = 'width: 100%; left: 0px; touch-action: pan-y; scrollbar-width: none;';
	    	__ontouch = `ontouchstart="${_scopeId}.get('${_id}')._swipeXStart(this, event)" ontouchmove="${_scopeId}.get('${_id}')._swipeXMove(this, event)"`;
	    }
	    
	    _html += '<div class="moca_grid_list fauto" data-m-defaultcellheight="'+_default_cell_height+'" data-m-grdkey="'+_id+'">';
	        _html += '<div class="moca_grid_body" style="">';
	        _html += _header_body;
	        _html += '</div>';
			_html += `
			  <div id="${_id}_moca_scroll_y" 
			       data-m-componentid="${_id}" 
			       class="moca_scrollY_type1" 
			       ${__onclick}
			       ${__ondblclick}
			       ${__ontouch}
			       onscroll="${_scopeId}.get('${_id}')._sFunction(this);"
			       style="${__swipeStyle}">
			`;
	        _html += '<div id="'+_id+'_grid_height" style="height: 0px; position: absolute; top: 0px; left: 0px; width: 18px;"></div>';
	        _html += '</div>';
	        _html += __swipebar;
	        _html += '<div id="lin_dashed" style="position:absolute; top:0px; bottom:0px; border-left:1px dashed var(--c-primary, #888); z-index:100; height:100%; left:340px;display:none"></div>';
	    _html += '</div>';
	    
	    
	    if(paging.type == 'numberList'){
	        _html += '<div class="moca_grid_paging" id="grid_paging">';
	        _html += '<button type="button" class="first" onclick="'+_scopeId+'.get(\''+_id+'\').pagingFirst(this)"><span>첫 페이지로 이동</span></button>';
	        _html += '<button type="button" class="prev" onclick="'+_scopeId+'.get(\''+_id+'\').pagingPrev(this)"><span>이전페이지로 이동</span></button>';
	        _html += '<span class="num" id="numGrp">';
	        _html += '</span>';
	        _html += '<button type="button" class="next" onclick="'+_scopeId+'.get(\''+_id+'\').pagingNext(this)"><span>다음페이지로 이동</span></button>';
	        _html += '<button type="button" class="last" onclick="'+_scopeId+'.get(\''+_id+'\').pagingLast(this)"><span>마지막 페이지로 이동</span></button>';
	        _html += '</div>';
	    }
	    
	    _html +='   <div class="gridDetail_body" style="display:none" data-m-grdkey="'+_id+'"> ';
	    _html +='       <div class="moca_grid_toolbar moca_grid_toolbar_detail"> ';
	    _html +='           <div class="rta"> ';
	    /* 버튼 순서 3→2→1 — 기본으로 열리는 3단이 맨 앞에 오게(2026-08-29 지시. 모바일은 폭이 좁아 3단 없음) */
	    if(moca.$g.getDevice() != "mobile"){
	    	_html +='           <button type="button" id="btn_colTh3" class="button colTh3" style="" title="그리드th3단"  onclick="'+_scopeId+'.get(\''+_id+'\')._detailView3(this)"></button>'; 
	    }
	    _html +='               <button type="button" id="btn_colTh2" class="button colTh2" style="" title="그리드th2단"  onclick="'+_scopeId+'.get(\''+_id+'\')._detailView2(this)"></button> ';
		_html += '               <button type="button" id="btn_colTh1" class="button colTh1" style="" title="그리드th1단"  onclick="'+_scopeId+'.get(\''+_id+'\')._detailView1(this)"></button> ';
	    _html +='               <button type="button" id="" class="button grid_detail_close" style="" title="" onclick="'+_scopeId+'.get(\''+_id+'\')._detailViewClose(this)"></button>';
	    _html +='           </div> ';   
	    _html +='       </div> ';
	    _html +='       <table class="gridDetail mb5" id="gridDetail1"> ';
	    _html +='           <tr> ';
	    _html +='               <th>제목'+_id+'</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='           </tr> ';

	    _html +='       </table> ';
	    _html +='       <table class="gridDetail mb5" id="gridDetail2" > ';
	    _html +='           <tr> ';
	    _html +='               <th>제목1</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='               <th>제목2</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='           </tr> ';
	    _html +='           <tr> ';
	    _html +='               <th>제목3</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='               <th>제목4</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='           </tr> ';        
	    _html +='           <tr> ';
	    _html +='               <th>제목5</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='               <th>제목6</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='           </tr> ';        
	    _html +='       </table> ';
	    _html +='       <table class="gridDetail mb5" id="gridDetail3"> ';
	    _html +='           <tr> ';
	    _html +='               <th>제목1</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='               <th>제목2</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='               <th>제목3</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='           </tr> ';
	    _html +='           <tr> ';
	    _html +='               <th>제목4</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='               <th>제목5</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='               <th>제목6</th> ';
	    _html +='               <td><div contenteditable="true" placeholder=""></div></td> ';
	    _html +='           </tr> ';
	    _html +='       </table> ';
	    _html +='   </div> ';
	    
	    
	    
	    
	    _html +='   <div id="col_showhide" class="PopColgroup p5" style="display:none" onclick="'+_scopeId+'.get(\''+_id+'\').preven(this)">';
	    _html +='       <div class="groupListHeader">';
	    _html +='           <div class="fr">';
	    _html +='               <button type="button" class="button btn_save"  onclick="'+_scopeId+'.get(\''+_id+'\')._col_showhideApply(this)"><span>적용</span></button>';
	    _html +='               <button type="button" class="button btn_close" style="" title="" onclick="'+_scopeId+'.get(\''+_id+'\')._col_showhideClose(this)"></button>';
	    _html +='           </div>';
	    _html +='       </div>';    
	    _html +='       <div class="ly_column col_2">';
	    _html +='           <div class="ly_col_cont">';
	    _html +='               <table class="groupListSet">';
	    _html +='                   <colgroup>';
	    _html +='                   <col>';
	    _html +='                   <col style="width:37px">';
	    _html +='                   </colgroup>';
	    _html +='                   <tr>';
	    _html +='                       <td><div class="moca_ibn"><input type="text" class="moca_input" style="" id="grpNm_'+_id+'" placeholder="그룹명을 입력해주세요"><input type="color" class="moca_input_color"></div></td>';
	    _html +='                       <td><button type="button" class="button btn_plus" onclick="'+_scopeId+'.get(\''+_id+'\').createColGroup(this)"><i class="fas fa-plus"></i></button></td>';
	    _html +='                   </tr>';
	    _html +='               </table>';
	    _html +='               <table class="groupList mb5">';
	    _html +='               </table>';
	    _html +='           </div>';
	    _html +='       </div>';
	    _html +='       <div class="ly_column col_8">';
	    _html +='           <div class="ly_col_cont">';
	    _html +='               <div class="ly_col_cont">';
	    _html +='                   <h3 class="txt_red p10">*그룹으로 묶을 컬럼을 선택해주세요</h3>';
	    _html +='                   <ul class="groupColList pl10">';
	    _html +='                   </ul>';
	    _html +='               </div>';
	    _html +='           </div>';
	    _html +='       </div>';
	    _html +='   </div>';

	    //_html = $m.addPageId(_html,pageid,srcid);
	    _divObj.el.innerHTML = _html;
	    /* 조회 전 헤더 상태에서도 auto 컬럼이 좁은 화면에서 0px 로 붕괴하지 않게(§ _applyAutoColMin) */
	    this._applyAutoColMin();
	    /* 커스텀 툴바 아이템(data-m-toolbar*) → MOCA 컴포넌트 인스턴스화(§29) */
	    this._initToolbarItems();
	    _divObj.onRowSelectedFunction = function(e){
	        var tdObj = null;
	        var path = e.composedPath ? e.composedPath() : (e.path || []);
	        for (var i = 0; i < path.length; i++) {
	            if (path[i].tagName === 'TD') { tdObj = path[i]; break; }
	        }
	        if (!tdObj) {
	            var src = e.target || e.srcElement;
	            if (src) tdObj = src.closest('td');
	        }
	        //event.srcElement.parentElement.parentElement 트리일 경우.
	        if(tdObj != null && tdObj.tagName == 'TD'){
	            this._setSelectRowIndex(tdObj);
	            this._setRowSelection(this,tdObj);

	            /* 행선택 관찰자 통지(observer) — form 의 data-m-refgrid 등이 구독.
	               화면 onRowSelected 콜백보다 먼저 발화해, 자동 폼 채움 뒤에 화면 후속처리가 이어지게 한다. */
	            this.dispatchEvent(new CustomEvent('moca:rowselect', {
	                bubbles: true,
	                detail: { grid: this._comp || this }
	            }));

	            var onRowSelectedFunc = _divObj.getAttribute("data-m-onrowselected");
	            if(onRowSelectedFunc != undefined){
	                var _realIndex = _divObj.getAttribute("data-m-selectedrealrowindex");
	                this.pageId = this.getAttribute("data-m-pageid");
	                this.srcId =  this.getAttribute("data-m-srcid");
	                // 화면이 콜백 함수를 정의하지 않았으면 skip — 공유 화면(COM_TREE 등)의
	                // data-m-onrowselected 속성이 남아 있어도 에러 없이 동작(폼 채움/상태 추종은 refgrid 옵저버 몫)
	                var _onRowSelectedFn = moca.$g.resolveFn(onRowSelectedFunc);
	                if (typeof _onRowSelectedFn === 'function') _onRowSelectedFn(_divObj,_realIndex,tdObj,this);
	            }
	        }
	        
	    };
		
		_divObj.addEventListener('click', _divObj.onRowSelectedFunction);

		/* ★ 키보드 행 이동 — ↑/↓ 로 선택 행을 옮긴다 (2026-08-28 지시).
		   setRowSelect(클릭 경유)를 쓰므로 마우스 클릭과 완전히 같은 파이프라인이 돈다
		   (moca:rowselect 옵저버 → refgrid 폼 채움 → data-m-onrowselected 콜백).
		   - tabindex 를 줘서 행을 한 번 클릭하면 그리드가 포커스를 받고, 바로 화살표가 듣는다
		     (브라우저는 비포커서블 요소를 누르면 가장 가까운 포커서블 조상을 포커스한다).
		     ⚠ 이 초기화 구간의 _divObj 는 **컴포넌트 래퍼**다 — getAttribute/addEventListener 는 위임되지만
		     .style·setAttribute 같은 DOM API 는 없어서, init 중에 직접 부르면 **에러 표시 없이 그리드가
		     통째로 안 그려진다**(throw 가 비동기 init 에 삼켜짐 — 2026-08-28 실측). DOM 조작은 반드시
		     실제 요소(_divObj.el)로 하고, 여기서는 첫 mousedown 에 지연 부여한다 — mousedown 은
		     포커스 결정보다 먼저 돌므로 그 클릭부터 바로 포커스가 잡힌다.
		   - 셀 편집 input/select/textarea 안에서는 손대지 않는다 — 입력 커서 이동이 우선이다.
		   - 이동 순서는 화면에 그려진 tr 순서다(정렬·필터 반영). 첫 tbody 만 보므로
		     고정컬럼 복제 테이블·부속 테이블(gridDetail 등)에 흔들리지 않는다. */
		_divObj.addEventListener('mousedown', function () {
		    /* ⚠ _divObj 는 컴포넌트 래퍼라 getAttribute/querySelector 는 위임되지만 .style 은 없다 —
		       DOM 조작은 실제 요소(.el)로 한다. init 때 setAttribute 했다가 여기(.style)서 터져
		       에러 없이 그리드가 안 그려졌던 원인이 이것이었다(2026-08-28 실측). */
		    var _elGrd = _divObj.el || _divObj;
		    if (_elGrd.hasAttribute('tabindex')) return;
		    _elGrd.setAttribute('tabindex', '0');
		    _elGrd.style.outline = 'none';   // 포커스 윤곽은 선택 행 하이라이트가 대신한다
		});
		_divObj.addEventListener('keydown', function (e) {
		    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
		    var t = e.target;
		    if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
		    var tb = _divObj.querySelector('.moca_grid_body tbody');
		    var rows = tb ? Array.from(tb.querySelectorAll(':scope > tr[data-m-realrowindex]')) : [];
		    if (!rows.length) return;
		    e.preventDefault();       // 페이지·패널 스크롤로 새지 않게
		    e.stopPropagation();      // 중첩 그리드에서 바깥 그리드가 한 번 더 움직이지 않게
		    var cur = _divObj.getAttribute('data-m-selectedrealrowindex');
		    var i = -1;
		    if (cur != null && String(cur).trim() !== '') {
		        i = rows.findIndex(function (r) { return r.getAttribute('data-m-realrowindex') === String(cur); });
		    }
		    /* 선택이 없으면 ↓는 첫 행, ↑는 마지막 행부터. 끝에서는 더 움직이지 않는다 */
		    var next = (i < 0) ? (e.key === 'ArrowDown' ? 0 : rows.length - 1)
		                       : i + (e.key === 'ArrowDown' ? 1 : -1);
		    if (next < 0 || next >= rows.length) return;
		    _divObj.setRowSelect(rows[next].getAttribute('data-m-realrowindex'));
		    rows[next].scrollIntoView({ block: 'nearest' });
		});

		var _cellMap = {};
		var _cellIndex = {};

		// jQuery: $(_divObj).find('colgroup:first col');
		var colArray = _divObj.querySelectorAll('colgroup col');

		// jQuery: $(_divObj).find('tbody:first td');
		var _cellArr = _divObj.querySelectorAll('tbody td');

		// jQuery: $(_divObj).find('thead:first th[id]');
		var thArray = _divObj.querySelectorAll('thead th[id]');

		var _thMap = {};
		for (var i = 0; i < thArray.length; i++) {
		  var thObj = thArray[i];
		  _thMap[thObj.id] = thObj;
		}

		for (var i = 0; i < colArray.length; i++) {
		  var aCol = colArray[i];

		  // data-m-hide 컬럼은 기기(PC/모바일) 무관하게 col·th·td를 모두 숨긴다.
		  // 폭 0만 주면 table-layout/auto 컬럼 계산 과정에서 헤더·본문 셀이 다시 보일 수 있으므로
		  // 실제 셀에도 display:none을 적용해야 한다.
		  var _alwaysHidden = aCol.getAttribute("data-m-hide") === "true";
		  if (_alwaysHidden) {
		    aCol.style.width = "0px";
		    aCol.style.display = "none";
		  }

		  var aTh = _thMap[aCol.getAttribute("data-m-thid")];
		  if (aTh == null) {
		    aTh = thArray[i] || null;
		  }

		  var aTd = _cellArr[i] || null;
		  if (_alwaysHidden) {
		    if (aTh) {
		      aTh.style.display = "none";
		      aTh.setAttribute("data-m-hide", "true");
		    }
		    if (aTd) {
		      aTd.style.display = "none";
		      aTd.setAttribute("data-m-hide", "true");
		    }
		  }
		  if (aTd) {
		    _cellMap[aTd.id] = aTd;
		    _cellIndex[aTd.id] = i;

		    var required = aTd.getAttribute("data-m-required");
		    var celltype = aTd.getAttribute("data-m-celltype");

		    if (celltype == 'tree') {
		      _divObj.setAttribute("data-m-usetree", "true");
		      _divObj.setAttribute("data-m-treetdid", aTd.id);
		      _divObj.setAttribute("data-m-treelevelid", aTd.getAttribute("data-m-levelid") || "");
		      _divObj.setAttribute("data-m-treelabelid", aTd.getAttribute("data-m-labelid") || "");
		      _divObj.setAttribute("data-m-treeid", aTd.getAttribute("data-m-treeid") || "");
		    }

		    if (required == 'true' && aTh) {
		      aTh.classList.add('req'); // $(aTh).addClass('req');
		    }
		  }

		  if (aTh != null) {
			aTd._thRef = aTh;  // th 참조 저장
		    // 라벨(name) 미지정 시 헤더 텍스트로 보완 — 디테일뷰 라벨이 "null"로 나오던 문제 방지
		    if (aTd && !aTd.getAttribute("data-m-name") && !aTd.getAttribute("data-m-name")) {
		      var _thLabelTxt = (aTh.textContent || '').trim();
		      if (_thLabelTxt) aTd.setAttribute("data-m-name", _thLabelTxt);
		    }
		    var before = aTh.innerHTML;
		    var _after = '';
		    var thCelltype = aTh.getAttribute("data-m-celltype");

		    if (thCelltype == 'checkbox') {
		      // 구엔진 $m.cellAllCheck 이식 — gridProto.cellAllCheck (this=그리드 인스턴스, th 를 인자로 고정)
		      if (aTh._mocaClickHandler) {
		        aTh.removeEventListener('click', aTh._mocaClickHandler);
		      }
		      aTh._mocaClickHandler = this.cellAllCheck.bind(this, aTh);
		      aTh.addEventListener('click', aTh._mocaClickHandler);

		      _after = '<div class="moca_checkbox_grid" >';
		      _after += '<input type="checkbox" class="moca_checkbox_input allcheck" name="cbxAll" ';
		      _after += 'id="cbx_' + _scopeId + '_' + _id + '" ';
		      _after += 'data-m-grdid=' + _id + '>';
		      _after += '<label class="moca_checkbox_label" for="cbx_' +_scopeId+ '_' + _id + '"  >label</label>';
		      // th 원문 텍스트 보존 — 예: <th data-m-celltype="checkbox">(삭제)</th> → "☑ (삭제)"
		      if (before && before.trim() !== '') _after += '<span>' + before + '</span>';
		      _after += '</div>';
		    } else {
		      _after += '<div class="moca_grid_sort_box">';
		      _after += '<span>' + before + '</span>';
		    }

		    var sortable = aTh.getAttribute("data-m-sortable");
		    if (sortable == "true") {
		      // 기존 inline onclick 유지(완전 순수 JS로 바꾸려면 아래 주석 참고)
			  _after += `<button class="moca_grid_sort_btn sort_none" onclick="${_scopeId}.get('${_id}').doSort(this)">정렬취소</button>`;
		    }

		    var filterable = aTh.getAttribute("data-m-filterable");
		    if (filterable == "true") {
				_after += `<button class="moca_grid_filter_btn" onclick="${_scopeId}.get('${_id}').doFilter(this)">필터</button>`;
				_after += `<i onclick="${_scopeId}.get('${_id}').filterRemoveAllConfirm(this);"></i>`;
		    }

		    aTh.innerHTML = _after;
		    aTh.innerHTML = aTh.innerHTML + '<div class="groupbar"></div>';

		    // ✅ (선택) inline onclick를 완전 제거하고 싶으면:
		    // aTh.innerHTML로 넣은 뒤, aTh 안의 버튼들을 querySelector로 찾아 addEventListener로 붙이는 방식으로 바꿔야 함.
		  }
		}

		_divObj.cellInfo = _cellMap;
		_divObj.cellArr = _cellArr;
		_divObj.cellIndex = _cellIndex;

		//$m._col_showhideExe(_divObj);

		_divObj.list = [];

		// $(_divObj).find('tbody:first').html('');
		var tbodyFirst = _divObj.querySelector('tbody');
		if (tbodyFirst) tbodyFirst.innerHTML = '';

		// 컬럼 리사이즈(드래그 폭 조절) — 구엔진 $m.grid_colDown 체인 복원(원본: doc/row/moca.js).
		// mousedown 에서 경계 판정·대상 th 캡처(_gridColDown), 드래그/확정은 파일 말미 IIFE 의
		// document mousemove/mouseup 이 처리한다.
		var theadFirstTr = _divObj.querySelector('thead > tr');
		if (theadFirstTr) {
		  // 중복 바인딩 방지(원하면 제거 가능)
		  if (theadFirstTr._mocaMouseDownHandler) {
		    theadFirstTr.removeEventListener('mousedown', theadFirstTr._mocaMouseDownHandler);
		  }
		  theadFirstTr._mocaMouseDownHandler = function (e) {
		    _divObj._gridColDown(e);
		    e.preventDefault();
		    return false;
		  };
		  theadFirstTr.addEventListener('mousedown', theadFirstTr._mocaMouseDownHandler);
		}

		// $(_divObj).find('thead:first th[id]').bind('dblclick',$m.doSort);
		var ths = _divObj.querySelectorAll('thead th[id]');
		ths.forEach(function (th) {
		  if (th._mocaDblClickHandler) th.removeEventListener('dblclick', th._mocaDblClickHandler);
		  //th._mocaDblClickHandler = $m.doSort;
		  //th.addEventListener('dblclick', th._mocaDblClickHandler);
		});

		// 계산부
		var _default_cell_height = this._getCellHeight(_divObj);

		// headerCellCnt = $(_divObj).find('thead').children().length;
		var thead = _divObj.querySelector('thead');
		var headerCellCnt = thead ? thead.children.length : 0;

		// viewRowsMaxCnt = (bodyHeight - theadHeight) / cellHeight;
		var bodyEl = _divObj.querySelector('.moca_grid_body');
		var bodyHeight = bodyEl ? bodyEl.clientHeight : 0;
		var theadHeight = thead ? _gridLayoutH(thead) : 0;

		var viewRowsMaxCnt = 0;
		if (_default_cell_height) {
		  viewRowsMaxCnt = (bodyHeight - theadHeight) / _default_cell_height;
		}

		_divObj.viewRowsMaxCnt = Math.round(viewRowsMaxCnt);

	},
	
	_setSelectRowIndex(_tdObj){
	    ['row select Index구하기'];
		var tr;

		if (_tdObj.tagName === 'TR') {
		  tr = _tdObj;
		} else if (_tdObj.tagName === 'TD') {
		  tr = _tdObj.parentElement;
		}

		if (!tr) return;

		var tbody = tr.parentElement;

		// 1차: _tdObj 기준으로 grid 찾기
		var grd = _tdObj.closest('div[data-m-type="grid"]');

		// 2차: 못 찾았을 경우 id 기준으로 다시 시도
		if (!grd && _tdObj.id) {
		  var safeId = CSS.escape(_tdObj.id);
		  var elById = document.getElementById(_tdObj.id);
		  if (elById) {
		    grd = elById.closest('div[data-m-type="grid"]');
		  }
		}

		if (!grd) return;

		var realrowindex = tr.getAttribute('data-m-realrowindex');

		// 집계행(소계/합계)은 선택 불가 — 선택 이동/refgrid 폼 채움 대상에서 제외(§49).
		// list 등 상태는 컴포넌트 인스턴스(el._comp)에 있다 — closest()로 얻은 엘리먼트로는 못 읽는다
		var _grdInst = (grd._comp != null) ? grd._comp : grd;
		var _aggRow = (_grdInst.list != null) ? _grdInst.list[Number(realrowindex)] : null;
		if (_aggRow != null && _aggRow._system != null && _aggRow._system.agg != null) return;

		grd.setAttribute('data-m-selectedrealrowindex', realrowindex);

	},
	
	clearSelect() {
		this.setAttribute('data-m-selectedrealrowindex', '');
		var tbody = this.querySelector('tbody');
		if (tbody) {
			tbody.querySelectorAll('tr > *').forEach(function(cell) {
				cell.style.backgroundColor = '';
				cell.style.color = '';
			});
		}
		this._dispatchRowClear();
	},

	/* 선택해제 관찰자 통지(observer) — moca:rowselect 의 해제 대칭.
	   0건 drawGrid/clearSelect/removeRow(행 삭제 시 항상 — 삭제 후 선택 없음 상태로 통일)에서 발행하며,
	   form 의 data-m-refgrid 가 구독해 폼을 reset 한다.
	   (moca:rowselect 의 null 가드를 푸는 대신 별도 이벤트 — 비데이터 TD 클릭으로
	    폼이 리셋되는 부작용 없이 "선택이 사라진" 시점만 정확히 알린다) */
	_dispatchRowClear() {
		var _el = this.el || this;
		_el.dispatchEvent(new CustomEvent('moca:rowclear', {
			bubbles: true,
			detail: { grid: _el._comp || this }
		}));
	},

	_setRowSelection(grd,_tdObj){
	    ['row select 표시'];
		var _realIndex = grd.getAttribute("data-m-selectedrealrowindex");
		if (_realIndex != null && String(_realIndex).trim() !== '') {

		  // tbody:first
		  var tbody = grd.querySelector('tbody');
		  if (!tbody) return;

		  // tbody:first > tr[realrowindex=...]
		  // (값에 특수문자 가능성 있으면 따옴표로 감싸는 게 안전)
		  var foundedRows = grd.querySelectorAll(`tbody > tr[data-m-realrowindex="${CSS.escape(String(_realIndex))}"]`);

		  var selectedRow = null;
		  if (foundedRows.length === 1) {
		    selectedRow = foundedRows[0];
		  }

		  if (selectedRow != null) {

		    // 기본 선택색
		    var _bgcolor = this.rowSelectedColor;

		    // grd의 rowselectedcolor 속성 우선
		    var attrColor = grd.getAttribute("rowselectedcolor");
		    if (attrColor != null && String(attrColor).trim() !== '') {
		      _bgcolor = attrColor;
		    }

		    // 기존 선택 스타일 초기화:
		    // $(grd).find('tbody:first').children().children().css(...)
		    // = tbody의 모든 tr의 모든 td/th에 대해 스타일 제거
		    tbody.querySelectorAll('tr > *').forEach(function (cell) {
		      cell.style.backgroundColor = '';
		      cell.style.color = '';
		    });

		    // 선택된 row의 모든 셀에 스타일 적용:
		    // $(selectedRow).children().css(...)
		    var _selColors = this._resolveRowSelectColors(_bgcolor);
		    Array.from(selectedRow.children).forEach(function (cell) {
		      cell.style.backgroundColor = _selColors.bg;
		      cell.style.color = _selColors.fg;
		    });
		  }
		}
	},
	
	_getCellHeight(_grd) {
	    var _default_cell_height = _grd.getAttribute("data-m-defaultcellheight");
	    if(_default_cell_height == null){
	        //_default_cell_height = mocaConfig.grid.default_cell_height;
			_default_cell_height = 26;
	    }
	    _default_cell_height = parseFloat(_default_cell_height.replace(/px/g,''))+1;
	    return _default_cell_height;
	},

	draw(_list,_response){
		let _grdId = this.id;
		this._drawGrid_inside(_grdId,_list);
		if(typeof _grdId == 'object'){
			this.querySelector(`div[id="${_grdId}_moca_scroll_y"]`).scrollTop = 0; 
		}else{
			this.querySelector(`div[id="${_grdId}_moca_scroll_y"]`).scrollTop = 0; 
		}
   },
   
   drawGrid (_list){
	   let _grdId = this.id;

		this.setAttribute('data-m-selectedrealrowindex', '');
		this._dispatchRowClear();   // 0건 조회 — refgrid 폼이 직전 선택행 데이터를 비우도록 통지




       this._drawGrid_inside(_grdId,_list,_list);
       if(typeof _grdId == 'object'){
		   this.querySelector(`div[id="${_grdId}_moca_scroll_y"]`).scrollTop = 0;
       }else{
		   this.querySelector(`div[id="${_grdId}_moca_scroll_y"]`).scrollTop = 0;
       }
       // 옵션(data-m-autoselectfirst="true"): 목록이 있으면 첫 행을 자동선택
       //  → refgrid 폼 채움 + onRowSelected(상세조회) 유발. 마스터-디테일 화면의 상투코드를 엔진으로 이관.
       //  모바일은 상세 오버레이가 곧바로 뜨지 않도록 자동선택하지 않는다(PC 한정).
       if (this.getAttribute('data-m-autoselectfirst') === 'true'
               && Array.isArray(_list) && _list.length > 0
               && moca.$g.getDevice() === 'pc') {
           // 첫 "데이터" 행을 선택한다 — data-m-total="top" 이면 list[0] 이 합계행(선택 차단 대상)이라
           // 그대로 0 을 주면 자동선택이 조용히 무산된다(§49)
           var _selIdx = 0;
           while (_selIdx < _list.length && _list[_selIdx] != null
                   && _list[_selIdx]._system != null && _list[_selIdx]._system.agg != null) _selIdx++;
           if (_selIdx < _list.length) this.setRowSelect(_selIdx);
       }
   },
   
   _drawGrid_inside (_grdId,_list,_orilist,_pageId,_srcId,_response){
       var _grd = this;
       _srcId = _grd.getAttribute("data-m-srcid");
       /* 새 목록 드로잉 = 필터 상태 초기화(구엔진 $m[_srcId].filterRemoveAll(_grd) 복원).
          안 하면 재조회 후에도 appliedFilterMap/filter/적용마크(data-m-filterapplied)가 남아
          "결과는 전체인데 아이콘은 적용됨"으로 어긋난다. */
       this.filterRemoveAll();
       /* 소계/합계 파생행 재계산(§49) — list 확정 전에 걷어내고 다시 끼운다.
          ori_list 캡처보다 먼저 실행되지만 _orilist 는 아래에서 별도로 집계행을 걸러 순수하게 보관한다. */
       _list = this._applyCalc(_list);
       _grd.list = _list;
       /* 변경행 Set(dirty set) 재구성 — getModifiedJSON 등 변경행 조회가 전수 스캔 없이 O(변경행수)로 동작.
          행 "객체 참조"를 담으므로 정렬(참조 유지)에도 안전. 이후 status 변경은 _setRowStatus 가 Set 을 유지한다. */
       var _ds = _grd._dirtyRows = new Set();
       if (_list != null) {
           for (var _di = 0, _dl = _list.length; _di < _dl; _di++) {
               var _dr = _list[_di];
               var _dst = (_dr != null && _dr._system != null) ? _dr._system.status : '';
               if (_dst === 'C' || _dst === 'U' || _dst === 'D') _ds.add(_dr);
           }
       }
       if(_grd.list != null){
       	if(moca.$g.getAttrObj(_grd,'data-m-paging').type != 'numberList'){
       		// 총건수는 데이터 행만 — 집계행(소계/합계)은 세지 않는다(§49)
       		this.setTotalCnt(moca.$g.comma(_grd.list.length - (_grd._aggCnt || 0)));
       	}else if(_response != null){
   			var _totalCnt =_response[moca.$g.getAttrObj(_grd,'data-m-paging').totalCntKey];
       		this.setTotalCnt(_totalCnt);
       	}
           if(_orilist != null){
               // 원본 보관은 데이터 행만 — drawGrid(grd.list) 재호출 등으로 집계행이 원본에 굳지 않게(§49)
               _grd.ori_list = _orilist.filter(function (_r) {
                   return !(_r != null && _r._system != null && _r._system.agg != null);
               });
           }
           ////////////////////////////////////////////////////////////////// filter 구성 start
           var list = _list;
           /* 행 메타 보장 + realIndex — drawGrid([{...}])처럼 화면의 일반 객체 배열을 바로 그리는 경우에도 _system 을 먼저 만든다
              (기존에는 서버 응답처럼 _system 이 이미 있는 행만 가정해 realIndex 설정에서 렌더가 중단됐다) */
           for(var i=0; i < list.length; i++){
               var row = list[i];
               if(row["_system"] == null){
                   row["_system"] = { status:"", expand:"true" };
               }
               row["_system"]["realIndex"] = i;
           }
           /* 필터 항목(값·건수) 집계 — _buildFilterMaps 로 뺐다(2026-10-09). 필터 창을 열 때도 같은 것을 다시 돌려 현재 칸 값으로 모은다 */
           var filterThArr = this._buildFilterMaps(_grd, list);
           for(var i=0; i < filterThArr.length; i++){
			   _grd.querySelectorAll(`.itemTable[data-m-thid="${CSS.escape(filterThArr[i])}"]`).forEach(el => el.remove());
			   _grd.filter = null;
           }
       //////////////////////////////////////////////////////////////////filter 구성 end
           this._setVirtualScroll(_grd);
           this._genTbody(_grd,_list,0);
           
       }

   },
   
   _genTbody (_grd, _list, _idx, isEnd) {
     var dataLeng = _list.length;
     var idx = 0;
     if (_idx != null) idx = _idx;

     _grd.setAttribute("data-m-yscrollidx", idx);

     var usetree = _grd.getAttribute("data-m-usetree");
     var treetdid = _grd.getAttribute("data-m-treetdid");

     var _default_cell_height = this._getCellHeight(_grd);

     // jQuery: $(_grd).find('thead').children().length;
     var thead = _grd.querySelector("thead");
     var headerCellCnt = thead ? thead.children.length : 0;

     // jQuery: ($(_grd).find('.moca_grid_body').height() - $(_grd).find('thead').height()) / _default_cell_height;
     var bodyEl = _grd.querySelector(".moca_grid_body");
     var bodyH = bodyEl ? bodyEl.clientHeight : 0;
     var theadH = thead ? _gridLayoutH(thead) : 0;

     var viewRowsMaxCnt = 0;
     if (_default_cell_height) {
       viewRowsMaxCnt = (bodyH - theadH) / _default_cell_height;
       viewRowsMaxCnt = Math.round(viewRowsMaxCnt);
     }

     if (viewRowsMaxCnt < 1) {
       viewRowsMaxCnt = _grd.viewRowsMaxCnt;
     }

     if (isEnd) {
       idx = dataLeng - Math.floor(viewRowsMaxCnt);
     } else {
       if (dataLeng != viewRowsMaxCnt) {
         viewRowsMaxCnt++; // tree에서 넥스트tr 미리보기
       }
     }

     if (idx < 0) idx = 0;

     var viewRowsMaxNow = dataLeng;
     if (dataLeng < (viewRowsMaxCnt + idx)) viewRowsMaxNow = dataLeng;
     else viewRowsMaxNow = (viewRowsMaxCnt + idx);

     // 합계행 고정(§49) — 합계행(top: list[0] / bottom: list[끝])은 스크롤 창(idx~viewRowsMaxNow)과
     // 무관하게 항상 렌더한다. top 은 tbody 맨 앞(thead 바로 아래) in-flow 로 충분하고,
     // bottom 은 CSS(position:sticky, moca.css .moca_grid_agg_total td)가 뷰포트 하단에 붙인다.
     var _pinIdx = -1, _pinPos = null;
     if ((_grd._aggCnt || 0) > 0 && dataLeng > 0 && usetree != "true") {
       var _isTotalRow = function (_r) {
         return _r != null && _r["_system"] != null && _r["_system"]["agg"] != null && _r["_system"]["agg"].kind === "total";
       };
       if (_isTotalRow(_list[0])) { _pinIdx = 0; _pinPos = "top"; }
       else if (_isTotalRow(_list[dataLeng - 1])) { _pinIdx = dataLeng - 1; _pinPos = "bottom"; }
     }

     // colMerge(§49) — 진짜 rowspan 병합 계획을 "렌더 창 안에서만" 계산해 _grd._mergePlan 에 둔다.
     // 창 밖까지 span 을 주면 브라우저가 남는 rowspan 을 다음 tr(고정 합계행 포함)에 먹여 셀이
     // 옆으로 밀리므로(익명 컬럼 사고와 동일 계열) 반드시 창 경계에서 자른다 — 창이 바뀌면 매 렌더마다
     // 재계산되니 스크롤해도 병합 표시는 항상 창 기준으로 일관된다.
     // 대상: data-m-colmerge="true" + readonly + celltype input 컬럼. 집계행·신규행(C)은 런을 끊는다.
     _grd._mergePlan = null;
     if (usetree != "true") {
       var _mKeys = Object.keys(_grd.cellInfo || {});
       var _mCols = [];
       for (var _mc = 0; _mc < _mKeys.length; _mc++) {
         var _mTd = _grd.cellInfo[_mKeys[_mc]];
         if (_mTd != null && _mTd.getAttribute != null
             && _mTd.getAttribute("data-m-colmerge") === "true"
             && _mTd.getAttribute("data-m-readonly") === "true"
             && _mTd.getAttribute("data-m-celltype") === "input") _mCols.push(_mKeys[_mc]);
       }
       if (_mCols.length > 0) {
         var _plan = {};   // colId -> { spans: {행idx: 병합수(>1)}, skips: {행idx: true — td 미출력} }
         for (var _pc = 0; _pc < _mCols.length; _pc++) _plan[_mCols[_pc]] = { spans: {}, skips: {} };
         var _runHead = {};
         for (var _pi = idx; _pi < viewRowsMaxNow; _pi++) {
           if (_pi === _pinIdx) continue;
           var _pRow = _list[_pi];
           var _pIsAgg = (_pRow != null && _pRow["_system"] != null && _pRow["_system"]["agg"] != null);
           var _pIsNew = (_pRow != null && _pRow["_system"] != null && _pRow["_system"]["status"] === "C");
           for (var _pc2 = 0; _pc2 < _mCols.length; _pc2++) {
             var _cid = _mCols[_pc2];
             if (_pRow == null || _pIsAgg || _pIsNew) { _runHead[_cid] = null; continue; }
             var _pVal = (_pRow[_cid] != null) ? String(_pRow[_cid]) : "";
             var _pHead = _runHead[_cid];
             if (_pHead != null && _pVal !== "" && _pHead.val === _pVal) {
               _plan[_cid].skips[_pi] = true;
               _plan[_cid].spans[_pHead.idx] = (_plan[_cid].spans[_pHead.idx] || 1) + 1;
             } else {
               _runHead[_cid] = { idx: _pi, val: _pVal };
             }
           }
         }
         _grd._mergePlan = _plan;
       }
     }

     // hide 컬럼 col 너비 처리 (0건일 때도 적용되도록 _genRows 루프 밖에서 1회 실행)
     // data-m-hide 는 기기 무관 항상 숨김(폭 0px — _renderGrid 에서도 적용, 재렌더 대비 여기서 재보장),
     // data-m-mobilehide 는 모바일에서만 숨김
     var _mhMobile = (moca.$g.getDevice() !== "pc");
     var _mhKeys = Object.keys(_grd.cellInfo || {});
     for (var _mi = 0; _mi < _mhKeys.length; _mi++) {
       var _mhCol = _grd.querySelector('.moca_grid_body colgroup col[data-m-columnkey="' + CSS.escape(_mhKeys[_mi]) + '"]');
       if (!_mhCol) continue;
       if (_mhCol.getAttribute("data-m-hide") === "true"
           || (_mhMobile && _mhCol.getAttribute("data-m-mobilehide") === "true")) {
         _mhCol.style.width = "0px";
         if (_mhCol.getAttribute("data-m-hide") === "true") _mhCol.style.display = "none";
       }
     }
     // 컬럼 폭 확정 직후 — auto 컬럼 최소폭(min-width) 재계산(§ _applyAutoColMin, 좁은 화면 0px 붕괴 방지)
     _grd._fitHeaderCols();      // 제목이 안 들어가는 px 컬럼을 넓힌다 — min-width 합 계산 전에
     _grd._applyAutoColMin();

     var tbodyHtml = "";

     for (var i = idx, j = viewRowsMaxNow; i < j; i++) {
       if (i === _pinIdx) continue;   // 합계행은 창 밖에서 별도 고정 렌더(루프 아래)

       var row = _list[i];

       var row_next;
       if (i + 1 < j) row_next = _list[i + 1];

       var row_pre;
       if (i - 1 > 0) row_pre = _list[i - 1];

       var isExp = "true";
       var showHide = "show";

       if (usetree == "true") {
         isExp = row["_system"]["expand"];
         showHide = row["_system"]["display"];
         if (showHide == null) showHide = "show";
       }
       var _aTr = this._genRows(row, row_pre, row_next, _grd, null, idx, i, "before");

       if (showHide == "hide") {
         j++;
         if (j > dataLeng) j = dataLeng;
         continue;
       } else {
         tbodyHtml += _aTr;
       }
     }

     // 고정 합계행 렌더 — top 은 창 앞에, bottom 은 창 뒤에 붙인다(§49)
     if (_pinIdx >= 0) {
       var _pinTr = this._genRows(_list[_pinIdx], null, null, _grd, null, idx, _pinIdx, "before");
       if (_pinPos === "top") tbodyHtml = _pinTr + tbodyHtml;
       else tbodyHtml += _pinTr;
     }

     // jQuery: $(_grd).find('tbody:first').html(tbody);
     var tbody = _grd.querySelector("tbody");
     if (tbody) tbody.innerHTML = tbodyHtml;

     // after 처리 (원본 코드처럼 호출)
     for (var i2 = idx, j2 = viewRowsMaxNow; i2 < j2; i2++) {
       // 원본 코드도 row/row_pre/row_next 재계산 없이 호출하길래 동일하게 유지
       // (정확히 맞추려면 위에서처럼 다시 계산해 넘겨야 함)
       this._genRows(row, row_pre, row_next, _grd, null, idx, i2, "after");
     }

     //$m._col_showhideExe(_grd);
     this._setRowSelection(_grd);

     // ===== dblclick(tr) 위임: jQuery off/on 대체 =====
     var _onDblClickFunc = _grd.getAttribute("data-m-ondblclick");
     if ((_onDblClickFunc ?? "").trim() !== "") {
       // 중복 바인딩 방지
       if (_grd._mocaDblClickHandler) {
         _grd.removeEventListener("dblclick", _grd._mocaDblClickHandler);
       }

       _grd._mocaDblClickHandler = function (e) {
         var tr = e.target.closest("tr");
         if (!tr || !_grd.contains(tr)) return;

         var nowGrd = _grd;
         var rowIndex = tr.getAttribute("data-m-realrowindex");

         // event.srcElement 대신 e.target 사용
         var src = e.target;
         var td = null;

         if (src && src.tagName === "DIV") {
           td = src.closest("td");
         } else if (src && src.tagName === "TD") {
           td = src;
         } else {
           td = src ? src.closest("td") : null;
         }

         var colId = td ? td.id : null;
         if (!colId) return;

         // jQuery: $(e.currentTarget).find('td[id='+colId+']').index();
         var tdInRow = tr.querySelector(`#${CSS.escape(colId)}`);
         var colIndex = -1;
         if (tdInRow) colIndex = Array.prototype.indexOf.call(tr.children, tdInRow);

         var fnStr = nowGrd.getAttribute("data-m-ondblclick");
         if (!fnStr) return;

         // 기존 로직 유지: 함수명 문자열 → 함수참조 해석 후 호출
         moca.$g.resolveFn(fnStr)(nowGrd, rowIndex, colIndex, colId);
       };

       _grd.addEventListener("dblclick", _grd._mocaDblClickHandler);
     }

     // ===== tooltip/hover/wheel/mousemove: jQuery 이벤트 위임 대체 =====
     // jQuery의 $._data(_grd,"events") 체크는 순수 JS에서 불가 → 플래그로 1회만 바인딩
     if (!_grd._mocaHoverBound) {
       _grd._mocaHoverBound = true;

       // mouseenter(td) 위임: mouseover로 구현
       _grd.addEventListener("mouseover", function (e) {
         var td = e.target.closest("td");
         if (!td || !_grd.contains(td)) return;

         // 실제로 td에 "진입"했을 때만(내부 이동 제외)
         if (e.relatedTarget && td.contains(e.relatedTarget)) return;

         if (td.innerText != null && td.innerText !== "" && td.getAttribute("data-m-tooltip") === "true") {
           var tooltip = document.querySelector(".moca_grid_tooltip");
           if (!tooltip) return;

           tooltip.style.position = "fixed";
           tooltip.textContent = td.innerText;   // §66 — 툴팁은 순수 텍스트다(innerHTML 금지)

           var tdWidth = tooltip.getBoundingClientRect().width + 20;
           var posi = e.clientX;
           var s = window.innerWidth / 2;

           if (posi < s) posi = posi + 20;
           else posi = posi - tdWidth;

           var tdHeight = td.getBoundingClientRect().height;
           var posiY = e.clientY;
           var posiY_max = document.body.clientHeight - tdHeight - 20;
           if (posiY > posiY_max) posiY = posiY_max;

           tooltip.style.top = posiY + "px";
           tooltip.style.left = posi + "px";
           tooltip.style.display = "block";
         }
       });

       // mouseleave(tbody:first) 위임: mouseout로 구현
       _grd.addEventListener("mouseout", function (e) {
         var tbodyEl = e.target.closest("tbody");
         if (!tbodyEl || !_grd.contains(tbodyEl)) return;

         // tbody에서 완전히 나갈 때만
         if (e.relatedTarget && tbodyEl.contains(e.relatedTarget)) return;

         var tooltip = document.querySelector(".moca_grid_tooltip");
         if (tooltip) tooltip.style.display = "none";

         e.preventDefault();
         e.stopPropagation();
         return false;
       });

       // wheel(tbody:first)
       _grd.addEventListener("wheel", function (e) {
         var tbodyEl = e.target.closest("tbody");
         if (!tbodyEl || !_grd.contains(tbodyEl)) return;

         if (e.currentTarget && e.currentTarget.tagName === "TBODY") {
           // (여긴 원본 조건이 애매해서, 실제로는 아래처럼 grid 기준으로 처리하는 게 안전)
         }

         var grd = (e.target.closest("[data-m-type=grid]") || _grd);
         this.pageId = grd.getAttribute("data-m-pageid");
         this.srcId = grd.getAttribute("data-m-srcid");

         this._wFunction(this.querySelector(`div[id="${grd.id}_moca_scroll_y"]`));
       }, { passive: true });

       // mousemove(table)
       _grd.addEventListener("mousemove", function (e) {
         var table = e.target.closest("table");
         if (!table || !_grd.contains(table)) return;
         //$m.grid_checkBorder(table);
       });
     }

     // 다 그리고 난 후 색칠
     var rowBgColorFunctionStr = _grd.getAttribute("data-m-rowbgcolorfunction");
     if (rowBgColorFunctionStr != null) {
       var rowBgColorFunctionObj = moca.$g.resolveFn(rowBgColorFunctionStr);
       rowBgColorFunctionObj();
     }

     this._scheduleFadeMarks(_grd);

     /* 엔진 세로 썸(PC/모바일 공통) — 스크롤 전에도(렌더 직후부터) 상시 표시되도록 여기서도 갱신 */
     var _yscrollEl = _grd.querySelector('.moca_scrollY_type1');
     if (_yscrollEl) this._updateSwipeThumb(_yscrollEl);

     this._applyFixedCols(_grd);
   },
   /* ── 열 고정(틀 고정) — 컬럼 data-m-fixed="true" 면 그 컬럼과 그 왼쪽 컬럼 전부(상태·행번호 포함)가 가로 스크롤해도 왼쪽에 붙는다(엑셀 「틀 고정」).
      머리줄과 본문이 한 표라 position:sticky 로 붙이고, 왼쪽 위치는 머리줄 마지막 행의 칸(id = "H_"+컬럼)에서 잰다.
      본문 칸은 id(컬럼명)로 찾으므로 colmerge(rowspan)로 칸이 빠진 행도 맞는다. 렌더할 때마다(_genTbody 끝) 다시 붙인다 (2026-10-24) ── */
   _applyFixedCols (_grd) {
     var table = _grd.querySelector('.moca_grid_body table');
     if (!table || !table.tHead || !table.tHead.rows.length) return;
     table.querySelectorAll('.moca_fixcol').forEach(function (c) { c.classList.remove('moca_fixcol', 'moca_fixcol_last'); c.style.left = ''; });
     var info = this.cellInfo || {};
     var fixed = Object.keys(info).filter(function (k) { return info[k] && info[k].getAttribute && info[k].getAttribute('data-m-fixed') === 'true'; });
     if (!fixed.length) return;
     var hdr = table.tHead.rows[table.tHead.rows.length - 1];
     var cells = Array.prototype.slice.call(hdr.cells), n = -1;
     cells.forEach(function (c, i) { if (fixed.indexOf(String(c.id || '').replace(/^H_/, '')) >= 0) n = i; });
     if (n < 0) return;
     var left = {}, ids = [], lastId = '';
     for (var i = 0; i <= n; i++) {
       var id = String(cells[i].id || '').replace(/^H_/, '');
       left[id] = cells[i].offsetLeft; ids.push(id); lastId = id;
     }
     var edge = cells[n].offsetLeft + cells[n].offsetWidth;
     var stick = function (c, l, isLast) { c.classList.add('moca_fixcol'); if (isLast) c.classList.add('moca_fixcol_last'); c.style.left = l + 'px'; };
     /* 머리줄 — 마지막 행은 id 로, 위쪽 묶음 행(colspan)은 고정 경계 안에 다 들어가는 칸만 */
     Array.prototype.forEach.call(table.tHead.rows, function (r) {
       Array.prototype.forEach.call(r.cells, function (c) {
         if (r === hdr) { var id = String(c.id || '').replace(/^H_/, ''); if (ids.indexOf(id) >= 0) stick(c, left[id], id === lastId); return; }
         if (c.offsetLeft + c.offsetWidth <= edge + 1) stick(c, c.offsetLeft, c.offsetLeft + c.offsetWidth >= edge - 1);
       });
     });
     Array.prototype.forEach.call(table.tBodies, function (tb) {
       Array.prototype.forEach.call(tb.rows, function (r) {
         Array.prototype.forEach.call(r.cells, function (c) { if (ids.indexOf(c.id) >= 0) stick(c, left[c.id], c.id === lastId); });
       });
     });
   },
   /* ── 셀 넘침 페이드 JS 폴백 — scroll-state 컨테이너쿼리 미지원 브라우저(iOS WebKit 등) 전용.
      지원 브라우저는 CSS(@container scroll-state)가 "실제 넘친 셀"에만 페이드를 걸지만(§27),
      구 폴백은 넘침 여부와 무관하게 항상 페이드라 우측정렬 숫자의 끝자리가 늘 흐려 보였다.
      → 렌더(_genTbody) 후 rAF 에서 셀별 넘침을 실측해 td[data-m-fade] 를 마킹하고,
        폴백 CSS 는 마킹된 셀에만 페이드를 건다. 지원 브라우저에선 즉시 return(비용 0).
      rAF 디바운스: 가상스크롤로 _genTbody 가 연타돼도 프레임당 1회만 실측한다. */
   _scheduleFadeMarks (_grd) {
     if (Grid._scrollStateOk === undefined) {
       Grid._scrollStateOk = !!(window.CSS && CSS.supports && CSS.supports('container-type', 'scroll-state'));
     }
     if (Grid._scrollStateOk) return;
     if (this._fadeMarkRaf) cancelAnimationFrame(this._fadeMarkRaf);
     this._fadeMarkRaf = requestAnimationFrame(() => {
       this._fadeMarkRaf = null;
       var tds = _grd.querySelectorAll('.moca_grid_body tbody td:not(.moca_cell_slim)');
       for (var i = 0; i < tds.length; i++) {
         var td = tds[i];
         var d = td.firstElementChild;
         // 폴백 CSS 와 동일 대상만 판정: 표시용 <div> (체크박스/버튼입력 래퍼 제외)
         if (!d || d.tagName !== 'DIV' || d.classList.contains('moca_checkbox_grid') || d.classList.contains('moca_ibn')) {
           td.removeAttribute('data-m-fade');
           continue;
         }
         if (d.scrollWidth > d.clientWidth + 1) td.setAttribute('data-m-fade', 'true');
         else td.removeAttribute('data-m-fade');
       }
     });
   },
   _genRows (_row, _row_pre, _row_next, _grd, _mode, _startIndex, _nowIndex, _beforeAfter) {
     if (_row["_system"] == null) {
       _row["_system"] = { status: "", expand: "true", realIndex: _nowIndex + "" };
     } else {
       _row["_system"]["realIndex"] = _nowIndex + "";
     }
	 var _scopeId = _grd.getAttribute('data-m-scopeid');
     // 집계행(소계/합계, §49)은 tr 에 스타일 클래스 부여 — moca.css 가 배경/굵기를 입힌다
     var _isAggRow = (_row["_system"] != null && _row["_system"]["agg"] != null);
     var row = "<tr data-m-realrowindex='" + _nowIndex + "'"
         + (_isAggRow ? " class='moca_grid_agg moca_grid_agg_" + _row["_system"]["agg"].kind + "'" : "") + ">";

     // jQuery: $(_grd).find('table').find('th').length;
     var tdCnt = _grd.querySelectorAll("table th").length;

     var ks = Object.keys(_grd.cellInfo);
     var cellCnt = ks.length;

     var cellHeight = _grd.getAttribute("data-m-defaultcellheight");
     if (cellHeight == null) {
       console.log("grid(" + _grd.id + ")에 default_cell_height가 지정되지않았습니다. 26px로 지정합니다.");
       cellHeight = "26px";
     }
     var ch = parseFloat(String(cellHeight).replace(/px/g, "")) - 2;

     // ===== Array row =====
     if (Array.isArray(_row)) {
       for (var i = 0, j = cellCnt; i < j; i++) {
         var cell = (_row[i] + "");
         var cellTd = _grd.cellInfo[i];

         if (cell == null || cell == "null") cell = "";
         cell = cell.replace(/<(\/)?br(\/)?>/gi, "&lt;br&gt;");

         row += '<td headers="col3" id="td' + i + '" data-m-celltype="input" style="height:' + cellHeight + '">';
         row += '<input type="text" class="moca_input" style="height:' + ch + 'px" value="' + moca.$g.escapeAttr(cell) + '">';
         row += "</td>";
       }
     } else {
       // ===== Object row =====
       var _hSkip = 0;                                       // 가로 병합(data-m-colspan)이 덮는 뒤 칸 수 — 그 칸들은 td 를 내지 않는다
       for (var i = 0, j = ks.length; i < j; i++) {
         var key = ks[i];
         var cell;

         if (key == "status") {
           cell = (_row["_system"][key] != null) ? (_row["_system"][key] + "") : "";
         } else {
           cell = (_row[key] != null) ? (_row[key] + "") : "";
         }

         var cellTd = _grd.cellInfo[key];

         var readOnly, _celltype, _id, _class, _name, _toolTip, _displayFormat;
         var _keyMask, _displayFunction, _displayFunctionApply, _disabledFunction;
         var _align, _addRowEditable, _style, _required, _popupUrl, _popupData;
         var _levelId, _labelId, _maxLength, _typeable, _editorMode, _mobileWidth, _callFunction;
         var _itemset, _cdField, _nmField;

         if (cellTd == null) {
           cell = "";
         } else {
           cell = cell.replace(/<(\/)?br(\/)?>/gi, "&lt;br&gt;");

           readOnly = cellTd.getAttribute("data-m-readonly");
           _celltype = cellTd.getAttribute("data-m-celltype");
           _id = cellTd.getAttribute("id");
           _class = (cellTd.getAttribute("class") != null) ? cellTd.getAttribute("class") : "";
           _name = cellTd.getAttribute("data-m-name") || cellTd.getAttribute("data-m-name") || "";
           _toolTip = cellTd.getAttribute("data-m-tooltip");
           _displayFormat = cellTd.getAttribute("data-m-displayformat");
           _keyMask = cellTd.getAttribute("data-m-keymask");
           _displayFunction = cellTd.getAttribute("data-m-displayfunction");
           _disabledFunction = cellTd.getAttribute("data-m-disabledfunction");
           _displayFunctionApply = cellTd.getAttribute("data-m-displayfunctionapply");
           _maxLength = cellTd.getAttribute("data-m-maxlength");
           _typeable = cellTd.getAttribute("data-m-typeable");   // inputPop 셀 — "true" 면 칸에 직접 쓰기도 된다(2026-10-24)
           _editorMode = cellTd.getAttribute("data-m-editormode");
           _addRowEditable = cellTd.getAttribute("data-m-addroweditable");
           _align = cellTd.getAttribute("data-m-align");
           _style = cellTd.getAttribute("style") || "";

           // jQuery: $(_grd).find('.moca_grid_body colgroup').find('col[columnkey='+_id+']');
           var aCol = _grd.querySelector('.moca_grid_body colgroup col[data-m-columnkey="' + CSS.escape(_id) + '"]');

           if (aCol) {
             // data-m-hide는 영구 숨김이다. 모바일 분기가 template의 display:none을
             // table-cell로 되돌리지 않도록 기기 분기보다 먼저 확정한다.
             if (aCol.getAttribute("data-m-hide") == "true") {
               _style = _style.replace(/display\s*:\s*[^;]+;?/gi, "");
               _style += (_style.trim() && !_style.trim().endsWith(";") ? ";" : "") + "display:none;";
             } else if (moca.$g.getDevice() == "pc") {
               //$m.moblePcHide(aCol, "hide");
               _style = _style.replace("display: none", "display: table-cell");
             } else {
               //$m.moblePcHide(aCol, "data-m-mobilehide");
               if (aCol.getAttribute("data-m-mobilehide") == "true") {
				 aCol.style.width = "0px";
               } else {
                 _style = _style.replace("display: none", "display: table-cell");
               }

               _mobileWidth = aCol.getAttribute("data-m-mobilewidth");
               if (_mobileWidth) {
                 aCol.setAttribute("style", "width:" + _mobileWidth);
               }
             }
           }

           _required = cellTd.getAttribute("data-m-required");
           _popupUrl = cellTd.getAttribute("data-m-popupurl");
           _popupData = cellTd.getAttribute("data-m-popupdata");
           _callFunction = cellTd.getAttribute("data-m-callfunction");
           _levelId = cellTd.getAttribute("data-m-levelid");
           _labelId = cellTd.getAttribute("data-m-labelid");
           _itemset = cellTd.getAttribute("data-m-itemset");
           _cdField = cellTd.getAttribute("data-m-cdfield");
           _nmField = cellTd.getAttribute("data-m-nmfield");
         }

         if (_isAggRow && cellTd != null && _id) {
           // 집계행 셀은 항상 읽기전용 input 렌더 — 체크박스/버튼/셀렉트가 집계행에 생기지 않게(§49).
           // displayFunction(콤마 등)은 유지해 합계 숫자도 데이터 컬럼과 같은 포맷으로 표시된다.
           // ⚠ "실제 컬럼(_id 있는 td)" 가드 필수: cellInfo 에는 빈 키("" — id 없는 요소)가 섞여 있을 수
           //   있고, 기존 엔진은 그 키를 celltype 미해당으로 "td 미출력" 처리한다. 여기서 celltype 을
           //   강제하면 집계행만 여분 td(id="null")가 생겨 익명 컬럼이 만들어지고, auto 컬럼 몫이
           //   반토막 나 그리드 우측에 죽은 공간이 생긴다(실발생 — TPL018 "그리드가 꽉 안 참").
           readOnly = "true";
           _celltype = "input";
           _keyMask = null;
           _displayFunctionApply = null;
           _disabledFunction = null;
           _callFunction = null;
         }

         // colMerge(§49) — 진짜 rowspan 병합. 계획(_grd._mergePlan)은 _genTbody 가 렌더 창 안에서만
         // 계산한다. 병합 연속 행은 td 자체를 내지 않고(rowspan 이 그 자리를 차지) 런 머리 행에
         // rowspan="n" 을 단다. 값 숨김 방식이 아니므로 드래그/복사해도 값은 한 번만 잡힌다.
         // readonly+input 컬럼만 대상이라(계획 수집 조건) 편집/셀 좌표 로직과 충돌하지 않는다.
         var _mergeSpanAttr = "";
         var _mergeAlignStyle = "";
         if (!_isAggRow && cellTd != null && _id && _grd._mergePlan != null && _grd._mergePlan[_id] != null) {
           var _mp = _grd._mergePlan[_id];
           if (_mp.skips[_nowIndex]) continue;   // 병합 연속 행 — 이 컬럼 td 미출력
           _class = (_class + " moca_grid_cellmergecol").trim();
           var _mspan = _mp.spans[_nowIndex];
           if (_mspan > 1) {
             _mergeSpanAttr = ' rowspan="' + _mspan + '"';
             _class = (_class + " moca_grid_cellmerged").trim();
             // 병합 셀 텍스트 세로 위치 — 기본 middle(td 기본), data-m-colmergealign="top" 이면 위
             if (cellTd.getAttribute("data-m-colmergealign") === "top") {
               _mergeAlignStyle = "vertical-align:top;padding-top:5px;";
             }
           }
         }

         /* 본문 칸 가로 병합(2026-10-16) — td data-m-colspan="n" 이면 이 칸이 오른쪽 n-1 칸 자리까지 차지한다(colspan).
            덮인 칸은 td 를 내지 않는다(머리글은 그대로). 값은 이 칸 컬럼의 값 — 여러 값을 함께 보이려면 displayfunction 으로 만든다.
            읽기전용 input 칸만 대상(편집·셀 좌표와 충돌 방지 — colMerge 와 같은 조건). 합계·소계 행은 병합하지 않는다 */
         if (_hSkip > 0) { _hSkip--; continue; }
         var _hSpanAttr = "";
         if (!_isAggRow && cellTd != null && _id && (_celltype == null || _celltype == "input") && readOnly != "false") {
           var _hs = parseInt(cellTd.getAttribute("data-m-colspan"), 10) || 1;
           if (_hs > 1) {
             _hSpanAttr = ' colspan="' + _hs + '"';
             _hSkip = _hs - 1;
             _class = (_class + " moca_grid_cellhmerged").trim();
           }
         }

         var _keyMaskStr = (_keyMask != null) ? _keyMask : "";

         var _level = "";
         if (_levelId != null) _level = (_row[_levelId] + "");

         var _label = "";
         if (_labelId != null) _label = _row[_labelId];

         if (_row["_system"]["status"] == "C" && key != "status" && _addRowEditable != "false") {
           readOnly = "false";
           _toolTip = "false";
         }

         if (_grd.list && _grd.list[_nowIndex] && _grd.list[_nowIndex]["_system"] && _id) {
           var sysCell = _grd.list[_nowIndex]["_system"][_id];
           if (sysCell && sysCell["readonly"] != null) readOnly = sysCell["readonly"];
         }

         // ===== select =====
         if (_celltype == "selectbox" || _celltype == "combobox") {
           row += '<td id="' + _id + '" class="' + _class + '" data-m-name="' + _name + '" data-m-tooltip="' + _toolTip + '" data-m-celltype="' + _celltype + '" data-m-displayformat="' + _displayFormat + '" data-m-keymask="' + _keyMask + '" data-m-displayfunction="' + _displayFunction + '" data-m-readonly="' + readOnly + '"  style="' + _style + '"  >';
           // itemset 속성이 있으면 moca-selectbox 방식으로 _grd[_id] 자동 초기화
           if (_grd[_id] == null && _itemset != null) {
             var _itemList = JSON.parse(_itemset);
             var _itemCdField = _cdField || this.codeCd;
             var _itemNmField = _nmField || this.codeNm;
             /* 필드명을 안 적었고 항목이 selectbox 컴포넌트 기본 모양(cd/nm)이면 그것을 쓴다(2026-09-26, SAM1007).
                그리드 셀 기본은 code/codeNm 이라, cd/nm 로 적은 itemset 이 오류 없이 전부 「-선택-」으로 떴다.
                cdfield 를 적었거나 항목에 code 키가 있으면 종전 그대로다 */
             if (!_cdField && _itemList.length && _itemList[0][_itemCdField] === undefined && _itemList[0].cd !== undefined) {
               _itemCdField = 'cd';
               if (!_nmField) _itemNmField = 'nm';
             }
             _grd[_id] = {
               list: _itemList,
               codeOpt: { metaInfo: { codeCd: _itemCdField, codeNm: _itemNmField } }
             };
           }
           if (_grd[_id] != null) {
             var arr = _grd[_id].list;
             if (arr == null) arr = [];

             var codeOpt = _grd[_id].codeOpt;
             var _allOpt;
             if (codeOpt != null) _allOpt = codeOpt.allOption;

             _grd[_id]["map"] = moca.$g.listToMap(arr, codeOpt);

             var _metaInfo;
             if (codeOpt != null) _metaInfo = codeOpt.metaInfo;

             var _codeCd = this.codeCd;
             var _codeNm = this.codeNm;
             if (_metaInfo != null) {
               _codeCd = _metaInfo.codeCd;
               _codeNm = _metaInfo.codeNm;
             }

             var cd = "", nm = "", label = "";
             var selectTag = "";
             var isAllOpt = false;

             if (_allOpt != null) {
               var _reLabel = "";
               if (_allOpt.displayFormat != null && _allOpt.displayFormat != "null") {
                 _reLabel = _allOpt.displayFormat.replace("[value]", _allOpt.value).replace("[label]", _allOpt.label);
               } else {
                 _reLabel = _allOpt.label;
               }
               selectTag = '<input type="text" class="moca_select" style="" readonly value="' + moca.$g.escapeAttr(_reLabel) + '" onfocus="'+_scopeId+'.get(\''+_grd.id+'\')._openSelect(this)" >';   // §66
               cd = _allOpt.value;
               nm = _allOpt.label;
               label = _reLabel;
               isAllOpt = true;
             }

             var selectFlag = false;
             for (var c_d = 0, c_d_l = arr.length; c_d < c_d_l; c_d++) {
               var aData = arr[c_d];
               var _reLabel2 = "";
               var _cd = aData[_codeCd];
               var _nm = aData[_codeNm];

               if (_displayFormat != null && _displayFormat != "null") {
                 _reLabel2 = _displayFormat.replace("[value]", _cd).replace("[label]", _nm);
               } else {
                 _reLabel2 = _nm;
               }

               if (cell == aData[_codeCd]) {
                 selectFlag = true;
                 selectTag = this._getInputSelectTag(_reLabel2, _required);
                 cd = _cd;
                 nm = _nm;
                 label = _reLabel2;
                 break;
               }
             }

             /* 실제 목록 코드가 선택되지 않았더라도 chooseOption이 있으면 위에서 만든
                chooseOption input/label을 유지한다. 기존에는 이를 다시 '-선택-'으로
                덮어써 화면이 전달한 단계별 라벨을 초기 렌더에서 잃었다. */
             if (!selectFlag && !isAllOpt) {
               selectTag = this._getInputSelectTag("-선택-", _required);
               cd = "";
               nm = "-선택-";
               label = nm;
             }

             if (readOnly == "true") {
               row += moca.$g.sanitizeHtml(label);   // §66 — 코드명은 서버 데이터다
             } else if (_celltype == "combobox") {
               // combobox 셀 — 컨테이너에 moca_combobox 마커(컴포넌트 CSS 공유) + filterheader 표시
               row += this._getSelectDivTagForSelectbox(label, _required, cd, nm, ch, "moca_combobox");
               row += this._getInputComboboxTag(label, _required);
             } else {
               row += this._getSelectDivTagForSelectbox(label, _required, cd, nm, ch);
               row += selectTag;
             }
           }

           row += "</div></td>";

         // ===== input =====
         } else if (_celltype == "input") {
           var _reLabel3 = "";
           try {
             if (_displayFunction != null && moca.$g.resolveFn(_displayFunction) != null) {
               _reLabel3 = moca.$g.resolveFn(_displayFunction)(cell, _grd, _row["_system"]["realIndex"], _id);
             } else {
               _reLabel3 = cell;
             }
           } catch (e) {
             console.log("1009:" + e);
           }

           var _inTag = "";
           // jQuery: $(_grd).getAttribute('data-m-renderingdiv');
           var _renderingDiv = _grd.getAttribute("data-m-renderingdiv");

           /* XSS 무해화(§66) — 표시 문맥은 sanitize(마크업은 살리고 script·on* 제거),
              속성 문맥(value=)은 escapeAttr. displayFunction 이 만든 마크업도 여기를 지난다. */
           var _reLabel3S = moca.$g.sanitizeHtml(_reLabel3);

           if (_renderingDiv) {
             if (readOnly == "true") {
               _inTag = "<div>" + _reLabel3S + "</div>";
             } else {
               var _req2 = (_required == "true") ? " req" : "";
               _inTag = '<div data-m-innertype="input" class="moca_input' + _req2 + '">' + _reLabel3S + "</div>";
             }
           } else {
             if (readOnly == "true") {
               _inTag = "<div>" + _reLabel3S + "</div>";
             } else {
               var maxLen = String(_maxLength ?? "").trim();
               var cls = (_required == "true") ? "moca_input req" : "moca_input";
               _inTag =
                 '<input type="text" maxLength="' + maxLen + '"' +
                 ' onblur="' + _scopeId + '.get(\'' + _grd.id + '\')._cellSetValue(this,this.value);"' +
                 ' onkeydown="moca.$g.keydown(this,this.value,\'' + _keyMaskStr + '\');"' +
                 ' oninput="moca.$g.keyInput(this,\'' + _keyMaskStr + '\');"' +
                 " data-m-displayfunction='" + (_displayFunction || "") + "'" +
                 " data-m-displayfunctionapply='" + (_displayFunctionApply || "") + "'" +
                 ' class="' + cls + '"' +
                 ' style="' + _style + '"' +
                 ' value="' + moca.$g.escapeAttr(_reLabel3) + '"' +
                 ' onkeyup="'+_scopeId+'.get(\''+_grd.id+'\')._uptData(this)" onfocus="'+_scopeId+'.get(\''+_grd.id+'\')._evt_selectFocus(this)">';
             }
           }
		   
		   row += `
		     <td id="${_id}"${_mergeSpanAttr}${_hSpanAttr} class="${_class}" data-m-name="${_name}"
		         data-m-tooltip="${_toolTip}" data-m-celltype="${_celltype}"
		         data-m-displayfunction="${_displayFunction || ''}"
		         data-m-displayfunctionapply="${_displayFunctionApply || ''}"
		         data-m-editormode="${_editorMode || ''}"
		         style="${_mergeAlignStyle}${_style}"
		         data-m-readonly="${readOnly}"
		         onclick="${_scopeId}.get('${_grd.id}')._defaultCellClick(this)">
		       	 ${_inTag}
		     </td>
		   `;

         // ===== inputPop — 팝업 검색 셀 (구 inputButton 개명·정비, 실사용 0건이라 별칭 미유지) =====
         } else if (_celltype == "inputPop") {
           // 값 입력은 팝업으로만(input 은 표시 전용 readonly). 돋보기 클릭/Enter →
           // data-m-callfunction(this, realRowIndex, colId) 호출 — button 셀타입과 같은 시그니처.
           // 화면 함수가 $p.openPop(...) 으로 팝업을 열고 callback 에서 grd.setCellData 로 반영한다(폼 inputPop 과 동일 분업).
           var _reLabel4 = "";
           try {
             if (_displayFunction != null && moca.$g.resolveFn(_displayFunction) != null) _reLabel4 = moca.$g.resolveFn(_displayFunction)(cell, _grd, _row["_system"]["realIndex"], _id);
             else _reLabel4 = cell;
           } catch (e) { console.log("inputPop displayFunction:" + e); }

           var _inTag2 = "";
           var _typeP = _typeable === "true";   // 직접 쓰기 + 돋보기(팝업은 고른 값을 칸에 넣는다) — 대사처럼 글을 쓰다 목록에서 골라 넣는 칸
           if (readOnly == "true") {
             _inTag2 = "<div>" + moca.$g.sanitizeHtml(_reLabel4) + "</div>";   // §66
           } else {
             var _reqP = (_required == "true") ? " req" : "";
             var _hasCallP = String(_callFunction ?? "").trim() !== "";
             var _callP = _hasCallP ? _callFunction + "(this,'" + _nowIndex + "','" + _id + "')" : "";
             _inTag2 = '<div class="moca_grid_ippcell">'
                     + '<input type="text" class="moca_input' + _reqP + '"' + (_typeP ? '' : ' readonly') + ' value="' + moca.$g.escapeAttr(_reLabel4) + '"'
                     + ' onfocus="' + _scopeId + '.get(\'' + _grd.id + '\')._evt_selectFocus(this)"'
                     + (_typeP
                         ? ' maxLength="' + String(_maxLength ?? "").trim() + '"'
                           + ' onblur="' + _scopeId + '.get(\'' + _grd.id + '\')._cellSetValue(this,this.value);"'
                           + ' onkeyup="' + _scopeId + '.get(\'' + _grd.id + '\')._uptData(this)"'
                         : (_hasCallP ? ' onkeydown="if(event.key===\'Enter\'){' + _callP + ';}"' : ''))
                     + '>';
             if (_hasCallP) {
               _inTag2 += '<button type="button" class="moca_ipp_btn" title="검색" onclick="' + _callP + '" onfocus="' + _scopeId + '.get(\'' + _grd.id + '\')._evt_selectFocus(this)"></button>';
             }
             _inTag2 += '</div>';
           }

           row += '<td id="' + _id + '" class="' + _class + '" data-m-name="' + _name + '"  data-m-tooltip="' + _toolTip + '" data-m-celltype="' + _celltype + '" style="' + _style + '"  data-m-readonly="' + readOnly + '">' + _inTag2 + "</td>";

         // ===== inputCalendar — 날짜 선택 셀 (폼 inputCalendar 의 mocaCalendar 재사용) =====
         } else if (_celltype == "inputCalendar") {
           // 직접입력(change)과 달력선택 모두 _calCellCommit 단일 경로로 확정 — 일자범위(min/max)는
           // 폼과 같은 체인(엔진 기본 → mconfig.calendarDateRange → 셀 data-m-datemin/max)으로 검증한다.
           // 래퍼 div(data-m-calhost)가 범위 속성을 실어 나른다(mocaCalendar 가 closest 로 찾음).
           // 표시값 — 기본 yyyy-MM-dd 로 정규화("2021-12-14T01:09:01" 같은 DB 원본도 날짜만 보이게),
           // data-m-displayformat(날짜 토큰)이 있으면 그 형식. displayFunction 지정 시엔 그쪽이 우선.
           var _reLabelC = "";
           try {
             if (_displayFunction != null && moca.$g.resolveFn(_displayFunction) != null) _reLabelC = moca.$g.resolveFn(_displayFunction)(cell, _grd, _row["_system"]["realIndex"], _id);
             else _reLabelC = this._calCellFormat(cell, (_displayFormat != null && String(_displayFormat).trim() !== "" && _displayFormat !== "null") ? _displayFormat : "yyyy-MM-dd");
           } catch (e) { console.log("inputCalendar displayFunction:" + e); }

           var _inTagC = "";
           if (readOnly == "true") {
             _inTagC = "<div>" + moca.$g.sanitizeHtml(_reLabelC) + "</div>";   // §66
           } else {
             var _reqC = (_required == "true") ? " req" : "";
             var _dminC = cellTd.getAttribute("data-m-datemin");
             var _dmaxC = cellTd.getAttribute("data-m-datemax");
             _inTagC = '<div class="moca_grid_calcell" data-m-calhost="true"'
                     + (_dminC ? ' data-m-datemin="' + _dminC + '"' : '')
                     + (_dmaxC ? ' data-m-datemax="' + _dmaxC + '"' : '') + '>'
                     + '<input type="text" class="moca_input' + _reqC + '" value="' + moca.$g.escapeAttr(_reLabelC) + '"'
                     + ' onfocus="this.setAttribute(\'data-m-prev\',this.value);' + _scopeId + '.get(\'' + _grd.id + '\')._evt_selectFocus(this)"'
                     + ' onkeydown="moca.$g.keydown(this,this.value,\'' + _keyMaskStr + '\');"'
                     + ' onchange="' + _scopeId + '.get(\'' + _grd.id + '\')._calCellCommit(this);"'
                     + '>'
                     + '<button type="button" class="moca_ica_btn" title="달력선택" onclick="' + _scopeId + '.get(\'' + _grd.id + '\')._calCellOpen(this)"></button>'
                     + '</div>';
           }

           row += '<td id="' + _id + '" class="' + _class + '" data-m-name="' + _name + '"  data-m-tooltip="' + _toolTip + '" data-m-celltype="' + _celltype + '" style="' + _style + '"  data-m-readonly="' + readOnly + '">' + _inTagC + "</td>";

         // ===== button =====
         } else if (_celltype == "button") {
           var btnLabel = cellTd.getAttribute("data-m-btnlabel");
           /* 버튼 라벨도 표시 함수로 행마다 바꿀 수 있다 — fn(값, grd, realIndex, colId) → 라벨 문자열.
              함수가 없거나 빈 값을 돌려주면 data-m-btnlabel 을 쓴다(2026-09-30 — 허용된 행은 [해제], 나머지는 [허용]). */
           if (_displayFunction != null && moca.$g.resolveFn(_displayFunction) != null) {
             try {
               var _dynLabel = moca.$g.resolveFn(_displayFunction)(cell, _grd, _row["_system"]["realIndex"], _id);
               if (_dynLabel != null && String(_dynLabel) !== "") btnLabel = String(_dynLabel);
             } catch (e) {
               console.log("[grid] button label displayFunction:", e);
             }
           }
           var _reLabel5 = "";
           var isDisabled = "";
           var _isdis = false;

           try {
             if (_disabledFunction != null && moca.$g.resolveFn(_disabledFunction) != null) {
               _isdis = moca.$g.resolveFn(_disabledFunction)(cell, _grd, _row["_system"]["realIndex"]);
               if (_isdis) isDisabled = "disabled";
             }
             _reLabel5 = cell;
           } catch (e) {
             console.log("1132:" + e);
           }

           var _inTag3 = "";
           if (readOnly == "true") {
             _inTag3 = moca.$g.sanitizeHtml(_reLabel5);   // §66
           } else {
             if (String(_callFunction ?? "").trim() !== "") {
               _inTag3 = '<div class="grid_btn">';
               _inTag3 += '<button type="button" onclick="' + _callFunction + '(this,\'' + _nowIndex + '\',\'' + _id + '\')" onfocus="'+_scopeId+'.get(\''+_grd.id+'\')._evt_selectFocus(this)" ' + isDisabled + ">" + moca.$g.sanitizeHtml(btnLabel) + "</button>";
               _inTag3 += "</div>";
             }
           }

           row += '<td id="' + _id + '" class="' + _class + '" data-m-name="' + _name + '"  data-m-tooltip="' + _toolTip + '" data-m-celltype="' + _celltype + '" style="' + _style + '"  data-m-readonly="' + readOnly + '"  data-m-disabledfunction="' + _disabledFunction + '">' + _inTag3 + "</td>";

         // ===== tree =====
         } else if (_celltype == "tree") {
           var _inTag4 = "";
           if (String(_label ?? "").trim() !== "") {
             var icon_folder;
             var preLevel = (_row_pre != null) ? _row_pre[_levelId] : 0;
             var nextLevel = (_row_next != null) ? _row_next[_levelId] : 0;

             if (
               (_level > preLevel && _level == nextLevel) ||
               _level > nextLevel ||
               (_row_pre != null && _row_pre["_system"]["isLeaf"] == "true" && _level == preLevel) ||
               (_row_pre != null && _row_pre["_system"]["isLeaf"] == "true" && _level == preLevel && _level == nextLevel)
             ) {
               icon_folder = "moca_grid_leaf";
               _row["_system"]["isLeaf"] = "true";
             } else {
               var isExp;
               var usetree2 = _grd.getAttribute("data-m-usetree");
               if (usetree2 == "true") isExp = _row["_system"]["expand"];
               else isExp = "true";

               icon_folder = (isExp == "false") ? "moca_grid_plus" : "moca_grid_minus";
               _row["_system"]["isLeaf"] = "false";
             }

             var line = "";
             if (_level == 1) {
               line = "";
             } else if (_level == 2) {
               line = (_row["_system"]["isLeaf"] == "true") ? '<div class="moca_grid_last"></div>' : '<div class="moca_grid_midddle"></div>';
             } else {
               var lineNum = _level - 2;
               for (var i2 = 0; i2 < lineNum; i2++) line += '<div class="moca_grid_line"></div>';
               line += (_row["_system"]["isLeaf"] == "true") ? '<div class="moca_grid_last"></div>' : '<div class="moca_grid_midddle"></div>';
             }

             var ct_nm = "";
             if (_level == 1 && cellTd.getAttribute("data-m-depth1iconclass") != null) {
               ct_nm = '<span class="category ' + cellTd.getAttribute("data-m-depth1iconclass") + '">' + cellTd.getAttribute("data-m-depth1iconclass") + "</span>";
             } else if (_level == 2 && cellTd.getAttribute("data-m-depth2iconclass") != null) {
               ct_nm = '<span class="category ' + cellTd.getAttribute("data-m-depth2iconclass") + '">' + cellTd.getAttribute("data-m-depth2iconclass") + "</span>";
             } else if (_level == 3 && cellTd.getAttribute("data-m-depth3iconclass") != null) {
               ct_nm = '<span class="category ' + cellTd.getAttribute("data-m-depth3iconclass") + '">' + cellTd.getAttribute("data-m-depth3iconclass") + "</span>";
             } else if (_level == 4 && cellTd.getAttribute("data-m-depth4iconclass") != null) {
               ct_nm = '<span class="category ' + cellTd.getAttribute("data-m-depth4iconclass") + '">' + cellTd.getAttribute("data-m-depth4iconclass") + "</span>";
             } else if (_level == 5 && cellTd.getAttribute("data-m-depth2iconclass") != null) {
               ct_nm = '<span class="category ' + cellTd.getAttribute("data-m-depth5iconclass") + '">' + cellTd.getAttribute("data-m-depth5iconclass") + "</span>";
             }
             _inTag4 += `<span>${line}<div class="${icon_folder}" onclick="${_scopeId}.get('${_grd.id}')._grid_expand(this);"></div>${ct_nm}<label>${moca.$g.sanitizeHtml(_label)}</label></span>`;   // §66
           }

           row += '<td id="' + _id + '" class="' + _class + '" data-m-name="' + _name + '"  data-m-tooltip="' + _toolTip + '" data-m-celltype="' + _celltype + '" style="' + _style + '"  data-m-readonly="' + readOnly + '" class="tal">' + _inTag4 + "</td>";

         // ===== checkbox =====
         } else if (_celltype == "checkbox") {
           var _trueValue = cellTd.getAttribute("data-m-truevalue");
           var _falseValue = cellTd.getAttribute("data-m-falsevalue");

           var _reLabel6 = "";
           var isDisabled2 = "";
           var _isdis2 = false;

           try {
             if (_disabledFunction != null && moca.$g.resolveFn(_disabledFunction) != null) {
               _isdis2 = moca.$g.resolveFn(_disabledFunction)(cell, _grd, _row["_system"]["realIndex"]);
               if (_isdis2) isDisabled2 = "disabled";
             }
             _reLabel6 = cell;
           } catch (e) {
             console.log("1090:" + e);
           }

           var isChecked = (_reLabel6 == _trueValue) ? "checked" : "";
           var _inTag5 = "";

           if (readOnly == "true") {
             _inTag5 = moca.$g.sanitizeHtml(_reLabel6);   // §66
           } else {
             _inTag5 = '<div class="moca_checkbox_grid">';
             _inTag5 += '<input type="checkbox" class="moca_checkbox_input" name="cbx" id="cbx_' + _scopeId+ "_" + _grd.id + "_" + _nowIndex + '" data-m-grdid=' + _grd.id + ' value="' + moca.$g.escapeAttr(_trueValue) + '" ' + isChecked + " " + isDisabled2 + " >";
             _inTag5 += '<label class="moca_checkbox_label" for="cbx_' + _scopeId +"_" + _grd.id + "_" + _nowIndex + '"  >label</label>';
             _inTag5 += "</div>";
           }
           row += `<td id="${_id}" class="${_class}" data-m-name="${_name}"  data-m-tooltip="${_toolTip}" data-m-celltype="${_celltype}" style="${_style}"  data-m-readonly="${readOnly}" data-m-truevalue="${_trueValue}" data-m-falsevalue="${_falseValue}"  data-m-disabledfunction="${_disabledFunction}" onclick="${_scopeId}.get('${_grd.id}')._defaultCellClick(this)" >${_inTag5}</td>`;

         // ===== radio =====
         } else if (_celltype == "radio") {
           var _reLabel7 = "";
           var isDisabled3 = "";
           var _isdis3 = false;

           try {
             if (_disabledFunction != null && moca.$g.resolveFn(_disabledFunction) != null) {
               _isdis3 = moca.$g.resolveFn(_disabledFunction)(cell, _grd, _row["_system"]["realIndex"]);
               if (_isdis3) isDisabled3 = "disabled";
             }
             _reLabel7 = cell;
           } catch (e) {
             console.log("1090:" + e);
           }

           var _inTag6 = "";
           if (readOnly == "true") {
             _inTag6 = _reLabel7;
           } else {
             _inTag6 = '<div class="moca_radio_grid">';
             var _rdoArr = JSON.parse(cellTd.getAttribute("data-m-itemset"));
             for (var r = 0; r < _rdoArr.length; r++) {
               var isChecked2 = (_row["TEST_YN"] == _rdoArr[r].value) ? "checked" : "";
               _inTag6 += '<input type="radio" class="moca_radio" name="rdo__' + this.pageId + "_" + _grd.id + "_" + _nowIndex + '" id="rdo_' + r + "_" + this.pageId + "_" + _grd.id + "_" + _nowIndex + _rdoArr[r].value + '" data-m-grdid=' + _grd.id + ' value="' + _rdoArr[r].value + '" ' + isChecked2 + " " + isDisabled3 + " >";
               _inTag6 += '<label class="moca_radio_label" for="rdo_' + r + "_" + this.pageId + "_" + _grd.id + "_" + _nowIndex + _rdoArr[r].value + '"  >' + _rdoArr[r].label + "</label>";
             }
             _inTag6 += "</div>";
           }

           row += `<td id="${_id}" class="${_class}" data-m-name="${_name}"  data-m-tooltip="${_toolTip}" data-m-celltype="${_celltype}" style="${_style}"  data-m-readonly="${readOnly}" data-m-disabledfunction="${_disabledFunction}" onclick="${_scopeId}.get('${_grd.id}')._defaultCellClick(this)" >${_inTag6}</td>`;
         }
       }
     }

     row += "</tr>";
     return row;
   },
	
   _setRowSelection (grd,_tdObj){ 
       ['row select 표시'];
	   var _realIndex = grd.getAttribute("data-m-selectedrealrowindex");

	   if (_realIndex != null && String(_realIndex).trim() !== '') {
	     // tbody:first > tr[realrowindex=...]
	     var foundedRow = grd.querySelectorAll(
	       `tbody > tr[data-m-realrowindex="${CSS.escape(String(_realIndex))}"]`
	     );

	     var selectedRow = null;
	     if (foundedRow.length === 1) selectedRow = foundedRow[0];

	     if (selectedRow != null) {
	       var _bgcolor = this.rowSelectedColor;

	       var attrColor = grd.getAttribute("data-m-rowselectedcolor");
	       if (attrColor != null && String(attrColor).trim() !== '') {
	         _bgcolor = attrColor;
	       }

	       // 기존 색 초기화: tbody:first의 모든 tr의 모든 셀(td/th)
	       var tbody = grd.querySelector("tbody");
	       if (tbody) {
	         tbody.querySelectorAll("tr > *").forEach(function (cell) {
	           cell.style.backgroundColor = "";
	           cell.style.color = "";
	         });
	       }

	       // 선택된 row 색 적용
	       var _selColors = this._resolveRowSelectColors(_bgcolor);
	       Array.from(selectedRow.children).forEach(function (cell) {
	         cell.style.backgroundColor = _selColors.bg;
	         cell.style.color = _selColors.fg;
	       });
	     }
	   }
   },

   setRowSelect (_idx){
	   this.setFocus(_idx, null, (idx) => {		
		      
		// 데이터 행만 대상 — 그리드 div 안 부속 테이블(gridDetail/col_showhide 등)의
		// realrowindex 없는 tr 이 잡히면 selectedRealRowIndex 가 "null" 로 오염된다
		   let _row = this.querySelector(`.moca_grid_body tbody tr[data-m-realrowindex="${idx}"]`);		   
		   _row.querySelector('td').click();
	   });

   },
      
   /* 총건수 표시(+numberList 페이지버튼 렌더) — 인스턴스 기준(2026-07-16 정규화 — grd 첫인자 폐지) */
   setTotalCnt (cnt){
          var grd = this;
          grd.totalCnt = cnt;
          if(moca.$g.getAttrObj(grd,'data-m-paging').type == 'numberList'){
          	this.setNumberListCnt(cnt);
          }
		  const el = grd.querySelector('.grid_total .txt_blue');
		  if (el) {
		    el.innerHTML = moca.$g.comma(cnt);
		  }
   },
	  
   /* numberList 페이지번호 그룹 렌더 — 인스턴스 기준(2026-07-16 정규화 — grd 첫인자·문자열 id 분기 폐지) */
   setNumberListCnt (cnt){
          var grd = this;
          var numListCnt = this._getNumListCnt(grd); //3
          var _onPageClick = moca.$g.getAttrObj(grd,'data-m-paging')['data-m-onpageclick'];
          var _pageGroupItemMax = Number(moca.$g.getAttrObj(grd,'data-m-paging').pageGroupItemMax);
          if (!_pageGroupItemMax) _pageGroupItemMax = 10;   // 미지정 기본 10
          /* 모바일 반응형은 페이지번호 최대 5개 — 좁은 폭에서 10개는 페이징 바가 넘친다.
             판정은 moca.$g.isMobileView(§0-9 절대 규칙 — 뷰포트 ≤768px + 좁은 패널 .mdi_narrow 2경로).
             전환 시 재렌더: 창 리사이즈는 파일 말미 mql 리스너, 패널 좁힘은 mdi._setPaneNarrow 가 호출 */
          if (moca.$g.isMobileView(grd)) _pageGroupItemMax = Math.min(_pageGroupItemMax, 5);
          var _showItemCnt;
          if(_pageGroupItemMax < numListCnt){
          	//총리스트목록 - 보여질목록아이템갯수 0보다 크면 보여질아이템갯수로 보여주고 아닐경우 총리스트목록을보여준다.
          	// var _showItemCnt = Math.ceil(numListCnt/_pagingItemCnt)+1;//3/2
          	 _showItemCnt = _pageGroupItemMax;//3/2  
          }else{
          	 _showItemCnt = numListCnt;
          }
          var a = grd.querySelector('.moca_grid_paging > .num');
          var aTag = '';
          var currentPage  = this.getCurrentPage(grd);
          
          if(currentPage == null){
      		currentPage = 1;
      	}

          var startPage = 0;
          if(currentPage%_showItemCnt == 0){
          	startPage = parseInt(currentPage/_showItemCnt-1)*_showItemCnt+1;
          }else{
          	startPage = parseInt(currentPage/_showItemCnt)*_showItemCnt+1;
          }
          
          var lastPage = this._getNumListCnt(grd);
   		for(var i=startPage; i < startPage+_showItemCnt; i++){ 
          	var classon = '';
          	if(currentPage == i){
          		classon = 'class="on" title="현재위치"';
          	}
          	aTag += '<button type=\"button\" '+classon+' onclick=\"'+grd.getAttribute('data-m-scopeid')+'.get(\''+grd.id+'\')._onPageClick(this,'+i+','+_onPageClick+')\" >'+i+'</button>';
          	if(i == lastPage){
           		break;
           	}
          };
      	
          return a.innerHTML = aTag;
     },
	  
	 _getNumListCnt (grd){
     	// totalCnt 등 상태는 컴포넌트 인스턴스(el._comp)에 저장된다. closest()로 얻은 엘리먼트가 넘어오면
     	// el.totalCnt 가 undefined → NaN 이 되어 pagingNext/Last 의 마지막페이지 계산이 깨지므로 인스턴스로 해석한다.
     	var _grd = (grd && grd._comp) ? grd._comp : grd;
     	var numListCnt = Math.ceil(_grd.totalCnt/moca.$g.getAttrObj(_grd,'data-m-paging').listCntPerPage);
     	return numListCnt;
     },
	 
	 getCurrentPage (_pageButtonOrGridObj){
     	if(_pageButtonOrGridObj == null || _pageButtonOrGridObj.currentPage == null){
     		return 1;
     	}else{
     		return _pageButtonOrGridObj.currentPage;
     	}
     },
		 
	_setVirtualScroll (_grd){
	    var _default_cell_height = this._getCellHeight(_grd);

		// thead 높이
		var thead = _grd.querySelector('thead');
		var theadHeight = thead ? _gridLayoutH(thead) : 0;

		var fullHeight = _default_cell_height * _grd.list.length + theadHeight;

		// .moca_grid_body
		var div = _grd.querySelector('.moca_grid_body');
		if (div && div.scrollWidth > div.clientWidth && moca.$g.getDevice() !== 'mobile') {
		  // 세로 스크롤 +1 row 보정
		  fullHeight += _default_cell_height;
		}

		// 높이 적용
		var heightTarget = _grd.querySelector('#' + CSS.escape(_grd.id + '_grid_height'));
		if (heightTarget) {
		  heightTarget.style.height = fullHeight + 'px';
		}

	},
	
	_sFunction (yscroll) {
	    if(yscroll==null){
	        return;
	    }
	    this._updateSwipeThumb(yscroll);

        this.pageId = yscroll.getAttribute("data-m-pageid");
        this.srcId = yscroll.getAttribute("data-m-srcid");
        var _grdId = yscroll.getAttribute("data-m-componentid");
        //var _grd = moca.$g.getObj(_grdId,moca.$g.getFrame(window[this.getAttribute('data-m-scopeid')]));
        var _grd = this;
		var onScrollEnd = _grd.getAttribute('data-m-onscrollend');
        var _default_cell_height = this._getCellHeight(_grd);


  
        var topPosition = yscroll.scrollTop;
        var startIdx = parseInt(topPosition/_default_cell_height); 
        var remainder= parseInt(topPosition%_default_cell_height); 
        var yscrollIdx = _grd.getAttribute("data-m-yscrollidx");
        if(yscrollIdx == null) yscrollIdx = 0;
            this._setVirtualScroll(_grd);
            
        var isEnd = false;
        

        //세로스크롤처리
		var _offsetHeight = yscroll.offsetHeight;
		var _scrollHeight = yscroll.scrollHeight;
		var _scrollTop = yscroll.scrollTop;
		if(_offsetHeight > _scrollHeight){
			_scrollHeight = _offsetHeight;
		}
		//console.log('remainder'+remainder);
        // 바닥 도달 판정(-1 은 서브픽셀 허용오차). 기존 isEnd(onScrollEnd 발화) 조건은 remainder>0 그대로 보존.
        var _atBottom = (yscroll.offsetHeight != _scrollHeight) && (yscroll.offsetHeight + yscroll.scrollTop >= _scrollHeight - 1);
        if (_atBottom) {
            if (remainder > 0) isEnd = true;
            // 끝 클램프 — 마지막 행이 온전히 보이도록 "뒤에서 fit 개" 창을 직접 렌더한다.
            // startIdx 역산 방식은 스페이서 보정(+1행)·thead 실측 반올림·DPI 배율에 따라
            // 마지막 행이 창 밖으로 밀리거나 잘려 안 보일 수 있다(93건 중 92까지만 보이는 증상).
            var _bodyEl = _grd.querySelector('.moca_grid_body');
            var _theadEl = _grd.querySelector('thead');
            var _avail = (_bodyEl ? _bodyEl.clientHeight : 0) - (_theadEl ? _gridLayoutH(_theadEl) : 0);
            // 행 피치는 실측 우선 — 트리 아이콘/DPI 배율 등으로 실제 tr 이 지정 셀높이보다 크면
            // 지정값 기반 fit 이 과대해져 마지막 행이 화면 밖으로 잘린다.
            // 트리는 부모/리프 행높이가 다를 수 있어 첫 행이 아닌 렌더된 행 전체의 최대값으로 잰다.
            var _pitch = _default_cell_height;
            if (_bodyEl) {
                var _trs = _bodyEl.querySelectorAll('tbody tr');
                for (var _ti = 0; _ti < _trs.length; _ti++) {
                    var _trH = _gridLayoutH(_trs[_ti]);
                    if (_trH > _pitch) _pitch = _trH;
                }
            }
            var _fit = Math.floor(_avail / _pitch);
            if (_fit < 1) _fit = 1;
            var _lastStart = _grd.list.length - _fit;
            if (_lastStart < 0) _lastStart = 0;
            this._genTbody(_grd, _grd.list, _lastStart, false);
            // 렌더 후 실측 보정 — 피치는 지정 셀높이+1(보더) 기준인데 border-collapse 로 실제 행이
            // 1px 작게 렌더되면 큰 뷰포트에서 오차가 누적돼 바닥에 한 행 이상 여백이 남는다.
            // 실제 렌더 결과를 재서: 여백이 한 행 이상이면 창을 한 행 당겨 더 보여주고(반복),
            // 마지막 행이 잘리면 한 행 줄인다(1회 후 종료 — 확장과의 핑퐁 방지).
            var _tb = _bodyEl ? _bodyEl.querySelector('tbody') : null;
            if (_tb && _tb.lastElementChild) {
                var _endIdx = parseInt(_tb.lastElementChild.getAttribute('data-m-realrowindex'), 10);
                for (var _adj = 0; _adj < 3 && _tb.lastElementChild; _adj++) {
                    var _bodyBottom = _bodyEl.getBoundingClientRect().bottom;
                    var _lastBottom = _tb.lastElementChild.getBoundingClientRect().bottom;
                    if (_lastBottom > _bodyBottom + 0.5) {
                        // 마지막 행 잘림 → 한 행 줄이고 종료
                        if (_lastStart >= _grd.list.length - 1) break;
                        _lastStart++;
                        this._genTbody(_grd, _grd.list, _lastStart, false);
                        break;
                    }
                    if (_lastStart > 0 && (_bodyBottom - _lastBottom) / _gridZoomOf(_bodyEl) >= _pitch) {
                        // 한 행 이상 여백 → 한 행 더 표시
                        _lastStart--;
                        this._genTbody(_grd, _grd.list, _lastStart, false);
                        // 확장 탓에 _genTbody 내부 창 개수 상한으로 끝 행이 밀려나면 되돌리고 종료
                        var _newEnd = _tb.lastElementChild ? parseInt(_tb.lastElementChild.getAttribute('data-m-realrowindex'), 10) : -1;
                        if (_newEnd < _endIdx) {
                            _lastStart++;
                            this._genTbody(_grd, _grd.list, _lastStart, false);
                            break;
                        }
                        continue;
                    }
                    break;
                }
            }
        }else{
        	this._genTbody(_grd,_grd.list,startIdx,false);//마지막스크롤이 아니면 정상적인 인덱스로 보여줘야함
        }
            
        if(isEnd){
            var func = moca.$g.resolveFn(onScrollEnd);
            if(func != null){
                func(function(){
                    var topPosition = yscroll.scrollTop;
                    var startIdx = parseInt(Math.ceil(topPosition/_default_cell_height)); 
                    var yscrollIdx = _grd.getAttribute("data-m-yscrollidx");
                    if(yscrollIdx == null) yscrollIdx = 0;
                    
                    this._setVirtualScroll(_grd);
                    this._genTbody(_grd,_grd.list,startIdx+1,true);////0번째라인이 일부를 보여줄수없으므로 마지막한라인더 보여줘야 다 보여줄수있음
                });
            }
        }

	},  
	
	_wFunction (yscroll) {
	    //var _grd = document.getElementById(yscroll.getAttribute("data-m-componentid"));
	    
	    //var _grd = moca.$g.getObj(yscroll.getAttribute("data-m-componentid"),moca.$g.getFrame(window[this.getAttribute('data-m-scopeid')]));
	    var _grd = this;
		var _default_cell_height = this._getCellHeight(_grd);
	    var val  =0;
	    if (event.deltaY < 0) {
	        val = yscroll.scrollTop - _default_cell_height;
	    }else{
	        val = yscroll.scrollTop + _default_cell_height;
	    }
	    try{
	        //yscroll.scrollTo(0,val);//IE 비호환API
	        yscroll.scrollTop = val;
	    }catch(e){
	        console.log('_wFunction error:',e);
	    }
	},
	
	_fn_display_rownum (_value,_grd,_rowIndex,_colId){
	    ['순번 '];
	    // 집계행(소계/합계, §49)은 번호 없음. 집계행이 섞인 목록의 데이터 행은
	    // _applyCalc 가 매겨둔 dispNo(집계행 건너뛴 순번)를 써서 번호가 밀리지 않게 한다.
	    var _aggRw = (_grd != null && _grd.list != null) ? _grd.list[Number(_rowIndex)] : null;
	    if (_aggRw != null && _aggRw._system != null && _aggRw._system.agg != null) return "";
	    var _no = (_aggRw != null && _aggRw._system != null && _aggRw._system.dispNo != null && (_grd._aggCnt || 0) > 0)
	        ? _aggRw._system.dispNo : (Number(_rowIndex) + 1);
	    var _txt = moca.$g.comma(_no)+"";

	    /* 셀 폭 초과 시 자동 축소(가로압축) — font-size 는 12px 유지(ui 스킬 최소폰트 규칙)하고
	       scaleX 로만 압축해 컬럼 고정폭 안에 전부 보이게 한다. 폭 이내면 기존처럼 순수 텍스트 반환.
	       (readonly input 셀은 displayFunction 결과를 HTML 로 삽입하므로 span 래핑 가능) */
	    var _colW = 0;
	    try {
	        var _col = (_grd && _grd.querySelector)
	            ? _grd.querySelector('colgroup col[data-m-columnkey="' + (_colId || 'ROW_NUM') + '"]')
	            : null;
	        if (_col) _colW = parseFloat(_col.style.width) || 0;
	    } catch (e) {}
	    if (!_colW) return _txt;

	    var _avail = _colW - 8;                       // moca_cell_slim 좌우 패딩 4px씩 제외
	    var _need = 0;                                // 12px 폰트 글리프 폭 추정: 숫자 ≈7px, 콤마 ≈4px
	    for (var i = 0; i < _txt.length; i++) _need += (_txt.charAt(i) === ',') ? 4 : 7;
	    if (_need <= _avail) return _txt;

	    var _scale = Math.max(_avail / _need, 0.5);   // 가독성 위해 최대 50% 까지만 압축
	    return '<span style="display:inline-block;transform:scaleX(' + _scale.toFixed(3) + ');transform-origin:left center;white-space:nowrap;">' + _txt + '</span>';
	},
	
	//태그정의
	_getInputSelectTag (_label,_req){
	    ['_getInputSelectTag for grid cell'];
	    if(_req == "true"){
	        _req = "req";
	    }else{
	        _req = "";
	    }
	    var selectTag = '<input type="text" class="moca_select '+_req+'" readonly value="'+moca.$g.escapeAttr(_label)+'" onclick="'+this.getAttribute('data-m-scopeid')+'.get(\''+this.id+'\')._openSelect(this)" >';//§66 onfocus="$m._evt_selectFocus(this)"
	    return selectTag;
	},

	/* combobox 셀 접힘 표시 — 폼 combobox 컴포넌트와 동일 구조(.filterheader > input.moca_input + .btn_cmb).
	   input/화살표버튼 아무거나 클릭하면 검색 목록(_openCombobox)이 열린다. this=그리드 인스턴스. */
	_getInputComboboxTag (_label,_req){
	    ['_getInputComboboxTag for grid cell'];
	    _req = (_req == "true") ? "req" : "";
	    var _open = this.getAttribute('data-m-scopeid')+'.get(\''+this.id+'\')._openCombobox(this)';
	    return '<div class="filterheader '+_req+'">'
	         +   '<input type="text" class="moca_input" readonly value="'+moca.$g.escapeAttr(_label)+'" onclick="'+_open+'">'   // §66
	         +   '<button type="button" class="btn_cmb" onclick="'+_open+'"></button>'
	         + '</div>';
	},

	_detailView1 (_thisObj) {
	    var _type = moca.$g.getType(_thisObj); 
	    var grd = this;
	    this._detailViewContentCopy(_thisObj);
	    grd.setAttribute('data-m-selecteddetailview',1);
	    var selectedRealRowIndex = grd.getAttribute("data-m-selectedrealrowindex");
	    if(selectedRealRowIndex != null){
	        var foundedRow = grd.querySelector('tbody > tr[data-m-realrowindex="' + selectedRealRowIndex + '"]');
	        var tdArr = foundedRow.querySelectorAll('td');
	        this._removeCol(tdArr);
	        var _html = '';
	        for(var i=0;i < tdArr.length; i++){
	            var aTd = tdArr[i];
	            _html +='           <tr data-m-realrowindex='+selectedRealRowIndex+'> ';
	            _html += this._detailViewMakeTd(aTd);
	            _html +='           </tr> ';
	        }
	        
	        grd.querySelector('#gridDetail2').innerHTML = '';
	        grd.querySelector('#gridDetail3').innerHTML = ''
	        grd.querySelector('#gridDetail1').innerHTML = _html;
	        grd._detailInitComponents(grd.querySelector('#gridDetail1'), selectedRealRowIndex);
	        _thisObj.closest("div[data-m-type="+_type+"]").querySelector(".gridDetail_body").style.display = 'block';
	    }else{
	        moca.$g.alert("상세보기할 행을 선택하세요!");
	    }

	},
	_detailView2 (_thisObj) {
	    var _type = moca.$g.getType(_thisObj); 
	    var grd = this;
	    this._detailViewContentCopy(_thisObj);
	    grd.setAttribute('data-m-selecteddetailview',2);

	    var selectedRealRowIndex = grd.getAttribute("data-m-selectedrealrowindex");
	    var foundedRow = grd.querySelector('tbody > tr[data-m-realrowindex="' + selectedRealRowIndex + '"]');
	    var tdArr = foundedRow.querySelectorAll('td');
	    this._removeCol(tdArr);
	    var _html = '';
	    
	    for(var i=0;i < tdArr.length;){
	        _html +='           <tr data-m-realrowindex='+selectedRealRowIndex+'> ';
	        
	        var aTd = tdArr[i];
	        _html += this._detailViewMakeTd(aTd);
	        if(i+1 < tdArr.length){
	            var aTd = tdArr[i+1];

	            _html += this._detailViewMakeTd(aTd);
	        }else{
	            _html +='               <th><label></label></th> ';
	            _html +='               <td></td> ';
	        }
	        _html +='           </tr> ';
	        i = i+2;
	    }
		grd.querySelector('#gridDetail1').innerHTML = '';
        grd.querySelector('#gridDetail3').innerHTML = ''
        grd.querySelector('#gridDetail2').innerHTML = _html;
        grd._detailInitComponents(grd.querySelector('#gridDetail2'), selectedRealRowIndex);
	    _thisObj.closest("div[data-m-type="+_type+"]").querySelector(".gridDetail_body").style.display = 'block';
	},
	
	_detailView3 (_thisObj) {
	    var _type = moca.$g.getType(_thisObj); 
	    var grd = this;
	    this._detailViewContentCopy(_thisObj);
	    grd.setAttribute('data-m-selecteddetailview',3);
	    var selectedRealRowIndex = grd.getAttribute("data-m-selectedrealrowindex");
	    var foundedRow = grd.querySelector('tbody > tr[data-m-realrowindex="' + selectedRealRowIndex + '"]');
	    var tdArr = foundedRow.querySelectorAll('td');
	    this._removeCol(tdArr);
	    var _html = '';
	    for(var i=0;i < tdArr.length;){
	        _html +='           <tr data-m-realrowindex='+selectedRealRowIndex+'> ';
	        
	        var aTd = tdArr[i];
	        _html += this._detailViewMakeTd(aTd);
	        i = i+1;
	        if(i < tdArr.length){
	            var aTd = tdArr[i];
	            _html += this._detailViewMakeTd(aTd);
	        }else{
	            _html +='               <th><label></label></th> ';
	            _html +='               <td></td> ';
	            _html +='               <th><label></label></th> ';
	            _html +='               <td></td> ';    
	            break;
	        }
	        i = i+1;
	        if(i < tdArr.length){
	                var aTd = tdArr[i];
	                _html += this._detailViewMakeTd(aTd);
	        }else{
	            _html +='               <th><label></label></th> ';
	            _html +='               <td></td> ';
	            break;
	        }
	        _html +='           </tr> ';
	        i = i+1;
	    }
		grd.querySelector('#gridDetail1').innerHTML = '';
        grd.querySelector('#gridDetail2').innerHTML = ''
        grd.querySelector('#gridDetail3').innerHTML = _html;
        grd._detailInitComponents(grd.querySelector('#gridDetail3'), selectedRealRowIndex);
	    _thisObj.closest("div[data-m-type="+_type+"]").querySelector(".gridDetail_body").style.display = 'block';

	},
	
	/* 상세뷰 한 셀 → <th>라벨</th><td>필드</td>.
	   편집형(input/select/radio/checkbox) 셀은 2200 Form 과 동일한 실제 MOCA 컴포넌트로 렌더(값은 init 후 _detailBindValues 가 주입),
	   읽기전용/표시함수 셀은 현재 표시값을 읽기전용 텍스트로 유지(폼 readonly 인풋과 동일 스타일). */
	_detailViewMakeTd (aTd) {
	    var colId = aTd.getAttribute("id");
	    var name  = aTd.getAttribute("data-m-name") || '';
	    var tpl   = (this.cellInfo && colId) ? this.cellInfo[colId] : null;
	    var ctype = tpl ? (tpl.getAttribute('data-m-celltype') || 'input') : 'input';
	    var isReadonly = tpl ? (tpl.getAttribute('data-m-readonly') === 'true') : false;
	    var hasDispFn  = tpl ? !!tpl.getAttribute('data-m-displayfunction') : false;
	    var isFormType = (ctype === 'input' || ctype === 'selectbox' || ctype === 'combobox' || ctype === 'radio' || ctype === 'checkbox');

	    var fieldHtml;
	    if (isFormType && !isReadonly && !hasDispFn) {
	        fieldHtml = this._detailCompHtml(colId, tpl, ctype);
	    } else {
	        // 표시 전용(읽기전용/표시함수/기타 타입) — 현재 렌더값을 읽기전용 텍스트로
	        var ipt = aTd.querySelector('input[type="text"]');
	        var contents = (ipt && !ipt.classList.contains('moca_select'))
	            ? ipt.value.replace(/\r?\n/g, '<br>')
	            : aTd.innerHTML.replace(/\r?\n/g, '<br>');
	        fieldHtml = '<div id="' + colId + '" contenteditable="false" placeholder="">' + contents + '</div>';
	    }
	    return '               <th><label id="' + colId + '">' + name + '</label></th> '
	         + '               <td>' + fieldHtml + '</td> ';
	},

	/* 셀 타입 → 폼 컴포넌트 div HTML. 설정(itemset/cdfield 등)은 그리드 셀 템플릿(cellInfo)에서 이관.
	   값은 넣지 않고, _initComponents 렌더 후 _detailBindValues 가 setValue 로 주입한다. */
	_detailCompHtml (colId, tpl, ctype) {
	    var _id  = 'dtl_' + this.id + '_' + colId;
	    var base = ' id="' + _id + '" data-m-pageid="' + _id + '" data-m-detailref="' + colId + '"';
	    var esc  = function (s) { return (s == null ? '' : String(s)).replace(/"/g, '&quot;'); };
	    if (ctype === 'selectbox' || ctype === 'combobox') {
	        var iset = esc(tpl.getAttribute('data-m-itemset') || '[]');
	        var cdf  = tpl.getAttribute('data-m-cdfield') || 'code';
	        var nmf  = tpl.getAttribute('data-m-nmfield') || 'codeNm';
	        var dfmt = tpl.getAttribute('data-m-displayformat');
	        // selectbox 셀 → 폼 selectbox, combobox 셀 → 폼 combobox 로 상세뷰 편집 컴포넌트 렌더
	        var _dtype = (ctype === 'combobox') ? 'combobox' : 'selectbox';
	        var _dcls  = (ctype === 'combobox') ? '' : ' class="moca_selectbox"';
	        return '<div data-m-type="' + _dtype + '"' + _dcls + base + ' data-m-itemset="' + iset + '" data-m-cdkey="' + cdf + '" data-m-nmkey="' + nmf + '"'
	             + (dfmt ? (' data-m-displayformat="' + esc(dfmt) + '"') : '') + '></div>';
	    }
	    if (ctype === 'radio') {
	        return '<div data-m-type="radio"' + base + ' itemset="' + esc(tpl.getAttribute('data-m-itemset') || '[]') + '"></div>';
	    }
	    if (ctype === 'checkbox') {
	        var tv = tpl.getAttribute('data-m-truevalue');  if (tv == null) tv = 'true';
	        var fv = tpl.getAttribute('data-m-falsevalue'); if (fv == null) fv = '';
	        // 그리드 단일 boolean 체크박스 → 항목 1개짜리 checkboxGroup(폼 체크박스와 동일 표현)
	        var iset2 = esc(JSON.stringify([{ label: '', value: tv }]));
	        return '<div data-m-type="checkboxGroup"' + base + ' data-m-truevalue="' + esc(tv) + '" data-m-falsevalue="' + esc(fv) + '" itemset="' + iset2 + '"></div>';
	    }
	    // input
	    return '<div data-m-type="input" class="moca_input"' + base + '></div>';
	},

	/* 상세뷰 테이블의 폼 컴포넌트들을 초기화(지연로딩 포함) 후 값 바인딩 */
	_detailInitComponents (detailTableEl, realRowIndex) {
	    if (!detailTableEl) return;
	    var grd = this;
	    var node = grd.el || grd;
	    var scopeId = null;
	    try { var sc = moca.$g.getScope(node); scopeId = sc ? sc.scopeId : null; } catch (e) {}
	    if (!scopeId && node.getAttribute) scopeId = node.getAttribute('data-m-scopeid');
	    if (scopeId) detailTableEl.setAttribute('data-m-scopeId', scopeId);
	    var bind = function () { try { grd._detailBindValues(detailTableEl, realRowIndex); } catch (e) {} };
	    var p = null;
	    try { p = frame._initComponents(detailTableEl); } catch (e) { p = null; }
	    if (p && typeof p.then === 'function') p.then(bind, bind); else bind();
	},

	/* 선택행 데이터를 상세뷰 폼 컴포넌트에 주입 */
	_detailBindValues (detailTableEl, realRowIndex) {
	    var idx = parseInt(realRowIndex, 10);
	    var row = (this.list && this.list[idx]) ? this.list[idx] : {};
	    var comps = detailTableEl.querySelectorAll('[data-m-detailref]');
	    for (var i = 0; i < comps.length; i++) {
	        var el = comps[i];
	        var colId = el.getAttribute('data-m-detailref');
	        var val = (row[colId] != null) ? row[colId] : '';
	        /* 기간 달력 — data-m-detailref="시작컬럼,종료컬럼" 두 셀을 {from, to} 로 묶어 넣는다(2026-09-26, _detailViewContentCopy 의 반대) */
	        var _cols = String(colId || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
	        if (_cols.length > 1) val = { from: row[_cols[0]] != null ? row[_cols[0]] : '', to: row[_cols[1]] != null ? row[_cols[1]] : '' };
	        var comp = el._comp || el;
	        var ctype = el.getAttribute('data-m-type');
	        try {
	            /* selectbox 포함 전 타입 인스턴스 setValue 로 통일 — Selectbox.setValue 가 readonly 분기까지
	               흡수(구 com.setValue selectbox 특례 불필요, 2026-07-16) */
	            if (typeof comp.setValue === 'function') { comp.setValue(val); }
	        } catch (e) {}
	    }
	},
	
	/* 상세뷰 편집값 → 그리드 셀 반영. 폼 컴포넌트(data-m-detailref)는 getValue 로,
	   읽기전용 텍스트(contenteditable=false)는 반영하지 않는다. */
	_detailViewContentCopy (_thisObj) {
		var _grid = this;

		// 1) 툴바 on 클래스: 초기화 후 클릭된 단(1/2/3)만 활성
		_grid.querySelector('.button.colTh1')?.classList.remove('on');
		_grid.querySelector('.button.colTh2')?.classList.remove('on');
		_grid.querySelector('.button.colTh3')?.classList.remove('on');
		if (_thisObj.classList.contains('colTh1')) {
			_grid.querySelector('.button.colTh1')?.classList.add('on');
		} else if (_thisObj.classList.contains('colTh2')) {
			_grid.querySelector('.button.colTh2')?.classList.add('on');
		} else if (_thisObj.classList.contains('colTh3')) {
			_grid.querySelector('.button.colTh3')?.classList.add('on');
		}

		var selectedDetailView = _grid.getAttribute('data-m-selecteddetailview');
		if (selectedDetailView == null) return;

		var dbody = _grid.querySelector('.gridDetail_body');
		if (!dbody) return;
		var detailTable = dbody.querySelector('#gridDetail' + selectedDetailView);
		if (!detailTable) return;

		var realRowIndex = _grid.getAttribute('data-m-selectedrealrowindex');
		if (realRowIndex == null) return;

		var comps = detailTable.querySelectorAll('[data-m-detailref]');
		for (var i = 0; i < comps.length; i++) {
			var el = comps[i];
			var colid = el.getAttribute('data-m-detailref');
			var comp = el._comp || el;
			var ctype = el.getAttribute('data-m-type');
			var val;
			try {
				/* selectbox 특례 제거 — Selectbox.getValue 가 readonly 분기까지 흡수해 일반 경로로 처리(2026-07-16) */
				if (ctype === 'checkboxGroup') {
					var arr = comp.getValue();
					var tv = el.getAttribute('data-m-truevalue');  if (tv == null) tv = 'true';
					var fv = el.getAttribute('data-m-falsevalue'); if (fv == null) fv = '';
					val = (arr && arr.length) ? tv : fv;
				} else if (typeof comp.getValue === 'function') {
					val = comp.getValue();
				} else {
					continue;
				}
			} catch (e) { continue; }
			/* 기간 달력 — getValue 가 {from, to}. data-m-detailref="시작컬럼,종료컬럼" 두 셀로 나눠 넣는다(2026-09-26, form data-m-ref 와 같은 규칙) */
			if (val && typeof val === 'object' && !Array.isArray(val) && ('from' in val || 'to' in val)) {
				var _cols = String(colid || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
				if (_cols[0]) this.setCellData(realRowIndex, _cols[0], val.from || '');
				if (_cols[1]) this.setCellData(realRowIndex, _cols[1], val.to || '');
				continue;
			}
			this.setCellData(realRowIndex, colid, val);
		}
	},
	
	_detailViewClose (_thisObj) {
	    this._detailViewContentCopy(_thisObj);
	    var _type = moca.$g.getType(_thisObj)
	    var _grid = this;
	    var dbody = _grid.querySelector(".gridDetail_body");
	    dbody.style.display ='none';
	},
	
	_openSelect (_thisObj){
	    ['grid cell selectbox동적열기'];
	    // select 셀 itemset 상태(grd[colId] = {list, codeOpt})는 인스턴스에 저장(genRows) — 엘리먼트로 읽으면 undefined.list TypeError(§5-6)
	    var grd = _thisObj.closest('div[data-m-type="grid"]');
	    if (grd && grd._comp) grd = grd._comp;
	    var cellTd = _thisObj.closest('td');
	    var _displayFormat = cellTd.getAttribute("data-m-displayformat");
	    var _displayFunction = cellTd.getAttribute("data-m-displayfunction");
	    
	    var colid = cellTd.id;
	    
	    var _tbody = _thisObj.closest('tbody');
	    var _thisTr = _thisObj.closest('tr');
	    var rowIndex = [..._tbody.children].indexOf(_thisTr);

	    
	    var _index = rowIndex;
	    var _realIndex = -1;
	    var _startIndex = grd.getAttribute("data-m-yscrollidx");
	    if(_startIndex > -1){
	        _realIndex = rowIndex +parseInt(_startIndex);
	    }
	    grd.setAttribute("data-m-selectedrealrowindex",_realIndex);
	    //grd.setAttribute("data-m-selectedrowindex",rowIndex);
	    
	    
	    var realRowIndex = grd.getAttribute("data-m-selectedrealrowindex");
	    var selectbox_div = _thisObj.parentElement;
	    var _html = '';
	    _html += this._getSelectTagForSelectbox(grd.id); 
	    
	    var selectList = grd[_thisObj.parentElement.parentElement.id];
	    var list = grd._getCascadeCellList(colid, realRowIndex);
	    var codeOpt = selectList.codeOpt;
	    var _metaInfo = codeOpt.metaInfo;
	    var _codeCd = this.codeCd;
	    var _codeNm = this.codeNm;
	    if(_metaInfo != null){
	        _codeCd = _metaInfo.codeCd;
	        _codeNm = _metaInfo.codeNm;
	    }
	    var thiscd = _thisObj.parentElement.getAttribute("data-m-cd");
	    
	    if(codeOpt.allOption != null){
	        var nm = codeOpt.allOption.label;
	        var cd = codeOpt.allOption.value;
	        var label;
	        // 미선언 _allOpt 참조(ReferenceError) 수정 — allOption 은 이 분기에서 항상 존재하므로 값만 검사
	        if(_displayFormat != null && _displayFormat != 'null' && cd != ''){
	            label = _displayFormat.replace('[value]',cd).replace('[label]',nm);
	        }else{
	            label = nm;
	        }
	        
	        var _selected = "";
	        if(thiscd == cd){
	            _selected = "selected";
	        }       
	        _html += '<option value="'+cd+'" '+_selected+'>'+label+'</option>';
	    }else if(thiscd == null || thiscd === '' || !list.some(function(j){ return j[_codeCd] == thiscd; })){
	        /* 값이 비었거나 목록에 없으면 「-선택-」 항목을 맨 앞에 선택해 둔다(2026-09-28, SAM1011).
	           없으면 브라우저가 첫 항목을 골라 둔 채 열려 ① 그 첫 항목을 고르면 값이 안 바뀌어 change 가 안 나고
	           → blur 가 옛 라벨(-선택-)로 되돌렸고 ② 아래 setCellData 가 열기만 해도 첫 항목 값을 몰래 넣었다(화면 -선택-, 데이터 Y) */
	        _html += '<option value="" selected>-선택-</option>';
	    }
	    for(var i=0; i < list.length; i++){
	        var json = list[i];
	        
	        var label;
	        if(_displayFormat != null && _displayFormat != 'null' && json[_codeCd] != ''){
	            label = _displayFormat.replace('[value]',json[_codeCd]).replace('[label]',json[_codeNm]);
	        }else{
	            label = json[_codeNm];
	        }
	        var _selected = "";
	        if(thiscd == json[_codeCd]){
	            _selected = "selected";
	        }
	        _html += '<option value="'+json[_codeCd]+'" '+_selected+'>'+label+'</option>';
	    }
	    _html += '</select>';
	    selectbox_div.innerHTML = _html;
	    this.setCellData(realRowIndex,colid,selectbox_div.children[0].value);
	    this._selectFocus(selectbox_div);
	    // 첫 클릭에 바로 펼치기 — input→select 교체 방식이라 최초 클릭 이벤트가 새 <select> 로 전달되지 않아
	    // 종전엔 드롭다운이 안 열리고 한 번 더 눌러야 했다. showPicker 는 사용자 제스처(onclick) 안에서 호출돼 동작하며,
	    // 미지원 브라우저/예외는 무시(그 경우 종전처럼 다음 클릭에 열림).
	    var _selEl = selectbox_div.querySelector('select');
	    if (_selEl) {
	        _selEl.focus();
	        if (typeof _selEl.showPicker === 'function') { try { _selEl.showPicker(); } catch (e) {} }
	    }
	},
	_getSelectDivTagForSelectbox (_label,_req,_cd,_nm,_height,_extraCls){
	    ['_getSelectDivTagForSelectbox for grid cell'];
	    if(_req == "true"){
	        _req = "req";
	    }else{
	        _req = "";
	    }
	    _extraCls = _extraCls || "";
	    /* §66 — cd/nm/label 은 서버 코드데이터다. 속성 문맥이라 escapeAttr(따옴표 탈출 차단) */
	    var selectbox_div = '<div class="moca_selectbox '+_req+' '+_extraCls+'" style="height:'+_height+'px" data-m-cd="'+moca.$g.escapeAttr(_cd)+'" data-m-nm="'+moca.$g.escapeAttr(_nm)+'" data-m-selectedlabel="'+moca.$g.escapeAttr(_label)+'">';
	    return selectbox_div;
	},

	/* ── 필수값 검증 (form 과 공통 규약: validate() → true/false) ──────────
	   data-m-required="true" 셀이 비어있으면 moca.$g.requiredFail 로 안내 + 해당 셀 포커스 후 false.
	   opts.key/opts.val 지정 시 row._system[key] 가 val 에 포함된 "대상 행"만 검증(레거시 호환). */
	validate (opts) {
	    opts = opts || {};
	    var _grd = this;
	    var list = _grd.list || [];
	    var cellInfo = _grd.cellInfo || {};
	    var colIds = Object.keys(cellInfo);
	    var hasFilter = (opts.key != null && opts.val != null);
	    var isTargetExist = false;

	    for (var i = 0; i < list.length; i++) {
	        var row = list[i];
	        if (hasFilter) {
	            var sysVal = (row["_system"] && row["_system"][opts.key] != null) ? row["_system"][opts.key] : '';
	            if (moca.$g.isEmpty(sysVal) || String(opts.val).indexOf(sysVal) < 0) continue;
	        }
	        isTargetExist = true;

	        for (var j = 0; j < colIds.length; j++) {
	            var colId = colIds[j];
	            var td = cellInfo[colId];
	            if (!td || td.getAttribute('data-m-required') !== 'true') continue;
	            if (moca.$g.isEmpty(row[colId])) {
	                var _rowIdx = i, _colId = colId;
	                return moca.$g.requiredFail(this._requiredLabel(td, colId), function () {
	                    _grd.setFocus(_rowIdx, _colId);
	                });
	            }
	        }
	    }

	    if (hasFilter && !isTargetExist) {
	        moca.$g.alert('처리할 대상이 없습니다.');
	        return false;
	    }
	    return true;
	},

	/* 새 행의 칸 초기값(2026-09-28, SAM1016 사용여부) — ① 칸의 data-m-defaultvalue ② 필수(data-m-required="true") 콤보 칸은
	   목록의 첫 항목 ③ 그 밖은 빈 값. 종전엔 전부 빈 값이라 「사용여부」 같은 칸이 -선택- 으로 시작했고, 그대로 저장하면 빈 값이
	   DB 에 들어갔다(USE_YN CHAR(1) NOT NULL 은 빈 문자열을 막지 않는다). 필수 콤보는 비워 둘 이유가 없으니 속성 없이도 첫 항목으로 시작한다 */
	_newRowDefault (colId) {
	    var td = (this.cellInfo || {})[colId];
	    if (!td || !td.getAttribute) return '';
	    var dv = td.getAttribute('data-m-defaultvalue');
	    if (dv != null) return dv;
	    var ct = td.getAttribute('data-m-celltype');
	    if ((ct === 'selectbox' || ct === 'combobox') && td.getAttribute('data-m-required') === 'true') {
	        var st = this[colId], list = st && st.list, cd = null;
	        if (st && st.codeOpt && st.codeOpt.metaInfo) cd = st.codeOpt.metaInfo.codeCd;
	        if (!list) { try { list = JSON.parse(td.getAttribute('data-m-itemset') || '[]'); } catch (e) { list = []; } }
	        if (list && list.length) {
	            var it = list[0];
	            if (!cd) cd = td.getAttribute('data-m-cdfield') || (it.cd !== undefined ? 'cd' : (it.code !== undefined ? 'code' : (it.value !== undefined ? 'value' : this.codeCd)));
	            if (it[cd] != null) return String(it[cd]);
	        }
	    }
	    return '';
	},

	/* 저장할 행만 필수값 검사(moca.$t.exe 가 저장 직전에 부른다) — validate() 는 전 행을 보지만 이것은 보낼 행(C/U)만 본다.
	   조회해 온 옛 행에 빈 필수값이 있어도 손대지 않은 행이면 저장을 막지 않는다. 삭제(D) 행은 보지 않는다 */
	_validateRows (rows) {
	    var _grd = this, list = _grd.list || [], cellInfo = _grd.cellInfo || {};
	    var _set = new Set(rows);
	    var colIds = Object.keys(cellInfo);
	    for (var i = 0; i < list.length; i++) {
	        var row = list[i];
	        if (!_set.has(row) || (row._system && row._system.status === 'D')) continue;
	        for (var j = 0; j < colIds.length; j++) {
	            var td = cellInfo[colIds[j]];
	            if (!td || td.getAttribute('data-m-required') !== 'true') continue;
	            if (moca.$g.isEmpty(row[colIds[j]])) {
	                var _rowIdx = i, _colId = colIds[j];
	                moca.$g.requiredFail(this._requiredLabel(td, _colId), function () { _grd.setFocus(_rowIdx, _colId); });
	                return false;
	            }
	        }
	    }
	    return true;
	},

	/* 필수 셀의 라벨(th 텍스트) 해석 — 없으면 colId */
	_requiredLabel (td, colId) {
	    var th = td && td._thRef;
	    if (th) {
	        var span = th.querySelector('.moca_grid_sort_box > span') || th.querySelector('span');
	        var t = ((span ? span.textContent : th.textContent) || '').trim();
	        if (t) return t;
	    }
	    return colId;
	},

	/* 특정 행/셀에 포커스 (가상스크롤이면 해당 위치로 스크롤 후 포커스) */
	setFocus (_rowIndex, _colId,_callback) {
	    var _grd = this;
		var doFocus = function () {
			
			var tr = _grd.querySelector('tbody > tr[data-m-realrowindex="' + CSS.escape(String(_rowIndex)) + '"]');
			//메세지
			if (!tr) {
				console.warn('setRowSelect: 선택할 행이 없습니다 (idx=' + _rowIndex+')'); return; 
			}
			var td;
			if (_colId) {
				td = tr.querySelector('td[id="' + _colId + '"]');
			} else {
				td = tr.querySelector('td');
			}
	        var f = td && td.querySelector('input, select, textarea');
	        if (f) f.focus();
			if (_callback) _callback(_rowIndex);
	    };
	    var existing = _grd.querySelector('tbody > tr[data-m-realrowindex="' + CSS.escape(String(_rowIndex)) + '"]');
	    if (existing) { doFocus(); return; }
	    var scroller = _grd.querySelector('.moca_scrollY_type1');
	    if (scroller) {
	        var ch = parseInt(_grd.getAttribute('data-m-defaultcellheight'), 10) || 26;
	        scroller.scrollTop = _rowIndex * ch;
	        setTimeout(doFocus, 0);   // 스크롤 → _genTbody 렌더 후 포커스
	    }
	},

	getCellData (rowIndex,colid,_pageId,_srcId){
	    ['grid cell getCellData'];
		var grd = this;
	    if(colid == 'status'){
	        return grd.list[parseInt(rowIndex)]["_system"][colid];
	    }else{
	        return grd.list[parseInt(rowIndex)][colid];
		}
	},

	/* Selectbox/Combobox 셀 컬럼의 원본 목록과 선택 옵션을 화면 배열로 설정 */
	setCellList (_colId, _list, _options) {
		if (typeof _colId !== 'string' || _colId.trim() === '') {
			throw new TypeError('[Grid.setCellList] colId는 빈 문자열이 아닌 문자열이어야 합니다.');
		}
		if (!Array.isArray(_list)) throw new TypeError('[Grid.setCellList] list는 배열이어야 합니다.');
		var colId = _colId.trim();
		var cell = this.cellInfo && this.cellInfo[colId];
		if (!cell || !/^(selectbox|combobox)$/.test(cell.getAttribute('data-m-celltype') || '')) {
			throw new Error('[Grid.setCellList] Selectbox/Combobox 셀 컬럼이 아닙니다: ' + colId);
		}
		var options = _options || {};
		if (typeof options !== 'object' || Array.isArray(options)) {
			throw new TypeError('[Grid.setCellList] options는 객체여야 합니다.');
		}
		var state = this[colId] || {};
		var codeOpt = state.codeOpt || {};
		var cdKey = options['data-m-cdkey'] || cell.getAttribute('data-m-cdfield') || this.codeCd;
		var nmKey = options['data-m-nmkey'] || cell.getAttribute('data-m-nmfield') || this.codeNm;
		codeOpt.metaInfo = { codeCd: cdKey, codeNm: nmKey };
		if (Object.prototype.hasOwnProperty.call(options, 'chooseOption')) {
			var choose = options.chooseOption;
			if (choose == null) {
				delete codeOpt.allOption;
			} else {
				if (typeof choose !== 'object' || Array.isArray(choose)
						|| !Object.prototype.hasOwnProperty.call(choose, 'code')
						|| !Object.prototype.hasOwnProperty.call(choose, 'name')) {
					throw new TypeError('[Grid.setCellList] chooseOption은 {code,name} 객체 또는 null이어야 합니다.');
				}
				codeOpt.allOption = {
					value: choose.code == null ? '' : String(choose.code),
					label: choose.name == null ? '' : String(choose.name)
				};
			}
		}
		state.list = _list.slice();
		state.codeOpt = codeOpt;
		state.map = moca.$g.listToMap(state.list, codeOpt);
		this[colId] = state;
		if (Array.isArray(this.list) && this.list.length > 0) this.redrawGrid();
		return this;
	},

	/* 같은 행의 부모 컬럼 값으로 Selectbox/Combobox 셀 원본 목록 필터링 */
	_getCascadeCellList (_colId, _rowIndex) {
		var state = this[_colId];
		var source = state && Array.isArray(state.list) ? state.list : [];
		var cell = this.cellInfo && this.cellInfo[_colId];
		var parentCol = cell ? cell.getAttribute('data-m-parentcol') : null;
		if (!parentCol) return source;
		var parentKey = cell.getAttribute('data-m-parentkey');
		if (!parentKey) {
			throw new Error('[Grid] data-m-parentcol 사용 시 data-m-parentkey가 필요합니다: ' + _colId);
		}
		var row = this.list && this.list[parseInt(_rowIndex)];
		var parentValue = row && row[parentCol] != null ? row[parentCol] : '';
		if (String(parentValue) === '') return [];
		return source.filter(function (item) {
			return item != null && String(item[parentKey]) === String(parentValue);
		});
	},

	/* 부모 셀 값 변경 시 같은 행의 하위 단계를 chooseOption 또는 첫 실제 항목으로 재귀 초기화 */
	_resetCascadeCellValues (_rowIndex, _parentCol, _visited) {
		var rowIndex = parseInt(_rowIndex);
		var row = this.list && this.list[rowIndex];
		if (!row || !this.cellInfo) return false;
		var visited = _visited || {};
		if (visited[_parentCol]) return false;
		visited[_parentCol] = true;
		var changed = false;
		for (var colId in this.cellInfo) {
			var cell = this.cellInfo[colId];
			if (!cell || cell.getAttribute('data-m-parentcol') !== _parentCol) continue;
			var state = this[colId] || {};
			var codeOpt = state.codeOpt || {};
			var childList = this._getCascadeCellList(colId, rowIndex);
			var cdKey = codeOpt.metaInfo && codeOpt.metaInfo.codeCd
				? codeOpt.metaInfo.codeCd : (cell.getAttribute('data-m-cdfield') || this.codeCd);
			var nextValue = '';
			if (codeOpt.allOption != null) {
				nextValue = codeOpt.allOption.value == null ? '' : String(codeOpt.allOption.value);
			} else if (childList.length > 0 && childList[0] != null && childList[0][cdKey] != null) {
				nextValue = String(childList[0][cdKey]);
			}
			if (String(row[colId] == null ? '' : row[colId]) !== nextValue) {
				this.setCellData(rowIndex, colId, nextValue);
				changed = true;
			}
			if (this._resetCascadeCellValues(rowIndex, colId, visited)) changed = true;
		}
		return changed;
	},

	setCellData (_realRowIndex, _colId, _data) {
	  ['grid setCellData'];
	  let _grd = this;
	  // 0) 원본 스냅샷 — drawGrid 는 ori_list 에 행 객체를 list 와 공유(배열만 얕은복사)하므로
	  //    그대로 두면 4)의 원본비교가 항상 같은 객체를 읽어 status 'U' 판정이 성립하지 않는다.
	  //    첫 수정 직전에 그 행만 분리 복사해 원본값을 보존한다.
	  if (_grd.ori_list && _grd.list && _grd.list[_realRowIndex] != null
	      && _grd.ori_list[_realRowIndex] === _grd.list[_realRowIndex]) {
	    _grd.ori_list[_realRowIndex] = Object.assign({}, _grd.list[_realRowIndex]);
	  }
	  var _previousData = (_grd.list && _grd.list[_realRowIndex]) ? _grd.list[_realRowIndex][_colId] : undefined;
	  // 1) 데이터 반영
	  if (_colId === 'status') {
	    // 툴바 [행삭제]처럼 status 컬럼을 직접 바꾸는 경로도 변경행 Set 에 반드시 등록한다.
	    // _system 객체는 ori_list 와 얕게 공유될 수 있으므로 단순 대입만 하면 화면에는 D가 보여도
	    // getModifiedJSON() 에서 누락된다. 상태 기록은 _setRowStatus 한 곳으로 통일한다.
	    this._setRowStatus(_grd.list[_realRowIndex], _data);
	  } else {
	    _grd.list[_realRowIndex][_colId] = _data;
	  }

	  // 2) targetRow 찾기: tbody:first > tr[realrowindex=...]
	  var targetRow = _grd.querySelector(
	    'tbody > tr[data-m-realrowindex="' + CSS.escape(String(_realRowIndex)) + '"]'
	  );

	  var _renderingDiv = _grd.getAttribute('data-m-renderingdiv');

	  // 3) 셀 렌더링 업데이트
	  if (targetRow && _grd.cellInfo && _grd.cellInfo[_colId] != null) {
	    var celltype = _grd.cellInfo[_colId].getAttribute('data-m-celltype');

	    if (celltype === 'inputPop' || celltype === 'inputCalendar') {
	      // 팝업검색/달력 셀 — 래퍼 안 input 값 갱신(팝업 callback 의 setCellData·화면 프로그램 세팅 경로).
	      // readonly 셀은 input 없이 div 로 렌더되므로 div 내용으로 대체한다. (구 inputButton 분기 정비)
	      var ipt = targetRow.querySelector('td[id="' + CSS.escape(_colId) + '"] input');
	      if (ipt) {
	        ipt.value = _grd.list[_realRowIndex][_colId];
	      } else {
	        var _pcDiv = targetRow.querySelector('td[id="' + CSS.escape(_colId) + '"] div');
	        if (_pcDiv) _pcDiv.innerHTML = moca.$g.sanitizeHtml(_grd.list[_realRowIndex][_colId]);   // §66
	      }

	    } else if (celltype === 'input') {
	      // realtime: 모델(_data)은 원본값 — 표시할 때만 displayfunction 을 입힌다(렌더 경로와 동일 원칙).
	      // 모델 저장은 _uptData 가 parse companion 으로 원본화하므로(fn.parse), 여기서 다시 포맷해도 이중 적용이 없다.
	      var _tdCell = targetRow.querySelector('td[id="' + CSS.escape(_colId) + '"]');
	      var _dispData = _data;
	      if (_tdCell && _tdCell.getAttribute('data-m-displayfunctionapply') === 'realtime') {
	        var _dfRt = _tdCell.getAttribute('data-m-displayfunction') || '';
	        var _dfnRt = (_dfRt.trim() !== '' && _dfRt !== 'null') ? moca.$g.resolveFn(_dfRt) : null;
	        if (_dfnRt) _dispData = _dfnRt(_data);
	      }
	      if (_renderingDiv) {
	        var td = _tdCell;
	        if (td && td.getAttribute('data-m-readonly') === 'true') {
	          // readonly면 div에 표시만
	          var divAny = td.querySelector('div');
	          if (divAny) divAny.innerHTML = moca.$g.sanitizeHtml(_dispData);   // §66
	        } else {
	          var divInput = targetRow.querySelector(
	            'td[id="' + CSS.escape(_colId) + '"] div[data-m-innertype="input"]'
	          );

	          if (divInput) {
	            divInput.setAttribute('value', _data);

	            var _iptTag = divInput.querySelector('input');
	            var _displayFunctionApply = td ? td.getAttribute('data-m-displayfunctionapply') : null;
	            var _editormode = td ? td.getAttribute('data-m-editormode') : null;

	            if (_editormode === 'true' || moca.$g.getDevice() === 'mobile') {
	              divInput.innerHTML = moca.$g.sanitizeHtml(_dispData);   // §66
	            } else if (_displayFunctionApply === 'realtime' && _iptTag) {
	              _iptTag.value = _dispData;
	            }
	          }
	        }
	      } else {
	        var iptObj = targetRow.querySelector('td[id="' + CSS.escape(_colId) + '"] input');
	        if (iptObj) {
	          iptObj.value = _dispData;
	        } else {
	          if (_tdCell) _tdCell.innerHTML = moca.$g.sanitizeHtml(_dispData);   // §66
	        }
	      }

	    } else if (celltype === 'checkbox') {
	      // 헤더 전체선택(cellAllCheck)·restoreRow 등 프로그램 세팅 시 체크 표시 동기화
	      var _cbxCell = targetRow.querySelector('td[id="' + CSS.escape(_colId) + '"] input[type="checkbox"]');
	      if (_cbxCell) {
	        var _vTrueCbx = _grd.cellInfo[_colId].getAttribute('data-m-truevalue');
	        if (_vTrueCbx == null) _vTrueCbx = 'true';
	        _cbxCell.checked = ((_data == null ? '' : _data) + '') === (_vTrueCbx + '');
	      }
	    }
	  }

	  // 4) status(U/C/빈값) 갱신 로직 (원본 유지)
	  var oriVal = this.getCellOriData(_realRowIndex, _colId);
	  if (oriVal === undefined) oriVal = "";

	  if (_data == null || _data === "null") _data = "";

	  var statusTd = targetRow
	    ? targetRow.querySelector('td[id="status"]')
	    : null;
	  /* 삭제선택 컬럼(data-m-delcheck="true") — 값 변경을 'U' 판정에서 제외하고,
	     체크 = 'D' / 해제 = 원상태(원본과 다른 컬럼이 있으면 'U', 없으면 '') 로만 전환 */
	  if (this._isDelCheckCol(_grd, _colId)) {
	    var _delStatusNow = this.getCellData(_realRowIndex, 'status');
	    if (_delStatusNow !== 'C') {
	      var _vTrueDel = _grd.cellInfo[_colId].getAttribute('data-m-truevalue');
	      if (_vTrueDel == null) _vTrueDel = 'true';
	      var _newStatus = ((_data + '') === (_vTrueDel + '')) ? 'D'
	                     : (this._rowEqualsOri(_realRowIndex) ? '' : 'U');
	      this._setRowStatus(_grd.list[_realRowIndex], _newStatus);
	      if (statusTd) statusTd.innerHTML = _newStatus;
	    } else {
			this.removeRow(_realRowIndex);
		}
	    return;
	  }
	  if (!(_data === "0" && oriVal === "") && oriVal != _data) {
	    var status_now = this.getCellData(_realRowIndex, 'status');
	    if (status_now !== 'C') {
	      if (_colId === "status") {
	        this._setRowStatus(_grd.list[_realRowIndex], _data);
	        if (statusTd) statusTd.innerHTML = _data;
	      } else if (!(status_now === 'D' && this._hasDelCheckCol())) {
	        // 삭제선택으로 'D' 인 행은 값 편집으로 'U' 가 되지 않음(체크 해제로만 풀림)
	        this._setRowStatus(_grd.list[_realRowIndex], 'U');
	        if (statusTd) statusTd.innerHTML = 'U';
	      }
	    }
	  } else {
	    var status_now2 = this.getCellData(_realRowIndex, 'status');
	    if (status_now2 !== 'C' && !(status_now2 === 'D' && this._hasDelCheckCol())) {
	      if (this._rowEqualsOri(_realRowIndex)) {
	        this._setRowStatus(_grd.list[_realRowIndex], '');
	        if (statusTd) statusTd.innerHTML = '';
	      }
	    }
	  }

	  // 5) 연동 Selectbox/Combobox — 부모값이 실제로 바뀐 경우 같은 행의 하위 단계 초기화
	  if (!_grd._cascadeResetting && _colId !== 'status' && String(_previousData == null ? '' : _previousData) !== String(_data == null ? '' : _data)) {
	    _grd._cascadeResetting = true;
	    var _cascadeChanged = false;
	    try {
	      _cascadeChanged = _grd._resetCascadeCellValues(_realRowIndex, _colId);
	    } finally {
	      _grd._cascadeResetting = false;
	    }
	    if (_cascadeChanged) _grd.redrawGrid();
	  }
	},

	/* 서버에서 바뀐 값만 그 행에 반영 — 원본(ori_list)도 같은 값으로 맞춰 행 상태(C/U/D)는 그대로 두고, 그 행(tr) 하나만 다시 그린다.
	   조회를 되풀이하는 화면(진행 상황 표시 등)이 drawGrid 로 전체를 다시 그리면 깜박이고 스크롤·편집 중 칸이 날아간다(2026-10-23 컷드라마 「데이터만 동적으로 바꿔야지」).
	   _data 의 키 중 그 행과 값이 다른 것만 바꾼다. 바뀐 것이 있으면 true. 행이 없으면 false(그때는 화면이 drawGrid 로 그린다) */
	syncRow (_realRowIndex, _data) {
	  var _grd = this;
	  if (!_data || !_grd.list || _grd.list[_realRowIndex] == null) return false;
	  var _row = _grd.list[_realRowIndex], _changed = false;
	  if (_grd.ori_list && _grd.ori_list[_realRowIndex] === _row) _grd.ori_list[_realRowIndex] = Object.assign({}, _row);   // 원본을 행과 떼어 둔다(setCellData 와 같은 방식)
	  var _ori = _grd.ori_list ? _grd.ori_list[_realRowIndex] : null;
	  Object.keys(_data).forEach(function (k) {
	    if (k === '_system') return;
	    var v = _data[k];
	    if (String(_row[k] == null ? '' : _row[k]) !== String(v == null ? '' : v)) { _row[k] = v; _changed = true; }
	    if (_ori) _ori[k] = v;
	  });
	  if (!_changed) return true;
	  var _tr = _grd.querySelector('tbody > tr[data-m-realrowindex="' + CSS.escape(String(_realRowIndex)) + '"]');
	  if (_tr) {
	    var _html = this._genRows(_row, _grd.list[_realRowIndex - 1], _grd.list[_realRowIndex + 1], _grd, null, 0, _realRowIndex, 'before');
	    var _tb = document.createElement('tbody'); _tb.innerHTML = _html;
	    if (_tb.firstElementChild) { _tr.replaceWith(_tb.firstElementChild); this._setRowSelection(_grd); }
	  }
	  return true;
	},

	/* 행 status 단일 기록 지점 — 변경행 Set(_dirtyRows)을 함께 유지한다(변경행 조회 API 의 성능 근거).
	   엔진/화면 모두 status 직접 대입 금지 — 반드시 setCellData(…,'status',…) 또는 이 헬퍼를 거칠 것. */
	_setRowStatus (_row, _status) {
	  if (_row == null) return;
	  if (_row._system == null) _row._system = {};
	  _row._system.status = _status;
	  var _ds = this._dirtyRows || (this._dirtyRows = new Set());
	  if (_status === 'C' || _status === 'U' || _status === 'D') _ds.add(_row);
	  else _ds.delete(_row);
	},

	/* 행 원복 — 수정분(setCellData 반영)을 ori_list 원본값으로 되돌린다(셀 렌더 갱신 + 전컬럼 일치 시 status '' 복귀).
	   원복 행이 현재 선택행이면 moca:rowselect 를 재발행해 구독 폼(data-m-refgrid)까지 원복 데이터로 자동 재세팅한다.
	   form data-m-refgrid 역방향 동기화의 [취소] 흐름 등에서 화면이 호출한다. */
	restoreRow (_realRowIndex) {
	  var _grd = this;
	  var _idx = parseInt(_realRowIndex);
	  if (isNaN(_idx) || _grd.list == null || _grd.list[_idx] == null) return;
	  var _ori = (_grd.ori_list != null) ? _grd.ori_list[_idx] : null;
	  // 스냅샷이 분리된(수정된 적 있는) 행만 데이터 원복 — 미수정 행은 폼 재세팅만 수행
	  if (_ori != null && _ori !== _grd.list[_idx]) {
	    // 그리드 컬럼 외 데이터 키(폼 전용 data-m-ref 등)를 먼저 원복
	    for (var _k in _ori) {
	      if (_k === '_system' || (_grd.cellInfo && _grd.cellInfo[_k] != null)) continue;
	      _grd.list[_idx][_k] = _ori[_k];
	    }
	    // 그리드 컬럼은 setCellData 로 원복 → 셀 렌더 갱신 + 마지막에 전컬럼 일치로 status '' 복귀
	    var _cols = Object.keys(_grd.cellInfo || {});
	    for (var i = 0; i < _cols.length; i++) {
	      if (_cols[i] === 'status') continue;
	      // 데이터에 없는 표시전용 컬럼(행번호 displayFunction 등)은 건너뜀 — '' 세팅 시 표시가 지워진다
	      if (_ori[_cols[i]] === undefined && _grd.list[_idx][_cols[i]] === undefined) continue;
	      this.setCellData(_idx, _cols[i], _ori[_cols[i]] !== undefined ? _ori[_cols[i]] : '');
	    }
	  }
	  // 원복 행이 현재 선택행이면 행선택 재통지 — 구독 폼이 setRowJSON 으로 폼 데이터도 원복(§19)
	  if (parseInt(_grd.getAttribute('data-m-selectedrealrowindex')) === _idx) {
	    var _el = _grd.el || _grd;
	    _el.dispatchEvent(new CustomEvent('moca:rowselect', {
	      bubbles: true,
	      detail: { grid: _el._comp || _grd }
	    }));
	  }
	},

	/* 수정된 행 조회 — 값이 바뀐 행들(C,U,D 상태)을 반환. 사용법: grd.getModifiedJSON() → [{행1}, {행2}, …]
	   전수 스캔이 아니라 _dirtyRows(변경행 Set)만 순회 — O(변경행수). 대용량(수십만~백만행) 그리드에서도 즉시 반환.
	   반환 순서는 변경(추가/수정/체크) 발생 순. */
	getModifiedJSON () {
	  return this._getDirtyRows(null);
	},

	/* data-m-editguardtarget 해석 — 미지정이면 이 그리드 자체(단건 refgrid),
	   지정하면 같은 frame 의 상세 그리드(1:N 배치편집)를 변경 감시 대상으로 사용한다. */
	_resolveEditGuardTarget () {
	  var _expr = this.getAttribute('data-m-editguardtarget');
	  if (!_expr || !(_expr = _expr.trim())) return this;
	  try {
	    var _target;
	    if (/^[A-Za-z_$][\w$]*$/.test(_expr)) {
	      var _scope = moca.$g.getScope(this.el || this);
	      _target = _scope ? _scope.get(_expr) : null;
	    } else {
	      _target = new Function('return (' + _expr + ')')();
	    }
	    return (_target && _target._comp) ? _target._comp : _target;
	  } catch (e) {
	    return null;
	  }
	},

	/* 1:N editguard 확인 시 상세 그리드의 미저장 C/U/D를 원본 상태로 폐기한다. */
	_discardModifiedRows () {
	  var _grd = this;
	  var _rows = _grd.getModifiedJSON().slice();
	  var _created = [];
	  for (var i = 0; i < _rows.length; i++) {
	    var _row = _rows[i];
	    var _status = (_row && _row._system) ? _row._system.status : '';
	    if (_status === 'C') {
	      _created.push(_row);
	      continue;
	    }
	    var _idx = _grd.list ? _grd.list.indexOf(_row) : -1;
	    if (_idx >= 0) {
	      _grd.restoreRow(_idx);
	      _grd._setRowStatus(_row, '');
	    }
	  }
	  // removeRow 는 인덱스를 재배열하므로 매번 행 identity 로 현재 위치를 다시 찾는다.
	  for (var j = 0; j < _created.length; j++) {
	    var _createdIdx = _grd.list ? _grd.list.indexOf(_created[j]) : -1;
	    if (_createdIdx >= 0) _grd.removeRow(_createdIdx);
	  }
	},

	/* 신규 행만 조회 — status === 'C' 인 행들만 반환 (로직 분기용 — 저장 전송은 getModifiedJSON 사용) */
	getCreateJSON () {
	  return this._getDirtyRows('C');
	},

	/* 수정 행만 조회 — status === 'U' 인 행들만 반환 */
	getUpdateJSON () {
	  return this._getDirtyRows('U');
	},

	/* 삭제 행만 조회 — status === 'D' 인 행들만 반환 */
	getDeleteJSON () {
	  return this._getDirtyRows('D');
	},

	/* 변경행 조회 공통 — _dirtyRows 만 순회(O(변경행수)). _status null 이면 C/U/D 전부.
	   방어적으로 행의 실제 status 를 재확인하고, 어긋난 잔존 참조(외부에서 직접 대입 등)는 Set 에서 정리한다. */
	_getDirtyRows (_status) {
	  var _result = [];
	  var _ds = this._dirtyRows;
	  if (_ds == null || _ds.size === 0) return _result;
	  _ds.forEach(function (_row) {
	    var _st = (_row != null && _row._system != null) ? _row._system.status : '';
	    if (_st !== 'C' && _st !== 'U' && _st !== 'D') { _ds.delete(_row); return; }   // stale 정리
	    if (_status == null || _st === _status) _result.push(_row);
	  });
	  return _result;
	},

	/* 신규행 추가 내부 코어 — 'C' 상태 행을 _index 위치에 넣고 선택까지 수행. _rowJSON 으로 초기값 시드.
	   _index : 삽입할 list 위치(0=맨앞, list.length=맨뒤). 범위 밖/미지정은 clamp. (공개 addRow 가 정규화해 넘김) */
	_addRow (_index, _rowJSON) {
	  var _grd = this;
	  var _row = { "_system": { "status": "C" } };
	  var _ks = Object.keys(_grd.cellInfo || {});
	  for (var i = 0; i < _ks.length; i++) {
	    if (_ks[i] !== 'status') _row[_ks[i]] = _grd._newRowDefault(_ks[i]);
	  }
	  if (_rowJSON) Object.assign(_row, _rowJSON);
	  if (_grd.list == null) _grd.list = [];

	  // 삽입 위치 clamp — 음수/NaN → 0, 길이 초과 → 맨 뒤
	  var _insertIndex = (_index == null) ? 0 : Number(_index);
	  if (isNaN(_insertIndex) || _insertIndex < 0) _insertIndex = 0;
	  if (_insertIndex > _grd.list.length) _insertIndex = _grd.list.length;
	  _grd.list.splice(_insertIndex, 0, _row);

	  _grd.drawGrid(_grd.list);
	  // realrowindex로 렌더링된 행 찾아 선택 (트리에서 접혀진 행 건너뜀)
	  var _targetTr = _grd.querySelector(`tbody tr[data-m-realrowindex="${CSS.escape(String(_insertIndex))}"]`);
	  if (_targetTr) {
	    var _trs = Array.from(_grd.querySelector('tbody').children);
	    var _renderIndex = _trs.indexOf(_targetTr);
	    if (_renderIndex >= 0) _grd.setRowSelect(_renderIndex);
	  }
	  return _row;
	},

	/* 신규행 추가 공개 API — status 는 항상 'C'. 호출 형태:
	     · addRow()             무인자 → 트리/일반 자동. 트리면 하위/형제 위치선택 팝업(Promise), 일반이면 맨 앞.
	     · addRow(index)        index 위치에 빈 신규행 (index=0 맨앞, list.length 맨뒤)
	     · addRow(index, data)  index 위치에 data 시드 신규행
	   반환: 추가된 행 객체(_system.status='C'). 단 addRow() 트리 팝업 경로는 Promise 반환.
	   refgrid(폼 연동) 신규 패턴: addRow → 선택행이 신규행('C') → 폼 수정 실시간 반영 → getModifiedJSON 수집. */
	addRow (_index, _data) {
	  var _grd = this;

	  // 인자 지정 호출 — index 위치에 data 시드로 신규행 추가
	  if (arguments.length > 0) {
	    return _grd._addRow(_index, _data);
	  }

	  // ── arguments 없을경우 → 자동 처리(툴바 [행추가]·화면 [신규] 공용) ─────────────────
	  var _isTree      = (_grd.getAttribute("data-m-usetree") === "true");
	  var _treeLevelId = _grd.getAttribute("data-m-treelevelid");

	  // 일반 그리드 — 맨 앞(list 0번째)
	  if (!_isTree || !_treeLevelId) return _grd._addRow(0, {});

	  // 트리 그리드 — 시드 생성 후 지정 위치에 추가하는 로컬 헬퍼(_refIndex 뒤 = index+1, 기준 없으면 맨 앞)
	  var _idField    = _grd.getAttribute("data-m-treeid")      || "MENU_ID";
	  var _labelField = _grd.getAttribute("data-m-treelabelid") || "MENU_NM";
	  var _addTreeRow = function (_parentId, _refIndex) {
	    // PARENT_ID 는 트리 노드의 부모를 정의하는 필드 — 화면에 PARENT_ID 컬럼이 없어도(이름표시용
	    // PARENT_NM 만 있는 경우 등) 항상 행에 실어야 refgrid 로 폼(data-m-ref="PARENT_ID")에 전달된다.
	    var _seed = { "PARENT_ID": _parentId || '' };
	    // SORT_ORDER 는 컬럼이 있을 때만 기본값
	    if (_grd.cellInfo && _grd.cellInfo["SORT_ORDER"]) _seed["SORT_ORDER"] = '0';
	    var _at = (_refIndex != null) ? (Number(_refIndex) + 1) : 0;
	    return _grd._addRow(_at, _seed);
	  };

	  var _selIdx = _grd.getSelectedRowIndex();
	  var _sel    = _grd.getSelectedRowJSON();

	  // 선택 노드 없음 → 최상위에 추가(팝업 불필요, Promise 로 통일해 반환)
	  if (!_sel || _selIdx == null || _selIdx === "") {
	    return Promise.resolve(_addTreeRow('', 0));
	  }

	  var _selDepth = parseInt(_sel[_treeLevelId]) || 1;
	  var _list     = _grd.list || [];

	  // 하위/형제 선택 팝업 — [확인] 클릭을 Promise 로 감싸 resolve 후 _addRow 호출
	  return new Promise(function (resolve) {
	    moca.$g.confirm('선택한 <b>' + (_sel[_labelField] || '') + '</b> 을(를) 기준으로<br>새 항목을 어디에 추가할까요?',
	      function (_mode) {   // [확인]
	        var _refIndex;
	        if (_mode === 'child') {
	          // 하위로 추가: DEPTH+1 인 첫 행 앞(= 그 앞 행 뒤)에 삽입
	          for (var i = Number(_selIdx) + 1; i < _list.length; i++) {
	            if (parseInt(_list[i][_treeLevelId]) === _selDepth + 1) { _refIndex = i - 1; break; }
	            if (parseInt(_list[i][_treeLevelId]) <= _selDepth) break;
	          }
	          if (_refIndex == null) _refIndex = Number(_selIdx);
	        } else {
	          // 같은 레벨 추가: 같은 DEPTH 인 바로 앞 형제 뒤에 삽입
	          for (var j = Number(_selIdx) - 1; j >= 0; j--) {
	            if (parseInt(_list[j][_treeLevelId]) === _selDepth) { _refIndex = j; break; }
	            if (parseInt(_list[j][_treeLevelId]) < _selDepth) break;
	          }
	          if (_refIndex == null) _refIndex = (Number(_selIdx) - 1 >= 0) ? Number(_selIdx) - 1 : 0;
	        }
	        var _parentId = (_mode === 'child') ? (_sel[_idField] || '') : (_sel["PARENT_ID"] || '');
	        resolve(_addTreeRow(_parentId, _refIndex));
	      },
	      function () {},      // [취소] — 아무 동작 안 함
	      {
	        radios: [
	          { value: 'child',   label: '하위 항목으로 추가', desc: '선택한 항목의 아래 단계(자식)로 생성됩니다.', checked: true },
	          { value: 'sibling', label: '같은 레벨로 추가',   desc: '선택한 항목과 동일한 단계(형제)로 생성됩니다.' }
	        ]
	      }
	    );
	  });
	},

	/* 삭제선택 컬럼 여부 — td 에 data-m-delcheck="true" 선언(체크='D'/해제=원상태, 'U' 판정 제외) */
	_isDelCheckCol (_grd, _colId) {
	  var _td = _grd.cellInfo ? _grd.cellInfo[_colId] : null;
	  return !!(_td && _td.getAttribute && _td.getAttribute('data-m-delcheck') === 'true');
	},

	_hasDelCheckCol () {
	  var _grd = this;
	  var _ks = Object.keys(_grd.cellInfo || {});
	  for (var i = 0; i < _ks.length; i++) {
	    if (this._isDelCheckCol(_grd, _ks[i])) return true;
	  }
	  return false;
	},

	/* 행이 원본(ori_list)과 전컬럼 일치하는지 — status·삭제선택 컬럼은 비교 제외 */
	_rowEqualsOri (_realRowIndex) {
	  var _grd = this;
	  var _row = _grd.list ? _grd.list[_realRowIndex] : null;
	  if (!_row) return true;
	  var _oriRow = _grd.ori_list ? _grd.ori_list[_realRowIndex] : null;
	  var _ks = Object.keys(_grd.cellInfo || {});
	  for (var i = 0; i < _ks.length; i++) {
	    var _cl = _ks[i];
	    if (_cl === 'status' || this._isDelCheckCol(_grd, _cl)) continue;
	    var _ov = _oriRow ? _oriRow[_cl] : undefined;
	    var _cv = _row[_cl];
	    if (_ov === undefined) _ov = "";
	    if (_cv == null || _cv === "null") _cv = "";
	    if (!(_cv === "0" && _ov === "") && _ov != _cv) return false;
	  }
	  return true;
	},

	/* 헤더 전체선택 — th(data-m-celltype="checkbox") 클릭 처리(구엔진 $m.cellAllCheck 이식·범용화).
	   th 에 대응하는 checkbox 컬럼 전 행에 setCellData 로 반영 → 삭제선택 컬럼이면 행별 'D'/원상태 전환까지 자동. */
	cellAllCheck (_th, e) {
	  var _grd = this;
	  var _cbxAll = _th.querySelector('input[name="cbxAll"]');
	  if (!_cbxAll || !_grd.list) return;
	  var _t = e ? e.target : null;
	  if (_t && _t.closest && _t.closest('button, i')) return;   // 정렬/필터 버튼 클릭은 제외
	  // 체크박스/라벨 클릭은 네이티브 토글 후 진입 — 그 외 영역(텍스트 등) 클릭이면 수동 토글
	  var _isNative = _t && (_t === _cbxAll || (_t.tagName === 'LABEL' && _t.getAttribute('for') === _cbxAll.id));
	  if (!_isNative) _cbxAll.checked = !_cbxAll.checked;

	  // 이 th 에 대응하는 컬럼(td) 찾기 — _renderGrid 가 저장한 _thRef 역참조
	  var _colId = null, _td = null;
	  var _ks = Object.keys(_grd.cellInfo || {});
	  for (var i = 0; i < _ks.length; i++) {
	    if (_grd.cellInfo[_ks[i]]._thRef === _th) { _colId = _ks[i]; _td = _grd.cellInfo[_ks[i]]; break; }
	  }
	  if (!_colId) return;

	  var _vTrue = _td.getAttribute('data-m-truevalue');
	  if (_vTrue == null) _vTrue = 'true';
	  var _vFalse = _td.getAttribute('data-m-falsevalue');
	  var _val = _cbxAll.checked ? _vTrue : _vFalse;
	  for (var r = 0; r < _grd.list.length; r++) {
	    this.setCellData(r, _colId, _val);
	  }
	  _cbxAll.indeterminate = false;
	},

	_excel_down (_thisObj) {
	    ['Ajax버전의 파일다운로드 함수'];
	    var _type = moca.$g.getType(_thisObj)
	    var grd = this;
	    var cellInfo = {};
	    var ks = Object.keys(grd.cellInfo);
	    var _keyNmArr =[];
	    for(var i=0,j=ks.length;i < j; i++){
	        var key = ks[i];
	        var cellTd = grd.cellInfo[key];
	        if(cellTd.getAttribute("data-m-excelindex")){
	        	if((cellTd.getAttribute("data-m-celltype")=="selectbox" || cellTd.getAttribute("data-m-celltype")=="combobox") && grd.getAttribute("data-m-exdnwithlabel") != 'false'){
	        		var _keynm = key+"_nm";
					cellInfo[key] = cellTd.getAttribute("data-m-name") 
					             || (cellTd._thRef && cellTd._thRef.querySelector('span')?.textContent)
					             || key;
	        		var _keyJson = {
	        			"_keycd":key,
	        			"_keynm":cellTd.getAttribute("data-m-name")+"_NAME"
	        		};
	        		_keyNmArr.push(_keyJson);
	        	}else{
	        		 cellInfo[key] = cellTd.getAttribute("data-m-name");
	        	}
	        }
	    }
	    for(var k=0;k<_keyNmArr.length;k++){
	    	var _label = _keyNmArr[k]._keycd+"_nm";
	    	cellInfo[_label] = _keyNmArr[k]._keynm;
	    }
	   
	    
	    var aTd;
	    var _nm;
	    var _cd;
	    var _selectArr = [];
	    for(var bb=0; bb<ks.length; bb++){
	    	aTd = grd.cellInfo[ks[bb]];
	    	if(aTd.getAttribute("data-m-celltype") == "selectbox" || aTd.getAttribute("data-m-celltype") == "combobox"){
	    		_selectArr.push(aTd);
	    	}
	    }
	    if(_selectArr.length > 0 && grd.getAttribute("data-m-exdnwithlabel") != 'false'){
	    	grd.excelList = [...grd.list];
	    	 for(var i = 0; i<grd.excelList.length;i++){
	    		 for(var ii=0; ii<_selectArr.length; ii++){
	    			 aTd = _selectArr[ii];
	    			 _cd = grd.excelList[i][aTd.id];
	    	 		 var _idnm = aTd.id+"_nm";
	    	         var codeOpt = grd[aTd.id].codeOpt;
	    	         _nm = grd[aTd.id]["map"][_cd];
	    	         grd.excelList[i][_idnm]=_nm;
	    		 }
	    		
	    	 }
	    }
	   
	    var list = [...grd.list];
	    if(grd.excelList != null){
	    	list = grd.excelList;
	    }
	    if(list.length == 0){
	    	 moca.$g.alert("다운로드할 데이터가 없습니다.");
	    	 return;
	    }
	    var _parammap = {};
	    _parammap['cellInfo'] = cellInfo;
	    _parammap['list'] = list;
	    
	    var array = list;
	    var str = '';
	    var line_h = '';
	    function escapeVal(v) {
	        return '"' + v.replace('"', '""') + '"';
	    }
	    for (var hkey in cellInfo) {
	        var v = cellInfo[hkey]+"";
	        if(v == null || v == 'null'){
	            v = "";
	        }
	        line_h += v + ",";
	    }
	    line_h.slice(0,line_h.Length-1);
	    str += line_h + '\r\n';
	    
	    for (var i = 0; i < array.length; i++) {
	                var line = '';
	                
	                for (var hkey in cellInfo) {
	                    var v = array[i][hkey]+"";
	                    
	                    if(v == null || v == 'null' || v == 'undefined'){
	                        v = "";
	                    }else{
	                        if(v.length == 13 && moca.$g.isNumeric(v) && hkey != "FILE_ID"){
	                            v = moca.$g.longToDate(v);
	                        }else if(hkey == "FILE_ID"){
	                            v = ""+v+"_";
	                        }
	                        v = escapeVal(v);
	                    }
	                    line += v + ",";
	                }
	                
	                line.slice(0,line.Length-1);
	                str += line + '\r\n';
	    }
	    var ReportTitle= grd.getAttribute('data-m-label');
	    var fileName = grd.closest('div[data-m-type="frame"]').getAttribute('data-m-src').replace(/.*\/|\.html/g, '')+"_";
	    fileName += ReportTitle.replace(/ /g,"_");   
	    fileName = fileName + ".csv";


	    if(navigator.appVersion.toString().indexOf('.NET') > 0){
	        var xData = new Blob(["\ufeff"+str], { type: 'text/csv' });
	        window.navigator.msSaveBlob(xData,fileName);
	    }else{
	        var xData = new Blob(["\ufeff"+str], { type: 'text/csv' });
	        var uri = window.URL.createObjectURL(xData);

	        var link = document.createElement("a");    
	        link.href = uri;
	        link.style = "visibility:hidden";
	        link.download = fileName;
	        document.body.appendChild(link);
	        link.click();
	        document.body.removeChild(link);
	    }
	},

	_fullScreenGrid(_thisObj){
		/* 그리드 요소는 컴포넌트가 들고 있다(this.el). 종전엔 버튼에서 DOM 3단계 위(button → .rta → .moca_grid_toolbar → 그리드)로
		   올라갔는데, 좁은 폭의 「그리드 도구」 팝업(_toolsOpen)은 버튼을 .mgt_item > .mgt_btns > .mgt_body 로 옮겨 두므로
		   3단계 위가 팝업 본문이었다 — overlayer 가 팝업에 붙고 팝업은 곧 닫혀 아무 일도 없는 것처럼 보였다(2026-09-16 실측, PC 좁은 창). */
		var g = this.el;
		var fs = _thisObj.getAttribute("data-m-fullscreen");

		if (g) {
		  if (fs == null || fs === "false") {
		    _thisObj.setAttribute("data-m-fullscreen", "true");

		    var _height = getComputedStyle(g).height;

		    g.height = _height; // DOM 커스텀 프로퍼티로 저장(원본 동작 유지)

		    g.classList.add("overlayer");

		    _thisObj.classList.remove("grid_full");
		    _thisObj.classList.add("grid_default");
		    /* 상태에 따라 라벨도 바뀐다 — 툴바 툴팁(title)·접근성 이름(aria-label), 그리고 좁은 폭 「그리드 도구」 팝업의
		       버튼 라벨(_toolsOpen 이 열 때 title 을 읽어 만든다). 「돌아가기」는 화면 이동으로도 읽혀 「전체화면 종료」로 짝을 맞춘다(2026-09-16). */
		    _thisObj.setAttribute("title", "전체화면 종료");
		    _thisObj.setAttribute("aria-label", "전체화면 종료");

		    g.style.height = "";
		  } else {
		    _thisObj.setAttribute("data-m-fullscreen", "false");

		    g.classList.remove("overlayer");

		    _thisObj.classList.remove("grid_default");
		    _thisObj.classList.add("grid_full");
		    _thisObj.setAttribute("title", "그리드 전체화면");
		    _thisObj.setAttribute("aria-label", "그리드 전체화면");

		    if (g.height != null) {
		      g.style.height = g.height; // 원래 저장해둔 height 복원
		    }
		  }
		}

		// ----- 크기 변경 후 가상스크롤 창 재렌더 -----
		// 종전 문서 전역 셀렉터([data-m-pageid=…][data-m-srcid=…])는 속성이 없는 그리드(null → "")에서
		// 절대 매치되지 않아 yscrollObj=null → 재렌더가 조용히 무산됐다(전체화면 직후 행이
		// 이전 창 개수만 그려지고 스크롤해야 마저 그려지던 버그, 2026-07-16). 그리드 내부에서 직접 찾는다.
		var yscrollObj = this.querySelector('.moca_scrollY_type1');
		if (yscrollObj) this._sFunction(yscrollObj);

	},
	
	_uptData (_thisObj, _evtArg) {
	  ['에디팅데이터 실시간 dataList에 반영'];

	  this._selectFocus(_thisObj);

	  // ===== jQuery -> DOM =====
	  var grd = (_thisObj instanceof Element) ? _thisObj.closest('div[data-m-type="grid"]') : null;
	  if (!grd) return;

	  var td = (_thisObj instanceof Element) ? _thisObj.closest('td') : null;
	  var colid = td ? td.id : null;

	  var tbody = (_thisObj instanceof Element) ? _thisObj.closest('tbody') : null;
	  var tr = (_thisObj instanceof Element) ? _thisObj.closest('tr') : null;

	  // jQuery: rowIndex = _tbody.children().index(_thisTr);
	  var rowIndex = -1;
	  if (tbody && tr) rowIndex = Array.prototype.indexOf.call(tbody.children, tr);

	  var realRowIndex = grd.getAttribute("data-m-selectedrealrowindex");

	  var _thisEvtObj;

	  // event.srcElement 대체 (브라우저 호환) — 프로미스 경유 호출은 캡처해 넘긴 _evtArg 사용
	  var evt = _evtArg || ((typeof event !== 'undefined') ? event : null);
	  var srcEl = evt ? (evt.target || evt.srcElement) : null;

	  if (_thisObj && _thisObj.tagName === "TD") {
	    this._selectFocus(_thisObj);

	    // TD 안 체크박스 토글 — 체크박스 자체 클릭은 네이티브 토글이 이미 일어났으므로 제외
	    var chkbox = _thisObj.querySelector(".moca_checkbox_grid>input");
	    if (chkbox) {
	      // LABEL 클릭은 브라우저가 input 에 합성 click 을 한 번 더 쏘므로 여기서는 skip(이중처리 → 토글 원복 방지)
	      if (srcEl && srcEl.tagName === 'LABEL') return;
		  if(srcEl == null || (srcEl.tagName != 'INPUT' && srcEl.type != 'checkbox')){
			chkbox.checked = !chkbox.checked;
		  }
	      _thisObj = chkbox;
	    }

	    // TD 안 라디오 클릭(이벤트 타겟 기억)
	    var rdobox = _thisObj.querySelector(".moca_radio_grid>input");
	    if (rdobox) {
	      _thisEvtObj = srcEl;
	    }
	  }

	  // ===== checkbox 처리 =====
	  if (_thisObj && _thisObj.type === "checkbox") {
	    var allCheckbox = grd.querySelector('input[name="cbxAll"]');

	    var arr_all = grd.querySelectorAll('td input[type="checkbox"]');
	    var arr_checked = grd.querySelectorAll('td input[type="checkbox"]:checked');

	    if (allCheckbox) {
	      if (arr_all.length === arr_checked.length && arr_all.length !== 0) {
	        allCheckbox.checked = true;
	        allCheckbox.indeterminate = false;
	      } else if (arr_all.length === 0) {
	        allCheckbox.checked = false;
	        allCheckbox.indeterminate = false;
	      } else {
	        allCheckbox.checked = false;
	        allCheckbox.indeterminate = (arr_checked.length !== 0);
	      }
	    }

	    // truevalue/falsevalue 는 템플릿 td(cellInfo)에서 해석한다.
	    // 렌더된 td 에는 data-m-truevalue 가 아니라 trueValue= 로 박히므로(genRow),
	    // 렌더 td 에서 data-m-truevalue 를 읽으면 null → 기본 "true" 가 저장돼
	    // 템플릿 선언값("Y" 등)과 불일치(체크 표시 원복·delcheck 'D' 미적용)가 난다.
	    var _tplTd = (this.cellInfo && colid) ? this.cellInfo[colid] : null;
	    if (_thisObj.checked) {
	      var vTrue = _tplTd ? _tplTd.getAttribute("data-m-truevalue") : null;
	      if (vTrue == null && td) vTrue = td.getAttribute("data-m-truevalue");
	      if (vTrue == null) vTrue = "true";
	      this.setCellData(realRowIndex, colid, vTrue);
	    } else {
	      var vFalse = _tplTd ? _tplTd.getAttribute("data-m-falsevalue") : null;
	      if (vFalse == null && td) vFalse = td.getAttribute("data-m-falsevalue");
	      this.setCellData(realRowIndex, colid, vFalse);
	    }
	    return;
	  }

	  // ===== radio 처리 =====
	  if (_thisEvtObj != null && _thisEvtObj.type === "radio") {
	    if (_thisEvtObj.checked) {
	      var _value = _thisEvtObj.value;
	      this.setCellData(realRowIndex, colid, _value);
	    }
	    return;
	  }

	  // jQuery: $(_thisEvtObj).prev()...
	  if (_thisEvtObj instanceof Element) {
	    var prev = _thisEvtObj.previousElementSibling;
	    if (prev && prev.type === "radio" && prev.checked) {
	      var _value2 = prev.value;
	      this.setCellData(realRowIndex, colid, _value2);
	      return;
	    }
	  }

	  // ===== TD 클릭 처리 =====
	  if (_thisObj && _thisObj.tagName === "TD") {
	    if (_thisObj.getAttribute('data-m-readonly') === 'true') return;
	    var inputInTd = _thisObj.querySelector("input");
	    if (inputInTd) {
	      // jQuery: .getAttribute('value') (속성) vs .value(현재값)
	      // 원본은 getAttribute('value')를 썼으니 동일하게 attribute 우선
	      var _value3 = inputInTd.getAttribute("value");
	      if (_value3 == null) _value3 = inputInTd.value;
	      // 표시 텍스트가 포맷돼 있을 수 있으므로(displayfunction) 원본값으로 역변환해 저장
	      this.setCellData(realRowIndex, colid, this._parseRawValue(_thisObj, _value3));
	    } else {
	      var innerDiv = _thisObj.querySelector('div');
	      var _value4 = innerDiv ? innerDiv.innerHTML : _thisObj.innerHTML;
	      this.setCellData(realRowIndex, colid, this._parseRawValue(_thisObj, _value4));
	    }
	    return;
	  }

	  // ===== input 등 일반 요소 처리 =====
	  // 모델(list)에는 항상 원본값만 저장한다 — realtime 포맷은 setCellData 의 표시 단계가 담당.
	  // input 은 이미 포맷된 텍스트("1,234")를 들고 있을 수 있으므로(realtime keyup·blur 포맷 후 재편집)
	  // displayfunction 의 parse companion 으로 역변환해서 저장한다.
	  this.setCellData(realRowIndex, colid, this._parseRawValue(_thisObj, _thisObj.value));
	},

	/* 표시 텍스트 → 원본값 역변환.
	 * displayfunction(fn) 에 parse companion(fn.parse — 예: moca.$g.comma.parse)이 있을 때만 적용하고,
	 * 없으면 값 그대로 반환. parse 는 포맷 안 된 원본값에는 no-op 이어야 한다(규약). */
	_parseRawValue (_el, _value) {
	  var _df = (_el instanceof Element) ? (_el.getAttribute('data-m-displayfunction') || '') : '';
	  if (_df.trim() === '' || _df === 'null') return _value;
	  var _fn = moca.$g.resolveFn(_df);
	  return (_fn && typeof _fn.parse === 'function') ? _fn.parse(_value) : _value;
	},

	_grid_expand (_thisObj) {
	  ['grid_tree expand'];
	  var trObj;
	  if (_thisObj && _thisObj.tagName === 'TR') {
	    trObj = _thisObj;
	  } else {
	    trObj = _thisObj ? _thisObj.closest('tr') : null;
	  }
	  if (!trObj) return;
	  var realRowInfo = this._getRealRowInfo(trObj);
	  var _realIndex = realRowInfo.realRowIndex;
	  // 컴포넌트 인스턴스 모델 전환 후 list/상태는 인스턴스(_comp)에 저장되므로,
	  // DOM 엘리먼트로 walk-up 한 grd 가 아니라 인스턴스를 사용해야 _grd.list 가 잡힌다.
	  var _grd = realRowInfo.grd._comp || realRowInfo.grd;

	  this._grid_expand_loop(_grd, _realIndex, null, 1);
	  this._grid_redraw(_grd);
	},
	
	_getRealRowInfo (trObj){
		const tbodyObj = trObj.parentElement;
		const grd = tbodyObj.parentElement.parentElement.parentElement.parentElement;
		const rowIndex = [...tbodyObj.children].indexOf(trObj);
		const startIndex = parseInt(grd.getAttribute("data-m-yscrollidx"), 10);
		const realIndex = startIndex > -1 ? rowIndex + startIndex : -1;
		grd.setAttribute("data-m-selectedrealrowindex", realIndex);
		return {
		    realRowIndex: parseInt(trObj.getAttribute("data-m-realrowindex"), 10),
		    grd
		};
	},
	
	_grid_expand_loop (_grd, _realIndex, _p2, _p3) {
	  var _levelId = _grd.getAttribute("data-m-treelevelid");
	  if (!_levelId || !_grd.list) return;

	  var row = _grd.list[_realIndex];
	  if (!row || !row["_system"]) return;
	  if (row["_system"]["isLeaf"] === "true") return; // 리프 노드는 접기 불가

	  var currentLevel = parseInt(row[_levelId]) || 0;
	  var isExpanded   = row["_system"]["expand"] !== "false";

	  // 현재 노드 토글
	  row["_system"]["expand"] = isExpanded ? "false" : "true";

	  // 자식 행 처리
	  for (var i = _realIndex + 1; i < _grd.list.length; i++) {
	    var child      = _grd.list[i];
	    var childLevel = parseInt(child[_levelId]) || 0;

	    if (childLevel <= currentLevel) break; // 형제 또는 상위 노드 → 종료

	    if (isExpanded) {
	      // 접기: 모든 자손 숨기고 중첩 노드도 접기
	      child["_system"]["display"] = "hide";
	      if (child["_system"]["isLeaf"] !== "true") {
	        child["_system"]["expand"] = "false";
	      }
	    } else {
	      // 펼치기: 직계 자식(currentLevel+1)만 표시
	      // 손자 이하는 해당 부모 expand 상태에 따라 유지
	      if (childLevel === currentLevel + 1) {
	        child["_system"]["display"] = "show";
	      }
	    }
	  }
	},
	
	_defaultCellClick (_thisObj) {
	  // event.preventDefault();
	  // celltype 체크
	  var celltype = _thisObj ? _thisObj.getAttribute('data-m-celltype') : null;

	  // input + input태그 있으면 종료
	  if (celltype === 'input' && _thisObj.querySelectorAll('input').length > 0) {
	    return;
	  }

	  // input + div[data-m-innertype="input"] 있으면 편집모드 처리
	  if (celltype === 'input' && _thisObj.querySelectorAll('div[data-m-innertype="input"]').length > 0) {
	    var _divObj = _thisObj.querySelector('div[data-m-type="input"]');
	    var _value = _divObj ? _divObj.innerHTML : '';
	    var _grd = _thisObj.closest('div[data-m-type="grid"]');

	    var cellTd = _thisObj;
	    var _keyMaskStr = '';
	    var _editorMode = cellTd.getAttribute('data-m-editormode')?.trim()||"";
	    var _keyMask = cellTd.getAttribute('data-m-keymask')?.trim()||"";
	    var _displayfunction = cellTd.getAttribute('data-m-displayfunction')?.trim()||"";
	    var _displayfunctionapply = cellTd.getAttribute('data-m-displayfunctionapply')?.trim()||"";

	    if (_keyMask != null) _keyMaskStr = _keyMask;

	    var _thNm = '';
	    if (_grd) {
	      var ths = _grd.querySelectorAll('thead th');
	      if (ths && ths[_thisObj.cellIndex]) _thNm = (ths[_thisObj.cellIndex].textContent || '');
	    }

	    if (moca.$g.getDevice() == 'mobile') {
	      if (String(_editorMode || '').trim() !== '') {
	        moca.$g.popup({
	          type: "POPUP",
	          modal: "true",
	          url: '/moca/comp/COMP_EDIT.html',
	          title: _thNm,
	          data: {
	            value: _value,
	            grdId: _grd ? _grd.id : '',
	            tdId: _thisObj.id,
	            pageId: _grd ? _grd.getAttribute("data-m-pageid") : '',
	            srcId: _grd ? _grd.getAttribute("data-m-srcid") : '',
	            scopeId: _grd ? _grd.getAttribute("data-m-pageid") : ''
	          }
	        });
	      } else {
	        this.zoomInput(_thisObj, _grd, _value);
	      }
	    } else {
	      if (String(_editorMode || '').trim() !== '') {
	        moca.$g.popup({
	          type: "POPUP",
	          modal: "true",
	          url: '/moca/comp/COMP_EDIT.html',
	          title: _thNm,
	          data: {
	            value: _value,
	            grdId: _grd ? _grd.id : '',
	            tdId: _thisObj.id,
	            pageId: _grd ? _grd.getAttribute("data-m-pageid") : '',
	            srcId: _grd ? _grd.getAttribute("data-m-srcid") : '',
	            scopeId: _grd ? _grd.getAttribute("data-m-pageid") : ''
	          }
	        });
	      } else {
				/* §66 — value 는 홑따옴표 속성이라 escapeAttr(' 포함)로 막는다. ' 를 안 막으면
				   값 하나로 속성을 닫고 onerror= 를 붙일 수 있다(escapeHtml 에 ' 를 넣은 이유). */
				_divObj.innerHTML = "<input type='text' onkeyup=\""+_grd.id+"._uptData(this)\" data-m-displayfunction=\'"+_displayfunction+"\'  data-m-displayfunctionapply=\'"+_displayfunctionapply+"\' onkeydown=\"moca.$g.keydown(this,this.value,\'"+_keyMaskStr+"\');\" oninput=\"moca.$g.keyInput(this,\'"+_keyMaskStr+"\');\" onblur=\""+_grd.id+"._setDivTag(this,this.value);\"  value='"+moca.$g.escapeAttr(_value)+"'/>";
	      }
	    }
	  }

	  // ===== 아래는 클릭 처리/데이터 반영 =====
	  var grd = _thisObj ? _thisObj.closest('div[data-m-type="grid"]') : null;
	  if (!grd) return;

	  var selectedRealRowIndex = this.getAttribute("data-m-selectedrealrowindex");

	  var _thisTd = _thisObj.closest('td');
	  var colId = _thisTd ? _thisTd.id : null;
	  this.nowColId = colId;

	  var _tbody = _thisObj.closest('tbody');
	  var _thisTr = _thisObj.closest('tr');

	  var realRowIndex = _thisTr ? Number(_thisTr.getAttribute("data-m-realrowindex")) : NaN;

	  // jQuery: _tbody.children().index(_thisTr)
	  var rowIndex = -1;
	  if (_tbody && _thisTr) rowIndex = Array.prototype.indexOf.call(_tbody.children, _thisTr);

	  selectedRealRowIndex = grd.getAttribute("data-m-selectedrealrowindex");

	  var onBeforeClickStr = grd.getAttribute("data-m-onbeforeclick");
	  var onAfterClickStr = grd.getAttribute("data-m-onafterclick");

	  var pro = Promise.resolve();

	  if (onBeforeClickStr != "" && onBeforeClickStr != null) {
	    pro = pro.then(function () {
	      return moca.$g.resolveFn(onBeforeClickStr)(grd, realRowIndex, colId);
	    });
	  }

	  // 이벤트를 지금(인라인 핸들러 실행 중) 캡처 — 프로미스(.then) 시점엔 window.event 가 소멸해
	  // _uptData 의 체크박스/라디오 분기가 이벤트 타깃을 읽지 못한다.
	  var _evtObj = (typeof event !== 'undefined') ? event : null;

	  pro = pro.then(function () {
	    return grd._uptData(_thisObj, _evtObj);
	  });

	  if (onAfterClickStr != "" && onAfterClickStr != null) {
	    pro = pro.then(function () {
	      return moca.$g.resolveFn(onAfterClickStr)(grd, realRowIndex, colId);
	    });
	  }

	  return pro;
	},
	
	_evt_selectFocus (_thisObj){
	    ['focus이벤트에서 포커스배경색주기'];
	    this._selectFocus(event.srcElement.parentElement);
	},
	
	_selectFocus (_thisObj){
	    ['row select 표시'];
		var isTd = _thisObj;

		if (isTd && isTd.tagName === 'TD') {
		  // input 경우
		  var grd = _thisObj.closest('div[data-m-type="grid"]');

		  // 원본의 fallback: $("#"+_tdObj.id).closest(...)[0]
		  if (!grd && typeof _tdObj !== 'undefined' && _tdObj && _tdObj.id) {
		    var el = document.getElementById(_tdObj.id);
		    grd = el ? el.closest('div[data-m-type="grid"]') : null;
		  }

		  this._setSelectRowIndex(isTd);
		  if (grd) this._setRowSelection(grd);

		} else {
		  // select 경우 (대개 input/select 같은 요소)
		  isTd = _thisObj ? (_thisObj.parentElement && _thisObj.parentElement.tagName === "TD" ? _thisObj.parentElement : (_thisObj.closest ? _thisObj.closest("td") : null)) : null;   // inputPop 칸처럼 감싸는 div 안의 입력도 그 칸의 행으로(2026-10-24 — 직접 쓰기 칸이 옛 선택 행에 써졌다)

		  if (isTd && isTd.tagName === 'TD') {
		    var grd2 = _thisObj.closest('div[data-m-type="grid"]');

		    if (!grd2 && typeof _tdObj !== 'undefined' && _tdObj && _tdObj.id) {
		      var el2 = document.getElementById(_tdObj.id);
		      grd2 = el2 ? el2.closest('div[data-m-type="grid"]') : null;
		    }

		    if (grd2 && grd2.getAttribute('data-m-type') === 'grid') {
		      this._setSelectRowIndex(isTd);
		      this._setRowSelection(grd2);
		    }
		  }
		}
	},
	  
	/* 그리드 셀 input 값 확정(blur/Enter) — 구 com.setValue(타입분기 공통 디스패치, 삭제됨)의
	   raw input 분기를 셀 전용으로 이관(2026-07-16). 셀 input 은 컴포넌트 인스턴스가 없어
	   인스턴스 setValue 를 못 쓰므로 그리드가 대신 처리한다.
	   displayfunction 적용 + displayChar/originalValue(부모 td) 보존 후 input 값/data-m-value 속성 반영.
	   ※ 표시 전용 경로 — 입력제어(keyMask)는 셀 input 의 onkeydown(moca.$g.keydown)/oninput(moca.$g.keyInput)
	   이 담당한다. keyMask 를 여기로 넘기지 않는다(2026-07-16 분리). */
	_cellSetValue (_input, _value) {
	    if (_input == null) return;
	    if (_value == null) _value = _input.value.trim();

	    // 모바일: 셀 편집 시 그리드 세로 스크롤바 표시(구 com.setValue 동작 보존)
	    if (_input.tagName === 'INPUT' && moca.$g.getDevice() === 'mobile') {
	        var _grdEl = _input.closest('div[data-m-type="grid"]');
	        if (_grdEl) {
	            var _scrollY = _grdEl.querySelector('#' + CSS.escape(_grdEl.id + '_moca_scroll_y'));
	            if (_scrollY) {
	                var _visible = !!(_scrollY.offsetWidth || _scrollY.offsetHeight || _scrollY.getClientRects().length);
	                if (!_visible) _scrollY.style.display = 'block';
	            }
	        }
	    }

	    var df = _input.getAttribute('data-m-displayfunction');
	    if (df == null || df === 'null') df = '';
	    df = String(df);

	    var reValue = '';
	    if (df.trim() !== '') {
	        try {
	            var _parent = _input.parentElement;
	            if (_parent && _parent.displayChar != null) {
	                _value = String(_value).replaceAll(_parent.displayChar, '');
	            } else {
	                _value = String(_value);
	            }
	            reValue = moca.$g.resolveFn(df)(_value);
	            if (String(reValue).length < String(_value).length) {
	                reValue = _value;
	            }
	        } catch (e) {
	            reValue = _value;
	        }
	    } else {
	        reValue = _value;
	    }

	    reValue = String(reValue);
	    _value = String(_value);
	    // 표시함수가 붙인 구분문자 추적(재편집 시 제거용) — 구 com.setValue displayChar 로직 보존
	    if (reValue.length !== _value.length) {
	        for (var k = 0; k < reValue.length; k++) {
	            var aChar = reValue.charAt(k);
	            if (reValue.replaceAll(aChar, '') === _value) {
	                if (_input.parentElement) { _input.parentElement.displayChar = aChar; break; }
	            }
	        }
	    }
	    if (_input.parentElement) _input.parentElement.originalValue = _value.trim();
	    _input.setAttribute('data-m-value', reValue);
	    _input.value = reValue;
	},

	_setDivTag (__comp,__value){
	  	this._cellSetValue(__comp,__value);
		if (__comp && __comp.parentElement) {
		  __comp.parentElement.innerHTML = moca.$g.sanitizeHtml(__value);   // §66
		}
  	},

	/* 필터 항목(값·건수) 집계 — filterable 컬럼마다 filterableMap(「1.값 (N건)」)·countableMap(건수순)·alphabeticalMap 을 list 에서 다시 모은다.
	   drawGrid 가 부르고, ★ 필터 창을 열 때(_doFilterForSingle)도 ori_list 로 다시 부른다(2026-10-09 — AIS1600 처럼 실시간 갱신이 행 객체를 고치고
	   redrawGrid 만 하면 칸은 「합격」인데 필터 목록은 처음 집계(「미완료 135건」)에 멈춰 있었다). 집계행(소계/합계)은 빼고, distinct 가드(§4-2)는 그대로.
	   돌려주는 값 = filterable th 의 id 배열(drawGrid 가 떠 있는 필터 창을 지우는 데 쓴다). keepType — 컬럼의 건수순(countableMap) 선택을 지킨다(필터 창 열 때) */
	_buildFilterMaps (jq_grd_2, list, keepType) {
	    var filterArr = [], filterThArr = [], prevType = {};
	    // [엔진가드] 필터 distinct 임계치 — 고유값이 이 수를 넘는 컬럼은 집계를 중단하고 필터를 비활성화하여
	    //  키성(고유값 과다) 컬럼에 실수로 filter 를 줘도 브라우저가 멈추거나 죽지 않게 한다. 화면별로 grid 속성 data-m-filterdistinctlimit 로 조정 가능(기본 1000).
	    var _DISTINCT_LIMIT = parseInt(jq_grd_2.getAttribute('data-m-filterdistinctlimit'), 10);
	    if(isNaN(_DISTINCT_LIMIT) || _DISTINCT_LIMIT <= 0){ _DISTINCT_LIMIT = 1000; }
	    var thArray = jq_grd_2.querySelectorAll('thead th[data-m-filterableid]');
	    for(var i=0; i < thArray.length; i++){
	        var aTh = thArray[i];
	        var filterableId = aTh.getAttribute("data-m-filterableid");
	        filterArr.push(filterableId);
	        filterThArr.push(aTh.id);
	        if(jq_grd_2[filterableId] == null){ jq_grd_2[filterableId] = {}; }
	        prevType[filterableId] = jq_grd_2[filterableId].filterType;
	        jq_grd_2[filterableId]['filterableMap'] = {};
	        jq_grd_2[filterableId]['countableMap'] = {};
	        jq_grd_2[filterableId]['alphabeticalMap'] = {};
	        // [엔진가드] 컬럼별 distinct 카운터/비활성 플래그 초기화 (매 집계마다 재계산)
	        jq_grd_2[filterableId]['_distinctCnt'] = 0;
	        jq_grd_2[filterableId]['filterDisabled'] = false;
	    }
	    if(!filterArr.length) return filterThArr;
	    list = Array.isArray(list) ? list : [];
	    for(var i=0; i < list.length; i++){
	        var row = list[i];
	        if(row == null) continue;
	        // 집계행(소계/합계)은 필터 distinct 집계에서 제외 — "수도권 소계" 가 필터 항목으로 뜨지 않게(§49)
	        var _isAggRow = (row["_system"] != null && row["_system"]["agg"] != null);
	        if(_isAggRow) continue;
	        for(var k=0; k < filterArr.length; k++){
	            var tdId = filterArr[k];
	            var colObj = jq_grd_2[tdId];
	            if(colObj['filterDisabled']) continue;
	            var tdValue = row[tdId];
	            if(colObj['filterableMap'][tdValue] === undefined){
	                if(colObj['_distinctCnt'] >= _DISTINCT_LIMIT){
	                    // [엔진가드] 임계치 초과 → 이 컬럼 필터 비활성화 + 집계물 폐기(메모리 회수)
	                    colObj['filterDisabled'] = true;
	                    colObj['filterableMap'] = {}; colObj['countableMap'] = {}; colObj['alphabeticalMap'] = {};
	                }else{
	                    colObj['filterableMap'][tdValue] = 1;
	                    colObj['_distinctCnt']++;
	                }
	            }else{
	                colObj['filterableMap'][tdValue] = colObj['filterableMap'][tdValue] + 1;
	            }
	        }
	    }
	    for(var k=0; k < filterArr.length; k++){
	        var tdId = filterArr[k];
	        if(jq_grd_2[tdId]['filterDisabled']) continue;
	        jq_grd_2[tdId]['filterableMap'] = moca.$g.sortObject(jq_grd_2[tdId]['filterableMap']);
	        var m = jq_grd_2[tdId].filterableMap;
	        var keys = Object.keys(m);
	        jq_grd_2[tdId]['countableMap'] = {};
	        for(var j=0; j < keys.length; j++){
	            var key = keys[j];
	            jq_grd_2[tdId]['countableMap']["("+m[key]+"건)"+" "+key] = key+" "+"("+moca.$g.comma(m[key])+"건)";
	        }
	        var ckeys = Object.keys(jq_grd_2[tdId]['countableMap']);
	        for(var j=0; j < ckeys.length; j++){
	            jq_grd_2[tdId]['countableMap'][ckeys[j]] = (j+1)+"."+ckeys[j];
	        }
	        jq_grd_2[tdId]['alphabeticalMap'] = jq_grd_2[tdId]['filterableMap'];
	        jq_grd_2[tdId].filterType = 'alphabeticalMap';
	        for(var j=0; j < keys.length; j++){
	            var key = keys[j];
	            jq_grd_2[tdId]['filterableMap'][key] = (j+1)+"."+key+" "+"("+moca.$g.comma(m[key])+"건)";
	        }
	        if(keepType && prevType[tdId] === 'countableMap'){   // 건수순을 보고 있던 컬럼은 그대로 건수순으로(_filterSort 와 같은 바꿔치기)
	            jq_grd_2[tdId]['filterableMap'] = jq_grd_2[tdId]['countableMap'];
	            jq_grd_2[tdId].filterType = 'countableMap';
	        }
	    }
	    return filterThArr;
	},

	_doFilterForSingle (_thisObj,_e,grd) {
	    //첫적용
	    moca.$g.stopEvent(_e);
		if (grd && grd._comp) grd = grd._comp; // 엘리먼트면 인스턴스로 승격(§5-6)
	    var o = _thisObj.closest('TH');
	    var _id = o.getAttribute('id');
	    // [엔진가드] distinct 과다로 비활성된 컬럼은 거대한 드롭다운(체크박스 수십만개) 생성을 원천 차단
	    var _fid = o.getAttribute("data-m-filterableid");
	    if(grd && grd[_fid] && grd[_fid]['filterDisabled']){
	        moca.$g.alert('고유값이 너무 많아 이 컬럼은 필터를 사용할 수 없습니다.');
	        return;
	    }
	    var itemTable = document.querySelectorAll(".itemTable[data-m-thid="+_id+"]");
	    var _grdId = this.id;
		var _scopeId = this.getAttribute('data-m-scopeId');
		
	    if(itemTable.length == 0){
	        var offsetBasisObj = _thisObj.closest('.moca_grid_body');
	        var offsetBasisOffset = moca.$g.offset(offsetBasisObj);
	        var reWidth = moca.$g.getSize(o).width;
	        var reJson = moca.$g.offset(o);
	        var reHeight = moca.$g.getSize(o).height;
	        //var grd = $(_thisObj).closest('div[data-m-type=grid]');
	        //if(grd[0].nowlist == null){
	            //grd[0].nowlist = grd[0].list.clone();
	            grd.nowlist = grd.list;
	        //}
	        
	        /* ★ 열 때마다 현재 칸 값으로 다시 집계(2026-10-09) — 실시간 갱신(행 객체 수정 + redrawGrid)으로 바뀐 값·건수(합격·불합격)가 목록에 보이게.
	           원본(ori_list)으로 모아야 다른 컬럼의 필터가 걸린 상태에서도 전체 항목이 보인다(처음 집계와 같은 기준). 건수순/가나다순 선택은 지킨다(keepType) */
	        this._buildFilterMaps(grd, grd.ori_list || grd.list, true);
	        var td = grd.cellInfo[o.getAttribute("data-m-filterableid")];
	        var _displayFormat = td.getAttribute("data-m-displayformat");
	        var _celltype = td.getAttribute("data-m-celltype");
	    
	        var column_map = grd[o.getAttribute("data-m-filterableid")]['map'];
	        if(column_map == null){
	            column_map = {};
	        }
	        var _filterMap_cdNm = grd[o.getAttribute("data-m-filterableid")]['filterableMap'];
	        var _filterMap = {};
	        var kks = Object.keys(_filterMap_cdNm);
	        for(var i=0; i < kks.length; i++){
	            var _k = kks[i];
	            _filterMap[_k] = '';
	        }
	            
	        var _itemTable = '';
	        var filter;
	        if(grd.filter != null){
	            filter = grd.filter[_id];
	        }else{
	            grd['filter'] = {};  
	        }

	        var ks = Object.keys(_filterMap);
	        var isAllChecked = 'checked';
	        for(var i=0; i < ks.length; i++){
	            var k = ks[i];
	            var _cd = k;
	            _cd = _cd.replace(/\(.*?\) (.*?)$/g,'$1');
	            var _nm = _filterMap_cdNm[k];
	            
	    
	            var _reLabel = _nm;
	            _reLabel = _reLabel.trim();

	            if(filter != null && filter.indexOf(_cd) > -1){
	                checkedStr = "checked";
	            }else if(filter == null){
	                checkedStr = "checked";
	            }else{
	                isAllChecked = '';
	                checkedStr = '';
	            }
	            
	            if(checkedStr == "checked"){
	                _itemTable += '<li class="on">';
	            }else{
	                _itemTable += '<li>';   
	            }
	            
	            _itemTable += '<input type="checkbox" id="filterableCheck_'+_id+'_'+_cd+'" name="filterableCheck_'+_id+'" value="'+_cd+'" '+checkedStr+'>';
	            _itemTable += '<label type="checkbox" for="filterableCheck_'+_id+'_'+_cd+'" >'+_reLabel+'</label>'; 
	            _itemTable += '</li>';
	        }
	        
	        
	        var _all = '';
	        _all += '<div class="filterheader">';   
	        _all += '<span>';
	        _all += '<input type="checkbox" id="all_filterableCheck_'+_id+'" name="all_filterableCheck_'+_id+'" '+isAllChecked+' class="allcheck">';
	        _all += '<label type="checkbox" for="all_filterableCheck_'+_id+'"  ></label>';
	        _all += '</span>';
	        _all += '<div class="fr">';
			if(grd[o.getAttribute("data-m-filterableid")].filterType != 'countableMap'){
	            _all += `<button type="button" class="moca_ibn_btn mr3" onclick="${_scopeId}.get('${_grdId}')._filterSort(this,'${_id}','${o.getAttribute("data-m-filterableid")}')" style="">건수순</button>`;
	        }else{
	            _all += `<button type="button" class="moca_ibn_btn mr3" onclick="${_scopeId}.get('${_grdId}')._filterAlpha(this,'${_id}','${o.getAttribute("data-m-filterableid")}')" style="">가나다순</button>`;
	        }
	        _all += `<button type="button" class="moca_ibn_btn mr3" onclick="${_scopeId}.get('${_grdId}')._filterApply(this,'${_id}','${o.getAttribute("data-m-filterableid")}')" style="">적용</button>`; 
	        _all += `<button type="button" class="moca_ibn_btn mr3 arrow" onclick="${_scopeId}.get('${_grdId}')._filterExpand(this,'${_id}','${o.getAttribute("data-m-filterableid")}')" style="rotate:180deg;"><i class="fas fa-angle-double-down"></i></button>`;
	        _all += '</div>';
	        _all += `<input type="text" class="moca_input req" style="" value="" onkeyup="${_scopeId}.get('${_grdId}').realtimeSearch(this)" placeholder="검색어를 입력하세요">`;
	        _all += '</div>';
	        
	        _itemTable = _all+'<ul>'+_itemTable+'</ul>';            
	        var tmp = document.createElement( 'div' );
	        tmp.setAttribute("data-m-thid",o.getAttribute('id'));
	        tmp.setAttribute("class","itemTable");
	        tmp.innerHTML = _itemTable;         
	        this._filterClose();
	        document.body.append(tmp);
	        grd.itemTable = itemTable;

	        itemTable = document.querySelector(".itemTable[data-m-thid="+o.getAttribute('id')+"]");
			var allCheckbox = itemTable.querySelector(
			    "input[type=checkbox][name=all_filterableCheck_" + _id + "]"
			);

			if (allCheckbox) {
			    allCheckbox.onclick = function (e) {
			        var container = this.closest('div');
			        if (!container) return;

			        var next = container.nextElementSibling;
			        if (!next) return;

			        var checkboxes = next.querySelectorAll('input[type=checkbox]');

			        checkboxes.forEach(function (cb) {
			            cb.checked = allCheckbox.checked;
			            var li = cb.closest('li');
			            if (li) {
			                li.classList.toggle('on', allCheckbox.checked);
			            }
			        });
			    };
			}
    

			var filterCheckboxes = itemTable.querySelectorAll(
			    "input[type=checkbox][name=filterableCheck_" + _id + "]"
			);

			filterCheckboxes.forEach((cb) => {
			    cb.onclick = () => {
			        var ul = this.closest('ul');
			        if (!ul) return;

			        var all = ul.querySelectorAll('input[type=checkbox]');
			        var checked = ul.querySelectorAll('input[type=checkbox]:checked');

			        var allCheckbox = ul.previousElementSibling
			            ? ul.previousElementSibling.querySelector(
			                "input[type=checkbox][name=all_filterableCheck_" + _id + "]"
			              )
			            : null;

			        if (!allCheckbox) return;

			        if (all.length === checked.length) {
			            allCheckbox.checked = true;
			            allCheckbox.indeterminate = false;
			        } else if (checked.length === 0) {
			            allCheckbox.checked = false;
			            allCheckbox.indeterminate = false;
			        } else {
			            allCheckbox.checked = false;
			            allCheckbox.indeterminate = true;
			        }

			        // 기존 함수 유지
			        this._filterSetColor(this);
			    };
			});
			itemTable.style.position = 'fixed';
			itemTable.style.width = reWidth + 'px';
			let _offset = moca.$g.offset(offsetBasisObj)
			//itemTable.style.top = (_offset.top + reJson.top + parseInt(reHeight, 10)) + 'px';
			//itemTable.style.left = (_offset.left + reJson.left) + 'px';
			itemTable.style.top = (reJson.top + parseInt(reHeight, 10)) + 'px';
			itemTable.style.left = reJson.left + 'px';
			itemTable.style.zIndex = '6200';
			itemTable.style.display = '';

	        
	        
	        var ul = itemTable.querySelector('.filterheader')?.nextElementSibling;
	        /* 팝업 초기 전체선택 상태 — 반드시 querySelectorAll 로 "개수"를 비교한다.
	           (querySelector 단일요소끼리의 .length 비교는 undefined==undefined 로 항상 전체체크 표시 →
	            일부만 체크된 필터를 다시 열어도 전체선택이 켜져 보인다) */
	        var arr_all = ul.querySelectorAll('input[type=checkbox]');
	        var arr_checked = ul.querySelectorAll('input[type=checkbox]:checked');

	        var allCheckbox = ul.previousElementSibling.querySelector("input[type=checkbox][name=all_filterableCheck_"+_id+"]");

	        if(arr_all.length == arr_checked.length){
	            allCheckbox.checked = true;
	            allCheckbox.indeterminate = false;
	        }else if(arr_checked.length == 0){
	            allCheckbox.checked =false;
	            allCheckbox.indeterminate = false;
	        }else{
	            allCheckbox.checked = false;
	            allCheckbox.indeterminate = true;
	        }
	        
	        itemTable.querySelector('i').classList.remove('fa-angle-double-down');
	        itemTable.querySelector('i').classList.add('fa-angle-double-up');
	        var ul = itemTable.querySelector('div.filterheader').nextElementSibling;
	        var ul_top = moca.$g.offset(ul).top;
	        var top_position = ul.getAttribute("top_position");
	        
			
	        var viewportH = window.innerHeight;
	        var ulTop = ul.getBoundingClientRect().top;
	        var h = Math.min(140, Math.max(80, viewportH - ulTop - 20));
	        itemTable.querySelector('div.filterheader').nextElementSibling.style["height"] = h+'px';

			// 모바일: 화면 정중앙 배치 — inputCalendar 달력 팝업(_positionCalendarFixed)과 동일 규칙.
			// 높이 보정까지 끝난 뒤 실측 크기로 중앙을 잡는다 (fixed 라 스크롤 보정 불필요).
			if (moca.$g.getDevice() !== 'pc') {
				var _fw = itemTable.offsetWidth;
				var _fh = itemTable.offsetHeight;
				itemTable.style.top  = Math.max(4, (window.innerHeight - _fh) / 2) + 'px';
				itemTable.style.left = Math.max(4, (window.innerWidth  - _fw) / 2) + 'px';
			}

			// 기존 click 제거
			itemTable.removeEventListener('click', ()=>{moca.$g.stopEvent(event)});
			moca.$g.stopEvent(event);
			// 새로 등록
			itemTable.addEventListener('click', ()=>{moca.$g.stopEvent(event)});
			
	    } else{
			itemTable.forEach(el => el.remove());
		}
		
	},

	/* 셀의 편집 전 원본값(ori_list) 조회 — getCellData(현재값)와 짝. 인스턴스 기준(2026-07-16 정규화 — grd 첫인자 폐지) */
	getCellOriData (rowIndex,colid){
	    ['grid cell getCellOriData'];
	    var grd = this;
	    if (!grd.ori_list) return undefined;
	    var idx = parseInt(rowIndex);
	    if (isNaN(idx) || idx < 0 || idx >= grd.ori_list.length) return undefined;
	    var row = grd.ori_list[idx];
	    if (!row) return undefined;
	    if(colid == 'status'){
	        return row["_system"] ? row["_system"][colid] : undefined;
	    }else{
	        return row[colid];
	    }
	},
	

	realtimeSearch (_thisObj) {
	    ['필터찾기'];
		const filterDiv = _thisObj.closest('div.filterheader').nextElementSibling;
		if (filterDiv) {
		    const liElements = filterDiv.querySelectorAll('li');
		    const filterText = _thisObj.value;
		    liElements.forEach(li => {
		        if (li.textContent.includes(filterText)) {
		            li.style.display = '';     // jQuery의 .css('display', '')와 동일
		        } else {
		            li.style.display = 'none'; // jQuery의 :not(:contains(...))와 동일
		        }
		    });
		}
	},
	
	_filterClose (_o){
		document.querySelectorAll('.itemTable').forEach(el => {
		  el.style.display = 'none';
		});
    },
	
	_filterSetColor (_thisObj){
	    ['현재 그리드의 모든 필터를 제거합니다.']
	    if(_thisObj.checked){
	        if(!_thisObj.closest('li').classList.contains('on')){
	            _thisObj.closest('li').classList.add('on');
	        }
	    }else{
	        _thisObj.closest('li').classList.remove('on');
	    }
	},

	doFilter (_thisObj) {
		// _thisObj가 문자열이면 header id로 넘어온 케이스
		if (typeof _thisObj === 'string') {
		  var headerEls = document.querySelectorAll('#' + CSS.escape(_thisObj));
		  var headerEl = Array.from(headerEls).find(function(el) { return el.offsetParent !== null; });
		  _thisObj = headerEl ? headerEl.querySelector('.moca_grid_filter_btn') : null;
		}
		if (!_thisObj) return;

		// grd / th 찾기 — 필터 상태(appliedFilterMap 등)는 인스턴스에 저장되므로 승격 필수(§5-6)
		var grd = _thisObj.closest('div[data-m-type="grid"]');     // DOM
		if (grd && grd._comp) grd = grd._comp;
		var o = _thisObj.closest('TH');                     // DOM
		var _headerId = o ? o.getAttribute('id') : null;

		// 선택한 필터가 최종필터가 아닐때!
		if (
		  grd &&
		  grd.appliedFilterMap != null &&
		  _headerId != null &&
		  grd.appliedFilterMap[_headerId] != null &&
		  (grd.appliedFilterMap[_headerId].idx < grd.appliedFilterArr.length)
		) {
		  this.filterRemoveAll();
		  this.drawGrid(grd.ori_list);
		}

		// myIdx
		var myIdx;
		if (grd && grd['filterIdx'] != null) {
		  myIdx = grd['filterIdx'][_headerId];
		}

		// 원본이 if(true)라서 항상 여기로 감
		if (true) {
		  this._doFilterForSingle(_thisObj, event, grd);
		} else {
		  if (myIdx != null) {
		    this._doFilterForSingle(_thisObj, event, grd);
		  } else {
		    moca.$g.question(
		      '멀티필터로 적용하시겠습니까?',
		      function (result) {
		        if (result !== '3') {
		          if (result === '1') {
		            var list = grd.list;
		            var jq_grd_2 = grd; // DOM이지만 원본 변수명 유지

		            var ks = Object.keys(jq_grd_2.cellInfo);
		            var filterArr = [];
		            var filterThArr = [];

		            // jQuery: $(jq_grd_2).find('thead:first th[filterableId]')
		            var thArray = jq_grd_2.querySelectorAll('thead th[data-m-filterableId]');

		            for (var i = 0; i < thArray.length; i++) {
		              var aTh = thArray[i];
		              var filterableId = aTh.getAttribute('data-m-filterableid');
		              filterArr.push(filterableId);
		              filterThArr.push(aTh.id);

		              if (jq_grd_2[filterableId] == null) {
		                jq_grd_2[filterableId] = {};
		              }
		              jq_grd_2[filterableId]['filterableMap'] = {};
		            }

		            /*
		             * full loop area
		             */
		            for (var i = 0; i < list.length; i++) {
		              var row = list[i];
		              row["_system"]["realIndex"] = i;

		              for (var k = 0; k < filterArr.length; k++) {
		                var tdId = filterArr[k];
		                var tdValue = row[tdId];

		                jq_grd_2[tdId]['filterableMap'][tdValue] =
		                  (moca.$g.getNumber(jq_grd_2[tdId]['filterableMap'][tdValue]) + 1);

		                if (i === list.length - 1) {
		                  jq_grd_2[tdId]['filterableMap'] = moca.$g.sortObject(jq_grd_2[tdId]['filterableMap']);
		                  jq_grd_2[tdId]['countableMap'] = {};

		                  var m = jq_grd_2[tdId].filterableMap;
		                  var keys = Object.keys(m);

		                  for (var j = 0; j < keys.length; j++) {
		                    var key = keys[j];
		                    var val = (m != null) ? m[key] : "";
		                    var reKey = "(" + val + "건) " + key;

		                    jq_grd_2[tdId]['countableMap'][reKey] =
		                      key + " (" + moca.$g.comma(val) + "건)";
		                  }

		                  jq_grd_2[tdId]['countableMap'] =
		                    this.sortObjectNumString(jq_grd_2[tdId]['countableMap']);

		                  var keys2 = Object.keys(jq_grd_2[tdId]['countableMap']);
		                  for (var j = 0; j < keys2.length; j++) {
		                    var key2 = keys2[j];
		                    jq_grd_2[tdId]['countableMap'][key2] = (j + 1) + "." + key2;
		                  }

		                  jq_grd_2[tdId]['alphabeticalMap'] = jq_grd_2[tdId]['filterableMap'];
		                  jq_grd_2[tdId].filterType = 'alphabeticalMap';
		                }
		              }
		            }

		            for (var i = 0; i < filterArr.length; i++) {
		              var tdId2 = filterArr[i];
		              var thId = filterThArr[i];

		              var m2 = jq_grd_2[tdId2].filterableMap;
		              var keys3 = Object.keys(jq_grd_2[tdId2]['filterableMap']);

		              for (var j = 0; j < keys3.length; j++) {
		                var key3 = keys3[j];
		                var val3 = (m2 != null) ? m2[key3] : "";
		                jq_grd_2[tdId2]['filterableMap'][key3] =
		                  (j + 1) + "." + key3 + " (" + moca.$g.comma(val3) + "건)";
		              }

		              jq_grd_2.querySelectorAll('.itemTable[data-m-thid="' + CSS.escape(thId) + '"]').forEach(function (el) {
		                el.remove();
		              });

		              jq_grd_2.filter = null;
		            }

		            this._doFilterForSingle(_thisObj, event, grd);

		          } else if (result === '2') {
		            this.filterRemoveAll();
		            this.drawGrid(grd.ori_list);
		            this._doFilterForSingle(_thisObj, event, grd);
		          }
		        }
		      },
		      "멀티필터로적용",
		      "단일필터로적용",
		      "취소"
		    );
		  }
		}
	},
	
	/* 모든 필터 해제 — 인스턴스 기준(2026-07-16 정규화 — grd 첫인자·미사용 pageId/srcId 폐지) */
	filterRemoveAll (){
	    ['현재 그리드의 모든 필터를 제거합니다.']
	    var grd = this;
	    grd.appliedFilterMap = null;
	    grd.appliedFilterArr = null;
	    delete grd['filterMaxIdx'];
	    grd['filterIdx'] = {};
	    grd.filter = {};
	    var thead = grd.querySelector('thead');
	    var thArray = thead ? thead.querySelectorAll('th[data-m-filterableid]') : [];
	    for(var i=0; i < thArray.length; i++){
	        var aTh = thArray[i];
	        aTh.removeAttribute('data-m-filterapplied');   // 적용상태 마크 해제(아이콘 CSS 전환)
	        var hObj = document.getElementById(aTh.id);
	        var filterableId = aTh.getAttribute("data-m-filterableid");
	        if(hObj){
	            var _filterBtn = hObj.querySelector('.moca_grid_filter_btn');
	            if(_filterBtn) _filterBtn.classList.remove('multi');
	            var _iEl = hObj.querySelector('i');
	            if(_iEl) _iEl.textContent = '';
	        }
	        if(i == thArray.length-1){
	            grd.filterMaxIdx = null;
	        }
	    }
	},

	filterRemoveAllConfirm (_thisObj){
	    ['헤더 필터해제 버튼(i) 클릭 — 확인 후 이 그리드의 모든 필터 제거 + 원본목록 재드로잉']
	    moca.$g.stopEvent(event);
	    var _self = this;
	    moca.$g.confirm('이 그리드의 필터를 모두 해제하시겠습니까?', function(){
	        _self.filterRemoveAll();
	        if (_self.ori_list) _self.drawGrid(_self.ori_list);
	    });
	},

	_filterExpand (thisObj,_headerId,_tdId){
		// 코드의 가독성과 성능을 위해 자주 쓰는 요소는 변수로 먼저 선언합니다.
		const icon = thisObj.querySelector('i');
		const filterHeader = thisObj.closest('div.filterheader');
		const nextEl = filterHeader ? filterHeader.nextElementSibling : null;

		if (icon && nextEl) {
		    if (icon.classList.contains('fa-angle-double-down')) {
		        // 클래스 교체
		        icon.classList.remove('fa-angle-double-down');
		        icon.classList.add('fa-angle-double-up');
		        
		        // Grid 요소 찾기
		        const grd = this;
		        
		        if (grd) {
		            nextEl.style.display = 'block';
					thisObj.style.rotate = '180deg';
		        }
		    } else {
		        // 클래스 교체
		        icon.classList.remove('fa-angle-double-up');
		        icon.classList.add('fa-angle-double-down');
				nextEl.style.display = 'none';
				thisObj.style.rotate = '';
		    }
		}
	},

	
	_getSelectTagForSelectbox (_id){
	    ['_getSelectTagForSelectbox for grid cell'];
	    var selectTag = '<select name="sel_tree1" id="'+('sub_'+_id)+'" class="moca_select"  onchange="'+this.getAttribute('data-m-scopeid')+'.get(\''+_id+'\')._gridCell_selectChange(this)" onblur="'+this.getAttribute('data-m-scopeid')+'.get(\''+_id+'\')._closeSelect(this)" >';
	    return selectTag;
	},
	
	_closeSelect (_thisObj){
	    ['grid cell selectbox동적닫기'];
	    // setTimeout 일반 함수 콜백에서 this 가 window 로 풀려 원복(_getInputSelectTag)이 TypeError → catch 가 삼켜
	    // blur 시 select 가 그대로 남던 버그 수정 — 인스턴스를 지역변수로 캡처(2026-07-16)
	    var _grd = this;
	    setTimeout(function(){
	        try{
	            var selectbox_div = _thisObj.parentElement;
	            selectbox_div.innerHTML = _grd._getInputSelectTag(selectbox_div.getAttribute("data-m-selectedlabel"));
	        }catch(e){
	            //thisObj가 사라졌을때(change 가 먼저 input 으로 갈아끼운 경우) 무시
	        }
	    },200);
	},
	
	_gridCell_selectChange (_thisObj){
	    ['grid cell selectbox change!'];
	    var colid = _thisObj.closest('td').id;
	    var _tbody = _thisObj.closest('tbody');
	    var grd = _thisObj.closest('div[data-m-type="grid"');
	    var _thisTr = _thisObj.closest('tr');
	    var _onSelectChanged = grd.getAttribute("data-m-onselectchanged");
	    

	    var realRowIndex = grd.getAttribute("data-m-selectedrealrowindex");
	    //var rowIndex = grd.getAttribute("data-m-selectedrowindex");  
	    
	    var selectboxObj = _thisObj.parentElement;
	    var beforeCd = selectboxObj.getAttribute("data-m-cd");
	    var beforeNm = selectboxObj.getAttribute("data-m-nm"); 
	    var label = _thisObj.options[_thisObj.selectedIndex]?.text || '';
	    selectboxObj.setAttribute("data-m-cd",_thisObj.value);
	    selectboxObj.setAttribute("data-m-nm",label.replace(_thisObj.value,'').trim());
	    selectboxObj.setAttribute("data-m-selectedlabel",label);
	    
	    var selectbox_div = _thisObj.parentElement;
	    selectbox_div.innerHTML = this._getInputSelectTag(label);
	    this.setCellData(realRowIndex,colid,selectbox_div.getAttribute('data-m-cd'));
	    
	    if(_onSelectChanged && _onSelectChanged.trim() != '' ){
	        moca.$g.resolveFn(_onSelectChanged)(realRowIndex,colid,beforeCd,beforeNm,_thisObj.value,label);
	    }
	},

	/* ── combobox 셀 — 검색 필터형 콤보 (selectbox 셀과 데이터구조(grd[colId]={list,codeOpt,map}) 공유) ──
	   selectbox 셀이 네이티브 <select> 를 여는 자리에, 검색 input + 필터 <li> 목록을 연다.
	   드롭다운은 그리드 스크롤 컨테이너에 잘리지 않도록 position:fixed + 좌표계산으로 띄운다. */
	_openCombobox (_thisObj){
	    ['grid cell combobox 동적열기'];
	    var grd = _thisObj.closest('div[data-m-type="grid"]');
	    if (grd && grd._comp) grd = grd._comp;
	    var cellTd = _thisObj.closest('td');
	    var _displayFormat = cellTd.getAttribute("data-m-displayformat");
	    var colid = cellTd.id;

	    var _tbody = _thisObj.closest('tbody');
	    var _thisTr = _thisObj.closest('tr');
	    var rowIndex = [..._tbody.children].indexOf(_thisTr);
	    var _realIndex = -1;
	    var _startIndex = grd.getAttribute("data-m-yscrollidx");
	    if (_startIndex > -1) _realIndex = rowIndex + parseInt(_startIndex);
	    grd.setAttribute("data-m-selectedrealrowindex", _realIndex);

	    var selectbox_div = _thisObj.closest('.moca_selectbox');
	    var selectList = grd[colid];
	    if (selectList == null) return;
	    var list = grd._getCascadeCellList(colid, _realIndex);
	    var codeOpt = selectList.codeOpt || {};
	    var _metaInfo = codeOpt.metaInfo;
	    var _codeCd = this.codeCd, _codeNm = this.codeNm;
	    if (_metaInfo != null) { _codeCd = _metaInfo.codeCd; _codeNm = _metaInfo.codeNm; }
	    var thiscd = selectbox_div.getAttribute("data-m-cd");
	    var _req = (cellTd.getAttribute("data-m-required") == "true") ? "req" : "";
	    var _sid = grd.getAttribute('data-m-scopeid');
	    var _gid = grd.id;

	    var _mkLabel = function (_cd, _nm) {
	        return (_displayFormat != null && _displayFormat != 'null' && _cd != '')
	            ? _displayFormat.replace('[value]', _cd).replace('[label]', _nm) : _nm;
	    };
	    var _lis = '';
	    if (codeOpt.allOption != null) {
	        var _acd = codeOpt.allOption.value, _anm = codeOpt.allOption.label;
	        _lis += '<li data-m-value="' + _acd + '"' + (thiscd == _acd ? ' class="on"' : '') + '>' + _mkLabel(_acd, _anm) + '</li>';
	    }
	    for (var i = 0; i < list.length; i++) {
	        var _cd = list[i][_codeCd], _nm = list[i][_codeNm];
	        _lis += '<li data-m-value="' + _cd + '"' + (thiscd == _cd ? ' class="on"' : '') + '>' + _mkLabel(_cd, _nm) + '</li>';
	    }
	    // 폼 combobox 컴포넌트와 동일 구조(.filterheader + .btn_cmb + .searchCmbTable). 목록은 fixed 로 띄워 셀 클리핑 회피
	    selectbox_div.innerHTML = ''
	      + '<div class="filterheader ' + _req + '">'
	      +   '<input type="text" class="moca_input" value="" placeholder="검색어를 입력하세요"'
	      +          ' onkeyup="' + _sid + '.get(\'' + _gid + '\')._comboboxCellFilter(this)"'
	      +          ' onblur="'  + _sid + '.get(\'' + _gid + '\')._comboboxCellBlur(this)">'
	      +   '<button type="button" class="btn_cmb"></button>'
	      + '</div>'
	      + '<div class="searchCmbTable"><ul onclick="' + _sid + '.get(\'' + _gid + '\')._comboboxCellSelect(this)">' + _lis + '</ul></div>';

	    // 스크롤 컨테이너 클리핑 방지 — 셀 위치 기준 fixed 좌표
	    var _r = selectbox_div.getBoundingClientRect();
	    var _tbl = selectbox_div.querySelector('.searchCmbTable');
	    if (_tbl) { _tbl.style.left = _r.left + 'px'; _tbl.style.top = (_r.bottom + 2) + 'px'; _tbl.style.minWidth = _r.width + 'px'; }
	    var _ipt = selectbox_div.querySelector('.filterheader input');
	    if (_ipt) _ipt.focus();
	},

	/* combobox 셀 — 입력값으로 <li> 표시 필터(부분일치) */
	_comboboxCellFilter (_thisObj){
	    var selectbox_div = _thisObj.closest('.moca_selectbox');
	    if (selectbox_div == null) return;
	    var lis = selectbox_div.querySelectorAll('.searchCmbTable li');
	    var v = _thisObj.value;
	    for (var i = 0; i < lis.length; i++) {
	        lis[i].style.display = (v === '' || lis[i].textContent.indexOf(v) > -1) ? '' : 'none';
	    }
	},

	/* combobox 셀 — <li> 선택 확정(모델 반영 + 표시 input 복원 + onselectchanged 콜백). this=그리드 인스턴스 */
	_comboboxCellSelect (_thisObj){
	    var li = event.target;
	    if (li.tagName !== 'LI') return;
	    var grd = _thisObj.closest('div[data-m-type="grid"]');
	    if (grd && grd._comp) grd = grd._comp;
	    var selectbox_div = _thisObj.closest('.moca_selectbox');
	    var colid = selectbox_div.closest('td').id;
	    var realRowIndex = grd.getAttribute("data-m-selectedrealrowindex");
	    var _onSelectChanged = grd.getAttribute("data-m-onselectchanged");
	    var beforeCd = selectbox_div.getAttribute("data-m-cd");
	    var beforeNm = selectbox_div.getAttribute("data-m-nm");
	    var v = li.getAttribute('data-m-value');
	    var label = li.textContent;
	    selectbox_div.setAttribute("data-m-cd", v);
	    selectbox_div.setAttribute("data-m-nm", label.replace(v, '').trim());
	    selectbox_div.setAttribute("data-m-selectedlabel", label);
	    selectbox_div.innerHTML = grd._getInputComboboxTag(label);
	    grd.setCellData(realRowIndex, colid, v);
	    if (_onSelectChanged && _onSelectChanged.trim() != '') {
	        moca.$g.resolveFn(_onSelectChanged)(realRowIndex, colid, beforeCd, beforeNm, v, label);
	    }
	},

	/* combobox 셀 — 입력칸 blur 시 접힘 표시로 복원(_closeSelect 대응).
	   li 클릭 선택이 이미 접힘상태로 갈아끼운 경우엔 열림 마커(.searchCmbTable)가 없으므로 skip. this=그리드 인스턴스 */
	_comboboxCellBlur (_thisObj){
	    var _grd = this;
	    setTimeout(function(){
	        try{
	            var selectbox_div = _thisObj.closest('.moca_selectbox');
	            if (selectbox_div && selectbox_div.querySelector('.searchCmbTable')) {
	                selectbox_div.innerHTML = _grd._getInputComboboxTag(selectbox_div.getAttribute("data-m-selectedlabel"));
	            }
	        }catch(e){ /* 셀이 사라졌으면 무시 */ }
	    }, 200);
	},

    _chkAll(el) {
		/** 내부: 헤더 전체선택 체크박스 처리 */
        var val  = el.checked ? 'Y' : 'N';
        for (var i = 0; i < this.list.length; i++) {
            this.setCellData(i, 'CHK', val);
        }
    },

	_row_add (_thisObj){
	    ['행추가']
	    // 툴바 [행추가] 버튼 → 공개 addRow() 로 위임(트리/일반 분기·선택 팝업은 addRow 가 처리)
	    /* data-m-onbeforeaddrow — false 를 돌려주면 추가하지 않는다(2026-09-28, SAM1012).
	       마스터-디테일에서 마스터가 저장 전(신규)이면 디테일 행을 못 붙이게 막는 자리다 — 종전엔 툴바 [+] 를
	       화면이 가로챌 길이 없어, 저장하면 FK 오류가 나는 행을 그대로 만들 수 있었다.
	       화면이 부르는 addRow() 는 거치지 않는다 — 화면은 부르기 전에 스스로 판단한다 */
	    if (this.getAttribute('data-m-masterlocked') === 'true') return;   // 편집 가드 디테일 잠금(마스터가 저장 전) — 버튼이 잠겨 있어도 키보드·스크립트 클릭을 한 번 더 막는다
	    var _before = this.getAttribute('data-m-onbeforeaddrow');
	    if (_before && _before.trim() !== '') {
	        var _fn = moca.$g.resolveFn(_before);
	        if (_fn && _fn(this) === false) return;
	    }
	    /* data-m-addrowpos="below" — 고른 행이 있으면 그 바로 아래, 없으면 맨 위에 새 행(2026-10-23 컷드라마 대사 입력 「선택행이 있으면 그 행 아래로, 선택 없으면 맨 위로」).
	       순서가 뜻을 갖는 목록(대본 줄·단계 목록)에서 쓴다. 트리 그리드는 기존 자리 규칙(addRow)을 따른다 */
	    if (this.getAttribute('data-m-addrowpos') === 'below' && this.getAttribute('data-m-usetree') !== 'true') {
	        var _sel = this.getAttribute('data-m-selectedrealrowindex');
	        var _ok = _sel != null && String(_sel).trim() !== '' && this.list && this.list[_sel] != null;
	        return this.addRow(_ok ? Number(_sel) + 1 : 0, {});
	    }
	    return this.addRow();
	},
	
	_row_del (_thisObj){
	    ['행삭제']
	    var g = this;
	    var toolbar_delrow_imd = moca.$g.getAttrObj(g, moca.$g.getDevice() == 'pc' ? 'data-m-toolbarbtnpc' : 'data-m-toolbarbtnmobile').delrowimd;
	    var selectedRealRowIndex = g.getAttribute("data-m-selectedrealrowindex");
	    // 선택행 없음(행 삭제 직후·빈 그리드) — 삭제 대상이 없으므로 무시
	    if (selectedRealRowIndex == null || String(selectedRealRowIndex).trim() === ''
	        || g.list == null || g.list[selectedRealRowIndex] == null) return;
	    var status = g.list[selectedRealRowIndex]["_system"]['status'];
	    if(status == 'C' || toolbar_delrow_imd == 'true'){
	        this.removeRow(selectedRealRowIndex);
	    }else if(status == 'D'){    
	        this.setCellData(selectedRealRowIndex,'status','');       
	    }else{
	        this.setCellData(selectedRealRowIndex,'status','D');
	    }
	},
	
	/* 행 삭제(신규 'C' 행 제거 등) — 인스턴스 기준(2026-07-16 정규화 — grd 첫인자 폐지) */
	removeRow (_rowIndex){
	    ['grid removeRow']
	    var _grd = this;
	    var _removedRow = _grd.list[_rowIndex];
	    // 제거되는 행을 변경행 Set 에서도 제거 — 'C' 행 취소 등에서 잔존 참조가 수집되지 않도록
	    if (_grd._dirtyRows) _grd._dirtyRows.delete(_removedRow);
	    _grd.list.splice(_rowIndex,1);
	    // 신규행(C) 삭제 시 ori_list에서도 제거 — 인덱스 불일치로 _rowEqualsOri 오류 방지
	    if (_removedRow && _removedRow._system && _removedRow._system.status === 'C' && _grd.ori_list) {
	        _grd.ori_list.splice(_rowIndex,1);
	    }
	    // 삭제 후에는 항상 선택 없음 상태로 통일 — moca:rowclear 로 refgrid 폼도 함께 비움(후속 선택은 화면 몫)
	    _grd.setAttribute("data-m-selectedrealrowindex","");
	    _grd._dispatchRowClear();
	    //새로그려야함. 데이터 정합성을 위해
	    this._grid_redraw(_grd);
	},
	
	_removeCol (tdArr) {
	    for(var i=(tdArr.length-1);i > -1; i--){
	        var aTd = tdArr[i];
	        var name = aTd.getAttribute("data-m-name");
	        if(name == '선택' || name == '상태'){
				let _arr = [...tdArr];
	            _arr.splice(i, 1);
	        }
	    }
	},

	getSelectedRowIndex () {
	    return this.getAttribute("data-m-selectedrealrowindex");
	},
	
	/* ───── 툴바 접기 — 목록·페이징만 감추고 툴바는 남긴다 ─────
	   toolbarBtnPc/Mobile 의 fold 버튼이 이 메서드를 부른다. **버튼은 그려지는데 메서드가
	   없어 누르면 오류가 났다** — 구현이 Form 쪽에만 있었다(2026-09-01 발견).
	   툴바를 남기는 이유는 거기에 다시 펼칠 버튼이 있기 때문이다.
	   class 'fold' 와 버튼 아이콘 토글은 Form 과 같은 계약이라, 화면이 두 컴포넌트를 같게 다룬다.
	   접힌 그리드가 레이아웃 칸을 계속 차지하지 않도록 CSS 가 .fold 칸을 내용높이로 줄인다
	   (moca.css — .moca_layout > .moca_layout_pane[data-m-type="grid"].fold). */
	_foldGrid (_btn) {
		var _el = this.el || this;
		var _folded = _el.classList.toggle('fold');
		['.moca_grid_list', '.moca_grid_paging'].forEach(function (pSel) {
			var _n = _el.querySelector(pSel);
			if (_n) _n.style.display = _folded ? 'none' : '';
		});
		if (_btn) {
			_btn.classList.toggle('grid_fold',   !_folded);
			_btn.classList.toggle('grid_unfold',  _folded);
			_btn.title = _folded ? '그리드 펼치기' : '그리드 접기';
		}
		var _onFold = _el.getAttribute('data-m-onfoldclick');
		if (_onFold && _onFold.trim() !== '') {
			try { moca.$g.resolveFn(_onFold)(_btn, _el); } catch (e) {}
		}
	},

	getSelectedRowJSON () {
	    let selectedIdx = this.getAttribute("data-m-selectedrealrowindex");
		return this["list"][selectedIdx];
	},

	/* ───── 툴바 버튼 접근 메서드 — querySelector 없이 그리드 내 컴포넌트 접근 ───── */

	/** 툴바 버튼 엘리먼트 반환
	 *  @param {string} name - 버튼명 (detail/exup/exdn/addrow/delrow/nextbtn/full/col_showhide)
	 *  @returns {HTMLElement|null} 버튼 엘리먼트, 없으면 null
	 *  @example g.getBtn('addrow').click() */
	getBtn (name) {
		var id = this.id + '_btn_' + name;
		return this.querySelector('#' + id);
	},

	/** 툴바 버튼 클릭
	 *  @param {string} name - 버튼명 (detail/exup/exdn/addrow/delrow/nextbtn/full/col_showhide)
	 *  @example g.clickBtn('addrow') */
	clickBtn (name) {
		var btn = this.getBtn(name);
		if (btn) btn.click();
	},

	/* ═══ 모바일 그리드 도구 모달 (2026-09-08) ═══════════════════════════════════════
	   좁은 화면에서 툴바의 조작부(toolbarspan/input/selectbox/radio/btn)와 버튼들을 화면 가운데 모달로 펼친다.
	   ★ 복제하지 않고 **원본 노드를 옮긴다** — 복제하면 id·이벤트·현재값이 갈라져
	     화면이 $p.get('tlbar_ipt').getValue() 로 읽는 값이 모달 것과 달라진다(조용한 오동작).
	     닫을 때 기록해 둔 자리(부모·다음형제)로 그대로 되돌린다. */
	_toolsOpen (_btn) {
		var _self = this, _el = this.el;
		if (_el._toolsPop) return;
		var _tb = _el.querySelector('.moca_grid_toolbar');
		if (!_tb) return;

		var _moved = [];
		var _take = function (pNode, pInto, pWithLabel) {
			_moved.push({ node: pNode, parent: pNode.parentNode, next: pNode.nextSibling });
			if (pWithLabel) {
				var _wrap = document.createElement('span');
				_wrap.className = 'mgt_item';
				_wrap.appendChild(pNode);
				var _lb = document.createElement('span');
				_lb.className = 'mgt_item_label';
				_lb.textContent = pNode.getAttribute('title') || '';
				_wrap.appendChild(_lb);
				pInto.appendChild(_wrap);
			} else {
				pInto.appendChild(pNode);
			}
		};

		var _ov = document.createElement('div');
		_ov.className = 'moca_grid_tools_overlay';
		_ov.innerHTML = '<div class="moca_grid_tools" role="dialog" aria-modal="true" aria-label="그리드 도구">'
		              +   '<div class="mgt_head"><span class="mgt_title"></span>'
		              +     '<button type="button" class="mgt_close" title="닫기" aria-label="닫기">✕</button></div>'
		              /* ★ 버튼 묶음에 moca_grid_toolbar 클래스를 함께 준다 — 툴바 버튼의 **테마 처리(다크/라이트/고대비의
			                     배경·테두리·아이콘 filter)를 그대로 물려받기 위해서**다. 규칙을 모달용으로 복제하면
			                     테마가 늘거나 바뀔 때 조용히 갈라진다. 툴바의 레이아웃 값(flex·38px·배경)은 .mgt_btns 가 덮는다. */
		              +   '<div class="mgt_body"><div class="mgt_controls"></div><div class="mgt_btns moca_grid_toolbar"></div></div>'
		              + '</div>';
		document.body.appendChild(_ov);
		_el._toolsPop = _ov;

		var _title = _el.querySelector('.moca_grid_toolbar .grid_title');
		_ov.querySelector('.mgt_title').textContent = (_title ? _title.textContent.trim() : '') || '그리드 도구';

		var _ctl = _ov.querySelector('.mgt_controls'), _bts = _ov.querySelector('.mgt_btns');
		_tb.querySelectorAll(':scope > .lta > .grid_label_span, :scope > .lta > .grid_btn').forEach(function (n) { _take(n, _ctl, false); });
		_tb.querySelectorAll(':scope > .rta > .button').forEach(function (n) { if (n !== _btn) _take(n, _bts, true); });
		_ov._moved = _moved;                                   // 닫을 때 되돌릴 자리 기록(_toolsClose 가 읽는다)
		if (!_ctl.children.length) _ctl.remove();
		if (!_bts.children.length) _bts.remove();

		/* 버튼을 누르면 그 동작이 실행되고 모달은 닫힌다(전체화면·접기·엑셀 등 화면을 바꾸는 것들이라
		   열어 둘 이유가 없다). 입력·콤보·라디오 같은 조작부는 값을 여러 번 만지므로 열어 둔다. */
		_ov._onClick = function (e) {
			if (e.target.closest('.mgt_close')) { _self._toolsClose(); return; }
			if (e.target === _ov) { _self._toolsClose(); return; }                 // 바깥 클릭
			if (e.target.closest('.mgt_btns .button')) setTimeout(function () { _self._toolsClose(); }, 0);
		};
		_ov.addEventListener('click', _ov._onClick);
		_ov._onKey = function (e) { if (e.key === 'Escape') _self._toolsClose(); };
		document.addEventListener('keydown', _ov._onKey);
	},

	_toolsClose () {
		var _el = this.el, _ov = _el._toolsPop;
		if (!_ov) return;
		/* 되돌리기 — 기록한 자리(부모·다음형제)로. 래퍼(.mgt_item)는 노드를 꺼내면 같이 사라진다.
		   ★ **역순**으로 되돌린다 — 정순이면 각 노드의 '다음 형제'가 아직 모달에 있어 기준점이 없고,
		     전부 appendChild 로 밀려 **버튼 순서가 뒤바뀐다**(실측: 접기·도구가 맨 앞으로 왔다).
		     역순이면 뒤엣것부터 제자리에 들어가 앞엣것의 기준점이 항상 준비돼 있다. */
		var _mv = _ov._moved || [];
		for (var i = _mv.length - 1; i >= 0; i--) {
			var m = _mv[i];
			if (m.next && m.next.parentNode === m.parent) m.parent.insertBefore(m.node, m.next);
			else m.parent.appendChild(m.node);
		}
		document.removeEventListener('keydown', _ov._onKey);
		_ov.remove();
		_el._toolsPop = null;
	},

	_grid_redraw (_grd){
	    ['_grid_redraw']
	    this._sFunction(_grd.querySelector('.moca_scrollY_type1'));
	},

	/* ★ 칸 높이가 바뀌면 보이는 행 수를 다시 계산한다 (2026-09-08 지시: "접고 펴기는 좁은 공간 활용이 목적 —
	   그리드는 늘어나야 한다"). 창 크기(행 개수)는 _genTbody 가 **그릴 때의 본문 높이**로 정하므로,
	   형제 칸을 접어 이 그리드가 커져도 렌더된 행 수는 옛 높이 그대로다 — 아래가 빈 채로 남는다(실측 3행).
	   scroll·resize 이벤트로는 잡히지 않는다(내 크기만 바뀌고 스크롤도 창도 그대로다) → ResizeObserver.
	   ⚠ 재렌더는 rAF 로 한 번만 묶는다 — 관찰 콜백 안에서 DOM 을 고치면 관찰이 다시 불려 루프가 된다. */
	_observeResize () {
	    if (this._ro || !window.ResizeObserver) return;
	    var _self = this, _el = this.el, _lastH = 0;
	    this._ro = new ResizeObserver(function () {
	        var _body = _el.querySelector('.moca_grid_body');
	        var _h = _body ? _body.clientHeight : 0;
	        if (!_h || Math.abs(_h - _lastH) < 2) return;      // 서브픽셀 흔들림은 무시
	        _lastH = _h;
	        if (_self._roRaf) return;
	        _self._roRaf = requestAnimationFrame(function () {
	            _self._roRaf = null;
	            /* 데이터는 **컴포넌트**가 들고 있다(_grd.list = this.list) — 엘리먼트의 list 를 보면
	               항상 0 이라 재렌더가 조용히 건너뛰어진다(2026-09-08 실측: 10,000건인데 el.list 는 0). */
	            var _rows = (_self.list && _self.list.length) || (_el.list && _el.list.length) || 0;
	            if (!_el.isConnected || !_rows) return;
	            _self._grid_redraw(_el);
	        });
	    });
	    this._ro.observe(_el);
	},
	
	_detailview (_thisObj) {
	    /* 기본은 3단(2026-08-29 지시 — 한 화면에 더 많은 항목). 모바일은 폭이 좁아 3단 버튼이 없으므로 1단.
	       ★ 미선택 가드를 여기서 먼저 — _detailView3 은 1단과 달리 자체 가드가 없어 미선택 시 조용히 터진다. */
	    var _sel = this.getAttribute('data-m-selectedrealrowindex');
	    if (_sel == null || String(_sel).trim() === '') { moca.$g.alert("상세보기할 행을 선택하세요!"); return; }
	    var _grid = this;
	    if (moca.$g.getDevice() == 'mobile') {
	        this._detailView1(_thisObj);
	        _grid.querySelector('.button.colTh1')?.classList.add('on');
	    } else {
	        this._detailView3(_thisObj);
	        _grid.querySelector('.button.colTh3')?.classList.add('on');
	    }
	},
	
	doSort (thisObj) {
	    var p;
	    var o;
	    var h;
	    if(thisObj != null && thisObj.type != 'dblclick'){
	        p = thisObj;
	        o = thisObj;
	        h = thisObj.closest('th');
	    }else{
	        p = this;
	        o = p.querySelector('.moca_grid_sort_btn');
	        h = p;
	    }
	    moca.$g.stopEvent(event);
	    var grdObj = this;
	    
	    var colArray = grdObj.querySelectorAll('.moca_grid_body colgroup col');
	    
	    var thArray = grdObj.querySelectorAll('thead th[id]');
	    var _thMap = {};
	    for(var i=0; i < thArray.length; i++){
	        var thObj = thArray[i];
	        _thMap[thObj.id] = thObj;
	    }
	    var _idx = 0;
	    for(var i=0; i < colArray.length; i++){
	        var aCol = colArray[i];
	        var aTh = _thMap[aCol.getAttribute("data-m-thid")];
	        if(aTh == null){
	            aTh = thArray[i];
	        }
	        var _id = aTh.id;
	        if(_id == h.id){
	            _idx = i;
	            break;
	        }
	    }
	    
	    var ks = Object.keys(grdObj.cellInfo);
	    var colid = ks[_idx];
	    
	    
	    var dataArray = grdObj.list;
	    var _grdId = grdObj.id;
	    var returnArray;
	    if(o.classList.contains('sort_none')){
	        //원본에서 sort시작시점! 서 원본상태를 clone을 떠둠!
	        //grdo.sort_ori_list = dataArray.clone();
	        grdObj.sort_ori_list = dataArray;
	    }

	    if(o.classList.contains('sort_none')){
	        //오름차순 다 나 가
	        returnArray = this._arrayOrderFnc(dataArray,[colid], ["asc"]);
	        grdObj.list = returnArray;
	        
	        this._drawGrid_inside(_grdId, returnArray);
	        o.classList.remove("sort_none");
	        o.classList.add("sort_asc");                 
	    }else if(o.classList.contains('sort_asc')){
	        //내림차순 가 나 다
	        returnArray = this._arrayOrderFnc(dataArray,[colid], ["desc"]);
	        grdObj.list = returnArray;
	        this._drawGrid_inside(_grdId, returnArray);
	        o.classList.remove("sort_asc");
	        o.classList.add("sort_desc");
	    }else if(o.classList.contains('sort_desc')){
	        //원래대로
	        returnArray = grdObj.sort_ori_list;
	        grdObj.list = returnArray;
	        this._drawGrid_inside(_grdId, returnArray);    
	        o.classList.remove("sort_desc");
	        o.classList.add("sort_none");                    
	    }
	    this.redrawGrid();//스크롤포시션 유지되면서 sort됨
	    return false;       
	},

	_filterSort (thisObj,_headerId,_tdId) {
	    ['건수순으로 소트']
	    var grd = this;
	    var cm = grd[_tdId]['countableMap'];
	    grd[_tdId]['filterableMap'] = cm;
	    grd[_tdId].filterType = 'countableMap';
		this._filterClose();
	    document.querySelector('.itemTable').remove();
	    this.doFilter(_headerId);
	},
	
	_filterAlpha (thisObj,_headerId,_tdId) {
	    ['알파벳순으로 소트']
	    var grd = this;
	    var am = grd[_tdId]['alphabeticalMap'];
	    grd[_tdId]['filterableMap'] = am;
	    grd[_tdId].filterType = 'alphabeticalMap';
	    this._filterClose();
	    document.querySelector('.itemTable').remove();
	    this.doFilter(_headerId);
	},
	
	_filterApply (thisObj,_headerId,_tdId) {
	    ['멀티소트구현']
	    var grd = this;
	    if(grd.appliedFilterArr  == null){
	        grd.appliedFilterArr = [];
	    }
	    if(grd.appliedFilterMap  == null){
	        grd.appliedFilterMap = {}; 
	    }
	    if(grd['filterFull']  == null){
	        grd['filterFull'] = {}; 
	    }   

	    grd['filter'][_headerId] = [...thisObj.closest('div.filterheader').nextElementSibling.querySelectorAll('li:not([style*="display: none"]) input[type=checkbox]:checked')].map(el => el.value).join(', ');
	    grd['filterFull'][_headerId] = [...thisObj.closest('div.filterheader').nextElementSibling.querySelectorAll('li input[type=checkbox]')].map(el => el.value).join(', ');

	    /* 전체선택 상태로 [적용] = 이 컬럼 필터 해제로 취급.
	       판정: "적용된 선택값 집합 == 전체 고유값 집합" (둘 다 DOM 순서로 결합한 문자열이라 단순 비교 가능.
	       팝업 내 검색으로 li 가 숨어도 filterFull 은 전체를 수집하므로 오판하지 않는다).
	       해제하지 않고 맵에 남기면 결과는 전체목록인데 아이콘만 "적용됨"으로 남는 어긋남이 생긴다. */
	    if (grd['filter'][_headerId] === grd['filterFull'][_headerId]) {
	        delete grd['filter'][_headerId];                 // 팝업 재생성 시 전체 체크 상태로
	        if (grd.appliedFilterMap[_headerId] != null) {
	            delete grd.appliedFilterMap[_headerId];
	            var _ai = grd.appliedFilterArr.indexOf(_headerId);
	            if (_ai > -1) grd.appliedFilterArr.splice(_ai, 1);
	        }
	        grd['filterIdx'] = {};
	        // 남은 필터 체인을 원본에서 순서대로 재적용
	        var _reList = grd.ori_list;
	        for (var _ri = 0; _ri < grd.appliedFilterArr.length; _ri++) {
	            var _rm = grd.appliedFilterMap[grd.appliedFilterArr[_ri]];
	            _reList = this._getFilteredListForFilter(_reList, _rm.tdId, _rm.checkedString);
	        }
	        grd.list = _reList;
	        grd['filterMaxIdx'] = grd.appliedFilterArr.length
	            ? grd.appliedFilterMap[grd.appliedFilterArr[grd.appliedFilterArr.length - 1]].idx : null;
	        this._setFilterAppliedMark(_headerId, false);
	        grd.list = this._applyCalc(grd.list);   // 소계/합계는 필터 결과 기준으로 재계산(§49)
	        this.redrawGrid();
	        var _dataCnt0 = grd.list.length - (grd._aggCnt || 0);
	        if(_dataCnt0 != grd.ori_list.length){
	            var cnt = '<b class="txt_red">'+moca.$g.comma(_dataCnt0)+'</b>'+'/'+moca.$g.comma(grd.ori_list.length);
	            this.setTotalCnt(cnt);
	        }else{
	            this.setTotalCnt(grd.ori_list.length);
	        }
	        return;
	    }

	    var loopLeng = 0;
	    if(grd.appliedFilterMap[_headerId] == null){
	        loopLeng = grd.appliedFilterArr.length;
	    }else{
	        loopLeng = grd.appliedFilterArr.length-1;//이미선택된 마지막 필터를 수정할때
	    }
	    for(var i=0; i < loopLeng; i++){
	        var hId = grd.appliedFilterArr[i];
	        var map = grd.appliedFilterMap[hId];
	        grd.list = this._getFilteredListForFilter(grd.ori_list,map.tdId,map.checkedString);
	    }
	    
	    var applyNumber = 1;
	    var __list;
	    if(grd.appliedFilterMap[_headerId] == null){
	        grd.appliedFilterArr.push(_headerId);
	    }
	    if(grd['filterMaxIdx'] != null){
	        if(grd['filterIdx'][_headerId] == null){
	            applyNumber = ++grd['filterMaxIdx'];
	        }else{
	            applyNumber = grd['filterMaxIdx'];
	        }
	        if(applyNumber == 1){
	            __list = grd.ori_list;
	        }else{
	            //__list = grd.list;//멀티필터시필요
	            __list = grd.ori_list;
	        }
	    }else{
	        __list = grd.ori_list;
	    }
	    grd.list = this._getFilteredListForFilter(__list,_tdId,grd['filter'][_headerId]);
	    grd.appliedFilterMap[_headerId] = {'idx':applyNumber,'checkedString':grd['filter'][_headerId],'tdId':_tdId,'allCheckedString':grd['filterFull'][_headerId]};
	    grd['filterMaxIdx'] = grd.appliedFilterMap[_headerId].idx;
	    grd['filterIdx'] = {};
	    grd['filterIdx'][_headerId] = grd.appliedFilterMap[_headerId].idx;
	    
	    /*
	    var hObj = $('#'+_headerId);
	    hObj.find('.moca_grid_filter_btn').addClass('multi');
	    hObj.find('i').text(grd.appliedFilterMap[_headerId].idx);
	    *///멀티필터시필요
	    this._setFilterAppliedMark(_headerId, true);
	    grd.list = this._applyCalc(grd.list);   // 소계/합계는 필터 결과 기준으로 재계산(§49)
	    this.redrawGrid();
	    var _dataCnt1 = grd.list.length - (grd._aggCnt || 0);
	    if(_dataCnt1 != grd.ori_list.length){
	        var cnt = '<b class="txt_red">'+moca.$g.comma(_dataCnt1)+'</b>'+'/'+moca.$g.comma(grd.ori_list.length);
	        this.setTotalCnt(cnt);
	    }else{
	        var cnt = grd.ori_list.length;
	        this.setTotalCnt(cnt);
	    }
	},
	
	_setFilterAppliedMark (_headerId,_applied){
	    ['필터 적용상태를 헤더 th 속성(data-m-filterapplied="true")으로 라이브 반영 — CSS 가 아이콘(icon_filter_on)을 전환. 화면은 읽기/CSS 셀렉터 용도로만 사용']
	    var _th = this.querySelector('thead th[id="' + _headerId + '"]');
	    if (!_th) return;
	    if (_applied) _th.setAttribute('data-m-filterapplied', 'true');
	    else _th.removeAttribute('data-m-filterapplied');
	},

	_getFilteredListForFilter (_list,key,_val){
	    ['응답객체를 리턴타입에 맞게 변환']
	    // [성능튜닝] 기존: 매 행마다 _val(콤마결합 문자열) 전체를 substring 검색 → O(n*m) + 부분일치 오탐
	    //            개선: 선택값을 Set으로 1회 구성 후 O(1) 정확일치 조회 → 전체 O(n)
	    //  - _val 은 "값1, 값2" 형태(', ' 결합)이므로 split 후 trim 하여 토큰화한다.
	    //  - 행 값과 필터 토큰의 타입을 String 으로 맞춰 비교(기존 indexOf 의 문자열 강제변환 동작 보존).
	    var valSet = new Set(_val.split(',').map(function(s){ return s.trim(); }));
	    return _list.filter(function(jsonObj){
	        return valSet.has(String(jsonObj[key]));
	    });
	},
	
	/* 현재 list 재렌더(스크롤 위치 유지) — 인스턴스 기준(2026-07-16 정규화 — grd 첫인자 폐지.
	   구 null-인자 분기는 셀렉터 문자열을 배열처럼 도는 죽은 코드라 함께 제거) */
	redrawGrid (){
	    (document.querySelector('.itemTable'))?.remove()||"";//필터창 열린게 있으면 닫기
	    var yscrollObj = this.querySelector('.moca_scrollY_type1');
	    if (yscrollObj) this._sFunction(yscrollObj);
	},
	
	_arrayOrderFnc (dataArray, orderArray, type){
	    let returnArray = [];

	    let orderArraySize = 0;
	    let orderArraySizeMax = orderArray.length;
	    
	    let subOrderCallBoolean = false;
	    
	    //1차 정렬
	    returnArray = this._orderFnc(dataArray, orderArray[0], type[0]);
	        
	    
	    //동일한 값이 있고 기준 컬럼 배열이 2개 이상일때 실행
	    //중복 데이터 정렬용 배열 생성 sameDataArray
	    //if(subOrderCallBoolean && orderArraySizeMax >= 2){
	    if(orderArraySizeMax >= 2){
	        //2차 정렬
	        this._subOrderFnc(returnArray, orderArray, type);
	        
	    }
	    
	    return returnArray;
	},

	_orderFnc (dataArray, orderStr, type){
	    // [성능튜닝] 기존 삽입정렬 O(n^2) → 네이티브 안정정렬 O(n log n) 로 교체.
	    //  - 원본 배열을 변형하지 않도록 얕은복사(slice) 후 정렬한다 (sort_ori_list 보존).
	    //  - 비교는 기존과 동일하게 '>' 연산자 의미를 그대로 사용하여 정렬결과를 보존한다.
	    //  - desc 는 기존 로직대로 '오름차순 정렬 후 reverse' 하여 동률 순서까지 동일하게 유지한다.
	    let returnArray = dataArray.slice();

	    returnArray.sort(function(a, b){
	        let av = a[orderStr];
	        let bv = b[orderStr];

	        if (av === undefined) av = null;
	        if (bv === undefined) bv = null;

	        if (av > bv) return 1;
	        if (bv > av) return -1;
	        return 0;
	    });

	    if(type == "desc"){
	        returnArray.reverse();
	    }

	    return returnArray;
	},

	_subOrderFnc (returnArray, orderArray, type){
	    
	    for(let orderIndex = 1 ; orderIndex < orderArray.length ; orderIndex++){
	        
	        let sameDataArray = [];
	        let tempDataArray = [];
	        let samDataStrArray  = [];  //정렬기준별 동일 데이터 임시저장용 배열
	        
	        for(let n =0;n < returnArray.length -1 ; n ++){
	            
	            let checkBoolean = false;
	            let nowStrArray = [];
	            let nextStrArray = [];
	            
	            for(let checkIndex =0 ; checkIndex < orderIndex; checkIndex++){
	                nowStrArray.push(returnArray[n][orderArray[checkIndex]]);
	                nextStrArray.push(returnArray[n+1][orderArray[checkIndex]]);
	            }
	            
	            //기준컬럼 값이 같은 데이터만 확인
	            for(let n1=0 ; n1 < nowStrArray.length; n1++){
	                if(nowStrArray[n1] == nextStrArray[n1]){
	                    checkBoolean = true;
	                }else{
	                    checkBoolean = false;
	                    break;
	                }
	            }
	            //마지막 기준 컬럼 값이 같은지 체크
	            if(checkBoolean && nowStrArray[nowStrArray.length - 1] == nextStrArray[nextStrArray.length - 1]){
	                samDataStrArray = nowStrArray;
	                
	                tempDataArray.push(returnArray[n]);
	            }else{
	                if(samDataStrArray.length > 0){
	                    tempDataArray.push(returnArray[n]);
	                    
	                    let tempMap = {
	                            matchData : samDataStrArray,
	                            data : tempDataArray
	                    } 
	                    
	                    sameDataArray.push(tempMap);
	                    
	                    samDataStrArray = [];
	                    tempDataArray = [];
	                }
	    
	            }
	            
	            if(returnArray.length - 2 == n && tempDataArray.length > 0){
	                tempDataArray.push(returnArray[n+1]);
	                
	                let tempMap = {
	                        matchData : samDataStrArray,
	                        data : tempDataArray
	                } 
	                
	                sameDataArray.push(tempMap);
	            }
	        
	        }
	        
	        //재정렬할 데이터가 있으면 해당 배열 개수만큼 재정렬후 입력
	    
	        sameDataArray.forEach((item3, index3) => {
	            let matchDataArray = sameDataArray[index3].matchData;
	            let tempArray = this._orderFnc(sameDataArray[index3].data, orderArray[orderIndex], type[orderIndex]);
	            let checkBoolean = false;
	            
	            for(let n =0 ; n < returnArray.length ;n++){
	                let nowDataArray = [];

	                //현재 orderIndex 만큼 돌며 해당 컬럼에 매칭되는 데이터 저장
	                for(let subOrderIndex =0 ; subOrderIndex <= orderIndex; subOrderIndex++){
	                    nowDataArray.push(returnArray[n][orderArray[subOrderIndex]]);                
	                }
	                
	                //기준컬럼 값이 같은 데이터만 확인
	                for(let n1=0 ; n1 < matchDataArray.length; n1++){
	                    if(matchDataArray[n1] == nowDataArray[n1]){
	                        checkBoolean = true;
	                    }else{
	                        checkBoolean = false;
	                        break;
	                    }
	                }
	                //마지막 기준 컬럼 값이 같은지 체크
	                if(checkBoolean && matchDataArray[matchDataArray.length - 1] == nowDataArray[matchDataArray.length - 1]){
	                    //같은 값 만큼 배열 지우고 갯수만큼 다시 넣음
	                    returnArray.splice(n, tempArray.length);
	                
	                    tempArray.forEach((item4, index4) => {
	                        returnArray.splice(n + index4, 0, item4);
	                    });
	                    
	                    break;
	                }
	            }
	            
	            
	        });
	    }
	},
	
	pagingFirst (_pageButtonObj){
    	var grd = _pageButtonObj.closest('[data-m-type=grid]');
		var _prevP = Number(grd.querySelector('.moca_grid_paging > .num > button.on').innerText);

		if(_prevP == 1){
			return;
		}else{
			grd.currentPage = 1;
			var _onPageClick = moca.$g.getAttrObj(grd,'data-m-paging')['data-m-onpageclick'];
			this._onPageClick(_pageButtonObj,1,_onPageClick);
		}
    },

	pagingPrev (_pageButtonObj){
    	var grd = _pageButtonObj.closest('[data-m-type=grid]');
		var _prevP = Number(grd.querySelector('.moca_grid_paging > .num > button.on').innerText);

		if(_prevP == 1){
			return;
		}else{
			var _currentP = _prevP-1;
			grd.currentPage = _currentP;
			var _onPageClick = moca.$g.getAttrObj(grd,'data-m-paging')['data-m-onpageclick'];
			this._onPageClick(_pageButtonObj,grd.currentPage,_onPageClick);
		}
    },
    
    pagingNext (_pageButtonObj){
    	var grd = _pageButtonObj.closest('[data-m-type=grid]');
    	var lastPage = this._getNumListCnt(grd);
		var _prevP = Number(grd.querySelector('.moca_grid_paging > .num > button.on').innerText);
		
		if(_prevP == lastPage){
			return;
		}else{
			var _currentP = _prevP+1;
			grd.currentPage = _currentP;
			var _onPageClick = moca.$g.getAttrObj(grd,'data-m-paging')['data-m-onpageclick'];
			this._onPageClick(_pageButtonObj,grd.currentPage,_onPageClick);
		}
    },
	
    pagingLast (_pageButtonObj){
    	var grd = _pageButtonObj.closest('[data-m-type=grid]');
    	var lastPage = this._getNumListCnt(grd);
    	var _prevP = Number(grd.querySelector('.moca_grid_paging > .num > button.on').innerText);
		if(_prevP == lastPage){
			return;
		}else{
			var _onPageClick = moca.$g.getAttrObj(grd,'data-m-paging')['data-m-onpageclick'];
			this._onPageClick(_pageButtonObj,lastPage,_onPageClick);
		}
    },
	
	_onPageClick (_thisPageBtnObj,pageNum,onPageClickFunctionStr){
    	var beforePage = this.getCurrentPage(_thisPageBtnObj);
    	var currentPage = pageNum;
    	var grd = _thisPageBtnObj.closest("[data-m-type=grid]");
    	grd.currentPage = currentPage;
    	moca.$g.resolveFn(onPageClickFunctionStr)(pageNum);
    	
    	if(beforePage < currentPage){
    		//페이지그룹이 넘어가는경우 우측
    	}else{
        	_thisPageBtnObj.parentElement.querySelector('.on').classList.remove('on');
        	_thisPageBtnObj.classList.add('on');
    	}
    },
	/* ── 커스텀 툴바 아이템 (data-m-toolbar*) ────────────────────────────────
	   그리드 div 의 data-m-toolbar* 속성명으로 렌더러를 매칭한다. 값은 JSON({"position":"left|right", ...}).
	   같은 종류를 여러 개 쓸 때는 번호 접미사로 구분(data-m-toolbarbtn1, data-m-toolbarbtn2 …).
	   data-m-toolbarbtnpc/btnmobile(공용버튼)·toolbarleft/right(배열)는 position 키가 없어 호출 전에 걸러지지만 btn 계열은 명시 제외. */
	_renderToolbarItem(attrName, x1Obj, _gridId) {
        if (attrName.indexOf('data-m-toolbarbtnpc') > -1 || attrName.indexOf('data-m-toolbarbtnmobile') > -1) return '';
        if (attrName.indexOf('data-m-toolbarcheckbox') > -1) return this._renderToolbarCheckbox(x1Obj);
        if (attrName.indexOf('data-m-toolbarspan') > -1)     return this._renderToolbarLabelSpan(x1Obj);
        if (attrName.indexOf('data-m-toolbarbtn') > -1)      return this._renderToolbarButton(x1Obj, _gridId);
        if (attrName.indexOf('data-m-toolbarinput') > -1)    return this._renderToolbarLabelInput(x1Obj);
        if (attrName.indexOf('data-m-toolbarselectbox') > -1)    return this._renderToolbarLabelSelectbox(x1Obj, _gridId);
        if (attrName.indexOf('data-m-toolbarlabel') > -1)    return this._renderToolbarLabel(x1Obj);
        if (attrName.indexOf('data-m-toolbarradio') > -1)    return this._renderToolbarRadio(x1Obj);
        return '';
    },
	_renderToolbarCheckbox(x1Obj) {
        /* MOCA checkbox 컴포넌트 호스트(data-m-type="checkboxGroup" + type="checkbox" 단일 모드)로 렌더 —
           getToolbarObj(id).getValue() 는 boolean, setValue(bool). 항목 onclick 은 itemset 의 onclick 으로 전달 */
        var _html = '';
        x1Obj.addClassStr = (x1Obj.addClass == null) ? '' : x1Obj.addClass;
        var _item = { label: x1Obj.label, value: x1Obj.value };
        if (x1Obj.checked == 'true') _item.checked = 'true';
        if (x1Obj.onclick != null && x1Obj.onclick != '') _item.onclick = x1Obj.onclick;
        var _itemset = JSON.stringify([_item]).replace(/'/g, '&#39;');
        _html += '<div data-m-type="checkboxGroup" data-m-checktype="checkbox" id="' + x1Obj.id + '" class="grid_toolbar_checkbox ' + x1Obj.addClassStr + '"'
              + ' data-m-pageid="' + this.getAttribute('data-m-scopeid') + '"'
              + " data-m-itemset='" + _itemset + "'></div>";
        return _html;
    },
    _renderToolbarButton(x1Obj, _id) {
        var _html = '';
        x1Obj.addClassStr = (x1Obj.addClass == null) ? '' : x1Obj.addClass;
        var _innerStyle = (x1Obj.innerStyle != null) ? x1Obj.innerStyle : '';
        /* 비활성 외관은 CSS(:disabled)가 담당 — 인라인 색 하드코딩 금지(라이트/다크 테마 공용) */
        var _disabled = moca.$g.isTrue(x1Obj.innerDisabled) ? 'disabled' : '';
        var _btnid = (x1Obj.id != null) ? x1Obj.id : '';
        var _mhAttr = (x1Obj.mobilehide == 'true') ? ' data-m-mobilehide="true"' : '';   // 좁은 패널(MDI)에서 CSS로 숨기기 위한 마커
        if (moca.$g.getDevice() != 'pc' && x1Obj.mobilehide == 'true') {
            _html += '<div class="grid_btn ' + x1Obj.addClassStr + '" data-m-grdkey="' + _id + '"' + _mhAttr + ' style="display:none">';
        } else {
            _html += '<div class="grid_btn ' + x1Obj.addClassStr + '" data-m-grdkey="' + _id + '"' + _mhAttr + '>';
        }
        _html += '<button type="button" id="' + _btnid + '" style="' + _innerStyle + '" onclick="' + x1Obj.onclick + '(this)" ' + _disabled + '>' + x1Obj.label + '</button>';
        _html += '</div>';
        return _html;
    },
    _renderToolbarLabelSpan(x1Obj) {
        var _html = '';
        x1Obj.addClassStr = (x1Obj.addClass == null) ? '' : x1Obj.addClass;
        x1Obj.valueClassStr = (x1Obj.valueClass == null) ? '' : x1Obj.valueClass;
        x1Obj.unitStr = (x1Obj.unit == null) ? '' : x1Obj.unit;
        var _mhAttr = (x1Obj.mobilehide == 'true') ? ' data-m-mobilehide="true"' : '';   // 좁은 패널(MDI)에서 CSS로 숨기기 위한 마커
        if (moca.$g.getDevice() != 'pc' && x1Obj.mobilehide == 'true') {
            _html += '<div class="grid_label_span ' + x1Obj.addClassStr + '"' + _mhAttr + ' style="display:none">';
        } else {
            _html += '<div class="grid_label_span ' + x1Obj.addClassStr + '" data-m-grdkey="' + x1Obj.id + '"' + _mhAttr + '>';
        }
        _html += '<span class="label">' + x1Obj.label + '</span>';
        _html += '<span id="' + x1Obj.id + '" class="value ' + x1Obj.valueClassStr + '" name="' + x1Obj.id + '">' + x1Obj.value + '</span>';
        _html += '<span class="unit">' + x1Obj.unitStr + '</span>';
        _html += '</div>';
        return _html;
    },
    _renderToolbarLabel(x1Obj) {
        var _html = '';
        x1Obj.addClassStr = (x1Obj.addClass == null) ? '' : x1Obj.addClass;
        _html += '<div class="grid_label_span ' + x1Obj.addClassStr + '">';
        _html += '<span class="label" id="' + x1Obj.id + '" name="' + x1Obj.id + '">' + x1Obj.label + '</span>';
        _html += '</div>';
        return _html;
    },
    _renderToolbarLabelInput(x1Obj) {
        /* MOCA input 컴포넌트 호스트(data-m-type="input")로 렌더 — _renderGrid 말미 _initToolbarItems 가 인스턴스화.
           값 접근: grid.getToolbarObj(id).getValue()/setValue(). onchange 는 input 의 blur 핸들러 꼬리(data-m-inneronblur)로 연결 */
        var _html = '';
        x1Obj.addClassStr = (x1Obj.addClass == null) ? '' : x1Obj.addClass;
        var _val = (x1Obj.value != null) ? x1Obj.value : '';
        var _innerStyle = (x1Obj.width != null && x1Obj.width != '') ? 'width:' + x1Obj.width : '';   // 미지정 시 CSS 기본폭(.grid_toolbar_input)
        var _onchange = (x1Obj.onchange != null && x1Obj.onchange != '') ? ' data-m-inneronblur=";' + x1Obj.onchange + '(this)"' : '';
        _html += '<div class="grid_label_span ' + x1Obj.addClassStr + '">';
        if (x1Obj.label != null && x1Obj.label != '') _html += '<span class="label">' + x1Obj.label + '</span>';
        _html += '<div data-m-type="input" id="' + x1Obj.id + '" data-m-scopeid="' + this.getAttribute('data-m-scopeid') + '"'
              + ' data-m-value="' + _val + '" data-m-innerclass="grid_toolbar_input" data-m-innerstyle="' + _innerStyle + '"' + _onchange + '></div>';
        _html += '</div>';
        return _html;
    },
    _renderToolbarLabelSelectbox(x1Obj, _id) {
        /* MOCA selectbox 컴포넌트 호스트(data-m-type="selectbox")로 렌더 — getToolbarObj(id).getValue()/getLabel()/setValue() 사용 가능.
           툴바 JSON 의 {label,value,selected} 를 콤보 itemset {label,value,checked:'true'} 로 정규화(cdfield=value, nmfield=label) */
        var _html = '';
        x1Obj.addClassStr = (x1Obj.addClass == null) ? '' : x1Obj.addClass;
        var _w = (x1Obj.width != null && x1Obj.width != '') ? x1Obj.width : '110px';
        var _onchange = (x1Obj.onchange != null && x1Obj.onchange != '') ? ' data-m-onchange="' + x1Obj.onchange + '"' : '';
        /* 옵션 목록: value 가 [{label,value,selected}] 배열이면 그대로, 아니면 종전 페이지건수 목록(하위호환) */
        var _opts = Array.isArray(x1Obj.value) ? x1Obj.value : [
            { label: '800건', value: '800', selected: 'true' },
            { label: '20건',  value: '20'  },
            { label: '50건',  value: '50'  },
            { label: '100건', value: '100' },
            { label: '400건', value: '400' }
        ];
        var _items = [];
        for (var i = 0; i < _opts.length; i++) {
            var _o = _opts[i];
            var _it = { label: (_o.label != null) ? _o.label : _o.value, value: _o.value };
            if (_o.selected == 'true' || _o.selected === true || _o.checked == 'true') _it.checked = 'true';
            _items.push(_it);
        }
        var _itemset = JSON.stringify(_items).replace(/'/g, '&#39;');   // 작은따옴표 속성 안전(§8-4)
        _html += '<div class="grid_label_span ' + x1Obj.addClassStr + '">';
        if (x1Obj.label != null && x1Obj.label != '') _html += '<span class="label">' + x1Obj.label + '</span>';
        _html += '<div data-m-type="selectbox" id="' + x1Obj.id + '" class="moca_selectbox grid_toolbar_selectbox" style="width:' + _w + '" data-m-grdkey="' + _id + '"'
              + ' data-m-scopeid="' + this.getAttribute('data-m-scopeid') + '" data-m-cdkey="value" data-m-nmkey="label"'
              + _onchange + " data-m-itemset='" + _itemset + "'></div>";
        _html += '</div>';
        return _html;
    },
    _renderToolbarRadio(x1Obj) {
        /* MOCA radio 컴포넌트 호스트(data-m-type="radio")로 렌더 — getToolbarObj(id).getValue()/getLabel()/setValue() 사용 가능.
           pageid=스코프id → input name 이 "id_m$N" 으로 화면(frame)별 유일(같은 화면 중복 오픈 시 그룹 충돌 방지) */
        var _html = '';
        x1Obj.addClassStr = (x1Obj.addClass == null) ? '' : x1Obj.addClass;
        var _wStyle = (x1Obj.width != null && x1Obj.width != '') ? ' style="width:' + x1Obj.width + '"' : '';
        var _onclick = (x1Obj.onclick != null && x1Obj.onclick != '') ? ' data-m-inneronclick="' + x1Obj.onclick + '"' : '';
        /* {label,value,checked} → radio itemset 정규화(radio 는 checked=='true' 만 인식) */
        var _items = [];
        var arr = x1Obj.value || [];
        for (var i = 0; i < arr.length; i++) {
            var obj = arr[i];
            var _it = { label: obj.label, value: obj.value };
            if (obj.checked != null && obj.checked !== '' && obj.checked !== 'false') _it.checked = 'true';
            _items.push(_it);
        }
        var _itemset = JSON.stringify(_items).replace(/'/g, '&#39;');
        _html += '<div class="grid_label_span ' + x1Obj.addClassStr + '">';
        if (x1Obj.label != null && x1Obj.label != '') _html += '<span class="label">' + x1Obj.label + '</span>';
        /* 스타일은 radio 컴포넌트와 동일 — CSS 규칙군 :is([data-m-type="radio"], .grid_toolbar_radio) 매치 */
        _html += '<div data-m-type="radio" id="' + x1Obj.id + '" class="grid_toolbar_radio" data-m-pageid="' + this.getAttribute('data-m-scopeid') + '"'
              + _wStyle + _onclick + " data-m-itemset='" + _itemset + "'></div>";
        _html += '</div>';
        return _html;
    },
	/* 모바일 스와이프 오버레이의 가로 제스처 위임 (docs/moca-engine.md §50).
	   오버레이(touch-action: pan-y)가 세로는 native 로 스크롤하지만, 가로 스크롤 주체인
	   .moca_grid_body 는 오버레이의 형제라 제스처가 전달되지 않는다.
	   → 터치 시작점 대비 최초 우세축을 한 번만 판정(축 고정)하고,
	     가로 우세면 body.scrollLeft 를 손가락 이동량만큼 직접 민다(관성 없음). */
	/* 모바일 가짜 세로 스크롤바(swipethumb) 갱신 — iOS 는 요소 스크롤바를 아예 안 그리고(::-webkit-scrollbar
	   미지원), 안드로이드는 커스텀 스크롤바가 상시 표시라 어색해서, 엔진이 직접 그리는 썸으로 통일한다.
	   상시 표시(스크롤 여지가 있을 때만). _sFunction(세로 스크롤)과 _genTbody(렌더 직후)에서 호출. */
	_updateSwipeThumb (yscroll) {
	    var list = yscroll.parentElement;
	    var thumb = list ? list.querySelector('.moca_grid_swipethumb[data-m-grdkey="' + yscroll.getAttribute('data-m-componentid') + '"]') : null;
	    if (!thumb) return;
	    var sh = yscroll.scrollHeight, ch = yscroll.clientHeight;
	    if (sh <= ch + 1) { thumb.style.opacity = '0'; return; }   /* 스크롤 여지 없으면 표시 안 함 */
	    var listRect = list.getBoundingClientRect();
	    var trackH = listRect.height;
	    var thumbH = Math.max(24, trackH * ch / sh);
	    var maxTop = trackH - thumbH;
	    var top = (yscroll.scrollTop / (sh - ch)) * maxTop;
	    thumb.style.height = Math.round(thumbH) + 'px';
	    thumb.style.transform = 'translateY(' + Math.round(Math.min(maxTop, Math.max(0, top))) + 'px)';
	    thumb.style.opacity = '1';
	},
	/* 엔진 썸 드래그(주로 PC 마우스) — 썸을 잡고 끌면 비율대로 오버레이 scrollTop 을 구동.
	   scrollTop 대입 → scroll 이벤트 → _sFunction 렌더+썸 갱신으로 자연히 이어진다. */
	_swipeThumbDragStart (thumb, e) {
	    var yscroll = this.querySelector('.moca_scrollY_type1');
	    if (!yscroll) return;
	    var sh = yscroll.scrollHeight, ch = yscroll.clientHeight;
	    if (sh <= ch + 1) return;
	    e.preventDefault();
	    var trackH = yscroll.parentElement.getBoundingClientRect().height;
	    var thumbH = thumb.getBoundingClientRect().height;
	    var startY = e.clientY;
	    var startTop = yscroll.scrollTop;
	    var ratio = (sh - ch) / Math.max(1, trackH - thumbH);
	    var move = function (ev) { yscroll.scrollTop = startTop + (ev.clientY - startY) * ratio; };
	    var up = function () {
	        window.removeEventListener('pointermove', move);
	        window.removeEventListener('pointerup', up);
	        window.removeEventListener('pointercancel', up);
	    };
	    window.addEventListener('pointermove', move);
	    window.addEventListener('pointerup', up);
	    window.addEventListener('pointercancel', up);
	},
	_swipeXStart (thisObj, e) {
	    var t = e.touches && e.touches[0];
	    if (!t) return;
	    var list = thisObj.closest('.moca_grid_list');
	    var body = list ? list.querySelector('.moca_grid_body') : null;
	    this._swipeX = { x: t.clientX, y: t.clientY, left: body ? body.scrollLeft : 0, body: body, axis: '' };
	},
	_swipeXMove (thisObj, e) {
	    var s = this._swipeX;
	    var t = e.touches && e.touches[0];
	    if (!s || !s.body || !t) return;
	    var dx = t.clientX - s.x;
	    var dy = t.clientY - s.y;
	    if (s.axis === '') {
	        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;   /* 판정 전 미세 이동은 무시 */
	        s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';   /* 최초 우세축으로 고정 */
	    }
	    if (s.axis === 'x') s.body.scrollLeft = s.left - dx;
	},
	_swaipClickScroll (thisObj) {
	    /* 오버레이가 받은 진짜 클릭. 아래에서 실제 대상에 합성 클릭을 재발행하므로,
	       이 원본이 document 까지 계속 전파되면 "오버레이 = 팝업 바깥" 클릭으로 오인되어
	       방금 연 달력(inputCalendar)·필터(.itemTable) 팝업이 그 자리에서 닫힌다(2026-07-22 실측).
	       합성 클릭이 위임 역할을 전부 대신하므로, 재발행 후 원본 전파는 끊는다. */
	    var _realEvt = (typeof event !== 'undefined') ? event : null;
	    var evt = document.createEvent("MouseEvents");
	    evt.initMouseEvent("click",true,true,window,0,0,0,0,0,false,false,false,false,0,null);
	    event.target.style.display = 'none';
	    var cb = document.elementFromPoint(event.x, event.y);
	    if (!cb) { event.target.style.display = 'block'; return; }

	    /* 트리 셀: TD/SPAN/LABEL이 반환된 경우 내부 토글 버튼으로 대상 변경 */
	    var treeTd = null;
	    if (cb.getAttribute && cb.getAttribute('data-m-celltype') === 'tree') {
	        treeTd = cb;
	    } else if (cb.closest) {
	        treeTd = cb.closest('td[data-m-celltype="tree"]');
	    }
	    if (treeTd) {
	        var treeToggle = treeTd.querySelector('.moca_grid_plus, .moca_grid_minus');
	        if (treeToggle) cb = treeToggle;
	    }

	    cb.dispatchEvent(evt);
	    if (_realEvt) _realEvt.stopPropagation();   // 원본 클릭 전파 차단 — 합성 클릭이 대신 전파됨(위 주석)
	    if(cb.tagName !='INPUT' || cb.parentElement.tagName != 'TD'){
	    	   event.target.style.display = 'block';
	    }
	},
	/* 커스텀 툴바 아이템 접근 — MOCA 컴포넌트로 렌더된 아이템(input/selectbox/radio/checkbox)은
	   컴포넌트 인스턴스를 반환(getValue/setValue 등 API 사용 가능), 그 외(span/label/button)는 엘리먼트 반환 */
	getToolbarObj (_id) {
		var _el = this.querySelector(`[id="${_id}"]`);
		return _el ? (_el._comp || _el) : null;
	},

	/* 커스텀 툴바 아이템(§29) 컴포넌트 인스턴스화 — 렌더된 호스트 div(data-m-type)를 실제 MOCA 컴포넌트로 생성.
	   스크립트는 frame._ensureComponents 가 그리드의 data-m-toolbar* 속성을 보고 선로드해 두므로 보통 동기 생성.
	   (런타임 동적 생성 그리드 등 미로드 케이스만 지연 로드 후 생성 — 폴백) */
	_initToolbarItems () {
		var _hosts = this.querySelectorAll('.moca_grid_toolbar div[data-m-type]');
		for (var i = 0; i < _hosts.length; i++) {
			(function (el) {
				if (el._comp) return;
				var _type = el.getAttribute('data-m-type');
				var Cls = Component.types[_type];
				if (Cls) { new Cls(el); return; }
				if (window.frame && frame._componentSrc && frame._componentSrc[_type]) {
					var _src = frame._componentSrc[_type];
					frame._loadScripts(Array.isArray(_src) ? _src : [_src]).then(function () {
						var C = Component.types[_type];
						if (C && !el._comp) new C(el);
					});
				}
			})(_hosts[i]);
		}
	},

	/* 그리드 기본속성 적용(§25) — Grid.defaultValues 에 선언된 항목 중 화면이 지정하지 않은
	   (속성 없음 또는 공백) 속성을 기본값으로 세팅한다. 화면이 지정한 값은 절대 덮어쓰지 않는다.
	   _renderGrid 의 모든 속성 읽기(getAttribute)보다 먼저 호출되어야 한다.
	   기본값 선언은 class Grid 의 static defaultValues 한 곳에서만 관리한다(key 가 곧 속성명). */
	_applyDefaultAttrs () {
	    var _defaults = Grid.defaultValues || {};
	    for (var _attrName in _defaults) {
	        if (_attrName === 'class') continue;   // class 는 아래에서 병합 처리
	        var _cur = this.getAttribute(_attrName);

	        /* JSON 속성(data-m-toolbarbtnpc 등) 병합 — 화면 지정값 + 기본값 */
	        if (_attrName === 'data-m-toolbarbtnpc' || _attrName === 'data-m-toolbarbtnmobile') {
	            if (_cur != null && String(_cur).trim() !== '') {
	                // 화면 지정값 있음 → 기본값과 병합
	                try {
	                    var _base = JSON.parse(_defaults[_attrName] || '{}');
	                    var _user = JSON.parse(_cur);
	                    for (var k in _user) {
	                        _base[k] = _user[k]; // 화면 지정값으로 덮어쓰기
	                    }
	                    this.setAttribute(_attrName, JSON.stringify(_base));
	                } catch (e) {
	                    // JSON 파싱 실패 → 화면 지정값 그대로 사용
	                }
	            } else {
	                // 화면 지정값 없음 → 기본값 그대로
	                this.setAttribute(_attrName, _defaults[_attrName]);
	            }
	            continue;
	        }

	        if (_cur == null || String(_cur).trim() === '') {
	            this.setAttribute(_attrName, _defaults[_attrName]);
	        }
	    }
	    /* class 부여는 Component._applyClasses(§25-2)로 옮겼다 — 정체성 토큰(moca_grid)은
	       화면 class 와 무관하게 항상 붙고, 선택 토큰(fauto)은 화면이 아무것도 안 골랐을 때만
	       붙는다. 종전 이 자리의 전부-아니면-전무 병합은 class="fauto" 만 적은 화면에서
	       moca_grid 까지 잃게 만들어 그리드 높이가 0 이 되는 구멍이 있었다. */
	    /* 그리드 테이블 width 기본 100% — 화면마다 <table style="width:100%"> 를 쓰던 상용구 제거.
	       인라인 width 를 직접 지정한 화면(고정폭 등)은 그대로 존중. _header_body 캡처 전이라 렌더에 반영됨. */
	    var _tbl = this.querySelector('table');
	    if (_tbl && !_tbl.style.width) _tbl.style.width = '100%';
	},

	/* 컬럼 단축 선언 전개(§70) — 그리드 자식 div[data-m-col] 를 표준 col/th/td table 템플릿으로 변환.
	   컬럼 하나를 col+th+td 3곳에 나눠 적던 것을 div 1줄로 접는 가독성 장치이며, 전개 결과가
	   기존 문법과 동일한 DOM 이라 이후 렌더 경로(_injectAutoCols/_ensureFlexCol/가상스크롤/CSS)는 무수정.
	   - <table> 이 이미 있으면 무개입(기존 문법 화면 100% 보존, 두 문법 혼용 불가)
	   - 매핑: data-m-width/hide/mobilehide→col · data-m-label/sortable/filterable(+filterableid, 기본 컬럼id)/
	           checkall(→th celltype=checkbox, 헤더 전체선택 §20)→th
	           · class 와 그 외 모든 data-m-* → td 패스스루(celltype/displayfunction/calc/delcheck …)
	   - th 에는 scope="col" 을 항상 부여(접근성 — 기존 문법 화면이 손으로 적던 것을 전개기가 보장)
	   - 기본값: celltype 미지정 = input, input 셀 readonly 미지정 = true(조회 목록이 다수 — 편집 셀만 false 명시)
	   - excelindex: 화면이 하나도 안 적었으면 숨김 제외 컬럼에 선언 순서대로 자동 채번(기본 툴바 exdn 대응),
	                 하나라도 적었으면 화면 의도로 보고 자동 채번 없음 */
	_expandColShorthand () {
	    if (this.querySelector('table') != null) return;   // 기존 table 문법 — 무개입
	    var _hosts = [], _kids = this.el.children;
	    for (var i = 0; i < _kids.length; i++) {
	        if (_kids[i].getAttribute('data-m-col') != null) _hosts.push(_kids[i]);
	        else console.warn('grid(' + this.id + ') 컬럼 단축 선언 — data-m-col 없는 자식 요소는 무시됩니다:', _kids[i]);
	    }
	    if (_hosts.length === 0) return;

	    // 단축 div 에서 소비(=td 로 전달하지 않는) 속성
	    var _CONSUMED = { 'data-m-col': 1, 'data-m-width': 1, 'data-m-hide': 1, 'data-m-mobilehide': 1,
	                      'data-m-label': 1, 'data-m-sortable': 1, 'data-m-filterable': 1, 'data-m-filterableid': 1,
	                      'data-m-checkall': 1, 'data-m-group': 1, 'class': 1, 'id': 1, 'style': 1 };
	    var _esc = moca.$g.escapeAttr;
	    var _autoExcel = !_hosts.some(function (h) { return h.getAttribute('data-m-excelindex') != null; });
	    var _cols = '', _thList = [], _tds = '', _exIdx = 0;
	    for (var j = 0; j < _hosts.length; j++) {
	        var _h = _hosts[j];
	        var _colId = _h.getAttribute('data-m-col');
	        var _w = _h.getAttribute('data-m-width');
	        var _hide = _h.getAttribute('data-m-hide') === 'true';

	        // col — 폭 미지정 = auto(flex) 컬럼(_ensureFlexCol 이 화면 의도로 존중)
	        _cols += '<col' + (_w ? ' style="width:' + _esc(_w) + '"' : '') + ' data-m-columnkey="' + _esc(_colId) + '"'
	               + (_hide ? ' data-m-hide="true"' : '')
	               + (_h.getAttribute('data-m-mobilehide') === 'true' ? ' data-m-mobilehide="true"' : '') + '>';

	        // th — 라벨은 화면 작성 마크업 그대로(기존 th 텍스트와 동일 취급)
	        var _th = '<th id="H_' + _esc(_colId) + '" scope="col"';
	        if (_h.getAttribute('data-m-checkall') === 'true') _th += ' data-m-celltype="checkbox"';
	        if (_h.getAttribute('data-m-sortable') === 'true') _th += ' data-m-sortable="true"';
	        if (_h.getAttribute('data-m-filterable') === 'true') {
	            _th += ' data-m-filterable="true" data-m-filterableid="'
	                 + _esc(_h.getAttribute('data-m-filterableid') || _colId) + '"';
	        }
	        /* 라벨을 아예 안 적었을 때만 컬럼 id 를 보인다 — data-m-label="" 은 「빈 머리글」 의도다(2026-10-16) */
	        _thList.push({ open: _th, label: (_h.getAttribute('data-m-label') != null ? _h.getAttribute('data-m-label') : _colId), group: _h.getAttribute('data-m-group') || '' });

	        // td — 소비 목록 외 data-m-* 와 class 는 그대로 전달
	        var _celltype = _h.getAttribute('data-m-celltype');
	        var _td = '<td id="' + _esc(_colId) + '"';
	        if (_celltype == null) _td += ' data-m-celltype="input"';
	        var _cls = _h.getAttribute('class');
	        if (_cls) _td += ' class="' + _esc(_cls) + '"';
	        var _names = _h.getAttributeNames(), _hasReadonly = false;
	        for (var k = 0; k < _names.length; k++) {
	            var _n = _names[k];
	            if (_CONSUMED[_n] === 1 || _n.indexOf('data-m-') !== 0) continue;
	            if (_n === 'data-m-readonly') _hasReadonly = true;
	            _td += ' ' + _n + '="' + _esc(_h.getAttribute(_n)) + '"';
	        }
	        if ((_celltype == null || _celltype === 'input') && !_hasReadonly) _td += ' data-m-readonly="true"';
	        if (_autoExcel && !_hide) { _exIdx++; _td += ' data-m-excelindex="' + _exIdx + '"'; }
	        _tds += _td + '></td>';
	    }
	    /* 그룹 머리글(2026-10-16) — 이웃한 열이 같은 data-m-group 이면 위 줄에 그 이름의 칸 하나(colspan)로 묶고,
	       묶인 열 제목은 아래 줄로, 나머지 열은 두 줄에 걸친다(rowspan=2). 그룹이 없으면 종전처럼 한 줄 */
	    var _hasGroup = _thList.some(function (t) { return t.group; });
	    var _thead = '';
	    if (!_hasGroup) {
	        _thead = '<tr>' + _thList.map(function (t) { return t.open + '>' + t.label + '</th>'; }).join('') + '</tr>';
	    } else {
	        var _top = '', _bottom = '';
	        for (var g = 0; g < _thList.length; g++) {
	            var _t = _thList[g];
	            if (!_t.group) { _top += _t.open + ' rowspan="2">' + _t.label + '</th>'; continue; }
	            var _n = 0;
	            while (g + _n < _thList.length && _thList[g + _n].group === _t.group) { _bottom += _thList[g + _n].open + '>' + _thList[g + _n].label + '</th>'; _n++; }
	            _top += '<th colspan="' + _n + '" scope="colgroup" class="moca_grid_group">' + _esc(_t.group) + '</th>';
	            g += _n - 1;
	        }
	        _thead = '<tr>' + _top + '</tr><tr>' + _bottom + '</tr>';
	    }
	    this.el.innerHTML = '<table><colgroup>' + _cols + '</colgroup>'
	        + '<thead>' + _thead + '</thead>'
	        + '<tbody><tr>' + _tds + '</tr></tbody></table>';
	},

	/* 컬럼 데이터 종류(§70-7, 2026-09-26) — data-m-datatype 하나로 금액·날짜 컬럼의 표시와 정렬을 정한다.
	   money → data-m-displayfunction="moca.$g.comma" + class tar
	   date  → data-m-displayfunction="moca.$g.dateFormatter" + class tac
	   화면이 표시 함수나 정렬 class(tal/tac/tar)를 직접 줬으면 그쪽을 따른다(덮지 않는다).
	   단축 선언(data-m-col)은 전개된 뒤 td 로 넘어오므로 table 문법과 같은 경로 하나로 처리한다.
	   inputCalendar 셀은 자체 날짜 표시가 있어 표시 함수를 붙이지 않고 정렬만 준다. */
	_applyColDataType () {
	    /* 표시 함수는 moca.$g._DATATYPE_FN 한 곳(output 컴포넌트와 공유), 정렬만 그리드 몫 */
	    var _FN = moca.$g._DATATYPE_FN || {};
	    var _MAP = { money: { fn: _FN.money, align: 'tar' },
	                 date:  { fn: _FN.date,  align: 'tac' } };
	    var _tds = this.el.querySelectorAll('tbody td[data-m-datatype]');
	    for (var i = 0; i < _tds.length; i++) {
	        var _td = _tds[i];
	        var _t = String(_td.getAttribute('data-m-datatype') || '').trim().toLowerCase();
	        var _m = _MAP[_t];
	        if (!_m) { console.warn('grid(' + this.id + ') data-m-datatype 는 money | date 입니다 — 무시:', _t, _td.id); continue; }
	        var _df = String(_td.getAttribute('data-m-displayfunction') || '').trim();
	        var _ct = String(_td.getAttribute('data-m-celltype') || '').toLowerCase();
	        if ((_df === '' || _df === 'null') && !(_t === 'date' && _ct === 'inputcalendar')) {
	            _td.setAttribute('data-m-displayfunction', _m.fn);
	        }
	        if (!/(^|\s)(tal|tac|tar)(\s|$)/.test(_td.className)) _td.classList.add(_m.align);
	    }
	},

	/* 특수컬럼(행번호/행상태/삭제선택) 자동생성 — 그리드 속성으로 선언형 제어(§24).
	   data-m-rownum / data-m-rowstatus / data-m-delcheck : 기본 "true", "false" 지정 시에만 미생성.
	   _renderGrid 가 원본 테이블을 캡처하기 전에 col/th/td 를 기존 컬럼 앞에 prepend 한다.
	   화면이 같은 컬럼을 직접 코딩해 뒀으면(컬럼키/마커 중복) 그 항목은 건너뛴다(기존 화면 보존). */
	_injectAutoCols () {
	    var _colgroup = this.querySelector('colgroup');
	    var _theadTr  = this.querySelector('thead tr');
	    var _tbodyTr  = this.querySelector('tbody tr');
	    if (_colgroup == null || _theadTr == null || _tbodyTr == null) return;
	    // colgroup↔tbody 셀은 index 로 매칭되므로, 개수가 이미 어긋난 테이블엔 손대지 않는다
	    if (_colgroup.querySelectorAll('col').length !== _tbodyTr.querySelectorAll('td').length) return;

	    var _grd = this;
	    /* 편집 그리드 판정(§24-4) — 행상태·삭제선택 컬럼의 "auto" 기본값이 쓴다. 셋 중 하나면 편집 그리드:
	       ① 툴바(PC·모바일)에 행추가/행삭제 버튼  ② 편집 가능한 셀타입 컬럼(readonly 아닌 celltype)  ③ 어떤 폼이 data-m-refgrid 로 이 그리드를 가리킴.
	       조회 전용 목록은 셋 다 아니므로 상태·삭제 컬럼이 생기지 않는다 — 화면이 판단하거나 false 를 적을 필요가 없다. */
	    var _editable = null;
	    var _isEditable = function () {
	        if (_editable != null) return _editable;
	        var _btns = function (attr) { try { return JSON.parse(_grd.getAttribute(attr) || '{}') || {}; } catch (e) { return {}; } };
	        var _pc = _btns('data-m-toolbarbtnpc'), _mb = _btns('data-m-toolbarbtnmobile');
	        _editable = (_pc.addrow === 'true' || _pc.delrow === 'true' || _mb.addrow === 'true' || _mb.delrow === 'true');
	        if (!_editable) {
	            var _tds = _tbodyTr.querySelectorAll('td[data-m-celltype]');
	            for (var t = 0; t < _tds.length; t++) {
	                var _ct = String(_tds[t].getAttribute('data-m-celltype') || '').toLowerCase();
	                if (_ct && _ct !== 'label' && _tds[t].getAttribute('data-m-readonly') !== 'true') { _editable = true; break; }
	            }
	        }
	        if (!_editable) {
	            var _gid = _grd.getAttribute('id');
	            if (_gid && document.querySelector('[data-m-refgrid="' + _gid + '"], [data-m-editguardtarget="' + _gid + '"]')) _editable = true;
	        }
	        return _editable;
	    };
	    var _on = function (attr) {   // "false" → 끔 · "auto" → 편집 그리드일 때만 · 그 외(미지정·"true") → 켬
	        var _v = _grd.getAttribute(attr);
	        if (_v === 'false') return false;
	        if (_v === 'auto') return _isEditable();
	        return true;
	    };
	    var _hasKey = function (key) {
	        return _colgroup.querySelector('col[data-m-columnkey="' + key + '"]') != null;
	    };

	    var _defs = [];  // 최종 컬럼 순서: [상태][행번호][삭제선택] 이 기존 컬럼 앞
	    if (_on('data-m-rowstatus') && !_hasKey('status')) {
	        // moca_cell_slim: th/td 좌우 패딩 12px→2px + 셀 input 패딩 0/중앙정렬 (moca.css) — 좁은 폭 대응
	        _defs.push({
	            col: '<col style="width:22px" data-m-columnkey="status">',
	            th : '<th id="H_status" class="moca_cell_slim" title="행상태 (C:신규 U:수정 D:삭제)"><img src="' + mconfig.mocaHome + '/images/icon_row_status.svg" class="moca_th_icon" alt="상태"></th>',
	            td : '<td id="status" data-m-celltype="input" data-m-readonly="true" class="tac moca_cell_slim" data-m-name="상태"></td>'
	        });
	    }
	    if (_on('data-m-rownum') && !_hasKey('ROW_NUM')
	        && _tbodyTr.querySelector('td[data-m-displayfunction="moca.$g.rownum"]') == null) {
	        _defs.push({
	            col: '<col style="width:28px" data-m-columnkey="ROW_NUM">',
	            th : '<th id="H_ROW_NUM" class="moca_cell_slim" title="행번호"><img src="' + mconfig.mocaHome + '/images/icon_row_num.svg" class="moca_th_icon" alt="번호"></th>',
	            td : '<td id="ROW_NUM" data-m-celltype="input" data-m-readonly="true" data-m-addroweditable="false" class="tac moca_cell_slim" data-m-displayfunction="moca.$g.rownum" data-m-name="번호"></td>'
	        });
	    }
	    if (_on('data-m-delcheck') && !_hasKey('DEL_CHK')
	        && _tbodyTr.querySelector('td[data-m-delcheck="true"]') == null) {
	        _defs.push({
	            col: '<col style="width:26px" data-m-columnkey="DEL_CHK">',
	            th : '<th id="H_DEL_CHK" data-m-celltype="checkbox" class="moca_cell_slim"></th>',
	            td : '<td id="DEL_CHK" data-m-celltype="checkbox" data-m-delcheck="true" data-m-truevalue="Y" data-m-falsevalue="" class="tac moca_cell_slim" data-m-name="선택"></td>'
	        });
	    }
	    /* 머리글이 여러 줄(그룹 머리글 colspan, 2026-10-16)이면 특수 컬럼 th 는 줄 수만큼 세로로 걸친다 — 안 그러면 둘째 줄이 한 칸씩 왼쪽으로 밀린다 */
	    var _hdRows = _theadTr.parentElement ? _theadTr.parentElement.querySelectorAll(':scope > tr').length : 1;
	    for (var i = _defs.length - 1; i >= 0; i--) {
	        _colgroup.insertAdjacentHTML('afterbegin', _defs[i].col);
	        _theadTr.insertAdjacentHTML('afterbegin', _hdRows > 1 ? _defs[i].th.replace('<th ', '<th rowspan="' + _hdRows + '" ') : _defs[i].th);
	        _tbodyTr.insertAdjacentHTML('afterbegin', _defs[i].td);
	    }
	},

	/* flex 컬럼 보장(§24) — table-layout:fixed + width:100% 테이블에서 "모든 col 이 px 폭"이면
	   남는(모자라는) 공간이 전 컬럼에 비례 배분되어, 특수컬럼(S/No/☑)의 좁은 고정폭까지
	   전체화면/반응형 등 그리드 폭 변화에 따라 늘었다 줄었다 한다.
	   → 보이는 데이터 컬럼 중 가장 넓은 col 하나의 width 를 제거해 auto(flex) 컬럼으로 만든다.
	     auto 컬럼이 여분 공간을 전부 흡수하므로 px 컬럼(특수컬럼 포함)은 항상 고정폭 유지.
	   화면이 이미 auto/% 컬럼을 두었으면 의도로 보고 손대지 않는다. */
	_ensureFlexCol () {
	    var _colgroup = this.querySelector('colgroup');
	    if (_colgroup == null) return;
	    var _cols = _colgroup.querySelectorAll('col');
	    var _best = null, _bestW = -1;
	    for (var i = 0; i < _cols.length; i++) {
	        var _c = _cols[i];
	        if (_c.getAttribute('data-m-hide') === 'true') continue;   // 숨김 컬럼(width:0px)은 유지
	        var _w = _c.style.width;
	        if (!_w) return;                                           // auto 컬럼이 이미 있음 → 무개입
	        if (_w.slice(-2) !== 'px') return;                         // %-폭 등 화면 의도 존중 → 무개입
	        var _key = _c.getAttribute('data-m-columnkey');
	        if (_key === 'status' || _key === 'ROW_NUM' || _key === 'DEL_CHK') continue;  // 특수컬럼은 후보 제외
	        var _wn = parseFloat(_w);
	        if (_wn > _bestW) { _bestW = _wn; _best = _c; }
	    }
	    if (_best) { _best.setAttribute('data-m-flexmin', String(_bestW)); _best.style.width = ''; }   // auto 전환 — 여분 공간을 이 컬럼이 흡수. 화면이 준 폭은 최소폭으로 남긴다(_applyAutoColMin — 좁은 화면에서 120px 로 깎여 제목이 잘렸다, 2026-10-24)
	},

	/* auto(flex) 컬럼 최소폭 보장 — table-layout:fixed + width:100% 테이블에서 컨테이너 폭이
	   px 컬럼 합보다 좁으면(모바일·좁은 MDI 패널) auto 컬럼 폭이 0 으로 붕괴해 아예 안 보인다
	   (2026-07-22 실측 — TPL013 하단 그리드 inputPop 컬럼). table 에 min-width(px 합 + auto 컬럼당 120px)를
	   줘서, 좁을 땐 가로 스크롤이 생기며 auto 컬럼이 최소 120px 을 확보하고, 넓을 땐 여전히
	   width:100% 가 min-width 를 넘으므로 기존처럼 auto 컬럼이 여분을 흡수한다(리사이즈 무관 CSS 해결).
	   %-폭 컬럼을 둔 화면은 의도로 보고 무개입. hide/mobilehide(0px) 컬럼은 합에 0 으로 반영된다. */
	_fitHeaderCols () {
	    /* 컬럼 제목이 「…」로 잘리지 않게 — 제목(+정렬·필터 버튼·필수 *)이 들어갈 만큼 그 컬럼 폭을 늘린다(줄이지는 않는다).
	       2026-09-26 SAM1007: data-m-width="70px" 인 「코드수」가 정렬 아이콘과 함께 46px(70 − th 좌우 padding 24) 안에 안 들어가 「코…」로 보였다.
	       화면 규칙(“폭을 제목에 맞춰라”)으로 풀면 글꼴·아이콘 유무마다 필요 폭이 달라 AI 도 사람도 틀린다 — 그래서 엔진이 잰다.
	       잰 컬럼은 data-m-headfit="done"(렌더마다 다시 재지 않는다 — 가상 스크롤이 이 자리를 자주 지난다),
	       사람이 드래그로 정한 폭은 "user"(되돌리지 않는다). 웹 글꼴이 늦게 실리면 글자가 넓어지므로 fonts.ready 뒤 "done" 만 풀고 한 번 더 잰다.
	       그리드가 숨어 있어 잴 수 없으면(th 폭 0) 표시하지 않고 넘어가 다음 렌더에서 다시 잰다. */
	    var _tbl = this.querySelector('.moca_grid_body table') || this.querySelector('table');
	    if (_tbl == null) return;
	    /* 제목 글자 폭은 소수점까지 잰다 — scrollWidth 는 정수로 반올림돼 31.11px 글자를 31px 칸에 「맞다」고 봤고,
	       브라우저는 그 0.11px 때문에 「코드…」로 그렸다(2026-09-26 실측). Range 가 실제 글자 폭을 준다 */
	    var _textW = function (el) { var r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
	    var _cols = _tbl.querySelectorAll('colgroup col');
	    for (var i = 0; i < _cols.length; i++) {
	        var _c = _cols[i];
	        var _w = _c.style.width;
	        var _hf = _c.getAttribute('data-m-headfit');
	        var _auto = !_w;                                                  // 폭 자유(auto) 컬럼 — 폭 대신 최소폭(_applyAutoColMin)에 반영
	        if ((!_auto && _w.slice(-2) !== 'px') || _hf === 'user') continue;
	        if (_hf === 'done') {   // 잰 뒤 글꼴·여백이 바뀌었으면(테마·창 크기·늦게 실린 CSS) 잘린 것만 다시 잰다 — 판별은 span 폭 두 개라 값싸다
	            var _hs = _tbl.querySelector('thead th[id="H_' + CSS.escape(_c.getAttribute('data-m-columnkey') || '') + '"] .moca_grid_sort_box > span');
	            if (!_hs || _textW(_hs) <= _hs.getBoundingClientRect().width + 0.01) continue;
	        }
	        var _key = _c.getAttribute('data-m-columnkey');
	        if (!_key || _key === 'status' || _key === 'ROW_NUM' || _key === 'DEL_CHK') continue;
	        if (_c.getAttribute('data-m-hide') === 'true' || (!_auto && parseFloat(_w) === 0)) continue;
	        var _th = _tbl.querySelector('thead th[id="H_' + CSS.escape(_key) + '"]');
	        if (_th == null || _th.colSpan > 1) continue;
	        if (_th.offsetWidth === 0) continue;                               // 숨은 그리드 — 다음 렌더에서
	        var _box = _th.querySelector('.moca_grid_sort_box');
	        if (_box == null) { _c.setAttribute('data-m-headfit', 'done'); continue; }
	        var _ts = getComputedStyle(_th);
	        var _need = (parseFloat(_ts.paddingLeft) || 0) + (parseFloat(_ts.paddingRight) || 0)
	                  + (parseFloat(_ts.borderLeftWidth) || 0) + (parseFloat(_ts.borderRightWidth) || 0) + 1;   // th 오른쪽 테두리 1px 도 칸을 먹는다
	        var _vis = 0;
	        for (var k = 0; k < _box.children.length; k++) {
	            var _ch = _box.children[k];
	            if (getComputedStyle(_ch).display === 'none') continue;
	            _need += (_ch.tagName === 'SPAN') ? Math.max(_textW(_ch), _ch.scrollWidth) : _ch.getBoundingClientRect().width;
	            _vis++;
	        }
	        if (_vis > 1) { var _gap = parseFloat(getComputedStyle(_box).columnGap); _need += (isNaN(_gap) ? 3 : _gap) * (_vis - 1); }
	        var _after = getComputedStyle(_th, '::after');
	        if (_after.content && _after.content !== 'none' && _after.content !== 'normal') _need += 8;   // 필수 표시 ' *'
	        _need = Math.ceil(_need);
	        if (_auto) _c.setAttribute('data-m-headneed', _need);
	        else if (_need > parseFloat(_w)) _c.style.width = _need + 'px';
	        _c.setAttribute('data-m-headfit', 'done');
	    }
	    var _self = this;
	    var _refit = function () {
	        _self.querySelectorAll('.moca_grid_body colgroup col[data-m-headfit="done"]').forEach(function (c) { c.removeAttribute('data-m-headfit'); });   // 표는 다시 그려질 수 있어 매번 새로 찾는다
	        _self._fitHeaderCols(); _self._applyAutoColMin();
	    };
	    /* 창 크기가 바뀌면 다시 잰다 — 좁은 화면(mobile.css)은 제목 글자·th 여백이 작아, 좁을 때 잰 폭이 넓힌 뒤엔 모자랐다
	       (2026-09-26 SAM1007: 작은 창에서 잰 「코드수」가 창을 키우자 「코드…」로 잘림). 늘리기만 하므로 줄일 때는 그대로다 */
	    if (!this._headFitResizeHook) {
	        this._headFitResizeHook = true;
	        var _tm = null;
	        var _onResize = function () {
	            var _node = _self.el || _self;   // this 는 컴포넌트 객체 — 연결 여부는 그 DOM 으로 본다
	            if (_node.isConnected === false) { window.removeEventListener('resize', _onResize); return; }
	            clearTimeout(_tm); _tm = setTimeout(_refit, 200);
	        };
	        window.addEventListener('resize', _onResize);
	    }
	    if (!this._headFitFontHook && document.fonts && document.fonts.status !== 'loaded') {
	        this._headFitFontHook = true;
	        document.fonts.ready.then(_refit);
	    }
	},

	_applyAutoColMin () {
	    var _tbl = this.querySelector('.moca_grid_body table') || this.querySelector('table');
	    if (_tbl == null) return;
	    var _colgroup = _tbl.querySelector('colgroup');
	    if (_colgroup == null) return;
	    var _cols = _colgroup.querySelectorAll('col');
	    var _sum = 0, _autoCnt = 0, _autoMin = 0;
	    for (var i = 0; i < _cols.length; i++) {
	        var _w = _cols[i].style.width;
	        if (!_w) { _autoCnt++; _autoMin += Math.max(parseFloat(_cols[i].getAttribute('data-m-flexmin')) || 120, parseFloat(_cols[i].getAttribute('data-m-headneed')) || 0); continue; }
	        if (_w.slice(-2) !== 'px') return;
	        _sum += parseFloat(_w) || 0;
	    }
	    if (_autoCnt === 0) return;
	    _tbl.style.minWidth = (_sum + _autoMin) + 'px';   // auto 컬럼당 120px — 제목이 더 길면 제목 폭(_fitHeaderCols)
	},

	/* inputCalendar 셀 날짜 포맷 — td data-m-displayformat 토큰: yyyy MM dd hh mm ss (기본 "yyyy-MM-dd").
	   예) "yyyy/MM/dd hh:mm:ss", "yyyy년 MM월 dd일". 값에서 숫자만 추출해 앞에서부터 연·월·일·시·분·초로 본다.
	   MM(월)을 mm(분)보다 먼저 치환하므로 두 토큰이 충돌하지 않는다. */
	_calCellFormat (_digits, _fmt) {
	    var d = String(_digits == null ? '' : _digits).replace(/[^0-9]/g, '');
	    if (d === '') return '';
	    var _y = d.substring(0, 4), _M = d.substring(4, 6) || '01', _d2 = d.substring(6, 8) || '01';
	    var _h = d.substring(8, 10) || '00', _mi = d.substring(10, 12) || '00', _s = d.substring(12, 14) || '00';
	    return _fmt.replace(/yyyy/g, _y).replace(/MM/g, _M).replace(/dd/g, _d2)
	               .replace(/hh/g, _h).replace(/mm/g, _mi).replace(/ss/g, _s);
	},

	/* 컬럼의 날짜 포맷 조회 — 미지정 시 기본 년월일 */
	_calCellFmtOf (_colId) {
	    var _td = (this.cellInfo != null) ? this.cellInfo[_colId] : null;
	    var _f = _td ? String(_td.getAttribute('data-m-displayformat') || '').trim() : '';
	    return (_f !== '' && _f !== 'null') ? _f : 'yyyy-MM-dd';
	},

	/* inputCalendar 셀 — 달력 열기/닫기 토글(폼 inputCalendar 의 _fn_inputCal 대응, 그리드 셀 버전).
	   mocaCalendar 계약: 버튼의 previousElementSibling = 값 input, putObj.value 에 선택일이 들어오고
	   change 이벤트가 발화되어 _calCellCommit 이 모델(setCellData)에 반영한다. */
	_calCellOpen (_btn) {
	    if (typeof mocaCalendar === 'undefined') {
	        // 지연로딩 안전망 — 정상 경로는 frame._ensureComponents 의 셀타입 선로드(moca.js).
	        // drawGrid 만으로 만든 동적 그리드 등 스캔 밖 경로를 위해 최초 클릭 시 로드 후 재시도한다.
	        var _grdSelf = this;
	        if (typeof frame !== 'undefined' && frame._loadScripts) {
	            frame._loadScripts(['date.js', 'inputCalendar.js']).then(function () { _grdSelf._calCellOpen(_btn); });
	        } else {
	            console.warn('grid(' + this.id + ') inputCalendar 셀 — inputCalendar.js 미로드');
	        }
	        return;
	    }
	    if (typeof event !== 'undefined' && event) event.stopPropagation();
	    if (mocaCalendar.calId == null) {
	        var _input = _btn.previousElementSibling;
	        _input.setAttribute('data-m-prev', _input.value);   // 범위 위반 시 복원 + 시각(hh:mm:ss) 승계 기준값
	        // mocaCalendar.init 은 표시값에서 숫자만 뽑아 연·월·일·시·분·초로 읽는다("yyyy년 MM월 dd일" 등 무관)
	        var _dtInit = _input.value;
	        // 달력 단위 — 포맷에 dd 없으면 월(1)/연(2) 선택 모드(폼 '####-##'/'####' 대응)
	        var _fmtO = this._calCellFmtOf(_btn.closest('td').id);
	        var _typeO = 0;
	        if (_fmtO.indexOf('dd') === -1) _typeO = (_fmtO.indexOf('MM') === -1) ? 2 : 1;
	        // 포맷에 시각 토큰이 있으면 달력에 시·분(·초) 선택을 함께 띄운다(폼 data-m-datetype 시각형과 같은 UI)
	        var _tpO = 0;
	        if (_typeO === 0 && (_fmtO.indexOf('hh') > -1 || _fmtO.replace(/MM/g, '').indexOf('mm') > -1)) {
	            _tpO = (_fmtO.indexOf('ss') > -1) ? 3 : 2;
	        }
	        mocaCalendar.init(_dtInit, _btn, _typeO, this.id, { timeParts: _tpO });
	    } else {
	        if (mocaCalendar.calendarVariable.obj) mocaCalendar.calendarVariable.obj.remove();
	        mocaCalendar.calendarVariableResset();
	        mocaCalendar.calId = null;
	    }
	},

	/* inputCalendar 셀 값 확정 — 직접입력/달력선택 공통(change 단일 경로).
	   일자범위 검증은 폼과 같은 함수(_calDateRange 체인)를 쓰고, 위반 시 이전 값(data-m-prev) 복원.
	   (달력선택 경로는 mocaCalendar 쪽에서도 1차 검증되므로 여기 검증은 직접입력의 관문)
	   ⚠ 모델 반영은 setCellData 로 — _cellSetValue 는 "표시 정규화" 전용이라 list 를 안 건드린다
	   (일반 input 셀의 모델 반영은 keyup 마다 _uptData 가 담당 — 실측으로 확인된 분업) */
	_calCellCommit (_input) {
	    var _tr = _input.closest('tr');
	    var _td = _input.closest('td');
	    if (_tr == null || _td == null) return;
	    var _fmt = this._calCellFmtOf(_td.id);
	    var _d = String(_input.value).replace(/[^0-9]/g, '');
	    if (_d === '') {   // 비움 = 값 삭제
	        this.setCellData(Number(_tr.getAttribute('data-m-realrowindex')), _td.id, '');
	        return;
	    }
	    // 포맷에 시각 토큰이 있는데 이번 입력이 날짜뿐이면(달력은 날짜만 고름) 이전 값의 시각을 승계
	    var _needTime = _fmt.indexOf('hh') > -1 || _fmt.replace(/MM/g, '').indexOf('mm') > -1 || _fmt.indexOf('ss') > -1;
	    if (_needTime && _d.length <= 8) {
	        var _prevD = String(_input.getAttribute('data-m-prev') || '').replace(/[^0-9]/g, '');
	        if (_prevD.length > 8) _d = _d.substring(0, 8) + _prevD.substring(8, 14);
	    }
	    // 일자범위 검증(날짜부만) — 폼과 같은 체인. 위반 시 이전 값 복원
	    var _host = _input.closest('[data-m-calhost]');
	    if (typeof _calDateRange === 'function' && _host != null) {
	        var _r = _calDateRange(_host);
	        var _vd = _d.substring(0, 8);
	        if (_vd && !_calDateInRange(_vd, _r)) {
	            moca.$g.error(_calDateRangeMsg(_r));   /* 네이티브 alert 대신 MOCA 오류 메시지박스(폼 달력과 동일) */
	            _input.value = _input.getAttribute('data-m-prev') || '';
	            return;
	        }
	    }
	    var _out = this._calCellFormat(_d, _fmt);
	    _input.value = _out;
	    this.setCellData(Number(_tr.getAttribute('data-m-realrowindex')), _td.id, _out);
	},

	/* 소계/합계 집계행 — data-m-calc(td) / data-m-subtotal / data-m-total(그리드) (§49)
	   집계행은 데이터가 아니라 "파생물"이다: 목록이 바뀔 때마다(조회/정렬/필터) 기존 집계행을
	   전부 걷어내고 현재 목록 기준으로 다시 계산해 끼워 넣는다. 행 판별은 _system.agg 로 하며
	   status 가 '' 이라 getModifiedJSON 등 저장 수집에는 자연히 잡히지 않는다. */
	_applyCalc (_list) {
	    var _grd = this;
	    _grd._aggCnt = 0;
	    if (!Array.isArray(_list)) return _list;

	    // 1) 기존 집계행 제거(항상 재계산) — 파생행이 정렬/원본(ori_list)에 섞여 남지 않게 한다
	    var _isAgg = function (_r) { return _r != null && _r._system != null && _r._system.agg != null; };
	    var _data = [];
	    for (var i = 0; i < _list.length; i++) {
	        if (!_isAgg(_list[i])) _data.push(_list[i]);
	    }

	    // 트리 그리드는 집계 미지원(행 계층과 소계 계층이 충돌) — v1 범위 밖
	    if (_grd.getAttribute('data-m-usetree') === 'true') return _data;

	    // 2) 계산 컬럼(data-m-calc) 수집 — 컬럼마다 연산이 다를 수 있다(sum/count/avg/min/max).
	    //    하나도 없으면 집계 기능 자체가 꺼진 것
	    var _CALC_OPS = { sum: 1, count: 1, avg: 1, min: 1, max: 1 };
	    var _ks = Object.keys(_grd.cellInfo || {});
	    var _calcCols = [];   // [{id, op}]
	    for (var k = 0; k < _ks.length; k++) {
	        var _ctd = _grd.cellInfo[_ks[k]];
	        if (_ctd == null || _ctd.getAttribute == null) continue;
	        var _opv = (_ctd.getAttribute('data-m-calc') || '').trim();
	        if (!_opv) continue;
	        if (_CALC_OPS[_opv]) _calcCols.push({ id: _ks[k], op: _opv });
	        else console.warn('grid(' + _grd.id + ') data-m-calc="' + _opv + '" 는 미지원 연산 — sum/count/avg/min/max 만 지원합니다. 이 컬럼은 집계에서 제외합니다.');
	    }
	    if (_calcCols.length === 0 || _data.length === 0) return _data;

	    // 3) 소계 그룹 컬럼 — v1 은 1단만(다단 문법은 예약: 콤마 목록의 첫 컬럼만 적용하고 경고)
	    var _groupKeys = (_grd.getAttribute('data-m-subtotal') || '').split(',')
	        .map(function (s) { return s.trim(); }).filter(Boolean);
	    if (_groupKeys.length > 1) {
	        console.warn('grid(' + _grd.id + ') data-m-subtotal 다단(' + _groupKeys.join(',') + ')은 아직 미지원 — 첫 컬럼(' + _groupKeys[0] + ')만 적용합니다.');
	    }
	    var _groupKey = _groupKeys.length ? _groupKeys[0] : null;
	    if (_groupKey != null && _grd.cellInfo[_groupKey] == null) {
	        console.warn('grid(' + _grd.id + ') data-m-subtotal="' + _groupKey + '" 에 해당하는 컬럼(td id)이 없습니다 — 소계를 건너뜁니다.');
	        _groupKey = null;
	    }

	    // 라벨을 얹을 컬럼 — 소계/합계 모두 그룹 컬럼, 소계 미사용 시 첫 표시 데이터 컬럼
	    var _labelCol = _groupKey;
	    if (_labelCol == null) {
	        for (var f = 0; f < _ks.length; f++) {
	            var _fk = _ks[f];
	            if (_fk === 'status' || _fk === 'ROW_NUM' || _fk === 'DEL_CHK') continue;
	            var _fc = _grd.querySelector('.moca_grid_body colgroup col[data-m-columnkey="' + CSS.escape(_fk) + '"]');
	            if (_fc != null && _fc.getAttribute('data-m-hide') === 'true') continue;
	            _labelCol = _fk;
	            break;
	        }
	    }

	    /* 누적기 — 컬럼마다 {sum, ncnt(숫자 건수), cnt(비어있지 않은 건수), min, max} 를 항상 같이 쌓고
	       행 생성 시 연산에 맞는 값만 꺼낸다. 합계행은 자기 누적기로 전 데이터를 다시 쌓으므로
	       avg 가 "소계 평균들의 평균"이 아니라 전체 합÷전체 건수로 맞게 나온다(평균의 평균 함정 회피).
	       빈 값('' / null)은 어떤 연산에도 세지 않는다. min/max 는 양쪽 다 숫자면 숫자로,
	       아니면 문자열로 비교한다 — 날짜 문자열('2026-06-12')이 그대로 동작한다. */
	    var _newSums = function () {
	        var _s = {};
	        for (var c = 0; c < _calcCols.length; c++) _s[_calcCols[c].id] = { sum: 0, ncnt: 0, cnt: 0, min: null, max: null };
	        return _s;
	    };
	    var _cmpLess = function (a, b) {
	        var _na = Number(a), _nb = Number(b);
	        if (!isNaN(_na) && !isNaN(_nb)) return _na < _nb;
	        return String(a) < String(b);
	    };
	    var _addSums = function (_s, _row) {
	        for (var c = 0; c < _calcCols.length; c++) {
	            var _cid = _calcCols[c].id;
	            var _raw = _row[_cid];
	            if (_raw == null || String(_raw).trim() === '') continue;
	            var _a = _s[_cid];
	            _a.cnt++;
	            var _v = Number(_raw);
	            if (!isNaN(_v)) { _a.sum += _v; _a.ncnt++; }
	            if (_a.min == null || _cmpLess(_raw, _a.min)) _a.min = _raw;
	            if (_a.max == null || _cmpLess(_a.max, _raw)) _a.max = _raw;
	        }
	    };
	    var _calcValue = function (_a, _op) {
	        if (_op === 'sum') return _a.sum;
	        if (_op === 'count') return _a.cnt;
	        if (_op === 'avg') return _a.ncnt ? Math.round((_a.sum / _a.ncnt) * 100) / 100 : '';   // 소수 2자리 반올림
	        if (_op === 'min') return (_a.min == null) ? '' : _a.min;
	        return (_a.max == null) ? '' : _a.max;   // max
	    };
	    var _mkRow = function (_kind, _label, _sums) {
	        var _row = { _system: { status: '', expand: 'true', agg: { kind: _kind } } };
	        for (var c = 0; c < _calcCols.length; c++) {
	            _row[_calcCols[c].id] = _calcValue(_sums[_calcCols[c].id], _calcCols[c].op);
	        }
	        if (_labelCol != null) _row[_labelCol] = _label;
	        return _row;
	    };

	    // 4) 소계 — 인접 런(같은 그룹값 연속 구간) 단위. 런 수 > 고유값 수면 그룹이 흩어진 상태
	    //    (예: 다른 컬럼 정렬)이므로 소계를 만들지 않는다 — 틀린 소계를 보여주느니 숨긴다.
	    var _runs = null;
	    if (_groupKey != null) {
	        _runs = [];
	        var _distinct = new Set();
	        var _cur = null;
	        for (var d = 0; d < _data.length; d++) {
	            var _gv = _data[d][_groupKey];
	            _distinct.add(String(_gv));
	            if (_cur == null || _cur.val !== _gv) {
	                _cur = { val: _gv, start: d, end: d, sums: _newSums() };
	                _runs.push(_cur);
	            }
	            _cur.end = d;
	            _addSums(_cur.sums, _data[d]);
	        }
	        if (_runs.length > _distinct.size) _runs = null;   // 그룹 흩어짐 → 소계 생략
	    }

	    // 5) 합계 + 데이터 행번호(dispNo — 집계행을 건너뛴 순번, moca.$g.rownum 이 소비)
	    var _total = _newSums();
	    for (var t = 0; t < _data.length; t++) {
	        if (_data[t]._system == null) _data[t]._system = { status: '', expand: 'true' };
	        _data[t]._system.dispNo = t + 1;
	        _addSums(_total, _data[t]);
	    }

	    // 6) 조립 — [런 데이터…, 런 소계] 반복 + 맨 끝 합계
	    var _subLabel = _grd.getAttribute('data-m-subtotallabel') || '소계';
	    var _out;
	    if (_runs != null) {
	        _out = [];
	        for (var rn = 0; rn < _runs.length; rn++) {
	            var _run = _runs[rn];
	            for (var x = _run.start; x <= _run.end; x++) _out.push(_data[x]);
	            _out.push(_mkRow('subtotal', ((_run.val == null ? '' : _run.val) + ' ' + _subLabel).trim(), _run.sums));
	        }
	    } else {
	        _out = _data.slice();
	    }
	    // 합계 위치 — data-m-total: 미지정/true/bottom = 맨 아래, top = 맨 위, false = 없음.
	    // 합계행은 _genTbody 가 스크롤 창과 무관하게 항상 고정(pin) 렌더한다(§49).
	    var _totalPos = (_grd.getAttribute('data-m-total') || '').trim();
	    if (_totalPos !== 'false') {
	        var _totalRow = _mkRow('total', _grd.getAttribute('data-m-totallabel') || '합 계', _total);
	        if (_totalPos === 'top') _out.unshift(_totalRow);
	        else _out.push(_totalRow);
	    }
	    _grd._aggCnt = _out.length - _data.length;
	    return _out;
	}
}



/*
 * Grid — Component 기반 클래스.
 * 인스턴스가 그리드 상태/메서드를 보유하고, this.el 로 DOM 에 접근한다.
 * $p.get(id) 는 이 인스턴스를 반환한다(frame.js get()).
 */
class Grid extends Component {
	/* 정체성 클래스(§25-2) — 항상 부여한다. 화면이 class 에 무엇을 쓰든 영향받지 않는다.
	   fauto(남은 높이 채우기)도 여기 둔다 — 거의 모든 그리드가 쓰는 기본 동작이라,
	   커스텀 class 를 줬다는 이유로 사라지면 안 된다. 끄려면 data-m-fill="false" 를 준다. */
	static identityClass = 'moca_grid fauto';

	/* 기본값 선언부 — _renderGrid 첫머리의 _applyDefaultAttrs(§25)가 소비한다.
	   화면이 해당 속성을 지정하지 않으면(없음/공백) 여기 값이 속성으로 세팅된다.
	   key 는 실제 속성명 그대로다 — 속성명 카탈로그(catalog.js 의 Grid.attrs)는 도구 전용이라
	   런타임에 로드되지 않으므로, 기본값 적용이 카탈로그 없이 자립하도록 key 에 속성명을 직접 쓴다. */
	static defaultValues = {
		'data-m-filterdistinctlimit':'1000',
		'data-m-rownum':'true',
		/* 행상태·삭제선택은 "auto" — 편집 그리드(툴바 addrow/delrow · 편집 셀타입 · 폼 refgrid 대상)일 때만 생성하고
		   조회 전용 그리드에는 붙이지 않는다(§24-4). 화면이 "true"/"false" 를 적으면 그것이 우선 */
		'data-m-rowstatus':'auto',
		'data-m-delcheck':'auto',
		'data-m-defaultcellheight':'26px',
		/** gridProto.rowSelectedColor(레거시 폴백)와 같은 값 유지 */
		'data-m-rowselectedcolor':'#1090D8',
		'data-m-toolbarbtnpc':'{"detail":"false","exup":"false","exdn":"false","addrow":"false","delrow":"false","full":"true"}',
		'data-m-toolbarbtnmobile':'{"detail":"false","exup":"false","exdn":"true","addrow":"false","delrow":"false","full":"true"}'
	};

	constructor(div) {
		super(div);                                      // this.el = div, el._comp = this, 등록
		Object.setPrototypeOf(div, GRID_EL_FACADE);      // 레거시 window[id].method 핸들러 지원(공유 facade)
		div._comp = this;
		this._renderGrid();
		this._observeResize();                           // 칸 높이 변화 → 보이는 행 수 재계산(위 주석)
		/* 1:N 편집 가드의 마스터면 디테일 첫 잠금 상태를 건다 — 디테일이 아직 없을 수 있어(문서 순서) 한 틱 뒤. 이후는 행 선택 이벤트가 맞춘다 */
		if (div.hasAttribute('data-m-editguardtarget')) setTimeout(function () { if (Grid._syncMasterLock) Grid._syncMasterLock(div); }, 0);
	}
}

/* 기존 gridProto 메서드 구현을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(gridProto)) {
	Object.defineProperty(Grid.prototype, _k, {
		value: gridProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* ── 컬럼 리사이즈(드래그 폭 조절) — 구엔진 $m.grid_colDown 체인 복원(원본: doc/row/moca.js) ──
   ① mousedown(thead tr, _renderGrid 바인딩) → _gridColDown: th 가장자리/.groupbar 판정 →
      대상 th(앞 가장자리=이전 컬럼·뒤 가장자리=자신)·시작 clientX·시작폭·colIndex 캡처
   ② document mousemove → 대상 th 폭 라이브 변경 + 세로 점선 가이드라인(_showDashed) 이동
   ③ document mouseup → colgroup <col>[colIndex] 에 최종 폭 확정(시작폭+이동량) + 상태 해제
   드래그는 한 번에 하나뿐이라 상태는 파일 스코프 1슬롯(_rs)로 공유한다(구엔진 싱글톤과 동일). */
(function () {
	var RESIZE_PADDING = 5;    // th 가장자리 판정 폭(px) — .groupbar(4px) 핸들 영역 포함(구엔진 2px)
	var MIN_WIDTH = 10;        // 컬럼 최소 폭(px)
	var _rs = null;            // 드래그 상태 { grd, th, startX, startWidth, colIndex }

	function _def(name, fn) {
		Object.defineProperty(Grid.prototype, name, { value: fn, writable: true, configurable: true, enumerable: false });
	}

	/* mousedown 진입점(구 grid_colDown) — 리사이즈 영역이 아니면 아무것도 하지 않는다.
	   잡은 지점을 "경계(왼쪽 th L / 오른쪽 th R)"로 해석하고, flex(auto, §24 _ensureFlexCol) 컬럼의
	   위치에 따라 조절 대상을 정한다. 원칙: ① 잡은 경계가 마우스를 따라가고 ② flex 는 px 로 굳지 않으며
	   ③ 건드리지 않은 컬럼 폭은 변하지 않는다.
	   - flex 가 경계 오른쪽        → L 단독 +d (flex 가 흡수 — 구엔진 방식 그대로)
	   - flex 가 L 자신             → R 단독 -d (역방향 — flex 가 흡수)
	   - flex 가 경계보다 더 왼쪽    → L +d / R -d 쌍 조절 (합계 불변 → flex·나머지 무영향.
	     단독 조절이면 이동량을 왼쪽 flex 가 흡수해 잡은 경계는 안 움직이고 flex/L 경계만 밀린다 —
	     실측 재현: TPL013 8번 우측 핸들을 잡았는데 7번(입력값) 경계가 움직이던 문제) */
	_def('_gridColDown', function (e) {
		var _t = e.target;
		if (!_t || !_t.closest) return;
		if (_t.closest('.moca_grid_sort_btn, .moca_grid_filter_btn')) return;   // 정렬/필터 버튼은 제외
		var _th = _t.closest('th');
		if (!_th) return;
		var _rect = _th.getBoundingClientRect();
		var _offx = e.clientX - _rect.left;
		var _L = null;   // 경계 왼쪽 th
		if (_t.classList && _t.classList.contains('groupbar')) {
			_L = _th;                                   // 우측 핸들(.groupbar) = 자신이 경계 왼쪽
		} else if (_offx < RESIZE_PADDING) {
			_L = _th.previousElementSibling || _th;     // 앞 가장자리 = 이전 컬럼(구엔진 규칙)
		} else if (_offx > _rect.width - RESIZE_PADDING) {
			_L = _th;                                   // 뒤 가장자리 = 자신
		}
		if (!_L) return;
		var _R = _L.nextElementSibling;                 // 경계 오른쪽 th
		if (!_R) return;                                // 마지막 컬럼의 우측 경계(테이블 끝)는 리사이즈 대상 아님
		var _table = _L.closest('table');
		if (!_table) return;
		var _cols = _table.querySelectorAll('col');
		var _iL = Array.prototype.indexOf.call(_L.parentElement.children, _L);
		var _flexIdx = -1;                              // auto(flex) 컬럼 위치 (없으면 -1)
		for (var i = 0; i < _cols.length; i++) {
			if (!_cols[i].style.width) { _flexIdx = i; break; }
		}

		function _item(th, idx, dir) {
			return { th: th, col: _cols[idx] || null, startWidth: th.getBoundingClientRect().width, dir: dir };
		}
		var _items = [];
		if (_flexIdx === _iL) {
			_items.push(_item(_R, _iL + 1, -1));                     // flex 자신 → 오른쪽 컬럼 역방향
		} else if (_flexIdx > _iL || _flexIdx === -1) {
			_items.push(_item(_L, _iL, 1));                          // flex 가 오른쪽(또는 없음) → 왼쪽 단독
		} else {
			_items.push(_item(_L, _iL, 1));                          // flex 가 더 왼쪽 → 쌍 조절
			_items.push(_item(_R, _iL + 1, -1));
		}
		// 이동량 클램프 범위 — 모든 대상 컬럼이 MIN_WIDTH 밑으로 내려가지 않게
		var _minD = -Infinity, _maxD = Infinity;
		for (var j = 0; j < _items.length; j++) {
			var _it = _items[j];
			if (_it.dir > 0) { var lo = MIN_WIDTH - _it.startWidth; if (lo > _minD) _minD = lo; }
			else             { var hi = _it.startWidth - MIN_WIDTH; if (hi < _maxD) _maxD = hi; }
		}
		_rs = { grd: this, startX: e.clientX, items: _items, minD: _minD, maxD: _maxD };
		document.body.style.cursor = 'col-resize';
		this._showDashed(e.clientX);
	});

	/* 세로 점선 가이드라인(구 showDashed/hideDashed) — 그리드 자신의 #lin_dashed 사용(SPA 다중 그리드 안전) */
	_def('_showDashed', function (x) {
		var _d = this.querySelector('#lin_dashed');
		if (!_d) return;
		_d.style.display = 'block';
		_d.style.zIndex = 9999;
		_d.style.position = 'fixed';   // 구엔진과 동일 — 뷰포트 기준 세로 전체
		_d.style.top = '0px';
		_d.style.left = x + 'px';
	});
	_def('_hideDashed', function () {
		var _d = this.querySelector('#lin_dashed');
		if (_d) _d.style.display = 'none';
	});

	/* 클램프된 이동량 — 모든 대상 컬럼이 MIN_WIDTH 를 지키는 범위로 제한 */
	function _clampDelta(e) {
		var _d = e.clientX - _rs.startX;
		if (_d < _rs.minD) _d = _rs.minD;
		if (_d > _rs.maxD) _d = _rs.maxD;
		return _d;
	}

	/* ② 드래그 — 대상 th 폭 라이브 변경(px 컬럼은 col 이 우선이라 가이드라인이 주 피드백, 구엔진 동일) */
	document.addEventListener('mousemove', function (e) {
		if (!_rs) return;
		var _d = _clampDelta(e);
		for (var i = 0; i < _rs.items.length; i++) {
			var _it = _rs.items[i];
			_it.th.style.width = (_it.startWidth + _it.dir * _d) + 'px';
		}
		_rs.grd._showDashed(_rs.startX + _d);   // 가이드라인도 클램프된 경계 위치로
	});

	/* ③ 확정 — colgroup <col> 에 최종 폭 반영(table-layout:fixed 는 col 폭이 컬럼 폭을 결정) */
	document.addEventListener('mouseup', function (e) {
		if (!_rs) return;
		var _d = _clampDelta(e);
		for (var i = 0; i < _rs.items.length; i++) {
			var _it = _rs.items[i];
			if (!_it.col) continue;
			var _base = parseFloat(_it.col.style.width);
			if (isNaN(_base)) _base = _it.startWidth;   // flex 컬럼이 마지막 경계 대상일 때만(px 전환 불가피)
			_it.col.style.width = (_base + _it.dir * _d) + 'px';
			_it.col.setAttribute('data-m-headfit', 'user');   // 사람이 정한 폭 — _fitHeaderCols 가 되돌리지 않는다
		}
		_rs.grd._hideDashed();
		_rs = null;
		document.body.style.cursor = '';
	});
})();

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const GRID_EL_FACADE = Component.buildElementFacade(Grid);

/* displayFunction 별칭 — 행번호(순번) 표시.
   화면에서 <td data-m-displayfunction="moca.$g.rownum"> 로 참조한다(§8-5 window 점경로 해석).
   그리드 id 경로(예: "menuGrid._fn_display_rownum")는 SPA 중복 id·facade this 바인딩 문제로 쓰지 않는다. */
if (window.com) window.moca.$g.rownum = gridProto._fn_display_rownum;

/* ── 테마 전환 시 그리드 선택행 재도색 — 새로고침 없이 테마를 즉시 적용할 때 호출하는 훅
   (현행 헤더 테마 토글(index.html fn_themeChange)은 확인 후 새로고침 방식이라 미사용) ──
   선택행 색은 인라인 스타일로 칠해지므로(엔진 선택 경로), 테마 토글 후에도 이전 테마 색이 남는다.
   "행의 모든 셀에 인라인 배경색" = 선택행 판정(선택 경로가 나머지 전부를 비우므로 유일)으로
   현재 테마 기준 _resolveRowSelectColors 색으로만 다시 칠한다. 선택 상태/이벤트는 불변 */
window.mocaRepaintGridSelections = function () {
	document.querySelectorAll('[data-m-type="grid"]').forEach(function (grdEl) {
		var comp = grdEl._comp;
		if (!comp || !comp._resolveRowSelectColors) return;
		var attrColor = grdEl.getAttribute('data-m-rowselectedcolor') || grdEl.getAttribute('rowselectedcolor');
		var base = (attrColor != null && String(attrColor).trim() !== '') ? attrColor : (comp.rowSelectedColor || '#1090D8');
		var c = comp._resolveRowSelectColors(base);
		grdEl.querySelectorAll('.moca_grid_body tbody tr[data-m-realrowindex]').forEach(function (row) {
			var cells = Array.from(row.children);
			if (cells.length === 0) return;
			var painted = cells.every(function (cell) { return cell.style && cell.style.backgroundColor !== ''; });
			if (!painted) return;
			cells.forEach(function (cell) { cell.style.backgroundColor = c.bg; cell.style.color = c.fg; });
		});
	});
};

/* ── 셀 넘침(fade) 툴팁 — 페이드 처리로 잘린 셀에 hover 시 전체 텍스트 표시 ──
   문서 위임 리스너 1개(그리드별 바인딩 불필요, 재렌더 무관).
   넘침 판정 = 페이드 조건과 동일: td(scroll-state 컨테이너) 또는 내부 div(폴백 브라우저의 자체 클립),
   편집형 input 은 자체 내부 클립이라 input.scrollWidth 로 판정. slim 특수컬럼(scaleX 자체축소)은 제외. */
(function() {
	var _tipEl = null, _curTd = null, _timer = null;
	function _hideTip() {
		if (_timer) { clearTimeout(_timer); _timer = null; }
		_curTd = null;
		if (_tipEl) _tipEl.classList.remove('visible');
	}
	function _isOverflow(td) {
		if (td.scrollWidth > td.clientWidth + 1) return true;                       // scroll-state 경로(div 미클립 → td 로 전파)
		var d = td.firstElementChild;
		return !!(d && d.scrollWidth > d.clientWidth + 1);                          // @supports not 폴백 경로(div 자체 클립)
	}
	document.addEventListener('mouseover', function(e) {
		var td = (e.target && e.target.closest) ? e.target.closest('.moca_grid_body tbody td') : null;
		if (td === _curTd) return;                    // 같은 셀 내부 이동은 무시
		if (!td || td.classList.contains('moca_cell_slim')) { _hideTip(); return; }

		var text = '';
		var inp = td.querySelector('input[type="text"], input:not([type])');
		if (inp) {
			if (inp.scrollWidth > inp.clientWidth + 1) text = inp.value;           // 편집형 셀: 실제 잘릴 때만
		} else if (_isOverflow(td)) {
			text = (td.innerText || '').trim();
		}
		if (!text) { _hideTip(); return; }

		_curTd = td;
		if (_timer) clearTimeout(_timer);
		_timer = setTimeout(function() {
			_timer = null;
			if (!_curTd || !_curTd.isConnected) return;
			if (!_tipEl) {
				_tipEl = document.createElement('div');
				_tipEl.className = 'moca_cell_tooltip';
				document.body.appendChild(_tipEl);
			}
			_tipEl.textContent = text;
			var r = _curTd.getBoundingClientRect();
			_tipEl.style.left = '0px'; _tipEl.style.top = '0px';                   // 폭 측정 전 초기화(뷰포트 제약 방지)
			_tipEl.classList.add('visible');
			var tw = _tipEl.offsetWidth;
			var x = Math.max(4, Math.min(r.left, window.innerWidth - tw - 8));     // 우측 잘림 방지 클램프
			var y = r.bottom + 4;
			if (y + _tipEl.offsetHeight > window.innerHeight - 4) y = r.top - _tipEl.offsetHeight - 4;   // 아래 공간 없으면 위로
			_tipEl.style.left = x + 'px';
			_tipEl.style.top  = y + 'px';
		}, 150);                                       // 셀 훑고 지나갈 때 깜빡임 방지 지연
	});
	document.addEventListener('mouseout', function(e) {
		if (!_curTd) return;
		var to = e.relatedTarget;
		if (!to || !_curTd.contains(to)) _hideTip();   // 셀 밖으로 나가면 닫기
	});
	document.addEventListener('scroll', _hideTip, true);   // 그리드/페이지 스크롤 시 위치 어긋남 방지
	document.addEventListener('mousedown', _hideTip, true);
})();


/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('grid', Grid);

/* ============================================================
   Grid 편집 가드의 디테일 잠금 (2026-09-28, SAM1012·SAM1013)
   마스터에 data-m-editguard="true" data-m-editguardtarget="<디테일 그리드 id>" 를 적으면(1:N 편집 가드 — 아래 절)
   엔진이 디테일 툴바도 맞춘다: 마스터 선택 행이 저장 전(status C)이거나 선택이 없으면 디테일의 [행추가]·[행삭제]·
   화면 버튼(저장 등)을 잠근다(disabled + 까닭 title). 저장 전 부모 키로 디테일을 insert 하면 FK 위반이다.
   관계는 editguardtarget 한 곳에만 적는다 — 디테일 쪽에 속성을 또 두면 사람이 둘 다 기억해야 한다(2026-09-28 지시).
   안내 문구는 마스터의 data-m-editguardlockmsg(선택). id 는 탭마다 겹칠 수 있어 같은 화면(frame) 안에서만 짝짓는다.
   editguardtarget 이 스크립트 표현식이면(그리드 id 가 아니면) 잠금은 하지 않는다(가드만 동작).
   ============================================================ */
(function () {
	var _frameOf = function (el) { return el.closest('[data-m-type="frame"][data-m-scopeid]') || document; };
	var _detailOf = function (master) {
		var tid = (master.getAttribute('data-m-editguardtarget') || '').trim();
		if (!/^[\w-]+$/.test(tid)) return null;
		return _frameOf(master).querySelector('[data-m-type="grid"]#' + CSS.escape(tid));
	};
	var _sync = function (master) {
		if (master.getAttribute('data-m-editguard') !== 'true') return;
		var detail = _detailOf(master);
		if (!detail || detail === master) return;
		var M = master._comp || master;
		var idx = master.getAttribute('data-m-selectedrealrowindex');
		var row = (idx != null && idx !== '' && M.list) ? M.list[idx] : null;
		var msg = !row ? '상위 항목을 먼저 선택하세요.'
		        : (row._system && row._system.status === 'C') ? (master.getAttribute('data-m-editguardlockmsg') || '선택한 상위 항목을 먼저 저장하세요.')
		        : '';
		detail.setAttribute('data-m-masterlocked', msg ? 'true' : 'false');
		var btns = detail.querySelectorAll('[id$="_btn_addrow"], [id$="_btn_delrow"], .grid_btn > button');
		for (var i = 0; i < btns.length; i++) {
			var b = btns[i];
			if (msg) {
				if (!b.hasAttribute('data-m-masterlock')) { b.setAttribute('data-m-masterlock', b.disabled ? 'was' : 'y'); b.setAttribute('data-m-oldtitle', b.title || ''); }
				b.disabled = true; b.title = msg;
			} else if (b.hasAttribute('data-m-masterlock')) {
				if (b.getAttribute('data-m-masterlock') === 'y') b.disabled = false;
				b.title = b.getAttribute('data-m-oldtitle') || '';
				b.removeAttribute('data-m-masterlock'); b.removeAttribute('data-m-oldtitle');
			}
		}
	};
	var _onMasterChange = function (e) {
		var master = e.target && e.target.closest && e.target.closest('[data-m-type="grid"][data-m-editguardtarget]');
		if (master) _sync(master);
	};
	document.addEventListener('moca:rowselect', _onMasterChange);
	document.addEventListener('moca:rowclear', _onMasterChange);
	Grid._syncMasterLock = _sync;
})();

/* ============================================================
   Grid data-m-editguard — 행 이동 시 편집 유실 방지 가드 (opt-in)
   - 단건 refgrid: 목록 Grid 에 data-m-editguard="true". 선택행 status U/C를 감시한다.
   - 1:N: 마스터 Grid 에 data-m-editguard="true" + data-m-editguardtarget="상세GridId".
          상세 Grid getModifiedJSON(C/U/D)을 감시하고 확인 시 변경을 폐기한 뒤 이동한다.
   capture 단계에서 그리드 기본 선택(버블)보다 먼저 차단하므로 화면별 가드 JS가 필요 없다.
   ★ mousedown 에서 건다(2026-09-28, SAM1016) — 편집 셀은 입력칸이라 사람이 누르면 mousedown 순간 포커스가 먼저 가고,
     포커스 처리(_evt_selectFocus)가 선택 행 번호를 새 행으로 바꿔 버린다. 종전엔 click 에서만 걸어 「누른 행 = 현재 행」으로
     보고 통과시켰다 — 스크립트 클릭(포커스 없음)으로는 떴지만 실제 마우스로는 한 번도 안 떴다. mousedown 을 막으면 포커스도
     가지 않는다. 이어지는 click 은 삼킨다(1초 안). click 경로는 스크립트 클릭(.click())용으로 남긴다.
   ============================================================ */
var _mocaEditGuardSwallow = 0;
function _mocaEditGuard(e) {
	var _td = e.target && e.target.closest ? e.target.closest('td') : null;
	if (!_td) return;
	var _gridEl = _td.closest('[data-m-type="grid"][data-m-editguard="true"]');
	if (!_gridEl) return;
	var _tr = _td.closest('tr[data-m-realrowindex]');
	if (!_tr) return;
	var _grd = _gridEl._comp;
	if (!_grd || _grd._editGuardBypass) return;

	var _clickedIdx = _tr.getAttribute('data-m-realrowindex');
	var _currentIdx = _grd.getSelectedRowIndex();
	if (String(_clickedIdx) === String(_currentIdx)) return;
	var _source = _grd._resolveEditGuardTarget();
	if (!_source || typeof _source.getModifiedJSON !== 'function') return;

	var _selfGuard = _source === _grd;
	var _currentRow = (_grd.list && String(_currentIdx).trim() !== '') ? _grd.list[_currentIdx] : null;
	var _currentStatus = (_currentRow && _currentRow._system) ? _currentRow._system.status : '';
	var _dirty = _selfGuard
		? (_currentStatus === 'U' || _currentStatus === 'C')
		: _source.getModifiedJSON().length > 0;
	if (!_dirty) return;

	e.preventDefault();
	e.stopPropagation();
	var _clickedRow = _grd.list ? _grd.list[_clickedIdx] : null;
	var _msg = _gridEl.getAttribute('data-m-editguardmsg')
		|| '수정 중인 내용이 있습니다. 이동하면 변경사항이 사라집니다.<br>계속하시겠습니까?';
	moca.$g.confirm(_msg, function () {
		if (_selfGuard) {
			if (_currentStatus === 'C') _grd.removeRow(_currentIdx);
			else _grd.restoreRow(_currentIdx);
		} else {
			_source._discardModifiedRows();
		}
		var _nextIdx = _grd.list ? _grd.list.indexOf(_clickedRow) : -1;
		if (_nextIdx < 0) return;
		_grd._editGuardBypass = true;
		try {
			_grd.setRowSelect(_nextIdx);
		} finally {
			_grd._editGuardBypass = false;
		}
	});
	return true;
}
document.addEventListener('mousedown', function (e) {
	if (e.button !== 0) return;
	if (_mocaEditGuard(e)) _mocaEditGuardSwallow = Date.now();
}, true);
document.addEventListener('click', function (e) {
	if (_mocaEditGuardSwallow && Date.now() - _mocaEditGuardSwallow < 1000) {   // 막은 mousedown 에 이어지는 click — 행 선택으로 번지지 않게
		_mocaEditGuardSwallow = 0; e.preventDefault(); e.stopPropagation(); return;
	}
	_mocaEditGuardSwallow = 0;
	_mocaEditGuard(e);
}, true);

/* ============================================================
   그리드 필터 팝업(.itemTable) 외부 클릭 시 닫기 — 달력 팝업(inputCalendar)과 동일 규칙(모바일·PC 공통).
   여는 클릭(필터 아이콘)과 팝업 내부 클릭은 _doFilterForSingle 이 moca.$g.stopEvent 로 전파를 끊으므로
   여기 도달하는 click 은 항상 "팝업 밖" — closest 가드는 이중 안전장치다.
   ============================================================ */
document.addEventListener('click', function (e) {
	if (document.querySelector('.itemTable') && !e.target.closest('.itemTable')) {
		document.querySelectorAll('.itemTable').forEach(function (el) { el.remove(); });
	}
});

/* ============================================================
   페이징 모바일 반응형 — CSS 반응형(mobile.css 등 max-width:768px)과 동일한 "뷰포트" 기준.
   getDevice(screen.width)는 모니터 기준이라 PC 에서 창만 줄였을 땐 안 바뀐다 — 화면 레이아웃은
   모바일로 접히는데 페이지번호만 10개로 남는 불일치가 있었다(2026-07-19).
   setNumberListCnt 가 이 mql.matches 로 5개 상한을 판정하고, 경계(768px)를 넘나들면
   아래 change 리스너가 렌더된 numberList 그리드 전부를 재렌더한다.
   ============================================================ */
var MOCA_GRID_MOBILE_MQL = window.matchMedia('(max-width: 768px)');
MOCA_GRID_MOBILE_MQL.addEventListener('change', function () {
	document.querySelectorAll('[data-m-type="grid"] .moca_grid_paging > .num').forEach(function (numEl) {
		var grdEl = numEl.closest('[data-m-type="grid"]');
		var comp = grdEl && grdEl._comp;
		if (comp && comp.totalCnt != null) comp.setNumberListCnt(comp.totalCnt);
	});
});
