import { enChartDataLabelType } from "@AUD_CLIENT/enums/chart/enChartDataLabelType";
/**
 * 기본 차트의 데이터 표시 영역에 대한 정보를 제공합니다.
 */
export interface PlotOptions{

  /**
   * 데이터레이블이 겹쳐도 무조건 표현할지 여부 (Default : false)
   * 
   */
  AllowOverlap: boolean;

  /**
   * 계열 표시 효과 시간(milliseconds)
   */
  Animation: number;

  /**
   * Null 데이터와 상관 없이 선을 연결할지 여부
(Line 유형 차트에서만 적용됨)
   */
  ConnectNulls: boolean;

  /**
   * 차트 유형이 세로 막대형의 경우, 계열 사이의 거리를 조절하는 기능
   * 
   * 값이 커질수록 계열 사이 간격이 멀어짐(0~0.4 값을 입력)
   * 
   * (Default: 0.2)
   * 
   */
  GroupPadding: number;

  /**
   * 차트 유형이 세로 막대형의 경우, 막대 사이의 거리를 조절하는 기능
   * 
   * 값이 커질수록 사이 간격이 멀어짐(0~1 값을 입력)
   * 
   * (Default: 0.1)
   * 
   */
  PointPadding: number;
  
  /** 
   * 차트의 데이터레이블 타입을 설정합니다.
   *
   * @param type 0:None, 1:Value, 2:ValueLabel
   */
  SetDataLabelsType(type: enChartDataLabelType): void;

}
