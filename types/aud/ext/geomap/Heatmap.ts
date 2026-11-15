/**
 * Heatmap 객체
 *
 */
export interface Heatmap{

  /**
   * Heatmap의 blur(번짐 정도, px)를 반환하거나 설정합니다.
   *
   * @example
   * ```js
   * var heatmap = map.addHeatmap(geoJson, { weightProperty: 'density' });
   * heatmap.Blur = 11;      // 번짐 정도(px)
   * heatmap.Radius = 8;     // 점 반경(px)
   * ```
   */
  Blur: number;

  /**
   * 레이어의 Id를 반환합니다.
   *
   */
  Id: string;

  /**
   * Heatmap의 Radius(점 반경, px)를 반환하거나 설정합니다.
   *
   * @example
   * ```js
   * var heatmap = map.addHeatmap(geoJson, { weightProperty: 'density' });
   * heatmap.Radius = 20;    // 점 반경(px)을 키워 더 넓게 퍼지도록
   * ```
   */
  Radius: number;

  /**
   * 표시 여부
   *
   */
  Visible: boolean;

  /**
   * Heatmap Layer를 숨깁니다.
   *
   * @example
   * ```js
   * var heatmap = map.addHeatmap(geoJson, { weightProperty: 'density' });
   *
   * Button.OnClick = function(s, e) {
   *     if (heatmap.Visible) heatmap.hide();
   *     else heatmap.show();
   * };
   * ```
   */
  hide(): void;

  /**
   * Heatmap Layer를 제거합니다.
   *
   * @example
   * ```js
   * var heatmap = map.addHeatmap(geoJson, { weightProperty: 'density' });
   *
   * Button.OnClick = function(s, e) {
   *     heatmap.remove();
   *     heatmap = null;     // 제거한 객체는 다시 쓰지 않습니다
   * };
   * ```
   */
  remove(): void;

  /**
   * Heatmap Layer를 표시합니다.
   *
   * @example
   * ```js
   * var heatmap = map.addHeatmap(geoJson, { weightProperty: 'density' });
   * ```
   */
  show(): void;

}
