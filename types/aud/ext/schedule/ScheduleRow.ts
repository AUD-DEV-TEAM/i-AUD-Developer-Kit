import { ScheduleCell } from "@AUD_CLIENT/ext/schedule/ScheduleCell";
import { DataRow } from "@AUD_CLIENT/data/DataRow";
/**
 * 스케쥴 열 아이템
 */
export interface ScheduleRow{

  /**
   * 스케쥴 셀 목록
   */
  Cells: ScheduleCell[];

  /**
   * 데이터 레코드
   */
  DataRow: DataRow;

  /**
   * 상위 열
   */
  ParentNode: ScheduleRow;

}
