import { Control } from "@AUD_CLIENT/control/Control";
import { MenuOption } from "@AUD_CLIENT/control/igrids/MenuOption";
import { IWorkBook } from "@AUD_CLIENT/control/igrids/IWorkBook";
import { enExportType } from "@AUD_CLIENT/enums/comm/enExportType";
import { IWorkSheet } from "@AUD_CLIENT/control/igrids/IWorkSheet";
import { ICell } from "@AUD_CLIENT/control/igrids/ICell";
import { iGridView } from "@AUD_CLIENT/control/igrids/iGridView";
import { Cell } from "@AUD_CLIENT/control/igrids/Cell";
import { DataTable } from "@AUD_CLIENT/data/DataTable";
import { Selection } from "@AUD_CLIENT/control/igrids/Selection";
import { XLS_UTIL } from "@AUD_CLIENT/control/igrids/XLS_UTIL";
import { WorkBook } from "@AUD_CLIENT/control/igrids/WorkBook";
import { IValValidator } from "@AUD_CLIENT/control/igrids/IValValidator";
import { ContextMenu } from "@AUD_CLIENT/control/ContextMenu";
/**
 * 엑셀 변환 자료를 기반으로 서비스하는 MX-Grid 컨트롤입니다.
 */
export interface iGrid extends Control{

  /**
   * 현재(활성) 시트 이름. 값을 대입하는 것만으로는 화면 시트가 바뀌지 않는다 —
   * 시트 이동은 ChangeSheet(시트명) 을 쓴다(완료 후 OnSheetChanged 발생).
   * 대입 후 Refresh() 를 부르면 그 시트로 다시 조회되지만, 전체 재조회(데이터 재실행·편집 상태 초기화)이고 OnSheetChanged 대신 OnDataBindEnd 가 발생한다.
   */
  ActiveSheet: string;

  /**
   * 서버에서 쿼리 실행 후에 수행되는 스크립트를 가져오거나 설정합니다. (CRUD Calculate 동작에서도 수행됩니다.)
   */
  AfterScript: string;

  /**
   * 서버에서 쿼리 실행 전에 수행되는 스크립트를 가져오거나 설정합니다.
   */
  BeforeScript: string;

  /**
   * 엑셀 내보내기 시 시트 보호 옵션 적용 여부를 가져오거나 설정합니다.
   */
  EnableSheetProtection: boolean;

  /**
   * 엑셀의 시트 확대/축소 기능 적용 여부를 가져오거나 설정합니다.
   */
  EnableZoom: boolean;

  /**
   * 엑셀 내보내기 실행 시 숨겨진 셀을 제거할지 여부를 가져오거나 설정합니다.
   */
  IgnoreExportHiddenCells: boolean;

  /**
   * 메뉴 옵션을 가져옵니다.
   */
  MenuOption: MenuOption;

  /**
   * 스크롤의 offsetLeft 값을 가져오거나 설정합니다.
   */
  ScrollLeft: number;

  /**
   * 스크롤의 offsetTop 값을 가져오거나 설정합니다.
   */
  ScrollTop: number;

  /**
   * 원본 엑셀 모델의 코드를 가져옵니다.
   */
  TemplateCode: string;

  /**
   * 다중 시트 사용 여부를 가져오거나 설정합니다.
   */
  UseMultiSheet: boolean;

  /**
   * WorkBook 객체를 가져옵니다.
   */
  WorkBook: IWorkBook;

  /**
   * 그리드 모델이 변경된 경우 재계산을 수행합니다.
   *
   * @param isServer 서버에 계산 요청 여부 (옵션)
   */
  Calculate(isServer?: boolean): void;

  /**
   * 특정 시트로 이동합니다.
   *
   * @param sheetName 대상 시트 이름
   */
  ChangeSheet(sheetName: string): void;

  /**
   * 확장/축소 대상을 모두 축소합니다.
   *
   */
  CollapsedAll(): void;

  /**
   * 확장/축소 대상을 모두 확장합니다.
   *
   */
  ExpandAll(): void;

  /**
   * 내보내기 서비스를 호출합니다.
   *
   * 원본 템플릿이 있는 MX-Grid 에서만 동작하며, 직전 실행 후 1초 안에 다시 호출하면 무시됩니다.
   *
   * @param exportType 내보내기 유형 숫자값 (2 Excel, 3 HML, 5 DOC, 6 PNG, 7 PDF, 8 HTML, 10 HWPX). 0(CSV)은 내보내기가 아니라 일반 조회로 실행되고 콜백이 호출되지 않습니다.
   * @param callBack 내보내기 완료 후 호출되는 콜백 함수 (인자: {FolderName, FileName}, FolderName 은 항상 "_TEMP_")
   * ```js
   * function(p){
   * //   
   * //   p.FolderName = "_TEMP_" (server temp folder)
   * //   p.FileName = file name
   * //   
   *   var newName = "MXGrid_" + Matrix.GetDateTime().ToString("yyyyMMddHHmmss") + ".xlsx";
   *   Matrix.DownloadFile(p.FolderName, p.FileName ,newName ,true);
   * }
   * ```
   */
  ExportServiceCall(exportType: enExportType, callBack: (p: {"FolderName":string,"FileName":string})=>void): void;

  /**
   * 엑셀 내보내기를 위한 JSON 정보를 반환합니다.
   * 워크북 JSON 이 아니라 활성 시트 한 장의 컨트롤 항목 객체({Type:27, Name, Range, xlsStyles, Cells, Rows ...})를 반환합니다.
   * 워크북 내보내기(Matrix.ExcelExportServiceCall 등)에는 이 함수를 부르지 않고 WorkSheets[].Controls 에 {Name, Range} 만 넣습니다.
   *
   * @param range 엑셀 시트의 표시 시작 위치 (예: A1)
   */
  GetExcelExportJSON(range: string): object;

  /**
   * 틀 고정 라인의 색상을 반환합니다.
   *
   */
  GetFreezeLineColor(): string;

  /**
   * 선택된 셀의 색상을 반환합니다.
   *
   */
  GetSelectedColor(): string;

  /**
   * 데이터의 수정 여부를 반환합니다.
   *
   */
  IsModified(): boolean;

  /**
   * 데이터를 다시 요청합니다. (서버 스크립트 수행)
   *
   */
  Refresh(): void;

  /**
   * 화면의 특정 위치(Left, Top)로 스크롤을 이동합니다.
   *
   * @param left Offset Left
   * @param top Offset Top
   * @param time 애니메이션 시간 간격
   */
  ScrollMove(left: number, top: number, time?: number): void;

  /**
   * 특정 셀의 위치로 이동합니다.
   *
   * @param row 행 인덱스
   * @param column 열 인덱스
   * @param time 애니메이션 시간
   * @param marginLeft 왼쪽 여백
   * @param marginTop 위쪽 여백
   */
  ScrollTo(row: number, column: number, time?: number, marginLeft?: number, marginTop?: number): void;

  /**
   * 틀 고정 라인의 색상을 설정합니다.
   *
   * @param value 색상 값 (rgba, rgb, hex)
   */
  SetFreezeLineColor(value: string): string;

  /**
   * 선택된 셀의 색상을 설정합니다.
   *
   * @param value 색상 값 (rgba, rgb, hex)
   */
  SetSelectedColor(value: string): string;

  /**
   * 특정 열들을 숨기거나 표시합니다.
   *
   * @param columns 엑셀의 열 인덱스 목록 (예: [1,2,3])
   * @param visible 표시 여부
   */
  ShowHideColumns(columns: number[], visible: boolean): void;

  /**
   * 특정 행들을 숨기거나 표시합니다.
   *
   * @param rows 엑셀의 행 인덱스 목록 (예: [1,2,3])
   * @param visible 표시 여부
   */
  ShowHideRows(rows: number[], visible: boolean): void;

  /**
   * 그리드를 다시 그립니다. 스크롤바를 유지하지 않습니다.
   *
   */
  Update(): void;

  /**
   * 데이터 수정의 정합성을 검사하고 결과를 반환합니다.
   *
   */
  Validate(): boolean;

  /**
   * 특정 셀의 데이터 정합성을 검사하고 결과를 반환합니다.
   *
   * @param ws 워크시트 모델
   * @param cell 셀
   */
  ValidateCell(ws: IWorkSheet, cell: ICell): boolean;

  /**
   * MX-Grid 뷰어 객체를 반환합니다.
   *
   */
  Viewer(): iGridView;

  /**
   * 특정 주소의 셀을 반환합니다.
   *
   * @param row 행 인덱스
   * @param column 열 인덱스
   */
  getCell(row: number, column: number): Cell;

  /**
   * _D_로 정의한 데이터 테이블을 반환합니다.
   *
   * @param name 데이터 테이블 이름
   */
  getDataTable(name: string): DataTable;

  /**
   * 엑셀 내보내기 방식을 반환합니다. (Default, AllSheets, AllSheetsWithoutAUDFunction)
   *
   */
  getExcelExportType(): string;

  /**
   * HTML 내보내기 시 엑셀 차트의 출력 방식을 반환합니다. (`0`: 이미지, `1`: 스크립트 차트)
   *
   */
  getHtmlChartMode(): number;

  /**
   * 특정 주소의 셀을 반환합니다.
   *
   * @param rangeName 주소 값 (예: A1)
   */
  getRange(rangeName: string): Cell;

  /**
   * MX-Grid의 선택기 객체를 반환합니다.
   *
   */
  getSelection(): Selection;

  /**
   * MX-Grid 유틸리티 객체를 반환합니다.
   *
   */
  getUtility(): XLS_UTIL;

  /**
   * MX-Grid의 엑셀 모델을 반환합니다.
   *
   */
  getWorkBook(): WorkBook;

  /**
   * 다중 시트 사용 시 전체 시트 목록을 반환합니다.
   *
   */
  getWorkSheetNames(): string[];

  /**
   * 편집 모드 활성화 여부를 설정합니다.
   *
   * @param editable 편집 가능 여부
   */
  setEditable(editable: boolean): void;

  /**
   * 엑셀 내보내기 방식을 설정합니다. (Default, AllSheets, AllSheetsWithoutAUDFunction)
   *
   * @param type 내보내기 방식 (Default, AllSheets, AllSheetsWithoutAUDFunction)
   */
  setExcelExportType(type: string): void;

  /**
   * HTML 내보내기 시 엑셀 차트의 출력 방식을 설정합니다.
   *
   * - `0`: 이미지 (기본값). 엑셀 차트를 화면에서 만든 이미지로 출력합니다.
   * - `1`: 스크립트 차트. 엑셀 차트를 이미지 대신 동작하는 차트(툴팁, 범례 클릭)로 출력합니다. 차트 라이브러리(Apache ECharts)를 HTML 파일 안에 넣으므로 파일 하나로 동작하며, 파일 크기는 약 1.1MB 늘어납니다.
   *
   * `0`, `1` 이외의 값은 `0`으로 처리합니다. HTML 이외의 형식으로 내보낼 때는 적용되지 않습니다.
   *
   * @param mode 차트 출력 방식 (`0`: 이미지, `1`: 스크립트 차트)
   *
   * @example
   * ```js
   * var mx = Matrix.getObject("MXGrid1");
   * // 엑셀 차트를 동작하는 차트로 출력
   * mx.setHtmlChartMode(1);
   * // 8: HTML
   * mx.ExportServiceCall(8, function (p) {
   *     Matrix.DownloadFile(p.FolderName, p.FileName, "report.htm", true);
   * });
   * ```
   */
  setHtmlChartMode(mode: number): void;

  /**
   * @event
   *
   * MX-Grid의 활성화 시트가 변경된 후 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnActivateSheetChanged : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 활성화된 시트
     */
    Sheet: IWorkSheet
  }
  ) => void;


  /**
   * @event
   *
   * CRUD 시 서버에서 계산된 결과가 처리된 이후에 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnCalculateEnd : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
  }
  ) => void;


  /**
   * @event
   *
   * CRUD 시 서버로 요청 시작 시점에 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnCalculateStart : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * `true`로 설정 시 실행이 취소됩니다.
     */
    Cancel: boolean
  }
  ) => void;


  /**
   * @event
   *
   * 셀 데이터 수정이 시작될 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnCellBeginEdit : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 대상 셀
     */
    Cell: Cell
    /**
     * 편집 취소 여부
     */
    Cancel: boolean
    /**
     * 텍스트 편집기의 너비를 여러 셀에 걸쳐 병합한 크기로 표현합니다. (병합 셀 개수 입력)
     */
    MergeColumn: number
    /**
     * 콤보 상자의 목록을 설정합니다.
     */
    LOVList: string[]
  }
  ) => void;


  /**
   * @event
   *
   * 셀을 클릭할 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnCellClick : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 데이터 셀 정보
     */
    Cell: Cell
    /**
     * 셀 내 클릭 위치 X
     */
    X: number
    /**
     * 셀 내 클릭 위치 Y
     */
    Y: number
  }
  ) => void;


  /**
   * @event
   *
   * 셀을 더블 클릭할 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnCellDoubleClick : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 데이터 셀 정보
     */
    Cell: Cell
    /**
     * 셀 내 클릭 위치 X
     */
    X: number
    /**
     * 셀 내 클릭 위치 Y
     */
    Y: number
  }
  ) => void;


  /**
   * @event
   *
   * 셀 데이터 수정이 완료될 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnCellEndEdit : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 수정된 데이터 셀 목록
     */
    getCells(): Cell[]
    /**
     * 서버로 계산 실행 취소 여부
     */
    Cancel: boolean
  }
  ) => void;


  /**
   * @event
   *
   * CRUD 시 입력 유도 또는 오류 메시지를 표시하기 전 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnCellValidatorMessage : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 현재 셀 객체
     */
    Cell: ICell
    /**
     * 유효성 검사 정보
     */
    Validator: IValValidator
    /**
     * 입력 메시지: 1, 오류 메시지: -9
     */
    Type: number
    /**
     * 제목 (변경 가능)
     */
    Title: string
    /**
     * 메시지 (변경 가능)
     */
    Message: string
    /**
     * 메시지 출력 취소 여부
     */
    Cancel: boolean
  }
  ) => void;


  /**
   * @event
   *
   * 컨트롤을 클릭할 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnClick : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
  }
  ) => void;


  /**
   * @event
   *
   * 컨텍스트 메뉴가 열리기 전에 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnContextMenuOpening : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 선택된 셀
     */
    Cell: Cell
    /**
     * 컨텍스트 메뉴 객체
     */
    Menu: ContextMenu
    /**
     * 컨텍스트 메뉴 표시 취소 여부
     */
    Cancel: boolean
  }
  ) => void;


  /**
   * @event
   *
   * 컨트롤에 데이터셋이 바인딩된 후 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnDataBindEnd : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 데이터셋의 레코드 수
     */
    RecordCount: number
  }
  ) => void;


  /**
   * @event
   *
   * 컨트롤이 서버로부터 데이터를 요청하기 전 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnExecuteStart : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * `true`로 설정 시 실행이 취소됩니다.
     */
    Cancel: boolean
  }
  ) => void;


  /**
   * @event
   *
   * MX-Grid 내에서 메시지를 출력할 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnMessage : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 메시지 고유 아이디
     */
    Code: string
    /**
     * 메시지 내용
     */
    Message: string
    /**
     * 메시지 출력 유형 (Information=0, Error=1, Instance=2)
     */
    Type: number
    /**
     * `true`로 설정 시 내부에서 메시지 박스를 생성하지 않습니다.
     */
    Handled: boolean
  }
  ) => void;


  /**
   * @event
   *
   * 스크롤 위치가 변경될 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnScroll : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * Offset Left
     */
    ScrollLeft: number
    /**
     * Offset Top
     */
    ScrollTop: number
  }
  ) => void;


  /**
   * @event
   *
   * 셀 선택이 변경될 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnSelectionChange : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 데이터 셀 목록 정보
     */
    Cells: Cell[]
  }
  ) => void;


  /**
   * @event
   *
   * MX-Grid의 시트가 변경된 후 발생합니다.
   *
   * @param sender 이벤트가 발생한 MX-Grid 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link iGrid}
   */
  OnSheetChanged : (sender : iGrid
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 시트 이름
     */
    SheetName: string
  }
  ) => void;


}
