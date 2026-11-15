import { ScriptHeaderCell } from "@AUD_CLIENT/control/olap/ScriptHeaderCell";
import { OlapField } from "@AUD_CLIENT/control/olap/OlapField";
import { IDrillToDetailInfo } from "@AUD_CLIENT/control/olap/IDrillToDetailInfo";
/**
 * 데이터 셀 정보
 */
export interface ScriptDataCell{

  /**
   * 헤더 셀(Column)
   */
   readonly ColumnHeader: ScriptHeaderCell;

  /**
   * 데이터 필드
   */
   readonly Field: OlapField;

  /**
   * Grand Total셀 여부
   */
   readonly IsGrandTotal: boolean;

  /**
   * Total셀 여부
   */
   readonly IsTotal: boolean;

  /**
   * 헤더 셀(Row)
   */
   readonly RowHeader: ScriptHeaderCell;

  /**
   * 셀의 텍스트(포멧 적용)
   */
   readonly Text: string;

  /**
   * 셀의 값
   */
   readonly Value: string | number | null;

  /**
   * 셀의 참조값
   */
   readonly Value2: string | number | undefined;

  /**
   * Drill to Detail를 가져오기 위한 셀의 상세 정보를 반환 합니다.
   *
   */
  getDrillToDtail(): IDrillToDetailInfo;

  /**
   * 셀의 선형 인덱스를 반환합니다. (RowHeader.LeafIndex × 열 수 + ColumnHeader.LeafIndex)
   * Write-Back 뷰에서 서버 셀 캐시(.datas) 조회 좌표로 사용되며,
   * ExecuteCellDetail 이 내부적으로 사용합니다. 계산할 수 없으면 -1을 반환합니다.
   *
   * @example
   * ```js
   * var OnOlapViewDataCellDoubleClick = function (sender, args) {
   *     var idx = args.DataCell.getDetailIndex();
   *     Matrix.Information("셀 인덱스: " + idx);
   * };
   * ```
   */
  getDetailIndex(): number;

  /** 
   * 헤더 필드의 셀을 반환합니다.
   *
   * @param fieldName 필드명
   */
  getHeaderCell(fieldName: string): ScriptHeaderCell;

  /** 
   * 헤더 필드의 값을 반환합니다.
   *
   * @param fieldName 필드명
   */
  getHeaderValue(fieldName: string): string;

  /** 
   * 특정 값으로 셀의 값을 변경합니다.
   *
   * @param newValue 새로운 값
   */
  updateValue(newValue: number): void;

}
