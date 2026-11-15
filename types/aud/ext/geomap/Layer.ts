/**
 * Layer 객체. AudMap 전용 `addLayer()` 로 추가한 레이어입니다.
 *
 */
export interface Layer{

  /**
   * 레이어의 Id를 반환합니다.
   *
   */
  Id: string;

  /**
   * 표시 여부
   *
   */
  Visible: boolean;

  /**
   * Layer를 숨깁니다.
   *
   * @example
   * ```js
   * var layer = map.addLayer(geoJson, 'AREA_LAYER');
   *
   * Button.OnClick = function(s, e) {
   *     if (layer.Visible) layer.hide();
   *     else layer.show();
   * };
   * ```
   */
  hide(): void;

  /**
   * Layer를 제거합니다.
   *
   * @example
   * ```js
   * var layer = map.addLayer(geoJson, 'AREA_LAYER');
   *
   * Button.OnClick = function(s, e) {
   *     layer.remove();
   *     layer = null;       // 제거한 객체는 다시 쓰지 않습니다
   * };
   * ```
   */
  remove(): void;

  /**
   * Layer를 표시합니다.
   *
   * @example
   * ```js
   * var layer = map.addLayer(geoJson, 'AREA_LAYER');
   * ```
   */
  show(): void;

}
