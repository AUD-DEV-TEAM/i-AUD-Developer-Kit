import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
import { DataGridRow } from "@AUD_CLIENT/control/grids/DataGridRow";
import { DataGridColumn } from "@AUD_CLIENT/control/grids/DataGridColumn";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { DataTable } from "@AUD_CLIENT/data/DataTable";
import { DataColumn } from "@AUD_CLIENT/data/DataColumn";

(function (global: any) {
    'use strict';

    class LineGradientComponent implements IComponentBridge {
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
        Resize(w: number, h: number): void { if (this.chart) this.chart.resize({ width: w, height: h }); }
        Dispose(): void { if (this.chart) { this.chart.dispose(); this.chart = null; } this.container = null; this.grid = null; this.lastDataSet = null; }
        GetValue(): string[] { return []; }
        SetValue(v: string[]): void { }
        Serialize(t: any): void { }
        Deserialize(s: any): void { }

        setGrid(grid: DataGrid): void {
            this.grid = grid;
            var _this = this;
            grid.OnDataChanged = function (sender, args) { if (_this.grid && sender.Name === _this.grid.Name) _this._loadFromGrid(); };
            if (grid.GetRowCount() > 0) this._loadFromGrid();
        }
        setConfig(o: any): void { if (o) for (var k in o) { if (o.hasOwnProperty(k)) this.config[k] = o[k]; } }
        getConfig(): any { return this.config; }
        Update(): void { if (this.grid && this.grid.GetRowCount() > 0) this._loadFromGrid(); else if (this.lastDataSet && this.lastDataSet.GetTableCount() > 0) this._loadFromDT(this.lastDataSet.GetTable(0)); }
        ApplyDataSource(ds: DataSet): void { if (!ds || !this.chart || ds.GetTableCount() === 0) return; this.lastDataSet = ds; this._loadFromDT(ds.GetTable(0)); }
        exportImage(): string { return this.chart ? this.chart.getDataURL({ type: 'png', backgroundColor: '#fff' }) : ''; }
        getEChartsInstance(): any { return this.chart; }

        private _loadFromGrid(): void {
            if (!this.grid || !this.chart) return;
            var rc = this.grid.GetRowCount(); if (rc === 0) return;
            var fields = this.grid.GetFields();
            var catField = ''; var numFields: string[] = [];
            for (var i = 0; i < fields.length; i++) {
                var f = fields[i]; var n = f.Name as string;
                if (!catField && f.DataType !== 0) catField = n;
                else if (f.DataType === 0) numFields.push(n);
            }
            var cats: string[] = []; var allData: Record<string, number[]> = {};
            for (var s = 0; s < numFields.length; s++) allData[numFields[s]] = [];
            for (var r = 0; r < rc; r++) {
                var row: DataGridRow = this.grid.GetRow(r);
                cats.push(catField ? String(row.GetValue(catField) || '') : String(r));
                for (var s2 = 0; s2 < numFields.length; s2++) allData[numFields[s2]].push(Number(row.GetValue(numFields[s2])) || 0);
            }
            this._render(cats, numFields, allData);
        }
        private _loadFromDT(dt: DataTable): void {
            if (!dt || !this.chart) return;
            var rc = dt.GetRowCount(); if (rc === 0) return;
            var colNames = dt.GetColumnNames();
            var catField = ''; var numFields: string[] = [];
            for (var i = 0; i < colNames.length; i++) {
                var col = dt.GetColumn(colNames[i]);
                if (!catField && col.DataType !== 0) catField = colNames[i];
                else if (col.DataType === 0) numFields.push(colNames[i]);
            }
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
            var gradDir = this.config.GradientDirection || 'y';
            var lineColor = this.config.LineColor || '#5470c6';
            var areaColorTop = this.config.AreaColorTop || 'rgba(84,112,198,0.5)';
            var areaColorBottom = this.config.AreaColorBottom || 'rgba(84,112,198,0.05)';
            var smooth = this.config.Smooth !== false;

            var series: any[] = [];
            for (var i = 0; i < numFields.length; i++) {
                var gradCoords = gradDir === 'x' ? [0, 0, 1, 0] : [0, 0, 0, 1];
                series.push({
                    name: numFields[i], type: 'line', data: allData[numFields[i]], smooth: smooth,
                    lineStyle: { width: 2 }, symbol: 'none',
                    areaStyle: {
                        color: { type: 'linear', x: gradCoords[0], y: gradCoords[1], x2: gradCoords[2], y2: gradCoords[3],
                            colorStops: [{ offset: 0, color: areaColorTop }, { offset: 1, color: areaColorBottom }] }
                    }
                });
            }
            var option: any = {
                tooltip: { show: this.config.ShowTooltip !== false, trigger: 'axis' },
                legend: { show: numFields.length > 1, bottom: 0, type: 'scroll' },
                grid: { left: '8%', right: '4%', top: 40, bottom: numFields.length > 1 ? 40 : 20, containLabel: true },
                xAxis: { type: 'category', data: cats, boundaryGap: false },
                yAxis: { type: 'value' },
                series: series,
                animationDuration: this.config.AnimationDuration || 1000
            };
            if (this.config.EnableDataZoom) { option.dataZoom = [{ type: 'inside' }, { type: 'slider', bottom: numFields.length > 1 ? 50 : 10 }]; }
            if (this.config.ShowToolbox) { option.toolbox = { show: true, feature: { saveAsImage: {}, restore: {} } }; }
            this.chart.setOption(option, true);
        }
    }
    global.AUD = global.AUD || {};
    global.AUD.LineGradientComponent = LineGradientComponent;
})(window);
