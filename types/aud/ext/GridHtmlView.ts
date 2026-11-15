import { ContextMenu } from "@AUD_CLIENT/control/ContextMenu";
import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
import { DataGridRow } from "@AUD_CLIENT/control/grids/DataGridRow";
/**
 * DataGrid 데이터를 HTML 템플릿으로 렌더링하는 컨트롤입니다.
 *
 * HTML 템플릿에 aud-for, aud-bind, aud-model 등의 디렉티브를 사용하여
 * 카드형 목록, 입력 폼 등 자유로운 레이아웃을 구성할 수 있습니다.
 *
 * **주의**: `Matrix.getObject()`는 AddIn 래퍼를 반환합니다.
 * AddIn 컴포넌트는 비동기로 로딩되므로, `OnComponentClassLoaded` 이벤트 안에서
 * `getScriptClass()`를 호출하여 GridHtmlView에 접근하세요.
 *
 * 템플릿 문법 (대/소문자 무관):
 * - 반복: `aud-for="ROWS|COLUMNS|PAGES|CURRENT_ROW"`
 * - 바인딩: `aud-bind="필드명|VALUE|HEADER|FIELD|NUM|@INDEX|@ROWNUM|@PAGEROWNUM|ACTIVE|CURRENTPAGE|LASTPAGE|TOTALCOUNT"`
 * - 속성 바인딩: `aud-bind-attr-{속성명}="필드명"` — 예) `aud-bind-attr-src="ICON"`, `aud-bind-attr-href="URL"`
 * - 조건부: `aud-if="field"` | `aud-class="field:className"` | `aud-disabled="field"`
 * - 액션: `aud-action="PREV|NEXT|FIRST|LAST|PAGE"`(페이저) | `aud-action="SORT|CLEARSORT|CLEARFILTER|FILTERDIALOG"`(DataGrid 정렬·필터 연동)
 *   SORT/CLEARFILTER/FILTERDIALOG 의 대상 필드는 `aud-field="필드명"` 으로 지정하거나 COLUMNS 컨텍스트 안에 둔다. SORT 는 Ctrl/Meta+클릭 시 다중 정렬.
 * - 컬럼 상태 키(COLUMNS 컨텍스트): `VISIBLE|SORTTYPE|SORTASC|SORTDESC|SORTABLE|FILTERABLE|FILTERED|FILTERVALUE`
 * - 필터 입력: `aud-filter="필드명"` — input/select/checkbox 값으로 해당 컬럼에 필터를 걸고 grid.Filter() 호출 (문자 Like, 숫자 =, 빈 값이면 해제)
 * - 이벤트: `aud-on-{event}="함수명"` — addFunction()으로 등록한 함수를 (row: DataGridRow|null, rowIndex, event) 인자로 호출
 * - 렌더 콜백: `aud-render="함수명"` — addRenderFunction()으로 등록한 함수를 렌더링 시점에 (row: DataGridRow, rowIndex, node) 인자로 호출
 * - 양방향: `aud-model="필드명"` — input/select/checkbox 값 ↔ DataGrid 셀 값 양방향 바인딩
 *
 * 렌더링 시점: HTML/CSS 를 대입하는 것만으로는 그려지지 않는다. DataGrid 의 OnDataChanged(조회·페이징), 정렬·필터 변경,
 * OnCurrentRowChanged(현재 행 섹션만) 가 발생할 때 자동으로 그려지며, 스크립트에서 즉시 반영하려면 `Update()` 를 호출한다.
 *
 * @example
 * ```ts
 * import { AddIn } from "@AUD_CLIENT/control/AddIn";
 * import { GridHtmlView } from "@AUD_CLIENT/ext/GridHtmlView";
 *
 * let addIn = Matrix.getObject("myView") as AddIn;
 * addIn.OnComponentClassLoaded = function(sender, args) {
 *     let view = addIn.getScriptClass() as GridHtmlView;
 *     let grid = Matrix.getObject("GRD") as DataGrid;
 *
 *     view.DataGrid = grid;
 *     view.CSS = '.card { padding:12px; border:1px solid #e2e8f0; }';
 *     view.HTML = '<div class="card" aud-for="ROWS"><span aud-bind="NAME"></span></div>';
 * };
 * ```
 */
export interface GridHtmlView {

  /** 컨트롤의 루트 HTML 엘리먼트 */
  Element: HTMLDivElement;

  /**
   * 데이터를 표시할 DataGrid를 설정합니다.
   *
   * DataGrid를 설정하면 OnDataChanged, OnCurrentRowChanged 이벤트가 자동으로 연결되어
   * 데이터 변경 시 HTML 템플릿이 자동으로 다시 렌더링되고,
   * 현재 행 변경 시 CURRENT_ROW 섹션이 효율적으로 갱신됩니다.
   *
   * @example
   * ```ts
   * let view = (Matrix.getObject("myView") as AddIn).getScriptClass() as GridHtmlView;
   * let grid = Matrix.getObject("GRD") as DataGrid;
   * view.DataGrid = grid;
   * ```
   */
  DataGrid: DataGrid;

  /**
   * HTML 템플릿을 가져오거나 설정합니다.
   *
   * 템플릿 디렉티브를 사용하여 DataGrid 데이터를 원하는 레이아웃으로 표현할 수 있습니다.
   * 대입 자체는 템플릿을 저장할 뿐이며, 이후 DataGrid 데이터 변경·정렬·필터·현재 행 변경 시 자동으로 렌더링됩니다.
   * 이미 데이터가 로드된 그리드에 템플릿을 바꿔 바로 보이게 하려면 `Update()` 를 호출합니다.
   *
   * @example
   * ```ts
   * view.HTML = [
   *   '<div aud-for="ROWS">',
   *   '  <span aud-bind="NAME"></span>',
   *   '  <input type="text" aud-model="VALUE" />',
   *   '</div>',
   *   '<div aud-for="CURRENT_ROW">',
   *   '  <h3 aud-bind="NAME"></h3>',
   *   '</div>'
   * ].join('\\n');
   * ```
   */
  HTML: string;

  /**
   * CSS 스타일시트를 가져오거나 설정합니다.
   *
   * ShadowDOM 내부에 적용되므로 외부 스타일과 충돌하지 않습니다.
   *
   * @example
   * ```ts
   * view.CSS = '.card { padding:12px; border:1px solid #e2e8f0; border-radius:8px; }';
   * ```
   */
  CSS: string;

  /**
   * 컨트롤의 크기가 변경될 때 호출되는 이벤트입니다.
   *
   * @example
   * ```ts
   * view.OnResize = function(sender, args) {
   *     console.log("크기 변경:", args.Width, args.Height);
   * };
   * ```
   */
  OnResize: ((sender: GridHtmlView, args: { Width: number; Height: number }) => void) | null;

  /**
   * 컨트롤이 업데이트(새로고침)될 때 호출되는 이벤트입니다.
   *
   * @example
   * ```ts
   * view.OnUpdate = function(sender, args) {
   *     // 데이터 갱신 처리
   * };
   * ```
   */
  OnUpdate: ((sender: GridHtmlView, args: { Width: number; Height: number }) => void) | null;

  /**
   * 우클릭 시 컨텍스트 메뉴를 구성할 때 호출되는 이벤트입니다.
   *
   * @example
   * ```ts
   * view.OnContextMenuOpening = function(sender, args) {
   *     args.Menu.Clear();
   *     args.Menu.AddMenu("새로고침", function() {
   *         // 새로고침 처리
   *     });
   * };
   * ```
   */
  OnContextMenuOpening: ((sender: GridHtmlView, args: { Id: string; Menu: ContextMenu }) => void) | null;

  /**
   * HTML 템플릿의 `aud-on-{event}="함수명"` 디렉티브에서 호출할 함수를 등록합니다.
   *
   * 등록한 함수는 해당 이벤트 발생 시 `(row, rowIndex, event)` 인자로 호출됩니다.
   * `row` 는 ROWS/CURRENT_ROW 컨텍스트에서는 실제 `DataGridRow` 객체(`GetValue`/`GetCell` 사용)이고,
   * 반복 바깥(검색 입력·툴바 버튼 등)에서는 `null` 입니다. 함수 이름은 대소문자를 구분하지 않습니다.
   *
   * @param name 함수 이름 (aud-on-click="함수명" 에서 사용한 이름)
   * @param fn 이벤트 핸들러 함수
   *
   * @example
   * ```ts
   * let view = (Matrix.getObject("myView") as AddIn).getScriptClass() as GridHtmlView;
   *
   * // 함수 등록
   * view.addFunction("onRowClick", function(row, rowIndex, event) {
   *     console.log("클릭한 행:", rowIndex, row);
   * });
   *
   * view.addFunction("onDelete", function(row, rowIndex, event) {
   *     if (!row) return;                                   // 행 컨텍스트 밖이면 null
   *     Matrix.Confirm(row.GetValue("NAME") + " 을(를) 삭제하시겠습니까?", "확인", function(ok) {
   *         if (ok) { grid.RemoveRowAt(rowIndex, true); grid.Calculate(); }
   *     });
   * });
   *
   * // HTML 템플릿에서 사용
   * view.HTML = [
   *   '<div aud-for="ROWS" aud-on-click="onRowClick">',
   *   '  <span aud-bind="NAME"></span>',
   *   '  <button aud-on-click="onDelete">삭제</button>',
   *   '</div>'
   * ].join('\n');
   * ```
   */
  addFunction(name: string, fn: (row: DataGridRow | null, rowIndex: number, event: Event) => void): void;

  /**
   * HTML 템플릿의 `aud-render="함수명"` 디렉티브에서 호출할 렌더 콜백을 등록합니다.
   *
   * 등록한 함수는 ROWS/CURRENT_ROW 반복 안의 요소가 만들어질 때 `(row, rowIndex, node)` 인자로 호출되며,
   * `node` 는 ShadowDOM 에 들어가기 전의 HTMLElement 입니다. 값에 따라 색·배지·클래스를 바꾸는 용도로 씁니다.
   * `aud-bind` 와 함께 쓰면 텍스트 바인딩 뒤에 호출됩니다. innerHTML 대신 createElement/appendChild 를 사용합니다.
   *
   * @param name 함수 이름 (aud-render="함수명" 에서 사용한 이름, 대소문자 무관)
   * @param fn 렌더 콜백 함수
   *
   * @example
   * ```ts
   * view.addRenderFunction("onStatus", function(row, rowIndex, node) {
   *     if (row.GetValue("STATUS") === "ERR") { node.style.color = "#dc2626"; }
   * });
   * view.HTML = '<div aud-for="ROWS"><span aud-bind="STATUS" aud-render="onStatus"></span></div>';
   * ```
   */
  addRenderFunction(name: string, fn: (row: DataGridRow, rowIndex: number, node: HTMLElement) => void): void;

  /**
   * DataGrid 에 행이 없을 때 템플릿 대신 표시할 문구를 가져오거나 설정합니다. 기본값은 빈 문자열(아무것도 표시하지 않음)입니다.
   *
   * @example
   * ```ts
   * view.EmptyText = "조회된 데이터가 없습니다.";
   * ```
   */
  EmptyText: string;

  /**
   * EmptyText 의 가로 정렬을 가져오거나 설정합니다. `left` | `center` | `right`, 기본 `center`.
   *
   * @example
   * ```ts
   * view.EmptyTextAlign = "left";
   * ```
   */
  EmptyTextAlign: string;

  /**
   * `aud-filter` 텍스트 입력이 DataGrid 필터를 거는 지연 시간(ms)을 가져오거나 설정합니다. 기본 300.
   * Enter 키는 지연 없이 즉시 적용되고, select/checkbox 는 change 즉시 적용됩니다.
   *
   * @example
   * ```ts
   * view.FilterDebounceMs = 500;   // 타이핑이 멈춘 뒤 0.5초 후 필터 적용
   * ```
   */
  FilterDebounceMs: number;

  /**
   * 컨트롤의 크기를 재조정합니다.
   */
  Resize(): void;

  /**
   * 컨트롤을 업데이트(새로고침)합니다. 크기를 다시 맞추고 현재 HTML/CSS 템플릿으로 전체를 다시 렌더링한 뒤 OnUpdate 를 발생시킵니다.
   * 스크립트에서 HTML/CSS 를 바꾼 직후 화면에 바로 반영하려면 호출합니다.
   *
   * @param opt 옵션 파라미터
   *
   * @example
   * ```ts
   * view.HTML = '<div class="card" aud-for="ROWS"><span aud-bind="NAME"></span></div>';
   * view.CSS  = '.card { padding:8px; }';
   * view.Update();   // 이미 조회된 그리드라면 즉시 다시 그린다
   * ```
   */
  Update(opt?: any): void;


  /**
   * Template Html Dom객체를 제거합니다.
   */
  Clear():void;

}
