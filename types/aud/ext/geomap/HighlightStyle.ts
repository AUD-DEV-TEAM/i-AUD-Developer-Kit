/**
 * feature mouseover시의 하이라이트 기능의 style 객체.
 * AudMap 전용. `UseHighlightStyle` 이 true 일 때 마우스를 올린 권역에 적용됩니다.
 * `addFeatureHoverStyle` 로 권역별 스타일을 등록한 권역에는 그 스타일이 우선합니다.
 * 변경한 값은 다음에 권역에 마우스를 올릴 때부터 적용됩니다.
 *
 * @example
 * ```js
 * map.UseHighlightStyle = true;                   // 하이라이트 기능 켜기
 * var style = map.HighlightStyle;
 * style.getStroke().setColor('#2E4FEC');          // 외곽선 색
 * style.getStroke().setWidth(2);                  // 외곽선 두께(px)
 * style.getFill().setColor('rgba(46, 79, 236, 0.2)');   // 채우기 색 (투명도 포함 가능)
 * ```
 */
export interface HighlightStyle{

  /**
   * 하이라이트 채우기(fill) 스타일. `getColor()` / `setColor(color)` 로 색을 읽고 바꿉니다. 색은 hex 코드 또는 rgba 문자열
   */
  fill: any;

  /**
   * 하이라이트 외곽선(stroke) 스타일. 색과 두께(px)를 읽고 바꿉니다.
   */
  stroke: any;

  /**
   * fill 반환
   *
   */
  getFill(): any;

  /**
   * stroke 반환
   *
   */
  getStroke(): any;

}
