
/* ============================================================
   달력 선택가능 일자범위(min/max) — 적용 우선순위(낮→높):
   ① 엔진 기본값(19720101~20401231) ② mconfig.calendarDateRange{min,max} ③ 화면 data-m-datemin/datemax
   input 직접입력(blur)과 달력 팝업 일자선택 두 경로 모두 이 범위로 검증한다.

   규칙 본체는 **moca.$g.date(date.js)** 에 있다 — 붙박이 달력 컴포넌트(calendar)와
   그리드 달력셀도 같은 규약을 쓰므로 한 곳에만 둔다. 아래 둘은 기존 호출부(이 파일 4곳,
   grid.js 1곳)를 위한 얇은 위임이다.
   ============================================================ */
function _calDateRange(_el) { return moca.$g.date.getDateRange(_el); }

function _calDateInRange(_value, _range) { return moca.$g.date.inRange(_value, _range.min, _range.max); }

/* ============================================================
   날짜 타입 — data-m-datetype (2026-07-31 신설)
   "이 달력이 무엇을 고르는가"를 화면이 한 속성으로 선언한다. 값 자릿수·달력 팝업 모드·
   기본 표시형식이 전부 여기서 파생되므로 화면은 타입만 정하면 된다.
     yyyy            연 선택        값 4자리   팝업 연 목록
     yyyyMM          연월 선택      값 6자리   팝업 월 목록
     yyyyMMdd        일자 선택(기본) 값 8자리   팝업 일자 격자
     yyyyMMddHHmm    일시(분)       값 12자리  일자 격자 + 시·분
     yyyyMMddHHmmss  일시(초)       값 14자리  일자 격자 + 시·분·초
   대소문자·구분자는 무시한다("yyyyMMdd hh:mm:ss" = "yyyymmddhhmmss").
   ============================================================ */
var MOCA_CAL_TYPES = {
    'yyyy':           { key: 'yyyy',           digits: 4,  typeIdx: 2, timeParts: 0, fmt: '####' },
    'yyyymm':         { key: 'yyyyMM',         digits: 6,  typeIdx: 1, timeParts: 0, fmt: '####-##' },
    'yyyymmdd':       { key: 'yyyyMMdd',       digits: 8,  typeIdx: 0, timeParts: 0, fmt: '####-##-##' },
    'yyyymmddhhmm':   { key: 'yyyyMMddHHmm',   digits: 12, typeIdx: 0, timeParts: 2, fmt: '####-##-## ##:##' },
    'yyyymmddhhmmss': { key: 'yyyyMMddHHmmss', digits: 14, typeIdx: 0, timeParts: 3, fmt: '####-##-## ##:##:##' }
};
/* 별칭 — 의미로 부르고 싶은 화면용 */
var MOCA_CAL_TYPE_ALIAS = { year: 'yyyy', month: 'yyyymm', date: 'yyyymmdd', day: 'yyyymmdd', datetime: 'yyyymmddhhmmss' };

function _calType(_el) {
    var raw = (_el && _el.getAttribute('data-m-datetype')) || '';
    var key = String(raw).replace(/[^a-zA-Z]/g, '').toLowerCase();
    key = MOCA_CAL_TYPE_ALIAS[key] || key;
    if (MOCA_CAL_TYPES[key]) return MOCA_CAL_TYPES[key];
    if (key !== '') console.warn('inputCalendar data-m-datetype="' + raw + '" — 지원하지 않는 값이라 yyyyMMdd 로 처리합니다.');
    /* datetype 미선언 구화면 호환 — 표시형식으로 판정하던 종전 규칙(#### = 연, ####-## = 연월) 유지 */
    var f = (_el && _el.getAttribute('data-m-displayformat')) || '';
    if (f === '####')    return MOCA_CAL_TYPES['yyyy'];
    if (f === '####-##') return MOCA_CAL_TYPES['yyyymm'];
    return MOCA_CAL_TYPES['yyyymmdd'];
}

/* 표시형식 — 화면 선언(data-m-displayformat) 우선, 없으면 타입 기본형식.
   ⚠ 기본형식은 data-m-datetype 을 선언한 화면에만 준다 — 미선언 구화면은 종전대로
   숫자 그대로 표시해야 회귀가 없다(displayformat 도 datetype 도 없는 화면) */
function _calFmt(_el) {
    var f = _el && _el.getAttribute('data-m-displayformat');
    if (f && f.trim() !== '' && f !== 'null') return f;
    return (_el && _el.getAttribute('data-m-datetype')) ? _calType(_el).fmt : '';
}

/* 값(숫자만)을 타입 자릿수에 맞춘다 — 넘치면 자르고, 모자라면 월·일은 01, 시각은 00 으로 채운다.
   예) yyyyMM 에 '20260715' → '202607' · yyyyMMddHHmmss 에 '20260715' → '20260715000000'
   _isEnd=true(기간의 종료쪽)면 시각을 23:59:59 로 채운다 — 종료가 00:00:00 이면 그 날 하루가
   통째로 조회에서 빠지는 고전적인 off-by-one 이 된다(일자·연월 타입은 영향 없음) */
function _calNormValue(_value, _type, _isEnd) {
    var v = _value == null ? '' : String(_value).replace(/[^0-9]/g, '');
    if (v === '') return '';
    if (v.length >= _type.digits) return v.substring(0, _type.digits);
    if (v.length < 4) return v;
    var pad = '0101' + (_isEnd ? '235959' : '000000');
    return v + pad.substring(v.length - 4, _type.digits - 4);
}

/* 시/분/초 select — 달력 팝업의 시각 선택(단일·기간 공용) */
function _buildTimeSelect(_name, _count, _label, _value, _class) {
    var h = '<select class="' + (_class || ('cmb_hhmmss ' + _name)) + '" data-m-timepart="' + _name + '">';
    for (var i = 0; i < _count; i++) {
        var v = moca.$g.date.pad2(i);
        h += '<option value="' + v + '"' + (String(_value) === v ? ' selected' : '') + '>' + v + '</option>';
    }
    h += '</select>';
    if (_label) h += '<i class="moca_cal_timeunit">' + _label + '</i>';
    return h;
}

/* 기간 달력 좌·우 입력칸 표기 — 달력 단위(0 일자 / 1 연월 / 2 연)에 맞춰 자른다.
   빠른선택(오늘·당월…)이나 초기값은 언제나 일자(yyyymmdd)로 오므로 여기서 단위에 맞춘다 */
function _mcPutText(_typeIdx, _ymd) {
    var d = String(_ymd == null ? '' : _ymd).replace(/[^0-9]/g, '');
    if (d === '') return '';
    if (_typeIdx === 2) return d.substring(0, 4);
    if (_typeIdx === 1) return d.substring(0, 4) + '-' + d.substring(4, 6);
    return d.substring(0, 4) + '-' + d.substring(4, 6) + '-' + d.substring(6, 8);
}

/* 최대기간(maxTerm) 계산용 — 연·연월 값을 그 기간의 실제 시작일/종료일(8자리)로 편다.
   예) 시작 '2026' → 20260101 · 종료 '2026' → 20261231 · 종료 '202602' → 20260228.
   이렇게 펴지 않으면 자릿수가 다른 숫자끼리 비교하게 되어(6자리 vs 8자리) 검사가 무의미해진다 */
function _calSpanDate(_value, _isEnd) {
    var d = String(_value == null ? '' : _value).replace(/[^0-9]/g, '').substring(0, 8);
    if (d.length >= 8) return d;
    if (d.length === 6) return _isEnd ? moca.$g.date.getLastDayOfMonth(d + '01') : d + '01';
    if (d.length === 4) return _isEnd ? d + '1231' : d + '0101';
    return d;
}

/* 기간 달력을 연 컴포넌트를 되찾는다 — 팝업은 body 로 포탈돼 있어 closest 로는 못 올라가므로
   init 이 잡아둔 calViewObj(컴포넌트 내부 div)에서 위로 올라간다.
   ⚠ id 로 document.getElementById 하면 안 된다 — SPA 는 같은 화면이 탭에 여러 번 열릴 수 있어
   같은 id 가 문서에 여럿 존재하고, 그러면 "다른 탭의 달력"에 값이 써진다(실측 사고 2026-07-31, §8) */
function _mcHostEl() {
    var v = multiCalendar.calendarVariable.calViewObj;
    return v ? (v.closest('[data-m-type="inputMultiCalendar"]') || v.parentElement) : null;
}

/* 팝업의 시각 select 3종 → 'HH:mm(:ss)' (timeParts 가 0 이면 빈 문자열) */
function _calTimeText(_rootEl, _timeParts) {
    if (!_timeParts || !_rootEl) return '';
    var g = function (n) {
        var s = _rootEl.querySelector('select[data-m-timepart="' + n + '"]');
        return s ? moca.$g.date.pad2(s.value) : '00';
    };
    return g('hour') + ':' + g('minute') + (_timeParts > 2 ? ':' + g('second') : '');
}

function _calDateRangeMsg(_range) {
    var f = function (s) { return s.substring(0, 4) + '-' + s.substring(4, 6) + '-' + s.substring(6, 8); };
    return '선택 가능한 일자 범위(' + f(_range.min) + ' ~ ' + f(_range.max) + ')를 벗어났습니다.';
}

/* 단일 달력 팝업 닫기(범용) — 폼 inputCalendar 는 컨테이너 facade 의 _closeCalendar 를 쓰지만,
   그리드 inputCalendar 셀의 래퍼 div 에는 facade 가 없다. 동작은 동일(팝업 제거 + 상태 리셋). */
function _mocaCalClose(_calVar) {
    var _pop = document.getElementById(_calVar.id);
    var _parent = _calVar.putObj ? _calVar.putObj.parentElement : null;
    if (_parent != null && typeof _parent._closeCalendar === 'function') {
        _parent._closeCalendar(_pop);
    } else {
        if (_pop) _pop.remove();
        mocaCalendar.calendarVariableResset();
        mocaCalendar.calId = null;
    }
}

/* ============================================================
   inputCalendarProto — Form 인스턴스에 mixin
   ============================================================ */

const inputCalendarProto = {

    _renderInputCalendar () {
		['_renderInputCalendar'];
		var _divObj = this.el;
		var _id = _divObj.id;
		var displayFormat = _divObj.getAttribute("data-m-displayformat");
		var type = _divObj.getAttribute("data-m-type");
		var _html = '';
		var _scopeId = _divObj.getAttribute('data-m-scopeid');
		var defaultValue = _divObj.getAttribute("data-m-defaultvalue");
		if(!defaultValue || defaultValue.trim() == ''){
		    defaultValue = "오늘";
		}
		var ondateSelected = _divObj.getAttribute("data-m-ondateselected");

		var value = "";
		value = this._getFromToByOption(defaultValue).from;
		/* 타입(yyyy/yyyyMM/yyyyMMdd/일시)에 맞춰 초기값 자릿수를 맞춘다 — 기본값은 항상 일자(yyyy-mm-dd)로 오므로
		   연·월 타입이면 잘라내고, 일시 타입이면 시각을 00 으로 채운다 */
		value = _calNormValue(value, _calType(_divObj));
		//var v = $m._getDisplayFormat_value(_comp,_value);
		_html += `<input type="text" class="moca_input" id="sub_${_id}" data-m-ondateselected="${ondateSelected}" data-m-displayformat="${displayFormat}" value="${value}" data-m-comptype="${type}" onfocus="this.setAttribute('data-m-prev',this.value)" onblur="${_id}._setValueByInput(this);" onkeydown="moca.$g.keydown(this,this.value,'');">`;
		_html += `<button type="button" class="moca_ica_btn" onclick="${_scopeId}.get('${_id}')._fn_inputCal(this);">달력선택</button>`;
		_divObj.innerHTML = _html;

		/* 초기값·잠금은 렌더 문자열이 아니라 공개 API 를 한 번 태워서 맞춘다(2026-07-31).
		   종전엔 value 를 그대로 박아 넣어 ① data-m-displayformat 이 초기표시에 안 먹고
		   (setValue 로 바꾸면 그때서야 적용) ② data-m-readonly="true" 가 무시됐다 —
		   둘 다 에러 없이 조용히 무시되던 종류라 화면에서 알아채기 어렵다. */
		/* 표시형식 글자수를 CSS 로 넘긴다 — 폭은 moca.css 가 이 값으로 계산한다(시각 포함 형식이 잘리던 문제).
		   값이 아니라 "형식 길이"라 렌더 시 한 번만 정하면 되고, 화면 인라인 style="width:…" 이 있으면 그쪽이 이긴다 */
		_divObj.style.setProperty('--m-ica-chars', String((_calFmt(_divObj) || '##########').length));
		this.setValue(value);
		if (_divObj.getAttribute('data-m-readonly') === 'true') this.setReadOnly(true);
    },
	
	_renderInputMultiCalendar (_srcId) {
	    ['_renderInputMultiCalendar'];
		let _divObj = this.el;
	    var _id = this.id;
	    // 단일 렌더(_renderInputCalendar)와 동일 — 선언 없이 쓰면 input.js 가 우연히 만든 전역에 의존해
	    // 렌더 순서(멀티캘린더가 첫 컴포넌트)에 따라 ReferenceError 가 났다(2026-07-24)
	    var _scopeId = _divObj.getAttribute('data-m-scopeid');
	    var _maxLength = '';
	    var _style = '';
	    var _width = '';
	    var _class ='';
	    
	    /* 입력 최대길이는 표시형식 길이가 정한다 — 종전엔 '####-##-##' 한 가지만 알아보고,
	       시각 포함 형식 분기는 `_divObj[0]`(undefined) 를 건드려 TypeError 로 죽는 코드였다 */
	    var _displayformat = _calFmt(_divObj);
	    if (_displayformat) _maxLength = 'maxlength="' + _displayformat.length + '"';
	    if (_calType(_divObj).timeParts > 0) _class = 'ica_ipt';
	    var _html = '';
	    _html += '<div id="'+('sub_'+_id)+'" data-m-calendarid="'+_id+'" style="'+_style+'" class="'+_class+'">';
	    _html += '  <input type="text" class="moca_input" type="from" style=""  value="" '+_maxLength+' onfocus="this.setAttribute(\'data-m-prev\',this.value)" onblur="this.closest(\'[data-m-type]\')._chkMultiInput(this)">';
	    _html += '  <i style="position:relative; left:-1px">~</i>';
	    _html += '  <input type="text" class="moca_input" type="to" style=""  value="" '+_maxLength+' onfocus="this.setAttribute(\'data-m-prev\',this.value)" onblur="this.closest(\'[data-m-type]\')._chkMultiInput(this)">';
		_html += `  <button type="button" class="moca_ica_btn" onclick="${_scopeId}.get('${_id}')._fn_inputMultiCal(this);">달력선택</button>`;
	    _html += '</div>';
	    //_divObj.innerHTML = _html;
	    var defaultValue = _divObj.getAttribute("data-m-defaultvalue");
	    if(defaultValue == null){
	        defaultValue = "오늘";
	    }
	    
	    var _showRadioOption = _divObj.getAttribute('data-m-showradiooption');
	    if(_showRadioOption == "true"){
	        var _itemset = _divObj.getAttribute('data-m-selecteritem');
	        var _itemsetArray = _itemset.split(',');
	        _html +='<div class="moca_ica_radio ml5 fl">'
	        for(var i=0; i < _itemsetArray.length; i++){
	            var obj = {};
	            obj.label = _itemsetArray[i];
	            var checkedStr = '';
	            
	            if(i == 0){
	                checkedStr = 'checked';
	                obj.value = 1;
	            }else if(obj.label == defaultValue){
	                checkedStr = 'checked';
	                obj.value = 1;
	            }else{
	                obj.value = 0;      
	            }
	            
	            _html += '<div class="fl"><input type="radio" class="moca_radio_input" name="'+_id+'" id="'+_id+'_'+i+'" value="'+obj.value+'" '+checkedStr+' onclick="this.closest(\'[data-m-type]\').ByRadio(this)">';
	            _html += '<label class="moca_radio_label mr5" for="'+_id+'_'+i+'">'+obj.label+'</label>';
	            _html += '</input></div>';
	        }
	        _html +='</div>'
	    }

	    _divObj.innerHTML = _html;

	    /* 단일과 같은 규칙 — 표시형식 글자수로 입력칸 폭을 정한다(moca.css) */
	    _divObj.style.setProperty('--m-ica-chars', String((_displayformat || '##########').length));

	    var initJson = this._getFromTo(defaultValue);
	    //$('#ipc_3 input')[0].value,to:$('#ipc_3 input')[1].value
	    this.setMultiCalendar(initJson);
	    /* 단일과 같은 이유로 초기 잠금도 여기서 적용한다(선언만 하고 무시되던 것 — 2026-07-31) */
	    if (_divObj.getAttribute('data-m-readonly') === 'true') this.setReadOnly(true);
	    //this.setFromToByMenuId(_id,$m.menuId,_srcId);
	},
	
	_getFromTo (selecterItem,_to_date){
       return this._getFromToByOption(selecterItem,_to_date,this.pageId,this.srcId);
	},
	
	_getFromToByOption (objIndexText,_to_date) { 
	    if(_to_date != null){
	        _to_date = _to_date.replace(/-/g,'');
	    }
	    
	    let now = new Date();
	    let y = now.getFullYear();
	    let m = moca.$g.date.pad2(now.getMonth()+1);
	    let d = moca.$g.date.pad2(now.getDate());
	    let dateStrL = "";
	    let monthStrL = "";
	    let yearStrL = "";
	    
	    let dateStrR = "";
	    let monthStrR = "";
	    let yearStrR = "";
	    
	    let today = moca.$g.date.getToday();
	    let yesterday = moca.$g.date.addDay(moca.$g.date.getToday(), -1);
	    let preWeekBasisDt = moca.$g.date.addDay(today, -7);
	    
	    let startDt = "";
	    let endDt = "";
	    
	    let tempDay = "";
	    
	    switch (objIndexText) {
	    case '오늘' :
	        yearStrL = today.substring(0,4);
	        monthStrL = today.substring(4,6);
	        dateStrL = today.substring(6,8);
	        yearStrR = today.substring(0,4);
	        monthStrR = today.substring(4,6);       
	        dateStrR = today.substring(6,8);
	        break;
	    case '전일' :
	        yearStrL = yesterday.substring(0,4);
	        monthStrL = yesterday.substring(4,6);
	        dateStrL = yesterday.substring(6,8);
	        yearStrR = yesterday.substring(0,4);
	        monthStrR = yesterday.substring(4,6);
	        dateStrR = yesterday.substring(6,8);
	        break;
	    case '금주' :
	        startDt = moca.$g.date.getWeekTerm(today,true);
	        endDt = moca.$g.date.getWeekTerm(today,false);
	        yearStrL = startDt.substring(0,4);
	        monthStrL = startDt.substring(4,6);
	        dateStrL = startDt.substring(6,8);
	        yearStrR = endDt.substring(0,4);
	        monthStrR = endDt.substring(4,6);   
	        dateStrR = endDt.substring(6,8);
	      break;
	    case '전주' :
	        startDt = moca.$g.date.getWeekTerm(preWeekBasisDt,true);
	        endDt = moca.$g.date.getWeekTerm(preWeekBasisDt,false);
	        yearStrL = startDt.substring(0,4);
	        monthStrL = startDt.substring(4,6);
	        dateStrL = startDt.substring(6,8);
	        yearStrR = endDt.substring(0,4);
	        monthStrR = endDt.substring(4,6);
	        dateStrR = endDt.substring(6,8);
	      break;
	    case '당월' :
	        startDt = moca.$g.date.getFirstDayOfMonth(today);
	        endDt = moca.$g.date.getLastDayOfMonth(today);
	        yearStrL = startDt.substring(0,4);
	        monthStrL = startDt.substring(4,6);
	        dateStrL = startDt.substring(6,8);
	        yearStrR = endDt.substring(0,4);
	        monthStrR = endDt.substring(4,6);
	        dateStrR = endDt.substring(6,8);
	      break;
	    case '전월' :
	        tempDay = moca.$g.date.addDay(moca.$g.date.getFirstDayOfMonth(today), -1);
	        startDt = moca.$g.date.getFirstDayOfMonth(tempDay);
	        endDt = moca.$g.date.getLastDayOfMonth(tempDay);
	        yearStrL = startDt.substring(0,4);
	        monthStrL = startDt.substring(4,6);
	        dateStrL = startDt.substring(6,8);
	        yearStrR = endDt.substring(0,4);
	        monthStrR = endDt.substring(4,6);
	        dateStrR = endDt.substring(6,8);        
	      break;
	    case '당분기' :
	        tempDay = moca.$g.date.getQuarterTerm(today);
	        startDt = tempDay['from'];
	        endDt = tempDay['to'];
	        yearStrL = startDt.substring(0,4);
	        monthStrL = startDt.substring(4,6);
	        dateStrL = startDt.substring(6,8);
	        yearStrR = endDt.substring(0,4);
	        monthStrR = endDt.substring(4,6);
	        dateStrR = endDt.substring(6,8);        
	      break;
	    case '전분기' :
	        tempDay = moca.$g.date.getQuarterTerm(moca.$g.date.addDay(moca.$g.date.getQuarterTerm(today)['from'], -1));
	        startDt = tempDay['from'];
	        endDt = tempDay['to'];
	        yearStrL = startDt.substring(0,4);
	        monthStrL = startDt.substring(4,6);
	        dateStrL = startDt.substring(6,8);
	        yearStrR = endDt.substring(0,4);
	        monthStrR = endDt.substring(4,6);
	        dateStrR = endDt.substring(6,8);    
	      break;
	    case '당년' :
	        startDt = moca.$g.date.getFirstDayOfYear(today);
	        endDt = moca.$g.date.getLastDayOfYear(today);
	        yearStrL = startDt.substring(0,4);
	        monthStrL = startDt.substring(4,6);
	        dateStrL = startDt.substring(6,8);
	        yearStrR = endDt.substring(0,4);
	        monthStrR = endDt.substring(4,6);
	        dateStrR = endDt.substring(6,8);    
	      break;
	    case '전년' :
	        tempDay = moca.$g.date.addDay(moca.$g.date.getFirstDayOfYear(today), -1);
	        startDt = moca.$g.date.getFirstDayOfYear(tempDay);
	        endDt = moca.$g.date.getLastDayOfYear(tempDay);
	        yearStrL = startDt.substring(0,4);
	        monthStrL = startDt.substring(4,6);
	        dateStrL = startDt.substring(6,8);
	        yearStrR = endDt.substring(0,4);
	        monthStrR = endDt.substring(4,6);
	        dateStrR = endDt.substring(6,8);
	      break;
	    }

	    if(objIndexText.indexOf('년전') > 0){
	        var year_str = objIndexText.replace(/(^\d+).*?$/g,'$1');
	        var year_num =  -(Number(year_str)*12);
	        if(_to_date == null){
	            endDt = multiCalendar.calendarVariable.calArray[1].dateArray.year+multiCalendar.calendarVariable.calArray[1].dateArray.month+multiCalendar.calendarVariable.calArray[1].dateArray.date;
	        }else{
	            endDt = _to_date;
	        }       
	        
	        if(endDt == ''){
	            yearStrR =  today.substring(0,4);
	            monthStrR = today.substring(4,6);   
	            dateStrR = today.substring(6,8);
	        }else{
	            endDt = endDt.replace(/-/g,'');
	            yearStrR = endDt.substring(0,4);
	            monthStrR = endDt.substring(4,6);
	            dateStrR = endDt.substring(6,8);
	        }
	    
	        tempDay = moca.$g.date.addMonth(yearStrR + monthStrR + dateStrR, year_num);
	        startDt = tempDay;
	        yearStrL = startDt.substring(0,4);
	        monthStrL = startDt.substring(4,6);
	        dateStrL = startDt.substring(6,8);
	    }else if(objIndexText.indexOf('개월') > 0){
	        var month_str = objIndexText.replace(/(^\d+).*?$/g,'$1');
	        var month_num =  -Number(month_str);
	        if(_to_date == null){
	            endDt = multiCalendar.calendarVariable.calArray[1].dateArray.year+multiCalendar.calendarVariable.calArray[1].dateArray.month+multiCalendar.calendarVariable.calArray[1].dateArray.date;
	        }else{
	            endDt = _to_date;
	        }
	        if(endDt == ''){
	            yearStrR =  today.substring(0,4);
	            monthStrR = today.substring(4,6);   
	            dateStrR = today.substring(6,8);
	        }else{
	            endDt = endDt.replace(/-/g,'');
	            yearStrR = endDt.substring(0,4);
	            monthStrR = endDt.substring(4,6);
	            dateStrR = endDt.substring(6,8);
	        }
	        
	        tempDay = moca.$g.date.addMonth(yearStrR + monthStrR + dateStrR, month_num);
	        startDt = tempDay;
	        yearStrL = startDt.substring(0,4);
	        monthStrL = startDt.substring(4,6);
	        dateStrL = startDt.substring(6,8);
	    }else if(objIndexText.indexOf('일전') > 0){
	        var day_str = objIndexText.replace(/(^\d+).*?$/g,'$1');
	        var day_num =  -Number(day_str);
	        if(_to_date == null){
	            endDt = multiCalendar.calendarVariable.calArray[1].dateArray.year+multiCalendar.calendarVariable.calArray[1].dateArray.month+multiCalendar.calendarVariable.calArray[1].dateArray.date;
	        }else{
	            endDt = _to_date;
	        }
	        if(endDt == ''){
	            yearStrR =  today.substring(0,4);
	            monthStrR = today.substring(4,6);   
	            dateStrR = today.substring(6,8);
	        }else{
	            endDt = endDt.replace(/-/g,'');
	            yearStrR = endDt.substring(0,4);
	            monthStrR = endDt.substring(4,6);
	            dateStrR = endDt.substring(6,8);
	        }

	        tempDay = moca.$g.date.addDay(yearStrR+monthStrR+dateStrR, day_num);
	        startDt = tempDay;
	        yearStrL = startDt.substring(0,4);
	        monthStrL = startDt.substring(4,6);
	        dateStrL = startDt.substring(6,8);
	    }else if(objIndexText.indexOf('일후') > 0){
	        var day_str = objIndexText.replace(/(^\d+).*?$/g,'$1');
	        var day_num =  Number(day_str);
	        if(_to_date == null){
	            startDt = multiCalendar.calendarVariable.calArray[0].dateArray.year+multiCalendar.calendarVariable.calArray[0].dateArray.month+multiCalendar.calendarVariable.calArray[0].dateArray.date;
	        }else{
	            startDt = _to_date;
	        }
	        if(startDt == ''){
	            yearStrL =  today.substring(0,4);
	            monthStrL = today.substring(4,6);   
	            dateStrL = today.substring(6,8);
	        }else{
	            endDt = startDt.replace(/-/g,'');
	            yearStrL = startDt.substring(0,4);
	            monthStrL = startDt.substring(4,6);
	            dateStrL = startDt.substring(6,8);
	        }

	        tempDay = moca.$g.date.addDay(yearStrL+monthStrL+dateStrL, day_num);
	        endDt= tempDay;
	        yearStrR = endDt.substring(0,4);
	        monthStrR = endDt.substring(4,6);
	        dateStrR = endDt.substring(6,8);
	    }
	    var reObj ={};
	    reObj["yearStrL"] = yearStrL;
	    reObj["monthStrL"] = monthStrL;
	    reObj["dateStrL"] = dateStrL;
	    
	    reObj["yearStrR"] = yearStrR;
	    reObj["monthStrR"] = monthStrR;
	    reObj["dateStrR"] = dateStrR;
	    
	    var df = "-";
	    reObj["from"] = yearStrL+ df +monthStrL+ df + dateStrL;
	    reObj["to"] = yearStrR+ df +monthStrR+ df + dateStrR;
	    return reObj;
	},

	_fn_inputCal (_thisObj) {
	    ['input calendar열기'];
		event.stopPropagation();
	    if (mocaCalendar.calId == null) {
	        const val  = _thisObj.previousElementSibling.value;
	        /* 달력 모드(일자격자/월목록/연목록)와 시각선택 유무는 data-m-datetype 이 정한다.
	           datetype 미선언 화면은 _calType 안에서 종전 displayformat 규칙으로 판정된다 */
	        const _t   = _calType(this.el);
	        let _calId = this.id;
	        mocaCalendar.init(val, _thisObj, _t.typeIdx, _calId, { timeParts: _t.timeParts });
	    } else {
	        // body 로 포탈된 팝업을 추적 참조로 제거 (컨테이너 내부 조회로는 못 찾음)
	        if (mocaCalendar.calendarVariable.obj) mocaCalendar.calendarVariable.obj.remove();
	        mocaCalendar.calendarVariableResset();
	        mocaCalendar.calId = null;
	    }
	},
	
	_fn_inputMultiCal (_thisObj) {
	    ['input MultiCalendar열기'];
	    event.stopPropagation();
	    let calTag = _thisObj.closest('div [data-m-type="inputMultiCalendar"]');
	    let opt = {};
		let iptCalObjs = _thisObj.closest('div [data-m-type="inputMultiCalendar"]').querySelectorAll(".moca_input");
	    let val1 = iptCalObjs[0].value;
	    let val2 = iptCalObjs[1].value;
	    
	    if(multiCalendar.calId == null){
	        multiCalendar.calId = calTag.getAttribute("id");
	    //if(val1 != null || val2 != null){
	        /* 단일과 같은 규칙 — data-m-datetype 이 달력 모드(일자/월/연)와 시각선택 유무를 정한다 */
	        var _t = _calType(calTag);
	        var typeIdx = _t.typeIdx;
	        var selecterItem = calTag.getAttribute("data-m-selecteritem");
	        var defaultValue = calTag.getAttribute("data-m-defaultvalue");
	        var maxTermByMonth = calTag.getAttribute("data-m-maxtermbymonth");
	        var maxTermByDay = calTag.getAttribute("data-m-maxtermbyday");
	        var maxTermByYear = calTag.getAttribute("data-m-maxtermbyyear");
	        
	        opt['from'] = val1;
	        opt['to'] = val2;
	        opt['calType'] = typeIdx;
	        opt['timeParts'] = _t.timeParts;
	        opt['thisObj'] = _thisObj;
	        /* ⚠ 키는 init/확인버튼이 읽는 이름 그대로여야 한다 — 종전엔 'data-m-maxtermbyday' 처럼
	           속성명으로 담아 두고 읽기는 opt.maxTermByDay 로 해서 최대기간 검사가 조용히 통과했다(2026-07-31 수정) */
	        opt['selecterItem'] = selecterItem;
	        opt['defaultValue'] = defaultValue;
	        opt['maxTermByMonth'] = Number(maxTermByMonth) || 0;
	        opt['maxTermByDay'] = Number(maxTermByDay) || 0;
	        opt['maxTermByYear'] = Number(maxTermByYear) || 0;
	        opt['target'] = _thisObj.closest('div[data-m-type="inputMultiCalendar"]');
	        multiCalendar.init(opt);
	    }else{
	        document.querySelectorAll('.moca_calendar_fromto').forEach(el => el.remove());
	        multiCalendar.calId = null;
	    }
	},
	
    /* 현재 값(숫자만) 반환 — 자릿수는 data-m-datetype 을 따른다
       (yyyy 4 · yyyyMM 6 · yyyyMMdd 8(기본) · yyyyMMddHHmm 12 · yyyyMMddHHmmss 14).
       미설정 시 입력창 숫자만 추출 */
    getValue () {
        /* 기간 — {from, to}. 종전에는 첫 input(시작일)만 돌려줘 종료일을 읽을 길이 없었고, 화면·템플릿이
           내부 input 두 개를 DOM 으로 직접 읽었다(2026-09-26 — AI 점검이 이를 결함으로 지적하자 작업이 없는 API 를
           찾아 같은 검색을 30번 되풀이, 한 판 20분). 읽기는 getFrom/getTo/getValue 가 전부다. */
        if (this._isMulti()) return { from: this.getFrom(), to: this.getTo() };
        var v = this.el.getAttribute('data-m-value') || '';
        if (v) return v;
        var input = this.el.querySelector('input[type=text]');
        return input ? String(input.value).replace(/[^0-9]/g, '') : '';
    },

    /* 내부 input blur 확정 경로(단일) — 일자범위(min/max) 검사 후 setValue. 위반 시 focus 시점 값(data-m-prev,
       첫 커밋 전 초기 렌더값 커버) → 이전 확정값(data-m-text) 순으로 복원.
       프로그램 경로(setValue 직접 호출·form 데이터 바인딩)는 검증하지 않는다 — 사용자 입력 2경로만 검증 */
    _setValueByInput (_input) {
        var r = _calDateRange(this.el);
        var v = String(_input.value).replace(/[^0-9]/g, '');
        if (v && !_calDateInRange(v, r)) {
            moca.$g.error(_calDateRangeMsg(r));
            _input.value = _input.getAttribute('data-m-prev') || this.el.getAttribute('data-m-text') || '';
            return;
        }
        this.setValue(_input.value);
    },

    /* multiCalendar 내부 from/to input blur — 단건 일자범위 검사, 위반 시 focus 시점 값(data-m-prev) 복원 */
    _chkMultiInput (_input) {
        var r = _calDateRange(this.el);
        var v = String(_input.value).replace(/[^0-9]/g, '');
        if (v && !_calDateInRange(v, r)) {
            moca.$g.error(_calDateRangeMsg(r));
            _input.value = _input.getAttribute('data-m-prev') || '';
        }
    },

    /* 특정 value 선택 및 input 표시값 설정 */
    /* 값 설정 — 숫자만 저장 + data-m-displayformat(#마스크) 적용해 표시.
       내부 input 의 인라인 onblur(_setValueByInput 경유) 경로도 이 메서드로 들어온다 */
    /* 값(yyyyMMdd 또는 구분자 섞인 문자열) → data-m-displayformat 표시문자열.
       단일(setValue)과 기간(setFrom/setTo/setMultiCalendar)이 같은 규칙을 쓰도록 한 곳에 둔다
       (종전엔 단일만 포맷을 적용해, 같은 화면에서 단일은 2026/07/31 · 기간은 20260731 로 갈렸다 — 2026-07-31) */
    _dispFmt (_value, _isEnd) {
        var v = _calNormValue(_value, _calType(this.el), _isEnd);
        var fmt = _calFmt(this.el);
        if (!fmt || !v) return v;
        var i = 0;
        return fmt.replace(/#/g, function () { return v.charAt(i++) || ''; });
    },

    /* 기간 달력인가 — 한 클래스가 inputCalendar·inputMultiCalendar 두 타입을 맡는다 */
    _isMulti () {
        return this.el.getAttribute('data-m-type') === 'inputMultiCalendar';
    },

    /* 기간 input 하나의 값(숫자만, getValue 와 같은 규칙) — 0=시작 · 1=종료 */
    _multiPart (_idx) {
        var inputs = this.el.querySelectorAll('input');
        var input = inputs[_idx];
        return input ? String(input.value).replace(/[^0-9]/g, '') : '';
    },

    /* 기간(멀티) 시작일 — 숫자만. 단일 달력이면 getValue() 와 같다 */
    getFrom () {
        return this._isMulti() ? this._multiPart(0) : this.getValue();
    },

    /* 기간(멀티) 종료일 — 숫자만. 단일 달력이면 getValue() 와 같다 */
    getTo () {
        return this._isMulti() ? this._multiPart(1) : this.getValue();
    },

    setValue (_value) {
        var el = this.el;
        /* 기간 — {from, to} 를 받는다(getValue 결과를 그대로 되넣을 수 있게). 문자열이면 빈 값은 둘 다 비우고,
           그 밖은 시작일로 본다(폼 reset·setRowJSON 이 문자열 하나를 넘기는 종전 경로 호환). */
        if (this._isMulti()) {
            if (_value && typeof _value === 'object') { this.setMultiCalendar({ from: _value.from || '', to: _value.to || '' }); return; }
            if (_value == null || String(_value) === '') { this.setMultiCalendar({ from: '', to: '' }); return; }
            this.setFrom(_value);
            return;
        }
        var v  = _calNormValue(_value, _calType(el));
        el.setAttribute('data-m-value', v);
        var disp = this._dispFmt(v);
        el.setAttribute('data-m-text', disp);
        var input = el.querySelector('input[type=text]');
        if (input) input.value = disp;
    },

	setFrom (_val){
		if(this.getAttribute('data-m-type') == "inputMultiCalendar"){
			let inputs = this.querySelectorAll('input');
			inputs[0].value = this._dispFmt(_val);
		}
	},

	setTo (_val){
		if(this.getAttribute('data-m-type') == "inputMultiCalendar"){
			let inputs = this.querySelectorAll('input');
			/* 종료쪽이라 시각을 채울 때 23:59:59 를 쓴다(일자·연월 타입은 무영향) */
			inputs[1].value = this._dispFmt(_val, true);
		}
	},

    /* readOnly 전환 — 내부 input(단일/기간) + 달력버튼 토글 (인스턴스 모델: this=컴포넌트, this.el=div) */
    setReadOnly (_bool) {
        var el = this.el;
        var inputs = el.querySelectorAll('input');
        for (var i = 0; i < inputs.length; i++) {
            if (_bool) inputs[i].setAttribute('readonly', '');
            else       inputs[i].removeAttribute('readonly');
        }
        var btn = el.querySelector('.moca_ica_btn');
        if (btn) btn.disabled = !!_bool;
        if (_bool) el.setAttribute('data-m-readonly', 'true');
        else       el.removeAttribute('data-m-readonly');
    },
	
	setMultiCalendar (initJson) {
	    ['setMultiCalendar setValue'];
		if(this.getAttribute('data-m-type') == "inputMultiCalendar"){
			let inputs = this.querySelectorAll('input');
		    inputs[0].value = this._dispFmt(initJson.from);
		    inputs[1].value = this._dispFmt(initJson.to, true);   /* 종료쪽 = 23:59:59 (setTo 와 동일 규칙) */
		}
	},

    /* itemset 교체 후 재렌더 */
	
	_iptCalSelect (_iptCalId,_iptId,_dt) {
	    ['input calendar열기'];
	    if(_dt != null){
	        _iptId.value = this._getDisplayFormat_value(_iptId.parentElement,_dt); 
	    }
	    this._closeCalendar(document.getElementById(_iptCalId.id));
	},

	_closeCalendar (_obj) {
	    _obj.remove();
	    mocaCalendar.calendarVariableResset();
	    mocaCalendar.calId = null;
	},

	_closeMultiCalendar (_obj) {
	    _obj.remove();
	    multiCalendar.calendarVariableResset();
	    multiCalendar.calId = null;
	},

	

};

/*
 * InputCalendar — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 * data-m-type 에 따라 단일(inputCalendar)/기간(inputMultiCalendar) 렌더.
 */
class InputCalendar extends Component {
	/* 정체성 클래스(§25-2) — Component 생성자가 화면 class 와 무관하게 항상 붙인다.
	   스타일 규칙이 .moca_ica 를 요구하므로 빠지면 테마가 안 먹는다. 화면은 적지 않아도 된다. */
	static identityClass = 'moca_ica';
	static fieldWidth = true;   // data-m-width 로 폭을 고른다(Component._applyFieldWidth)

	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, INPUTCALENDAR_EL_FACADE);
		div._comp = this;
		let _type = div.getAttribute('data-m-type');
		if(_type == 'inputCalendar'){
			this._renderInputCalendar();
		}else if(_type == 'inputMultiCalendar'){
			this._renderInputMultiCalendar();
		}
	}
}

for (const _k of Object.keys(inputCalendarProto)) {
	Object.defineProperty(InputCalendar.prototype, _k, {
		value: inputCalendarProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

const INPUTCALENDAR_EL_FACADE = Component.buildElementFacade(InputCalendar);

/* ============================================================
   달력 팝업 배치 — body 포탈 + viewport 고정
   컨테이너(form/패널)의 overflow 클리핑·stacking 밖으로 꺼내 항상 온전히 보이게 한다.
   _popup 은 이미 document.body 에 append + position:fixed 로 세팅된 상태로 넘어온다.
   ============================================================ */
function _positionCalendarFixed(_popup, _targetEl) {
    var rect = _targetEl.getBoundingClientRect();
    var w    = _popup.offsetWidth;
    var h    = _popup.offsetHeight;
    var vw   = window.innerWidth;
    var vh   = window.innerHeight;

    if (moca.$g.getDevice() !== 'pc') {
        // 모바일: 화면 정중앙(뷰포트 기준 — fixed 라 스크롤 보정 불필요)
        _popup.classList.add('vertical');
        w = _popup.offsetWidth; h = _popup.offsetHeight;
        _popup.style.top  = Math.max(4, (vh - h) / 2) + 'px';
        _popup.style.left = Math.max(4, (vw - w) / 2) + 'px';
        return;
    }

    // 세로: 기본 입력칸 아래, 아래 공간 부족하고 위가 더 넓으면 위로 펼침
    var top = rect.bottom + 2;
    var spaceBelow = vh - rect.bottom;
    var spaceAbove = rect.top;
    if (h + 2 > spaceBelow && spaceAbove > spaceBelow) {
        top = Math.max(4, rect.top - h - 2);
    }
    // 가로: 기본 좌측정렬, 오른쪽으로 넘치면 뷰포트 안으로 당김
    var left = rect.left;
    if (left + w > vw) left = Math.max(4, vw - w - 4);

    _popup.style.top  = top  + 'px';
    _popup.style.left = left + 'px';
}

/* ============================================================
   mocaCalendar — 단일 날짜 달력
   ============================================================ */
var mocaCalendar = {
    calId: null,

    calendarVariable: {
        id:             '',
        obj:            null,
        putObj:         null,
        selectDay:      '',
        selectDigits:   '',   /* 선택값(숫자만) — 재렌더 때 선택표시 복원용 */
        dateArray:      { year: '', month: '', date: '', hour: '', minute: '', second: '' },
        type:           0,
        returnDateType: 0,
        timeParts:      0,    /* 0=날짜만 · 2=시:분 · 3=시:분:초 (data-m-datetype 파생) */
        range:          null, /* 선택가능 일자범위 {min,max} — 범위 밖 칸을 렌더 때 잠그는 데 쓴다 */
    },

    /* _opt.timeParts — 시각 선택(시/분/초) 노출 여부. 지정 시 일자 클릭은 "선택"만 하고
       확인 버튼으로 확정한다(시각을 고른 뒤 닫히도록) */
    init(_dt, _thisObj, typeIdx, _calId, _opt) {
        mocaCalendar.calId = 'open';
        const _timeParts = (_opt && Number(_opt.timeParts)) || 0;
        mocaCalendar.calendarVariable.type           = typeIdx;
        mocaCalendar.calendarVariable.returnDateType = typeIdx;
        mocaCalendar.calendarVariable.timeParts      = _timeParts;
        /* 범위 속성 호스트 — 폼은 컴포넌트 div, 그리드 셀은 래퍼 div(data-m-calhost) */
        mocaCalendar.calendarVariable.range = _calDateRange(
            _thisObj.closest('[data-m-type=inputCalendar],[data-m-calhost]')
        );

        /* 현재값 파싱 — 표시형식이 무엇이든(2026-07-31 · 2026/07/31 14:30:00 · 202607) 숫자만 뽑아
           앞에서부터 연·월·일·시·분·초로 읽는다. 값이 없으면 오늘/현재시각 */
        const _now = new Date();
        const _dv  = String(_dt == null ? '' : _dt).replace(/[^0-9]/g, '');
        const _has = _dv.length >= 4;
        const _cv  = mocaCalendar.calendarVariable;
        _cv.dateArray.year   = _has ? _dv.substring(0, 4) : String(_now.getFullYear());
        _cv.dateArray.month  = (_dv.substring(4, 6) || moca.$g.date.pad2(_now.getMonth() + 1));
        _cv.dateArray.date   = (_dv.substring(6, 8) || moca.$g.date.pad2(_now.getDate()));
        _cv.dateArray.hour   = (_dv.substring(8, 10)  || moca.$g.date.pad2(_now.getHours()));
        _cv.dateArray.minute = (_dv.substring(10, 12) || moca.$g.date.pad2(_now.getMinutes()));
        _cv.dateArray.second = (_dv.substring(12, 14) || '00');
        _cv.selectDigits     = _has ? _dv : '';
        _cv.selectDay        = _has ? (_cv.dateArray.year + '-' + _cv.dateArray.month + '-' + _cv.dateArray.date) : '';

        const d       = new Date();
        const nowtime = String(d.getFullYear())
                      + moca.$g.date.pad2(d.getDate())
                      + moca.$g.date.pad2(d.getMonth() + 1)
                      + moca.$g.date.pad2(d.getHours())
                      + moca.$g.date.pad2(d.getMinutes())
                      + moca.$g.date.pad2(d.getSeconds())
                      + d.getMilliseconds()
                      + d.getDay();
        const messageboxId = 'INPUTCAL_' + nowtime;
        mocaCalendar.calendarVariable.id = messageboxId;

        const tmp = document.createElement('div');
        tmp.id        = messageboxId;
        tmp.className = 'moca_calendar';
        tmp.setAttribute('role', 'calendar');
		tmp.setAttribute('data-m-calendarid', _calId);
        let calHtml = '';
        calHtml += '<div class="moca_calendar_header">';
        calHtml += '  <button type="button" class="moca_calendar_btn_prev" data-m-calendarid="' + messageboxId + '">이전</button>';
        calHtml += '  <button type="button" class="moca_calendar_dynamic" data-m-calendarid="' + messageboxId + '">';
        calHtml += '    <span class="moca_calendar_year">2019년</span>';
        calHtml += '    <span class="moca_calendar_month">8월</span>';
        calHtml += '  </button>';
        calHtml += '  <button type="button" class="moca_calendar_btn_next" data-m-calendarid="' + messageboxId + '">다음</button>';
        calHtml += '</div>';
        calHtml += '<div class="moca_calendar_body">';
        calHtml += mocaCalendar.calendarLayout(mocaCalendar.calendarVariable.type);
        calHtml += '</div>';
        /* 시각 선택 줄 — data-m-datetype 에 시각이 포함된 달력에만 붙는다 */
        if (_timeParts > 0) {
            calHtml += '<div class="moca_calendar_time">';
            calHtml += _buildTimeSelect('hour',   24, '시', _cv.dateArray.hour,   'cmb_hhmmss hour tac');
            calHtml += _buildTimeSelect('minute', 60, '분', _cv.dateArray.minute, 'cmb_hhmmss minute tac');
            if (_timeParts > 2) calHtml += _buildTimeSelect('second', 60, '초', _cv.dateArray.second, 'cmb_hhmmss second tac');
            calHtml += '</div>';
        }
        calHtml += '<div class="moca_calendar_footer">';
        calHtml += '  <div class="lta"><button class="moca_calendar_btn_today" data-m-calendarid="' + messageboxId + '">오늘</button></div>';
        calHtml += '  <div class="rta"><button class="moca_calendar_btn_cancel">취소</button>';
        /* 시각까지 고르는 달력은 일자 클릭만으로 닫지 않는다 → 확정 버튼 필요 */
        if (_timeParts > 0) calHtml += '<button class="moca_calendar_btn_ok" data-m-calendarid="' + messageboxId + '">확인</button>';
        calHtml += '</div>';
        calHtml += '</div>';
        tmp.innerHTML = calHtml;

        // 팝업을 body 로 포탈 → 폼/패널의 overflow 클리핑·stacking 밖으로 꺼내 항상 온전히 보이게 함
        // 그리드 inputCalendar 셀(래퍼 div, data-m-calhost)에서 열리면 컴포넌트 컨테이너가 없다 — 부모로 대체
        const _container = _thisObj.closest('div[data-m-type="inputCalendar"]') || _thisObj.parentElement;
        document.body.appendChild(tmp);
        tmp.style.position = 'fixed';
        tmp.style.zIndex   = '99000';
        mocaCalendar.calendarVariable.obj    = tmp;
        mocaCalendar.calendarVariable.putObj = _thisObj.previousElementSibling;

        _positionCalendarFixed(tmp, _container);

        /* 값 파싱은 위(HTML 조립 전)에서 끝났다 — 시각 select 초기값이 필요하기 때문 */

        mocaCalendar.dateViewSetting(
            tmp.querySelector('.moca_calendar_btn_prev'),
            mocaCalendar.calendarVariable
        );
        mocaCalendar.initEvent(messageboxId);
    },

    calendarVariableResset() {
        mocaCalendar.calendarVariable.id             = '';
        mocaCalendar.calendarVariable.obj            = null;
        mocaCalendar.calendarVariable.putObj         = null;
        mocaCalendar.calendarVariable.selectDay      = '';
        mocaCalendar.calendarVariable.selectDigits   = '';
        mocaCalendar.calendarVariable.dateArray.year  = '';
        mocaCalendar.calendarVariable.dateArray.month = '';
        mocaCalendar.calendarVariable.dateArray.date  = '';
        mocaCalendar.calendarVariable.dateArray.hour   = '';
        mocaCalendar.calendarVariable.dateArray.minute = '';
        mocaCalendar.calendarVariable.dateArray.second = '';
        mocaCalendar.calendarVariable.type            = 0;
        mocaCalendar.calendarVariable.timeParts       = 0;
        mocaCalendar.calendarVariable.range           = null;
    },

    dateSetting(calendarVariable, callBackFunc, callBackFunc2, objIndex) {
        const calObj = calendarVariable.obj;
        const body   = calObj.querySelector('.moca_calendar_body');
        body.innerHTML = '';
        body.innerHTML = mocaCalendar.calendarLayout(calendarVariable.type);

        /* 연·월을 글자로 맞춘다 — 둘 다 숫자로 들어오면 yr + mo 가 덧셈(2026+11=2037)이 돼 엉뚱한 달을 그렸다(2026-11-11 위드플랜 「10월→11월→10월 날짜가 안 맞음」) */
        const yr   = String(calendarVariable.dateArray.year);
        const mo   = moca.$g.date.pad2(calendarVariable.dateArray.month);
        const type = calendarVariable.type;

        switch (type) {
            case 0: {
                const dateStr    = yr + mo + '01';
                const monthDays  = moca.$g.date.getMonthDays(dateStr);
                const beforeDays = moca.$g.date.getMonthDays(moca.$g.date.addMonth(dateStr, -1).substr(0, 6));
                const weekNo     = moca.$g.date.getDow(dateStr);
                let dayCnt  = 1;
                let overDay = 1;
                const tbody = calObj.querySelector('tbody');
                if (tbody) {
                    Array.from(tbody.children).forEach((row, i1) => {
                        Array.from(row.children).forEach((cell, i2) => {
                            cell.className = '';
                            if (i1 === 0) {
                                if (i2 < weekNo) {
                                    const prevDay = beforeDays - (weekNo - i2 - 1);
                                    cell.textContent = prevDay;
                                    cell.setAttribute('data-m-index', prevDay);
                                    cell.setAttribute('aria-hidden', 'true');
                                    cell.classList.add('moca_calendar_holiday', 'moca_calendar_date_disabled', 'moca_calendar_date_prev_month');
                                } else {
                                    if (i2 === 0) cell.classList.add('moca_calendar_holiday');
                                    cell.innerHTML = '<button aria-pressed="false" type="button">' + dayCnt + '</button>';
                                    cell.setAttribute('data-m-index', dayCnt);
                                    dayCnt++;
                                }
                            } else {
                                if (dayCnt <= monthDays) {
                                    if (i2 === 0) cell.classList.add('moca_calendar_holiday');
                                    cell.innerHTML = '<button aria-pressed="false" type="button">' + dayCnt + '</button>';
                                    cell.setAttribute('data-m-index', dayCnt);
                                    dayCnt++;
                                } else {
                                    cell.textContent = overDay;
                                    cell.setAttribute('data-m-index', overDay);
                                    cell.classList.add('moca_calendar_date_disabled', 'moca_calendar_date_next_month');
                                    cell.setAttribute('aria-hidden', 'true');
                                    overDay++;
                                }
                            }
                        });
                    });
                }
                break;
            }
            case 1:
                break;
            case 2:
                calObj.querySelectorAll('.moca_calendar_body button').forEach((btn, i) => {
                    const val = Number(yr) + i - 11;
                    btn.parentElement.setAttribute('data-m-index', val);
                    btn.textContent = val;
                });
                break;
        }

        mocaCalendar.calendarMonthYearBtnEventSetting(calendarVariable, callBackFunc, callBackFunc2, objIndex);
        mocaCalendar.toDaySetting(calendarVariable);
        mocaCalendar.applyRangeDisable(calendarVariable);
    },

    /* 선택가능 일자범위(data-m-datemin/datemax · mconfig.calendarDateRange) 밖은 아예 못 고르게 막는다.
       고르고 나서 alert 로 되돌리는 것보다 애초에 눌리지 않는 편이 낫다 — alert 검증은 직접입력용 안전망으로 남는다.
       일자격자·월목록·연목록 모두 같은 규칙이고, 이동(이전/다음)·[오늘]도 갈 곳이 범위 밖이면 잠근다.
       단일·기간 공용(기간도 mocaCalendar.dateSetting 을 거친다) — cv.obj 가 단일은 팝업 루트, 기간은 한쪽 달력 */
    applyRangeDisable(cv) {
        const r = cv && cv.range;
        if (!r || !cv.obj) return;
        const two  = function (v) { return moca.$g.date.pad2(v); };
        const yr   = String(cv.dateArray.year).trim();
        const mo   = two(String(cv.dateArray.month).trim());
        const lock = function (el, inRange) {
            if (inRange) return;
            el.classList.add('moca_calendar_date_disabled');
            el.setAttribute('aria-disabled', 'true');
            const b = el.querySelector('button');
            if (b) b.disabled = true;
        };

        if (cv.type === 0) {
            cv.obj.querySelectorAll('.moca_calendar_body td').forEach(function (td) {
                /* 앞뒤 달 자리채움 칸은 이미 비활성 */
                if (td.classList.contains('moca_calendar_date_prev_month') || td.classList.contains('moca_calendar_date_next_month')) return;
                const d = td.getAttribute('data-m-index');
                if (!d) return;
                lock(td, _calDateInRange(yr + mo + two(d), r));
            });
        } else {
            cv.obj.querySelectorAll('.moca_calendar_body li').forEach(function (li) {
                const btn = li.querySelector('button');
                if (!btn) return;
                const t = btn.textContent.trim();
                lock(li, _calDateInRange(cv.type === 1 ? (yr + two(t)) : t, r));
            });
        }

        /* 이동 버튼 — 넘어갈 기간이 통째로 범위 밖이면 잠근다(범위 밖을 헤매지 않게) */
        const y = Number(cv.dateArray.year), m = Number(cv.dateArray.month);
        let prevEdge = '', nextEdge = '';
        if (cv.type === 0) {
            const pm = (m === 1) ? { y: y - 1, m: 12 } : { y: y, m: m - 1 };
            const nm = (m === 12) ? { y: y + 1, m: 1 } : { y: y, m: m + 1 };
            prevEdge = moca.$g.date.getLastDayOfMonth(String(pm.y) + two(pm.m) + '01');   /* 이전 달의 마지막 날 */
            nextEdge = String(nm.y) + two(nm.m) + '01';                                    /* 다음 달의 첫 날 */
        } else if (cv.type === 1) {
            prevEdge = String(y - 1) + '1231';
            nextEdge = String(y + 1) + '0101';
        } else {
            prevEdge = String(y - 12) + '1231';   /* 이전 12년 창의 마지막 해 */
            nextEdge = String(y + 1) + '0101';    /* 다음 12년 창의 첫 해 */
        }
        const pb = cv.obj.querySelector('.moca_calendar_btn_prev');
        const nb = cv.obj.querySelector('.moca_calendar_btn_next');
        if (pb) pb.disabled = (prevEdge < r.min);
        if (nb) nb.disabled = (nextEdge > r.max);

        /* [오늘] — 오늘이 범위 밖이면 누를 수 없다(누르면 어차피 거부된다) */
        const tb = cv.obj.querySelector('.moca_calendar_btn_today');
        if (tb) tb.disabled = !_calDateInRange(moca.$g.date.getToday(), r);
    },

    toDaySetting(calendarVariable) {
        const now  = new Date();
        const year = String(now.getFullYear());
        const mon  = moca.$g.date.pad2(now.getMonth() + 1);
        const day  = moca.$g.date.pad2(now.getDate());

        /* 선택값은 숫자열 하나로 본다(yyyy · yyyyMM · yyyyMMdd[HHmmss] 공통) — 연/월 모드에서도
           "지금 선택된 값"이 표시되도록. selectDigits 가 없는 호출부(multiCalendar)는 selectDay 에서 뽑는다 */
        const sel = String(calendarVariable.selectDigits || calendarVariable.selectDay || '').replace(/[^0-9]/g, '');
        const y = sel.substring(0, 4), m = sel.substring(4, 6), d = sel.substring(6, 8);

        const obj = calendarVariable.obj;
        switch (calendarVariable.type) {
            case 0:
                if (calendarVariable.dateArray.year == year && calendarVariable.dateArray.month == mon) {
                    const todayCell = obj.querySelector('td[data-m-index="' + day + '"]');
                    if (todayCell) todayCell.classList.add('moca_calendar_today');
                }
                if (d !== '' && calendarVariable.dateArray.year == y && calendarVariable.dateArray.month == m) {
                    const selCell = obj.querySelector('td[data-m-index="' + Number(d) + '"]');
                    if (selCell) selCell.classList.add('moca_calendar_selected');
                }
                break;
            case 1: {
                /* 선택된 연도를 보고 있으면 선택 월, 선택값이 없으면 올해에 한해 이번 달 */
                const markMon = (m !== '' && calendarVariable.dateArray.year == y) ? m
                              : ((sel === '' && calendarVariable.dateArray.year == year) ? mon : '');
                if (markMon !== '') {
                    obj.querySelectorAll('li').forEach(li => {
                        const val = moca.$g.date.pad2(li.querySelector('button').textContent.trim());
                        if (val == markMon) li.classList.add('active');
                    });
                }
                break;
            }
            case 2: {
                const markYear = (y !== '') ? y : year;
                obj.querySelectorAll('li').forEach(li => {
                    const val = li.querySelector('button').textContent.trim();
                    if (val == markYear) li.classList.add('active');
                });
                break;
            }
        }
    },

    dateViewSetting(that, calendarVariable) {
        const header  = that.parentElement;
        const dynamic = header.querySelector('.moca_calendar_dynamic');
        const monEl   = dynamic.querySelector('.moca_calendar_month');
        const yearEl  = dynamic.querySelector('.moca_calendar_year');

        switch (calendarVariable.type) {
            case 0:
                monEl.textContent  = Number(calendarVariable.dateArray.month) + '월';
                yearEl.textContent = calendarVariable.dateArray.year + '년';
                break;
            case 1:
                monEl.textContent  = '';
                yearEl.textContent = calendarVariable.dateArray.year + '년';
                break;
            case 2:
                monEl.textContent  = '';
                yearEl.textContent = (Number(calendarVariable.dateArray.year) - 11) + '년 - ' + calendarVariable.dateArray.year + '년';
                break;
        }
        mocaCalendar.dateSetting(
            mocaCalendar.calendarVariable,
            mocaCalendar.dateViewSetting,
            mocaCalendar.calendarDateBtnEventSetting
        );
    },

    initEvent(calendarId) {
        const root = document.getElementById(calendarId);

        root.querySelector('.moca_calendar_btn_next').addEventListener('click', function(e) {
            e.stopPropagation();
            let month = Number(mocaCalendar.calendarVariable.dateArray.month);
            let year  = Number(mocaCalendar.calendarVariable.dateArray.year);
            switch (mocaCalendar.calendarVariable.type) {
                case 0: month += 1; if (month > 12) { month = 1; year += 1; } break;
                case 1: year  += 1; break;
                case 2: year  += 12; break;
            }
            mocaCalendar.calendarVariable.dateArray.year  = String(year);
            mocaCalendar.calendarVariable.dateArray.month = moca.$g.date.pad2(month);
            mocaCalendar.dateViewSetting(this, mocaCalendar.calendarVariable);
        });

        root.querySelector('.moca_calendar_btn_prev').addEventListener('click', function(e) {
            e.stopPropagation();
            let month = Number(mocaCalendar.calendarVariable.dateArray.month);
            let year  = Number(mocaCalendar.calendarVariable.dateArray.year);
            switch (mocaCalendar.calendarVariable.type) {
                case 0: month -= 1; if (month < 1) { month = 12; year -= 1; } break;
                case 1: year  -= 1; break;
                case 2: year  -= 12; break;
            }
            mocaCalendar.calendarVariable.dateArray.year  = String(year);
            mocaCalendar.calendarVariable.dateArray.month = moca.$g.date.pad2(month);
            mocaCalendar.dateViewSetting(this, mocaCalendar.calendarVariable);
        });

        root.querySelector('.moca_calendar_dynamic').addEventListener('click', function(e) {
            e.stopPropagation();
            let t = mocaCalendar.calendarVariable.type;
            if (t < 2) {
                t++;
                mocaCalendar.calendarVariable.type = t;
                const tempId = this.getAttribute('data-m-calendarid');
                mocaCalendar.dateViewSetting(
                    document.getElementById(tempId).querySelector('.moca_calendar_btn_prev'),
                    mocaCalendar.calendarVariable
                );
            }
        });

        root.querySelector('.moca_calendar_btn_today').addEventListener('click', function(e) {
            e.stopPropagation();
            const now    = new Date();
            const tempId = this.getAttribute('data-m-calendarid');
            const cv     = mocaCalendar.calendarVariable;
            /* 연/월 달력에서 0(일자격자)으로 되돌리지 않는다 — 그 달력이 고르는 단위를 유지해야 한다 */
            cv.type = cv.returnDateType;
            cv.dateArray.year  = now.getFullYear();
            cv.dateArray.month = moca.$g.date.pad2(now.getMonth() + 1);
            cv.dateArray.date  = moca.$g.date.pad2(now.getDate());
            mocaCalendar.dateViewSetting(
                document.getElementById(tempId).querySelector('.moca_calendar_btn_prev'),
                cv
            );
            mocaCalendar.calendarDateBtnEventSetting(cv, now.getDate(), null);
            mocaCalendar.calId = null;
        });

        /* 확인 — 시각까지 고르는 달력에만 있다(일자 클릭은 선택, 확정은 여기) */
        const _okBtn = root.querySelector('.moca_calendar_btn_ok');
        if (_okBtn) {
            _okBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                const cv = mocaCalendar.calendarVariable;
                mocaCalendar.calendarDateBtnEventSetting(cv, cv.dateArray.date, null);
                mocaCalendar.calId = null;
            });
        }

        root.querySelector('.moca_calendar_btn_cancel').addEventListener('click', function(e) {
            e.stopPropagation();
            /* 범용 닫기 헬퍼로 통일 — 종전엔 팝업의 data-m-calendarid 로 컴포넌트를 찾아 _closeCalendar 를 불렀는데,
               그리드 inputCalendar 셀은 그 값이 "그리드 id" 라 Grid 엘리먼트에 없는 메서드를 호출해 TypeError 였다
               (취소가 안 먹고 팝업이 남음 — 2026-07-31 실측) */
            _mocaCalClose(mocaCalendar.calendarVariable);
        });
    },

    calendarLayout(type) {
        let html = '';
        switch (type) {
            case 0:
                html += '<table cellpadding="0" cellspacing="0">';
                html += '  <thead><tr>';
                html += '    <th id="sun" class="sun" scope="col">일</th>';
                html += '    <th id="mon" class="mon" scope="col">월</th>';
                html += '    <th id="tue" class="tue" scope="col">화</th>';
                html += '    <th id="wed" class="wed" scope="col">수</th>';
                html += '    <th id="thu" class="thu" scope="col">목</th>';
                html += '    <th id="fri" class="fri" scope="col">금</th>';
                html += '    <th id="sat" class="sat" scope="col">토</th>';
                html += '  </tr></thead>';
                html += '  <tbody id="calendarBody">';
                html += '    <tr>';
                html += '      <td data-m-index="30" class="moca_calendar_holiday moca_calendar_date_disabled moca_calendar_date_prev_month" aria-hidden="true">30</td>';
                html += '      <td data-m-index="1"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="2"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="3"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="4"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="5"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="6"><button aria-pressed="false" type="button"></button></td>';
                html += '    </tr>';
                html += '    <tr>';
                html += '      <td class="moca_calendar_holiday" data-m-index="7"><button aria-pressed="false" type="button">7</button></td>';
                html += '      <td data-m-index="8"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="9"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="10"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="11"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="12"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="13"><button aria-pressed="false" type="button"></button></td>';
                html += '    </tr>';
                html += '    <tr>';
                html += '      <td class="moca_calendar_holiday" data-m-index="14"><button aria-pressed="false" type="button">14</button></td>';
                html += '      <td data-m-index="15"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="16"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="17"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="18"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="19"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="20"><button aria-pressed="false" type="button"></button></td>';
                html += '    </tr>';
                html += '    <tr>';
                html += '      <td class="moca_calendar_holiday" data-m-index="21"><button aria-pressed="false" type="button">21</button></td>';
                html += '      <td data-m-index="22"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="23"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="24"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="25"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="26"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="27"><button aria-pressed="false" type="button"></button></td>';
                html += '    </tr>';
                html += '    <tr>';
                html += '      <td class="moca_calendar_holiday" data-m-index="28"><button aria-pressed="true" type="button" title="오늘">28</button></td>';
                html += '      <td class="moca_calendar_selected" data-m-index="29"><button aria-pressed="false" type="button" title="선택일">29</button></td>';
                html += '      <td data-m-index="30"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td data-m-index="31"><button aria-pressed="false" type="button"></button></td>';
                html += '      <td class="moca_calendar_date_disabled moca_calendar_date_next_month" data-m-index="1" aria-hidden="true"></td>';
                html += '      <td class="moca_calendar_date_disabled moca_calendar_date_next_month" data-m-index="2" aria-hidden="true"></td>';
                html += '      <td class="moca_calendar_date_disabled moca_calendar_date_next_month" data-m-index="3" aria-hidden="true"></td>';
                html += '    </tr>';
                html += '    <tr>';
                html += '      <td class="moca_calendar_holiday moca_calendar_date_disabled moca_calendar_date_next_month" data-m-index="4" aria-hidden="true"></td>';
                html += '      <td class="moca_calendar_date_disabled moca_calendar_date_next_month" data-m-index="5" aria-hidden="true"></td>';
                html += '      <td class="moca_calendar_date_disabled moca_calendar_date_next_month" data-m-index="6" aria-hidden="true"></td>';
                html += '      <td class="moca_calendar_date_disabled moca_calendar_date_next_month" data-m-index="7" aria-hidden="true"></td>';
                html += '      <td class="moca_calendar_date_disabled moca_calendar_date_next_month" data-m-index="8" aria-hidden="true"></td>';
                html += '      <td class="moca_calendar_date_disabled moca_calendar_date_next_month" data-m-index="9" aria-hidden="true"></td>';
                html += '      <td class="moca_calendar_date_disabled moca_calendar_date_next_month" data-m-index="10" aria-hidden="true"></td>';
                html += '    </tr>';
                html += '  </tbody>';
                html += '</table>';
                break;
            case 1:
                html += '<ul class="moca_calendar_picgrp">';
                for (let i = 1; i <= 12; i++) {
                    html += '<li class="moca_calendar_item" data-m-index="' + i + '"><button type="button">' + i + '</button></li>';
                }
                html += '</ul>';
                break;
            case 2:
                html += '<ul class="moca_calendar_picgrp">';
                for (let i = 0; i < 12; i++) {
                    html += '<li class="moca_calendar_item"><button type="button">' + (1988 + i) + '</button></li>';
                }
                html += '</ul>';
                break;
        }
        return html;
    },

    calendarMonthYearBtnEventSetting(calendarVariable, callBackFunc, callBackFunc2, objIndex) {
        const obj = calendarVariable.obj;
        if (calendarVariable.type === 0) {
            obj.querySelectorAll('.moca_calendar_body table td').forEach(td => {
                td.addEventListener('click', function(e) {
                    e.stopPropagation();
                    /* 범위 밖 칸은 무시 — CSS pointer-events 로도 막지만 그건 "실제 포인터 입력"만 막는다.
                       합성 클릭(el.click())·키보드 경로로 들어오면 그냥 통과해 alert 까지 갔다(실측) */
                    if (td.classList.contains('moca_calendar_date_disabled')) return;
                    const btn    = td.querySelector('button');
                    const dayStr = btn ? btn.textContent : td.textContent.trim();
                    /* 시각까지 고르는 달력(timeParts>0)은 일자 클릭이 "선택"이다 — 시·분·초를 고른 뒤
                       확인 버튼으로 확정한다. 여기서 닫아버리면 시각을 고를 기회가 없다 */
                    if (calendarVariable.timeParts > 0) {
                        calendarVariable.dateArray.date = moca.$g.date.pad2(String(dayStr).trim());
                        calendarVariable.selectDigits   = String(calendarVariable.dateArray.year).trim()
                                                        + moca.$g.date.pad2(String(calendarVariable.dateArray.month).trim())
                                                        + calendarVariable.dateArray.date;
                        obj.querySelectorAll('.moca_calendar_body td').forEach(x => x.classList.remove('moca_calendar_selected'));
                        td.classList.add('moca_calendar_selected');
                        return;
                    }
                    callBackFunc2(calendarVariable, dayStr, objIndex);
                    mocaCalendar.calId = null;
                });
            });
        } else {
            obj.querySelectorAll('.moca_calendar_body li').forEach(li => {
                li.addEventListener('click', function(e) {
                    e.stopPropagation();
                    if (li.classList.contains('moca_calendar_date_disabled')) return;   /* 범위 밖 월·연 무시(위 td 와 같은 이유) */
                    const btnText = li.querySelector('button').textContent.trim();
                    switch (calendarVariable.type) {
                        case 1:
                            calendarVariable.dateArray.month = moca.$g.date.pad2(btnText);
                            if (calendarVariable.returnDateType === 1) {
                                callBackFunc(obj.querySelector('.moca_calendar_btn_prev'), calendarVariable, objIndex);
                                callBackFunc2(calendarVariable, btnText, objIndex);
                            } else {
                                calendarVariable.type -= 1;
                                callBackFunc(obj.querySelector('.moca_calendar_btn_prev'), calendarVariable, objIndex);
                            }
                            break;
                        case 2:
                            calendarVariable.dateArray.year = btnText;
                            if (calendarVariable.returnDateType === 2) {
                                callBackFunc(obj.querySelector('.moca_calendar_btn_prev'), calendarVariable, objIndex);
                                callBackFunc2(calendarVariable, btnText, objIndex);
                            } else {
                                calendarVariable.type -= 1;
                                callBackFunc(obj.querySelector('.moca_calendar_btn_prev'), calendarVariable, objIndex);
                            }
                            break;
                    }
                });
            });
        }
    },

    calendarDateBtnEventSetting(calendarVariable, dateStr, objIndex) {
        let returnDateVal = '';
        if (calendarVariable.returnDateType === 0) {
            returnDateVal = String(calendarVariable.dateArray.year).trim()
                          + '-' + moca.$g.date.pad2(String(calendarVariable.dateArray.month).trim())
                          + '-' + moca.$g.date.pad2(String(dateStr).trim());
            /* 시각까지 고르는 달력이면 선택한 시·분(·초)을 뒤에 붙인다 */
            const _tm = _calTimeText(calendarVariable.obj, calendarVariable.timeParts);
            if (_tm !== '') returnDateVal += ' ' + _tm;
        } else if (calendarVariable.returnDateType === 1) {
            returnDateVal = String(calendarVariable.dateArray.year).trim()
                          + '-' + moca.$g.date.pad2(String(calendarVariable.dateArray.month).trim());
        } else {
            returnDateVal = String(calendarVariable.dateArray.year).trim();
        }

        /* 일자범위(min/max) 검증 — 위반 시 미반영 + 팝업 닫기(선두 _calDateRange 우선순위 주석 참조)
           그리드 inputCalendar 셀은 [data-m-calhost] 래퍼가 범위 속성 호스트다 */
        const _rangeHost = calendarVariable.putObj.closest('[data-m-type=inputCalendar],[data-m-calhost]');
        const _range     = _calDateRange(_rangeHost);
        if (!_calDateInRange(returnDateVal, _range)) {
            moca.$g.error(_calDateRangeMsg(_range));
            _mocaCalClose(calendarVariable);
            return;
        }
        /* 확정 — 폼 inputCalendar 는 컴포넌트 setValue 로 넣는다. input.value 만 직접 쓰면
           data-m-value(=getValue 의 소스)가 낡은 채로 남고 data-m-displayformat 도 안 먹는다.
           그리드 inputCalendar 셀은 컴포넌트가 없으므로(래퍼 div) 종전대로 input 에 직접 쓴다 */
        const _hostComp = calendarVariable.putObj.closest('[data-m-type=inputCalendar]');
        if (_hostComp && _hostComp._comp && typeof _hostComp._comp.setValue === 'function') {
            _hostComp._comp.setValue(returnDateVal);
        } else {
            calendarVariable.putObj.value = returnDateVal;
        }
        /* 선택값 확정 통지 — 그리드 셀은 input 의 inline onchange(_calCellCommit)가 이 이벤트로 모델에 반영.
           폼 inputCalendar 의 input 은 change 인라인 핸들러가 없어 무해하다 */
        calendarVariable.putObj.dispatchEvent(new Event('change'));

        let ondateSelectedFuncStr = (calendarVariable.putObj
            .closest('[data-m-type=inputCalendar]')
            ?.getAttribute('data-m-ondateselected') || '').trim();
        if (ondateSelectedFuncStr !== '') {
            moca.$g.resolveFn(ondateSelectedFuncStr)(returnDateVal);
        }
        _mocaCalClose(calendarVariable);
        mocaCalendar.calendarVariableResset();
    },

    calendarGoToday(calendarVariable, dateStr, objIndex) {
        let returnDateVal = '';
        if (calendarVariable.returnDateType === 0) {
            returnDateVal = String(calendarVariable.dateArray.year).trim()
                          + '-' + moca.$g.date.pad2(String(calendarVariable.dateArray.month).trim())
                          + '-' + moca.$g.date.pad2(String(dateStr).trim());
        } else if (calendarVariable.returnDateType === 1) {
            returnDateVal = String(calendarVariable.dateArray.year).trim()
                          + '-' + moca.$g.date.pad2(String(calendarVariable.dateArray.month).trim());
        } else {
            returnDateVal = String(calendarVariable.dateArray.year).trim();
        }
        calendarVariable.putObj.value = returnDateVal;
        calendarVariable.putObj.dispatchEvent(new Event('change'));   // 그리드 셀 모델 반영 경로(위 선택 경로와 동일)

        const ondateSelectedFuncStr = (calendarVariable.putObj
            .closest('[data-m-type=inputCalendar]')
            ?.getAttribute('data-m-ondateselected') || '').trim();
        if (ondateSelectedFuncStr !== '') {
            moca.$g.resolveFn(ondateSelectedFuncStr)(returnDateVal);
        }
    },
};

/* ============================================================
   multiCalendar — 기간 선택 달력
   ============================================================ */
var multiCalendar = {
    opt: null,
    calId: null,

    calendarVariable: {
        calViewObj: null,
        calArray: [
            { id: '', obj: null, putObj: null, selectDay: '', dateArray: { year: '', month: '', date: '' }, type: 0, returnDateType: 0 },
            { id: '', obj: null, putObj: null, selectDay: '', dateArray: { year: '', month: '', date: '' }, type: 0, returnDateType: 0 },
        ],
    },

    init(_opt) {
        multiCalendar.opt = _opt;
        let _dt1         = _opt.from;
        let _dt2         = _opt.to;
		let _calId		 = _opt.target.id;
        let _thisObj   = _opt.thisObj;
        let typeIdx    = _opt.calType;
        let selecterItem = _opt.selecterItem;
        const defaultValue = _opt.defaultValue;

        if (selecterItem == null) {
            selecterItem = '오늘,전일,금주,전주,당월,전월,당분기,전분기,당년,전년';
        }
        const selecterItemList = selecterItem.split(',');

        const _timeParts = Number(_opt.timeParts) || 0;

        multiCalendar.calId = 'open';
        multiCalendar.calendarVariable.calArray[0].type           = typeIdx;
        multiCalendar.calendarVariable.calArray[1].type           = typeIdx;
        multiCalendar.calendarVariable.calArray[0].returnDateType = typeIdx;
        multiCalendar.calendarVariable.calArray[1].returnDateType = typeIdx;
        multiCalendar.calendarVariable.calArray[0].timeParts      = 0;   /* 기간 달력은 확인 버튼이 이미 있어 일자 클릭 = 선택 */
        multiCalendar.calendarVariable.calArray[1].timeParts      = 0;
        /* 좌·우 달력 모두 같은 범위를 적용 — 범위 밖 칸은 렌더 때 잠긴다 */
        const _mcRange = _calDateRange(_opt.target);
        multiCalendar.calendarVariable.calArray[0].range           = _mcRange;
        multiCalendar.calendarVariable.calArray[1].range           = _mcRange;

        const d       = new Date();
        const nowtime = String(d.getFullYear())
                      + moca.$g.date.pad2(d.getDate())
                      + moca.$g.date.pad2(d.getMonth() + 1)
                      + moca.$g.date.pad2(d.getHours())
                      + moca.$g.date.pad2(d.getMinutes())
                      + moca.$g.date.pad2(d.getSeconds())
                      + d.getMilliseconds()
                      + d.getDay();
        const messageboxId = 'INPUTCAL_' + nowtime;
        multiCalendar.calendarVariable.calArray[0].id = messageboxId;
        multiCalendar.calendarVariable.calArray[1].id = messageboxId;

        const tmp = document.createElement('div');
        tmp.id        = messageboxId;
        tmp.className = 'moca_calendar_fromto';
        tmp.setAttribute('role', 'calendar');
		tmp.setAttribute('data-m-calendarid', _calId);
				
		
        let calHtml = '';
        calHtml += '<div class="moca_calendar_lta">';
        calHtml += '  <ul class="moca_calendar_list">';
        const si_leng = Math.min(selecterItemList.length, 10);
        for (let j = 0; j < si_leng; j++) {
            calHtml += '<li><button type="button">' + selecterItemList[j] + '</button></li>';
        }
        calHtml += '  </ul>';
        calHtml += '  <div class="moca_calendar_footer">';
        calHtml += '    <button type="button" class="moca_calendar_btn_cancel" aria-label="취소" title="취소"></button>';
        calHtml += '    <button type="button" class="moca_calendar_btn_ok" aria-label="확인" title="확인"></button>';
        calHtml += '  </div>';
        calHtml += '</div>';
        calHtml += '<div class="moca_calendar_rta">';
        calHtml += '  <div class="moca_calendar_row">';
        const calBlock = (title) => {
            let h = '<div class="moca_calendar_fl">';
            h += '  <div class="moca_calendar" role="calendar">';
            h += '    <div class="moca_calendar_header">';
            h += '      <button type="button" class="moca_calendar_btn_prev" data-m-calendarid="' + messageboxId + '">이전</button>';
            h += '      <button type="button" class="moca_calendar_dynamic" data-m-calendarid="' + messageboxId + '">';
            h += '        <span class="moca_calendar_year">2019년</span>';
            h += '        <span class="moca_calendar_month">8월</span>';
            h += '      </button>';
            h += '      <button type="button" class="moca_calendar_btn_next" data-m-calendarid="' + messageboxId + '">다음</button>';
            h += '    </div>';
            h += '    <div class="moca_calendar_body"></div>';
            h += '  </div>';
            h += '  <div class="calendar_ipt"><input type="text" class="moca_input" title="' + title + '" value="" readonly></div>';
            h += '</div>';
            return h;
        };
        calHtml += calBlock('시작일');
        calHtml += calBlock('종료일');
        calHtml += '  </div>';
        calHtml += '</div>';
        tmp.innerHTML = calHtml;

        // 팝업을 body 로 포탈 → 컨테이너 overflow 클리핑 회피 (하단 _positionCalendarFixed 로 배치)
        document.body.appendChild(tmp);
        tmp.style.position = 'fixed';
        tmp.style.zIndex   = '99000';

        const rootEl = document.getElementById(messageboxId);
        const fls    = rootEl.querySelectorAll('.moca_calendar_fl');
        multiCalendar.calendarVariable.calArray[0].obj    = fls[0];
        multiCalendar.calendarVariable.calArray[1].obj    = fls[1];
        multiCalendar.calendarVariable.calArray[0].putObj = fls[0].querySelector('.moca_input');
        multiCalendar.calendarVariable.calArray[1].putObj = fls[1].querySelector('.moca_input');
        multiCalendar.calendarVariable.calViewObj         = _thisObj.parentElement;

        // 기본값 날짜 클릭
        const activeBtn = tmp.querySelector('.moca_calendar_lta .active button');
        if (activeBtn) activeBtn.click();

        /* 시작일/종료일 초기화 — 표시형식이 무엇이든 숫자만 뽑아 앞에서부터 연·월·일·시·분·초로 읽는다.
           시각 선택(시/분/초)은 data-m-datetype 이 시각을 포함할 때만 붙인다(종전엔 값에 ':' 가
           들어 있는지로 판단했고, 그 경로가 참조하던 _buildTimeSelect·$m.lpad 는 정의조차 없어 죽어 있었다) */
        const _initSide = function (_i, _dtRaw) {
            const cal = multiCalendar.calendarVariable.calArray[_i];
            const now = new Date();
            const dv  = String(_dtRaw == null ? '' : _dtRaw).replace(/[^0-9]/g, '');
            const has = dv.length >= 4;
            cal.dateArray.year   = has ? dv.substring(0, 4) : String(now.getFullYear());
            cal.dateArray.month  = dv.substring(4, 6)   || moca.$g.date.pad2(now.getMonth() + 1);
            cal.dateArray.date   = dv.substring(6, 8)   || moca.$g.date.pad2(now.getDate());
            cal.dateArray.hour   = dv.substring(8, 10)  || '00';
            cal.dateArray.minute = dv.substring(10, 12) || '00';
            cal.dateArray.second = dv.substring(12, 14) || '00';
            cal.selectDigits     = has ? dv : '';
            if (has) {
                cal.selectDay    = cal.dateArray.year + '-' + cal.dateArray.month + '-' + cal.dateArray.date;
                /* 표기는 달력 단위대로 — 연 달력에 '2026-07-01' 이 찍혀 있으면 무엇을 고르는지 어긋난다 */
                cal.putObj.value = _mcPutText(typeIdx, cal.dateArray.year + cal.dateArray.month + cal.dateArray.date);
            }
            if (_timeParts > 0) {
                cal.putObj.classList.add('hhmmss');
                let h = '<div class="hhmmss_box">';
                h += _buildTimeSelect('hour',   24, '시', cal.dateArray.hour,   'cmb_hhmmss hour tac');
                h += _buildTimeSelect('minute', 60, '분', cal.dateArray.minute, 'cmb_hhmmss minute tac');
                if (_timeParts > 2) h += _buildTimeSelect('second', 60, '초', cal.dateArray.second, 'cmb_hhmmss second tac');
                h += '</div>';
                cal.putObj.parentElement.insertAdjacentHTML('beforeend', h);
            }
        };
        _initSide(0, _dt1);
        _initSide(1, _dt2);

        multiCalendar.dateViewSetting(fls[0].querySelector('.moca_calendar_btn_prev'), multiCalendar.calendarVariable.calArray[0], 0);
        multiCalendar.dateViewSetting(fls[1].querySelector('.moca_calendar_btn_prev'), multiCalendar.calendarVariable.calArray[1], 1);
        multiCalendar.initEvent(messageboxId);

        _positionCalendarFixed(tmp, _opt.target);
    },

    calendarVariableResset() {
        multiCalendar.calendarVariable.calViewObj = null;
        [0, 1].forEach(i => {
            multiCalendar.calendarVariable.calArray[i].id             = '';
            multiCalendar.calendarVariable.calArray[i].obj            = null;
            multiCalendar.calendarVariable.calArray[i].putObj         = null;
            multiCalendar.calendarVariable.calArray[i].selectDay      = '';
            multiCalendar.calendarVariable.calArray[i].dateArray.year  = '';
            multiCalendar.calendarVariable.calArray[i].dateArray.month = '';
            multiCalendar.calendarVariable.calArray[i].dateArray.date  = '';
            multiCalendar.calendarVariable.calArray[i].type            = 0;
        });
    },

    initEvent(calendarId) {
        const root = document.getElementById(calendarId);

        // 이전/다음 버튼 (좌우 달력 각각)
        root.querySelectorAll('.moca_calendar_btn_next').forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const fl       = this.closest('.moca_calendar_fl');
                const objIndex = Array.from(fl.parentElement.children).indexOf(fl);
                let month = Number(multiCalendar.calendarVariable.calArray[objIndex].dateArray.month);
                let year  = Number(multiCalendar.calendarVariable.calArray[objIndex].dateArray.year);
                switch (multiCalendar.calendarVariable.calArray[objIndex].type) {
                    case 0: month += 1; if (month > 12) { month = 1; year += 1; } break;
                    case 1: year  += 1; break;
                    case 2: year  += 12; break;
                }
                multiCalendar.calendarVariable.calArray[objIndex].dateArray.year  = year;
                multiCalendar.calendarVariable.calArray[objIndex].dateArray.month = moca.$g.date.pad2(month);
                multiCalendar.dateViewSetting(this, multiCalendar.calendarVariable.calArray[objIndex], objIndex);
            });
        });

        root.querySelectorAll('.moca_calendar_btn_prev').forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const fl       = this.closest('.moca_calendar_fl');
                const objIndex = Array.from(fl.parentElement.children).indexOf(fl);
                let month = Number(multiCalendar.calendarVariable.calArray[objIndex].dateArray.month);
                let year  = Number(multiCalendar.calendarVariable.calArray[objIndex].dateArray.year);
                switch (multiCalendar.calendarVariable.calArray[objIndex].type) {
                    case 0: month -= 1; if (month < 1) { month = 12; year -= 1; } break;
                    case 1: year  -= 1; break;
                    case 2: year  -= 12; break;
                }
                multiCalendar.calendarVariable.calArray[objIndex].dateArray.year  = year;
                multiCalendar.calendarVariable.calArray[objIndex].dateArray.month = moca.$g.date.pad2(month);
                multiCalendar.dateViewSetting(this, multiCalendar.calendarVariable.calArray[objIndex], objIndex);
            });
        });

        root.querySelectorAll('.moca_calendar_dynamic').forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const fl       = this.closest('.moca_calendar_fl');
                const objIndex = Array.from(fl.parentElement.children).indexOf(fl);
                let t = multiCalendar.calendarVariable.calArray[objIndex].type;
                if (t < 2) {
                    t++;
                    multiCalendar.calendarVariable.calArray[objIndex].type = t;
                    multiCalendar.dateViewSetting(
                        multiCalendar.calendarVariable.calArray[objIndex].obj.querySelector('.moca_calendar_btn_prev'),
                        multiCalendar.calendarVariable.calArray[objIndex],
                        objIndex
                    );
                }
            });
        });

        // 좌측 메뉴 버튼
        root.querySelectorAll('.moca_calendar_lta .moca_calendar_list button').forEach(btn => {
            btn.addEventListener('click', function(e) {
                if (e) e.stopPropagation();
                const objIndexText = this.innerText;
                root.querySelectorAll('.moca_calendar_lta li').forEach(li => li.classList.remove('active'));
                this.parentElement.classList.add('active');
				// 팝업이 body 로 포탈되어 closest 로는 컴포넌트를 못 찾는다 → 연 컴포넌트를 calViewObj 로 역참조
				// (id 로 찾으면 같은 화면이 여러 탭에 열렸을 때 다른 탭 것을 잡는다 — _mcHostEl 주석 참조)
				let iptCalObj = _mcHostEl();
                let reFromTo = iptCalObj._getFromToByOption(objIndexText);
                multiCalendar.calendarVariable.calArray[0].selectDay = reFromTo.from;
                multiCalendar.calendarVariable.calArray[1].selectDay = reFromTo.to;
                /* 빠른선택 결과는 항상 일자(yyyy-mm-dd) — 달력 단위(연/연월)에 맞춰 자른다 */
                var _tIdx = multiCalendar.calendarVariable.calArray[0].returnDateType;
                multiCalendar.calendarVariable.calArray[0].putObj.value = _mcPutText(_tIdx, reFromTo.from);
                multiCalendar.calendarVariable.calArray[1].putObj.value = _mcPutText(_tIdx, reFromTo.to);
                multiCalendar.calendarVariable.calArray[0].selectDigits = String(reFromTo.from).replace(/[^0-9]/g, '');
                multiCalendar.calendarVariable.calArray[1].selectDigits = String(reFromTo.to).replace(/[^0-9]/g, '');

                multiCalendar.calendarVariable.calArray[0].dateArray.year  = reFromTo.yearStrL;
                multiCalendar.calendarVariable.calArray[0].dateArray.month = reFromTo.monthStrL;
                multiCalendar.calendarVariable.calArray[0].dateArray.date  = reFromTo.dateStrL;
                multiCalendar.calendarVariable.calArray[1].dateArray.year  = reFromTo.yearStrR;
                multiCalendar.calendarVariable.calArray[1].dateArray.month = reFromTo.monthStrR;
                multiCalendar.calendarVariable.calArray[1].dateArray.date  = reFromTo.dateStrR;

                multiCalendar.dateViewSetting(multiCalendar.calendarVariable.calArray[0].obj.querySelector('.moca_calendar_btn_prev'), multiCalendar.calendarVariable.calArray[0], 0);
                multiCalendar.dateViewSetting(multiCalendar.calendarVariable.calArray[1].obj.querySelector('.moca_calendar_btn_prev'), multiCalendar.calendarVariable.calArray[1], 1);
            });
        });

        // 취소
        root.querySelector('.moca_calendar_btn_cancel').addEventListener('click', function(e) {
            e.stopPropagation();
			_mcHostEl()._closeMultiCalendar(document.getElementById(calendarId));
        });

        // 확인
        root.querySelector('.moca_calendar_btn_ok').addEventListener('click', function(e) {
            e.stopPropagation();
            let fromDt = multiCalendar.calendarVariable.calArray[0].putObj.value;
            let fromParts = fromDt.split('-');
            if (fromParts.length === 3) {
                fromDt = fromParts[0] + '-' + moca.$g.date.pad2(fromParts[1]) + '-' + moca.$g.date.pad2(fromParts[2]);
            }
            let toDt = multiCalendar.calendarVariable.calArray[1].putObj.value;
            let toParts = toDt.split('-');
            if (toParts.length === 3) {
                toDt = toParts[0] + '-' + moca.$g.date.pad2(toParts[1]) + '-' + moca.$g.date.pad2(toParts[2]);
            }

            let fromStr  = fromDt.replace(/[^\d]/g, '');
            let toStr    = toDt.replace(/[^\d]/g, '');
            /* 최대기간 계산은 8자리 일자로 통일 — 연/연월 달력은 값이 4·6자리라 그대로 비교하면
               자릿수가 다른 숫자를 견주게 되어 검사가 통과해버린다(시작=기간 첫날 / 종료=기간 마지막날) */
            let fromSpan = _calSpanDate(fromStr, false);
            let toSpan   = _calSpanDate(toStr, true);
            let fromYear = Number(fromSpan.substring(0, 4));
            let fromMonth = Number(fromSpan.substring(4, 6));
            let fromDay  = Number(fromSpan.substring(6, 8));

            /* 일자범위(min/max) 검증 — from/to 각각 단건 검사(선두 _calDateRange 우선순위 주석 참조). 위반 시 미반영·팝업 유지 */
            let _rangeHost = _mcHostEl();
            let _range     = _calDateRange(_rangeHost);
            if (!_calDateInRange(fromStr, _range) || !_calDateInRange(toStr, _range)) {
                moca.$g.error(_calDateRangeMsg(_range));
                return;
            }

            let mMonth = multiCalendar.opt.maxTermByMonth;
            let mDay   = multiCalendar.opt.maxTermByDay;
            let mYear  = multiCalendar.opt.maxTermByYear;
            if (mYear) {
                let sumFrom = String(fromYear + mYear) + moca.$g.date.pad2(fromMonth) + moca.$g.date.pad2(fromDay);
                if (Number(sumFrom) < Number(toSpan)) { moca.$g.error('조회 최대범위(<b>' + mYear + '년</b>)를 넘었습니다.'); return; }
            }
            if (mMonth) {
                let sumMonthDt = moca.$g.date.addMonth(String(fromYear) + moca.$g.date.pad2(fromMonth) + moca.$g.date.pad2(fromDay), mMonth);
                if (Number(sumMonthDt) < Number(toSpan)) { moca.$g.error('조회 최대범위(<b>' + mMonth + '개월</b>)를 넘었습니다.'); return; }
            }
            if (mDay) {
                let sumDayDt = moca.$g.date.addDay(fromSpan, mDay + 1);
                if (Number(sumDayDt) < Number(toSpan)) { moca.$g.error('조회 최대범위(<b>' + mDay + '일</b>)를 넘었습니다.'); return; }
            }

            /* 시각까지 고르는 기간 달력이면 좌·우 각각의 시각 select 값을 뒤에 붙인다 */
            let _tp = Number(multiCalendar.opt.timeParts) || 0;
            if (_tp > 0) {
                let fls = root.querySelectorAll('.moca_calendar_fl');
                fromDt += ' ' + _calTimeText(fls[0], _tp);
                toDt   += ' ' + _calTimeText(fls[1], _tp);
            }

            /* 확정 — 컴포넌트 setFrom/setTo 로 넣어 화면이 선언한 표시형식(data-m-displayformat)을 적용한다
               (종전엔 input.value 에 직접 써서 '2026-07-01' 고정 표기가 나갔다) */
            let _mcEl = _mcHostEl();
            if (_mcEl && _mcEl._comp) {
                _mcEl._comp.setFrom(fromDt);
                _mcEl._comp.setTo(toDt);
            } else {
                let viewInputs = multiCalendar.calendarVariable.calViewObj.querySelectorAll('input');
                viewInputs[0].value = fromDt;
                viewInputs[1].value = toDt;
            }
            _mcEl._closeMultiCalendar(document.getElementById(calendarId));
        });
    },

    dateViewSetting(that, calendarVariable, objIndex) {
        const header  = that.parentElement;
        const dynamic = header.querySelector('.moca_calendar_dynamic');
        const monEl   = dynamic.querySelector('.moca_calendar_month');
        const yearEl  = dynamic.querySelector('.moca_calendar_year');

        switch (calendarVariable.type) {
            case 0:
                monEl.textContent  = Number(calendarVariable.dateArray.month) + '월';
                yearEl.textContent = calendarVariable.dateArray.year + '년';
                break;
            case 1:
                monEl.textContent  = '';
                yearEl.textContent = calendarVariable.dateArray.year + '년';
                break;
            case 2:
                monEl.textContent  = '';
                yearEl.textContent = (Number(calendarVariable.dateArray.year) - 11) + '년 - ' + calendarVariable.dateArray.year + '년';
                break;
        }
        mocaCalendar.dateSetting(
            multiCalendar.calendarVariable.calArray[objIndex],
            multiCalendar.dateViewSetting,
            multiCalendar.calendarDateBtnEventSetting,
            objIndex
        );
    },

    calendarDateBtnEventSetting(calendarVariable, dateStr, objIndex) {
        if (dateStr === '' || dateStr == null) return;
        let returnDateVal = '';
        if (calendarVariable.returnDateType === 0) {
            calendarVariable.dateArray.date = moca.$g.date.pad2(dateStr).trim();
            returnDateVal = String(calendarVariable.dateArray.year).trim()
                          + '-' + String(calendarVariable.dateArray.month).trim()
                          + '-' + moca.$g.date.pad2(dateStr).trim();
        } else if (calendarVariable.returnDateType === 1) {
            calendarVariable.dateArray.month = moca.$g.date.pad2(dateStr).trim();
            returnDateVal = String(calendarVariable.dateArray.year).trim()
                          + '-' + String(calendarVariable.dateArray.month).trim();
        } else {
            calendarVariable.dateArray.year = moca.$g.date.pad2(dateStr).trim();
            returnDateVal = String(calendarVariable.dateArray.year).trim();
        }
        calendarVariable.putObj.value = returnDateVal;
        multiCalendar.calendarVariable.calArray[objIndex].selectDay =
            calendarVariable.dateArray.year + '-' + calendarVariable.dateArray.month + '-' + calendarVariable.dateArray.date;
        /* 선택 표시의 기준값도 갱신한다 — 재렌더(이전/다음 이동 등)는 selectDigits 를 보고 강조를 복원하므로
           이걸 안 고치면 방금 고른 값이 아니라 팝업을 열 때의 값이 계속 강조된다 */
        multiCalendar.calendarVariable.calArray[objIndex].selectDigits = returnDateVal.replace(/[^0-9]/g, '');

        const obj = calendarVariable.obj;
        switch (calendarVariable.type) {
            case 0:
                obj.querySelectorAll('td').forEach(td => td.classList.remove('moca_calendar_selected'));
                const selTd = obj.querySelector('td[data-m-index="' + Number(calendarVariable.dateArray.date) + '"]');
                if (selTd) selTd.classList.add('moca_calendar_selected');
                break;
            case 1:
                obj.querySelectorAll('li').forEach(li => li.classList.remove('active'));
                const selLi1 = obj.querySelector('li[data-m-index="' + Number(calendarVariable.dateArray.month) + '"]');
                if (selLi1) selLi1.classList.add('active');
                break;
            case 2:
                obj.querySelectorAll('li').forEach(li => li.classList.remove('active'));
                const selLi2 = obj.querySelector('li[data-m-index="' + Number(calendarVariable.dateArray.year) + '"]');
                if (selLi2) selLi2.classList.add('active');
                break;
        }

        /* from > to 역전 방지 — 방금 선택한 쪽(src)의 일자를 반대쪽(dst)에 강제 반영.
           from 선택 중 from > to → to = from / to 선택 중 to < from → from = to.
           동일 자릿수 숫자문자열 비교(yyyy·yyyymm·yyyymmdd 모두 커버), dst 달력은 재렌더로 표시·선택 동기화 */
        const _arr   = multiCalendar.calendarVariable.calArray;
        const _digit = function (s) { return String(s || '').replace(/[^0-9]/g, ''); };
        const _fromN = _digit(_arr[0].putObj.value);
        const _toN   = _digit(_arr[1].putObj.value);
        if (_fromN && _toN && _fromN.length === _toN.length && _fromN > _toN) {
            const _src = _arr[objIndex];
            const _dst = _arr[objIndex === 0 ? 1 : 0];
            _dst.dateArray.year  = _src.dateArray.year;
            _dst.dateArray.month = _src.dateArray.month;
            _dst.dateArray.date  = _src.dateArray.date;
            _dst.putObj.value    = _src.putObj.value;
            _dst.selectDay       = _src.selectDay;
            multiCalendar.dateViewSetting(_dst.obj.querySelector('.moca_calendar_btn_prev'), _dst, objIndex === 0 ? 1 : 0);
        }
    },
};

/* ============================================================
   달력 외부 클릭 시 닫기 — 전역 이벤트
   ============================================================ */
document.addEventListener('click', function(e) {
    if (mocaCalendar.calId != null && !e.target.closest('.moca_calendar')) {
        document.querySelectorAll('.moca_calendar').forEach(el => el.remove());
        mocaCalendar.calendarVariableResset();
        mocaCalendar.calId = null;
    }
    if (multiCalendar.calId != null && !e.target.closest('.moca_calendar_fromto')) {
        document.querySelectorAll('.moca_calendar_fromto').forEach(el => el.remove());
        multiCalendar.calendarVariableResset();
        multiCalendar.calId = null;
    }
});

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('inputCalendar', InputCalendar);
Component.register('inputMultiCalendar', InputCalendar);
