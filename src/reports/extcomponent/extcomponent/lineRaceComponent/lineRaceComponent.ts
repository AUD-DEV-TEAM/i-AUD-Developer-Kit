import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
import { DataGridRow } from "@AUD_CLIENT/control/grids/DataGridRow";
import { DataGridColumn } from "@AUD_CLIENT/control/grids/DataGridColumn";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { DataTable } from "@AUD_CLIENT/data/DataTable";
import { DataColumn } from "@AUD_CLIENT/data/DataColumn";

(function (global: any) {
    'use strict';
    /** Line Race: 시간축 + 다중 숫자 컬럼 → 선 끝 라벨 + 레이스 애니메이션 */
    class LineRaceComponent implements IComponentBridge {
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
            var fields = this.grid.GetFields();
            var catField = ''; var numFields: string[] = [];
            for (var i = 0; i < fields.length; i++) { var f = fields[i]; if (!catField && f.DataType !== 0) catField = f.Name as string; else if (f.DataType === 0) numFields.push(f.Name as string); }
            var cats: string[] = []; var allData: Record<string, number[]> = {};
            for (var s = 0; s < numFields.length; s++) allData[numFields[s]] = [];
            for (var r = 0; r < rc; r++) {
                var row = this.grid.GetRow(r);
                cats.push(catField ? String(row.GetValue(catField) || '') : String(r));
                for (var s2 = 0; s2 < numFields.length; s2++) allData[numFields[s2]].push(Number(row.GetValue(numFields[s2])) || 0);
            }
            this._render(cats, numFields, allData);
        }
        private _loadDT(dt: DataTable): void {
            if (!dt || !this.chart) return;
            var rc = dt.GetRowCount(); if (rc === 0) return;
            var cols = dt.GetColumnNames(); var catField = ''; var numFields: string[] = [];
            for (var i = 0; i < cols.length; i++) { var c = dt.GetColumn(cols[i]); if (!catField && c.DataType !== 0) catField = cols[i]; else if (c.DataType === 0) numFields.push(cols[i]); }
            var cats: string[] = []; var allData: Record<string, number[]> = {};
            for (var s = 0; s < numFields.length; s++) allData[numFields[s]] = [];
            for (var r = 0; r < rc; r++) {
                cats.push(catField ? String(dt.getData(r, catField) || '') : String(r));
                for (var s2 = 0; s2 < numFields.length; s2++) allData[numFields[s2]].push(Number(dt.getData(r, numFields[s2])) || 0);
            }
            this._render(cats, numFields, allData);
        }
        private _render(cats: string[], numFields: string[], allData: Record<string, number[]>): void {
            if (!this.chart) return;
            var totalDur = this.config.RaceDuration || 5000;
            var perItem = totalDur / (numFields.length || 1);
            var series: any[] = [];
            for (var i = 0; i < numFields.length; i++) {
                series.push({
                    name: numFields[i], type: 'line', data: allData[numFields[i]],
                    smooth: this.config.Smooth !== false, symbol: 'none', lineStyle: { width: 2 },
                    endLabel: { show: true, formatter: function (p: any) { return p.seriesName + ': ' + p.value; }, fontSize: 11 },
                    animationDuration: totalDur, animationDelay: Math.round(i * perItem * 0.1),
                    animationEasing: 'linear'
                });
            }
            var option: any = {
                tooltip: { show: this.config.ShowTooltip !== false, trigger: 'axis', order: 'valueDesc' },
                legend: { show: this.config.ShowLegend !== false, bottom: 0, type: 'scroll' },
                grid: { left: '8%', right: '18%', top: 40, bottom: this.config.ShowLegend !== false ? 50 : 30, containLabel: true },
                xAxis: { type: 'category', data: cats, boundaryGap: false },
                yAxis: { type: 'value' },
                series: series,
                animationDuration: totalDur
            };
            if (this.config.ShowToolbox) option.toolbox = { show: true, feature: { saveAsImage: {}, restore: {} } };
            this.chart.setOption(option, true);
        }
    }
    global.AUD = global.AUD || {};
    global.AUD.LineRaceComponent = LineRaceComponent;
})(window);
