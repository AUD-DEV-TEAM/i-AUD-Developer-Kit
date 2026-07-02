import { Matrix } from "@AUD_CLIENT/control/Matrix"; import { ExternalComponent } from "@AUD_CLIENT/extcomponent/ExternalComponent"; import { Button } from "@AUD_CLIENT/control/Button"; import { Label } from "@AUD_CLIENT/control/Label"; import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
let Matrix: Matrix;
Matrix.OnDocumentLoadComplete = function (sender, args) {
    let btnLoad = Matrix.getObject("btnLoad") as Button; let lblStatus = Matrix.getObject("lblStatus") as Label;
    let grd = Matrix.getObject("grdIncome") as DataGrid; let ec = Matrix.getObject("ecRace") as ExternalComponent;
    let model: any = null;
    btnLoad.OnClick = function () { Matrix.doRefresh("grdIncome"); };
    ec.OnComponentReady = function () { model = ec.getModel(); if (model) { model.setGrid(grd); lblStatus.Value = "  Racing... Korea, Japan, China, USA, Germany"; } };
};
