/*
 * Slider — 범용 범위 선택 컴포넌트
 * --------------------------------------------------------------------------
 * <div data-m-type="slider" id="sld_size" data-m-min="12" data-m-max="20"
 *      data-m-step="1" data-m-value="14" data-m-unit="px" data-m-showscale="true"></div>
 *
 * - 네이티브 input[type=range] 의미·키보드 조작은 보존하고 MOCA 테마/공개 API를 입힌다.
 * - input 중에는 현재값과 트랙만 갱신하며 data-m-oninput, 조작 확정 시 data-m-onchange를 호출한다.
 * - setValue()는 초기 바인딩·취소 원복용이라 이벤트를 발생시키지 않는다.
 */
const sliderProto = {

	_numberAttr(_name, _fallback) {
		var _raw = this.el.getAttribute(_name);
		var _n = (_raw == null || String(_raw).trim() === '') ? NaN : Number(_raw);
		return Number.isFinite(_n) ? _n : _fallback;
	},

	_options() {
		var _min = this._numberAttr('data-m-min', 0);
		var _max = this._numberAttr('data-m-max', 100);
		if (_max < _min) {
			var _tmp = _min;
			_min = _max;
			_max = _tmp;
		}
		var _step = this._numberAttr('data-m-step', 1);
		if (_step <= 0) _step = 1;
		return { min: _min, max: _max, step: _step };
	},

	_normalize(_value) {
		var _opt = this._options();
		var _empty = (_value == null || String(_value).trim() === '');
		var _n = _empty ? NaN : Number(_value);
		if (!Number.isFinite(_n)) _n = _opt.min;
		_n = Math.max(_opt.min, Math.min(_opt.max, _n));
		_n = _opt.min + Math.round((_n - _opt.min) / _opt.step) * _opt.step;
		_n = Math.max(_opt.min, Math.min(_opt.max, _n));
		var _places = [_opt.min, _opt.max, _opt.step].reduce(function (_maxPlaces, _nVal) {
			var _text = String(_nVal);
			var _dot = _text.indexOf('.');
			return Math.max(_maxPlaces, _dot === -1 ? 0 : _text.length - _dot - 1);
		}, 0);
		return Number(_n.toFixed(_places));
	},

	_renderSlider() {
		var _o = this.el;
		var _opt = this._options();
		var _label = moca.$g.nul(_o.getAttribute('data-m-label'));
		var _ariaLabel = moca.$g.nul(_o.getAttribute('aria-label')) || _label || '값 선택';
		var _unit = moca.$g.nul(_o.getAttribute('data-m-unit'));
		var _showValue = _o.getAttribute('data-m-showvalue') !== 'false';
		var _showScale = _o.getAttribute('data-m-showscale') !== 'false';
		var _value = this._normalize(_o.getAttribute('data-m-value'));

		_o.classList.add('moca_slider');
		_o.innerHTML = '';

		if (_label || _showValue) {
			var _head = document.createElement('div');
			_head.className = 'msl_head';
			if (_label) {
				var _labelEl = document.createElement('span');
				_labelEl.className = 'msl_label';
				_labelEl.textContent = _label;
				_head.appendChild(_labelEl);
			}
			if (_showValue) {
				var _output = document.createElement('output');
				_output.className = 'msl_value';
				_head.appendChild(_output);
			}
			_o.appendChild(_head);
		}

		var _input = document.createElement('input');
		_input.type = 'range';
		_input.className = 'msl_input';
		_input.min = String(_opt.min);
		_input.max = String(_opt.max);
		_input.step = String(_opt.step);
		_input.value = String(_value);
		_input.setAttribute('aria-label', _ariaLabel);
		_o.appendChild(_input);

		if (_showScale) {
			var _scale = document.createElement('div');
			_scale.className = 'msl_scale';
			_scale.setAttribute('aria-hidden', 'true');
			var _minEl = document.createElement('span');
			var _maxEl = document.createElement('span');
			_minEl.textContent = _opt.min + _unit;
			_maxEl.textContent = _opt.max + _unit;
			_scale.appendChild(_minEl);
			_scale.appendChild(_maxEl);
			_o.appendChild(_scale);
		}

		if (_o.getAttribute('data-m-readonly') === 'true') _input.disabled = true;
		this._syncView();

		var _self = this;
		_input.addEventListener('input', function () {
			_self._syncView();
			_self._callEvent('data-m-oninput');
		});
		_input.addEventListener('change', function () {
			_self._syncView();
			_self._callEvent('data-m-onchange');
		});
	},

	_callEvent(_attr) {
		var _fn = moca.$g.resolveFn(moca.$g.nul(this.el.getAttribute(_attr)));
		if (typeof _fn === 'function') _fn(this, this.getValue());
	},

	_syncView() {
		var _input = this.el.querySelector('.msl_input');
		if (!_input) return;
		var _value = Number(_input.value);
		var _min = Number(_input.min);
		var _max = Number(_input.max);
		var _percent = _max === _min ? 0 : ((_value - _min) / (_max - _min)) * 100;
		var _unit = moca.$g.nul(this.el.getAttribute('data-m-unit'));
		this.el.style.setProperty('--m-slider-percent', _percent + '%');
		this.el.setAttribute('data-m-value', _input.value);
		var _output = this.el.querySelector('.msl_value');
		if (_output) _output.textContent = _input.value + _unit;
	},

	getValue() {
		var _input = this.el.querySelector('.msl_input');
		return _input ? _input.value : '';
	},

	setValue(_value) {
		var _input = this.el.querySelector('.msl_input');
		if (!_input) return;
		_input.value = String(this._normalize(_value));
		this._syncView();
	},

	setReadOnly(_bool) {
		var _readonly = (_bool === true || _bool === 'true');
		var _input = this.el.querySelector('.msl_input');
		if (_input) _input.disabled = _readonly;
		this.el.setAttribute('data-m-readonly', _readonly ? 'true' : 'false');
	},
};

class Slider extends Component {
	constructor(div) {
		super(div);
		Object.setPrototypeOf(div, SLIDER_EL_FACADE);
		div._comp = this;
		this._renderSlider();
	}
}

for (const _k of Object.keys(sliderProto)) {
	Object.defineProperty(Slider.prototype, _k, {
		value: sliderProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

const SLIDER_EL_FACADE = Component.buildElementFacade(Slider);

Component.register('slider', Slider);
