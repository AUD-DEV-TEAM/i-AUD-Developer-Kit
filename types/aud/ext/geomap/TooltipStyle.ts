/**
 * Tooltip의 스타일 객체. 각 속성에 값을 대입하면 바로 적용됩니다.
 *
 * @example
 * ```js
 * var tooltip = map.createTooltip();
 * tooltip.Style.Width = 180;                // 너비(px)
 * tooltip.Style.BackgroundColor = '#303031';
 * tooltip.Style.Color = '#FFFFFF';          // 글자 색
 * tooltip.Style.Size = 12;                  // 글자 크기(px)
 * ```
 */
export interface TooltipStyle{

  /**
   * Tooltip의 배경색. hex 코드 또는 rgba 문자열
   */
  BackgroundColor: string;

  /**
   * Tooltip의 폰트색. hex 코드 또는 rgba 문자열
   */
  Color: string;

  /**
   * Tooltip의 높이(px)
   */
  Height: number;

  /**
   * Tooltip의 폰트 크기(px)
   */
  Size: number;

  /**
   * Tooltip의 너비(px)
   */
  Width: number;

}
