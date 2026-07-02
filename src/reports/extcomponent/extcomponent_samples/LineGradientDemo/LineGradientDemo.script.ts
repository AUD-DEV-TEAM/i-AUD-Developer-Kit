import { Matrix } from "@AUD_CLIENT/control/Matrix"; import { ExternalComponent } from "@AUD_CLIENT/extcomponent/ExternalComponent"; import { Button } from "@AUD_CLIENT/control/Button"; import { Label } from "@AUD_CLIENT/control/Label"; import { ComboBox } from "@AUD_CLIENT/control/ComboBox"; import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
let Matrix: Matrix;
Matrix.OnDocumentLoadComplete = function (sender, args) {
    let btnLoad = Matrix.getObject("btnLoad") as Button; let lblStatus = Matrix.getObject("lblStatus") as Label;
    let cmbDir = Matrix.getObject("cmbDir") as ComboBox; let grd = Matrix.getObject("grdTraffic") as DataGrid;
    let ec = Matrix.getObject("ecGrad") as ExternalComponent;
    cmbDir.ClearDataSet(); cmbDir.AddItem("y", "Y축 방향"); cmbDir.AddItem("x", "X축 방향"); cmbDir.Value = "y";
    let model: any = null;
    btnLoad.OnClick = function () { Matrix.doRefresh("grdTraffic"); };
    cmbDir.OnValueChanged = function (s, e) { if (!model || !e.Value) return; model.setConfig({ GradientDirection: e.Value }); model.Update(); lblStatus.Value = "  Gradient: " + e.Value; };
    ec.OnComponentReady = function () { model = ec.getModel(); if (model) { model.setGrid(grd); lblStatus.Value = "  Chart ready"; } };
};
