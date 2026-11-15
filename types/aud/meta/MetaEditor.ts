import { Control } from "@AUD_CLIENT/control/Control";
/**
 * i-META Viewer 쿼리 미리 보기 영역
 * @internal
 */
export interface MetaEditor extends Control{

  /** 
   * SQL Text를 설정하는 메소드
   *
   * @param sqlText SQL 문
   * @internal
   */
  SetValue(sqlText: string): void;

}
