import { Axis } from "@AUD_CLIENT/control/charts/Axis";

/**
 * 누적 데이터레이블 스타일 객체. {@link YAxis.StackLabelStyle}에 지정합니다.
 * 지정하지 않은 속성은 기본값으로 표시됩니다.
 */
export interface StackLabelStyle {

  /**
   * 데이터레이블 텍스트 글자 색상 (기본값: "#000000")
   */
  Color?: string;

  /**
   * 데이터레이블 텍스트의 글자 크기 (px, 기본값: 11)
   */
  FontSize?: number;

  /**
   * 데이터레이블 텍스트 글자 굵기 ("normal", "bold", 기본값: "normal")
   */
  FontWeight?: string;

  /**
   * 데이터레이블 텍스트의 기울기 관련 스타일 ("normal", "italic", 기본값: "normal")
   */
  FontStyle?: string;

  /**
   * 데이터레이블 텍스트의 Font 유형 (기본값: "inherit")
   */
  FontFamily?: string;

  /**
   * 데이터레이블 투명도 (0~1, 기본값: 1)
   */
  Opacity?: number;

  /**
   * 데이터레이블 테두리에 대한 굵기 (px, 기본값: 0)
   */
  BorderWidth?: number;

  /**
   * 데이터레이블 테두리에 대한 스타일 ("none", "solid", "double", "dotted" 등, 기본값: "none")
   */
  BorderStyle?: string;

  /**
   * 데이터레이블 테두리에 대한 색상 (기본값: 투명)
   */
  BorderColor?: string;

  /**
   * 데이터레이블 테두리에 대한 Radius (px, 기본값: 0)
   */
  BorderRadius?: number;

  /**
   * 데이터레이블에 대한 Padding (px, 기본값: 0)
   */
  Padding?: number;

  /**
   * 데이터레이블에 대한 배경 색상 (기본값: 없음)
   */
  BackgroundColor?: string;
}

/**
 * Y축에 대한 정보를 제공합니다.
 */
export interface YAxis extends Axis{

  /**
   * 축의 서식
   */
  AnnoFormat: string;

  /**
   * 축의 Items의 글자 스타일-굵기 여부
   */
  FontBold: boolean;

  /**
   * 축의 Items의 글자 색
   */
  FontColor: string;

  /**
   * 축의 Items의 글자 유형
   */
  FontFamily: string;

  /**
   * 축의 Items의 글자 스타일-기울림 여부
   */
  FontItalic: boolean;

  /**
   * 축의 Items의 글자 크기
   */
  FontSize: number;

  /**
   * 축의 각각의 Items 영역의 너비
   */
  LabelsWidth: number;

  /**
   * 축의 Items별 X offset 값(default:undefined)
   */
  LabelsX: number;

  /**
   * 축의 Items별 Y offset 값(default:3)
   */
  LabelsY: number;

  /**
   * 누적 데이터레이블 사용 여부 (기본값: false).
   * 계열이 누적(stacking) 유형인 차트에서 X축 항목마다 누적 합계 등을 표시합니다.
   * Y1Axis 에 설정한 값만 적용됩니다.
   *
   * @example
   * ```js
   * var Chart = Matrix.getObject("Chart");
   * Chart.Y1Axis.UseStackLabel = true;
   * Chart.Y1Axis.StackLabelFormat = "{0:N0}";
   * Chart.Draw();
   * ```
   */
  UseStackLabel: boolean;

  /**
   * 누적 데이터레이블 순합계 표시 여부 (기본값: false).
   * 컬럼·바 누적 차트에서 같은 X축 항목에 양수와 음수 값이 함께 있으면 양수 스택과 음수 스택에 데이터레이블이 각각 표시됩니다.
   * true 이면 두 스택의 합계를 더한 순합계를 한쪽 스택에만 표시합니다.
   * 순합계가 0 이상이면 양수 스택에, 0 미만이면 음수 스택에 표시합니다.
   * UseStackLabel 이 true 일 때 적용됩니다.
   *
   * @example
   * ```js
   * var Chart = Matrix.getObject("Chart");
   * Chart.Y1Axis.UseStackLabel = true;
   * Chart.Y1Axis.UseStackLabelCombine = true;
   * Chart.Draw();
   * ```
   */
  UseStackLabelCombine: boolean;

  /**
   * 누적 데이터레이블에 대한 스타일 객체.
   * 지정하지 않은 속성은 기본값으로 표시됩니다.
   *
   * @example
   * ```js
   * var Chart = Matrix.getObject("Chart");
   * Chart.Y1Axis.UseStackLabel = true;
   * Chart.Y1Axis.StackLabelStyle = {
   *     Color: "#FFFFFF",
   *     FontSize: 12,
   *     FontWeight: "bold",
   *     BackgroundColor: "#1F4E79",
   *     BorderRadius: 3,
   *     Padding: 2
   * };
   * Chart.Draw();
   * ```
   */
  StackLabelStyle: StackLabelStyle;

  /**
   * 누적 데이터레이블로 표현되는 값에 대한 서식 (기본값: "{0:N0}").
   * StackLabelText 를 지정하지 않으면 누적 합계에 이 서식을 적용해 표시합니다.
   * StackLabelText 의 예약어에 서식을 지정하지 않은 경우에도 이 서식을 사용합니다.
   */
  StackLabelFormat: string;

  /**
   * 누적 데이터레이블로 표현되는 텍스트 (기본값: "", 누적 합계만 표시).
   * 다음 예약어를 사용할 수 있으며, 예약어 안에 `|` 로 서식을 지정하지 않으면 StackLabelFormat 을 적용합니다.
   * - `<@SUM@>`, `<@AVG@>`, `<@MAX@>`, `<@MIN@>` : 해당 X축 항목의 누적 합계 / 평균 / 최대 / 최소 (예: `<@AVG|{0:N1}@>`)
   * - `<@[계열명]@>` : 해당 X축 항목의 특정 계열 값 (예: `<@[SALES|{0:N0}]@>`)
   *
   * @example
   * ```js
   * var Chart = Matrix.getObject("Chart");
   * Chart.Y1Axis.UseStackLabel = true;
   * Chart.Y1Axis.StackLabelText = "합계 <@SUM@> (평균 <@AVG|{0:N1}@>)";
   * Chart.Draw();
   * ```
   */
  StackLabelText: string;

  /**
   * 누적 데이터레이블로 표현되는 X Offset 정보 (px, 기본값: 0). 양수면 오른쪽, 음수면 왼쪽으로 이동합니다.
   */
  StackLabelOffsetX: number;

  /**
   * 누적 데이터레이블로 표현되는 Y Offset 정보 (px, 기본값: -6). 음수면 위로, 양수면 아래로 이동합니다.
   */
  StackLabelOffsetY: number;
}
