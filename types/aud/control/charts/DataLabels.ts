import { DataLabelsStyle } from "@AUD_CLIENT/control/charts/DataLabelsStyle";
/**
 * 데이터 레이블 객체 정보를 제공합니다.
 */
export interface DataLabels{

  /**
   * 데이터레이블 필드, 수식일 때, 데이터레이블의 테두리를 표현
   */
  UseTextOutline: boolean;
  
  /**
   * 데이터 레이블의 스타일 정보를 제공합니다.
   */
  Style: DataLabelsStyle;

}
