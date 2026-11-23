/*
 * MOCA Widget 컴포넌트 (demo)
 * --------------------------------------------------------------------------
 * 위젯 대시보드(카드 그리드 + 편집모드 + 드래그/리사이즈/추가삭제 + localStorage)를
 * 하나의 컴포넌트로 제공한다. 권장 방식은 ui/widget/WGT_*.html 에 위젯 구현을 격리하고
 * 화면 onpageload에서 위젯 목록을 load()한 뒤 draw()하는 것이다. manifest/inline registry도 호환한다.
 *
 * (위젯 대시보드 화면들이 복붙으로 공유하던 위젯 엔진을 추출한 것)
 *
 * ── 마크업 ────────────────────────────────────────────────────────────────
 *   <div data-m-type="widget" id="dashWidget"
 *        data-m-pageid="WIDGET_DASHBOARD"   ← (선택) localStorage 저장 키. 없으면 저장 안 함
 *        data-m-cols="4"                     ← (선택) 그리드 열 수. 기본 4
 *        data-m-editbutton="btnEdit"         ← (선택) 조회모드 편집 버튼 id
 *        data-m-editgroup="btnEditGroup"></div> ← (선택) 편집모드 버튼그룹 id
 *
 * ── 권장 사용법 (source HTML 병렬 등록) ────────────────────────────────────
 *   $p.onpageload = async function () {
 *     var w = $p.get('dashWidget');
 *     await w.load([
 *       { url:'./ui/widget/WGT_WEATHER.html', title:'오늘 날씨' },
 *       { url:'./ui/widget/WGT_NEWS.html', title:'주요 뉴스' }
 *     ]);
 *     w.draw();
 *   };
 *
 *   WGT_*.html 정의 루트:
 *   <div data-m-widget-definition data-m-widgetid="weather_today"
 *        data-m-defaultcols="1" data-m-defaultrows="1"
 *        data-m-addicon="⛅" data-m-addtype="날씨"></div>
 *   선택 생명주기: $p.onwidgetrefresh(ctx) / onwidgetresize(ctx) / onwidgetdestroy()
 *
 * ── 기존 inline registry 사용법(호환) ──────────────────────────────────────
 *   $p.onpageload = function () {
 *     var w = $p.get('dashWidget');
 *
 *     // 1) 위젯 정의 — 키 → { 제목/기본크기/추가패널표시 + render 콜백 }
 *     w.setRegistry({
 *       kpi_sale: {
 *         title:'연간 총매출', defaultCols:1, defaultRows:0,
 *         addIcon:'📊', addType:'지표 카드',
 *         renderCard: function (card, ctx) {           // 카드 전체를 직접 채움(헤더 없는 KPI 등)
 *           card.innerHTML = '<div class="widget_kpi_inner">...</div>';
 *         }
 *       },
 *       chart_sales: {
 *         title:'월별 매출', defaultCols:2, defaultRows:1, addIcon:'📈', addType:'차트',
 *         render: function (body, ctx) {               // 엔진이 그린 카드 헤더(제목) 아래 body 만 채움
 *           body.classList.add('widget_chart_body');
 *           echarts.init(body).setOption({...});
 *         }
 *       }
 *     });
 *
 *     // 2) 기본 배치 — localStorage 저장분이 있으면 자동 병합/복원
 *     w.setLayout([ {id:'kpi_sale',cols:1,rows:0}, {id:'chart_sales',cols:2,rows:1} ]);
 *
 *     // 3) (선택) 훅
 *     w.onResize     = function () { ...차트 resize 등... };
 *
 *     w.render();                    // 최초 렌더
 *   };
 *
 *   // 데이터 재조회 후 카드 내용만 다시 그림(배치 유지): w.refresh();
 *   // 로드 실패/빈 상태: w.showEmpty('위젯 구성을 불러오지 못했습니다.');
 *   // 화면 헤더 버튼: onclick="$p.get('dashWidget').startEdit()" / .saveEdit() / .cancelEdit() / .showAddPanel()
 *
 * ── render vs renderCard ──────────────────────────────────────────────────
 *   · render(body, ctx)     : 엔진이 만든 카드 셸(제목 헤더 + 본문 div)의 "본문 div"를 채운다.
 *   · renderCard(card, ctx) : 카드 셸을 만들지 않고 카드 전체를 직접 채운다(헤더 커스텀/KPI 등).
 *   ctx = { id, cfg, cols, rows, widget }  (widget = 이 컴포넌트 인스턴스)
 *
 * 인스턴스 모델: this = Widget 인스턴스, this.el = DOM(div). (Grid/Layout 과 동일 패턴)
 * ========================================================================== */

const widgetProto = {

    /* ── 생성 시 컨테이너/부속(편집배너·추가패널) 초기화 ─────────────────── */
    _renderWidget () {
        var el = this.el;
        el.classList.add('widget_grid');

        var cols = parseInt(el.getAttribute('data-m-cols'), 10);
        if (cols && cols !== 4) el.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)';

        this.pageId    = el.getAttribute('data-m-pageid') || '';
        this.registry  = this.registry || {};
        this.layout    = this.layout   || [];
        this.defaultLayout = this.defaultLayout || [];
        this._sourceUrls = this._sourceUrls || {};
        this._layoutInitialized = false;
        this._editMode = false;
        this._origLayout = null;
        this._dragSrc  = null;
        this._fillDelay = 60;

        this._ensureBanner();
        this._ensureOverlay();
        this._bindOutsideClick();
        this._bindWindowResize();
    },

    /* localStorage 저장 키 */
    _storeKey () { return this.pageId ? ('wdash_layout_' + this.pageId) : ''; },

    /* 이 컴포넌트가 속한 frame 스코프 id (런타임 인라인 핸들러 생성용) */
    _scopeId () {
        var sc = moca.$g.getScope(this.el);
        return sc ? sc.scopeId : '';
    },

    /* ── source HTML/manifest 등록 ─────────────────────────────────────────
       source: WGT_*.html URL, {url,title}, 이들의 배열, 또는 {widgets,defaultLayout} manifest.
       배열은 병렬로 읽되 registry/defaultLayout에는 배열 순서대로 등록한다.
       JSON URL을 넘기면 manifest 안의 상대경로는 manifest 위치를 기준으로 해석한다. */
    async load (source) {
        var spec = await this._resolveLoadSource(source, document.baseURI);
        var pending = [];
        var batchUrls = {};

        for (var i = 0; i < spec.items.length; i++) {
            var item = spec.items[i];
            var registeredId = this._sourceUrls[item.url];
            if (registeredId) {
                if (item.title && this.registry[registeredId]) this.registry[registeredId].title = item.title;
                continue;
            }
            if (batchUrls[item.url]) continue;
            batchUrls[item.url] = true;
            pending.push(item);
        }

        var definitions = await Promise.all(pending.map(this._readSourceDefinition.bind(this)));
        for (var j = 0; j < definitions.length; j++) this._registerSourceDefinition(definitions[j]);

        if (Array.isArray(spec.defaultLayout)) {
            this.defaultLayout = this._normalizeDefaultLayout(spec.defaultLayout);
        }
        this._layoutInitialized = false;
        return this;
    },

    async _resolveLoadSource (source, baseUrl) {
        if (Array.isArray(source)) {
            var parts = await Promise.all(source.map(function (item) {
                return this._resolveLoadSource(item, baseUrl);
            }, this));
            var combined = { items: [], defaultLayout: null };
            for (var i = 0; i < parts.length; i++) {
                combined.items = combined.items.concat(parts[i].items);
                if (Array.isArray(parts[i].defaultLayout)) combined.defaultLayout = parts[i].defaultLayout;
            }
            return combined;
        }
        if (source && typeof source === 'object') {
            if (typeof source.url === 'string' && source.url.trim() !== '') {
                if (source.title != null && typeof source.title !== 'string') {
                    throw new TypeError('[Widget.load] title은 문자열이어야 합니다: ' + source.url);
                }
                return {
                    items: [{
                        url: new URL(source.url, baseUrl || document.baseURI).toString(),
                        title: typeof source.title === 'string' ? source.title.trim() : ''
                    }],
                    defaultLayout: null
                };
            }
            if (Array.isArray(source.widgets) || Array.isArray(source.defaultLayout)) {
                var manifest = await this._resolveLoadSource(source.widgets || [], baseUrl);
                if (Array.isArray(source.defaultLayout)) manifest.defaultLayout = source.defaultLayout;
                return manifest;
            }
            throw new TypeError('[Widget.load] 객체 source에는 url 또는 widgets가 필요합니다.');
        }
        if (typeof source !== 'string' || source.trim() === '') {
            throw new TypeError('[Widget.load] source는 URL, {url,title}, 배열 또는 manifest 객체여야 합니다.');
        }

        var url = new URL(source, baseUrl || document.baseURI).toString();
        if (/\.json(?:[?#]|$)/i.test(url)) {
            var response = await fetch(url, { credentials: 'same-origin' });
            if (!response.ok) throw new Error('[Widget.load] manifest 로드 실패: ' + url + ' (' + response.status + ')');
            return this._resolveLoadSource(await response.json(), url);
        }
        return { items: [{ url: url, title: '' }], defaultLayout: null };
    },

    async _readSourceDefinition (item) {
        var doc = await moca.$g.getDocAsync(item.url);
        var root = doc && doc.querySelector ? doc.querySelector('[data-m-widget-definition]') : null;
        if (!root) throw new Error('[Widget.load] data-m-widget-definition을 찾을 수 없습니다: ' + item.url);

        var id = (root.getAttribute('data-m-widgetid') || '').trim();
        if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(id)) {
            throw new Error('[Widget.load] 올바른 data-m-widgetid가 필요합니다: ' + item.url);
        }

        var readInt = function (name, fallback) {
            var value = parseInt(root.getAttribute(name), 10);
            return Number.isFinite(value) ? value : fallback;
        };
        var readBool = function (name, fallback) {
            var value = root.getAttribute(name);
            return value == null ? fallback : value !== 'false';
        };
        var cfg = {
            title: item.title || id,
            defaultCols: Math.min(4, Math.max(1, readInt('data-m-defaultcols', 1))),
            defaultRows: Math.min(3, Math.max(0, readInt('data-m-defaultrows', 1))),
            addIcon: root.getAttribute('data-m-addicon') || '📦',
            addType: root.getAttribute('data-m-addtype') || '위젯',
            showHeader: readBool('data-m-showheader', true),
            src: item.url
        };
        return {
            id: id,
            url: item.url,
            cfg: cfg,
            defaultVisible: readBool('data-m-defaultvisible', true)
        };
    },

    _registerSourceDefinition (definition) {
        var id = definition.id;
        if (this.registry[id] && this.registry[id].src !== definition.url) {
            throw new Error('[Widget.load] 중복 위젯 id: ' + id);
        }
        if (this.registry[id]) return;

        var cfg = definition.cfg;
        this.registry[id] = cfg;
        this._sourceUrls[definition.url] = id;

        if (definition.defaultVisible && !this.defaultLayout.some(function (it) { return it.id === id; })) {
            this.defaultLayout.push({ id: id, cols: cfg.defaultCols, rows: cfg.defaultRows });
        }
    },

    _normalizeDefaultLayout (layout) {
        var self = this, seen = {};
        return layout.map(function (item) {
            var id = item && item.id;
            var cfg = self.registry[id];
            if (!cfg) throw new Error('[Widget.load] defaultLayout에 등록되지 않은 위젯 id가 있습니다: ' + id);
            if (seen[id]) throw new Error('[Widget.load] defaultLayout 중복 id: ' + id);
            seen[id] = true;
            var cols = item.cols == null ? cfg.defaultCols : Number(item.cols);
            var rows = item.rows == null ? cfg.defaultRows : Number(item.rows);
            return {
                id: id,
                cols: Math.min(4, Math.max(1, Number.isFinite(cols) ? cols : cfg.defaultCols)),
                rows: Math.min(3, Math.max(0, Number.isFinite(rows) ? rows : cfg.defaultRows))
            };
        });
    },

    /* ── 위젯 정의 등록 ──────────────────────────────────────────────────── */
    setRegistry (reg) { this.registry = reg || {}; return this; },

    /* ── 기본 배치 설정 + localStorage 복원/병합 ─────────────────────────── */
    setLayout (defaultLayout) {
        this.layout = this._restoreLayout(defaultLayout || []);
        this._layoutInitialized = true;
        if (this._migrated) { this._migrated = false; this._save(); } // 구형식 → v2 즉시 승격
        return this;
    },

    getLayout () { return this.layout; },

    /* 저장분(있으면)을 기본배치와 병합해 복원.
       저장 형식 v2: {items:[{id,cols,rows}], known:[id…]} — known 은 이 브라우저가 이미 본 위젯 id.
       기본배치 위젯이 known 에 없을 때만 "신규"로 판단해 뒤에 추가한다. known 에 있는데 items 에
       없는 것은 사용자가 삭제한 위젯이므로 되살리지 않는다(구버전은 이 구분이 없어 삭제한 기본
       위젯이 매 로드마다 부활했다 — 2026-07-23).
       하위호환: 구형식(배열)은 삭제 여부를 알 수 없으므로 자동 추가 없이 v2 로 승격만 한다. */
    _restoreLayout (defaultLayout) {
        var reg = this.registry, key = this._storeKey();
        var out = JSON.parse(JSON.stringify(defaultLayout || []));
        var defIds = out.map(function (d) { return d.id; });
        this._known = defIds.slice();
        if (!key) return out;
        try {
            var saved  = JSON.parse(localStorage.getItem(key) || 'null');
            var legacy = Array.isArray(saved);
            var items  = legacy ? saved : (saved && Array.isArray(saved.items) ? saved.items : null);
            if (!items) return out;
            var known = legacy ? [] : (Array.isArray(saved.known) ? saved.known : []);

            var valid = [], ids = [];
            items.forEach(function (it) {
                var id  = (typeof it === 'string') ? it : it.id;
                var cfg = reg[id];
                if (!cfg) return;                        // 레지스트리에 없는 위젯은 스킵
                valid.push({
                    id:   id,
                    cols: (it && it.cols != null) ? it.cols : cfg.defaultCols,
                    rows: (it && it.rows != null) ? it.rows : cfg.defaultRows
                });
                ids.push(id);
            });
            /* known 에 없는 신규 기본 위젯만 뒤에 자동 추가 (구형식은 추가하지 않음) */
            if (!legacy) {
                out.forEach(function (def) {
                    if (ids.indexOf(def.id) === -1 && known.indexOf(def.id) === -1) {
                        valid.push(def); ids.push(def.id);
                    }
                });
            }
            this._known    = this._dedupe(known.concat(defIds, ids));
            this._migrated = legacy;
            return valid;
        } catch (e) { return out; }
    },

    _dedupe (arr) {
        var seen = {};
        return arr.filter(function (v) { return seen[v] ? false : (seen[v] = true); });
    },

    _save () {
        var key = this._storeKey();
        if (!key) return;
        this._known = this._dedupe((this._known || []).concat(this.layout.map(function (it) { return it.id; })));
        try { localStorage.setItem(key, JSON.stringify({ items: this.layout, known: this._known })); } catch (e) {}
    },

    /* ── 전체 렌더: DOM 재구성 + 내용 채움 ──────────────────────────────── */
    render () {
        this._buildItems();
        this._applyEditMode();
        this._refreshLayout();
        return this;
    },

    /* source 위젯 권장 최초 렌더 API — 저장 배치가 없으면 manifest defaultLayout 적용 */
    draw () {
        if (!this._layoutInitialized) this.setLayout(this.defaultLayout || []);
        return this.render();
    },

    /* 카드 DOM(그리드 아이템) 재구성 */
    _buildItems () {
        var self = this, grid = this.el;
        var existing = {};
        grid.querySelectorAll(':scope > .widget_item').forEach(function (item) {
            existing[item.getAttribute('data-id')] = item;
        });
        this.layout.forEach(function (item) {
            var cfg = self.registry[item.id];
            if (!cfg) return;
            var mode = self._widgetMode(cfg);
            var node = existing[item.id];
            if (node && node.getAttribute('data-widget-mode') !== mode) {
                self._disposeSourceItem(node);
                node.remove();
                node = null;
            }
            if (!node) node = self._buildWidgetEl(item.id, cfg, item.cols, item.rows);
            else {
                self._syncWidgetItemSize(node, item.cols, item.rows);
                var title = node.querySelector('.widget_card_title');
                if (title) title.textContent = cfg.title || '';
            }
            grid.appendChild(node); // 기존 node면 이동만 하므로 source frame/상태 유지
            delete existing[item.id];
        });
        Object.keys(existing).forEach(function (id) {
            self._disposeSourceItem(existing[id]);
            existing[id].remove();
        });
    },

    /* 데이터 재조회 후 카드 내용만 다시 그림(배치 유지) — 각 위젯 render/renderCard 재호출 */
    refresh (id) {
        this._scheduleFill(id, true);
        return this;
    },

    /* 배치 편집 후 새 카드만 mount. 기존 source 위젯에는 데이터 refresh 훅을 발화하지 않는다. */
    _refreshLayout () {
        this._scheduleFill(null, false);
    },

    _scheduleFill (id, notifySource) {
        var self = this;
        setTimeout(function () {
            var items = self.el.querySelectorAll(':scope > .widget_item');
            for (var i = 0; i < items.length; i++) {
                if (!id || items[i].getAttribute('data-id') === id) self._fillOne(items[i], notifySource);
            }
        }, this._fillDelay);
    },

    _fillOne (item, notifySource) {
        var id  = item.getAttribute('data-id');
        var cfg = this.registry[id];
        if (!cfg) return;
        var lay = this._findLayout(id) || { cols: cfg.defaultCols, rows: cfg.defaultRows };
        var ctx = { id: id, cfg: cfg, cols: lay.cols, rows: lay.rows, widget: this };
        if (cfg.src) {
            this._fillSource(item, cfg, ctx, notifySource);
            return;
        }
        var card = item.querySelector('.widget_card');
        if (!card) return;
        try {
            if (typeof cfg.renderCard === 'function') {
                cfg.renderCard(card, ctx);
            } else if (typeof cfg.render === 'function') {
                var body = card.querySelector('.widget_body');
                if (body) cfg.render(body, ctx);
            }
        } catch (e) { if (window.console) console.error('[widget] render error:', id, e); }
    },

    _fillSource (item, cfg, ctx, notifySource) {
        var body = item.querySelector('.widget_body');
        if (!body) return;
        var host = body.querySelector(':scope > .moca_widget_frame');
        if (host && host.getAttribute('data-m-src') === cfg.src) {
            if (host._widgetLoadPromise) return;
            if (notifySource) this._callSourceHook(item, 'onwidgetrefresh', ctx);
            return;
        }

        if (host) this._disposeSourceItem(item);
        body.innerHTML = '';
        host = document.createElement('div');
        host.className = 'moca_widget_frame';
        host.setAttribute('data-m-type', 'frame');
        host.setAttribute('data-m-src', cfg.src);
        /* 로드 전 진행표시 — 카드마다 자기 스피너를 갖는다. frame.load 가 host 내용을
           화면으로 통째로 갈아끼우므로 완료 시 저절로 사라진다(별도 제거 코드 불필요).
           이게 없으면 카드들이 빈 채로 접혀 위로 몰렸다가 로드 순서대로 펼쳐져 화면이
           출렁였다 — 특히 행 높이가 내용 기반인 모바일(2026-08-27 지적). */
        host.innerHTML = '<div class="widget_loading" aria-label="불러오는 중"><span></span></div>';
        body.appendChild(host);
        frame._installFrameApi(host);

        var param = { widget: { id: ctx.id, cols: ctx.cols, rows: ctx.rows, pageId: this.pageId } };
        host._widgetLoadPromise = frame.load(host, cfg.src, param).catch(function (e) {
            console.error('[Widget] source 위젯 로드 실패:', cfg.src, e);
            body.innerHTML = '<div class="add_widget_empty">위젯을 불러오지 못했습니다.</div>';
        }).finally(function () {
            host._widgetLoadPromise = null;
        });
    },

    _callSourceHook (item, hookName, ctx) {
        var host = item && item.querySelector('.moca_widget_frame');
        var scope = host && typeof host.getScope === 'function' ? host.getScope() : null;
        var hook = scope && scope[hookName];
        if (typeof hook !== 'function') return;
        try { return hook(ctx); }
        catch (e) { console.error('[Widget] ' + hookName + ' 오류:', item.getAttribute('data-id'), e); }
    },

    _disposeSourceItem (item) {
        var host = item && item.querySelector('.moca_widget_frame');
        if (!host) return;
        var scope = typeof host.getScope === 'function' ? host.getScope() : null;
        if (scope && typeof scope.onwidgetdestroy === 'function') {
            try { scope.onwidgetdestroy(); }
            catch (e) { console.error('[Widget] onwidgetdestroy 오류:', item.getAttribute('data-id'), e); }
        }
        var scopeId = host.getAttribute('data-m-scopeid');
        if (scopeId && mocaTop[scopeId] === scope) delete mocaTop[scopeId];
    },

    /* ── 그리드 아이템 1개 생성(편집바 + 카드 셸) ───────────────────────── */
    _buildWidgetEl (id, cfg, cols, rows) {
        var self = this;
        var sid = this._scopeId();
        var H   = sid + ".get('" + this.el.id + "')";      // 런타임 핸들러 타깃 = 이 컴포넌트

        var item = document.createElement('div');
        var cls  = 'widget_item';
        if (cols > 1) cls += ' ws_c' + cols;
        if (rows === 0) cls += ' ws_rh';
        else if (rows > 1) cls += ' ws_r' + rows;
        item.className = cls;
        item.setAttribute('data-id', id);
        item.setAttribute('data-widget-mode', this._widgetMode(cfg));
        item.setAttribute('draggable', 'true');

        /* 크기 조절 피커 */
        var pickerHtml =
            '<div class="wsp_row"><span class="wsp_lbl">너비</span>' +
            [1, 2, 3, 4].map(function (c) {
                return '<button class="wsp_btn' + (c === cols ? ' active' : '') + '" data-wsp-cols="' + c +
                    '" onclick="' + H + '._setWidgetCols(\'' + id + '\',' + c + ')">' + c + '칸</button>';
            }).join('') + '</div>' +
            '<div class="wsp_row"><span class="wsp_lbl">높이</span>' +
            [0, 1, 2, 3].map(function (r) {
                var label = r === 0 ? '½행' : r + '행';
                return '<button class="wsp_btn' + (r === rows ? ' active' : '') + '" data-wsp-rows="' + r +
                    '" onclick="' + H + '._setWidgetRows(\'' + id + '\',' + r + ')">' + label + '</button>';
            }).join('') + '</div>';

        /* 편집 바 */
        var bar = document.createElement('div');
        bar.className = 'widget_edit_bar';
        bar.innerHTML =
            '<span class="widget_drag_handle" title="드래그하여 이동">⠿⠿</span>' +
            '<div class="wsp_wrap">' +
                '<button class="widget_resize_btn" title="크기 조절" onclick="' + H + '._toggleResizePicker(\'' + id + '\')">⊞ 크기</button>' +
                '<div class="ws_picker" data-wsp-for="' + id + '">' + pickerHtml + '</div>' +
            '</div>' +
            '<div class="widget_move_btns">' +
                '<button class="widget_move_btn up"   title="위로 이동"   onclick="' + H + '.moveWidget(\'' + id + '\',-1)">↑</button>' +
                '<button class="widget_move_btn down" title="아래로 이동" onclick="' + H + '.moveWidget(\'' + id + '\',1)">↓</button>' +
            '</div>' +
            '<button class="widget_remove_btn" title="위젯 제거" onclick="' + H + '.removeWidget(\'' + id + '\')">✕</button>';
        item.appendChild(bar);

        /* 카드 셸 — renderCard 면 빈 카드, render 면 (제목 헤더 +) 본문 div */
        var card = document.createElement('div');
        card.className = 'widget_card';
        if (typeof cfg.renderCard !== 'function') {
            var head = (cfg.title && cfg.showHeader !== false)
                ? '<div class="widget_card_hd"><span class="widget_card_title">' + moca.$g.sanitizeHtml(cfg.title) + '</span></div>'   // §66
                : '';
            card.innerHTML = head + '<div class="widget_body"></div>';
        }
        item.appendChild(card);

        /* 드래그 — 핸들러는 item 을 인자로 받아 인스턴스 메서드에 위임(this=인스턴스 유지) */
        item.addEventListener('dragstart', function (e) { self._dragStart(e, item); });
        item.addEventListener('dragend',   function ()  { self._dragEnd(item); });
        item.addEventListener('dragover',  function (e) { self._dragOver(e, item); });
        item.addEventListener('dragleave', function ()  { self._dragLeave(item); });
        item.addEventListener('drop',      function (e) { self._dragDrop(e, item); });

        return item;
    },

    _syncWidgetItemSize (item, cols, rows) {
        item.classList.remove('ws_c2', 'ws_c3', 'ws_c4', 'ws_rh', 'ws_r2', 'ws_r3');
        if (cols > 1) item.classList.add('ws_c' + cols);
        if (rows === 0) item.classList.add('ws_rh');
        else if (rows > 1) item.classList.add('ws_r' + rows);
        item.querySelectorAll('[data-wsp-cols]').forEach(function (button) {
            button.classList.toggle('active', Number(button.getAttribute('data-wsp-cols')) === cols);
        });
        item.querySelectorAll('[data-wsp-rows]').forEach(function (button) {
            button.classList.toggle('active', Number(button.getAttribute('data-wsp-rows')) === rows);
        });
    },

    _widgetMode (cfg) {
        if (typeof cfg.renderCard === 'function') return 'card';
        return (cfg.src ? 'source' : 'body') + (cfg.showHeader === false ? '-noheader' : '-header');
    },

    _findLayout (id) {
        for (var i = 0; i < this.layout.length; i++) if (this.layout[i].id === id) return this.layout[i];
        return null;
    },

    /* ── 크기 조절 ──────────────────────────────────────────────────────── */
    _toggleResizePicker (id) {
        var picker = this.el.querySelector('.ws_picker[data-wsp-for="' + id + '"]');
        if (!picker) return;
        var isOpen = picker.classList.contains('open');
        this.el.querySelectorAll('.ws_picker.open').forEach(function (p) { p.classList.remove('open'); });
        if (!isOpen) picker.classList.add('open');
    },

    _setWidgetCols (id, cols) {
        var lay = this._findLayout(id);
        this.resizeWidget(id, cols, lay ? lay.rows : 1);
    },

    _setWidgetRows (id, rows) {
        var lay = this._findLayout(id);
        this.resizeWidget(id, lay ? lay.cols : 1, rows);
    },

    resizeWidget (id, cols, rows) {
        var lay = this._findLayout(id);
        if (lay) { lay.cols = cols; lay.rows = rows; }

        var el = this.el.querySelector('.widget_item[data-id="' + id + '"]');
        if (el) {
            el.className = 'widget_item';
            if (cols > 1) el.classList.add('ws_c' + cols);
            if (rows === 0) el.classList.add('ws_rh');
            else if (rows > 1) el.classList.add('ws_r' + rows);
        }

        var picker = this.el.querySelector('.ws_picker[data-wsp-for="' + id + '"]');
        if (picker) {
            picker.querySelectorAll('[data-wsp-cols]').forEach(function (btn) {
                btn.classList.toggle('active', Number(btn.getAttribute('data-wsp-cols')) === cols);
            });
            picker.querySelectorAll('[data-wsp-rows]').forEach(function (btn) {
                btn.classList.toggle('active', Number(btn.getAttribute('data-wsp-rows')) === rows);
            });
        }

        var self = this;
        setTimeout(function () {
            var item = self.el.querySelector('.widget_item[data-id="' + id + '"]');
            var cfg = self.registry[id];
            var lay = self._findLayout(id);
            if (item && cfg && lay) {
                self._callSourceHook(item, 'onwidgetresize', {
                    id: id, cfg: cfg, cols: lay.cols, rows: lay.rows, widget: self
                });
            }
            if (typeof self.onResize === 'function') self.onResize();
        }, 80);
    },

    /* ── 편집 모드 ──────────────────────────────────────────────────────── */
    _applyEditMode () {
        var banner = this._banner;
        if (this._editMode) {
            this.el.classList.add('edit_mode');
            if (banner) banner.classList.add('show');
        } else {
            this.el.classList.remove('edit_mode');
            if (banner) banner.classList.remove('show');
        }
        this._syncEditControls();
        if (typeof this.onEditChange === 'function') this.onEditChange(this._editMode);
    },

    /* data-m-editbutton/editgroup으로 연결한 화면 헤더 컨트롤을 편집상태에 맞춰 자동 전환 */
    _syncEditControls () {
        var scope = moca.$g.getScope(this.el);
        if (!scope || typeof scope.get !== 'function') return;
        var editButtonId = (this.el.getAttribute('data-m-editbutton') || '').trim();
        var editGroupId = (this.el.getAttribute('data-m-editgroup') || '').trim();
        var editButton = editButtonId ? scope.get(editButtonId) : null;
        var editGroup = editGroupId ? scope.get(editGroupId) : null;
        if (editButton) editButton.hidden = this._editMode;
        if (editGroup) editGroup.hidden = !this._editMode;
    },

    /* 로드 실패·등록 없음 등 위젯 보드의 빈 상태를 공통 마크업으로 표시 */
    showEmpty (message) {
        var self = this;
        this.el.querySelectorAll(':scope > .widget_item').forEach(function (item) {
            self._disposeSourceItem(item);
        });
        this.el.innerHTML = '';
        var empty = document.createElement('div');
        empty.className = 'add_widget_empty';
        empty.textContent = message || '표시할 위젯이 없습니다.';
        this.el.appendChild(empty);
        return this;
    },

    startEdit () {
        this._editMode   = true;
        this._origLayout = JSON.parse(JSON.stringify(this.layout));
        this._applyEditMode();
    },

    saveEdit () {
        this._editMode   = false;
        this._origLayout = null;
        this._applyEditMode();
        this._save();
    },

    cancelEdit () {
        this._editMode = false;
        if (this._origLayout) {
            this.layout      = JSON.parse(JSON.stringify(this._origLayout));
            this._origLayout = null;
            this._buildItems();
            this._applyEditMode();
            this._refreshLayout();
        } else {
            this._applyEditMode();
        }
    },

    /* ── 위젯 순서 이동 / 제거 / 추가 ───────────────────────────────────── */
    moveWidget (id, dir) {
        var idx = -1;
        for (var i = 0; i < this.layout.length; i++) if (this.layout[i].id === id) { idx = i; break; }
        if (idx < 0) return;
        var next = idx + dir;
        if (next < 0 || next >= this.layout.length) return;
        var it = this.layout.splice(idx, 1)[0];
        this.layout.splice(next, 0, it);
        this._buildItems();
        this._applyEditMode();
        this._refreshLayout();
    },

    removeWidget (id) {
        this.layout = this.layout.filter(function (it) { return it.id !== id; });
        this._buildItems();
        this._applyEditMode();
        this._refreshLayout();
    },

    addWidget (id) {
        var cfg = this.registry[id];
        if (!cfg || this._findLayout(id)) return;
        this.layout.push({ id: id, cols: cfg ? cfg.defaultCols : 1, rows: cfg ? cfg.defaultRows : 1 });
        this.closeAddPanel();
        this._buildItems();
        this._applyEditMode();
        this._refreshLayout();
    },

    showAddPanel () {
        var self = this;
        var activeIds = this.layout.map(function (it) { return it.id; });
        var registered = Object.keys(this.registry);
        var list = this._addList;
        list.innerHTML = '';
        if (!registered.length) {
            list.innerHTML = '<div class="add_widget_empty">등록된 위젯이 없습니다.</div>';
        } else {
            registered.forEach(function (id) {
                var cfg = self.registry[id];
                var isAdded = activeIds.indexOf(id) !== -1;
                var btn = document.createElement('button');
                btn.className = 'add_widget_btn' + (isAdded ? ' is_added' : '');
                btn.disabled = isAdded;
                btn.innerHTML =   // §66
                    '<div class="add_widget_btn_icon">' + moca.$g.sanitizeHtml(cfg.addIcon || '📦') + '</div>' +
                    '<div><div class="add_widget_btn_name">' + moca.$g.sanitizeHtml(cfg.title || id) + '</div>' +
                    '<div class="add_widget_btn_type">' + moca.$g.sanitizeHtml(cfg.addType || '위젯') + (isAdded ? ' · 추가됨' : '') + '</div></div>';
                if (!isAdded) btn.onclick = function () { self.addWidget(id); };
                list.appendChild(btn);
            });
        }
        this._overlay.classList.add('open');
    },

    closeAddPanel () { if (this._overlay) this._overlay.classList.remove('open'); },

    /* ── 드래그 앤 드롭 (item 을 인자로 받음) ───────────────────────────── */
    _dragStart (e, item) {
        if (!this._editMode) { e.preventDefault(); return; }
        this._dragSrc = item;
        item.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', item.getAttribute('data-id'));
    },

    _dragEnd (item) {
        item.classList.remove('dragging');
        this.el.querySelectorAll('.widget_item.drag_over').forEach(function (el) { el.classList.remove('drag_over'); });
    },

    _dragOver (e, item) {
        if (!this._editMode || item === this._dragSrc) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        item.classList.add('drag_over');
    },

    _dragLeave (item) { item.classList.remove('drag_over'); },

    _dragDrop (e, item) {
        if (!this._editMode) return;
        e.preventDefault();
        item.classList.remove('drag_over');
        var srcId = e.dataTransfer.getData('text/plain');
        var dstId = item.getAttribute('data-id');
        if (!srcId || srcId === dstId) return;
        var si = -1, di = -1;
        for (var i = 0; i < this.layout.length; i++) {
            if (this.layout[i].id === srcId) si = i;
            if (this.layout[i].id === dstId) di = i;
        }
        if (si < 0 || di < 0) return;
        var srcItem = this.layout.splice(si, 1)[0];
        this.layout.splice(di, 0, srcItem);
        this._buildItems();
        this._applyEditMode();
        this._refreshLayout();
    },

    /* ── 부속 요소(편집배너 · 추가패널) 주입 ────────────────────────────── */
    _ensureBanner () {
        var parent = this.el.parentElement;
        if (!parent) return;
        var banner = document.createElement('div');
        banner.className = 'edit_banner';
        banner.innerHTML =
            '<span class="edit_banner_icon" style="color:var(--c-primary);font-size:13px;">✎</span>' +
            '<span class="edit_banner_txt">편집 모드 — 드래그로 순서 변경 · ⊞ 크기 버튼으로 너비/높이 조절 · ✕로 제거. [저장]으로 적용, [취소]로 되돌리기.</span>';
        parent.insertBefore(banner, this.el);
        this._banner = banner;
    },

    _ensureOverlay () {
        var self = this;
        var parent = this.el.parentElement || document.body;
        var overlay = document.createElement('div');
        overlay.className = 'add_widget_overlay';
        overlay.innerHTML =
            '<div class="add_widget_panel">' +
                '<div class="add_widget_panel_title">위젯 추가</div>' +
                '<div class="add_widget_panel_sub">대시보드에 추가할 위젯을 선택하세요.</div>' +
                '<div class="add_widget_list"></div>' +
                '<button class="add_widget_close" type="button">닫기</button>' +
            '</div>';
        overlay.addEventListener('click', function (e) { if (e.target === overlay) self.closeAddPanel(); });
        overlay.querySelector('.add_widget_close').addEventListener('click', function () { self.closeAddPanel(); });
        parent.appendChild(overlay);
        this._overlay = overlay;
        this._addList = overlay.querySelector('.add_widget_list');
    },

    /* 피커 바깥 클릭 시 열린 크기 피커 닫기(이 컴포넌트 범위로 한정) */
    _bindOutsideClick () {
        var self = this;
        document.addEventListener('click', function (e) {
            if (!self.el || !self.el.isConnected) return;
            if (e.target.closest && e.target.closest('.wsp_wrap')) return;
            self.el.querySelectorAll('.ws_picker.open').forEach(function (p) { p.classList.remove('open'); });
        });
    },

    /* 브라우저/MDI 영역 크기 변경 시 source 위젯의 선택적 resize 훅 호출 */
    _bindWindowResize () {
        var self = this;
        var notify = function () {
            if (!self.el || !self.el.isConnected) {
                if (self._resizeObserver) self._resizeObserver.disconnect();
                if (self._windowResizeHandler) window.removeEventListener('resize', self._windowResizeHandler);
                return;
            }
            self.el.querySelectorAll(':scope > .widget_item').forEach(function (item) {
                var id = item.getAttribute('data-id');
                var cfg = self.registry[id];
                var lay = self._findLayout(id);
                if (cfg && lay) self._callSourceHook(item, 'onwidgetresize', {
                    id: id, cfg: cfg, cols: lay.cols, rows: lay.rows, widget: self
                });
            });
            if (typeof self.onResize === 'function') self.onResize();
        };
        if (typeof ResizeObserver !== 'undefined') {
            this._resizeObserver = new ResizeObserver(notify);
            this._resizeObserver.observe(this.el);
        } else {
            this._windowResizeHandler = notify;
            window.addEventListener('resize', this._windowResizeHandler);
        }
    },

};

/*
 * Widget — Component 기반 클래스. this = 인스턴스, this.el = DOM.
 */
class Widget extends Component {
    constructor(div) {
        super(div);
        Object.setPrototypeOf(div, WIDGET_EL_FACADE);   // 레거시/인라인 접근 위임
        div._comp = this;
        this._renderWidget();
    }
}

for (const _k of Object.keys(widgetProto)) {
    Object.defineProperty(Widget.prototype, _k, {
        value: widgetProto[_k], writable: true, configurable: true, enumerable: false,
    });
}

const WIDGET_EL_FACADE = Component.buildElementFacade(Widget);

/* frame 지연 로딩용 자기등록 (component.js 레지스트리) */
Component.register('widget', Widget);
