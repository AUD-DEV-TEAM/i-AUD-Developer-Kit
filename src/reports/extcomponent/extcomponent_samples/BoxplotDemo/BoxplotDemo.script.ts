import { Matrix } from "@AUD_CLIENT/control/Matrix";
import { ExternalComponent } from "@AUD_CLIENT/extcomponent/ExternalComponent";
import { Button } from "@AUD_CLIENT/control/Button";
import { Label } from "@AUD_CLIENT/control/Label";
import { ComboBox } from "@AUD_CLIENT/control/ComboBox";
import { CheckBox } from "@AUD_CLIENT/control/CheckBox";
import { DataGrid } from "@AUD_CLIENT/control/DataGrid";

let Matrix: Matrix;

Matrix.OnDocumentLoadComplete = function (sender, args) {

    // ── 컨트롤 참조 ──
    let lblTitle = Matrix.getObject("lblTitle") as Label;
    let lblStatus = Matrix.getObject("lblStatus") as Label;
    let btnLoadData = Matrix.getObject("btnLoadData") as Button;
    let btnExport = Matrix.getObject("btnExport") as Button;
    let cmbOrientation = Matrix.getObject("cmbOrientation") as ComboBox;
    let cmbPalette = Matrix.getObject("cmbPalette") as ComboBox;
    let chkOutliers = Matrix.getObject("chkOutliers") as CheckBox;
    let chkToolbox = Matrix.getObject("chkToolbox") as CheckBox;
    let grdScores = Matrix.getObject("grdScores") as DataGrid;
    let ecBoxplot = Matrix.getObject("ecBoxplot") as ExternalComponent;

    // ── ComboBox 항목 초기화 ──
    let orientations = ['vertical', 'horizontal'];
    cmbOrientation.ClearDataSet();
    for (let i = 0; i < orientations.length; i++) {
        cmbOrientation.AddItem(orientations[i], orientations[i]);
    }
    cmbOrientation.Value = 'vertical';

    let palettes = ['default', 'pastel', 'vivid', 'monochrome', 'warm', 'cool'];
    cmbPalette.ClearDataSet();
    for (let i = 0; i < palettes.length; i++) {
        cmbPalette.AddItem(palettes[i], palettes[i]);
    }
    cmbPalette.Value = 'default';

    let chartModel: any = null;

    // ── 타이틀 적용 ──
    function applyTitle() {
        if (!chartModel) return;
        let inst = chartModel.getEChartsInstance();
        if (!inst) return;
        inst.setOption({
            title: { text: '과목별 성적 분포', left: 'center', top: 5, textStyle: { fontSize: 14 } }
        });
    }

    // ── Load Data 버튼 ──
    btnLoadData.OnClick = function () {
        Matrix.doRefresh("grdScores");
    };

    // ── Export PNG 버튼 ──
    btnExport.OnClick = function () {
        if (!chartModel) return;
        let dataUrl = chartModel.exportImage();
        if (!dataUrl) {
            Matrix.Alert("차트 데이터가 없습니다.");
            return;
        }
        let win = window.open('', '_blank');
        if (win) {
            win.document.write('<img src="' + dataUrl + '" style="max-width:100%"/>');
            win.document.title = 'Boxplot Export';
        }
    };

    // ── Orientation 변경 ──
    cmbOrientation.OnValueChanged = function (s, e) {
        let val = e.Value;
        if (!val || !chartModel) return;
        chartModel.setConfig({ Orientation: val });
        chartModel.Update();
        applyTitle();
        lblStatus.Value = "  Direction: " + val;
    };

    // ── Palette 변경 ──
    cmbPalette.OnValueChanged = function (s, e) {
        let val = e.Value;
        if (!val || !chartModel) return;
        chartModel.setConfig({ ColorPalette: val });
        chartModel.Update();
        applyTitle();
        lblStatus.Value = "  Palette: " + val;
    };

    // ── Outliers 토글 ──
    chkOutliers.OnValueChange = function () {
        if (!chartModel) return;
        chartModel.setConfig({ ShowOutliers: chkOutliers.IsChecked });
        chartModel.Update();
        applyTitle();
        lblStatus.Value = "  Outliers: " + (chkOutliers.IsChecked ? "ON" : "OFF");
    };

    // ── Toolbox 토글 ──
    chkToolbox.OnValueChange = function () {
        if (!chartModel) return;
        chartModel.setConfig({ ShowToolbox: chkToolbox.IsChecked });
        chartModel.Update();
        applyTitle();
    };

    // ── 컴포넌트 로딩 완료 후 초기화 ──
    ecBoxplot.OnComponentReady = function () {
        chartModel = ecBoxplot.getModel();
        if (!chartModel) return;

        // 그리드 연결 (데이터가 있으면 자동 로드)
        chartModel.setGrid(grdScores);
        applyTitle();

        lblStatus.Value = "  Chart ready | SUBJECT별 SCORE 분포를 표시합니다";
    };
};
