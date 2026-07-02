import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
import { DataGridRow } from "@AUD_CLIENT/control/grids/DataGridRow";
import { DataGridColumn } from "@AUD_CLIENT/control/grids/DataGridColumn";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { DataTable } from "@AUD_CLIENT/data/DataTable";
import { DataColumn } from "@AUD_CLIENT/data/DataColumn";

(function (global: any) {
    'use strict';

    var COLOR_RANGES: Record<string, string[]> = {
        'green':  ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'],
        'blue':   ['#ebedf0', '#9ecae1', '#4292c6', '#2171b5', '#084594'],
        'red':    ['#ebedf0', '#fcae91', '#fb6a4a', '#de2d26', '#a50f15'],
        'purple': ['#ebedf0', '#b4a7d6', '#8e7cc3', '#674ea7', '#351c75'],
        'orange': ['#ebedf0', '#fdbe85', '#fd8d3c', '#e6550d', '#a63603']
    };

    class CalendarHeatmapComponent implements IComponentBridge {
        private container: HTMLDivElement | null = null;
        private chart: any = null;
        private config: any = {};
        private grid: DataGrid | null = null;
        private lastDataSet: DataSet | null = null;

        OnItemClick: ((args: { date: string; value: number }) => void) | null = null;

        Create(container: HTMLDivElement, config: any): void {
            this.container = container;
            this.config = config || {};
            var theme: string = this.config.Theme || 'default';
            this.chart = echarts.init(container, theme === 'default' ? null : theme);

            var _this = this;
            this.chart.on('click', function (params: any) {
                if (_this.OnItemClick && params.data) {
                    _this.OnItemClick({ date: params.data[0], value: params.data[1] });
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
            if (grid.GetRowCount() > 0) this._loadFromGrid();
        }

        setConfig(overrides: any): void {
            if (!overrides) return;
            for (var key in overrides) {
                if (overrides.hasOwnProperty(key)) this.config[key] = overrides[key];
            }
        }
        getConfig(): any { return this.config; }

        Update(): void {
            if (this.grid && this.grid.GetRowCount() > 0) this._loadFromGrid();
            else if (this.lastDataSet && this.lastDataSet.GetTableCount() > 0) this._loadFromDataTable(this.lastDataSet.GetTable(0));
        }

        ApplyDataSource(ds: DataSet): void {
            if (!ds || !this.chart || ds.GetTableCount() === 0) return;
            this.lastDataSet = ds;
            this._loadFromDataTable(ds.GetTable(0));
        }

        exportImage(): string {
            if (!this.chart) return '';
            return this.chart.getDataURL({ type: 'png', backgroundColor: '#fff' });
        }

        getEChartsInstance(): any { return this.chart; }

        private _loadFromGrid(): void {
            if (!this.grid || !this.chart) return;
            var rowCount: number = this.grid.GetRowCount();
            if (rowCount === 0) return;

            var dateField: string = this.config.DateField || 'DATE';
            var valueField: string = this.config.ValueField || 'VALUE';

            var data: Array<[string, number]> = [];
            for (var r = 0; r < rowCount; r++) {
                var row: DataGridRow = this.grid.GetRow(r);
                data.push([String(row.GetValue(dateField) || ''), Number(row.GetValue(valueField)) || 0]);
            }
            this._render(data);
        }

        private _loadFromDataTable(dt: DataTable): void {
            if (!dt || !this.chart) return;
            var rowCount: number = dt.GetRowCount();
            if (rowCount === 0) return;

            var dateField: string = this.config.DateField || 'DATE';
            var valueField: string = this.config.ValueField || 'VALUE';

            var data: Array<[string, number]> = [];
            for (var r = 0; r < rowCount; r++) {
                data.push([String(dt.getData(r, dateField) || ''), Number(dt.getData(r, valueField)) || 0]);
            }
            this._render(data);
        }

        private _render(data: Array<[string, number]>): void {
            if (!this.chart || data.length === 0) return;

            // 연도 추출
            var yearSet: Record<string, boolean> = {};
            var maxVal = 0;
            for (var i = 0; i < data.length; i++) {
                var year = data[i][0].substring(0, 4);
                yearSet[year] = true;
                if (data[i][1] > maxVal) maxVal = data[i][1];
            }
            var years: string[] = [];
            for (var y in yearSet) { if (yearSet.hasOwnProperty(y)) years.push(y); }
            years.sort(function(a, b) { return a.localeCompare(b); });

            var colorScheme: string = this.config.ColorScheme || 'green';
            var colors: string[] = COLOR_RANGES[colorScheme] || COLOR_RANGES['green'];
            var cellSize: number = this.config.CellSize || 13;
            var orient: string = this.config.Orientation || 'horizontal';

            var calendar: any[] = [];
            var series: any[] = [];
            var calHeight = orient === 'horizontal' ? cellSize * 7 + 40 : 'auto';
            var totalHeight = years.length * (orient === 'horizontal' ? (cellSize * 7 + 80) : 300);

            for (var yi = 0; yi < years.length; yi++) {
                calendar.push({
                    top: orient === 'horizontal' ? yi * (cellSize * 7 + 80) + 50 : undefined,
                    left: orient === 'horizontal' ? 80 : yi * 200 + 80,
                    range: years[yi],
                    cellSize: cellSize,
                    orient: orient,
                    itemStyle: { borderWidth: 0.5, borderColor: '#e0e0e0' },
                    splitLine: { lineStyle: { color: '#bdbdbd', width: 1 } },
                    yearLabel: { show: true, fontSize: 14 },
                    dayLabel: { show: true, nameMap: this.config.DayLabelLang === 'en' ? 'en' : ['일', '월', '화', '수', '목', '금', '토'] },
                    monthLabel: { show: true }
                });
                series.push({
                    type: 'heatmap',
                    coordinateSystem: 'calendar',
                    calendarIndex: yi,
                    data: data.filter(function (d) { return d[0].substring(0, 4) === years[yi]; })
                });
            }

            var option: any = {
                tooltip: {
                    show: this.config.ShowTooltip !== false,
                    position: 'top',
                    formatter: function (p: any) {
                        return p.data[0] + ': ' + p.data[1];
                    }
                },
                visualMap: {
                    min: 0,
                    max: maxVal || 100,
                    show: this.config.ShowVisualMap !== false,
                    orient: 'horizontal',
                    left: 'center',
                    bottom: 0,
                    inRange: { color: colors },
                    type: 'piecewise',
                    splitNumber: colors.length
                },
                calendar: calendar,
                series: series,
                animationDuration: this.config.AnimationDuration || 800
            };

            if (this.config.ShowToolbox) {
                option.toolbox = { show: true, feature: { saveAsImage: { show: true }, restore: { show: true } } };
            }

            this.chart.setOption(option, true);
        }
    }

    global.AUD = global.AUD || {};
    global.AUD.CalendarHeatmapComponent = CalendarHeatmapComponent;
})(window);
