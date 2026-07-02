import { Matrix } from "@AUD_CLIENT/control/Matrix";
import { ExternalComponent } from "@AUD_CLIENT/extcomponent/ExternalComponent";
import { Button } from "@AUD_CLIENT/control/Button";
import { Label } from "@AUD_CLIENT/control/Label";
import { ComboBox } from "@AUD_CLIENT/control/ComboBox";
import { CheckBox } from "@AUD_CLIENT/control/CheckBox";
import { DataGrid } from "@AUD_CLIENT/control/DataGrid";

let Matrix: Matrix;

Matrix.OnDocumentLoadComplete = function (sender, args) {
    let btnLoadData = Matrix.getObject("btnLoadData") as Button;
    let lblStatus = Matrix.getObject("lblStatus") as Label;
    let cmbPalette = Matrix.getObject("cmbPalette") as ComboBox;
    let chkSmooth = Matrix.getObject("chkSmooth") as CheckBox;
    let grdKPI = Matrix.getObject("grdKPI") as DataGrid;
    let ecParallel = Matrix.getObject("ecParallel") as ExternalComponent;

    let palettes = ['default', 'pastel', 'vivid', 'cool'];
    cmbPalette.ClearDataSet();
    for (let i = 0; i < palettes.length; i++) { cmbPalette.AddItem(palettes[i], palettes[i]); }
    cmbPalette.Value = 'default';

    let chartModel: any = null;

    btnLoadData.OnClick = function () { Matrix.doRefresh("grdKPI"); };

    cmbPalette.OnValueChanged = function (s, e) {
        if (!chartModel || !e.Value) return;
        chartModel.setConfig({ ColorPalette: e.Value });
        chartModel.Update();
        lblStatus.Value = "  Palette: " + e.Value;
    };

    chkSmooth.OnValueChange = function () {
        if (!chartModel) return;
        chartModel.setConfig({ Smooth: chkSmooth.IsChecked });
        chartModel.Update();
    };

    ecParallel.OnComponentReady = function () {
        chartModel = ecParallel.getModel();
        if (!chartModel) return;
        chartModel.setGrid(grdKPI);
        lblStatus.Value = "  Chart ready | TEAM × 5 KPI axes";
    };
};
