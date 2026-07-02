import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
import { DataGridRow } from "@AUD_CLIENT/control/grids/DataGridRow";
import { DataGridColumn } from "@AUD_CLIENT/control/grids/DataGridColumn";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { DataTable } from "@AUD_CLIENT/data/DataTable";
import { DataColumn } from "@AUD_CLIENT/data/DataColumn";

(function (global: any) {
    'use strict';

    var PALETTES: Record<string, string[] | null> = {
        'default': null,
        'pastel':     ['#f3a683','#f7d794','#778beb','#786fa6','#e77f67','#cf6a87','#63cdda','#ea8685'],
        'vivid':      ['#e74c3c','#3498db','#2ecc71','#f39c12','#9b59b6','#1abc9c','#e67e22','#34495e'],
        'cool':       ['#0d47a1','#1565c0','#1976d2','#1e88e5','#42a5f5','#64b5f6','#26c6da','#00acc1']
    };

    class ThemeRiverComponent implements IComponentBridge {
        private container: HTMLDivElement | null = null;
        private chart: any = null;
        private config: any = {};
        private grid: DataGrid | null = null;
        private lastDataSet: DataSet | null = null;

        Create(container: HTMLDivElement, config: any): void {
            this.container = container;
            this.config = config || {};
            var theme: string = this.config.Theme || 'default';
            this.chart = echarts.init(container, theme === 'default' ? null : theme);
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
            var catField: string = this.config.CategoryField || 'CATEGORY';
            var valueField: string = this.config.ValueField || 'VALUE';

            var data: Array<[string, number, string]> = [];
            var legendSet: Record<string, boolean> = {};
            for (var r = 0; r < rowCount; r++) {
                var row: DataGridRow = this.grid.GetRow(r);
                var date: string = String(row.GetValue(dateField) || '');
                var cat: string = String(row.GetValue(catField) || '');
                var val: number = Number(row.GetValue(valueField)) || 0;
                data.push([date, val, cat]);
                legendSet[cat] = true;
            }
            var legends: string[] = [];
            for (var k in legendSet) { if (legendSet.hasOwnProperty(k)) legends.push(k); }
            this._render(data, legends);
        }

        private _loadFromDataTable(dt: DataTable): void {
            if (!dt || !this.chart) return;
            var rowCount: number = dt.GetRowCount();
            if (rowCount === 0) return;

            var dateField: string = this.config.DateField || 'DATE';
            var catField: string = this.config.CategoryField || 'CATEGORY';
            var valueField: string = this.config.ValueField || 'VALUE';

            var data: Array<[string, number, string]> = [];
            var legendSet: Record<string, boolean> = {};
            for (var r = 0; r < rowCount; r++) {
                var date: string = String(dt.getData(r, dateField) || '');
                var cat: string = String(dt.getData(r, catField) || '');
                var val: number = Number(dt.getData(r, valueField)) || 0;
                data.push([date, val, cat]);
                legendSet[cat] = true;
            }
            var legends: string[] = [];
            for (var k in legendSet) { if (legendSet.hasOwnProperty(k)) legends.push(k); }
            this._render(data, legends);
        }

        private _render(data: Array<[string, number, string]>, legends: string[]): void {
            if (!this.chart) return;

            var option: any = {
                tooltip: {
                    show: this.config.ShowTooltip !== false,
                    trigger: 'axis',
                    axisPointer: { type: 'line', lineStyle: { color: 'rgba(0,0,0,0.2)', width: 1, type: 'solid' } }
                },
                legend: {
                    show: this.config.ShowLegend !== false,
                    bottom: 0,
                    data: legends,
                    type: 'scroll'
                },
                singleAxis: {
                    type: 'time',
                    top: 50,
                    bottom: this.config.ShowLegend !== false ? 50 : 30,
                    left: '5%',
                    right: '5%'
                },
                series: [{
                    type: 'themeRiver',
                    data: data,
                    label: { show: this.config.ShowLabel === true },
                    emphasis: { itemStyle: { shadowBlur: 20, shadowColor: 'rgba(0,0,0,0.3)' } }
                }],
                animationDuration: this.config.AnimationDuration || 800
            };

            var palette: string[] | null | undefined = PALETTES[this.config.ColorPalette];
            if (palette) option.color = palette;

            if (this.config.ShowToolbox) {
                option.toolbox = { show: true, feature: { saveAsImage: { show: true }, restore: { show: true } } };
            }

            this.chart.setOption(option, true);
        }
    }

    global.AUD = global.AUD || {};
    global.AUD.ThemeRiverComponent = ThemeRiverComponent;
})(window);
