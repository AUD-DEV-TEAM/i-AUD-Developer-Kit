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
    let chkLabel = Matrix.getObject("chkLabel") as CheckBox;
    let grdTrend = Matrix.getObject("grdTrend") as DataGrid;
    let ecThemeRiver = Matrix.getObject("ecThemeRiver") as ExternalComponent;

    let palettes = ['default', 'pastel', 'vivid', 'cool'];
    cmbPalette.ClearDataSet();
    for (let i = 0; i < palettes.length; i++) { cmbPalette.AddItem(palettes[i], palettes[i]); }
    cmbPalette.Value = 'default';

    let chartModel: any = null;

    btnLoadData.OnClick = function () { Matrix.doRefresh("grdTrend"); };

    cmbPalette.OnValueChanged = function (s, e) {
        if (!chartModel || !e.Value) return;
        chartModel.setConfig({ ColorPalette: e.Value });
        chartModel.Update();
        lblStatus.Value = "  Palette: " + e.Value;
    };

    chkLabel.OnValueChange = function () {
        if (!chartModel) return;
        chartModel.setConfig({ ShowLabel: chkLabel.IsChecked });
        chartModel.Update();
    };

    ecThemeRiver.OnComponentReady = function () {
        chartModel = ecThemeRiver.getModel();
        if (!chartModel) return;
        chartModel.setGrid(grdTrend);
        lblStatus.Value = "  Chart ready | DATE × CATEGORY × VALUE";
    };
};
