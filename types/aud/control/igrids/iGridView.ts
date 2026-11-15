import { IWorkSheet } from "@AUD_CLIENT/control/igrids/IWorkSheet";
import { ICell } from "@AUD_CLIENT/control/igrids/ICell";
import { ISelectionArea } from "@AUD_CLIENT/control/igrids/ISelectionArea";
/**
 * MX-GRID의 내부 뷰 객체
 */
export interface iGridView{

  /**
   * MX-GRID 내부 Canvas 객체의 Context2D객체
   */
  Context: CanvasRenderingContext2D;

  /**
   * MX-GRID 내부 Canvas 객체의 Context2D객체 (Layer)
   */
  Context2: CanvasRenderingContext2D;

  /**
   * 문서 편집 모드 여부를 가져오거나 설정합니다.
   */
  IsDesignMode: boolean;

  /**
   * 단일 시트 디자인 모드 여부
   */
  IsSigleSheetDesignMode:boolean;
  
  /**
   * 날짜 입력기 사용 여부를 가져오거나 설정합니다.
   */
  UseDatePicker: boolean;

  /**
   * 클립보드 비활성화 여부를 가져오거나 설정합니다.
   */
  DisableClipBoard: boolean;

  /**
	 * Keyboard Enter 입력 시 이동 방향
	 * xlDown (1) 아래로 이동
	 * xlToRight (2) 오른쪽으로 이동
	 * None (-9) 이동 하지 않음.
	 */
	MoveAfterReturn : number; 

  /**
   * 헤더 리사이즈 잠금 — 사용자가 마우스로 헤더 경계를 드래그해 크기를 바꾸지 못하게 한다.
	 *  비트 플래그(셀 Resize 와 동일 체계): 0=없음, 1=ColumnHeader(열 너비) 잠금, 2=RowHeader(행 높이) 잠금, 3=모두 잠금
	 *  잠금 시 경계 커서(ew/ns-resize) 표시, 드래그 리사이즈, 더블클릭 AutoFit 이 모두 비활성화된다. 
   */
  LockHeaderResize: number;

  /**
   * 시트의 그리드 라인 표시 여부를 가져오거나 설정합니다.
   */
  UseGridlines: boolean;

  /** 
   * 모델에서 수정된 내용을 다시 계산합니다.
   *
   */
  Calculate(): void;

  /** 
   * 특정 시트의 모델을 화면에 출력하기 위해 계산을 합니다.
   *
   * @param ws 대상 시트
   */
  CalculateWorkSheet(ws: IWorkSheet): void;

  /** 
   * 화면을 다시 그리기 위해 Canvas를 갱신합니다.
   *
   * @param force 강제로 갱신할지 여부

   */
  Update(force?: boolean): void;

  /** 
   * 서버에서 실행할 행 삭제 정보를 기록합니다(화면은 바로 바뀌지 않음).
   * 활성 시트의 pos 행부터 count 개 행을 삭제하도록 요청 정보만 쌓습니다.
   * 다음 서버 요청(Calculate(true), 수정 후 시트 변경, 내보내기) 때 수정 셀 정보와 함께 전송되어 서버가 엑셀 시트에서 행을 삭제하고, 그 결과가 화면에 내려옵니다.
   * 삭제 범위 안의 수정 셀은 서버로 보내지 않습니다. 행 번호는 엑셀 행 번호(1부터)입니다.
   *
   * @param pos 삭제를 시작할 행 번호(1부터)
   * @param count 삭제할 행 수
   */
  addDeleteRowInfo(pos: number, count: number): void;

  /** 
   * 서버에서 실행할 행 삽입 정보를 기록합니다(화면은 바로 바뀌지 않음).
   * 활성 시트의 pos 행 아래에 count 개 행을 삽입하도록 요청 정보만 쌓습니다.
   * 다음 서버 요청(Calculate(true), 수정 후 시트 변경, 내보내기) 때 전송되어 서버가 행을 삽입하고, 새 행마다 baseRow 행의 서식·행 높이·병합·수식을 복사합니다(값은 복사하지 않음).
   * 행 번호는 엑셀 행 번호(1부터)입니다.
   *
   * @param pos 이 행 아래에 삽입(엑셀 행 번호, 1부터)
   * @param count 삽입할 행 수
   * @param baseRow 서식·행 높이·병합·수식을 복사해 올 기준 행
   */
  addInsertRowInfo(pos: number, count: number, baseRow: number): void;

  /** 
   * 현재 화면에 표시 중인 시트 모델(IWorkSheet)을 반환합니다.
   * 받은 시트가 하나면 그 시트, 여러 개면 ActiveSheet 이름(비어 있으면 "V1")과 같은 시트, 없으면 첫 시트를 반환하며, 조회 전이면 null 입니다.
   *
   */
  getActiveWorkSheet(): IWorkSheet | null;

  /** 
   * 클라이언트가 받아 둔 시트 중 이름이 같은 시트 모델(IWorkSheet)을 반환합니다. 없으면 null 입니다.
   * 받은 시트가 하나뿐이면 이름과 상관없이 그 시트를 반환합니다.
   *
   * @param name 시트 이름
   */
  getWorkSheet(name: string): IWorkSheet | null;

  /** 
   * 행/열의 헤더의 표시 상태를 반환 합니다.
   *
   */
  getDisplayHeadings(): boolean;

  /** 
   * 셀 편집 기능이 활성화되어 있을 때, 서버에서 계산 결과를 대기 중인지 여부를 반환합니다.
   *
   */
  getWateForRequest(): boolean;

  /** 
   * 디자인 모드 활성화 상태에서 특정 시트를 활성화 시킨다.
   *
   * @param idx  시트의 이름 또는 인덱스(0부터 시작)
   */
  setActiveWorkSheet(idx: string|number): boolean;

  /** 
   * 행/열의 헤더를 표시할지 여부를 설정합니다.
   *
   * @param display 표시 여부
   */
  setDisplayHeadings(display: boolean): void;

  /**
   * @event 
   *
   * ClipBoard 데이터를 붙여넣기 할때 발생합니다.
   *
   * @example
   * ```js
   * MX_GRID.Viewer().OnBeginClipBoardPaste = function(args){
   *     //paste     
   * };
   * ```
   * @param args 클립보드 데이터
   *
   * Target : {@link iGridView}
   */
  OnBeginClipBoardPaste : ( args: {Rows:Array<Array<string>>,Range:ISelectionArea,IgnoreHiddenCells:boolean,Cancel:boolean} ) => void;


  /**
   * @event 
   *
   * 셀이 그려진 다음에 발생합니다.
   *
   * @example
   * ```js
   * MX_GRID.Viewer().OnCellDrawed = function (cell){
   *     var ctx = MX_GRID.Viewer().Context;
   *     ctx.save();
   *     try {  
   *         var rect = {
   *             "Left": cell.BoundRectangle.Left,
   *             "Top": cell.BoundRectangle.Top,
   *             "Width": cell.BoundRectangle.Width,
   *             "Height": cell.BoundRectangle.Height
   *         };
   *         left = rect.Left;        
   *         ctx.font = "12px 'Arial'";
   *         ctx.fillStyle = "#cccccc";        
   *         ctx.fillText("✏️", left, rect.Top + 13, rect.Width);
   *     }catch (e) { 
   * 
   *     }finally {
   *         ctx.restore();
   *     } 
   * }
   * ```
   * @param cell 대상 셀
   *
   * Target : {@link iGridView}
   */
  OnCellDrawed : ( cell: ICell ) => void;


  /**
   * @event 
   *
   * 키보드에서 키를 누를 때 발생합니다.
   *
   * @example
   * ```js
   * MX_GRID.Viewer().OnKeyDown = function (event, args) {     
   *     if (event.ctrlKey) {         
   *         if (event.key == "Enter") {
   *             args.Handled = true;            
   *         }
   *         else if (event.key == "Backspace") {
   *             args.Handled = true;
   *              
   *         }
   *     }
   * } 
   * ```
   * @param event  현재 선택된 셀 정보
   * @param args 직접 처리 여부
   *
   * Target : {@link iGridView}
   */
  OnKeyDown : ( event: JQuery.KeyDownEvent, args:  { Cell: ICell | null, Handled: boolean } ) => void;


  /**
   * @event 
   *
   * 키보드에서 키를 눌렀다가 뗄 때 발생합니다.
   *
   * @example
   * ```js
   * MX_GRID.Viewer().OnKeyUp = function (event, args) {     
   *     if (event.ctrlKey) {         
   *         if (event.key == "Enter") {
   *             args.Handled = true;            
   *         }
   *         else if (event.key == "Backspace") {
   *             args.Handled = true;
   *              
   *         }
   *     }
   * } 
   * ```
   * @param event  현재 선택된 셀 정보
   * @param args 직접 처리 여부
   *
   * Target : {@link iGridView}
   */
  OnKeyUp : ( event: JQuery.KeyUpEvent, args:  { Cell: ICell | null, Handled: boolean } ) => void;


  /**
   * @event 
   *
   * 화면이 그려질때마다 발생합니다.
   *
   * @example
   * ```js
   * MX_GRID.Viewer().OnUpdated = function (){
   *     //...
   * }
   * ```
   * @param args
   *
   * Target : {@link iGridView}
   */
  OnUpdated : (sender : iGridView
  , args : { 
  }
  ) => void;


}
