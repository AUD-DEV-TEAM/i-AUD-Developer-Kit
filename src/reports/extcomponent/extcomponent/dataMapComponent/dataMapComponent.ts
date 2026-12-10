/**
 * AI 데이터 맵 — 데이터 코파일럿으로 물을 수 있는 데이터의 관계 그래프
 *
 * 메타 → 보고서 → 데이터 → 항목 · 질의 · 조회조건 → 값 사전을 ECharts graph 로 그린다.
 * 데이터는 공용 서버 스크립트(@EXT_AI_DATA_MAP@DataMapGraph)를 직접 불러 받는다.
 * 설계: 2.Sources/_AI_coding_guidelines/AI_데이터맵_컴포넌트_설계_2026-12-08.md
 *
 * 규칙: 정규식을 쓰지 않는다(SonarQube). 화면 글은 textContent 로 넣는다(innerHTML 금지).
 */
(function (global: any) {
    'use strict';

    // ── 노드 종류 (ECharts category 번호와 같다) ──
    var T_META = 0, T_FOLDER = 1, T_REPORT = 2, T_DATA = 3, T_MEASURE = 4, T_DIM = 5, T_QUESTION = 6, T_PARAM = 7, T_DOMAIN = 8;
    var TYPE_KEYS: string[] = ['meta', 'folder', 'report', 'data', 'measure', 'dimension', 'question', 'param', 'domain'];
    var TYPE_NAMES: string[] = ['메타', '폴더', '보고서', '데이터', '측정값', '차원', '질의', '조회조건', '값 사전'];
    var TYPE_SYMBOLS: string[] = ['circle', 'circle', 'circle', 'roundRect', 'circle', 'circle', 'pin', 'diamond', 'triangle'];
    /** 종류별 색 [밝은 쪽, 짙은 쪽] */
    var TYPE_COLORS: string[][] = [
        ['#fef3c7', '#f59e0b'], ['#e2e8f0', '#64748b'], ['#bae6fd', '#3b82f6'], ['#99f6e4', '#14b8a6'], ['#fecaca', '#ef4444'],
        ['#bbf7d0', '#22c55e'], ['#fbcfe8', '#ec4899'], ['#e9d5ff', '#94a3b8'], ['#ddd6fe', '#8b5cf6']
    ];

    var SCRIPT_NAME = '@EXT_AI_DATA_MAP@DataMapGraph';
    var SERIES_ID = 'dataMap';
    var GLOW_NODE_LIMIT = 400;      // 노드가 이보다 많으면 보고서 글로우를 끈다(캔버스 그림자 비용)
    var SEARCH_HITS_PER_REPORT = 4;
    var SEARCH_DELAY_MS = 250;

    // ── 값 다듬기 ──

    function optStr(v: any, def: string): string {
        return (v === undefined || v === null || v === '') ? def : String(v);
    }
    function optBool(v: any, def: boolean): boolean {
        if (v === undefined || v === null || v === '') return def;
        if (typeof v === 'boolean') return v;
        return String(v).toLowerCase() === 'true';
    }
    function optNum(v: any, def: number): number {
        if (v === undefined || v === null || v === '') return def;
        var n = Number(v);
        return isNaN(n) ? def : n;
    }
    function str(v: any): string {
        return (v === undefined || v === null) ? '' : String(v);
    }
    function arr(v: any): any[] {
        return Array.isArray(v) ? v : [];
    }
    function clip(s: string, max: number): string {
        return s.length > max ? s.substring(0, max) + '…' : s;
    }
    /** 툴팁은 HTML 문자열이라 값을 이스케이프한다 */
    function esc(v: any): string {
        return str(v).split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;')
            .split('"').join('&quot;').split("'").join('&#39;');
    }
    /** 항목 이름 비교용 — 소문자, 공백 · '_' · '-' 제거 */
    function normName(s: string): string {
        return s.toLowerCase().split(' ').join('').split('_').join('').split('-').join('');
    }
    function isMeasure(item: any): boolean {
        var kind = str(item.kind).toUpperCase();
        if (kind === 'SUM' || kind === 'AVG' || kind === 'MIN' || kind === 'MAX') return true;
        if (kind !== '') return false;
        var type = str(item.type).toUpperCase();
        return type === 'BIGINT' || type === 'DOUBLE';
    }
    function el(tag: string, cls?: string, text?: string): HTMLElement {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined && text !== null) e.textContent = text;
        return e;
    }
    function gradient(colors: string[]): any {
        return {
            type: 'radial', x: 0.35, y: 0.3, r: 0.8,
            colorStops: [{ offset: 0, color: colors[0] }, { offset: 1, color: colors[1] }]
        };
    }

    // ── 예시 데이터 (디자이너 편집 화면 전용) ──

    function demoData(): any {
        function it(code: string, type: string, kind: string, desc: string): any {
            return { code: code, type: type, kind: kind, desc: desc };
        }
        function pm(code: string, desc: string, must: boolean, op: string, def: string, domain: string): any {
            return { code: code, desc: desc, must: must, op: op, format: '', def: def, domain: domain };
        }
        function ds(report: string, code: string, name: string, summary: string, items: any[], questions: string[], params: any[]): any {
            return {
                report: report, code: code, name: name, summary: summary, status: 'INDEXED', columnText: '',
                items: items, itemCount: items.length, questions: questions, params: params
            };
        }
        var month = pm('VS_YM', '기준연월', true, '=', 'NOW()', '');
        var org = pm('VS_ORG', '조직', false, 'IN', '', 'DOM_ORG');
        var region = pm('VS_REGION', '지역', false, 'IN', '', 'DOM_REGION');
        var product = pm('VS_PRODUCT', '제품군', false, 'IN', '', 'DOM_PRODUCT');
        return {
            version: 1, scope: 'AI', status: 'INDEXED',
            metas: [{ code: 'META_SALES', name: '판매 분석 메타' }, { code: 'META_STOCK', name: '재고 메타' }, { code: 'META_HR', name: '인사 메타' }],
            reports: [
                { code: 'RPT_SALES_M', name: '월별 매출 현황', folderCode: 'F1', folderName: '영업', hasData: true },
                { code: 'RPT_SALES_C', name: '거래처별 매출 분석', folderCode: 'F1', folderName: '영업', hasData: true },
                { code: 'RPT_SALES_P', name: '제품별 수익성', folderCode: 'F1', folderName: '영업', hasData: true },
                { code: 'RPT_ORDER', name: '수주 잔고 조회', folderCode: 'F1', folderName: '영업', hasData: true },
                { code: 'RPT_STOCK', name: '창고별 재고 현황', folderCode: 'F2', folderName: '물류', hasData: true },
                { code: 'RPT_STOCK_T', name: '재고 회전율', folderCode: 'F2', folderName: '물류', hasData: true },
                { code: 'RPT_HR', name: '부서별 인원 현황', folderCode: 'F3', folderName: '인사', hasData: true },
                { code: 'RPT_HR_OT', name: '초과 근무 분석', folderCode: 'F3', folderName: '인사', hasData: true },
                { code: 'RPT_COST', name: '원가 집계표', folderCode: 'F4', folderName: '재무', hasData: true },
                { code: 'RPT_BUDGET', name: '예산 대비 실적', folderCode: 'F4', folderName: '재무', hasData: true }
            ],
            metaLinks: [
                { meta: 'META_SALES', report: 'RPT_SALES_M' }, { meta: 'META_SALES', report: 'RPT_SALES_C' },
                { meta: 'META_SALES', report: 'RPT_SALES_P' }, { meta: 'META_SALES', report: 'RPT_ORDER' },
                { meta: 'META_STOCK', report: 'RPT_STOCK' }, { meta: 'META_STOCK', report: 'RPT_STOCK_T' },
                { meta: 'META_STOCK', report: 'RPT_SALES_P' },
                { meta: 'META_HR', report: 'RPT_HR' }, { meta: 'META_HR', report: 'RPT_HR_OT' }
            ],
            datas: [
                ds('RPT_SALES_M', 'DS1', '월별 매출', '연월 · 조직별 매출 금액과 수량, 전년 대비 증감을 담는다.',
                    [it('기준연월', 'VARCHAR', '', '매출이 발생한 연월'), it('조직명', 'VARCHAR', '', '영업 조직'), it('지역', 'VARCHAR', '', '판매 지역'),
                    it('매출 금액', 'DOUBLE', 'SUM', '판매 수량과 단가를 곱한 금액. 동의어는 실적'), it('판매 수량', 'BIGINT', 'SUM', '판매된 수량'),
                    it('전년 대비 증감률', 'DOUBLE', 'AVG', '전년 같은 달 대비 증감률(%)')],
                    ['이번 달 조직별 매출을 알려줘', '전년 대비 매출이 가장 많이 늘어난 지역은?', '최근 6개월 매출 추이를 보여줘'], [month, org, region]),
                ds('RPT_SALES_M', 'DS2', '월별 목표 대비 실적', '조직별 매출 목표와 달성률을 담는다.',
                    [it('기준연월', 'VARCHAR', '', ''), it('조직명', 'VARCHAR', '', ''), it('목표 금액', 'DOUBLE', 'SUM', '월 매출 목표'),
                    it('달성률', 'DOUBLE', 'AVG', '목표 대비 실적 비율(%)')],
                    ['목표를 달성하지 못한 조직은 어디야?', '달성률 상위 5개 조직'], [month, org]),
                ds('RPT_SALES_C', 'DS1', '거래처별 매출', '거래처 · 제품군별 매출과 미수금을 담는다.',
                    [it('거래처명', 'VARCHAR', '', '매출 거래처'), it('거래처 코드', 'VARCHAR', 'ID', ''), it('제품군', 'VARCHAR', '', ''),
                    it('매출 금액', 'DOUBLE', 'SUM', '거래처 매출 합계'), it('미수금', 'DOUBLE', 'SUM', '회수되지 않은 금액')],
                    ['매출 상위 10개 거래처', '미수금이 가장 많은 거래처는?', '거래처별 제품군 매출 비중'], [month, product, region]),
                ds('RPT_SALES_P', 'DS1', '제품별 수익성', '제품별 매출 · 원가 · 이익률을 담는다.',
                    [it('제품명', 'VARCHAR', '', ''), it('제품군', 'VARCHAR', '', ''), it('매출 금액', 'DOUBLE', 'SUM', ''),
                    it('매출 원가', 'DOUBLE', 'SUM', '제품 원가 합계'), it('이익률', 'DOUBLE', 'AVG', '(매출 - 원가) / 매출')],
                    ['이익률이 가장 높은 제품은?', '제품군별 이익률 비교', '원가가 매출보다 큰 제품이 있어?'], [month, product]),
                ds('RPT_ORDER', 'DS1', '수주 잔고', '거래처별 수주 금액과 미출하 잔고를 담는다.',
                    [it('거래처명', 'VARCHAR', '', ''), it('수주 일자', 'VARCHAR', '', ''), it('수주 금액', 'DOUBLE', 'SUM', ''),
                    it('잔고 금액', 'DOUBLE', 'SUM', '출하되지 않은 수주 금액')],
                    ['수주 잔고가 가장 큰 거래처', '이번 달 신규 수주 금액은?'], [month, region]),
                ds('RPT_STOCK', 'DS1', '창고별 재고', '창고 · 제품별 현재고와 안전 재고를 담는다.',
                    [it('창고명', 'VARCHAR', '', ''), it('제품명', 'VARCHAR', '', ''), it('제품군', 'VARCHAR', '', ''),
                    it('현재고 수량', 'BIGINT', 'SUM', ''), it('안전 재고', 'BIGINT', 'SUM', '유지해야 하는 최소 수량'), it('재고 금액', 'DOUBLE', 'SUM', '')],
                    ['안전 재고보다 적은 제품을 알려줘', '창고별 재고 금액 합계', '재고가 가장 많은 제품군은?'],
                    [pm('VS_WH', '창고', false, 'IN', '', 'DOM_WH'), product]),
                ds('RPT_STOCK_T', 'DS1', '재고 회전율', '제품군별 재고 회전율과 재고 일수를 담는다.',
                    [it('기준연월', 'VARCHAR', '', ''), it('제품군', 'VARCHAR', '', ''), it('재고 회전율', 'DOUBLE', 'AVG', ''), it('재고 일수', 'DOUBLE', 'AVG', '')],
                    ['회전율이 낮은 제품군은?', '재고 일수 추이'], [month, product]),
                ds('RPT_HR', 'DS1', '부서별 인원', '부서 · 직급별 재직 인원을 담는다.',
                    [it('조직명', 'VARCHAR', '', ''), it('직급', 'VARCHAR', '', ''), it('재직 인원', 'BIGINT', 'SUM', ''), it('평균 근속 연수', 'DOUBLE', 'AVG', '')],
                    ['부서별 인원 수를 알려줘', '근속 연수가 가장 긴 부서는?'], [month, org]),
                ds('RPT_HR_OT', 'DS1', '초과 근무', '부서별 초과 근무 시간과 수당을 담는다.',
                    [it('조직명', 'VARCHAR', '', ''), it('기준연월', 'VARCHAR', '', ''), it('초과 근무 시간', 'DOUBLE', 'SUM', ''), it('초과 근무 수당', 'DOUBLE', 'SUM', '')],
                    ['초과 근무가 가장 많은 부서', '월별 초과 근무 수당 추이'], [month, org]),
                ds('RPT_COST', 'DS1', '원가 집계', '계정 · 부서별 원가 집계 금액을 담는다.',
                    [it('계정 과목', 'VARCHAR', '', ''), it('조직명', 'VARCHAR', '', ''), it('원가 금액', 'DOUBLE', 'SUM', '')],
                    ['계정 과목별 원가 합계', '원가가 가장 큰 부서는?'], [month, org]),
                ds('RPT_BUDGET', 'DS1', '예산 대비 실적', '부서별 예산과 집행 금액, 집행률을 담는다.',
                    [it('조직명', 'VARCHAR', '', ''), it('예산 금액', 'DOUBLE', 'SUM', ''), it('집행 금액', 'DOUBLE', 'SUM', ''), it('집행률', 'DOUBLE', 'AVG', '')],
                    ['예산을 초과한 부서가 있어?', '집행률이 낮은 부서'], [month, org])
            ],
            domains: [
                { code: 'DOM_ORG', name: '조직', desc: '전사 조직 코드', type: 'SQL', values: [], valueCount: 0 },
                { code: 'DOM_REGION', name: '지역', desc: '판매 지역', type: 'LIST', valueCount: 4,
                    values: [{ code: 'SEOUL', name: '서울' }, { code: 'GYEONGGI', name: '경기' }, { code: 'BUSAN', name: '부산' }, { code: 'ETC', name: '기타' }] },
                { code: 'DOM_PRODUCT', name: '제품군', desc: '제품 대분류', type: 'LIST', valueCount: 3,
                    values: [{ code: 'A', name: '가전' }, { code: 'B', name: '모바일' }, { code: 'C', name: '부품' }] },
                { code: 'DOM_WH', name: '창고', desc: '물류 창고', type: 'SQL', values: [], valueCount: 0 }
            ]
        };
    }

    class DataMapComponent implements IComponentBridge {
        private container: HTMLDivElement | null = null;
        private config: any = {};
        private chart: any = null;

        private rootEl: HTMLElement | null = null;
        private chartEl: HTMLElement | null = null;
        private titleEl: HTMLElement | null = null;
        private searchEl: HTMLInputElement | null = null;
        private statsEl: HTMLElement | null = null;
        private emptyEl: HTMLElement | null = null;
        private panelEl: HTMLElement | null = null;
        private panelBadgeEl: HTMLElement | null = null;
        private panelTitleEl: HTMLElement | null = null;
        private panelSubEl: HTMLElement | null = null;
        private panelBodyEl: HTMLElement | null = null;

        private model: any = null;
        /** '' | 'report' | 'meta' */
        private focusType: string = '';
        private focusCode: string = '';
        private searchText: string = '';
        /** { ring: {노드 id}, lit: {노드 id}, results: [...] } — 검색어가 없으면 null */
        private searchHits: any = null;
        /** 지금 그려진 노드 id → 데이터 순번 */
        private idIndex: any = {};
        private searchTimer: any = 0;
        private firstRender: boolean = true;
        private isDemo: boolean = false;
        /** 디자이너 편집 화면이라서 예시 데이터를 그린 상태 — 미리보기로 넘어가면 setMatrix 에서 실제 데이터로 바꾼다 */
        private designDemo: boolean = false;
        private disposed: boolean = false;

        /** 노드 클릭 — { type, code, name, reportCode, dataServiceCode } */
        OnNodeClick: ((args: any) => void) | null = null;
        /** 패널의 [질문하기] — { question, reportCode, reportName, dataServiceCode, dataServiceName } */
        OnQuestionClick: ((args: any) => void) | null = null;

        // ══════════════════════════════════════════════════════
        //  플랫폼 호출
        // ══════════════════════════════════════════════════════

        Create(container: HTMLDivElement, config: any): void {
            this.container = container;
            this.config = config || {};
            this.disposed = false;
            this._buildDom();
            this.chart = echarts.init(this.chartEl);
            this._bindChartEvents();

            var self = this;
            if (this._isDesigner()) {
                // 편집 화면에서는 서버를 부르지 않는다. 미리보기로 넘어가면 setMatrix 에서 실제 데이터를 읽는다
                this.designDemo = true;
                this._showDemo();
            } else if (optBool(this.config.AutoLoad, true)) {
                // 뷰어 초기화가 끝난 뒤에 부른다
                setTimeout(function () { if (!self.disposed) self.load(); }, 0);
            } else {
                this._showEmpty('load() 또는 setData() 로 데이터를 넣어 주세요.');
            }
        }

        Resize(width: number, height: number): void {
            if (this.chart) this.chart.resize();
        }

        Dispose(): void {
            this.disposed = true;
            if (this.searchTimer) { clearTimeout(this.searchTimer); this.searchTimer = 0; }
            if (this.chart) { this.chart.dispose(); this.chart = null; }
            if (this.rootEl && this.rootEl.parentNode) this.rootEl.parentNode.removeChild(this.rootEl);
            this.rootEl = null; this.chartEl = null; this.titleEl = null; this.searchEl = null; this.statsEl = null;
            this.emptyEl = null; this.panelEl = null; this.panelBadgeEl = null; this.panelTitleEl = null;
            this.panelSubEl = null; this.panelBodyEl = null;
            this.container = null;
            this.model = null;
            this.searchHits = null;
            this.OnNodeClick = null;
            this.OnQuestionClick = null;
        }

        GetValue(): string[] { return []; }
        SetValue(values: string[]): void { }
        Serialize(target: any): void { }
        Deserialize(source: any): void { }
        SetData(data: any): void { this.setData(data); }
        /** 데이터소스를 쓰지 않는다 — 디자이너의 DataSource 속성을 끈다 */
        HasDataSource(): boolean { return false; }

        /**
         * 플랫폼이 조회 · 미리보기 모드에서 보고서 스크립트의 Matrix 를 넣어 준다.
         * 디자이너는 편집 → 미리보기로 넘어갈 때 컨트롤을 다시 만들지 않으므로, 편집 화면에서 그려 둔 예시 데이터를 여기서 실제 데이터로 바꾼다.
         */
        setMatrix(matrix: any): void {
            if (this.disposed || !this.designDemo || this._isDesigner()) return;
            this.designDemo = false;
            // 예시 데이터를 걷어 낸다 — 읽기에 실패해도 예시가 실제 데이터처럼 남지 않게
            this.isDemo = false;
            this.model = null;
            this._closePanel();
            if (this.statsEl) this.statsEl.textContent = '';
            if (optBool(this.config.AutoLoad, true)) {
                this.load();
            } else {
                this._showEmpty('load() 또는 setData() 로 데이터를 넣어 주세요.');
            }
        }

        // ══════════════════════════════════════════════════════
        //  스크립트 호출
        // ══════════════════════════════════════════════════════

        /** 서버 스크립트에서 다시 읽는다 */
        load(): void {
            var self = this;
            var viewer = this._getViewer();
            if (!viewer || typeof viewer.RunScriptEx !== 'function') {
                this._showEmpty('뷰어를 찾지 못해 데이터를 불러올 수 없습니다.');
                return;
            }
            this._showEmpty('데이터를 불러오는 중입니다…');
            try {
                viewer.RunScriptEx('', SCRIPT_NAME, {
                    VS_SCOPE: optStr(this.config.Scope, 'AI'),
                    VS_STATUS: optStr(this.config.StatusFilter, 'INDEXED'),
                    VS_META_CODES: optStr(this.config.MetaCodes, '')
                }, function (p: any) {
                    if (self.disposed) return;
                    if (!p || !p.Success || !p.DataSet) {
                        self._showEmpty('데이터를 불러오지 못했습니다. ' + str(p && p.Message));
                        return;
                    }
                    self.setData(p.DataSet);
                });
            } catch (e) {
                this._showEmpty('데이터를 불러오지 못했습니다. ' + str(e && (e as any).message));
            }
        }

        /** 서버 응답 형식(설계 §3-2)의 객체 또는 JSON 문자열을 직접 넣는다 */
        setData(data: any): void {
            this.isDemo = false;
            this._applyData(data);
        }

        private _showDemo(): void {
            this.isDemo = true;
            this._applyData(demoData());
        }

        private _applyData(data: any): void {
            var raw: any = data;
            if (typeof raw === 'string') {
                try { raw = JSON.parse(raw); } catch (e) { raw = null; }
            }
            if (!raw || typeof raw !== 'object') {
                this._showEmpty('데이터 형식이 올바르지 않습니다.');
                return;
            }
            this.model = this._buildModel(raw);
            this.focusType = '';
            this.focusCode = '';
            this.searchText = '';
            this.searchHits = null;
            if (this.searchEl) this.searchEl.value = '';
            this._closePanel();
            this._updateStats();
            if (this.model.reportList.length === 0) {
                if (this.chart) this.chart.clear();
                this.firstRender = true;
                this._showEmpty('표시할 AI 데이터가 없습니다. 데이터 학습 설정에서 보고서의 데이터를 등록 · 학습해 주세요.');
                return;
            }
            this._hideEmpty();
            // 데이터가 통째로 바뀌었으니 이전 노드 위치를 버린다
            if (this.chart) this.chart.clear();
            this.firstRender = true;
            this._render();
        }

        getData(): any { return this.model ? this.model.raw : null; }

        focusReport(code: string): void {
            if (!this.model || !this.model.reports[code]) return;
            this.focusType = 'report';
            this.focusCode = code;
            this._render();
            this._select('R:' + code);
            this._showReportPanel(this.model.reports[code]);
        }

        focusMeta(code: string): void {
            if (!this.model || !this.model.metas[code]) return;
            this.focusType = 'meta';
            this.focusCode = code;
            this._render();
            this._select('M:' + code);
            this._showHubPanel(T_META, this.model.metas[code]);
        }

        clearFocus(): void {
            if (!this.model) return;
            var changed = this.focusType !== '';
            this.focusType = '';
            this.focusCode = '';
            this._closePanel();
            if (changed) this._render();
            if (this.chart) this.chart.dispatchAction({ type: 'unselect', seriesIndex: 0, dataIndex: this._allIndexes() });
        }

        /** 보고서 · 데이터 · 항목 · 질의 · 조회조건 · 값 사전에서 찾는다. 빈 글이면 검색을 푼다 */
        search(text: string): void {
            if (!this.model) return;
            var q = str(text).trim();
            this.searchText = q;
            if (this.searchEl && this.searchEl.value !== text) this.searchEl.value = str(text);
            if (!q) {
                this.searchHits = null;
                this._render();
                if (this.focusType === '') this._closePanel();
                return;
            }
            this.searchHits = this._findHits(q.toLowerCase());
            this._render();
            this._showSearchPanel();
        }

        setConfig(overrides: any): void {
            if (!overrides) return;
            for (var key in overrides) {
                if (overrides.hasOwnProperty(key)) this.config[key] = overrides[key];
            }
        }

        getConfig(): any { return this.config; }

        /** 설정을 바꾼 뒤 다시 그린다 */
        Update(): void {
            this._applyTheme();
            if (this.titleEl) this.titleEl.textContent = optStr(this.config.Title, 'AI 데이터 맵');
            if (this.model && this.model.reportList.length > 0) this._render();
        }

        getEChartsInstance(): any { return this.chart; }

        exportImage(): string {
            if (!this.chart) return '';
            return this.chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: this._palette().exportBg });
        }

        // ══════════════════════════════════════════════════════
        //  화면 뼈대
        // ══════════════════════════════════════════════════════

        private _buildDom(): void {
            var self = this;
            var root = el('div', 'dm-root');
            this.rootEl = root;
            this._applyTheme();

            this.chartEl = el('div', 'dm-chart');
            root.appendChild(this.chartEl);

            var toolbar = el('div', 'dm-toolbar');
            this.titleEl = el('div', 'dm-title', optStr(this.config.Title, 'AI 데이터 맵'));
            toolbar.appendChild(this.titleEl);

            var searchBox = el('div', 'dm-search');
            var input = document.createElement('input');
            input.type = 'text';
            input.className = 'dm-search-input';
            input.placeholder = '보고서 · 항목 · 질의 검색';
            input.addEventListener('input', function () {
                if (self.searchTimer) clearTimeout(self.searchTimer);
                self.searchTimer = setTimeout(function () {
                    self.searchTimer = 0;
                    if (!self.disposed) self.search(input.value);
                }, SEARCH_DELAY_MS);
            });
            input.addEventListener('keydown', function (ev: KeyboardEvent) {
                if (ev.key === 'Enter') {
                    if (self.searchTimer) { clearTimeout(self.searchTimer); self.searchTimer = 0; }
                    self.search(input.value);
                } else if (ev.key === 'Escape') {
                    input.value = '';
                    self.search('');
                }
            });
            this.searchEl = input;
            searchBox.appendChild(input);
            toolbar.appendChild(searchBox);

            var btnAll = el('button', 'dm-btn', '전체 보기');
            btnAll.addEventListener('click', function () {
                if (self.searchEl) self.searchEl.value = '';
                self.searchText = '';
                self.searchHits = null;
                self.focusType = '';
                self.focusCode = '';
                self._closePanel();
                if (self.model && self.model.reportList.length > 0) {
                    self._render();
                    if (self.chart) {
                        self.chart.dispatchAction({ type: 'unselect', seriesIndex: 0, dataIndex: self._allIndexes() });
                        self.chart.dispatchAction({ type: 'restore' });
                    }
                }
            });
            toolbar.appendChild(btnAll);

            var btnReload = el('button', 'dm-btn', '새로고침');
            btnReload.addEventListener('click', function () {
                if (self.isDemo) self._showDemo();
                else self.load();
            });
            toolbar.appendChild(btnReload);
            root.appendChild(toolbar);

            this.statsEl = el('div', 'dm-stats');
            root.appendChild(this.statsEl);

            this.emptyEl = el('div', 'dm-empty');
            root.appendChild(this.emptyEl);

            // 상세 패널
            var panel = el('div', 'dm-panel');
            var head = el('div', 'dm-panel-head');
            this.panelBadgeEl = el('span', 'dm-badge');
            head.appendChild(this.panelBadgeEl);
            var close = el('button', 'dm-panel-close', '×');
            close.title = '닫기';
            close.addEventListener('click', function () { self._closePanel(); });
            head.appendChild(close);
            panel.appendChild(head);
            this.panelTitleEl = el('div', 'dm-panel-title');
            panel.appendChild(this.panelTitleEl);
            this.panelSubEl = el('div', 'dm-panel-sub');
            panel.appendChild(this.panelSubEl);
            this.panelBodyEl = el('div', 'dm-panel-body');
            panel.appendChild(this.panelBodyEl);
            this.panelEl = panel;
            root.appendChild(panel);

            if (this.container) this.container.appendChild(root);
        }

        private _applyTheme(): void {
            if (!this.rootEl) return;
            this.rootEl.className = 'dm-root ' + (this._isLight() ? 'dm-theme-light' : 'dm-theme-dark');
        }

        private _isLight(): boolean {
            return optStr(this.config.Theme, 'dark').toLowerCase() === 'light';
        }

        private _palette(): any {
            var light = this._isLight();
            return {
                light: light,
                text: light ? '#1e293b' : '#e2e8f0',
                textDim: light ? 'rgba(30,41,59,0.22)' : 'rgba(226,232,240,0.2)',
                textBorder: light ? '#ffffff' : '#0b1020',
                line: light ? 'rgba(100,116,139,0.55)' : 'rgba(148,163,184,0.42)',
                select: light ? '#0f172a' : '#ffffff',
                hit: '#facc15',
                tipBg: light ? 'rgba(255,255,255,0.96)' : 'rgba(15,23,42,0.94)',
                tipBorder: light ? '#cbd5e1' : '#334155',
                legendBg: light ? 'rgba(255,255,255,0.8)' : 'rgba(15,23,42,0.7)',
                exportBg: light ? '#ffffff' : '#0b1020'
            };
        }

        private _showEmpty(message: string): void {
            if (!this.emptyEl) return;
            this.emptyEl.textContent = message;
            this.emptyEl.style.display = 'flex';
            // 이전 그래프가 안내 글 밑에 비치지 않게 가린다
            if (this.chartEl) this.chartEl.style.visibility = 'hidden';
        }

        private _hideEmpty(): void {
            if (this.emptyEl) this.emptyEl.style.display = 'none';
            if (this.chartEl) this.chartEl.style.visibility = 'visible';
        }

        private _updateStats(): void {
            if (!this.statsEl || !this.model) return;
            var c = this.model.counts;
            var text = '메타 ' + c.metas + ' · 보고서 ' + c.reports + ' · 데이터 ' + c.datas + ' · 항목 ' + c.items + ' · 질의 ' + c.questions;
            if (this.isDemo) text = '예시 데이터 · ' + text;
            this.statsEl.textContent = text;
        }

        // ══════════════════════════════════════════════════════
        //  플랫폼 탐색
        // ══════════════════════════════════════════════════════

        private _getViewer(): any {
            try {
                var aud = global.AUD;
                if (aud && typeof aud.GetMainViewer === 'function') return aud.GetMainViewer();
            } catch (e) { }
            return null;
        }

        private _isDesigner(): boolean {
            var viewer = this._getViewer();
            return !!viewer && viewer.Mode === 0;
        }

        // ══════════════════════════════════════════════════════
        //  모델 — 서버 응답을 찾기 쉬운 꼴로
        // ══════════════════════════════════════════════════════

        private _buildModel(raw: any): any {
            var m: any = {
                raw: raw,
                metas: {}, metaList: [], reports: {}, reportList: [], datas: {}, dataList: [],
                domains: {}, domainList: [], folders: {}, folderList: [], itemIndex: {},
                counts: { metas: 0, reports: 0, datas: 0, items: 0, questions: 0 }
            };
            var i: number, j: number;

            var metas = arr(raw.metas);
            for (i = 0; i < metas.length; i++) {
                var mc = str(metas[i].code);
                if (!mc || m.metas[mc]) continue;
                m.metas[mc] = { code: mc, name: str(metas[i].name) || mc, reports: [] };
                m.metaList.push(m.metas[mc]);
            }

            var reports = arr(raw.reports);
            for (i = 0; i < reports.length; i++) {
                var rc = str(reports[i].code);
                if (!rc || m.reports[rc]) continue;
                m.reports[rc] = {
                    code: rc, name: str(reports[i].name) || rc,
                    folderCode: str(reports[i].folderCode), folderName: str(reports[i].folderName),
                    hasData: reports[i].hasData !== false,
                    metas: [], datas: [], domains: [], itemCount: 0, questionCount: 0, draft: false
                };
                m.reportList.push(m.reports[rc]);
            }

            var links = arr(raw.metaLinks);
            for (i = 0; i < links.length; i++) {
                var lm = m.metas[str(links[i].meta)];
                var lr = m.reports[str(links[i].report)];
                if (!lm || !lr || lr.metas.indexOf(lm) >= 0) continue;
                lm.reports.push(lr);
                lr.metas.push(lm);
            }

            var domains = arr(raw.domains);
            for (i = 0; i < domains.length; i++) {
                var dc = str(domains[i].code);
                if (!dc || m.domains[dc]) continue;
                m.domains[dc] = {
                    code: dc, name: str(domains[i].name) || dc, desc: str(domains[i].desc),
                    type: str(domains[i].type).toUpperCase() || 'LIST',
                    values: arr(domains[i].values), valueCount: optNum(domains[i].valueCount, 0), reports: []
                };
                m.domainList.push(m.domains[dc]);
            }

            var datas = arr(raw.datas);
            for (i = 0; i < datas.length; i++) {
                var src = datas[i];
                var report = m.reports[str(src.report)];
                var code = str(src.code);
                if (!report || !code) continue;
                var key = report.code + ':' + code;
                if (m.datas[key]) continue;
                var d: any = {
                    key: key, report: report, code: code, name: str(src.name) || code,
                    summary: str(src.summary), status: str(src.status).toUpperCase() || 'DRAFT',
                    columnText: str(src.columnText),
                    items: arr(src.items), questions: arr(src.questions), params: arr(src.params)
                };
                d.itemCount = Math.max(optNum(src.itemCount, 0), d.items.length);
                m.datas[key] = d;
                m.dataList.push(d);
                report.datas.push(d);
                report.itemCount += d.itemCount;
                report.questionCount += d.questions.length;
                m.counts.items += d.itemCount;
                m.counts.questions += d.questions.length;

                for (j = 0; j < d.items.length; j++) {
                    var nn = normName(str(d.items[j].code));
                    if (!nn) continue;
                    if (!m.itemIndex[nn]) m.itemIndex[nn] = [];
                    m.itemIndex[nn].push({ data: d, item: d.items[j] });
                }
                for (j = 0; j < d.params.length; j++) {
                    var dom = m.domains[str(d.params[j].domain)];
                    if (!dom) continue;
                    if (report.domains.indexOf(dom) < 0) report.domains.push(dom);
                    if (dom.reports.indexOf(report) < 0) dom.reports.push(report);
                }
            }

            // 메타가 없는 보고서는 폴더 허브로 묶는다. 데이터가 모두 DRAFT 면 점선으로 그린다
            for (i = 0; i < m.reportList.length; i++) {
                var r = m.reportList[i];
                if (r.datas.length > 0) {
                    var allDraft = true;
                    for (j = 0; j < r.datas.length; j++) {
                        if (r.datas[j].status === 'INDEXED') { allDraft = false; break; }
                    }
                    r.draft = allDraft;
                }
                if (r.metas.length > 0) continue;
                var fc = r.folderCode || '_NONE_';
                if (!m.folders[fc]) {
                    m.folders[fc] = { code: fc, name: r.folderName || '메타 없음', reports: [] };
                    m.folderList.push(m.folders[fc]);
                }
                m.folders[fc].reports.push(r);
                r.folder = m.folders[fc];
            }

            m.counts.metas = m.metaList.length;
            m.counts.reports = m.reportList.length;
            m.counts.datas = m.dataList.length;
            return m;
        }

        // ══════════════════════════════════════════════════════
        //  검색
        // ══════════════════════════════════════════════════════

        private _findHits(q: string): any {
            var m = this.model;
            var out: any = { ring: {}, lit: {}, results: [], metas: [] };
            function has(v: any): boolean { return str(v).toLowerCase().indexOf(q) >= 0; }

            for (var i = 0; i < m.reportList.length; i++) {
                var r = m.reportList[i];
                var hits: any[] = [];
                var total = 0;
                var push = function (type: number, text: string, nodeId: string): void {
                    total++;
                    out.ring[nodeId] = true;
                    if (hits.length < SEARCH_HITS_PER_REPORT) hits.push({ type: type, text: text });
                };
                if (has(r.name) || has(r.code)) push(T_REPORT, r.name, 'R:' + r.code);
                for (var j = 0; j < r.datas.length; j++) {
                    var d = r.datas[j];
                    var dataId = 'D:' + d.key;
                    if (has(d.name) || has(d.summary)) push(T_DATA, d.name, dataId);
                    var k: number;
                    for (k = 0; k < d.items.length; k++) {
                        if (has(d.items[k].code) || has(d.items[k].desc)) {
                            push(isMeasure(d.items[k]) ? T_MEASURE : T_DIM, str(d.items[k].code), 'I:' + d.key + ':' + k);
                        }
                    }
                    for (k = 0; k < d.questions.length; k++) {
                        if (has(d.questions[k])) push(T_QUESTION, str(d.questions[k]), 'Q:' + d.key + ':' + k);
                    }
                    for (k = 0; k < d.params.length; k++) {
                        var p = d.params[k];
                        var dom = m.domains[str(p.domain)];
                        if (has(p.desc) || has(p.code)) push(T_PARAM, str(p.desc) || str(p.code), 'P:' + d.key + ':' + k);
                        else if (dom && has(dom.name)) push(T_DOMAIN, dom.name, 'V:' + dom.code);
                    }
                }
                if (total === 0) continue;
                // 맞은 보고서와 그 허브는 밝게 남긴다
                out.ring['R:' + r.code] = true;
                out.lit['R:' + r.code] = true;
                for (var a = 0; a < r.metas.length; a++) out.lit['M:' + r.metas[a].code] = true;
                if (r.folder) out.lit['F:' + r.folder.code] = true;
                out.results.push({ report: r, hits: hits, total: total });
            }
            // 메타 이름이 맞으면 그 메타와 연결된 보고서를 밝게 남긴다
            for (var mi = 0; mi < m.metaList.length; mi++) {
                var meta = m.metaList[mi];
                if (!has(meta.name) && !has(meta.code)) continue;
                out.ring['M:' + meta.code] = true;
                out.lit['M:' + meta.code] = true;
                for (var b = 0; b < meta.reports.length; b++) out.lit['R:' + meta.reports[b].code] = true;
                out.metas.push(meta);
            }
            return out;
        }

        // ══════════════════════════════════════════════════════
        //  그래프 만들기
        // ══════════════════════════════════════════════════════

        private _buildGraph(): any {
            var m = this.model;
            var self = this;
            var pal = this._palette();
            var nodes: any[] = [];
            var links: any[] = [];
            var seen: any = {};
            var maxItems = Math.max(1, optNum(this.config.MaxItemsPerData, 40));
            var maxQuestions = Math.max(0, optNum(this.config.MaxQuestionsPerData, 8));
            var showQuestions = optBool(this.config.ShowQuestions, true);
            var showDomains = optBool(this.config.ShowSharedDomains, true);

            var focusReport = this.focusType === 'report' ? m.reports[this.focusCode] : null;
            var focusMeta = this.focusType === 'meta' ? m.metas[this.focusCode] : null;
            var hits = this.searchHits;

            // 포커스가 있으면 lit 에 든 노드만 밝다. 포커스가 없고 검색 중이면 검색 결과가 lit 이다
            var lit: any = null;
            var i: number, j: number;
            if (focusReport) {
                lit = {};
                lit['R:' + focusReport.code] = true;
                for (i = 0; i < focusReport.metas.length; i++) lit['M:' + focusReport.metas[i].code] = true;
                if (focusReport.folder) lit['F:' + focusReport.folder.code] = true;
                for (i = 0; i < focusReport.domains.length; i++) lit['V:' + focusReport.domains[i].code] = true;
            } else if (focusMeta) {
                lit = {};
                lit['M:' + focusMeta.code] = true;
                for (i = 0; i < focusMeta.reports.length; i++) lit['R:' + focusMeta.reports[i].code] = true;
            } else if (hits) {
                lit = hits.lit;
            }

            function addNode(id: string, type: number, label: string, size: number, dm: any, parentId: string, subtree: boolean): void {
                if (seen[id]) return;
                seen[id] = true;
                dm.type = type;
                dm.id = id;
                dm.parentId = parentId;
                nodes.push({
                    id: id, name: label, category: type, symbol: TYPE_SYMBOLS[type], symbolSize: size, value: size,
                    dm: dm, _subtree: subtree
                });
            }
            function addLink(source: string, target: string, kind: string, type: number): void {
                links.push({ source: source, target: target, _kind: kind, _type: type });
            }

            // ── 허브: 메타 · 폴더 ──
            for (i = 0; i < m.metaList.length; i++) {
                var meta = m.metaList[i];
                if (meta.reports.length === 0) continue;
                addNode('M:' + meta.code, T_META, clip(meta.name, 22), 46 + Math.min(34, 7 * Math.sqrt(meta.reports.length)),
                    { code: meta.code, name: meta.name }, '', false);
            }
            for (i = 0; i < m.folderList.length; i++) {
                var folder = m.folderList[i];
                addNode('F:' + folder.code, T_FOLDER, clip(folder.name, 22), 32 + Math.min(20, 5 * Math.sqrt(folder.reports.length)),
                    { code: folder.code, name: folder.name }, '', false);
            }

            // ── 보고서 ──
            for (i = 0; i < m.reportList.length; i++) {
                var r = m.reportList[i];
                var rid = 'R:' + r.code;
                var size = r.hasData ? 24 + Math.min(24, 2.2 * Math.sqrt(r.itemCount + r.questionCount)) : 15;
                var hubId = r.metas.length > 0 ? 'M:' + r.metas[0].code : (r.folder ? 'F:' + r.folder.code : '');
                addNode(rid, T_REPORT, clip(r.name, 20), size, { code: r.code, name: r.name, reportCode: r.code }, hubId, false);
                for (j = 0; j < r.metas.length; j++) addLink('M:' + r.metas[j].code, rid, 'hub', T_META);
                if (r.folder) addLink('F:' + r.folder.code, rid, 'folder', T_FOLDER);
            }

            // ── 공유 값 사전 (둘 이상의 보고서가 쓰는 것) ──
            for (i = 0; i < m.domainList.length; i++) {
                var dom = m.domainList[i];
                var shared = dom.reports.length >= 2;
                var ofFocus = !!focusReport && focusReport.domains.indexOf(dom) >= 0;
                if (!(shared && showDomains) && !ofFocus) continue;
                var vid = 'V:' + dom.code;
                var firstUser = dom.reports.length > 0 ? 'R:' + dom.reports[0].code : '';
                addNode(vid, T_DOMAIN, clip(dom.name, 16), 18, { code: dom.code, name: dom.name }, firstUser, false);
                for (j = 0; j < dom.reports.length; j++) {
                    // 포커스 보고서는 조회조건 노드가 값 사전에 직접 이어지므로 보고서 선은 뺀다
                    if (focusReport === dom.reports[j]) continue;
                    if (!(shared && showDomains)) continue;
                    addLink('R:' + dom.reports[j].code, vid, 'domain', T_DOMAIN);
                }
            }

            // ── 포커스 보고서의 데이터 · 항목 · 질의 · 조회조건 ──
            if (focusReport) {
                var frid = 'R:' + focusReport.code;
                for (i = 0; i < focusReport.datas.length; i++) {
                    var d = focusReport.datas[i];
                    var did = 'D:' + d.key;
                    var base = { reportCode: focusReport.code, dataKey: d.key };
                    addNode(did, T_DATA, clip(d.name, 18), 30, { code: d.code, name: d.name, reportCode: base.reportCode, dataKey: d.key }, frid, true);
                    addLink(frid, did, 'data', T_DATA);

                    var shownItems = Math.min(d.items.length, maxItems);
                    for (j = 0; j < shownItems; j++) {
                        var item = d.items[j];
                        var itype = isMeasure(item) ? T_MEASURE : T_DIM;
                        var iid = 'I:' + d.key + ':' + j;
                        addNode(iid, itype, clip(str(item.code), 16), 13,
                            { code: str(item.code), name: str(item.code), reportCode: base.reportCode, dataKey: d.key, index: j }, did, true);
                        addLink(did, iid, 'child', itype);
                    }
                    var shownQuestions = showQuestions ? Math.min(d.questions.length, maxQuestions) : 0;
                    for (j = 0; j < shownQuestions; j++) {
                        var qid = 'Q:' + d.key + ':' + j;
                        addNode(qid, T_QUESTION, clip(str(d.questions[j]), 16), 15,
                            { code: '', name: str(d.questions[j]), reportCode: base.reportCode, dataKey: d.key, index: j }, did, true);
                        addLink(did, qid, 'child', T_QUESTION);
                    }
                    for (j = 0; j < d.params.length; j++) {
                        var p = d.params[j];
                        var pid = 'P:' + d.key + ':' + j;
                        addNode(pid, T_PARAM, clip(str(p.desc) || str(p.code), 14), 13,
                            { code: str(p.code), name: str(p.desc) || str(p.code), reportCode: base.reportCode, dataKey: d.key, index: j }, did, true);
                        addLink(did, pid, 'child', T_PARAM);
                        if (m.domains[str(p.domain)]) addLink(pid, 'V:' + str(p.domain), 'domain', T_DOMAIN);
                    }
                    // 넘치는 항목 · 질의는 노드 하나로 묶는다. 누르면 데이터 패널에서 전부 본다
                    var moreItems = d.itemCount - shownItems;
                    var moreQuestions = showQuestions ? d.questions.length - shownQuestions : 0;
                    if (moreItems > 0 || moreQuestions > 0) {
                        var mid = 'X:' + d.key;
                        var moreLabel = '외 ' + (moreItems > 0 ? '항목 ' + moreItems : '') +
                            (moreItems > 0 && moreQuestions > 0 ? ' · ' : '') + (moreQuestions > 0 ? '질의 ' + moreQuestions : '');
                        addNode(mid, T_DATA, moreLabel, 11,
                            { code: d.code, name: d.name, reportCode: base.reportCode, dataKey: d.key, more: true }, did, true);
                        addLink(did, mid, 'child', T_DATA);
                    }
                }
            }

            // ── 모양 입히기 ──
            var glowReports = nodes.length <= GLOW_NODE_LIMIT;
            var dimOf: any = {};
            for (i = 0; i < nodes.length; i++) {
                var n = nodes[i];
                var type: number = n.category;
                var isLit = !lit || !!lit[n.id] || n._subtree;
                var ring = !!hits && !!hits.ring[n.id];
                var colors = TYPE_COLORS[type];
                dimOf[n.id] = !isLit;
                // 포커스 중에는 흐린 노드를 제자리에 묶어 둔다(_seedPositions 가 위치를 아는 노드만 고정한다)
                if (!isLit && this.focusType !== '') n._pin = true;

                var glow = 0;
                if (type === T_META) glow = 28;
                else if (type === T_FOLDER) glow = 10;
                else if (type === T_REPORT) glow = glowReports ? 14 : 0;
                else if (type === T_DATA) glow = 12;
                else if (n._subtree) glow = 5;

                var itemStyle: any = {
                    color: gradient(colors),
                    opacity: isLit ? 1 : 0.12,
                    shadowBlur: isLit ? glow : 0,
                    shadowColor: colors[1],
                    borderColor: ring ? pal.hit : (pal.light ? '#ffffff' : 'rgba(255,255,255,0.35)'),
                    borderWidth: ring ? 3 : (type <= T_DATA ? 1 : 0)
                };
                if (type === T_REPORT) {
                    var rep = m.reports[n.dm.code];
                    if (rep && !rep.hasData) {
                        // AI 미등록 보고서 — 속을 비우고 테두리만
                        itemStyle.color = pal.light ? '#f1f5f9' : 'rgba(59,130,246,0.12)';
                        itemStyle.borderColor = ring ? pal.hit : colors[1];
                        itemStyle.borderWidth = ring ? 3 : 1;
                        itemStyle.shadowBlur = 0;
                    } else if (rep && rep.draft) {
                        itemStyle.borderType = 'dashed';
                        itemStyle.borderColor = ring ? pal.hit : colors[0];
                        itemStyle.borderWidth = 2;
                    }
                }
                if (type === T_FOLDER && !ring) {
                    itemStyle.borderType = 'dashed';
                    itemStyle.borderWidth = 1.5;
                }
                if (n.dm.more) itemStyle.opacity = isLit ? 0.55 : 0.12;
                n.itemStyle = itemStyle;

                var big = type === T_META || type === T_FOLDER;
                n.label = {
                    show: true,
                    position: (type === T_META || type === T_FOLDER || type === T_REPORT) ? 'bottom' : 'right',
                    distance: big ? 6 : 4,
                    fontSize: type === T_META ? 14 : (big ? 12 : (type === T_REPORT || type === T_DATA ? 11 : 10)),
                    fontWeight: (big || type === T_DATA) ? 'bold' : 'normal',
                    color: isLit ? (type === T_META ? colors[pal.light ? 1 : 0] : pal.text) : pal.textDim,
                    textBorderColor: pal.textBorder,
                    textBorderWidth: isLit ? 2 : 0
                };
                delete n._subtree;
            }

            for (i = 0; i < links.length; i++) {
                var l = links[i];
                var dim = !!dimOf[l.source] || !!dimOf[l.target];
                var c = TYPE_COLORS[l._type][1];
                var style: any = { color: c, curveness: 0.12, width: 1.2, opacity: 0.5 };
                if (l._kind === 'hub') { style.width = 1.6; style.opacity = 0.55; }
                else if (l._kind === 'folder') { style.type = 'dashed'; style.opacity = 0.45; }
                else if (l._kind === 'domain') { style.type = 'dotted'; style.width = 1.3; style.opacity = 0.6; style.curveness = 0.25; }
                else if (l._kind === 'data') { style.width = 2; style.opacity = 0.75; }
                else { style.width = 1; style.opacity = 0.5; style.curveness = 0; }
                if (dim) style.opacity = 0.05;
                l.lineStyle = style;
                delete l._kind;
                delete l._type;
            }

            return { nodes: nodes, links: links };
        }

        private _render(): void {
            if (!this.chart || !this.model) return;
            var self = this;
            var pal = this._palette();
            var g = this._buildGraph();
            var i: number;

            this.idIndex = {};
            var present: any = {};
            for (i = 0; i < g.nodes.length; i++) {
                this.idIndex[g.nodes[i].id] = i;
                present[g.nodes[i].category] = true;
            }
            this._seedPositions(g.nodes);

            var categories: any[] = [];
            var legendData: string[] = [];
            for (i = 0; i < TYPE_NAMES.length; i++) {
                categories.push({ name: TYPE_NAMES[i], symbol: TYPE_SYMBOLS[i], itemStyle: { color: TYPE_COLORS[i][1] } });
                if (present[i]) legendData.push(TYPE_NAMES[i]);
            }

            var series: any = {
                id: SERIES_ID,
                type: 'graph',
                layout: 'force',
                left: 20, right: 20, top: 64, bottom: 56,
                roam: true,
                draggable: true,
                scaleLimit: { min: 0.15, max: 6 },
                selectedMode: 'single',
                categories: categories,
                data: g.nodes,
                links: g.links,
                force: { repulsion: [70, 520], gravity: 0.1, edgeLength: 88, friction: 0.55, layoutAnimation: true },
                labelLayout: { hideOverlap: true },
                lineStyle: { color: pal.line, width: 1, curveness: 0.12 },
                emphasis: {
                    focus: 'adjacency',
                    scale: 1.18,
                    label: { show: true },
                    lineStyle: { width: 3, opacity: 0.95 }
                },
                blur: { itemStyle: { opacity: 0.1 }, lineStyle: { opacity: 0.04 }, label: { show: false } },
                select: {
                    itemStyle: { borderColor: pal.select, borderWidth: 3, shadowBlur: 24, shadowColor: pal.select },
                    label: { show: true }
                }
            };
            if (this.firstRender) {
                // 노드가 많으면 처음부터 멀리서 본다
                series.zoom = Math.max(0.4, Math.min(1, 1.15 - g.nodes.length / 260));
            }

            var option: any = {
                backgroundColor: 'transparent',
                animationDurationUpdate: 500,
                animationEasingUpdate: 'cubicOut',
                tooltip: {
                    trigger: 'item',
                    confine: true,
                    backgroundColor: pal.tipBg,
                    borderColor: pal.tipBorder,
                    textStyle: { color: pal.text, fontSize: 12 },
                    extraCssText: 'max-width:320px;white-space:normal;',
                    formatter: function (params: any): string { return self._tooltip(params); }
                },
                legend: [{
                    data: legendData,
                    bottom: 12,
                    left: 'center',
                    itemWidth: 12,
                    itemHeight: 12,
                    itemGap: 14,
                    icon: 'circle',
                    padding: [6, 14],
                    borderRadius: 10,
                    backgroundColor: pal.legendBg,
                    textStyle: { color: pal.text, fontSize: 11 },
                    inactiveColor: pal.textDim
                }],
                series: [series]
            };
            this.chart.setOption(option);
            this.firstRender = false;
        }

        /**
         * 새로 생긴 노드를 부모 근처에서 시작시킨다.
         * ECharts force 레이아웃은 한 번 그린 뒤 노드 위치를 시리즈 모델(preservedPoints)에 id 로 들고 있고,
         * 처음 보는 id 는 화면 가운데 근처의 임의 위치에서 시작시킨다. 그 값을 미리 채워 펼침이 튀지 않게 한다.
         */
        private _seedPositions(nodes: any[]): void {
            if (!this.firstRender && this.chart) this._seedFromPreserved(nodes);
            for (var i = 0; i < nodes.length; i++) delete nodes[i]._pin;
        }

        private _seedFromPreserved(nodes: any[]): void {
            try {
                var ecModel = this.chart.getModel();
                var seriesModel = ecModel ? ecModel.getSeriesByIndex(0) : null;
                var points = seriesModel ? seriesModel.preservedPoints : null;
                if (!points) return;
                var childCount: any = {};
                for (var i = 0; i < nodes.length; i++) {
                    var n = nodes[i];
                    var parentId = n.dm.parentId;
                    if (n._pin && points[n.id]) n.fixed = true;
                    if (points[n.id] || !parentId || !points[parentId]) continue;
                    var k = childCount[parentId] || 0;
                    childCount[parentId] = k + 1;
                    var angle = k * 2.399963;               // 황금각 — 겹치지 않게 돌려 놓는다
                    var radius = 26 + 6 * Math.sqrt(k);
                    points[n.id] = [points[parentId][0] + radius * Math.cos(angle), points[parentId][1] + radius * Math.sin(angle)];
                }
            } catch (e) { /* 내부 구조가 바뀌었으면 ECharts 기본 동작(임의 위치)으로 둔다 */ }
        }

        private _allIndexes(): number[] {
            var out: number[] = [];
            for (var id in this.idIndex) {
                if (this.idIndex.hasOwnProperty(id)) out.push(this.idIndex[id]);
            }
            return out;
        }

        private _select(id: string): void {
            if (!this.chart) return;
            var idx = this.idIndex[id];
            if (idx === undefined) return;
            this.chart.dispatchAction({ type: 'select', seriesIndex: 0, dataIndex: idx });
        }

        private _tooltip(params: any): string {
            if (params.dataType !== 'node' || !params.data || !params.data.dm || !this.model) return '';
            var dm = params.data.dm;
            var m = this.model;
            var head = '<b>' + esc(dm.name) + '</b><br/><span style="opacity:.7">' + esc(TYPE_NAMES[dm.type]) + '</span>';
            var lines: string[] = [];
            var d = dm.dataKey ? m.datas[dm.dataKey] : null;
            if (dm.type === T_META && m.metas[dm.code]) {
                lines.push('연결된 보고서 ' + m.metas[dm.code].reports.length + '개');
            } else if (dm.type === T_FOLDER && m.folders[dm.code]) {
                lines.push('메타 없는 보고서 ' + m.folders[dm.code].reports.length + '개');
            } else if (dm.type === T_REPORT && m.reports[dm.code]) {
                var r = m.reports[dm.code];
                if (!r.hasData) lines.push('AI 데이터 미등록');
                else lines.push('데이터 ' + r.datas.length + ' · 항목 ' + r.itemCount + ' · 질의 ' + r.questionCount);
                lines.push('누르면 항목과 질의를 펼칩니다');
            } else if (dm.type === T_DATA && d) {
                if (dm.more) lines.push('누르면 전체 목록을 봅니다');
                else if (d.summary) lines.push(esc(clip(d.summary, 120)));
            } else if ((dm.type === T_MEASURE || dm.type === T_DIM) && d && d.items[dm.index]) {
                var item = d.items[dm.index];
                var kind = str(item.kind) ? ' · ' + esc(item.kind) : '';
                lines.push(esc(item.type) + kind);
                if (item.desc) lines.push(esc(clip(str(item.desc), 120)));
            } else if (dm.type === T_PARAM && d && d.params[dm.index]) {
                var p = d.params[dm.index];
                lines.push(esc(p.code) + ' ' + esc(p.op) + (p.must ? ' · 필수' : ''));
                if (p.def) lines.push('기본값 ' + esc(clip(str(p.def), 60)));
            } else if (dm.type === T_DOMAIN && m.domains[dm.code]) {
                var dom = m.domains[dm.code];
                lines.push('사용 보고서 ' + dom.reports.length + '개');
                if (dom.type === 'SQL') lines.push('SQL 값 사전');
                else if (dom.valueCount > 0) lines.push('값 ' + dom.valueCount + '개');
            }
            return head + (lines.length > 0 ? '<br/>' + lines.join('<br/>') : '');
        }

        // ══════════════════════════════════════════════════════
        //  차트 이벤트
        // ══════════════════════════════════════════════════════

        private _bindChartEvents(): void {
            var self = this;
            this.chart.on('click', function (params: any) {
                if (params.dataType !== 'node' || !params.data || !params.data.dm) return;
                self._onNodeClick(params.data.dm);
            });
            // 빈 곳을 누르면 포커스를 푼다
            this.chart.getZr().on('click', function (ev: any) {
                if (ev.target) return;
                if (self.focusType !== '') self.clearFocus();
                else self._closePanel();
            });
        }

        private _onNodeClick(dm: any): void {
            var m = this.model;
            if (!m) return;
            var d = dm.dataKey ? m.datas[dm.dataKey] : null;
            if (this.OnNodeClick) {
                this.OnNodeClick({
                    type: TYPE_KEYS[dm.type], code: dm.code, name: dm.name,
                    reportCode: dm.reportCode || '', dataServiceCode: d ? d.code : ''
                });
            }
            if (dm.type === T_META) { this.focusMeta(dm.code); return; }
            if (dm.type === T_REPORT) {
                if (m.reports[dm.code] && m.reports[dm.code].hasData) this.focusReport(dm.code);
                else if (m.reports[dm.code]) this._showReportPanel(m.reports[dm.code]);
                return;
            }
            if (dm.type === T_FOLDER) { if (m.folders[dm.code]) this._showHubPanel(T_FOLDER, m.folders[dm.code]); return; }
            if (dm.type === T_DOMAIN) { if (m.domains[dm.code]) this._showDomainPanel(m.domains[dm.code]); return; }
            if (!d) return;
            if (dm.type === T_DATA) this._showDataPanel(d);
            else if (dm.type === T_MEASURE || dm.type === T_DIM) this._showItemPanel(d, dm.index);
            else if (dm.type === T_QUESTION) this._showQuestionPanel(d, dm.index);
            else if (dm.type === T_PARAM) this._showParamPanel(d, dm.index);
        }

        // ══════════════════════════════════════════════════════
        //  상세 패널
        // ══════════════════════════════════════════════════════

        private _openPanel(type: number, badge: string, title: string, sub: string): HTMLElement {
            var body = this.panelBodyEl as HTMLElement;
            while (body.firstChild) body.removeChild(body.firstChild);
            if (this.panelBadgeEl) {
                this.panelBadgeEl.textContent = badge;
                this.panelBadgeEl.style.background = type >= 0 ? TYPE_COLORS[type][1] : '#475569';
            }
            if (this.panelTitleEl) this.panelTitleEl.textContent = title;
            if (this.panelSubEl) {
                this.panelSubEl.textContent = sub;
                this.panelSubEl.style.display = sub ? 'block' : 'none';
            }
            if (this.panelEl) this.panelEl.className = 'dm-panel dm-open';
            body.scrollTop = 0;
            return body;
        }

        private _closePanel(): void {
            if (this.panelEl) this.panelEl.className = 'dm-panel';
        }

        private _section(parent: HTMLElement, title: string, count?: number): HTMLElement {
            var sec = el('div', 'dm-section');
            sec.appendChild(el('div', 'dm-section-title', count === undefined ? title : title + ' ' + count));
            parent.appendChild(sec);
            return sec;
        }

        private _chip(parent: HTMLElement, text: string, type: number, onClick?: () => void): HTMLElement {
            var chip = el('span', onClick ? 'dm-chip dm-click' : 'dm-chip', text);
            if (type >= 0) chip.style.borderColor = TYPE_COLORS[type][1];
            if (onClick) chip.addEventListener('click', onClick);
            parent.appendChild(chip);
            return chip;
        }

        private _row(parent: HTMLElement, type: number, title: string, desc: string, onClick?: () => void): HTMLElement {
            var row = el('div', onClick ? 'dm-row dm-click' : 'dm-row');
            var dot = el('span', 'dm-dot');
            dot.style.background = TYPE_COLORS[type][1];
            row.appendChild(dot);
            var text = el('div', 'dm-row-text');
            text.appendChild(el('div', 'dm-row-title', title));
            if (desc) text.appendChild(el('div', 'dm-row-desc', desc));
            row.appendChild(text);
            if (onClick) row.addEventListener('click', onClick);
            parent.appendChild(row);
            return row;
        }

        private _button(parent: HTMLElement, text: string, onClick: () => void): HTMLElement {
            var btn = el('button', 'dm-action', text);
            btn.addEventListener('click', function (ev: Event) {
                ev.stopPropagation();
                onClick();
            });
            parent.appendChild(btn);
            return btn;
        }

        private _backLink(parent: HTMLElement, text: string, onClick: () => void): void {
            var link = el('div', 'dm-back dm-click', '← ' + text);
            link.addEventListener('click', onClick);
            parent.appendChild(link);
        }

        private _askQuestion(d: any, question: string): void {
            if (!this.OnQuestionClick) return;
            this.OnQuestionClick({
                question: question, reportCode: d.report.code, reportName: d.report.name,
                dataServiceCode: d.code, dataServiceName: d.name
            });
        }

        /**
         * 패널의 [보고서 열기] — 보고서를 브라우저 새 창(portal/popupView.jsp)으로 연다 — 데이터 코파일럿의 [보고서 열기] 와 같은 방식(POST 폼 제출).
         * 클릭 핸들러 안에서 창을 먼저 열어야 팝업 차단에 걸리지 않는다.
         */
        private _openReportWindow(reportCode: string): boolean {
            if (!reportCode) return false;
            try {
                var contextPath = '';
                var aud = global.AUD;
                if (aud && aud.GlobalConfig) contextPath = str(aud.GlobalConfig.CONTEXT_PATH);
                var winName = 'audDataMapReport_' + new Date().getTime().toString(36);
                var win = window.open('', winName, 'width=1280,height=800,toolbar=no,menubar=no,location=no,resizable=yes,scrollbars=yes');
                if (!win) return false;
                var form = document.createElement('form');
                form.method = 'post';
                form.action = contextPath + '/portal/popupView.jsp';
                form.target = winName;
                form.acceptCharset = 'UTF-8';
                form.style.display = 'none';
                var input = document.createElement('input');
                input.type = 'hidden';
                input.name = 'id';
                input.value = reportCode;
                form.appendChild(input);
                document.body.appendChild(form);
                try { form.submit(); } finally { if (form.parentNode) form.parentNode.removeChild(form); }
                return true;
            } catch (e) {
                return false;
            }
        }

        /** 보고서를 펼친 뒤 그 데이터의 패널을 연다 */
        private _goData(d: any): void {
            if (this.focusType !== 'report' || this.focusCode !== d.report.code) {
                this.focusType = 'report';
                this.focusCode = d.report.code;
                this._render();
            }
            this._select('D:' + d.key);
            this._showDataPanel(d);
        }

        private _showReportPanel(r: any): void {
            var self = this;
            // 보고서 코드는 보이지 않는다 (2026-12-08 요청)
            var body = this._openPanel(T_REPORT, '보고서', r.name, '');
            var chips = el('div', 'dm-chips');
            if (r.folderName) this._chip(chips, '폴더 ' + r.folderName, T_FOLDER);
            if (!r.hasData) this._chip(chips, 'AI 데이터 미등록', -1);
            else if (r.draft) this._chip(chips, '학습 전(DRAFT)', -1);
            if (chips.firstChild) body.appendChild(chips);
            this._button(body, '보고서 열기', function () { self._openReportWindow(str(r.code)); });
            var i: number;
            if (r.metas.length > 0) {
                var secMeta = this._section(body, '사용 메타', r.metas.length);
                var metaChips = el('div', 'dm-chips');
                for (i = 0; i < r.metas.length; i++) {
                    (function (meta: any) {
                        self._chip(metaChips, meta.name, T_META, function () { self.focusMeta(meta.code); });
                    })(r.metas[i]);
                }
                secMeta.appendChild(metaChips);
            }
            if (r.datas.length > 0) {
                var secData = this._section(body, '데이터', r.datas.length);
                for (i = 0; i < r.datas.length; i++) {
                    (function (d: any) {
                        var info = '항목 ' + d.itemCount + ' · 질의 ' + d.questions.length + ' · 조회조건 ' + d.params.length;
                        var row = self._row(secData, T_DATA, d.name, d.summary ? clip(d.summary, 140) : '', function () { self._goData(d); });
                        row.appendChild(el('div', 'dm-row-meta', info));
                    })(r.datas[i]);
                }
            }
            if (r.domains.length > 0) {
                var secDom = this._section(body, '값 사전', r.domains.length);
                var domChips = el('div', 'dm-chips');
                for (i = 0; i < r.domains.length; i++) {
                    (function (dom: any) {
                        self._chip(domChips, dom.name, T_DOMAIN, function () { self._showDomainPanel(dom); });
                    })(r.domains[i]);
                }
                secDom.appendChild(domChips);
            }
        }

        private _showDataPanel(d: any): void {
            var self = this;
            var body = this._openPanel(T_DATA, '데이터', d.name, d.code);
            this._backLink(body, d.report.name, function () { self.focusReport(d.report.code); });
            if (d.status !== 'INDEXED') {
                var chips = el('div', 'dm-chips');
                this._chip(chips, '학습 전(DRAFT)', -1);
                body.appendChild(chips);
            }
            if (d.summary) body.appendChild(el('div', 'dm-text', d.summary));

            var measures: number[] = [];
            var dims: number[] = [];
            var i: number;
            for (i = 0; i < d.items.length; i++) {
                if (isMeasure(d.items[i])) measures.push(i); else dims.push(i);
            }
            var addItems = function (title: string, type: number, list: number[]): void {
                if (list.length === 0) return;
                var sec = self._section(body, title, list.length);
                for (var k = 0; k < list.length; k++) {
                    (function (index: number) {
                        var item = d.items[index];
                        self._row(sec, type, str(item.code), str(item.desc), function () { self._showItemPanel(d, index); });
                    })(list[k]);
                }
            };
            addItems('측정값', T_MEASURE, measures);
            addItems('차원', T_DIM, dims);
            if (d.itemCount > d.items.length) {
                body.appendChild(el('div', 'dm-note', '항목 ' + d.itemCount + '개 중 ' + d.items.length + '개만 받았습니다.'));
            }
            if (d.columnText) {
                var secText = this._section(body, '컬럼 설명');
                secText.appendChild(el('div', 'dm-text dm-pre', d.columnText));
            }

            if (d.questions.length > 0) {
                var secQ = this._section(body, '샘플 질의', d.questions.length);
                for (i = 0; i < d.questions.length; i++) {
                    (function (question: string) {
                        var row = self._row(secQ, T_QUESTION, question, '');
                        if (self.OnQuestionClick) self._button(row, '질문하기', function () { self._askQuestion(d, question); });
                    })(str(d.questions[i]));
                }
            }
            if (d.params.length > 0) {
                var secP = this._section(body, '조회조건', d.params.length);
                for (i = 0; i < d.params.length; i++) {
                    (function (index: number) {
                        var p = d.params[index];
                        var parts: string[] = [str(p.code) + ' ' + str(p.op)];
                        if (p.must) parts.push('필수');
                        if (p.def) parts.push('기본값 ' + clip(str(p.def), 40));
                        self._row(secP, T_PARAM, str(p.desc) || str(p.code), parts.join(' · '), function () { self._showParamPanel(d, index); });
                    })(i);
                }
            }
        }

        private _showItemPanel(d: any, index: number): void {
            var self = this;
            var item = d.items[index];
            if (!item) return;
            var type = isMeasure(item) ? T_MEASURE : T_DIM;
            var body = this._openPanel(type, TYPE_NAMES[type], str(item.code), '');
            this._backLink(body, d.report.name + ' › ' + d.name, function () { self._goData(d); });
            var chips = el('div', 'dm-chips');
            if (item.type) this._chip(chips, str(item.type), -1);
            if (item.kind) this._chip(chips, '집계 ' + str(item.kind), -1);
            if (chips.firstChild) body.appendChild(chips);
            if (item.desc) body.appendChild(el('div', 'dm-text', str(item.desc)));

            // 같은 이름의 항목이 있는 다른 데이터
            var same = this.model.itemIndex[normName(str(item.code))] || [];
            var others: any[] = [];
            for (var i = 0; i < same.length; i++) {
                if (same[i].data !== d) others.push(same[i]);
            }
            if (others.length > 0) {
                var sec = this._section(body, '같은 항목이 있는 다른 데이터', others.length);
                for (var k = 0; k < others.length; k++) {
                    (function (other: any) {
                        self._row(sec, T_DATA, other.data.report.name + ' › ' + other.data.name, str(other.item.desc),
                            function () { self._goData(other.data); });
                    })(others[k]);
                }
            }
        }

        private _showQuestionPanel(d: any, index: number): void {
            var self = this;
            var question = str(d.questions[index]);
            var body = this._openPanel(T_QUESTION, '질의', question, '');
            this._backLink(body, d.report.name + ' › ' + d.name, function () { self._goData(d); });
            if (this.OnQuestionClick) this._button(body, '이 질문으로 물어보기', function () { self._askQuestion(d, question); });
            if (d.questions.length > 1) {
                var sec = this._section(body, '이 데이터의 다른 질의', d.questions.length - 1);
                for (var i = 0; i < d.questions.length; i++) {
                    if (i === index) continue;
                    (function (other: number) {
                        self._row(sec, T_QUESTION, str(d.questions[other]), '', function () { self._showQuestionPanel(d, other); });
                    })(i);
                }
            }
        }

        private _showParamPanel(d: any, index: number): void {
            var self = this;
            var p = d.params[index];
            if (!p) return;
            var body = this._openPanel(T_PARAM, '조회조건', str(p.desc) || str(p.code), str(p.code));
            this._backLink(body, d.report.name + ' › ' + d.name, function () { self._goData(d); });
            var chips = el('div', 'dm-chips');
            this._chip(chips, '연산자 ' + (str(p.op) || '='), -1);
            if (p.must) this._chip(chips, '필수', T_MEASURE);
            if (p.format) this._chip(chips, '형식 ' + str(p.format), -1);
            body.appendChild(chips);
            if (p.def) {
                var secDef = this._section(body, '기본값');
                secDef.appendChild(el('div', 'dm-text', str(p.def)));
            }
            var dom = this.model.domains[str(p.domain)];
            if (dom) {
                var secDom = this._section(body, '값 사전');
                this._row(secDom, T_DOMAIN, dom.name, dom.desc, function () { self._showDomainPanel(dom); });
                this._appendDomainValues(secDom, dom);
            }
        }

        private _appendDomainValues(parent: HTMLElement, dom: any): void {
            if (dom.type === 'SQL') {
                parent.appendChild(el('div', 'dm-note', 'SQL 값 사전입니다. 값은 질문할 때 조회합니다.'));
                return;
            }
            if (dom.values.length === 0) return;
            var chips = el('div', 'dm-chips');
            for (var i = 0; i < dom.values.length; i++) {
                var v = dom.values[i];
                var name = str(v.name) || str(v.code);
                this._chip(chips, name, -1).title = str(v.code);
            }
            parent.appendChild(chips);
            if (dom.valueCount > dom.values.length) {
                parent.appendChild(el('div', 'dm-note', '외 ' + (dom.valueCount - dom.values.length) + '개'));
            }
        }

        private _showDomainPanel(dom: any): void {
            var self = this;
            var body = this._openPanel(T_DOMAIN, '값 사전', dom.name, '');
            if (dom.desc) body.appendChild(el('div', 'dm-text', dom.desc));
            var secVal = this._section(body, '값', dom.type === 'SQL' ? undefined : dom.valueCount);
            this._appendDomainValues(secVal, dom);
            if (dom.reports.length > 0) {
                var sec = this._section(body, '사용하는 보고서', dom.reports.length);
                for (var i = 0; i < dom.reports.length; i++) {
                    (function (r: any) {
                        self._row(sec, T_REPORT, r.name, '', function () { self.focusReport(r.code); });
                    })(dom.reports[i]);
                }
            }
        }

        /** 메타 · 폴더 — 연결된 보고서 목록 */
        private _showHubPanel(type: number, hub: any): void {
            var self = this;
            var body = this._openPanel(type, TYPE_NAMES[type], hub.name, type === T_META ? hub.code : '');
            var sec = this._section(body, type === T_META ? '이 메타를 쓰는 보고서' : '메타 없는 보고서', hub.reports.length);
            for (var i = 0; i < hub.reports.length; i++) {
                (function (r: any) {
                    var desc = r.hasData ? '데이터 ' + r.datas.length + ' · 항목 ' + r.itemCount + ' · 질의 ' + r.questionCount : 'AI 데이터 미등록';
                    self._row(sec, T_REPORT, r.name, desc, r.hasData ? function () { self.focusReport(r.code); } : undefined);
                })(hub.reports[i]);
            }
        }

        private _showSearchPanel(): void {
            var self = this;
            var hits = this.searchHits;
            if (!hits) return;
            var sub = '보고서 ' + hits.results.length + '개' + (hits.metas.length > 0 ? ' · 메타 ' + hits.metas.length + '개' : '');
            var body = this._openPanel(-1, '검색', '"' + this.searchText + '"', sub);
            if (hits.results.length === 0 && hits.metas.length === 0) {
                body.appendChild(el('div', 'dm-note', '맞는 항목이 없습니다.'));
                return;
            }
            for (var mi = 0; mi < hits.metas.length; mi++) {
                (function (meta: any) {
                    self._row(body, T_META, meta.name, '연결된 보고서 ' + meta.reports.length + '개', function () { self.focusMeta(meta.code); });
                })(hits.metas[mi]);
            }
            for (var i = 0; i < hits.results.length; i++) {
                (function (res: any) {
                    var row = self._row(body, T_REPORT, res.report.name, '', res.report.hasData ? function () { self.focusReport(res.report.code); } : undefined);
                    var text = row.lastChild as HTMLElement;
                    for (var k = 0; k < res.hits.length; k++) {
                        var hit = el('div', 'dm-hit');
                        var tag = el('span', 'dm-hit-tag', TYPE_NAMES[res.hits[k].type]);
                        tag.style.color = TYPE_COLORS[res.hits[k].type][1];
                        hit.appendChild(tag);
                        hit.appendChild(el('span', '', clip(res.hits[k].text, 60)));
                        text.appendChild(hit);
                    }
                    if (res.total > res.hits.length) text.appendChild(el('div', 'dm-row-meta', '외 ' + (res.total - res.hits.length) + '건'));
                })(hits.results[i]);
            }
        }
    }

    global.AUD = global.AUD || {};
    global.AUD.DataMapComponent = DataMapComponent;

})(window);
