/**
 * Layer 타입. AudMap 의 feature·marker 이벤트 인자 `args.type` 으로 전달되어, 이벤트가 발생한 feature 가 어느 레이어에 속하는지 알려줍니다.
 *
 * @enum
 */
export enum enLayerType{

  /**
   * `LoadMap()` 으로 그린 기본 레이어의 feature
   */  "DEFAULT" = "DEFAULT",

  /**
   * `addMarker()` 로 만든 마커
   */  "MARKER" = "MARKER",

  /**
   * `addHeatmap()` 으로 만든 히트맵 레이어
   */  "HEATMAP" = "HEATMAP",

  /**
   * `addLayer()` 로 추가한 사용자 레이어의 feature
   */  "CUSTOM" = "CUSTOM",

}
