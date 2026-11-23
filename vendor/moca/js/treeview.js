const treeviewProto = {

	_renderTreeview() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		this._treeData = [];
		this._onSelect = null;

		o.classList.add('moca_treeview');

		/* ★ 제목·접기 헤더 — data-m-label / data-m-toolbarfold="true" (virtualTree §57 과 같은 계약, 2026-09-07).
		   헤더가 있으면 트리 자체가 카드가 되고 스크롤은 안쪽 .trv_scroll 이 맡는다(헤더가 같이 스크롤되면 안 된다).
		   화면이 bd_panel_header 로 제목을 만들면 모바일에서 그 제목이 숨어(mobile.css .bd_modal_title) 빈 띠만 남는다. */
		this._label   = o.getAttribute('data-m-label');
		this._hasFold = moca.$g.nul(o.getAttribute('data-m-toolbarfold')) === 'true';
		var _head = '';
		if (this._label != null || this._hasFold) {
			_head = '<div class="moca_grid_toolbar trv_head">'
			      +   '<div class="lta">' + (this._label != null ? '<div class="grid_title">' + moca.$g.escapeHtml(this._label) + '</div>' : '') + '</div>'
			      +   '<div class="rta"><button type="button" class="button grid_fold trv_fold_btn' + (this._hasFold ? '' : ' tb_fold_auto') + '" title="트리 접기" aria-label="트리 접기"></button></div>'   /* 화면이 안 켰어도 모바일 표준이라 버튼은 둔다(표시는 CSS) */
			      + '</div>';
		}
		o.innerHTML = _head + (_head ? '<div class="trv_scroll"><ul class="moca-tree"></ul></div>' : '<ul class="moca-tree"></ul>');
		if (_head) {
			o.classList.add('has_head');
			this._foldBtn = o.querySelector('.trv_fold_btn');
			var _self = this;
			if (this._foldBtn) this._foldBtn.addEventListener('click', function() { _self.fold(); });
		}
	},

	/* 접기/펼치기 — 헤더만 남기고 트리를 숨긴다. fold(true)=접기 · fold(false)=펼치기 · 인자 없음=토글.
	   트리가 레이아웃 칸이면 칸이 헤더 높이로 줄어 형제 칸이 그 공간을 가져간다(그리드·virtualTree 와 같은 규약). */
	fold(pFold) {
		var _el = this.el;
		var _folded = (pFold == null) ? _el.classList.toggle('fold') : _el.classList.toggle('fold', !!pFold);
		if (this._foldBtn) {
			this._foldBtn.classList.toggle('grid_fold',   !_folded);
			this._foldBtn.classList.toggle('grid_unfold',  _folded);
			this._foldBtn.title = _folded ? '트리 펼치기' : '트리 접기';
			this._foldBtn.setAttribute('aria-label', this._foldBtn.title);
		}
		var _onFold = _el.getAttribute('data-m-onfoldclick');
		if (_onFold && _onFold.trim() !== '') {
			try { moca.$g.resolveFn(_onFold)(this._foldBtn, _el); } catch (e) {}
		}
		return this;
	},

	isFolded() { return this.el.classList.contains('fold'); },

	/* 헤더 제목 교체(data-m-label 이 있을 때) */
	setLabel(pLabel) {
		var _t = this.el.querySelector('.trv_head .grid_title');
		if (_t) _t.textContent = pLabel == null ? '' : String(pLabel);
		return this;
	},

	setData(data) {
		this._treeData = data || [];
		this._renderTree();
		return this;
	},

	getData() {
		return this._treeData;
	},

	setOnSelect(fn) {
		this._onSelect = fn;
		return this;
	},

	selectById(id) {
		var o = this;
		var row = o.querySelector('.tree-row[data-node-id="' + id + '"]');
		if (!row) return;
		o.querySelectorAll('.tree-row.active').forEach(function(r) { r.classList.remove('active'); });
		row.classList.add('active');
		// 부모 노드가 닫혀 있으면 열어줌
		var li = row.parentElement;
		while (li) {
			if (li.classList && li.classList.contains('has-children') && !li.classList.contains('open')) {
				li.classList.add('open');
				var toggle = li.querySelector(':scope > .tree-row .tree-toggle');
				if (toggle) toggle.textContent = '▾';
			}
			li = li.parentElement && li.parentElement.closest('li');
		}
	},

	_renderTree() {
		var o = this;
		var ul = o.querySelector('ul.moca-tree');
		if (!ul) return;
		ul.innerHTML = '';
		(o._treeData || []).forEach(function(node) {
			ul.appendChild(o._buildNode(node, 0));
		});
	},

	_buildNode(node, depth) {
		var o = this;
		var hasChildren = node.children && node.children.length > 0;

		var li = document.createElement('li');
		li.className = 'tree-node' + (hasChildren ? ' has-children open' : ' leaf');

		var row = document.createElement('div');
		row.className = 'tree-row';
		row.style.paddingLeft = (12 + depth * 14) + 'px';
		if (node.id) row.dataset.nodeId = node.id;

		var icon = document.createElement('span');
		if (hasChildren) {
			icon.className = 'tree-toggle';
			icon.textContent = '▾';
		} else {
			icon.className = 'tree-dot';
			icon.textContent = '–';
		}
		row.appendChild(icon);

		var label = document.createElement('span');
		label.className = 'tree-label';
		label.textContent = node.text || '';
		row.appendChild(label);

		if (hasChildren) {
			row.addEventListener('click', function() {
				var isOpen = li.classList.toggle('open');
				icon.textContent = isOpen ? '▾' : '▸';
			});
		} else {
			row.classList.add('tree-leaf');
			row.addEventListener('click', function() {
				o.querySelectorAll('.tree-row.active').forEach(function(r) {
					r.classList.remove('active');
				});
				row.classList.add('active');
				if (typeof o._onSelect === 'function') {
					o._onSelect(node);
				}
			});
		}

		li.appendChild(row);

		if (hasChildren) {
			var childUl = document.createElement('ul');
			node.children.forEach(function(child) {
				childUl.appendChild(o._buildNode(child, depth + 1));
			});
			li.appendChild(childUl);
		}

		return li;
	}
};

/*
 * Treeview — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 * 상태(_treeData/_onSelect)는 인스턴스에 보유한다.
 */
class Treeview extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, TREEVIEW_EL_FACADE);
		div._comp = this;
		this._renderTreeview();
	}
}

for (const _k of Object.keys(treeviewProto)) {
	Object.defineProperty(Treeview.prototype, _k, {
		value: treeviewProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

const TREEVIEW_EL_FACADE = Component.buildElementFacade(Treeview);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('treeview', Treeview);
