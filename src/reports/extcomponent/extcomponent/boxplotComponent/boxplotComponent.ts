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
        'pastel':     ['#f3a683','#f7d794','#778beb','#786fa6','#e77f67','#cf6a87','#63cdda','#ea8685','#596275','#574b90'],
        'vivid':      ['#e74c3c','#3498db','#2ecc71','#f39c12','#9b59b6','#1abc9c','#e67e22','#34495e','#e91e63','#00bcd4'],
        'monochrome': ['#212121','#424242','#616161','#757575','#9e9e9e','#bdbdbd','#e0e0e0','#eeeeee','#f5f5f5','#fafafa'],
        'warm':       ['#d32f2f','#f44336','#ff5722','#ff9800','#ffc107','#ffeb3b','#ff7043','#e64a19','#bf360c','#f9a825'],
        'cool':       ['#0d47a1','#1565c0','#1976d2','#1e88e5','#42a5f5','#64b5f6','#26c6da','#00acc1','#00897b','#43a047']
    };

    /**
     * Boxplot 데이터 모드:
     * - 'raw': 카테고리 + 숫자 컬럼(들). 각 숫자 컬럼의 값을 카테고리별로 모아 통계 자동 계산
     * - 'precomputed': MIN, Q1, MEDIAN, Q3, MAX 컬럼이 이미 계산된 데이터
     */

    /** 5-number summary 계산 */
    function calcBoxplot(values: number[]): { min: number; q1: number; median: number; q3: number; max: number; outliers: number[] } {
        var sorted = values.slice().sort(function (a, b) { return a - b; });
        var n = sorted.length;
        if (n === 0) return { min: 0, q1: 0, median: 0, q3: 0, max: 0, outliers: [] };

        var median = calcMedian(sorted, 0, n - 1);
        var mid = Math.floor(n / 2);
        var q1 = calcMedian(sorted, 0, mid - 1);
        var q3 = calcMedian(sorted, n % 2 === 0 ? mid : mid + 1, n - 1);
        var iqr = q3 - q1;
        var lowerFence = q1 - 1.5 * iqr;
        var upperFence = q3 + 1.5 * iqr;

        var outliers: number[] = [];
        var whiskerMin = sorted[0];
        var whiskerMax = sorted[n - 1];
        for (var i = 0; i < n; i++) {
            if (sorted[i] < lowerFence || sorted[i] > upperFence) {
                outliers.push(sorted[i]);
            }
        }
        // whisker는 fence 안의 최솟값/최댓값
        for (var j = 0; j < n; j++) {
            if (sorted[j] >= lowerFence) { whiskerMin = sorted[j]; break; }
        }
        for (var k = n - 1; k >= 0; k--) {
            if (sorted[k] <= upperFence) { whiskerMax = sorted[k]; break; }
        }

        return { min: whiskerMin, q1: q1, median: median, q3: q3, max: whiskerMax, outliers: outliers };
    }

    function calcMedian(arr: number[], lo: number, hi: number): number {
        if (lo > hi) return 0;
        var len = hi - lo + 1;
        var mid = Math.floor(len / 2);
        if (len % 2 === 0) {
            return (arr[lo + mid - 1] + arr[lo + mid]) / 2;
        }
        return arr[lo + mid];
    }

    class BoxplotComponent implements IComponentBridge {
        private container: HTMLDivElement | null = null;
        private chart: any = null;
        private config: any = {};
        private grid: DataGrid | null = null;
        private lastDataSet: DataSet | null = null;

        /** 커스텀 이벤트 */
        OnItemClick: ((args: { category: string; value: number }) => void) | null = null;

        Create(container: HTMLDivElement, config: any): void {
            this.container = container;
            this.config = config || {};
            var theme: string = this.config.Theme || 'default';
            this.chart = echarts.init(container, theme === 'default' ? null : theme);

            var _this = this;
            this.chart.on('click', function (params: any) {
                if (_this.OnItemClick && params.name) {
                    _this.OnItemClick({ category: params.name, value: params.value || 0 });
                }
            });
        }

        Resize(width: number, height: number): void {
            if (this.chart) this.chart.resize({ width: width, height: height });
        }

        Dispose(): void {
            if (this.chart) { this.chart.dispose(); this.chart = null; }
            this.container = null;
            this.grid = null;
            this.lastDataSet = null;
        }

        GetValue(): string[] { return []; }
        SetValue(values: string[]): void { }
        Serialize(target: any): void { }
        Deserialize(source: any): void { }

        setGrid(grid: DataGrid): void {
            this.grid = grid;
            var _this = this;
            grid.OnDataChanged = function (sender, args) {
                if (!_this.grid || sender.Name !== _this.grid.Name) return;
                _this._loadFromGrid();
            };
            if (grid.GetRowCount() > 0) {
                this._loadFromGrid();
            }
        }

        setConfig(overrides: any): void {
            if (!overrides) return;
            for (var key in overrides) {
                if (overrides.hasOwnProperty(key)) {
                    this.config[key] = overrides[key];
                }
            }
        }

        getConfig(): any { return this.config; }

        Update(): void {
            if (this.grid && this.grid.GetRowCount() > 0) {
                this._loadFromGrid();
            } else if (this.lastDataSet && this.lastDataSet.GetTableCount() > 0) {
                this._loadFromDataTable(this.lastDataSet.GetTable(0));
            }
        }

        ApplyDataSource(ds: DataSet): void {
            if (!ds || !this.chart) return;
            if (ds.GetTableCount() === 0) return;
            this.lastDataSet = ds;
            this._loadFromDataTable(ds.GetTable(0));
        }

        /** PNG data URL 내보내기 */
        exportImage(): string {
            if (!this.chart) return '';
            return this.chart.getDataURL({ type: 'png', backgroundColor: '#fff' });
        }

        /** ECharts 인스턴스 반환 */
        getEChartsInstance(): any { return this.chart; }

        // ── private ──

        private _loadFromGrid(): void {
            if (!this.grid || !this.chart) return;
            var rowCount: number = this.grid.GetRowCount();
            if (rowCount === 0) return;

            var fields: DataGridColumn[] = this.grid.GetFields();
            var catField: string = '';
            var numFields: string[] = [];
            for (var i = 0; i < fields.length; i++) {
                var field: DataGridColumn = fields[i];
                var name: string = field.Name as string;
                var isNum: boolean = field.DataType === 0;
                if (!catField && !isNum) {
                    catField = name;
                } else if (isNum) {
                    numFields.push(name);
                }
            }

            var mode: string = this.config.DataMode || 'raw';
            if (mode === 'precomputed') {
                this._loadPrecomputedFromGrid(catField, numFields, rowCount);
            } else {
                this._loadRawFromGrid(catField, numFields, rowCount);
            }
        }

        /** raw 모드: 카테고리별로 숫자값을 모아 통계 자동 계산 */
        private _loadRawFromGrid(catField: string, numFields: string[], rowCount: number): void {
            if (!this.grid) return;
            // 카테고리별 값 수집
            var categoryMap: Record<string, number[]> = {};
            var categoryOrder: string[] = [];
            for (var r = 0; r < rowCount; r++) {
                var row: DataGridRow = this.grid.GetRow(r);
                var cat: string = catField ? String(row.GetValue(catField) || '') : 'All';
                if (!categoryMap[cat]) {
                    categoryMap[cat] = [];
                    categoryOrder.push(cat);
                }
                for (var s = 0; s < numFields.length; s++) {
                    var v = row.GetValue(numFields[s]);
                    if (v != null && !isNaN(Number(v))) {
                        categoryMap[cat].push(Number(v));
                    }
                }
            }

            var categories: string[] = [];
            var boxData: number[][] = [];
            var outlierData: Array<[number, number]> = [];
            for (var ci = 0; ci < categoryOrder.length; ci++) {
                var catName: string = categoryOrder[ci];
                var stats = calcBoxplot(categoryMap[catName]);
                categories.push(catName);
                boxData.push([stats.min, stats.q1, stats.median, stats.q3, stats.max]);
                for (var oi = 0; oi < stats.outliers.length; oi++) {
                    outlierData.push([ci, stats.outliers[oi]]);
                }
            }

            this._render(categories, boxData, outlierData);
        }

        /** precomputed 모드: MIN, Q1, MEDIAN, Q3, MAX 컬럼 직접 사용 */
        private _loadPrecomputedFromGrid(catField: string, numFields: string[], rowCount: number): void {
            if (!this.grid) return;
            var minCol: string = this.config.MinField || 'MIN';
            var q1Col: string = this.config.Q1Field || 'Q1';
            var medianCol: string = this.config.MedianField || 'MEDIAN';
            var q3Col: string = this.config.Q3Field || 'Q3';
            var maxCol: string = this.config.MaxField || 'MAX';

            var categories: string[] = [];
            var boxData: number[][] = [];
            for (var r = 0; r < rowCount; r++) {
                var row: DataGridRow = this.grid.GetRow(r);
                categories.push(catField ? String(row.GetValue(catField) || '') : String(r));
                boxData.push([
                    Number(row.GetValue(minCol)) || 0,
                    Number(row.GetValue(q1Col)) || 0,
                    Number(row.GetValue(medianCol)) || 0,
                    Number(row.GetValue(q3Col)) || 0,
                    Number(row.GetValue(maxCol)) || 0
                ]);
            }

            this._render(categories, boxData, []);
        }

        private _loadFromDataTable(dt: DataTable): void {
            if (!dt || !this.chart) return;
            var rowCount: number = dt.GetRowCount();
            if (rowCount === 0) return;

            var colNames: string[] = dt.GetColumnNames();
            var catField: string = '';
            var numFields: string[] = [];
            for (var i = 0; i < colNames.length; i++) {
                var col: DataColumn = dt.GetColumn(colNames[i]);
                var isNum: boolean = col.DataType === 0;
                if (!catField && !isNum) {
                    catField = colNames[i];
                } else if (isNum) {
                    numFields.push(colNames[i]);
                }
            }

            var mode: string = this.config.DataMode || 'raw';
            if (mode === 'precomputed') {
                this._loadPrecomputedFromDT(dt, catField, rowCount);
            } else {
                this._loadRawFromDT(dt, catField, numFields, rowCount);
            }
        }

        private _loadRawFromDT(dt: DataTable, catField: string, numFields: string[], rowCount: number): void {
            var categoryMap: Record<string, number[]> = {};
            var categoryOrder: string[] = [];
            for (var r = 0; r < rowCount; r++) {
                var cat: string = catField ? String(dt.getData(r, catField) || '') : 'All';
                if (!categoryMap[cat]) {
                    categoryMap[cat] = [];
                    categoryOrder.push(cat);
                }
                for (var s = 0; s < numFields.length; s++) {
                    var v = dt.getData(r, numFields[s]);
                    if (v != null && !isNaN(Number(v))) {
                        categoryMap[cat].push(Number(v));
                    }
                }
            }

            var categories: string[] = [];
            var boxData: number[][] = [];
            var outlierData: Array<[number, number]> = [];
            for (var ci = 0; ci < categoryOrder.length; ci++) {
                var catName: string = categoryOrder[ci];
                var stats = calcBoxplot(categoryMap[catName]);
                categories.push(catName);
                boxData.push([stats.min, stats.q1, stats.median, stats.q3, stats.max]);
                for (var oi = 0; oi < stats.outliers.length; oi++) {
                    outlierData.push([ci, stats.outliers[oi]]);
                }
            }

            this._render(categories, boxData, outlierData);
        }

        private _loadPrecomputedFromDT(dt: DataTable, catField: string, rowCount: number): void {
            var minCol: string = this.config.MinField || 'MIN';
            var q1Col: string = this.config.Q1Field || 'Q1';
            var medianCol: string = this.config.MedianField || 'MEDIAN';
            var q3Col: string = this.config.Q3Field || 'Q3';
            var maxCol: string = this.config.MaxField || 'MAX';

            var categories: string[] = [];
            var boxData: number[][] = [];
            for (var r = 0; r < rowCount; r++) {
                categories.push(catField ? String(dt.getData(r, catField) || '') : String(r));
                boxData.push([
                    Number(dt.getData(r, minCol)) || 0,
                    Number(dt.getData(r, q1Col)) || 0,
                    Number(dt.getData(r, medianCol)) || 0,
                    Number(dt.getData(r, q3Col)) || 0,
                    Number(dt.getData(r, maxCol)) || 0
                ]);
            }

            this._render(categories, boxData, []);
        }

        /** ECharts boxplot 옵션 조립 및 렌더링 */
        private _render(categories: string[], boxData: number[][], outlierData: Array<[number, number]>): void {
            if (!this.chart) return;

            var isHorizontal: boolean = this.config.Orientation === 'horizontal';
            var showLegend: boolean = this.config.ShowLegend !== false;
            var legendPos: string = this.config.LegendPosition || 'bottom';

            // legend 설정
            var legend: any = { show: showLegend };
            if (showLegend) {
                if (legendPos === 'top') { legend.top = 30; legend.left = 'center'; }
                else if (legendPos === 'bottom') { legend.bottom = 0; legend.left = 'center'; }
                else if (legendPos === 'left') { legend.left = 0; legend.top = 'middle'; legend.orient = 'vertical'; }
                else if (legendPos === 'right') { legend.right = 0; legend.top = 'middle'; legend.orient = 'vertical'; }
            }

            // grid 여백
            var grid: any = { left: '10%', right: '10%', top: 60, bottom: '15%', containLabel: true };
            if (showLegend) {
                if (legendPos === 'top') grid.top = 80;
                else if (legendPos === 'bottom') grid.bottom = 50;
            }

            var categoryAxis: any = { type: 'category', data: categories, boundaryGap: true, axisLabel: { interval: 0 } };
            var valueAxis: any = { type: 'value', name: this.config.ValueAxisName || '' };

            var series: any[] = [
                {
                    name: 'Boxplot',
                    type: 'boxplot',
                    data: boxData,
                    itemStyle: {
                        borderWidth: this.config.BorderWidth != null ? this.config.BorderWidth : 1.5
                    }
                }
            ];

            if (outlierData.length > 0 && this.config.ShowOutliers !== false) {
                series.push({
                    name: 'Outlier',
                    type: 'scatter',
                    data: outlierData,
                    itemStyle: { color: this.config.OutlierColor || '#e74c3c' },
                    symbolSize: this.config.OutlierSize || 6
                });
            }

            var option: any = {
                tooltip: {
                    show: this.config.ShowTooltip !== false,
                    trigger: 'item',
                    axisPointer: { type: 'shadow' }
                },
                legend: legend,
                grid: grid,
                xAxis: isHorizontal ? valueAxis : categoryAxis,
                yAxis: isHorizontal ? categoryAxis : valueAxis,
                series: series,
                animationDuration: this.config.AnimationDuration || 800
            };

            var palette: string[] | null | undefined = PALETTES[this.config.ColorPalette];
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

            this.chart.setOption(option, true);
        }
    }

    global.AUD = global.AUD || {};
    global.AUD.BoxplotComponent = BoxplotComponent;

})(window);
