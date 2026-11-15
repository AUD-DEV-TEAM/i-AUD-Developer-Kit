import { enChartType } from "@AUD_CLIENT/enums/chart/enChartType";
/**
 * 차트의 영역과 기본적인 옵션 정보를 제공합니다.
 */
export interface ChartOptions{

  /**
   * 차트 유형
   */
  ChartType: enChartType;

  /**
   * 3D 속성 정보 객체
   * 
   * @internal
   */
  Options3d: any;

  /**
   * 3D Alpha 정보
   * 
   * @internal
   */
  Options3dAlpha: number;

  /**
   * 3D Beta 정보
   * 
   * @internal
   */
  Options3dBeta: number;

  /**
   * 3D Depth 정보
   * 
   * @internal
   */
  Options3dDepth: number;

  /**
   * 툴팁 기능 활성화 여부
   */
  Tooltip: boolean;

  /**
   * Tooltip 수식
   */
  TooltipFormatter: string;

  /**
   * 툴팁 위치 옵션
   */
  TooltipPositioner: string;

  /**
   * DOC export 사용 여부
   */
  UseDOCExport: boolean;

  /**
   * 디자인 메뉴 사용 여부
   */
  UseDesignMenu: boolean;

  /**
   * Excel export 사용 여부
   */
  UseExcelExport: boolean;

  /**
   * HML export 사용 여부
   */
  UseHMLExport: boolean;

  /**
   * PPT export 사용 여부
   */
  UsePPTExport: boolean;

  /**
   * 확대 기능 활성화 여부 (Polygon Chart는 지원하지 않음)
   */
  Zoom: boolean;

  /** 
   * 계열별 색상을 지정합니다.
   *
   * @example
   * ```js
   * //차트의 팔렛트 색상을 업데이트 합니다.
   * var Chart = Matrix.getObject("Chart"); 
   * var colors = ["#CCE8C8","#8DD0D0","#4BB9D6","#3495C6","#2B6FAE","#234797","#191E80","#111558"];
   * Chart.ChartOptions.SetCustomPalette(colors);
   * Chart.Draw(();
   * ```
   * @param pltt 색상코드를 string array 형태로 지정
   */
  SetCustomPalette(pltt: string[]): void;

}
