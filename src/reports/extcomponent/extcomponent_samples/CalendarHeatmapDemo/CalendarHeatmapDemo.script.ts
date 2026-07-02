import { Matrix } from "@AUD_CLIENT/control/Matrix";
import { ExternalComponent } from "@AUD_CLIENT/extcomponent/ExternalComponent";
import { Button } from "@AUD_CLIENT/control/Button";
import { Label } from "@AUD_CLIENT/control/Label";
import { ComboBox } from "@AUD_CLIENT/control/ComboBox";
import { DataGrid } from "@AUD_CLIENT/control/DataGrid";

let Matrix: Matrix;

Matrix.OnDocumentLoadComplete = function (sender, args) {
    let btnLoadData = Matrix.getObject("btnLoadData") as Button;
    let lblStatus = Matrix.getObject("lblStatus") as Label;
    let cmbColor = Matrix.getObject("cmbColor") as ComboBox;
    let cmbCellSize = Matrix.getObject("cmbCellSize") as ComboBox;
    let grdActivity = Matrix.getObject("grdActivity") as DataGrid;
    let ecCalendar = Matrix.getObject("ecCalendar") as ExternalComponent;

    let colors = ['green', 'blue', 'red', 'purple', 'orange'];
    cmbColor.ClearDataSet();
    for (let i = 0; i < colors.length; i++) { cmbColor.AddItem(colors[i], colors[i]); }
    cmbColor.Value = 'green';

    let sizes = ['10', '13', '16', '20'];
    cmbCellSize.ClearDataSet();
    for (let i = 0; i < sizes.length; i++) { cmbCellSize.AddItem(sizes[i], sizes[i]); }
    cmbCellSize.Value = '13';

    let chartModel: any = null;

    btnLoadData.OnClick = function () { Matrix.doRefresh("grdActivity"); };

    cmbColor.OnValueChanged = function (s, e) {
        if (!chartModel || !e.Value) return;
        chartModel.setConfig({ ColorScheme: e.Value });
        chartModel.Update();
        lblStatus.Value = "  Color: " + e.Value;
    };

    cmbCellSize.OnValueChanged = function (s, e) {
        if (!chartModel || !e.Value) return;
        chartModel.setConfig({ CellSize: Number(e.Value) });
        chartModel.Update();
        lblStatus.Value = "  Cell Size: " + e.Value + "px";
    };

    ecCalendar.OnComponentReady = function () {
        chartModel = ecCalendar.getModel();
        if (!chartModel) return;
        chartModel.setGrid(grdActivity);
        lblStatus.Value = "  Chart ready | 2025 daily activity (365 days)";
    };
};
