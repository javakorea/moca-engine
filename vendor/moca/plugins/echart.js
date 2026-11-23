/*
 * echart — Apache ECharts(차트)를 감싼 MOCA 컴포넌트
 * --------------------------------------------------------------------------
 * 위치: vendor/moca/plugins/ — 써드파티 솔루션 래퍼 컴포넌트는 엔진 코어(js/)와 분리해
 *       plugins/ 에 둔다. 로드는 frame._componentSrc 가 벤더 본체 → 래퍼 순으로 지연 로드.
 * --------------------------------------------------------------------------
 * <div data-m-type="echart" id="cht_sales" class="moca_echart"></div>
 *
 * - 외부 솔루션 연동 규칙(ckeditor 와 동일): 화면은 MOCA 컴포넌트로 선언하고
 *   setValue/getValue 만 쓴다. 값(=echarts option 객체)의 문법은 ECharts 제품 API 그대로다 —
 *   엔진은 option 내용을 해석하지 않고 인스턴스 관리(생성·리사이즈·해제)만 담당한다.
 *   option 이상의 제품 API(dispatchAction, on 등)가 필요하면 getChart(cb)/getChartObj() 로
 *   실제 echarts 인스턴스를 받아 제품 API 를 직접 쓴다.
 *
 * - 게으른 초기화(lazy) : echarts 인스턴스는 실제로 option 을 넣거나(setValue)
 *   getChart/onReady 로 명시 요청할 때 최초 1회 생성한다. 숨겨진 영역(모바일 상세
 *   오버레이 등)에서 미리 생성해 0×0 크기로 그려지는 낭비를 막는다.
 *
 * - 자동 리사이즈 : 생성 시 ResizeObserver 로 자기 크기 변화를 관찰해 chart.resize() —
 *   레이아웃 pane 비율 변경·창 크기 변경·모바일 세로스택 전환을 화면 코드 없이 추종한다.
 *   (TPL007 처럼 화면마다 window resize 리스너를 다는 코드가 필요 없다)
 *
 * - 벤더 로드 : frame._componentSrc.echart 가 echarts.min.js → plugins/echart.js 순으로 지연 로드한다.
 *   화면이 echarts 전역을 직접 참조하는 경우는 종전대로 frame._vendorSrc.echarts 가 커버.
 *
 * 속성: data-m-theme(echarts 테마명. 미지정 시 'dark' — 현행 앱 기조)
 * 메서드: setValue(option)/getValue(), clear(),
 *         getChart(cb)/onReady(cb)(인스턴스 준비 후 cb(chart)), getChartObj(), resize(), destroy()
 */
const echartProto = {

	_renderEchart() {
		var o = this.el;
		if (o.tagName !== 'DIV') return;

		this._chart   = null;    // echarts 인스턴스 (lazy)
		this._pending = null;    // 인스턴스 생성 전 setValue 로 들어온 option (생성 시 반영)
		this._ro      = null;    // ResizeObserver
		this._theme   = moca.$g.nul(o.getAttribute('data-m-theme')) || 'dark';

		// 스타일 클래스 자동 부여(grid defaultValues 방식) — 크기(100%×100%)가 클래스에서 나오므로
		// 빠뜨리면 높이 0 으로 조용히 안 보인다. 화면이 명시했으면 그대로.
		if (!o.classList.contains('moca_echart')) o.classList.add('moca_echart');
	},

	/* echarts 인스턴스 최초 생성 (멱등 — 이미 있으면 무시) */
	_ensureChart() {
		if (this._chart) return;
		if (typeof echarts === 'undefined') {
			console.error('[echart] echarts 미로드 — 벤더 스크립트 로드 순서 확인');
			return;
		}
		this._chart = echarts.init(this.el, this._theme);

		// 크기 변화 자동 추종 — 레이아웃 pane/창/모바일 스택 전환 모두 커버(화면 코드 불필요)
		var self = this;
		this._ro = new ResizeObserver(function () {
			try { self._chart.resize(); } catch (e) {}
		});
		this._ro.observe(this.el);

		if (this._pending) {
			try { this._chart.setOption(this._pending, true); } catch (e) { console.error('[echart] setOption 실패', e); }
		}
	},

	/** echarts 인스턴스를 콜백으로 넘긴다(미생성이면 생성). 제품 API 직접 사용 진입점. */
	getChart(cb) {
		this._ensureChart();
		if (cb && this._chart) cb(this._chart);
	},
	/** getChart 별칭 (ckeditor.onReady 와 동일 관례) */
	onReady(cb) { this.getChart(cb); },

	/** 현재 echarts 인스턴스 반환(아직 생성 전이면 null) */
	getChartObj() { return this._chart; },

	/** 현재 option 반환 — 인스턴스 생성 전이면 대기 중인 option(없으면 null) */
	getValue() {
		return this._chart ? this._chart.getOption() : this._pending;
	},

	/* option 설정(전체 교체 — notMerge). JSON 문자열도 허용.
	   빈 값이면 차트를 비우기만 하고 인스턴스는 만들지 않는다(게으른 초기화 유지). */
	setValue(_option) {
		if (typeof _option === 'string' && _option !== '') {
			try { _option = JSON.parse(_option); } catch (e) { console.error('[echart] option JSON 파싱 실패', e); return; }
		}
		if (!_option) { this.clear(); return; }
		this._pending = _option;
		this._ensureChart();
		if (this._chart) {
			try { this._chart.setOption(_option, true); } catch (e) { console.error('[echart] setOption 실패', e); }
		}
	},

	/** 차트 비우기 — form.reset 등 값 초기화 위임 대응 */
	clear() {
		this._pending = null;
		if (this._chart) this._chart.clear();
	},

	/** 수동 리사이즈(자동 추종 외에 즉시 반영이 필요할 때) */
	resize() {
		if (this._chart) { try { this._chart.resize(); } catch (e) {} }
	},

	/** 컴포넌트 제거 전 ResizeObserver와 echarts 인스턴스를 해제한다. */
	destroy() {
		if (this._ro) {
			this._ro.disconnect();
			this._ro = null;
		}
		if (this._chart) {
			try { this._chart.dispose(); } catch (e) {}
			this._chart = null;
		}
		this._pending = null;
	},

	/* ckeditor 와 동일한 별칭 관례 — 값 위임(setData/getData) */
	setData(_option) { this.setValue(_option); },
	getData()        { return this.getValue(); },
};

/*
 * Echart — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Echart extends Component {
	constructor(div) {
		super(div);                                      // this.el = div, el._comp = this, 등록
		Object.setPrototypeOf(div, ECHART_EL_FACADE);    // 엘리먼트 직접 호출 → 인스턴스 위임(공유 facade)
		div._comp = this;
		this._renderEchart();
	}
}

/* 메서드 본문을 클래스 프로토타입에 단 1벌 부착(비열거 — for..in 안전). */
for (const _k of Object.keys(echartProto)) {
	Object.defineProperty(Echart.prototype, _k, {
		value: echartProto[_k], writable: true, configurable: true, enumerable: false,
	});
}

/* 엘리먼트-측 공유 forwarder facade (메서드 부착 후 1회 생성). */
const ECHART_EL_FACADE = Component.buildElementFacade(Echart);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('echart', Echart);
