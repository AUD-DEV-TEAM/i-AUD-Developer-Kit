---
name: iaud-mtsd-create
description: i-AUD MTSD 문서(화면 UI 디자인) 생성 가이드. 새 보고서의 .design.json 파일을 처음부터 만들 때 사용합니다. build_mtsd(MtsdBuilder 스크립트)를 사용한 신규 문서 생성과 MCP 개별 도구를 사용한 기존 문서 수정을 포함합니다. "MTSD 만들기", "보고서 생성", "화면 만들기", "새 프로그램", "Element 추가", "디자인 파일" 등을 요청할 때 사용하세요.
---

# i-AUD MTSD 문서(화면 UI 디자인) 생성 가이드

## 1. 개요

MTSD는 i-AUD 보고서의 화면 UI 배치, 데이터소스, 서비스를 정의하는 JSON 문서 포맷입니다.
개발 환경에서는 **간소화된 `.design.json`** 파일로 관리합니다:
- **기본값 생략**: 각 컨트롤 타입의 기본값과 동일한 속성은 제거됨 (`Visible: true`, `Enabled: true`, 기본 폰트/색상 등)
- **파일 경로 참조**: ScriptText/SQL이 인라인 콘텐츠 대신 파일 경로(예: `"./ServerScript/@XX.ts"`)로 대체됨
- `.mtsd`는 서버 원본(모든 기본값 + 인라인 콘텐츠)을 유지하며 직접 수정하지 않습니다

> **`.design.json`이 없는 기존 보고서**: `save_report` 또는 `pull_report`를 한 번 실행하면 간소화된 `.design.json`이 자동 생성됩니다.
> **간소화 원칙**: AI가 `.design.json`을 작성/수정할 때 기본값과 동일한 속성은 생략합니다. 서버의 `expandDesignJson()`이 자동으로 복원합니다.

### MTSD 생성 방식 선택

| 방식 | 도구 | 용도 | 권장 상황 |
|------|------|------|-----------|
| **빌더 스크립트** (1순위) | `build_mtsd` | JS 스크립트 1회 호출로 완전한 MTSD 생성 | **신규 보고서 생성** |
| **개별 MCP 도구** (2순위) | `generate_element` 등 | Element/DataSource를 하나씩 생성 | **기존 MTSD 부분 수정/추가** |

> **신규 문서는 `build_mtsd`를 우선 사용합니다.** 스크립트 1회 호출로 ID 자동 생성, 스키마 자동 준수, Group/DataGrid 중첩 처리가 모두 해결됩니다.
>
> ⚠️ **이미 있는 보고서를 `build_mtsd` 로 다시 만들지 않습니다.** 빌더는 정해진 루트 키만 내보내므로 디자이너가 저장한
> `AI_OPTION`(AI 옵션), `Forms[].DesignGroups`(디자인 그룹), 컨트롤의 `StdControlId`(표준 컨트롤 연결), `schModel`, `PersonalConditions` 가 사라집니다.
> 기존 보고서는 `pull_report` 후 `.design.json` 을 부분 수정합니다 (개별 MCP 도구).

### MCP 도구 목록

| MCP 도구 | 용도 |
|----------|------|
| **`build_mtsd`** | **MtsdBuilder 스크립트를 실행하여 완전한 MTSD 문서 생성 (신규 보고서 1순위)** |
| `generate_element` | Element 1개 생성 (기존 문서에 추가할 때). `compact: true`로 간소화 출력 |
| `generate_grid_column` | DataGrid의 GridColumn 배열 생성. `compact: true`로 간소화 출력 |
| `generate_datasource` | DataSource 1개 생성 (기존 문서에 추가할 때). `compact: true`로 간소화 출력 |
| `generate_uuid` | i-AUD 보고서용 UUID 생성 (prefix + 32자리 HEX) |
| `get_boxstyle_list` | BoxStyle 목록 조회 (Style.Type=1 사용 시 Name 키 확인) |
| `save_boxstyle` | BoxStyle 저장/수정 |
| `validate_mtsd` | 완성된 MTSD 또는 .design.json 문서 전체 검증. `format: "design"` 지정 시 간소화 스키마로 검증 |
| `validate_part` | 부분 검증 (Element, DataSource 등 개별 검증). `format: "design"` 지정 시 간소화 스키마로 검증 |
| `fix_mtsd` | MTSD 파일 자동 보정 (파일 경로 입력 → 읽고 수정 후 덮어쓰기) |
| `get_module_list` | 서버 모듈 목록 조회 (WorkFlow 모듈 노드 설정 시 사용) |
| `get_module_params` | 특정 모듈의 파라미터 정의 조회 (WorkFlow 모듈 노드 파라미터 설정 시 사용) |

---

## 2. 신규 문서 생성 — build_mtsd (MtsdBuilder 스크립트)

### 2.1 아키텍처

```
AI → JS 스크립트 작성 (MtsdBuilder API 사용) → build_mtsd MCP 도구가 실행 → MTSD JSON 반환
```

- ID(ReportCode, DataSource Id, Element Id, Form Id) 모두 **자동 생성**
- Position, Style, Border, Font, Color 등 복잡한 스키마 객체 **내부 자동 처리**
- Group 내 Element의 `InGroup`/`ChildElements` **자동 설정**
- DataGrid 컬럼 **인라인 빌드** (addColumn 체이닝)
- SQL 파라미터 **자동 추출** (`@:PARAM`, `:PARAM`, `%:PARAM`)

### 2.1.1 프리셋부터 시작 (get_preset)

CRUD 화면·검색/선택 팝업·트리+그리드·메일 폼·KPI 대시보드는 MCP `get_preset(name)` 이 돌려주는 검증된 MtsdBuilder 스크립트에서 시작한다.
스크립트 상단 `P` 객체(테이블·컬럼·연결코드·이름)만 채워 `build_mtsd` 에 그대로 전달하면 데이터소스·컨트롤·클라이언트 스크립트·서버 스크립트까지 한 번에 나온다.

| 프리셋 | 내용 |
|---|---|
| `crud` | 조회조건 + 편집 그리드 + 조회/신규/삭제/저장 + 서버 스크립트 SAVE(getDMLCommand·트랜잭션) |
| `selection-popup` | 필터 + 그리드 + 확인/취소, ShowReportDialog 콜백으로 선택 행 반환 |
| `tree-grid` | 좌측 Tree(CODE/NAME/PCODE) + 우측 그리드(:VS_CAT_CODE) 더블클릭 연동 |
| `mail-form` | 메일 입력 폼 + 서버 스크립트 SEND_MAIL |
| `executive-dashboard` | 조회조건 바 + KPI 카드 4(숨김 GRD_KPI 운반체) + 차트 2 + 상세 그리드 |

### 2.2 기본 스크립트 예시

```js
const doc = new MtsdBuilder("판매실적 조회");

// DataSource
doc.addDataSource("DS_GRID", "AUD_SAMPLE_DB",
  "SELECT * FROM V_SALES WHERE YMD >= @:VS_YMD_FROM AND YMD <= @:VS_YMD_TO");

// 헤더 그룹
const header = doc.addGroup("GRP_HEADER", {
  dock: "left+right", height: 50, bg: "#F8F9FA",
  border: { thickness: "0,0,1,0", color: "#E0E0E0" }
});
header.addLabel("LBL_TITLE", "판매실적 조회", {
  left: 15, top: 10, width: 200, height: 30,
  font: { size: 16, bold: true, color: "#333333" }
});
header.addButton("BTN_SEARCH", "조회", {
  dock: "right", holdSize: true, width: 80, height: 30, top: 10,
  margin: "0,0,15,0",
  style: { type: 1, boxStyle: "BTN_DEFAULT" }
});
header.addButton("BTN_SAVE", "저장", {
  dock: "right", holdSize: true, width: 80, height: 30, top: 10,
  margin: "0,0,100,0",  // 15 + 80 + 5 = 100 (BTN_SEARCH 오른쪽 공간 확보)
  style: { type: 1, boxStyle: "BTN_DEFAULT" }
});

// 검색 조건 그룹
const search = doc.addGroup("GRP_SEARCH", {
  dock: "left+right", top: 50, height: 45
});
search.addLabel("LBL_PERIOD", "기간", { left: 15, top: 10, width: 40, height: 25 });
search.addCalendarFromTo("CAL_PERIOD", { left: 60, top: 10, width: 280, height: 25 });

// 그리드 (헤더+검색 아래 = top: 95)
const grid = doc.addDataGrid("GRD_MAIN", {
  dock: "left+right+bottom", top: 95, dataSource: "DS_GRID"
});
grid.addColumn("YMD", { header: "일자", width: 100, align: "center" });
grid.addColumn("PRODUCT_NAME", { header: "상품명", width: 150 });
grid.addColumn("QTY", { header: "수량", width: 80, format: "#,##0", align: "right" });
grid.addColumn("AMT", { header: "금액", width: 120, format: "#,##0", align: "right" });

return doc.build();
```

### 2.3 MtsdBuilder API 레퍼런스

#### MtsdBuilder (문서 레벨)

```
new MtsdBuilder(보고서명, opts?)
  ├── addDataSource(name, connection, sql, opts?)  → this
  ├── addVariable(name, value?, type?)             → this
  ├── setScript(text)                              → this
  ├── addServerScript(key, code, {name?, encrypted?}) → this   // ServerScriptText 항목 (RunScript/RunScriptEx 의 Key)
  ├── getReportCode()                              → string
  │
  │  ── Element 추가 메서드 (공통) ──
  ├── addGroup(name, opts?)        → GroupBuilder   (중첩 가능 컨테이너)
  ├── addDataGrid(name, opts?)     → DataGridBuilder (컬럼 체이닝)
  ├── addTreeGrid(name, opts?)     → DataGridBuilder
  ├── addCompactDataGrid(name, opts?) → DataGridBuilder
  ├── addLabel(name, text, opts?)  → this
  ├── addButton(name, text, opts?) → this
  ├── addTextBox(name, opts?)      → this
  ├── addNumberBox(name, opts?)    → this
  ├── addComboBox(name, opts?)     → this
  ├── addMultiComboBox(name, opts?) → this
  ├── addCheckBox(name, text, opts?) → this
  ├── addRadioButton(name, text, opts?) → this
  ├── addCalendar(name, opts?)            → this
  ├── addCalendarYear(name, opts?)        → this
  ├── addCalendarYM(name, opts?)          → this
  ├── addCalendarFromTo(name, opts?)      → this   // 기간(시작~종료) 달력
  ├── addCalendarWeeklyFromTo(name, opts?)→ this   // 주간 기간 달력
  ├── addChart(name, opts?)        → this
  ├── addPieChart(name, opts?)     → this
  ├── addScatterChart(name, opts?) → this
  ├── addPolygonChart(name, opts?) → this
  ├── addOlapGrid(name, opts?)     → this
  ├── addIGrid(name, opts?)        → this
  ├── addImage(name, opts?)        → this
  ├── addMaskTextBox(name, opts?)  → this
  ├── addRichTextBox(name, opts?)  → this
  ├── addPickList(name, opts?)     → this
  ├── addTree(name, opts?)         → this
  ├── addColorSelector(name, opts?) → this
  ├── addSlider(name, opts?)       → this
  ├── addFileUploadButton(name, text?, opts?) → this
  ├── addTab(name, opts?)          → this
  ├── addTableLayout(name, opts?)  → this
  ├── addUserComponent(name, opts?) → this
  ├── addWebContainer(name, opts?) → this
  ├── addDiagramControl(name, opts?) → this
  ├── addSlicer(name, opts?)       → this
  ├── addAddIn(name, opts?)        → this
  ├── addTreeView(name, opts?)     → this
  ├── addElement(type, name, opts?) → this   (범용)
  │
  │  ── WorkFlow 메서드 ──
  ├── setWorkFlow(useEvent?)       → this    (WORK_FLOW 초기화)
  ├── addWorkFlowReportNode(opts?) → this    (Report 이벤트 노드)
  ├── addWorkFlowControlNode(name, controlType, events, opts?) → this
  ├── addWorkFlowModuleNode(id, name, moduleCode, params?, opts?) → this
  ├── addWorkFlowSwitchNode(id, name, params?, opts?) → this
  ├── addWorkFlowLink(from, to, opts?) → this
  │   → WorkFlow 상세는 /iaud-processbot-guide 스킬 참조
  │
  ├── build()  → 완전한 MTSD JSON
  └── toJSON() → build() alias
```

#### GroupBuilder (그룹 컨테이너)

```
// addGroup()이 반환하는 빌더
GroupBuilder
  ├── addLabel / addButton / ... (MtsdBuilder와 동일한 Element 메서드)
  ├── addGroup(name, opts?) → GroupBuilder (중첩 그룹)
  ├── addDataGrid(name, opts?) → DataGridBuilder
  └── end() → 부모 반환 (체이닝 계속)
```

- 내부적으로 자식 Element에 `InGroup: 그룹ID` 자동 설정
- 그룹의 `ChildElements[]`에 자동 추가

#### DataGridBuilder (그리드 컬럼 빌더)

```
// addDataGrid() / addTreeGrid() / addCompactDataGrid()가 반환하는 빌더
DataGridBuilder
  ├── addColumn(name, opts?) → this
  └── end() → 부모 반환
```

**addColumn 옵션:**
| 옵션 | 설명 | 예시 |
|------|------|------|
| `header` | 표시명 (생략 시 name) | `"판매ID"` |
| `width` | 너비 (기본 100) | `150` |
| `type` | 컬럼 타입 | `"text"`, `"checkbox"`, `"combo"` |
| `align` | 텍스트 정렬 | `"left"`, `"center"`, `"right"` |
| `format` | 숫자 포맷 | `"#,##0"` |
| `editable` | 편집 가능 | `true` |
| `visible` | 표시 여부 | `false` |

### 2.4 공통 옵션 (모든 Element에 적용)

| 옵션 | 설명 | 예시 |
|------|------|------|
| `left, top, width, height` | 위치/크기 | `{ left: 10, top: 5, width: 200, height: 30 }` |
| `dock` | Docking 단축 표기 | `"left+right"`, `"fill"`, `"left+right+bottom"` |
| `margin` | Docking Margin | `"0,0,15,0"` |
| `holdSize` | HoldSize | `true` |
| `bg` | 배경색 (자동으로 Style.Type=2) | `"#F8F9FA"` |
| `border` | 테두리 | `{ thickness: "0,0,1,0", color: "#E0E0E0", radius: "4,4,4,4" }` |
| `font` | 폰트 | `{ size: 14, bold: true, color: "#333", align: "center" }` |
| `color` | 텍스트 색상 (font.color 단축) | `"#333333"` |
| `visible` | 표시 여부 | `false` |
| `style` | Style 직접 지정 | `{ type: 1, boxStyle: "BTN_DEFAULT" }` |
| `icon` | 글자 앞·뒤 아이콘 (**Button, Label 만**). Style.Type 을 바꾸지 않음 | `"search"`, `{ name: "file-xlsx", position: "back" }` |
| `dataSource` | DataSource Name 바인딩 | `"DS_GRID"` |

> **스타일 자동 처리**: `bg`, `border`, `font`, `color` 중 하나라도 지정하면 자동으로 `Style.Type=2`(Custom)로 설정됩니다. `style: { type: 1, boxStyle: "..." }` 지정 시 BoxStyle 참조로 설정됩니다.

### 2.5 build_mtsd 호출 후 워크플로우

```
1. build_mtsd 호출 → MTSD JSON 반환
2. 반환된 JSON을 .mtsd 파일로 Write
3. fix_mtsd 실행 (자동 보정)
4. validate_part 또는 validate_mtsd로 검증
5. save_report → run_designer로 결과 확인
```

### 2.6 다양한 레이아웃 예시

#### 좌우 분할 레이아웃 (트리 + 그리드)

```js
const doc = new MtsdBuilder("조직별 실적 조회");

doc.addDataSource("DS_TREE", "AUD_SAMPLE_DB",
  "SELECT ORG_CODE, ORG_NAME, PARENT_CODE FROM CM_ORG");
doc.addDataSource("DS_GRID", "AUD_SAMPLE_DB",
  "SELECT * FROM V_PERFORMANCE WHERE ORG_CODE = @:VS_ORG_CODE");

// 좌측 트리 (고정 너비 250px)
doc.addTreeView("TRV_ORG", {
  dock: "left+right+bottom", width: 250, dataSource: "DS_TREE",
  margin: "0,0,0,0"
});

// 우측 그리드 (나머지 영역)
const grid = doc.addDataGrid("GRD_PERF", {
  dock: "left+right+bottom", dataSource: "DS_GRID",
  margin: "255,0,0,0"  // 좌측 트리 영역 피해서 배치
});
grid.addColumn("EMP_NAME", { header: "직원명", width: 100 });
grid.addColumn("SALES_AMT", { header: "매출액", format: "#,##0", align: "right" });

return doc.build();
```

#### 차트 + 그리드 대시보드

```js
const doc = new MtsdBuilder("매출 대시보드");

doc.addDataSource("DS_CHART", "AUD_SAMPLE_DB",
  "SELECT YM, SUM(AMT) AS TOTAL_AMT FROM V_SALES GROUP BY YM ORDER BY YM");
doc.addDataSource("DS_DETAIL", "AUD_SAMPLE_DB",
  "SELECT * FROM V_SALES WHERE YM = @:VS_YM");

// 상단 차트 영역
doc.addChart("CHT_TREND", {
  dock: "left+right", height: 300, dataSource: "DS_CHART"
});

// 하단 상세 그리드
const grid = doc.addDataGrid("GRD_DETAIL", {
  dock: "left+right+bottom", top: 305, dataSource: "DS_DETAIL"
});
grid.addColumn("YMD", { header: "일자", width: 100, align: "center" });
grid.addColumn("PRODUCT", { header: "상품", width: 150 });
grid.addColumn("AMT", { header: "금액", format: "#,##0", align: "right" });

return doc.build();
```

---

## 3. 기존 문서 부분 수정 — 개별 MCP 도구

기존 MTSD 파일에 Element나 DataSource를 추가할 때는 개별 MCP 도구를 사용합니다.

### 3.1 generate_element — Element 생성

간소화된 입력으로 스키마 준수 Element JSON을 생성합니다.
`.design.json`에 추가할 때는 `compact: true`를 지정하면 기본값이 제거된 간소화 출력을 받을 수 있습니다.

| 입력 | 설명 | 예시 |
|------|------|------|
| `type` | Element 타입 (필수) | `"Label"`, `"Button"`, `"DataGrid"` |
| `id` | Element ID (생략 시 자동) | `"LBL_TTL"` |
| `text` | 텍스트 (Label→Text, Button→Value) | `"판매실적 조회"` |
| `position` | 위치/크기 | `{ "left": 15, "top": 12, "width": 200, "height": 30 }` |
| `docking` | 도킹 단축 | `"left"`, `"left+right"`, `"fill"` |
| `font` | 폰트 단축 | `{ "size": 16, "bold": true, "color": "#333" }` |
| `background` | 배경색 | `"#F5F5F5"` |
| `border` | 테두리 | `"solid 1px #DDD"`, `"none"` |
| `color` | 텍스트 색상 | `"#333333"` |
| `icon` | 글자 앞·뒤 아이콘 (Button, Label 만. 섹션 8 "아이콘" 참조) | `"search"`, `{ "name": "download", "position": "back" }` |

**사용 예시:**
```
generate_element({
  type: "Label",
  id: "LBL_TTL",
  text: "판매실적 조회",
  position: { left: 15, top: 12, width: 200, height: 30 },
  font: { size: 16, bold: true, color: "#333333" },
  docking: "left",
  compact: true    // .design.json용 간소화 출력 (기본값 속성 제거)
})
```

### 3.2 generate_grid_column — GridColumn 배열 생성

```
generate_grid_column({
  columns: [
    { name: "CHK", header: "선택", type: "checkbox", width: 50 },
    { name: "SALES_ID", header: "판매ID", width: 100, align: "center" },
    { name: "CUST_NAME", header: "고객명", width: 150 },
    { name: "UNIT_PRICE", header: "단가", width: 100, format: "#,##0", align: "end" },
    { name: "USE_YN", header: "사용", type: "combo", definedItems: "Y;사용|N;미사용" }
  ],
  compact: true    // .design.json용 간소화 출력 (Validator, 기본 Width/KeyType 등 제거)
})
```

- `type` → `ColumnType`: `text` 1, `checkbox` 2, `number` 3, `combo` 4, `date` 5, `mask` 6, `image` 8, `multiline` 9, `trendline` 10, `singlebarchart` 11, `colorpicker` 12, `time` 15
- `definedItems` 형식은 `"값;표시|값;표시"` 입니다 (항목 구분 `|`, 값·표시 구분 `;`)
- 정렬은 `start`(왼쪽) / `center` / `end`(오른쪽) 로 저장됩니다. `left` / `right` 로 넘겨도 자동 변환됩니다
- 숫자 서식(`#,##0` 등)을 주면 `DataType: 0`(Numeric)과 오른쪽 정렬이 자동 설정됩니다
- `keyType`: 0 None, 1 NotNull, 2 Nullable, 3 Primary

### 3.3 generate_datasource — DataSource 생성

```
generate_datasource({
  name: "GRD_SALES",
  connection: "AUD_SAMPLE_DB",
  sql: "SELECT SP.SALES_ID FROM SM_SALES_PERFORMANCE SP WHERE SP.SALES_DATE >= @:VS_YMD_FROM",
  columns: [
    { name: "SALES_ID", type: "string" },
    { name: "SALES_DATE", type: "string" }
  ],
  compact: true    // .design.json용 간소화 출력 (빈 SQL 등 기본값 제거)
})
```

- `params` 생략 시 SQL에서 `@:PARAM`, `:PARAM`, `%:PARAM` 패턴 자동 추출
- Id는 `DS` + 32자리 HEX로 자동 생성

### 3.3.1 ID 생성 규칙 (개별 도구 사용 시)

개별 MCP 도구로 Element를 추가할 때 ID는 `{타입접두사} + 32자리 대문자 HEX` 형식입니다. `generate_uuid` 도구를 사용하세요.

```
# 여러 prefix 일괄 생성
generate_uuid { items: [
  { prefix: "DS", count: 2 },
  { prefix: "Label", count: 3 },
  { prefix: "Button", count: 1 }
]}
```

> **build_mtsd 사용 시에는 ID가 자동 생성**되므로 generate_uuid가 필요 없습니다.

---

## 4. Docking 레이아웃 패턴

### 4.1 Docking 동작 원리

Docking은 컨트롤의 가장자리를 **부모 컨트롤 영역의 가장자리에 맞추는** 자동 맞춤 기능입니다.

- `Left: true` → 컨트롤의 왼쪽 가장자리를 부모의 왼쪽에 맞춤
- `Right: true` → 컨트롤의 오른쪽 가장자리를 부모의 오른쪽에 맞춤
- `Top: true` → 컨트롤의 **상단을 부모의 상단(0)**에 맞춤
- `Bottom: true` → 컨트롤의 **하단을 부모의 하단**에 맞춤

> **주의**: `Top: true`는 컨트롤의 Top 위치를 유지하는 것이 아니라, **부모 영역의 Top(0)에 맞추는 것**입니다. 마찬가지로 `Bottom: true`는 부모의 Bottom에 맞춥니다. 따라서 `fill`(모두 true)을 사용하면 부모 영역 전체를 덮게 됩니다.

### 4.2 기본 패턴

| 도킹 | Left | Right | Top | Bottom | 용도 |
|------|------|-------|-----|--------|------|
| `"none"` | F | F | F | F | 고정 위치/크기 |
| `"left"` | T | F | F | F | 왼쪽 고정 |
| `"right"` | F | T | F | F | 오른쪽 고정 |
| `"left+right"` | T | T | F | F | 좌우 확장 (헤더, 검색바, 고정 높이 그룹) |
| `"left+right+bottom"` | T | T | F | T | 좌우 확장 + 하단 채움 (**그리드, 본문 영역**) |
| `"fill"` | T | T | T | T | 부모 영역 전체 채움 (단독 배치 시만 사용) |
| `"bottom"` | F | F | F | T | 하단 고정 |

### 4.3 일반적인 화면 레이아웃

```
┌─────────────────────────────────────────┐
│  GRP_HEADER (docking: "left+right")     │  고정 높이 55
│  ├─ LBL_TTL (제목)                       │  Top: false
│  └─ BTN_SEARCH, BTN_SAVE (버튼)          │  Bottom: false
├─────────────────────────────────────────┤
│  GRP_SEARCH (docking: "left+right")     │  고정 높이 60~80
│  ├─ LBL_FROM, CAL_FROM (조건 1)          │  Top: false
│  └─ LBL_TO, CAL_TO (조건 2)              │  Bottom: false
├─────────────────────────────────────────┤
│  GRD_MAIN (docking: "left+right+bottom")│  나머지 영역
│  DataGrid                               │  Top: false ← 상단 위치 유지
│                                         │  Bottom: true ← 하단으로 확장
└─────────────────────────────────────────┘
```

### 4.4 Docking 선택 가이드

| 배치 유형 | 올바른 Docking | 설명 |
|-----------|---------------|------|
| 상단 고정 높이 그룹 (헤더, 검색바) | Left+Right | 좌우만 확장, 높이/위치 고정 |
| 하단 고정 높이 그룹 (푸터, 버튼바) | Left+Right+Bottom | 좌우 확장 + 하단 고정, 높이 고정 |
| 그리드/본문 (위에 헤더 있음) | **Left+Right+Bottom** | 좌우 확장 + 하단까지 채움, Top은 false로 상단 위치 유지 |
| 그리드/본문 (단독 배치) | fill | 부모 전체 채움 (위에 다른 요소가 없을 때만) |
| 그룹 내 고정 위치 컨트롤 | none | Label, Button 등 고정 크기 컨트롤 |

> **흔한 실수**: 헤더/검색바 아래에 그리드를 배치할 때 `fill`(모두 true)을 사용하면 그리드가 부모 전체를 덮어 헤더를 가립니다. 반드시 `Top: false`로 설정하여 그리드의 상단 위치를 유지해야 합니다.

### 4.5 Docking 부속 속성

Docking 객체에는 방향(Left/Right/Top/Bottom) 외에 추가 속성이 있습니다.

#### Margin — 부모 영역 안쪽 여백

도킹이 활성화된 방향에 대해 부모 가장자리와 컨트롤 사이의 **안쪽 여백(padding)**을 설정합니다.

- **형식**: `"Left,Top,Right,Bottom"` (픽셀 단위, 쉼표 구분 문자열)
- **기본값**: `"0,0,0,0"` (여백 없음)

```
부모 영역
┌──────────────────────────────────┐
│  ← Left margin                  │
│  ┌────────────────────────────┐  │
│  │  컨트롤 (도킹 적용)        │  │ ↑ Top margin
│  │                            │  │
│  │                            │  │
│  └────────────────────────────┘  │ ↓ Bottom margin
│                   Right margin → │
└──────────────────────────────────┘
```

**사용 예시:**

| Margin 값 | 의미 | 용도 |
|-----------|------|------|
| `"0,0,0,0"` | 여백 없음 | 기본값, 부모 가장자리에 딱 맞춤 |
| `"20,0,20,20"` | 좌·우·하 20px 여백 | 그리드에 좌우·하단 간격 부여 |
| `"20,75,20,20"` | 좌 20, 상 75, 우 20, 하 20 | 상단 헤더 영역(75px)을 피해 배치 |
| `"5,5,5,5"` | 전체 5px 여백 | 그룹 내부 컨트롤 균일 간격 |

#### HoldSize — Right/Bottom 도킹 시 크기 고정 (위치만 이동)

- **타입**: `boolean` (기본값: `false`)
- `false`: 도킹 방향으로 컨트롤이 **늘어남** (기본 동작)
- `true`: 컨트롤의 원래 Width/Height를 **유지**하고, 도킹 방향의 가장자리에 **위치만 이동**

> **핵심**: `HoldSize: true`는 **Right 또는 Bottom 도킹에서만** 사용합니다. 우측/하단 가장자리를 기준으로 위치를 잡으면서 Width/Height를 고정할 때 씁니다.
>
> **주의**: Left/Top 도킹에서는 HoldSize를 사용하지 않습니다. Left/Top은 좌측/상단 기준이므로 위치가 자연스럽게 고정되고, Height/Width도 반대편 도킹(Bottom/Right)이 false이면 자동으로 유지됩니다.
>
> - **잘못된 예**: `Top: true, HoldSize: true` → HoldSize 불필요, `HoldSize: false`로 변경
> - **잘못된 예**: `Left: true, Right: false, HoldSize: true` → Left 기준이므로 HoldSize 불필요
> - **올바른 예**: `Right: true, HoldSize: true` → 우측 기준 고정 너비
> - **올바른 예**: `Bottom: true, HoldSize: true` → 하단 기준 고정 높이

**사용 예시:**

```
화면 너비 변경 시 HoldSize 동작 비교:

HoldSize: false (기본) — 크기가 늘어남
┌─────────────────────────────┐
│ [=========버튼=========]  ← │  Right: true → 우측에 맞추며 너비 확장
└─────────────────────────────┘

HoldSize: true — 위치만 이동
┌─────────────────────────────┐
│                    [버튼]  ← │  Right: true → 우측에 맞추되 원래 크기 유지
└─────────────────────────────┘
```

```json
// 버튼을 항상 우측에서 20px 떨어진 위치에 고정 (크기 변경 없이 이동만)
"Docking": { "Right": true, "HoldSize": true, "Margin": "0,0,20,0" }

// 패널을 우측에 도킹하되 원래 너비(460px) 유지
"Docking": { "Right": true, "Top": true, "Bottom": true, "HoldSize": true, "Margin": "20,75,20,20" }
```

**주요 활용 패턴:**

| 패턴 | 설정 | 용도 |
|------|------|------|
| 우측 고정 버튼 | `Right: true, HoldSize: true` | 조회/저장 버튼을 항상 화면 우측에 배치 |
| 우측 고정 패널 | `Right: true, Top: true, Bottom: true, HoldSize: true` | 상세 패널을 우측에 고정 너비로 배치 |
| 하단 고정 버튼 | `Bottom: true, HoldSize: true` | 버튼을 항상 하단에 배치 (높이 유지) |

#### 우측 버튼 다중 배치 — Margin 누적 계산 (필수)

> **흔한 실수**: 여러 버튼을 `Right: true, HoldSize: true`로 우측 도킹하면 **모두 같은 위치에 겹칩니다.** 각 버튼의 `Margin`에서 Right 값을 누적해야 합니다.

**Margin 계산 공식**: 각 버튼의 Right Margin = `이전 버튼들의 (Width + 간격)의 합 + 기본 여백`

```
우측 정렬 버튼 3개 배치 예시 (오른쪽→왼쪽 순서):

               [전체 접기]     [전체 펼침]     [조회]
               90px           90px           80px
               ├─ gap 5px ──┤├─ gap 5px ──┤├─ 15px ─┤ (우측 여백)

BTN_SEARCH  (80px):  Margin "0,0,15,0"    → 우측 15px 여백
BTN_EXPAND  (90px):  Margin "0,0,100,0"   → 15 + 80 + 5(gap) = 100
BTN_COLLAPSE(90px):  Margin "0,0,195,0"   → 100 + 90 + 5(gap) = 195
```

**build_mtsd 코드 예시:**

```js
// 우측 버튼 3개 — Margin으로 간격 확보 (오른쪽부터 누적)
header.addButton("BTN_SEARCH", "조회", {
  dock: "right", holdSize: true, width: 80, height: 30, top: 10,
  margin: "0,0,15,0",   // 기본 우측 여백 15px
  style: { type: 1, boxStyle: "BTN_DEFAULT" }
});
header.addButton("BTN_EXPAND", "전체 펼침", {
  dock: "right", holdSize: true, width: 90, height: 30, top: 10,
  margin: "0,0,100,0",  // 15 + 80 + 5(간격) = 100
  style: { type: 1, boxStyle: "BTN_DEFAULT" }
});
header.addButton("BTN_COLLAPSE", "전체 접기", {
  dock: "right", holdSize: true, width: 90, height: 30, top: 10,
  margin: "0,0,195,0",  // 100 + 90 + 5(간격) = 195
  style: { type: 1, boxStyle: "BTN_DEFAULT" }
});
```

> **MTSD JSON에서도 동일**: `Docking.Margin`의 Right(세 번째) 값을 누적 계산합니다.

#### MinWidth / MinHeight — 최소 크기

- **타입**: `number` (기본값: `0`)
- 도킹으로 크기가 줄어들 때 이 값 이하로는 줄어들지 않음
- 화면 축소 시 컨트롤이 너무 작아지는 것을 방지

---

## 5. Element 타입별 최소 패턴

> **참고**: 아래 패턴은 `.mtsd`(전체 MTSD) 형식입니다. `.design.json`에서는 **기본값이 생략**되므로 훨씬 간결합니다.
> 예를 들어 Label의 `.design.json` 형식은:
> ```json
> { "Type": "Label", "Id": "LBL_TTL", "Name": "LBL_TTL",
>   "Position": { "Left": 15, "Top": 12, "Width": 200, "Height": 30 },
>   "Text": "제목" }
> ```
> MCP 도구에서 `compact: true`를 사용하면 이 간소화 형식으로 출력됩니다.

### 5.1 Label

```json
{
  "Type": "Label", "Id": "LBL_TTL", "Name": "LBL_TTL",
  "Position": { "Left": 15, "Top": 12, "Width": 200, "Height": 30, "ZIndex": 1, "TabIndex": 0,
    "Docking": { "Left": false, "Right": false, "Top": false, "Bottom": false, "Margin": "0,0,0,0", "HoldSize": false, "MinWidth": 0, "MinHeight": 0 }
  },
  "Style": { "Type": 0, "BoxStyle": "", "Background": {}, "Border": { "CornerRadius": "0,0,0,0", "LineType": "none", "Thickness": "0,0,0,0" } },
  "LanguageCode": "", "Text": "제목", "Cursor": "default", "Formula": "",
  "UseTextOverflow": false, "UseAutoLineBreak": false, "LineSpacing": 1.2, "HasLineSpacing": true,
  "MxBinding": "", "MxBindingUseStyle": false
}
```

### 5.2 Button

```json
{
  "Type": "Button", "Id": "BTN_SEARCH", "Name": "BTN_SEARCH",
  "Position": { "Left": 10, "Top": 10, "Width": 80, "Height": 30, "ZIndex": 1, "TabIndex": 0,
    "Docking": { "Left": false, "Right": false, "Top": false, "Bottom": false, "Margin": "0,0,0,0", "HoldSize": false, "MinWidth": 0, "MinHeight": 0 }
  },
  "Style": { "Type": 0, "BoxStyle": "", "Background": {}, "Border": { "CornerRadius": "0,0,0,0", "LineType": "none", "Thickness": "0,0,0,0" } },
  "LanguageCode": "", "Value": "조회", "Cursor": "pointer", "HasNewRadius": true
}
```

### 5.3 DataGrid (최소)

```json
{
  "Type": "DataGrid", "Id": "GRD_MAIN", "Name": "GRD_MAIN",
  "Position": { "Left": 0, "Top": 100, "Width": 800, "Height": 400, "ZIndex": 1, "TabIndex": 0,
    "Docking": { "Left": true, "Right": true, "Top": false, "Bottom": true, "Margin": "0,0,0,0", "HoldSize": false, "MinWidth": 0, "MinHeight": 0 }
  },
  "Style": { "Type": 0, "BoxStyle": "", "Background": {}, "Border": { "CornerRadius": "0,0,0,0", "LineType": "none", "Thickness": "0,0,0,0" } },
  "CellMargin": "5,5,5,5", "Columns": [],
  "AutoRefresh": false, "DoRefresh": true, "DoExport": true,
  "ColumnHeaderHeight": 28, "RowHeight": 24, "ShowHeader": 3, "SelectRule": 2,
  "FontFamily": "inherit", "FontSize": 12
}
```

### 5.4 Group (컨테이너)

```json
{
  "Type": "Group", "Id": "GRP_HEADER", "Name": "GRP_HEADER",
  "Position": { "Left": 0, "Top": 0, "Width": 800, "Height": 55, "ZIndex": 1, "TabIndex": 0,
    "Docking": { "Left": true, "Right": true, "Top": false, "Bottom": false, "Margin": "0,0,0,0", "HoldSize": false, "MinWidth": 0, "MinHeight": 0 }
  },
  "Style": { "Type": 0, "BoxStyle": "", "Background": {}, "Border": { "CornerRadius": "0,0,0,0", "LineType": "none", "Thickness": "0,0,0,0" } },
  "ChildElements": []
}
```

### 5.5 ComboBox

```json
{
  "Type": "ComboBox", "Id": "CMB_STATUS", "Name": "CMB_STATUS",
  "Position": { "Left": 100, "Top": 10, "Width": 150, "Height": 25, "ZIndex": 1, "TabIndex": 0,
    "Docking": { "Left": false, "Right": false, "Top": false, "Bottom": false, "Margin": "0,0,0,0", "HoldSize": false, "MinWidth": 0, "MinHeight": 0 }
  },
  "Style": { "Type": 0, "BoxStyle": "", "Background": {}, "Border": { "CornerRadius": "0,0,0,0", "LineType": "none", "Thickness": "0,0,0,0" } },
  "DataSource": "", "Value": "", "Text": "", "InitType": 0, "RefreshType": 1,
  "IsReadOnly": false, "SortType": 0, "AutoRefresh": false, "DoRefresh": false, "AfterRefresh": "",
  "UseAllItems": false, "UseAllItemsText": "", "DisplayType": 0,
  "DataSourceInfo": { "LabelField": "", "ValueField": "" }, "InitValue": ""
}
```

---

## 6. 전체 생성 워크플로우

> **필수 규칙**: `.design.json`, `.mtsd` 또는 `.sc` 파일을 생성하거나 수정할 때마다 반드시 **`fix_mtsd` → `validate_part`(또는 `validate_mtsd`)** 순서로 실행합니다. 속성 타입 오류(예: array를 string으로 기입)나 필수 속성 누락은 MCP 검증으로만 확인할 수 있습니다.
> **참고**: `.design.json`은 `.mtsd`와 동일한 JSON 구조이지만, **기본값이 생략**되고 스크립트/SQL이 파일 경로 참조로 대체된 간소화 개발용 파일입니다. AI는 `.design.json`을 우선 사용하며, 기본값과 동일한 속성은 생략합니다.

### 워크플로우 A: 신규 문서 — build_mtsd (권장)

```
Step 1: build_mtsd 호출 (MtsdBuilder 스크립트 전달)
         → 완전한 MTSD JSON 반환 (ID, 스키마 자동 처리)
Step 2: 반환된 JSON을 .design.json 파일로 Write (없으면 .mtsd)
Step 3: fix_mtsd 실행 (DataSource Name→Id 참조 보정 등)
Step 4: validate_part로 파트별 검증 (Forms, DataSources). .design.json이면 format: "design" 사용
Step 5: save_report → run_designer로 결과 확인
```

### 워크플로우 B: 기존 문서 부분 수정 — 개별 MCP 도구

```
Step 1: 기존 .design.json 파일 Read (없으면 .mtsd/.sc)
Step 2: generate_element / generate_datasource / generate_grid_column으로 추가할 요소 생성
         .design.json 대상이면 compact: true 사용
Step 3: 기존 JSON에 병합하여 Edit/Write
Step 4: fix_mtsd 실행 (자동 보정)
Step 5: validate_part로 파트별 검증 → 오류 발견 시 수정
         .design.json 대상이면 format: "design" 사용
```

### fix_mtsd 상세

```
fix_mtsd({ path: "D:/reports/sample/REPXXXXXXXX.mtsd" })
```

- **입력**: MTSD 파일의 **전체 경로** (디스크에 저장된 파일 대상)
- **동작**: 파일을 읽어 보정 규칙을 적용한 뒤 **파일을 덮어씁니다**
- **보정 규칙**:
  - DataSource Name→Id 참조 보정
  - OlapGrid DataSource 기반 Fields 자동 생성
  - Enum/Range 값 범위 초과 보정
  - Style.Type 자동 보정 (커스텀 색상인데 Type=0이면 Type=2로 변경)
- **반환값**: `{ fixed: boolean, fixCount: number, fixes: string[], errors: string[] }`

> **중요**: `fix_mtsd`는 파일을 직접 수정하므로 반드시 Write/Edit 이후에 실행하세요. `.design.json`과 `.mtsd` 모두 동일하게 처리됩니다.

> **주의**: `validate_mtsd`(전체 검증)는 대용량 문서에서 AJV 성능 이슈로 타임아웃될 수 있습니다. 이 경우 `validate_part`로 파트별 검증을 권장합니다.

> **`.design.json` 검증 시**: `validate_mtsd`와 `validate_part`에 `format: "design"`을 지정하면 간소화 스키마(기본값 생략 허용)로 검증합니다. `.mtsd` 파일은 기본값(`format: "mtsd"`)을 사용합니다.
> ```
> # .design.json 검증 예시
> validate_part { partName: "Forms", data: <Forms 배열>, format: "design" }
> validate_mtsd { document: <전체 문서>, format: "design" }
> ```

---

## 7. DataSource SQL 패턴

> SQL 파라미터 바인딩의 상세 규칙(변수 접두사, 특수 지시자, IN절, Dynamic SQL 등)은 **`/iaud-sql-guide`** 스킬을 참조하세요.

### 주요 바인딩 요약

```sql
SELECT * FROM TABLE
WHERE STATUS = :VS_STATUS              -- 문자열 바인딩 (자동 따옴표 처리)
  AND AMOUNT > :VN_MIN_AMT             -- 숫자 바인딩 (따옴표 없이 값 그대로)
  AND YMD >= @:VS_YMD_FROM             -- @: 빈 값이면 해당 라인 삭제
  AND NAME LIKE %:VS_KEYWORD%          -- %: LIKE 와일드카드 자동 포함
  AND USER_CODE = :VS_USER_CODE$       -- $: 서버 세션(인증) 값 사용
```

| 접두사/지시자 | 설명 |
|-------------|------|
| `:VS_` | 문자열 변수 (자동 따옴표 `'` 감싸짐) |
| `:VN_` | 숫자 변수 (따옴표 없이 값 그대로 치환) |
| `@:` | 빈 값이면 해당 **라인 전체를 삭제** (선택적 조건) |
| `%:` | LIKE 검색 와일드카드 자동 포함 |
| `$` (접미사) | 클라이언트 값 대신 **서버 세션 값** 사용 |

---

## 8. Style.Type과 커스텀 색상 규칙

### Style.Type 값과 동작

| Type | 이름 | 동작 |
|------|------|------|
| `0` | **Skin** | 스킨/테마 스타일 적용. **Background/Border/Font의 커스텀 색상이 무시됨** |
| `1` | **BoxStyle** | `Style.BoxStyle`에 지정한 박스스타일 적용 |
| `2` | **Custom** | Background/Border/Font의 **개별 색상값이 화면에 적용됨** |

### 핵심 규칙

> **배경색, 테두리, 폰트 색상을 커스텀할 때 반드시 `Style.Type`을 `2`(Custom)으로 설정해야 합니다.**
> Type이 `0`(Skin)이면 Background/Border/Font에 어떤 값을 설정해도 화면에 반영되지 않습니다.

### 올바른 예시 — 배경색을 파란색으로 변경

```json
"Style": {
  "Type": 2,
  "BoxStyle": "",
  "Background": { "Color": { "R": 0, "G": 100, "B": 200, "A": 255 } },
  "Border": { "CornerRadius": "0,0,0,0", "LineType": "none", "Thickness": "0,0,0,0" },
  "Font": {
    "Color": { "R": 255, "G": 255, "B": 255, "A": 255 },
    "Size": 12, "Family": "맑은 고딕", "Bold": false, "Italic": false,
    "UnderLine": false, "HorizontalAlignment": "center", "VerticalAlignment": "middle"
  }
}
```

### 잘못된 예시 — Type이 0이면 색상 무시됨

```json
"Style": {
  "Type": 0,
  "Background": { "Color": { "R": 0, "G": 100, "B": 200, "A": 255 } }
}
```
이 경우 배경색이 파란색으로 설정되어 있지만, Type이 `0`(Skin)이므로 실제 화면에는 스킨 기본 색상이 표시됩니다.

> **자동 보정**: `fix_mtsd`는 Background/Border/Font에 커스텀 색상이 설정되어 있는데 Type이 `0`(Skin)이면 자동으로 `2`(Custom)으로 보정합니다.

### BoxStyle (Type=1) 사용법

**BoxStyle**은 CSS 파일처럼 **서버에서 공통으로 관리되는 스타일 세트**입니다.
배경색, 테두리(색상/두께/라운드), 폰트(크기/굵기/색상/정렬)를 하나의 키(Name)로 묶어 관리하며, 여러 보고서에서 동일한 디자인을 일관되게 적용할 수 있습니다.
사용자가 서버 관리 화면에서 기존 BoxStyle을 수정하거나 새로운 BoxStyle을 추가할 수 있으므로, **반드시 `get_boxstyle_list` MCP 도구로 현재 서버의 BoxStyle 목록을 조회**하여 Name 키를 확인한 뒤 사용하세요.

**기본 BoxStyle 목록과 시각적 속성**:

| StyleName | 용도 | 배경 | 테두리 | 폰트 |
|-----------|------|------|--------|------|
| **Button Default** | 버튼 기본 | 밝은 회색(249,249,251) | 회색 solid 1px, 둥근모서리 4px | Bold 12px, 검정(48,48,49), 중앙정렬 |
| **Button Hover** | 버튼 마우스오버 | 연보라(238,238,243) | 회색 solid 1px, 둥근모서리 4px | Bold 12px, 검정, 중앙정렬 |
| **Button Disabled** | 버튼 비활성 | 진회색(218,218,222) | 회색 solid 1px, 둥근모서리 4px | Bold 13px, 연회색(170,170,172), 중앙정렬 |
| **Tab Default** | 탭 기본 | 투명 | 투명, 하단 3px | 13px, 회색(115,115,119), 중앙정렬 |
| **Tab Hover** | 탭 마우스오버 | 투명 | 파란색(66,97,242) 하단 1px | 13px, 회색, 중앙정렬 |
| **Tab Active** | 탭 활성 | 투명 | 파란색(66,97,242) 하단 3px | Bold 13px, 검정, 중앙정렬 |
| **Label Default** | 레이블 기본 | 투명 | 없음 | 12px, 검정(48,48,49), 중앙정렬 |
| **Textbox Default** | 텍스트박스 기본 | 흰색 | 회색 solid 1px, 둥근모서리 2px | 12px, 검정, 좌측정렬 |
| **Textbox Disabled** | 텍스트박스 비활성 | 연회색(230,230,234) | 회색 solid 1px, 둥근모서리 2px | 12px, 연회색(170,170,172), 좌측정렬 |
| **Infomation** | 정보 표시 영역 | 흰색 | 파란색(126,155,246) solid 1px | 12px, 회색(115,115,119), 중앙정렬 |
| **Header Title Active** | 헤더 타이틀 | 밝은 회색(249,249,251) | 회색 하단 1px | Bold 14px, 검정, 좌측정렬 |
| **Dialog Header** | 다이얼로그 헤더 | 어두운 회색(96,96,98) | 없음, 상단 둥근모서리 4px | Bold 14px, 흰색, 좌측정렬 |

> **주의**: 위 목록은 기본 제공되는 BoxStyle이며, Name(키) 값은 서버 환경마다 다를 수 있습니다. 사용자가 추가한 커스텀 BoxStyle도 있을 수 있으므로, 반드시 `get_boxstyle_list`로 조회한 Name을 사용하세요.

**BoxStyle 적용 예시**:

```json
"Style": {
  "Type": 1,
  "BoxStyle": "BTN_DEFAULT"
}
```

**새 BoxStyle 생성 (save_boxstyle)**:

기존 BoxStyle에 원하는 스타일이 없으면 `save_boxstyle`로 새로 만들 수 있습니다. 단일 객체 또는 배열로 여러 개를 한 번에 저장할 수 있습니다. Name은 StyleName 기반의 식별자(영문, 숫자, `_` 조합)로 지정합니다.

```
# 1. Name 결정 (StyleName 기반, UNIQUE)
StyleName "Card Header Blue" → Name: "CARD_HEADER_BLUE"

# 2. BoxStyle 저장
save_boxstyle {
  boxStyle: {
    "Name": "CARD_HEADER_BLUE",
    "StyleName": "Card Header Blue",
    "Background": { "ColorR": 66, "ColorG": 97, "ColorB": 242, "ColorA": 1 },
    "Border": {
      "ColorR": 50, "ColorG": 80, "ColorB": 220, "ColorA": 1,
      "CornerRadius": "4,4,0,0", "LineType": "solid", "Thickness": "0,0,0,0"
    },
    "Font": {
      "Bold": true, "ColorR": 255, "ColorG": 255, "ColorB": 255, "ColorA": 1,
      "Family": "inherit", "HorizontalAlignment": "left",
      "Italic": false, "Size": 14, "UnderLine": false, "VerticalAlignment": "middle"
    }
  }
}

# 3. Element에 적용
"Style": { "Type": 1, "BoxStyle": "CARD_HEADER_BLUE" }
```

> 기존 BoxStyle을 수정하려면 `get_boxstyle_list`로 조회한 Name을 그대로 사용하여 `save_boxstyle`을 호출하면 됩니다.

**사용 시점 판단**:
- 기본 컨트롤 스타일(버튼, 탭, 텍스트박스 등) → **Type=1 (BoxStyle)** 권장 (서버 공통 디자인 일관성)
- 사용자가 특정 색상을 직접 지정 → **Type=2 (Custom)** 사용
- 여러 보고서에서 재사용할 커스텀 스타일 → `save_boxstyle`로 새 BoxStyle 생성 후 **Type=1** 적용

### 아이콘 (Style.Font.FontIcon) — 버튼과 라벨

Button 과 Label 은 글자 앞이나 뒤에 아이콘을 붙일 수 있고, 값은 `Style.Font.FontIcon` 에 저장됩니다.
**아이콘은 Style.Type 과 관계없이 그려집니다.** 스킨(0)이나 BoxStyle(1) 버튼에 아이콘을 넣으려고 Type 을 2 로 바꾸지 않습니다.

**넣는 방법 — `icon` 옵션 (build_mtsd, generate_element 공통)**

```javascript
header.addButton("BTN_SEARCH", "조회", { icon: "search" });                              // 글자 앞, 색·크기는 글꼴을 따름
header.addButton("BTN_EXCEL", "엑셀", { icon: { name: "file-xlsx", position: "back" } }); // 글자 뒤
header.addLabel("LBL_TITLE", "매출 현황", { icon: { name: "bar-chart", color: "#2563eb", size: 16 } });
```

| `icon` 입력 | 설명 |
|------|------|
| `"search"` | 이름만. `"aud-icon-search"`, `"Search"` 로 적어도 같음 |
| `name` | 아이콘 이름 (필수) |
| `position` | `"front"`(기본, 글자 앞) / `"back"`(글자 뒤) |
| `color` | 아이콘 색 `#RRGGBB`. 생략하면 글자색을 따름(스킨·BoxStyle 의 글자색 포함) |
| `size` | 아이콘 크기(px). 생략하면 글자 크기를 따름 |
| `margin` | `"왼쪽,오른쪽"` 여백(px). 생략하면 글자 쪽으로 4px |

**아이콘 이름은 지어내지 않습니다.** 제품이 주는 기본 아이콘 126개에서 고릅니다. 자주 쓰는 이름:

| 용도 | 이름 |
|------|------|
| 조회·편집 | `search`, `add`, `remove`, `edit`, `delete`, `save`, `check`, `close`, `refresh`, `settings`, `tune`, `content-copy` |
| 내보내기·파일 | `download`, `upload`, `print`, `file-xlsx`, `file-csv`, `file-pdf`, `file-export`, `attach-file`, `folder` |
| 차트·데이터 | `bar-chart`, `pie-chart`, `area-chart`, `analytics`, `pivot-table-chart`, `table`, `dashboard`, `database` |
| 이동·상태 | `arrow-back`, `arrow-forward`, `home`, `menu`, `open-in-new`, `info`, `help`, `warning`, `lock`, `calendar`, `history` |

전체 목록과 속성의 뜻은 `search_docs("버튼 아이콘")` → `controls/model/FontIcon` 문서에 있습니다.
기본 목록에 없는 이름을 주면 도구가 막지는 않고 결과의 `warnings` 로 알립니다(사이트가 따로 등록한 아이콘일 수 있음). 경고가 나오면 이름을 다시 고릅니다.

**직접 JSON 을 고칠 때** (이미 있는 버튼에 아이콘 추가):

```json
"Style": { "Type": 0, "Font": { "FontIcon": {
  "ExpressType": 1, "Content": "aud-icon-search", "Position": 1, "Margin": "0,4", "AutoColor": true, "AutoSize": true
} } }
```

- `ExpressType`(1 = 아이콘 클래스)과 `Content` 가 **둘 다** 있어야 그려집니다.
- `Position` 1 = 앞, 2 = 뒤. `AutoColor`/`AutoSize` 가 true 이면 글꼴의 색·크기를 따릅니다.
- `FontIcon.Color` 는 hex 가 아니라 `{ "R":255, "G":0, "B":0, "A":1 }` 객체입니다.
- 그림(`ExpressType` 2)·SVG(3) 방식은 디자이너의 [아이콘 설정] 창에서만 넣습니다. 직접 쓰지 않습니다.
- 아이콘만큼 글자 자리가 줄어듭니다. 폭 70~80 의 버튼은 20px 쯤 넓힙니다.
- 실행 중에 스크립트로 아이콘을 바꾸는 공개 API 는 없습니다.

> ⚠ **스킨(Type 0) 컨트롤의 아이콘과 pull**: 서버의 저장 스크립트가 pull 할 때 스킨 컨트롤의 Style 을 통째로 생략하던 문제가 있어, 저장 스크립트가 갱신되지 않은 서버에서는 pull 한 `.design.json` 에서 스킨 버튼·라벨의 아이콘이 빠집니다. pull 직후 아이콘이 사라졌다면 그대로 저장하지 말고 사용자에게 알립니다. BoxStyle(1)·Custom(2) 컨트롤의 아이콘은 영향이 없습니다.

---

## 9. 주의사항

1. **신규 문서는 build_mtsd 우선**: 신규 MTSD를 처음부터 만들 때는 `build_mtsd`(MtsdBuilder 스크립트)를 1순위로 사용합니다. ID 자동 생성, Group/InGroup 자동 처리, 스키마 자동 준수 등의 이점이 있습니다.
2. **ID/Name 규칙**: Id는 `{타입접두사}` + 32자리 UUID HEX. Name은 `{타입약어}_{용도}` 형식의 의미 있는 이름 (예: `LBL_TTL`, `BTN_SEARCH`, `GRD_MAIN`). **build_mtsd 사용 시 ID는 자동 생성**됩니다.
3. **Group 내 Element**: `build_mtsd` 사용 시 GroupBuilder가 `InGroup`/`ChildElements` 자동 처리. 개별 MCP 도구 사용 시에는 수동으로 Group의 `ChildElements[]`에 넣고, 자식 Element에 `"InGroup": "그룹ID"` 설정.
4. **DataGrid.DataSource**: DataSource의 `Id` 값이 아닌 `Name` 값을 사용
4-1. **DataGrid.SelectRule 은 명시**: 새 그리드의 기본값은 2(SingleRange)이지만, 저장 문서에 키가 없으면 0(SingleRow)으로 해석됩니다. 범위 선택이 필요하면 `"SelectRule": 2` 를 반드시 적습니다.
4-2. **컨트롤 Name 변경 시 `DesignGroups` 동기화**: 폼에 `DesignGroups` 가 있으면 `Controls` 목록의 이름도 함께 바꿉니다. 안 바꾸면 그 컨트롤이 디자인 그룹에서 빠집니다 (`/iaud-report-structure` 4.7).
5. **MCP 검증 + 자동 보정 필수**: MTSD 파일을 **생성 또는 수정할 때마다** `fix_mtsd` → `validate_part`(또는 `validate_mtsd`) 순서로 실행합니다.
6. **속성 타입 확인**: 속성 타입이 불확실할 때는 `get_schema_info`로 정확한 타입을 확인한 후 값을 설정합니다.
7. **WriteDate/EditDate 패턴**: `YYYY-MM-DD HH:MM:SS` 형식이어야 하며, 빈 문자열은 허용되지 않음. **build_mtsd는 자동으로 현재 시간을 설정**합니다.
8. **Style.Type 필수 확인**: Background/Border/Font 색상을 변경할 때 반드시 `Style.Type`을 `2`(Custom)으로 설정 (섹션 8 참조). **build_mtsd에서 `bg`, `border`, `font`, `color` 옵션 사용 시 자동으로 Type=2 설정**됩니다.
9. **우측 버튼 다중 배치 시 Margin 누적 필수**: 여러 버튼을 `Right+HoldSize`로 우측에 배치할 때, 각 버튼의 Margin Right 값을 이전 버튼들의 Width+간격 합으로 누적 계산해야 합니다. 누적하지 않으면 **버튼이 같은 위치에 겹칩니다** (섹션 4.5 참조).
10. **WorkFlow 모듈 설정 시 모듈 조회 필수**: `build_mtsd`로 WorkFlow를 포함하는 보고서를 생성할 때, 모듈 노드의 `moduleCode`는 서버에 등록된 실제 코드여야 합니다. `get_module_list`로 모듈을 검색하고, `get_module_params`로 파라미터 구조를 확인한 후 설정하세요. WorkFlow 상세는 `/iaud-processbot-guide` 스킬을 참조합니다.
