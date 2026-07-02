import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
import { DataGridRow } from "@AUD_CLIENT/control/grids/DataGridRow";
import { DataGridColumn } from "@AUD_CLIENT/control/grids/DataGridColumn";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { DataTable } from "@AUD_CLIENT/data/DataTable";
import { DataColumn } from "@AUD_CLIENT/data/DataColumn";

(function (global: any) {
    'use strict';

    class CandlestickComponent implements IComponentBridge {
        private container: HTMLDivElement | null = null;
        private chart: any = null;
        private config: any = {};
        private grid: DataGrid | null = null;
        private lastDataSet: DataSet | null = null;

        OnItemClick: ((args: { date: string; open: number; close: number; high: number; low: number }) => void) | null = null;

        Create(container: HTMLDivElement, config: any): void {
            this.container = container;
            this.config = config || {};
            var theme: string = this.config.Theme || 'default';
            this.chart = echarts.init(container, theme === 'default' ? null : theme);

            var _this = this;
            this.chart.on('click', function (params: any) {
                if (_this.OnItemClick && params.data) {
                    var d = params.data;
                    _this.OnItemClick({ date: params.name, open: d[0], close: d[1], low: d[2], high: d[3] });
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

        // ── private ──

        private _loadFromGrid(): void {
            if (!this.grid || !this.chart) return;
            var rowCount: number = this.grid.GetRowCount();
            if (rowCount === 0) return;

            var dateField: string = this.config.DateField || 'DATE';
            var openField: string = this.config.OpenField || 'OPEN';
            var closeField: string = this.config.CloseField || 'CLOSE';
            var highField: string = this.config.HighField || 'HIGH';
            var lowField: string = this.config.LowField || 'LOW';

            var dates: string[] = [];
            var data: number[][] = [];
            for (var r = 0; r < rowCount; r++) {
                var row: DataGridRow = this.grid.GetRow(r);
                dates.push(String(row.GetValue(dateField) || ''));
                data.push([
                    Number(row.GetValue(openField)) || 0,
                    Number(row.GetValue(closeField)) || 0,
                    Number(row.GetValue(lowField)) || 0,
                    Number(row.GetValue(highField)) || 0
                ]);
            }
            this._render(dates, data);
        }

        private _loadFromDataTable(dt: DataTable): void {
            if (!dt || !this.chart) return;
            var rowCount: number = dt.GetRowCount();
            if (rowCount === 0) return;

            var dateField: string = this.config.DateField || 'DATE';
            var openField: string = this.config.OpenField || 'OPEN';
            var closeField: string = this.config.CloseField || 'CLOSE';
            var highField: string = this.config.HighField || 'HIGH';
            var lowField: string = this.config.LowField || 'LOW';

            var dates: string[] = [];
            var data: number[][] = [];
            for (var r = 0; r < rowCount; r++) {
                dates.push(String(dt.getData(r, dateField) || ''));
                data.push([
                    Number(dt.getData(r, openField)) || 0,
                    Number(dt.getData(r, closeField)) || 0,
                    Number(dt.getData(r, lowField)) || 0,
                    Number(dt.getData(r, highField)) || 0
                ]);
            }
            this._render(dates, data);
        }

        private _render(dates: string[], data: number[][]): void {
            if (!this.chart) return;

            var upColor: string = this.config.UpColor || '#e74c3c';
            var downColor: string = this.config.DownColor || '#2196f3';

            var option: any = {
                tooltip: {
                    show: this.config.ShowTooltip !== false,
                    trigger: 'axis',
                    axisPointer: { type: 'cross' }
                },
                legend: { show: false },
                grid: { left: '10%', right: '5%', top: 60, bottom: this.config.EnableDataZoom ? 80 : 40, containLabel: true },
                xAxis: {
                    type: 'category',
                    data: dates,
                    axisLine: { onZero: false },
                    axisLabel: { rotate: this.config.LabelRotate || 0 }
                },
                yAxis: {
                    type: 'value',
                    scale: true,
                    name: this.config.ValueAxisName || '',
                    splitArea: { show: true }
                },
                series: [{
                    type: 'candlestick',
                    data: data,
                    itemStyle: {
                        color: upColor,
                        color0: downColor,
                        borderColor: upColor,
                        borderColor0: downColor
                    }
                }],
                animationDuration: this.config.AnimationDuration || 800
            };

            if (this.config.ShowMA) {
                var ma5 = this._calcMA(data, 5);
                var ma10 = this._calcMA(data, 10);
                option.legend = { show: true, bottom: 0 };
                option.series.push({ name: 'MA5', type: 'line', data: ma5, smooth: true, lineStyle: { width: 1, opacity: 0.7 }, symbol: 'none' });
                option.series.push({ name: 'MA10', type: 'line', data: ma10, smooth: true, lineStyle: { width: 1, opacity: 0.7 }, symbol: 'none' });
            }

            if (this.config.EnableDataZoom) {
                option.dataZoom = [
                    { type: 'inside', start: 0, end: 100 },
                    { type: 'slider', start: 0, end: 100, bottom: 10 }
                ];
            }

            if (this.config.ShowToolbox) {
                option.toolbox = { show: true, feature: { saveAsImage: { show: true }, restore: { show: true } } };
            }

            this.chart.setOption(option, true);
        }

        /** 이동평균 계산 */
        private _calcMA(data: number[][], period: number): (number | string)[] {
            var result: (number | string)[] = [];
            for (var i = 0; i < data.length; i++) {
                if (i < period - 1) {
                    result.push('-');
                } else {
                    var sum = 0;
                    for (var j = 0; j < period; j++) {
                        sum += data[i - j][1]; // close price
                    }
                    result.push(Math.round(sum / period * 100) / 100);
                }
            }
            return result;
        }
    }

    global.AUD = global.AUD || {};
    global.AUD.CandlestickComponent = CandlestickComponent;
})(window);
