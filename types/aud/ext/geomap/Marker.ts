/**
 * Marker 객체
 */
export interface Marker{

  /**
   * 해당 marker의 id를 반환합니다.
   *
   * @example
   * ```js
   * // marker 객체 생성 //
   * var markerLocation = [[x, y]];    // 위치 정보 전달
   * var marker = map.addMarker(markerLocation);
   *
   * Button.OnClick = function(s, e) {
   *     var markerInfo = marker.getId();
   *     alert(markerInfo);
   * }
   * ```
   */
  getId(): Marker;

  /**
   * Marker 를 숨깁니다.
   *
   * @example
   * ```js
   * var markers = map.addMarker([{ name: '서울', id: 'M_SEOUL', lonLat: [126.978, 37.566] }]);
   *
   * Button.OnClick = function(s, e) {
   *     markers[0].hide();      // show() 로 다시 표시합니다
   * };
   * ```
   */
  hide(): void;

  /**
   * Marker 를 삭제합니다.
   *
   * @example
   * ```js
   * var markers = map.addMarker([{ name: '서울', id: 'M_SEOUL', lonLat: [126.978, 37.566] }]);
   *
   * Button.OnClick = function(s, e) {
   *     markers[0].remove();    // 지도에서 삭제. map.removeMarkers('M_SEOUL') 과 같습니다
   * };
   * ```
   */
  remove(): Marker | void;

  /**
   * 설정한 이미지를 scale에 맞게 제공합니다.
   *
   * @example
   * ```js
   * // marker 객체 생성 //
   * var markerLocation = [[x, y]];    // 위치 정보 전달
   * var marker = map.addMarker(markerLocation);
   *
   * Button.OnClick = function(s, e) {
   *     marker.setImg('pin.png', 0.08);
   * }
   * ```
   * @param imgUrl contextpath/reports/WEB_IMAGES 아래의 이미지 파일을 입력합니다.
   * @param imgScale 빈 값이 입력되면 기본 스케일로 1이 적용됩니다.
   */
  setImg(imgUrl: string, imgScale?: number): void;

  /**
   * Marker 를 보여줍니다.
   *
   * @example
   * ```js
   * var markers = map.addMarker([{ name: '서울', id: 'M_SEOUL', lonLat: [126.978, 37.566] }]);
   * ```
   */
  show(): void;

}
