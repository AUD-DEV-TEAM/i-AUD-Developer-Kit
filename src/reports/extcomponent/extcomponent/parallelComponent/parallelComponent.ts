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

    class ParallelComponent implements IComponentBridge {
        private container: HTMLDivElement | null = null;
        private chart: any = null;
        private config: any = {};
        private grid: DataGrid | null = null;
        private lastDataSet: DataSet | null = null;

        OnItemClick: ((args: { dataIndex: number }) => void) | null = null;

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

            var fields: DataGridColumn[] = this.grid.GetFields();
            var labelField: string = '';
            var numFields: string[] = [];
            for (var i = 0; i < fields.length; i++) {
                var field: DataGridColumn = fields[i];
                var name: string = field.Name as string;
                var isNum: boolean = field.DataType === 0;
                if (!labelField && !isNum) {
                    labelField = name;
                } else if (isNum) {
                    numFields.push(name);
                }
            }

            var labels: string[] = [];
            var seriesData: number[][] = [];
            for (var r = 0; r < rowCount; r++) {
                var row: DataGridRow = this.grid.GetRow(r);
                labels.push(labelField ? String(row.GetValue(labelField) || '') : String(r));
                var vals: number[] = [];
                for (var s = 0; s < numFields.length; s++) {
                    vals.push(Number(row.GetValue(numFields[s])) || 0);
                }
                seriesData.push(vals);
            }
            this._render(numFields, labels, seriesData);
        }

        private _loadFromDataTable(dt: DataTable): void {
            if (!dt || !this.chart) return;
            var rowCount: number = dt.GetRowCount();
            if (rowCount === 0) return;

            var colNames: string[] = dt.GetColumnNames();
            var labelField: string = '';
            var numFields: string[] = [];
            for (var i = 0; i < colNames.length; i++) {
                var col: DataColumn = dt.GetColumn(colNames[i]);
                var isNum: boolean = col.DataType === 0;
                if (!labelField && !isNum) {
                    labelField = colNames[i];
                } else if (isNum) {
                    numFields.push(colNames[i]);
                }
            }

            var labels: string[] = [];
            var seriesData: number[][] = [];
            for (var r = 0; r < rowCount; r++) {
                labels.push(labelField ? String(dt.getData(r, labelField) || '') : String(r));
                var vals: number[] = [];
                for (var s = 0; s < numFields.length; s++) {
                    vals.push(Number(dt.getData(r, numFields[s])) || 0);
                }
                seriesData.push(vals);
            }
            this._render(numFields, labels, seriesData);
        }

        private _render(dimNames: string[], labels: string[], data: number[][]): void {
            if (!this.chart) return;

            var parallelAxis: any[] = [];
            for (var i = 0; i < dimNames.length; i++) {
                parallelAxis.push({ dim: i, name: dimNames[i] });
            }

            var lineOpacity: number = this.config.LineOpacity != null ? this.config.LineOpacity : 0.4;
            var lineWidth: number = this.config.LineWidth != null ? this.config.LineWidth : 1.5;
            var smooth: boolean = this.config.Smooth === true;

            var series: any[] = [];
            for (var r = 0; r < data.length; r++) {
                series.push({
                    name: labels[r],
                    type: 'parallel',
                    data: [data[r]],
                    lineStyle: { width: lineWidth, opacity: lineOpacity },
                    smooth: smooth
                });
            }

            var option: any = {
                tooltip: { show: false },
                legend: {
                    show: this.config.ShowLegend !== false,
                    bottom: 0,
                    left: 'center',
                    type: 'scroll'
                },
                parallelAxis: parallelAxis,
                parallel: {
                    left: '5%',
                    right: '13%',
                    top: 50,
                    bottom: this.config.ShowLegend !== false ? 50 : 30
                },
                series: series,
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
    global.AUD.ParallelComponent = ParallelComponent;
})(window);
