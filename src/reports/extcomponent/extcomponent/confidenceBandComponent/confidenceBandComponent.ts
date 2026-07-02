import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
import { DataGridRow } from "@AUD_CLIENT/control/grids/DataGridRow";
import { DataGridColumn } from "@AUD_CLIENT/control/grids/DataGridColumn";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { DataTable } from "@AUD_CLIENT/data/DataTable";
import { DataColumn } from "@AUD_CLIENT/data/DataColumn";

(function (global: any) {
    'use strict';
    /** Confidence Band: DATE, VALUE, UPPER, LOWER → 실선 + 신뢰 구간 밴드 */
    class ConfidenceBandComponent implements IComponentBridge {
        private container: HTMLDivElement | null = null;
        private chart: any = null;
        private config: any = {};
        private grid: DataGrid | null = null;
        private lastDataSet: DataSet | null = null;

        Create(container: HTMLDivElement, config: any): void {
            this.container = container; this.config = config || {};
            var theme = this.config.Theme || 'default';
            this.chart = echarts.init(container, theme === 'default' ? null : theme);
        }
        Resize(w: number, h: number): void { if (this.chart) this.chart.resize({ width: w, height: h }); }
        Dispose(): void { if (this.chart) { this.chart.dispose(); this.chart = null; } this.container = null; this.grid = null; this.lastDataSet = null; }
        GetValue(): string[] { return []; } SetValue(v: string[]): void { }
        Serialize(t: any): void { } Deserialize(s: any): void { }
        setGrid(grid: DataGrid): void {
            this.grid = grid; var _this = this;
            grid.OnDataChanged = function (s, a) { if (_this.grid && s.Name === _this.grid.Name) _this._load(); };
            if (grid.GetRowCount() > 0) this._load();
        }
        setConfig(o: any): void { if (o) for (var k in o) { if (o.hasOwnProperty(k)) this.config[k] = o[k]; } }
        getConfig(): any { return this.config; }
        Update(): void { if (this.grid && this.grid.GetRowCount() > 0) this._load(); else if (this.lastDataSet && this.lastDataSet.GetTableCount() > 0) this._loadDT(this.lastDataSet.GetTable(0)); }
        ApplyDataSource(ds: DataSet): void { if (!ds || !this.chart || ds.GetTableCount() === 0) return; this.lastDataSet = ds; this._loadDT(ds.GetTable(0)); }
        exportImage(): string { return this.chart ? this.chart.getDataURL({ type: 'png', backgroundColor: '#fff' }) : ''; }
        getEChartsInstance(): any { return this.chart; }

        private _load(): void {
            if (!this.grid || !this.chart) return;
            var rc = this.grid.GetRowCount(); if (rc === 0) return;
            var dateF = this.config.DateField || 'DATE';
            var valueF = this.config.ValueField || 'VALUE';
            var upperF = this.config.UpperField || 'UPPER';
            var lowerF = this.config.LowerField || 'LOWER';
            var dates: string[] = []; var values: number[] = []; var lowers: number[] = []; var diffs: number[] = [];
            for (var r = 0; r < rc; r++) {
                var row = this.grid.GetRow(r);
                dates.push(String(row.GetValue(dateF) || ''));
                values.push(Number(row.GetValue(valueF)) || 0);
                var lo = Number(row.GetValue(lowerF)) || 0;
                var up = Number(row.GetValue(upperF)) || 0;
                lowers.push(lo); diffs.push(up - lo);
            }
            this._render(dates, values, lowers, diffs);
        }
        private _loadDT(dt: DataTable): void {
            if (!dt || !this.chart) return;
            var rc = dt.GetRowCount(); if (rc === 0) return;
            var dateF = this.config.DateField || 'DATE';
            var valueF = this.config.ValueField || 'VALUE';
            var upperF = this.config.UpperField || 'UPPER';
            var lowerF = this.config.LowerField || 'LOWER';
            var dates: string[] = []; var values: number[] = []; var lowers: number[] = []; var diffs: number[] = [];
            for (var r = 0; r < rc; r++) {
                dates.push(String(dt.getData(r, dateF) || ''));
                values.push(Number(dt.getData(r, valueF)) || 0);
                var lo = Number(dt.getData(r, lowerF)) || 0;
                var up = Number(dt.getData(r, upperF)) || 0;
                lowers.push(lo); diffs.push(up - lo);
            }
            this._render(dates, values, lowers, diffs);
        }
        private _render(dates: string[], values: number[], lowers: number[], diffs: number[]): void {
            if (!this.chart) return;
            var lineColor = this.config.LineColor || '#333333';
            var bandColor = this.config.BandColor || 'rgba(0,0,0,0.08)';
            var option: any = {
                tooltip: { show: this.config.ShowTooltip !== false, trigger: 'axis' },
                legend: { show: false },
                grid: { left: '8%', right: '4%', top: 40, bottom: 30, containLabel: true },
                xAxis: { type: 'category', data: dates, boundaryGap: false },
                yAxis: { type: 'value', scale: true },
                series: [
                    { name: 'Lower', type: 'line', data: lowers, lineStyle: { opacity: 0 }, areaStyle: { color: 'transparent' }, stack: 'band', symbol: 'none' },
                    { name: 'Band', type: 'line', data: diffs, lineStyle: { opacity: 0 }, areaStyle: { color: bandColor }, stack: 'band', symbol: 'none' },
                    { name: this.config.ValueLabel || 'Value', type: 'line', data: values, lineStyle: { color: lineColor, width: 2 }, itemStyle: { color: lineColor }, symbol: this.config.ShowSymbol ? 'circle' : 'none', symbolSize: 4, smooth: this.config.Smooth === true, z: 10 }
                ],
                animationDuration: this.config.AnimationDuration || 800
            };
            if (this.config.EnableDataZoom) { option.dataZoom = [{ type: 'inside' }, { type: 'slider', bottom: 5 }]; option.grid.bottom = 50; }
            if (this.config.ShowToolbox) option.toolbox = { show: true, feature: { saveAsImage: {}, restore: {} } };
            this.chart.setOption(option, true);
        }
    }
    global.AUD = global.AUD || {};
    global.AUD.ConfidenceBandComponent = ConfidenceBandComponent;
})(window);
