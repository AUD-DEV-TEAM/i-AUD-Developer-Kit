/**
 * Map의 기본 style 객체.
 * AudMap 전용. `LoadMap` 으로 그린 기본 레이어에서 권역별 스타일을 따로 지정하지 않은 feature 에 적용됩니다.
 * 값을 바꾼 뒤 `Update()` 를 호출해야 화면에 반영됩니다.
 *
 * @example
 * ```js
 * var style = map.DefaultMapStyle;
 * style.getFill().setColor('#EEEEF3');        // 권역 채우기 색
 * style.getStroke().setColor('#FFFFFF');      // 외곽선 색
 * style.getStroke().setWidth(1.1);            // 외곽선 두께(px)
 * style.getFont().setSize('11px');            // 라벨 글자 크기 (CSS 단위 포함)
 * style.getFont().setColor('#303031');        // 라벨 글자 색
 * map.Update();                               // 변경 반영
 * ```
 */
export interface DefaultMapStyle{

  /**
   * 권역 채우기(fill) 스타일. `getColor()` / `setColor(color)` 로 색을 읽고 바꿉니다. 색은 hex 코드 또는 rgba 문자열
   */
  fill: any;

  /**
   * 라벨 글꼴(font) 스타일. 색·크기·글꼴명을 읽고 바꿉니다.
   */
  font: any;

  /**
   * 외곽선(stroke) 스타일. 색과 두께(px)를 읽고 바꿉니다.
   */
  stroke: any;

  /**
   * fill 반환
   *
   */
  getFill(): any;

  /** 
   * font 반환
   *
   */
  getFont(): any;

  /** 
   * stroke 반환
   *
   */
  getStroke(): any;

}
