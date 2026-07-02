---
name: iaud-schedulegrid-guide
description: i-AUD ScheduleGrid(Gantt Chart / 스케줄 그리드) 개발 가이드. AddIn 컴포넌트로 동작하는 간트 차트 컨트롤의 초기화, 데이터 바인딩, 시간축 설정(Major/Minor Unit), 행렬 방향(TransposeType), 셀 이벤트(OnDrawCell, OnEndDrag, OnContextMenuOpenning), 셀 조작(Split/Merge/Delete/Lock), DataGrid 양방향 동기화, 엑셀/PDF 내보내기 등을 안내합니다. "ScheduleGrid", "Gantt Chart", "간트 차트", "스케줄 그리드", "ScheduleCell", "TransposeType", "시간축", "Major Unit", "Minor Unit", "셀 분할", "셀 병합", "셀 잠금", "FocusCell", "OnDrawCell", "OnEndDrag", "ContextMenu", "SplitCell", "MergeCell" 등을 물어볼 때 사용하세요.
---

# i-AUD ScheduleGrid (Gantt Chart) 개발 가이드

## 1. 개요

ScheduleGrid는 시간축 기반으로 작업/일정 셀을 표시하는 Canvas 기반 간트 차트 컴포넌트입니다. AddIn 컴포넌트 형태로 보고서에 배치되며, `ClassName`은 `BIMatrix.ScheduleGrid.ScheduleGrid`입니다.

```
[AddIn(Component="ScheduleGrid")]
    └── ScheduleGrid (main)
         ├── Model         (ScheduleModel — 데이터/옵션)
         │    ├── OptionData   (시간축, 필드 매핑, 기간)
         │    ├── OptionView   (셀 크기, 행 높이)
         │    ├── OptionStyle  (BoxStyle 키, 색상)
         │    └── Selection    (선택된 셀들)
         ├── View          (ScheduleView — 렌더링/상호작용)
         └── ContextMenu   (우클릭 메뉴)
```

### 타입 정의 위치

| 구분 | 경로 |
|------|------|
| ScheduleGrid | `types/aud/ext/schedule/ScheduleGrid.ts` |
| ScheduleModel | `types/aud/ext/schedule/ScheduleModel.ts` |
| ScheduleView | `types/aud/ext/schedule/ScheduleView.ts` |
| ScheduleCell | `types/aud/ext/schedule/ScheduleCell.ts` |
| ScheduleRow | `types/aud/ext/schedule/ScheduleRow.ts` |
| OptionData/View/Style | `types/aud/ext/schedule/OptionData.ts` 등 |
| TimeUnit | `types/aud/ext/schedule/TimeUnit.ts` |
| LineSchedule | `types/aud/ext/schedule/LineSchedule.ts` |
| enum (TimeUnit, SortType, TransposeType 등) | `types/aud/enums/schedule/` |

---

## 2. MTSD ComponentElement.Model 구조

ScheduleGrid는 AddIn Element로 배치됩니다. `ComponentElement.Model` 하위에 **Fields / OptionData / OptionView / OptionStyle** 4개 파트로 구성됩니다.

### 2.1 Fields — 열 헤더 영역에 표시할 필드

```jsonc
"Fields": [
  { "Name": "PLANT_NAME", "Caption": "공정이름", "Width": 150, "Height": 120,
    "Sortable": true, "Filterable": false, "ShowSubTotalRow": false },
  { "Name": "LINE_NAME",  "Caption": "라인이름", "Width": 120, "Height": 120, ... },
  { "Name": "DATE_FROM_TEXT", ... },   // 데이터 필드도 전부 등록해야 DataRow에서 접근 가능
  ...
]
```

- **모든 DataSource 컬럼을 Fields에 등록해야** `cell.DataRow.GetValue("XXX")`로 접근할 수 있습니다.
- `Width`는 RowHeader 영역에서 해당 필드의 가로 너비. `Height`는 컬럼 헤더 세로 높이.
- `Sortable`: 헤더 클릭 정렬 여부. `Filterable`: 필터 아이콘 표시 여부.

### 2.2 OptionData — 필드 매핑과 시간축 설정

```jsonc
"OptionData": {
  "HeaderFieldNames": "PLANT_NAME,LINE_NAME",   // RowHeader로 표시할 필드 (좌측 고정 영역)
  "FromFieldName":   "DATE_FROM_TEXT",          // 셀 시작일 필드
  "ToFieldName":     "DATE_TO_TEXT",            // 셀 종료일 필드
  "ColorFieldName":  "COLOR",                   // 셀 배경색 필드 (색상명 또는 #hex)
  "LabelFieldName":  "DURATION",                // 셀에 표시할 텍스트
  "ToolTipFieldName":"TOOLTIP",                 // 마우스 호버 툴팁
  "DateTimeFormat":  "yyyy-MM-dd HH:mm:ss",     // 데이터의 날짜 포맷 (파싱용)

  "MoveAbleKeyFieldName": "PLANT_NAME",         // 이동 가능 범위 제한 키(동일 값끼리만 이동)
  "GroupFieldName":       "GROUP_NAME",         // 셀 선택 시 같이 선택될 필드(그룹 선택)

  "DisplayFromDate":          "20170101000000", // 표시 기간 시작 (yyyyMMddHHmmss)
  "DisplayToDate":            "20170530000000",
  "AvaliablePeriodFromDate":  "20170103000000", // 이동 가능 기간(밖으로 이동 불가)
  "AvaliablePeriodToDate":    "20170531000000",

  "MinorUnit": { "Unit": 2, "Value": 1, "Format": "{0:yyyy-MM-dd}" },   // 최소 눈금(Hour=2)
  "MajorUnit": [                                                         // 복수 멀티 헤더
    { "Width": 7, "Unit": 6, "Value": 1, "Format": "{0:QQ}",  "Label": ["1Q","2Q","3Q","4Q"] },
    { "Width": 7, "Unit": 4, "Value": 1, "Format": "{0:MMM}", "Label": ["Jan","Feb",...] },
    { "Width": 7, "Unit": 3, "Value": 1, "Format": "{0:dd}",  "Label": [] },
    { "Width": 7, "Unit": 7, "Value": 1, "Format": "ww",      "Label": [] }
  ],

  "LineSchedule": {
    "LineStopList": [
      { "Interval": 9, "Year": "2023", "Month": "11", "Day": "01" },  // SpecialDay
      { "Interval": 2, "DayOfWeek": 0 }                                // Weekly(일요일 정지)
    ]
  },
  "GrandTotalLabel": ["총계"],
  "UseSpecialDayMove": false,
  "RoundType": 2                   // 0:버림 1:반올림 2:올림
}
```

**enTimeUnit 값**: `0:Second 1:Minute 2:Hour 3:Day 4:Month 5:Year 6:Quarter 7:Week 8:DayNight 9:HalfHour 10:Text`

### 2.3 OptionView — 크기/여백

```jsonc
"OptionView": {
  "ColumnHeaderHeight": 23,   // 시간축 헤더 1행 높이
  "RowHeight":          30,   // 데이터 행 높이
  "CellWidth":           5,   // Minor Unit 1칸의 너비(픽셀)
  "LabelMargin":         5,
  "BoxMargin":           2,   // 셀 상하좌우 여백
  "BoxLabelMargin":     10,
  "LineHeight":          5    // 멀티라인 시 행간
}
```

### 2.4 OptionStyle — BoxStyle 키 + 색상

```jsonc
"OptionStyle": {
  "ColumnHeaderBoxStyleKey": "BX8FFB5C2489BC4D0AAB7E393442ABB119",
  "RowHeaderBoxStyleKey":    "BXDD80F1DA2A524BDABB6E663CB6DD95D6",
  "GuideAreaBoxStyleKey":    "BXA56CA4F06973411B8F71600E18D5617C",   // 드래그 중 가이드 영역
  "SubTotalHeaderBoxStyleKey": "BX1C85207526164A5F89B469BB2B68484D",
  "SubTotalDataBoxStyleKey":   "BXDE549298837943D79F81D950BF074E02",
  "GrandTotalHeaderBoxStyleKeys": ["BX5E6066E92DC4468C96C33F3695775AD7"],
  "GrandTotalDataBoxStyleKeys":   [],
  "LineBrush":         { "Color": { "R": 170, "G": 170, "B": 172, "A": 1 } },
  "SelectedCellBrush": { "Color": { "R": 102, "G": 102, "B": 102, "A": 0.1 } },
  "SaturdayFontColor": "#50d1ff",
  "SundayFontColor":   "#ff0000",
  "SpecialDayBackColor": "#ebebf0",
  "ShowGuideArea":       true,
  "ShowDetailLine":      false
}
```

BoxStyle 키가 서버에 없으면 기본 색상이 사용됩니다 (최근 패치로 null 체크됨).

---

## 3. 기본 사용법

### 3.1 인스턴스 획득 (OnLoadComplete에서)

```typescript
// 클라이언트 스크립트
let grid = null;

const OnLoadComplete = function(sender, args) {
  try {
    let ganttChartAddIn = Matrix.getObject("GanttChart");
    // AddIn에서 ScheduleGrid 스크립트 클래스를 꺼낸다.
    grid = ganttChartAddIn.getScriptClass("BIMatrix.ScheduleGrid.ScheduleGrid");

    // CellMoveMode 설정 (0:새row에 추가, 1:뒤 셀 밀기, 2:겹침 허용)
    grid.Model.OptionData.CellMoveMode = 0;

    // ContextMenu 설정 (아래 5번 섹션 참조)
    grid.View.OnContextMenuOpenning = function() { ... };

  } catch (ex) {
    Matrix.Alert(ex.message);
  }
};
```

> **반드시 `getScriptClass("BIMatrix.ScheduleGrid.ScheduleGrid")`로 꺼내 사용**합니다. AddIn 객체를 직접 사용하면 ScheduleGrid API에 접근할 수 없습니다.

### 3.2 데이터 바인딩 — 3 steps 패턴

```typescript
const inquiry = function() {
  Matrix.Execute("Data1", function(p) {              // 또는 RunScript
    if (p.Success == false) { Matrix.Alert(p.Message); return; }

    let ds = p.DataSet;
    grid.SetDataSet(ds);                              // 1) 데이터 주입

    // 조회 때마다 기간을 갱신해야 하면 여기서 설정
    // grid.Model.OptionData.SetDisplayPeriod("20170101000000","20170531000000");
    // grid.Model.OptionData.SetAvaliablePeriod(...);

    grid.Calculate(false);                            // 2) 내부 레이아웃 재계산 (false: offset 유지)
    grid.Update();                                    // 3) 화면 갱신
  });
};
```

**핵심**: 데이터/옵션을 바꾼 뒤에는 반드시 `Calculate(false) → Update()` 순서로 호출합니다. `Update()`만 호출하면 시간축/셀 위치가 재계산되지 않습니다.

---

## 4. 행렬 방향 (TransposeType)

```typescript
// 스크립트에서 변경
grid.Model.OptionData.TransposeType = 1;   // 0:가로축(Right)  1:세로축(Bottom)

// 또는 토글 버튼
grid.Transpose();                          // Right ↔ Bottom 토글 후 재계산 필요
grid.Calculate(false);
grid.Update();
```

| TransposeType | 설명 | 예시 용도 |
|---------------|------|----------|
| **0 (Right, 기본)** | 시간축이 가로, 행이 세로로 쌓임 | 장기간 프로젝트 일정 (분기별/월별) |
| **1 (Bottom)** | 시간축이 세로, 열이 가로로 쌓임 | 일일 설비 가동 스케줄 (시간별) |

---

## 5. ContextMenu 커스터마이징

`grid.View.OnContextMenuOpenning`에 함수를 할당하면 우클릭 시 호출됩니다. `grid.ContextMenu.Clear()`로 초기화 후 `AddMenu("라벨", 콜백)`으로 항목을 추가합니다.

```typescript
grid.View.OnContextMenuOpenning = function() {
  grid.ContextMenu.Clear();

  // 선택된 셀이 있을 때만 메뉴 표시
  if (grid.Model.Selection.Cells.length > 0) {

    grid.ContextMenu.AddMenu("Summary", function() {
      if (grid.View.MenuCell) {                    // 우클릭한 셀
        let dataRow = grid.View.MenuCell.DataRow;
        Matrix.getObject("lblPlanCode").Text = dataRow.GetValue("PLAN_CODE");
        formPopup = Matrix.ShowWindow("Form2", 0, 0, 300, 400, true, true, "Summary", true, null, null, null);
      }
    });

    // Lock 처리 — DataRow에 값을 쓰고 Update
    grid.ContextMenu.AddMenu("Lock Selected Cells", function() {
      for (let i = 0; i < grid.Model.Selection.Cells.length; i++) {
        let cell = grid.Model.Selection.Cells[i];
        cell.DataRow.SetValue("LOCK_YN", "Y");
        cell.DataRow.SetValue("COLOR",   "gray");   // 색상 즉시 반영
      }
      grid.Update();
    });

    grid.ContextMenu.AddMenu("Unlock Selected Cells", function() {
      for (let i = 0; i < grid.Model.Selection.Cells.length; i++) {
        let cell = grid.Model.Selection.Cells[i];
        cell.DataRow.SetValue("LOCK_YN", "N");
        cell.DataRow.SetValue("COLOR",   cell.DataRow.GetValue("ORIGIN_COLOR"));   // 원본 색 복원
      }
      grid.Update();
    });
  }

  // 2개 이상 선택 시에만 표시
  if (grid.Model.Selection.Cells.length > 1) {
    grid.ContextMenu.AddMenu("Merge", function() { ... });
  }
};
```

- **`grid.View.MenuCell`**: 우클릭 대상 단일 셀
- **`grid.Model.Selection.Cells`**: 현재 선택된 셀 배열 (Shift/Ctrl 다중 선택)
- 메뉴를 숨기려면 `AddMenu`를 호출하지 않으면 됩니다 (조건부 분기).

---

## 6. 셀 조작 API

### 6.1 셀 분할 (SplitCell) — 수량 기반 분할 예시

```typescript
// "btnPopupSplit": 총 수량 20개짜리 셀을 8개(앞) + 12개(뒤)로 나눔
let total = grid.View.MenuCell.DataRow.GetValue("DURATION");             // 20
let firstCellDuration  = Number(Matrix.getObject("txtSplitCount").Value);
let secondCellDuration = total - firstCellDuration;

// 비율에 맞춘 너비 계산 (전체 셀 너비 × 앞 비율)
let firstCellWidth = Math.round(
  (grid.View.MenuCell.Width / cellWidth.Text) * (firstCellDuration / total)
);

let cells = grid.Model.SplitCell(grid.View.MenuCell, firstCellWidth);     // Array<ScheduleCell>

if (cells.length > 0) {
  cells[0].DataRow.SetValue("DURATION", firstCellDuration);
  cells[1].DataRow.SetValue("DURATION", secondCellDuration);
}
grid.Update();
```

### 6.2 셀 병합 (MergeCell)

```typescript
grid.Model.MergeCell(grid.Model.Selection.Cells);
grid.Update();
```

### 6.3 셀 삭제 (DeleteCell)

```typescript
// 선택 셀 전체 삭제 (역순으로 순회 권장 — 배열이 변경될 수 있음)
grid.Model.Selection.Cells.forEach(function(cell) {
  grid.Model.DeleteCell(cell);
});
grid.Update();
```

### 6.4 행(row)/셀 추가 — DataSet에 직접 AppendRow

```typescript
const OnButtonClick = function(sender, args) {
  if (args.Id == "btnAdd") {
    let dataTable = grid.Model.DataSet.GetTable(0);

    for (let i = 0; i < 2; i++) {
      let rIdx = dataTable.AppendRow();
      let row = dataTable.GetRow(rIdx);
      row.RowState = "N";                                    // Insert 상태

      let uniqueKey = Matrix.getUniqueKey("P");              // 고유키 (PK로 사용)
      row.SetValue("PLAN_CODE", uniqueKey);
      row.SetValue("PLANT_NAME", "구로");
      row.SetValue("LINE_NAME",  "W100");
      row.SetValue("COLOR",      "yellow");
      row.SetValue("DURATION",   "test 추가");
    }

    grid.SetDataSet(grid.Model.DataSet);                     // 재바인딩
    grid.Calculate(false);
    grid.Update();

    grid.View.FocusCell("PLAN_CODE", uniqueKey);             // 추가한 셀로 스크롤 + 선택
  }
};
```

### 6.5 FocusCell — 특정 값 필드로 스크롤/선택 이동

```typescript
grid.View.FocusCell("PLAN_CODE", "P0D15BCB2C9F547FCBEB9C3E6225A3CBA");
```

---

## 7. 이벤트 처리

### 7.1 OnDrawCell — 셀 커스텀 렌더링

셀이 그려질 때마다 호출됩니다. `args.Context`(ContextWrapper = HTML5 Canvas 래퍼)로 직접 그릴 수 있습니다.

```typescript
const OnDrawCell = function(sender, args) {
  // 셀의 시작/종료 월일 추출
  let fromText = args.Cell.DataRow.GetValue("DATE_FROM_TEXT").replaceAll("-", "");
  let fMonth   = fromText.substr(4, 2);
  let fDay     = "/" + fromText.substr(6, 2);

  args.Context.Font      = "10px '맑은 고딕'";
  args.Context.FillStyle = "red";

  // 좌측 상단에 월, 좌측 하단에 일
  args.Context.FillText(fMonth, 10, 10);
  args.Context.FillText(fDay,   10, 20);

  // 우측 정렬 — TextAlign을 "right"로 바꾸면 이후 FillText 기준점이 변경됨
  args.Context.TextAlign = "right";
  args.Context.FillText("종료월", args.Cell.Width - 10, 10);

  // 변경/신규 표시 — RowState로 상태 구분
  if (args.Cell.DataRow.RowState == "N" || args.Cell.DataRow.RowState == "U") {
    args.Context.TextAlign = "left";
    args.Context.FillStyle = "white";
    args.Context.Font      = "bold 14px 'Arial'";
    args.Context.FillText("U", 40, 15);   // 셀 안에 "U" 배지
  }
};
```

> `args.Cell.Width`, `args.Cell.Height`는 현재 셀의 픽셀 크기. 좌표는 셀 내부 로컬 좌표(0,0 = 좌상단).

### 7.2 OnDrawSubtotalCell — 소계/총계 셀 커스텀 계산

`args.Cell.ParentNode.RowType`: `0:Normal 1:SubTotal 2:GrandTotal`

```typescript
const OnDrawSubtotalCell = function(sender, args) {
  if (args.Cell.ParentNode.RowType == 1) {                 // 소계
    let sum = calculateTotalCell(args.Cell, 1, "DURATION");
    args.Cell.DataRow.SetValue("DURATION", sum);
  } else if (args.Cell.ParentNode.RowType == 2) {          // 총계
    if (args.index == 0) {                                 // 총계 1번째 row
      let sum = calculateTotalCell(args.Cell, 2, "DURATION");
      args.Cell.DataRow.SetValue("DURATION", sum);
    }
  }
};
```

소계 구간(`cell.FromDate` ~ `cell.ToDate`)과 실제 데이터 셀의 기간이 걸쳐 있는 경우, 겹치는 부분만 비율 계산해야 정확한 집계가 됩니다 (2번째 샘플 `calculateTotalCell` 참조).

### 7.3 OnStartDrag — Drag 시작 취소

```typescript
const OnStartDrag = function(sender, args) {
  // args.DragType: 0=Resize, 1=Drag&Drop
  if (args.DragType == 0) {
    let blocked = args.SelectedCells.some(function(cell) {
      return cell.DataRow.GetValue("COLOR") != "BACK_YELLOW";
    });
    if (blocked) {
      Matrix.Warning("주황 셀만 리사이징 가능", "경고");
      args.Cancel = true;                          // 드래그 취소
    }
  }
};
```

### 7.4 OnEndDrag — 이동/리사이징 종료 시 검증 (겹침 검사 예시)

```typescript
const OnEndDrag = function(sender, args) {
  if (!CHK_USE_OVERLAP.IsChecked && args.TargetRow) {
    if (args.TargetRow.Cells.length > 0) {
      let targetStartDt = args.TargetStartDate.getTime();
      let targetEndDt   = args.TargetEndDate.getTime();

      let isOverlap = false;
      for (let i = 0; i < args.TargetRow.Cells.length; ++i) {
        let tc = args.TargetRow.Cells[i];
        if (args.SelectedCells.indexOf(tc) > -1) continue;         // 자기 자신 제외

        let cellStart = tc.FromDate.getTime();
        let cellEnd   = tc.ToDate.getTime();

        // 구간 겹침 여부
        if (cellEnd == targetEndDt
            || (targetStartDt < cellStart && cellStart < targetEndDt)
            || cellStart == targetStartDt
            || (targetStartDt < cellEnd && cellEnd < targetEndDt)) {
          isOverlap = true;
          break;
        }
      }

      if (isOverlap) {
        Matrix.Warning("겹치는 셀이 있습니다. 스케줄 조정 후 이동해주세요.", "경고");
        args.Cancel = true;                                        // 이동 취소
      }
    }
  }
};
```

### 7.5 OnBindEndDrag — Drawing 완료 후 (연동 그리드 갱신용)

```typescript
const OnBindEndDrag = function(sender, args) {
  mainGrid.Update();                // 하단 DataGrid 재그리기
};
```

### 7.6 OnGanttChartCellDoubleClick — 더블클릭

```typescript
const OnGanttChartCellDoubleClick = function(sender, args) {
  if (args.Id == "GanttChart") {
    let planCode = args.Cell.DataRow.GetValue("PLAN_CODE");

    // DataGrid에서 해당 행 찾아 스크롤 + 선택
    let cnt = mainGrid.GetRowCount();
    for (let i = 0; i < cnt; i++) {
      let row = mainGrid.GetRow(i);
      if (planCode == row.GetValue("PLAN_CODE")) {
        mainGrid.ScrollTop = row.Bound.Top - mainGrid.ColumnHeaderHeight;
        mainGrid.SelectRow(i);
        break;
      }
    }
  }
};
```

---

## 8. DataGrid 양방향 동기화 패턴

ScheduleGrid는 단독 사용뿐 아니라 **DataGrid와 동일한 DataSet을 공유**하는 구성이 흔합니다.

```typescript
// 조회 시 — 한 DataSet을 양쪽에 바인딩
let ds = p.DataSet;
grid.SetDataSet(ds, true);     // 두 번째 인자 true: updateLayout (컬럼 헤더 유지)
mainGrid.SetDataSet(ds);

grid.Model.OptionData.SetDisplayPeriod(displayFromTo.Value, displayFromTo.Value2);
grid.Model.OptionData.SetAvaliablePeriod(movablePeriod.Value, movablePeriod.Value2);
grid.Calculate(false);
grid.Update();
```

```typescript
// DataGrid에서 값 수정 → ScheduleGrid 반영 (OnValidate)
const OnValidate = function(sender, args) {
  if (args.Id == "MainGrid") {
    grid.SetDataSet(mainGrid.DataSet);
    grid.Calculate(false);
    grid.Update();
  }
};

// DataGrid 더블클릭 → 간트 차트의 해당 셀로 이동
const OnCellDoubleClick = function(sender, args) {
  if (args.Id == "MainGrid") {
    let planCode = args.Cell.Row.GetValue("PLAN_CODE");
    grid.View.FocusCell("PLAN_CODE", planCode);
  }
};
```

```typescript
// 간트 차트에서 셀 조작 → DataGrid에 반영
grid.Model.SplitCell(grid.View.MenuCell, firstCellWidth);
grid.Update();
mainGrid.SetDataSet(grid.Model.DataSet);       // 결과 동기화
```

---

## 9. 기간/라인 스케줄 스크립트 API

### 9.1 기간 설정 (조회 버튼에서 동적 변경)

```typescript
// "yyyyMMddHHmmss" 형식 문자열
grid.Model.OptionData.SetDisplayPeriod("20170101000000", "20170531000000");
grid.Model.OptionData.SetAvaliablePeriod("20170103000000", "20170531000000");

grid.Calculate(false);
grid.Update();
```

### 9.2 라인 정지 일정 — 휴무일/주말 블록

```typescript
let ls = grid.Model.OptionData.LineSchedule;
ls.StopTimeClear();

ls.AddStopSpecialDay(2023, 11, 1);            // 특정일
ls.AddStopTimeWeekly(0);                      // 매주 일요일
ls.AddStopTimeDaily(0, 8);                    // 매일 0~8시
ls.AddStopTimeMonthly(15);                    // 매월 15일
ls.AddStopTimeYearly(1, 1);                   // 매년 1/1
ls.AddStopTimeWeeklyBetween(0, 10, 18);       // 일요일 10~18시
```

이후 `grid.Calculate(false); grid.Update()`를 호출해야 반영됩니다.

---

## 10. CRUD 저장

```typescript
else if (args.Id == "btnSave") {
  if (grid.IsModified()) {                          // 수정 여부 체크
    Matrix.RunScript("MainGrid", "SaveGantt", function(p) {
      if (p.Success == false) { Matrix.Alert(p.Message); return; }
      Matrix.iMessage("저장되었습니다.");
      inquiry();                                    // 저장 후 재조회
    });
  } else {
    Matrix.Information("수정된 데이타가 없습니다.");
  }
}
```

- `grid.IsModified()`: DataSet의 RowState가 N/U/D 인 행이 하나라도 있으면 `true`
- 서버 스크립트 첫 인자(gridNames)에 DataGrid 이름을 넘기면 해당 그리드의 변경 데이터(`req.getDataSet`)가 함께 전달됩니다.

---

## 11. 엑셀 / PDF 내보내기

### 11.1 PDF

```typescript
grid.ExportPDF("pdfTest.pdf", 10, 10);             // fileName, leftPadding, topPadding
grid.ExportPDF("pdfTest.pdf", 10, 10, true);       // compressYN (이미지 압축 — 깨짐 주의)
```

### 11.2 엑셀 — ExcelExportServiceCall

차트가 이미지로, 하단 DataGrid는 표 데이터로 내보냅니다.

```typescript
const exportExcel = function() {
  let nowText = Matrix.GetDateTime().ToString("yyyy-MM-dd HH:mm:ss");
  let WORKBOOK = {
    "FontName": "맑은 고딕",
    "FontSize": 11,
    WorkSheets: [
      {
        "Name": "Sheet1",
        "Ranges": [
          { "Range":"A1", "ColSpan":1, "Value": LANGUAGE_EXPORT_REPORT_TITLE + " " + Matrix.GetReportInfo().NAME },
          { "Range":"A2", "ColSpan":1, "Value": LANGUAGE_EXPORT_USER_NAME   + " " + Matrix.GetUserInfo().UserName },
          { "Range":"A3", "ColSpan":1, "Value": LANGUAGE_EXPORT_CREATE_DATE + " " + nowText }
        ],
        "Controls": [ { "Name": "GanttChart", "Range": "A6" } ]
      },
      {
        "Name": "Sheet2",
        "Controls": [ { "Name": "MainGrid", "Range": "A6" } ]
      }
    ]
  };

  Matrix.ExcelExportServiceCall(WORKBOOK, null, function(e) {
    if (!e.Success) { alert("export fail " + e.Message); return; }
    let row = e.DataSet.GetTable(0).GetRow(0);
    let folderName = row.GetValue("FolderName");
    let fileName   = row.GetValue("FileName");
    let newFileName = Matrix.GetReportInfo().NAME + "_" + nowText + ".xlsx";
    Matrix.DownloadFile(folderName + "/", fileName, newFileName, true);
  });
};
```

`OnExcelExportStart`를 정의하면 i-PORTAL의 기본 엑셀 다운로드 버튼에서도 이 함수가 호출됩니다.

```typescript
const OnExcelExportStart = function(sender, args) {
  exportExcel();
};
```

---

## 12. 실전 케이스 스니펫

### 12.1 세로축 간트 (TransposeType=1) — 일일 설비 스케줄

```typescript
// MTSD MinorUnit=HalfHour(9), MajorUnit=[Day(3), HalfHour(9)]
// 스크립트 최소 설정
grid.Model.OptionData.TransposeType = 1;        // 세로축
grid.Model.OptionData.CellMoveMode  = 2;        // 겹침 허용
grid.View.OnContextMenuOpenning = function() {
  grid.ContextMenu.Clear();
  grid.ContextMenu.AddMenu("디자인", showDesignPopup);
};
```

### 12.2 가로축 간트 (기본) — 장기 프로젝트 + 연동 DataGrid

```typescript
// MTSD MinorUnit=Hour(2), MajorUnit=[Quarter(6), Month(4), Day(3), Week(7)]
let ganttChartAddIn = Matrix.getObject("GanttChart");
grid = ganttChartAddIn.getScriptClass("BIMatrix.ScheduleGrid.ScheduleGrid");
mainGrid = Matrix.getObject("MainGrid");

grid.Model.OptionData.CellMoveMode = 0;         // 새 row에 추가
```

### 12.3 Lock/Unlock 토글

```typescript
function toggleLock(cell, lockYN) {
  if (lockYN === "Y") {
    cell.DataRow.SetValue("LOCK_YN", "Y");
    cell.DataRow.SetValue("COLOR",   "gray");              // 잠금 색
  } else {
    cell.DataRow.SetValue("LOCK_YN", "N");
    cell.DataRow.SetValue("COLOR",   cell.DataRow.GetValue("ORIGIN_COLOR"));   // 원본 복원
  }
}
```

> 보통 SQL에서 `ORIGIN_COLOR` 컬럼을 별도로 만들어 잠금 해제 시 복원할 원본 색을 저장합니다. 동일한 패턴으로 `ORIGIN_DATE_FROM_TEXT`, `ORIGIN_DATE_TO_TEXT`를 두면 드래그 검증/되돌리기에 사용할 수 있습니다.

---

## 13. 자주 하는 실수

| 증상 | 원인 | 해결 |
|------|------|------|
| 데이터가 안 보임 | `Calculate()` 또는 `Update()` 누락 | `SetDataSet` → `Calculate(false)` → `Update()` 순서 준수 |
| 셀 색이 안 바뀜 | `cell.DataRow.SetValue("COLOR", ...)` 후 `Update()` 안 함 | `grid.Update()` 호출 |
| `FocusCell`이 안 움직임 | `Calculate` 이전에 호출 | 데이터 바인딩 후 Update 완료 시점에 호출 |
| 겹침 검사 Cancel이 무시됨 | `args.Cancel = true`만 하고 Warning 먼저 띄움 | Cancel 설정 → 이후 MessageBox는 가능(순서 무관하지만 Cancel은 할당 필수) |
| BoxStyle이 적용 안 됨 | 서버에 해당 BoxStyle Name 없음 | `get_boxstyle_list`로 존재 확인, 없으면 `save_boxstyle`로 등록 |
| 행렬 바꿔도 화면 그대로 | `Transpose()` 후 `Calculate` 미호출 | `Transpose(); Calculate(false); Update();` |
| 기간 변경이 반영 안 됨 | `SetDisplayPeriod` 후 Calculate 미호출 | 설정 후 반드시 `Calculate + Update` |
| `cell.DataRow.GetValue("XX")`가 undefined | Fields에 해당 필드가 등록 안 됨 | MTSD `ComponentElement.Model.Fields`에 컬럼 추가 |

---

## 14. 관련 스킬

- `/iaud-client-script`: 일반 클라이언트 스크립트 패턴
- `/iaud-grid-guide`: 연동 DataGrid/TreeGrid 개발
- `/iaud-boxstyle-guide`: ColumnHeaderBoxStyleKey 등 스타일 키 관리
- `/iaud-mtsd-create`: MTSD 보고서 UI 생성 (build_mtsd)
