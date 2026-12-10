import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
import { DataGridRow } from "@AUD_CLIENT/control/grids/DataGridRow";
import { DataGridColumn } from "@AUD_CLIENT/control/grids/DataGridColumn";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { DataTable } from "@AUD_CLIENT/data/DataTable";
import { DataColumn } from "@AUD_CLIENT/data/DataColumn";

(function (global: any) {
    'use strict';

    const PALETTES: Record<string, string[] | null> = {
        'default': null,
        'pastel':      ['#f3a683','#f7d794','#778beb','#786fa6','#e77f67','#cf6a87','#63cdda','#ea8685','#596275','#574b90'],
        'vivid':       ['#e74c3c','#3498db','#2ecc71','#f39c12','#9b59b6','#1abc9c','#e67e22','#34495e','#e91e63','#00bcd4'],
        'monochrome':  ['#212121','#424242','#616161','#757575','#9e9e9e','#bdbdbd','#e0e0e0','#eeeeee','#f5f5f5','#fafafa'],
        'warm':        ['#d32f2f','#f44336','#ff5722','#ff9800','#ffc107','#ffeb3b','#ff7043','#e64a19','#bf360c','#f9a825'],
        'cool':        ['#0d47a1','#1565c0','#1976d2','#1e88e5','#42a5f5','#64b5f6','#26c6da','#00acc1','#00897b','#43a047']
    };

    /**
     * ECharts 테마 — echarts.min.js 에는 'dark' 만 내장되어 있고 vintage/macarons/roma/shine 은
     * 별도 theme 파일을 registerTheme 해야 한다. 서버에 theme 파일을 두지 않으므로 공식 테마의 색상 팔레트를 내장한다.
     */
    const THEMES: Record<string, any> = {
        'vintage': {
            color: ['#d87c7c','#919e8b','#d7ab82','#6e7074','#61a0a8','#efa18d','#787464','#cc7e63','#724e58','#4b565b'],
            backgroundColor: '#fef8ef',
            graph: { color: ['#d87c7c','#919e8b','#d7ab82','#6e7074','#61a0a8','#efa18d','#787464','#cc7e63','#724e58','#4b565b'] }
        },
        'macarons': {
            color: ['#2ec7c9','#b6a2de','#5ab1ef','#ffb980','#d87a80','#8d98b3','#e5cf0d','#97b552','#95706d','#dc69aa',
                    '#07a2a4','#9a7fd1','#588dd5','#f5994e','#c05050','#59678c','#c9ab00','#7eb00a','#6f5553','#c14089'],
            title: { textStyle: { fontWeight: 'normal', color: '#008acd' } },
            visualMap: { itemWidth: 15, color: ['#5ab1ef','#e0ffff'] },
            toolbox: { iconStyle: { borderColor: '#2ec7c9' } },
            tooltip: {
                backgroundColor: 'rgba(50,50,50,0.5)',
                axisPointer: { type: 'line', lineStyle: { color: '#008acd' }, crossStyle: { color: '#008acd' }, shadowStyle: { color: 'rgba(200,200,200,0.2)' } }
            },
            dataZoom: { dataBackgroundColor: '#efefff', fillerColor: 'rgba(182,162,222,0.2)', handleColor: '#008acd' },
            grid: { borderColor: '#eee' },
            categoryAxis: { axisLine: { lineStyle: { color: '#008acd' } }, splitLine: { lineStyle: { color: ['#eee'] } } },
            valueAxis: { axisLine: { lineStyle: { color: '#008acd' } }, splitArea: { show: true, areaStyle: { color: ['rgba(250,250,250,0.1)','rgba(200,200,200,0.1)'] } }, splitLine: { lineStyle: { color: ['#eee'] } } },
            timeline: { lineStyle: { color: '#008acd' }, controlStyle: { color: '#008acd', borderColor: '#008acd' }, symbol: 'emptyCircle', symbolSize: 3 },
            line: { smooth: true, symbol: 'emptyCircle', symbolSize: 3 },
            candlestick: { itemStyle: { color: '#d87a80', color0: '#2ec7c9' }, lineStyle: { width: 1, color: '#d87a80', color0: '#2ec7c9' }, areaStyle: { color: '#2ec7c9', color0: '#b6a2de' } },
            scatter: { symbol: 'circle', symbolSize: 4 },
            map: { itemStyle: { color: '#ddd' }, areaStyle: { color: '#fe994e' }, label: { color: '#d87a80' } },
            graph: { itemStyle: { color: '#d87a80' }, linkStyle: { color: '#2ec7c9' } },
            gauge: {
                axisLine: { lineStyle: { color: [[0.2,'#2ec7c9'],[0.8,'#5ab1ef'],[1,'#d87a80']], width: 10 } },
                axisTick: { splitNumber: 10, length: 15, lineStyle: { color: 'auto' } },
                splitLine: { length: 22, lineStyle: { color: 'auto' } },
                pointer: { width: 5 }
            }
        },
        'roma': {
            color: ['#E01F54','#001852','#f5e8c8','#b8d2c7','#c6b38e','#a4d8c2','#f3d999','#d3758f','#dcc392','#2e4783',
                    '#82b6e9','#ff6347','#a092f1','#0a915d','#eaf889','#6699FF','#ff6666','#3cb371','#d5b158','#38b6b6'],
            visualMap: { color: ['#e01f54','#e7dbc3'], textStyle: { color: '#333' } },
            candlestick: { itemStyle: { color: '#e01f54', color0: '#001852' }, lineStyle: { width: 1, color: '#f5e8c8', color0: '#b8d2c7' }, areaStyle: { color: '#a4d8c2', color0: '#f3d999' } },
            graph: { itemStyle: { color: '#a4d8c2' }, linkStyle: { color: '#f3d999' } },
            gauge: {
                axisLine: { lineStyle: { color: [[0.2,'#E01F54'],[0.8,'#b8d2c7'],[1,'#001852']], width: 8 } }
            }
        },
        'shine': {
            color: ['#c12e34','#e6b600','#0098d9','#2b821d','#005eaa','#339ca8','#cda819','#32a487'],
            title: { textStyle: { fontWeight: 'normal' } },
            visualMap: { color: ['#1790cf','#a2d4e6'] },
            toolbox: { iconStyle: { borderColor: '#06467c' } },
            tooltip: { backgroundColor: 'rgba(0,0,0,0.6)' },
            dataZoom: { dataBackgroundColor: '#dedede', fillerColor: 'rgba(154,217,247,0.2)', handleColor: '#005eaa' },
            timeline: { lineStyle: { color: '#005eaa' }, controlStyle: { color: '#005eaa', borderColor: '#005eaa' } },
            candlestick: { itemStyle: { color: '#c12e34', color0: '#2b821d' }, lineStyle: { width: 1, color: '#c12e34', color0: '#2b821d' }, areaStyle: { color: '#e6b600', color0: '#005eaa' } },
            graph: { itemStyle: { color: '#e6b600' }, linkStyle: { color: '#005eaa' } },
            map: { itemStyle: { color: '#f2385a' }, areaStyle: { color: '#ddd' }, label: { color: '#c12e34' } },
            gauge: {
                axisLine: { lineStyle: { color: [[0.2,'#2b821d'],[0.8,'#005eaa'],[1,'#c12e34']], width: 5 } },
                axisTick: { splitNumber: 10, length: 8, lineStyle: { color: 'auto' } },
                axisLabel: { color: 'auto' },
                splitLine: { length: 12, lineStyle: { color: 'auto' } },
                pointer: { length: '90%', width: 3, color: 'auto' },
                title: { color: '#333' },
                detail: { color: 'auto' }
            }
        }
    };
    let themesRegistered: boolean = false;

    /** 내장 테마 등록 (1회) — 'default'/'dark' 는 echarts 자체 처리 */
    function ensureThemes(): void {
        if (themesRegistered || typeof echarts === 'undefined' || !echarts.registerTheme) return;
        for (let name in THEMES) {
            if (THEMES.hasOwnProperty(name)) {
                echarts.registerTheme(name, THEMES[name]);
            }
        }
        themesRegistered = true;
    }

    const CHART_TYPE_MAP: Record<string, string> = {
        'bar': 'bar', 'line': 'line', 'pie': 'pie',
        'scatter': 'scatter', 'radar': 'radar',
        'heatmap': 'heatmap', 'treemap': 'treemap', 'funnel': 'funnel',
        'area': 'area', 'horizontalBar': 'horizontalBar',
        'stackedBar': 'stackedBar', 'stackedLine': 'stackedLine', 'stackedArea': 'stackedArea'
    };

    /** 커스텀 차트 타입 → ECharts 시리즈 타입 매핑 */
    function resolveSeriesType(chartType: string): string {
        if (chartType === 'area' || chartType === 'stackedLine' || chartType === 'stackedArea') return 'line';
        if (chartType === 'horizontalBar' || chartType === 'stackedBar') return 'bar';
        return chartType;
    }

    /** 커스텀 차트 타입에 따른 시리즈 추가 속성 */
    function getSeriesExtras(chartType: string): any {
        let extras: any = {};
        if (chartType === 'area') { extras.areaStyle = {}; }
        if (chartType === 'stackedBar') { extras.stack = 'total'; }
        if (chartType === 'stackedLine') { extras.stack = 'total'; }
        if (chartType === 'stackedArea') { extras.stack = 'total'; extras.areaStyle = {}; }
        return extras;
    }

    /** 숫자 포맷 (툴팁용) */
    function fmtNum(v: any): string {
        const n: number = Number(v);
        if (isNaN(n)) return String(v);
        return n.toLocaleString('en-US');
    }

    /**
     * 그리드/DataTable 에서 추출한 정규화 데이터
     * - catFields: 문자열 컬럼명 목록 (첫 번째가 기본 카테고리 축)
     * - numFields: 숫자 컬럼명 목록 (시리즈)
     * - cats[i][r]: i번째 문자열 컬럼의 r행 값, nums[i][r]: i번째 숫자 컬럼의 r행 값
     */
    interface IChartData {
        rowCount: number;
        catFields: string[];
        numFields: string[];
        cats: string[][];
        nums: number[][];
    }

    class EChartsComponent implements IComponentBridge {
        private container: HTMLDivElement | null = null;
        private chart: any = null;
        private config: any = {};
        private grid: DataGrid | null = null;
        private lastDataSet: DataSet | null = null;
        private lastOption: any = null;
        /** setEChartsOption 으로 전달된 사용자 옵션 — 데이터 재렌더링 후에도 다시 병합한다 */
        private userOption: any = null;

        Create(container: HTMLDivElement, config: any): void {
            this.container = container;
            this.config = config || {};
            ensureThemes();
            const theme: string = this.config.Theme || 'default';
            this.chart = echarts.init(container, theme === 'default' ? null : theme);
            if (this.config.BackgroundColor && this.config.BackgroundColor !== '#ffffff') {
                container.style.backgroundColor = this.config.BackgroundColor;
            }
        }

        Resize(width: number, height: number): void {
            if (this.chart) {
                this.chart.resize({ width: width, height: height });
            }
        }

        Dispose(): void {
            if (this.chart) {
                this.chart.dispose();
                this.chart = null;
            }
            this.container = null;
            this.grid = null;
            this.lastDataSet = null;
            this.lastOption = null;
            this.userOption = null;
        }

        GetValue(): string[] { return []; }

        SetValue(values: string[]): void { }

        Serialize(target: any): void { }

        Deserialize(source: any): void { }

        /** 바인딩할 DataGrid를 설정하고 OnDataChanged 이벤트 등록 */
        setGrid(grid: DataGrid): void {
            this.grid = grid;
            const _this = this;
            grid.OnDataChanged = function (sender, args) {
                if (!_this.grid || sender.Name !== _this.grid.Name) return;
                _this._loadFromGrid();
            };
            // 그리드에 이미 데이터가 있으면 즉시 로드
            if (grid.GetRowCount() > 0) {
                this._loadFromGrid();
            }
        }

        /** config 값을 외부에서 변경 */
        setConfig(overrides: any): void {
            if (!overrides) return;
            for (let key in overrides) {
                if (overrides.hasOwnProperty(key)) {
                    this.config[key] = overrides[key];
                }
            }
        }

        getConfig(): any { return this.config; }

        /** 현재 데이터로 다시 렌더링 (config 변경 후 호출) */
        Update(): void {
            if (this.grid && this.grid.GetRowCount() > 0) {
                this._loadFromGrid();
            } else if (this.lastDataSet && this.lastDataSet.GetTableCount() > 0) {
                this._loadFromDataTable(this.lastDataSet.GetTable(0));
            }
        }

        /** 외부에서 DataSet을 전달받아 첫 번째 DataTable 기준으로 차트 렌더링 */
        ApplyDataSource(ds: DataSet): void {
            if (!ds || !this.chart) return;
            if (ds.GetTableCount() === 0) return;
            this.lastDataSet = ds;
            const dt: DataTable = ds.GetTable(0);
            this._loadFromDataTable(dt);
        }

        /** 차트 타입 변경 후 다시 렌더링 */
        setChartType(type: string): void {
            this.config.ChartType = type;
            this.Update();
        }

        /** PNG data URL 내보내기 */
        exportImage(): string {
            if (!this.chart) return '';
            return this.chart.getDataURL({ type: 'png', backgroundColor: '#fff' });
        }

        /**
         * ECharts 옵션 직접 설정 (title, tooltip 등 추가/덮어쓰기)
         * - 전달한 옵션은 보관되어 setGrid/조회로 차트가 다시 그려질 때도 자동으로 다시 병합된다.
         * - notMerge=true 이면 이전에 전달한 사용자 옵션을 버리고 이 옵션만 사용한다.
         */
        setEChartsOption(option: any, notMerge?: boolean): void {
            if (!option) return;
            if (notMerge || !this.userOption) {
                this.userOption = {};
            }
            for (let key in option) {
                if (option.hasOwnProperty(key)) {
                    this.userOption[key] = option[key];
                }
            }
            if (!this.chart) return;
            this.chart.setOption(option, !!notMerge);
            this.lastOption = this.chart.getOption();
        }

        /** setEChartsOption 으로 쌓인 사용자 옵션 제거 후 재렌더링 */
        clearEChartsOption(): void {
            this.userOption = null;
            this.Update();
        }

        /** ECharts 인스턴스 반환 */
        getEChartsInstance(): any {
            return this.chart;
        }

        /** echarts 라이브러리 객체 반환 (init, registerTheme 등) */
        getECharts(): any {
            return echarts;
        }

        /** 그리드의 Row/Column 기준으로 차트를 렌더링 */
        private _loadFromGrid(): void {
            if (!this.grid || !this.chart) return;
            const rowCount: number = this.grid.GetRowCount();
            if (rowCount === 0) return;

            const fields: DataGridColumn[] = this.grid.GetFields();
            const data: IChartData = { rowCount: rowCount, catFields: [], numFields: [], cats: [], nums: [] };

            // 카테고리(문자열) 컬럼 / 숫자 컬럼 분류
            for (let i = 0; i < fields.length; i++) {
                const field: DataGridColumn = fields[i];
                const name: string = field.Name as string;
                const isNum: boolean = field.DataType === 0; // enDataType.Numeric = 0
                if (isNum) {
                    data.numFields.push(name);
                } else {
                    data.catFields.push(name);
                }
            }

            for (let c = 0; c < data.catFields.length; c++) {
                const vals: string[] = [];
                for (let r = 0; r < rowCount; r++) {
                    const row: DataGridRow = this.grid.GetRow(r);
                    const v = row.GetValue(data.catFields[c]);
                    vals.push(v != null ? String(v) : '');
                }
                data.cats.push(vals);
            }
            for (let s = 0; s < data.numFields.length; s++) {
                const vals: number[] = [];
                for (let r2 = 0; r2 < rowCount; r2++) {
                    const row2: DataGridRow = this.grid.GetRow(r2);
                    const v2 = row2.GetValue(data.numFields[s]);
                    vals.push(v2 != null ? Number(v2) : 0);
                }
                data.nums.push(vals);
            }

            this._render(data);
        }

        /** DataTable 기준으로 차트를 렌더링 */
        private _loadFromDataTable(dt: DataTable): void {
            if (!dt || !this.chart) return;
            const rowCount: number = dt.GetRowCount();
            if (rowCount === 0) return;

            const colNames: string[] = dt.GetColumnNames();
            const data: IChartData = { rowCount: rowCount, catFields: [], numFields: [], cats: [], nums: [] };

            for (let i = 0; i < colNames.length; i++) {
                const col: DataColumn = dt.GetColumn(colNames[i]);
                const isNum: boolean = col.DataType === 0; // enDataType.Numeric = 0
                if (isNum) {
                    data.numFields.push(colNames[i]);
                } else {
                    data.catFields.push(colNames[i]);
                }
            }

            for (let c = 0; c < data.catFields.length; c++) {
                const vals: string[] = [];
                for (let r = 0; r < rowCount; r++) {
                    const v = dt.getData(r, data.catFields[c]);
                    vals.push(v != null ? String(v) : '');
                }
                data.cats.push(vals);
            }
            for (let s = 0; s < data.numFields.length; s++) {
                const vals: number[] = [];
                for (let r2 = 0; r2 < rowCount; r2++) {
                    const v2 = dt.getData(r2, data.numFields[s]);
                    vals.push(v2 != null ? Number(v2) : 0);
                }
                data.nums.push(vals);
            }

            this._render(data);
        }

        /** 정규화 데이터로 차트 유형별 옵션을 만들어 적용 */
        private _render(data: IChartData): void {
            if (!this.chart) return;
            const chartType: string = CHART_TYPE_MAP[this.config.ChartType] || 'bar';

            // 기본 카테고리: 첫 번째 문자열 컬럼, 없으면 행 번호
            const categories: string[] = [];
            for (let r = 0; r < data.rowCount; r++) {
                categories.push(data.cats.length > 0 ? data.cats[0][r] : String(r));
            }

            if (chartType === 'radar') {
                this._applyRadar(data, categories);
                return;
            }
            if (chartType === 'scatter' && data.numFields.length >= 2) {
                this._applyScatterXY(data, categories);
                return;
            }
            if (chartType === 'heatmap') {
                this._applyHeatmap(data, categories);
                return;
            }
            if (chartType === 'treemap') {
                this._applyTreemap(data, categories);
                return;
            }

            // 일반: 숫자 컬럼 하나당 시리즈 하나
            const sType: string = resolveSeriesType(chartType);
            const extras: any = getSeriesExtras(chartType);
            // pie/funnel 은 {name, value} 형태여야 라벨·범례·툴팁에 항목명이 표시된다
            const isNamed: boolean = chartType === 'pie' || chartType === 'funnel';
            const label: any = this._labelOption();

            const series: any[] = [];
            for (let s = 0; s < data.numFields.length; s++) {
                const seriesData: number[] = data.nums[s];
                const seriesItem: any = {
                    name: data.numFields[s],
                    type: sType,
                    data: isNamed
                        ? categories.map(function (cat: string, idx: number) { return { name: cat, value: seriesData[idx] }; })
                        : seriesData
                };

                // 추가 속성 (stack, areaStyle 등)
                for (let ek in extras) {
                    if (extras.hasOwnProperty(ek)) { seriesItem[ek] = extras[ek]; }
                }
                if (label) { seriesItem.label = label; }

                series.push(seriesItem);
            }

            this._applyOption(chartType, series, categories);
        }

        /** LabelPosition 설정 → 시리즈 label 옵션 (none 이면 null) */
        private _labelOption(): any {
            if (this.config.LabelPosition && this.config.LabelPosition !== 'none') {
                return { show: true, position: this.config.LabelPosition };
            }
            return null;
        }

        /** Radar */
        private _applyRadar(data: IChartData, categories: string[]): void {
            const indicator: Array<{ name: string }> = [];
            for (let ri = 0; ri < data.numFields.length; ri++) {
                indicator.push({ name: data.numFields[ri] });
            }
            const radarValues: any[] = [];
            for (let ci = 0; ci < categories.length; ci++) {
                const vals: number[] = [];
                for (let si = 0; si < data.nums.length; si++) {
                    vals.push(data.nums[si][ci] || 0);
                }
                radarValues.push({ name: categories[ci], value: vals });
            }
            const option: any = this._buildBaseOption();
            option.radar = { indicator: indicator };
            option.series = [{ type: 'radar', data: radarValues }];
            const label: any = this._labelOption();
            if (label) { option.series[0].label = label; }
            this._setOption(option);
        }

        /** Scatter (X,Y) — 첫 번째 숫자 컬럼 = X, 두 번째 숫자 컬럼 = Y 인 산점도 1개 시리즈 */
        private _applyScatterXY(data: IChartData, categories: string[]): void {
            const xName: string = data.numFields[0];
            const yName: string = data.numFields[1];
            const hasCat: boolean = data.cats.length > 0;
            const catName: string = hasCat ? data.catFields[0] : '';
            const points: any[] = [];
            for (let r = 0; r < data.rowCount; r++) {
                points.push({ name: categories[r], value: [data.nums[0][r], data.nums[1][r]] });
            }

            const seriesItem: any = {
                name: xName + ' vs ' + yName,
                type: 'scatter',
                data: points
            };
            const label: any = this._labelOption();
            if (label) {
                seriesItem.label = label;
                if (hasCat) { seriesItem.label.formatter = '{b}'; }
            }

            const option: any = this._buildBaseOption();
            option.series = [seriesItem];
            option.xAxis = { type: 'value', name: xName, scale: true };
            option.yAxis = { type: 'value', name: yName, scale: true };
            option.grid = this._buildGrid();
            if (option.tooltip && option.tooltip.show !== false) {
                option.tooltip.trigger = 'item';
                option.tooltip.formatter = function (p: any) {
                    const v: any[] = p.value || [];
                    let html: string = '';
                    if (hasCat && p.name) { html += catName + ': ' + p.name + '<br/>'; }
                    html += xName + ': ' + fmtNum(v[0]) + '<br/>' + yName + ': ' + fmtNum(v[1]);
                    return html;
                };
            }
            this._setOption(option);
        }

        /**
         * Heatmap
         * - 문자열 컬럼 2개 이상: X = 1번째 문자열 컬럼, Y = 2번째 문자열 컬럼, 값 = 1번째 숫자 컬럼
         * - 문자열 컬럼 1개: X = 카테고리, Y = 숫자 컬럼명, 값 = 각 숫자 컬럼 값
         */
        private _applyHeatmap(data: IChartData, categories: string[]): void {
            const xCats: string[] = [];
            const yCats: string[] = [];
            const xMap: Record<string, number> = {};
            const yMap: Record<string, number> = {};
            const cells: number[][] = [];
            let minVal: number = Infinity;
            let maxVal: number = -Infinity;

            function idx(map: Record<string, number>, list: string[], key: string): number {
                if (map[key] === undefined) {
                    map[key] = list.length;
                    list.push(key);
                }
                return map[key];
            }
            function push(x: string, y: string, v: number): void {
                cells.push([idx(xMap, xCats, x), idx(yMap, yCats, y), v]);
                if (v < minVal) minVal = v;
                if (v > maxVal) maxVal = v;
            }

            if (data.catFields.length >= 2 && data.numFields.length >= 1) {
                for (let r = 0; r < data.rowCount; r++) {
                    push(data.cats[0][r], data.cats[1][r], data.nums[0][r]);
                }
            } else {
                for (let s = 0; s < data.numFields.length; s++) {
                    for (let r2 = 0; r2 < data.rowCount; r2++) {
                        push(categories[r2], data.numFields[s], data.nums[s][r2]);
                    }
                }
            }
            if (minVal === Infinity) { minVal = 0; maxVal = 100; }

            const seriesItem: any = {
                type: 'heatmap',
                data: cells,
                emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.5)' } }
            };
            const label: any = this._labelOption();
            if (label) { seriesItem.label = { show: true, position: 'inside' }; }

            const option: any = this._buildBaseOption();
            option.legend = { show: false };            // heatmap 은 범례 대신 visualMap 사용
            option.series = [seriesItem];
            option.xAxis = { type: 'category', data: xCats, splitArea: { show: true } };
            option.yAxis = { type: 'category', data: yCats, splitArea: { show: true } };
            option.visualMap = {
                min: minVal,
                max: maxVal,
                calculable: true,
                orient: 'vertical',
                right: 5,
                top: 'center'
            };
            option.grid = { left: '3%', right: 90, top: 60, bottom: '3%', containLabel: true };
            if (option.tooltip && option.tooltip.show !== false) {
                option.tooltip.position = 'top';
                option.tooltip.formatter = function (p: any) {
                    const d: any[] = p.value || p.data || [];
                    return xCats[d[0]] + ' / ' + yCats[d[1]] + ': <b>' + fmtNum(d[2]) + '</b>';
                };
            }
            this._setOption(option);
        }

        /**
         * Treemap
         * - 문자열 컬럼 2개 이상: 1번째 문자열 컬럼 > 2번째 문자열 컬럼 계층, 값 = 1번째 숫자 컬럼
         * - 숫자 컬럼 2개 이상: 숫자 컬럼명 > 카테고리 계층
         * - 그 외: 카테고리별 값 (평면)
         */
        private _applyTreemap(data: IChartData, categories: string[]): void {
            let tree: any[] = [];

            function addChild(parent: any[], name: string, value: number): void {
                for (let i = 0; i < parent.length; i++) {
                    if (parent[i].name === name) {
                        parent[i].value += value;
                        return;
                    }
                }
                parent.push({ name: name, value: value });
            }
            function group(parent: any[], name: string): any {
                for (let i = 0; i < parent.length; i++) {
                    if (parent[i].name === name) return parent[i];
                }
                const node: any = { name: name, children: [] };
                parent.push(node);
                return node;
            }

            if (data.catFields.length >= 2 && data.numFields.length >= 1) {
                for (let r = 0; r < data.rowCount; r++) {
                    const node: any = group(tree, data.cats[0][r]);
                    addChild(node.children, data.cats[1][r], data.nums[0][r]);
                }
            } else if (data.numFields.length >= 2) {
                for (let s = 0; s < data.numFields.length; s++) {
                    const node: any = group(tree, data.numFields[s]);
                    for (let r2 = 0; r2 < data.rowCount; r2++) {
                        addChild(node.children, categories[r2], data.nums[s][r2]);
                    }
                }
            } else if (data.numFields.length === 1) {
                for (let r3 = 0; r3 < data.rowCount; r3++) {
                    addChild(tree, categories[r3], data.nums[0][r3]);
                }
            }

            const seriesItem: any = {
                type: 'treemap',
                data: tree,
                leafDepth: data.catFields.length >= 2 || data.numFields.length >= 2 ? 2 : undefined,
                breadcrumb: { show: false },
                label: { show: true, formatter: '{b}' },
                upperLabel: { show: true, height: 24 },
                roam: false
            };
            if (this.config.LabelPosition === 'none') {
                seriesItem.label = { show: false };
            }

            const option: any = this._buildBaseOption();
            option.legend = { show: false };
            option.series = [seriesItem];
            if (option.tooltip && option.tooltip.show !== false) {
                option.tooltip.formatter = function (p: any) {
                    return (p.treePathInfo ? p.treePathInfo.slice(1).map(function (t: any) { return t.name; }).join(' > ') : p.name)
                        + ': <b>' + fmtNum(p.value) + '</b>';
                };
            }
            this._setOption(option);
        }

        /** 일반(bar/line/pie/funnel/area/stacked) 시리즈 + 카테고리로 최종 옵션을 조립하여 차트에 적용 */
        private _applyOption(chartType: string, series: any[], categories: string[]): void {
            if (!this.chart) return;

            const option: any = this._buildBaseOption();
            option.series = series;
            const sType: string = resolveSeriesType(chartType);
            const needsAxis: boolean = ['bar', 'line', 'scatter'].indexOf(sType) >= 0;

            if (needsAxis) {
                if (chartType === 'horizontalBar') {
                    // 가로 막대: 축 반전
                    option.yAxis = { type: 'category', data: categories };
                    option.xAxis = { type: 'value' };
                } else {
                    option.xAxis = { type: 'category', data: categories };
                    option.yAxis = { type: 'value' };
                }
                option.grid = this._buildGrid();
            }

            this._setOption(option);
        }

        /** 옵션 적용 (완전 교체) 후 setEChartsOption 으로 받은 사용자 옵션을 다시 병합 */
        private _setOption(option: any): void {
            if (!this.chart) return;
            this.lastOption = option;
            this.chart.setOption(option, true);
            if (this.userOption) {
                this.chart.setOption(this.userOption);
                this.lastOption = this.chart.getOption();
            }
        }

        /** 공통 옵션 생성 */
        private _buildBaseOption(): any {
            const legendPos: string = this.config.LegendPosition || 'bottom';
            const showLegend: boolean = this.config.ShowLegend !== false;

            // legend 위치별 설정
            const legend: any = { show: showLegend };
            if (showLegend) {
                if (legendPos === 'top') {
                    legend.top = 30;         // 타이틀 아래
                    legend.left = 'center';
                } else if (legendPos === 'bottom') {
                    legend.bottom = 0;
                    legend.left = 'center';
                } else if (legendPos === 'left') {
                    legend.left = 0;
                    legend.top = 'middle';
                    legend.orient = 'vertical';
                } else if (legendPos === 'right') {
                    legend.right = 0;
                    legend.top = 'middle';
                    legend.orient = 'vertical';
                }
            }

            const option: any = {
                tooltip: { show: this.config.ShowTooltip !== false },
                legend: legend,
                series: [],
                animationDuration: this.config.AnimationDuration || 800
            };

            const palette: string[] | null | undefined = PALETTES[this.config.ColorPalette];
            if (palette) {
                option.color = palette;
            }

            if (this.config.ShowToolbox) {
                option.toolbox = {
                    show: true,
                    feature: {
                        saveAsImage: { show: true },
                        dataZoom: { show: true },
                        restore: { show: true }
                    }
                };
            }

            const chartType: string = CHART_TYPE_MAP[this.config.ChartType] || 'bar';
            if (this.config.EnableDataZoom && ['bar', 'line', 'scatter'].indexOf(chartType) >= 0) {
                option.dataZoom = [
                    { type: 'inside', start: 0, end: 100 },
                    { type: 'slider', start: 0, end: 100 }
                ];
            }

            return option;
        }

        /** legend 위치에 따른 grid 여백 계산 */
        private _buildGrid(): any {
            const legendPos: string = this.config.LegendPosition || 'bottom';
            const showLegend: boolean = this.config.ShowLegend !== false;
            let grid: any = { left: '3%', right: '4%', top: 60, bottom: '3%', containLabel: true };
            if (showLegend) {
                if (legendPos === 'top') {
                    grid.top = 80;          // 타이틀(30) + legend(~50)
                } else if (legendPos === 'bottom') {
                    grid.bottom = 40;
                } else if (legendPos === 'left') {
                    grid.left = '15%';
                } else if (legendPos === 'right') {
                    grid.right = '15%';
                }
            }
            return grid;
        }
    }

    global.AUD = global.AUD || {};
    global.AUD.EChartsComponent = EChartsComponent;

})(window);
