import { Matrix } from "@AUD_CLIENT/control/Matrix";
import { ExternalComponent } from "@AUD_CLIENT/extcomponent/ExternalComponent";
import { Button } from "@AUD_CLIENT/control/Button";
import { Label } from "@AUD_CLIENT/control/Label";
import { CheckBox } from "@AUD_CLIENT/control/CheckBox";
import { DataGrid } from "@AUD_CLIENT/control/DataGrid";

let Matrix: Matrix;

Matrix.OnDocumentLoadComplete = function (sender, args) {
    let btnLoadData = Matrix.getObject("btnLoadData") as Button;
    let lblStatus = Matrix.getObject("lblStatus") as Label;
    let chkMA = Matrix.getObject("chkMA") as CheckBox;
    let chkDataZoom = Matrix.getObject("chkDataZoom") as CheckBox;
    let grdStock = Matrix.getObject("grdStock") as DataGrid;
    let ecCandlestick = Matrix.getObject("ecCandlestick") as ExternalComponent;

    let chartModel: any = null;

    btnLoadData.OnClick = function () { Matrix.doRefresh("grdStock"); };

    chkMA.OnValueChange = function () {
        if (!chartModel) return;
        chartModel.setConfig({ ShowMA: chkMA.IsChecked });
        chartModel.Update();
        lblStatus.Value = "  MA: " + (chkMA.IsChecked ? "ON" : "OFF");
    };

    chkDataZoom.OnValueChange = function () {
        if (!chartModel) return;
        chartModel.setConfig({ EnableDataZoom: chkDataZoom.IsChecked });
        chartModel.Update();
    };

    ecCandlestick.OnComponentReady = function () {
        chartModel = ecCandlestick.getModel();
        if (!chartModel) return;
        chartModel.setGrid(grdStock);
        lblStatus.Value = "  Chart ready | DATE, OPEN, CLOSE, HIGH, LOW";
    };
};
