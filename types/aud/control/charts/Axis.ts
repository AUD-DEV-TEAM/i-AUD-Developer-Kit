import { PlotBand } from "@AUD_CLIENT/control/charts/PlotBand";

/**
 * 기준선 라벨 설정 객체. {@link Axis.PlotLinesLabel}에 지정합니다.
 */
export interface PlotLinesLabel {

  /**
   * 라벨 텍스트 (기본값: 기준선의 기준 값). Formatter를 지정하면 무시됩니다.
   */
  Text?: string;

  /**
   * 수평 정렬 ("left", "center", "right", 기본값: "left")
   */
  Align?: string;

  /**
   * 수직 정렬 ("top", "middle", "bottom", 기본값: "top")
   */
  VerticalAlign?: string;

  /**
   * 라벨의 X 오프셋 (px, 기본값: -3)
   */
  X?: number;

  /**
   * 라벨의 Y 오프셋 (px)
   */
  Y?: number;

  /**
   * 라벨의 회전 각도. Formatter를 지정하면 무시됩니다.
   */
  Rotation?: number;

  /**
   * 라벨 글꼴 스타일 (Color, FontSize, FontBold, FontItalic, FontFamily). Formatter를 지정하면 무시됩니다.
   */
  Style?: {
    Color?: string;
    FontSize?: number;
    FontBold?: boolean;
    FontItalic?: boolean;
    FontFamily?: string;
  }

  /**
   * 라벨을 HTML로 재정의하는 함수. 함수 안의 this.options로 기준선 옵션(value, color, dashStyle, label 등)에 접근합니다.
   * Formatter를 지정하면 Text, Style, Rotation은 무시됩니다. (Text 값은 Formatter 안에서 this.options.label.text로 읽을 수 있습니다.)
   */
  Formatter?: Function;
}

/**
 * 차트 X/Y축의 공통 속성을 정의하는 인터페이스.
 * {@link XAxis}, {@link YAxis}가 이 인터페이스를 상속합니다.
 */
export interface Axis{

  /**
   * 최대값 자동 계산 여부
   */
  AutoMax: boolean;

  /**
   * 최소값 자동 계산 여부
   */
  AutoMin: boolean;

  /**
   * 보조 눈금 단위 자동 설정 여부
   */
  AutoMinorTickInterval: boolean;

  /**
   * 주 눈금 단위 자동 설정 여부
   */
  AutoTickInterval: boolean;

  /**
   * 축 하단의 기본 선 색상 (e.g., "#333333")
   */
  BaseLineColor: string;

  /**
   * 캡션
   * 
   * @internal
   */
  Caption: string;

  /**
   * 축 라벨을 재정의하는 함수.
   * 함수에 전달되는 인자: val(현재 라벨 값), pos(라벨 순서), categories(전체 카테고리 목록)
   *
   * @example
   * ```js
   * var Chart = Matrix.getObject("Chart");
   * Chart.XAxis.Formatter = function(val, pos, categories) {
   *     return val + "월";
   * };
   * Chart.Draw();
   * ```
   */
  Formatter: Function;

  /**
   * 축 라벨의 표시 각도 (e.g., "-45", "90")
   */
  LabelAngle: string;

  /**
   * 제목 다국어 처리 시 필요한 다국어 코드
   */
  LanguageCode: string;

  /**
   * 축의 최대값. AutoMax가 false일 때 적용됩니다.
   */
  MaxValue: number;

  /**
   * 축의 최소값. AutoMin이 false일 때 적용됩니다.
   */
  MinValue: number;

  /**
   * 보조 눈금 단위 값
   */
  MinorTickInterval: boolean;

  /**
   * 이름
   * 
   * @internal
   */
  Name: string;

  /**
   * 축의 특정 영역을 색상으로 강조 표시하는 PlotBand 배열
   *
   * @example
   * ```js
   * var Chart = Matrix.getObject("Chart");
   * Chart.Y1Axis.PlotBands = [
   *     { color: "rgba(255, 0, 0, 0.1)", from: 0, to: 50 },
   *     { color: "rgba(0, 255, 0, 0.1)", from: 50, to: 100 }
   * ];
   * Chart.Draw();
   * ```
   */
  PlotBands: Array<PlotBand>;

  /**
   * 축 제목 텍스트
   */
  Text: string;

  /**
   * 눈금(Tick)의 색상 (e.g., "#CCCCCC")
   */
  TickColor: string;

  /**
   * 주 눈금 단위 값. AutoTickInterval이 false일 때 적용됩니다.
   */
  TickInterval: number;

  /**
   * 눈금(Tick)의 두께 (px)
   */
  TickWidth: number;

  /**
   * 보조 눈금 단위 사용 여부 (기본값: false)
   */
  UseMinorTickInterval: boolean;

  /**
   * 축 표시 여부
   */
  Visible: boolean;

  /**
   * 기준선의 색
   */
  PlotLinesColor: string;

  /**
   * 기준선의 선 유형(default:solid)
   */
  PlotLinesDashStyle: string;

  /**
   * 기준선의 기준 값
   */
  PlotLinesValue: number;

  /**
   * 기준선 표시 할 경우 기준 값 표시 여부
   */
  PlotLinesValueVisibled: boolean;

  /**
   * 기준선의 두께
   */
  PlotLinesWidth: number;

  /**
   * 기준선 라벨 속성.
   * PlotLinesWidth가 0보다 크고 PlotLinesValueVisibled가 true일 때 적용됩니다.
   * Formatter를 지정하면 Text, Style, Rotation은 무시되고 Formatter가 반환한 HTML로 표시됩니다.
   *
   * @example
   * ```js
   * var Chart = Matrix.getObject("Chart");
   * Chart.XAxis.PlotLinesWidth = 2;
   * Chart.XAxis.PlotLinesValue = 3;
   * Chart.XAxis.PlotLinesValueVisibled = true;
   *
   * var plotLinesLabel = {};
   * plotLinesLabel['Text'] = 'XAP';
   * plotLinesLabel['X'] = 10;
   * plotLinesLabel['Y'] = 5;
   * plotLinesLabel['Rotation'] = 90;
   * plotLinesLabel['Align'] = 'left';            // left, center, right
   * plotLinesLabel['VerticalAlign'] = 'bottom';  // top, middle, bottom
   *
   * var style = {};
   * style['Color'] = '#8041D9';
   * style['FontSize'] = 15;
   * style['FontBold'] = true;
   * style['FontItalic'] = true;
   * style['FontFamily'] = '궁서체';
   *
   * plotLinesLabel['Style'] = style;
   * plotLinesLabel.Formatter = function () {
   *     var currentValue = this.options.value;      // 현재 값
   *     var dashStyle = this.options.dashStyle;     // 현재 DashStyle
   *     var color = this.options.color;             // 현재 color
   *     var text = this.options.label.text;         // 현재 text
   *
   *     // 원하는 HTML 태그 형태로 문자열을 조합하여 반환합니다.
   *     return '<div style="background-color: #f8f9fa; border: 1px solid #ccc; padding: 4px 8px; border-radius: 4px;">'
   *         + '<span style="color: ' + color + ';">Value : ' + currentValue + '</span></div>';
   * };
   *
   * Chart.XAxis.PlotLinesLabel = plotLinesLabel;
   * Chart.Draw();
   * ```
   */
  PlotLinesLabel: PlotLinesLabel;
}
