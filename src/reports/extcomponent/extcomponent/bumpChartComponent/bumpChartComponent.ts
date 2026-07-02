import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
import { DataGridRow } from "@AUD_CLIENT/control/grids/DataGridRow";
import { DataGridColumn } from "@AUD_CLIENT/control/grids/DataGridColumn";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { DataTable } from "@AUD_CLIENT/data/DataTable";
import { DataColumn } from "@AUD_CLIENT/data/DataColumn";

(function (global: any) {
    'use strict';
    /** Bump Chart: TIME, ITEM, RANK 컬럼 → 항목별 순위 변동 시각화 */
    class BumpChartComponent implements IComponentBridge {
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
            var timeF = this.config.TimeField || 'TIME';
            var itemF = this.config.ItemField || 'ITEM';
            var rankF = this.config.RankField || 'RANK';
            var raw: Array<{ time: string; item: string; rank: number }> = [];
            for (var r = 0; r < rc; r++) {
                var row = this.grid.GetRow(r);
                raw.push({ time: String(row.GetValue(timeF) || ''), item: String(row.GetValue(itemF) || ''), rank: Number(row.GetValue(rankF)) || 0 });
            }
            this._render(raw);
        }
        private _loadDT(dt: DataTable): void {
            if (!dt || !this.chart) return;
            var rc = dt.GetRowCount(); if (rc === 0) return;
            var timeF = this.config.TimeField || 'TIME';
            var itemF = this.config.ItemField || 'ITEM';
            var rankF = this.config.RankField || 'RANK';
            var raw: Array<{ time: string; item: string; rank: number }> = [];
            for (var r = 0; r < rc; r++) {
                raw.push({ time: String(dt.getData(r, timeF) || ''), item: String(dt.getData(r, itemF) || ''), rank: Number(dt.getData(r, rankF)) || 0 });
            }
            this._render(raw);
        }
        private _render(raw: Array<{ time: string; item: string; rank: number }>): void {
            if (!this.chart) return;
            // 시간축, 항목 추출
            var timeSet: Record<string, boolean> = {}; var timeOrder: string[] = [];
            var itemSet: Record<string, boolean> = {}; var itemOrder: string[] = [];
            var dataMap: Record<string, Record<string, number>> = {};
            var maxRank = 0;
            for (var i = 0; i < raw.length; i++) {
                var d = raw[i];
                if (!timeSet[d.time]) { timeSet[d.time] = true; timeOrder.push(d.time); }
                if (!itemSet[d.item]) { itemSet[d.item] = true; itemOrder.push(d.item); dataMap[d.item] = {}; }
                dataMap[d.item][d.time] = d.rank;
                if (d.rank > maxRank) maxRank = d.rank;
            }
            var symbolSize = this.config.SymbolSize || 12;
            var lineWidth = this.config.LineWidth || 3;
            var series: any[] = [];
            for (var it = 0; it < itemOrder.length; it++) {
                var item = itemOrder[it];
                var vals: (number | null)[] = [];
                for (var ti = 0; ti < timeOrder.length; ti++) {
                    var v = dataMap[item][timeOrder[ti]];
                    vals.push(v != null ? v : null);
                }
                series.push({
                    name: item, type: 'line', data: vals, smooth: this.config.Smooth !== false ? 0.3 : false,
                    symbolSize: symbolSize, lineStyle: { width: lineWidth },
                    endLabel: { show: this.config.ShowEndLabel !== false, formatter: '{a}', fontSize: 11 }
                });
            }
            var option: any = {
                tooltip: { show: this.config.ShowTooltip !== false, trigger: 'axis' },
                legend: { show: this.config.ShowLegend !== false, bottom: 0, type: 'scroll' },
                grid: { left: '5%', right: this.config.ShowEndLabel !== false ? '12%' : '5%', top: 40, bottom: this.config.ShowLegend !== false ? 50 : 30, containLabel: true },
                xAxis: { type: 'category', data: timeOrder, boundaryGap: false },
                yAxis: { type: 'value', inverse: true, min: 1, max: maxRank, interval: 1, axisLabel: { formatter: '#{value}' } },
                series: series,
                animationDuration: this.config.AnimationDuration || 1500
            };
            if (this.config.ShowToolbox) option.toolbox = { show: true, feature: { saveAsImage: {}, restore: {} } };
            this.chart.setOption(option, true);
        }
    }
    global.AUD = global.AUD || {};
    global.AUD.BumpChartComponent = BumpChartComponent;
})(window);
