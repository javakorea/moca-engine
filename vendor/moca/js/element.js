Element.prototype.show = function(){
	this.style.display = "";
	return this;
};
Element.prototype.hide = function(){
	this.style.display = "none";
	return this;
};
Element.prototype.getScope = function(){
	return mocaTop[this.closest('div[data-m-type=frame]').getAttribute("data-m-scopeId")];
};
Element.prototype.setValue = function(_value){
    if(this.tagName == 'SPAN'){
        this.innerText = _value;
    }else{
        this.innerText = _value;
    }
};

var $$grid = {
    /** 그리드 셀타입 */
    celltype: "data-m-celltype",
    
    /** 그리드 셀타입 값들 목록 */
    $celltype : {
        /** 체크박스 타입 */
        "checkbox": "checkbox",
        /** 일반 입력창 타입 */
        "input": "input",
        /** 버튼 타입 */
        "button": "button",
        /** 라디오 버튼 타입 */
        "radio": "radio"
    },
    
    /** 그리드 readonly */
    readonly: "data-m-readonly",
    
    /** true일경우 읽기전용 */
    $readonly : {
        /** 읽기전용 활성화 (true) */
        "true": "true",
        /** 읽기전용 비활성화 (false) */
        "false": "false"
    }
};



var $$ = {
	class:"class",
	id:"id",
	style:"style"
};
