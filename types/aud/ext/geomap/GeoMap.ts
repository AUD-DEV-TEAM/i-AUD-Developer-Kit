import { DefaultMapStyle } from "@AUD_CLIENT/ext/geomap/DefaultMapStyle";
import { HighlightStyle } from "@AUD_CLIENT/ext/geomap/HighlightStyle";
import { Tooltip } from "@AUD_CLIENT/ext/geomap/Tooltip";
import { Line } from "@AUD_CLIENT/ext/geomap/Line";
import { Marker } from "@AUD_CLIENT/ext/geomap/Marker";
import { Overlay } from "@AUD_CLIENT/ext/geomap/Overlay";
import { DataTable } from "@AUD_CLIENT/data/DataTable";
import { enPropCursor } from "@AUD_CLIENT/enums/properties/enPropCursor";
import { Heatmap } from "@AUD_CLIENT/ext/geomap/Heatmap";
import { Layer } from "@AUD_CLIENT/ext/geomap/Layer";
import { enLayerType } from "@AUD_CLIENT/enums/geomap/enLayerType";
import { FeatureStyleProperty } from "./FeatureStyleProperty";
/**
 * GeoMap 컴포넌트
 *
 * @example
 * ```js
 * var addIn = Matrix.getObject('AddIn');            // GeoMap 을 올린 AddIn 컨트롤
 * addIn.OnComponentClassLoaded = function(sender, args) {
 *     var geoMap = addIn.getScriptClass();
 * };
 * ```
 */
export interface GeoMap{

  /**
   * Feature 위의 커서 스타일 정보
   * 
   */
  Cursor: enPropCursor;

  /**
   * AudMap 전용. Map의 기본 style 객체.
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
  DefaultMapStyle: DefaultMapStyle;

  /**
   * Map의 모든 Feature객체 정보
   */
  Features: any;

  /**
   * AudMap 전용. feature mouseover시의 하이라이트 기능의 style 객체.
   * `UseHighlightStyle` 이 true 일 때 마우스를 올린 권역에 적용됩니다.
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
  HighlightStyle: HighlightStyle;

  /**
   * 각 Component의 Map 객체
   */
  Map: any;

  /**
   * Map의 source
   */
  Source: any;

  /**
   * Tooltip 객체
   */
  Tooltip: Tooltip;

  /**
   * AudMap 전용. Map의 interaction 객체의 DoubleClickZoom 사용 유무를 설정합니다.
   * 
   */
  UseDoubleClickZoom: boolean;

  /**
   * AudMap 전용. Map의 interaction 객체의 DragPan 사용 유무를 설정합니다.
   */
  UseDragPan: boolean;

  /**
   * AudMap 전용. Feature mouseover 시의 하이라이트 기능 사용 유무. 기본값 false
   */
  UseHighlightStyle: boolean;

  /**
   * AudMap 전용. Map의 interaction 객체의 MouseWheelZoom 사용 유무를 설정합니다.
   */
  UseMouseWheelZoom: boolean;

  /**
   * AudMap 전용. OpenStreetMap의 타일 레이어를 배경 지도로 사용하는지 여부입니다.
   */
  UseOSM: boolean;

  /** 
   * Map의 모든 layer의 source가 refresh, 즉 초기화됩니다.
   *
   */
  Clear(): void;

  /** 
   * 지도 Component 를 Dispose 처리합니다.
   *
   */
  Dispose(): void;

  /** 
   * feature 정보가 존재하는 featureCollection 타입의 GeoJSON을 전달받아 Map이 Load됩니다.
   *
   * @example
   * ```js
   * // 서버 스크립트에서 받은 GeoJSON 을 로드합니다. 문자열이면 객체로 바꿔 전달합니다.
   * Matrix.RunScript('', 'READ_GEOJSON', function(p) {
   *     if (p.Success == false) { Matrix.Alert(p.Message); return; }
   *     var geoJson = (typeof p.DataSet === 'string') ? JSON.parse(p.DataSet) : p.DataSet;
   *     map.LoadMap(geoJson, true);    // true: 데이터 범위에 맞춰 중심·줌 조정 / false: 현재 화면 유지
   * });
   * ```
   * @param GeoJSON feature 정보가 존재하는 featureCollection 타입의 GeoJSON 객체.
   * @param isFit true 면 로드한 데이터 범위에 맞춰 중심과 줌을 조정하고, false 면 현재 중심과 줌을 유지합니다.
   */
  LoadMap(GeoJSON: any, isFit?: boolean): void;

  /** 
   * 지도를 Resize합니다.
   * 
   *
   */
  Resize(): void;

  /** 
   * AudMap 전용. Map 의 배경색을 지정합니다.
   *
   * @example
   * ```js
   * map.SetBackgroundColor('#E9EEFF');
   * ```
   * @param color hex 코드 또는 rgba 정보
   */
  SetBackgroundColor(color: string): void;

  /** 
   * Map의 style 속성, feature의 style 속성값 변경 후 해당 Method를 실행하면 변경된 값에 맞게 Map의 Layer가 change됩니다.
   *
   */
  Update(): void;

  /** 
   * 권역별 데이터를 로드하여 Layer 를 추가합니다.
   *
   * @param isFit true 일 경우 지도의 줌레벨을 Bound 에 맞추어서 보여줍니다.
   */
  addDomesticGeoJson(isFit?: boolean): void;

  /** 
   * AudMap 전용. DefaultLayer위에 HeatMap Layer를 추가합니다.
   *
   * @example
   * ```js
   * var geoJson = {
   *     "type": "FeatureCollection",
   *     "features": [
   *         { "type": "Feature", "geometry": { "type": "Point", "coordinates": [126.978, 37.566] }, "properties": { "density": 0.9 } },
   *         { "type": "Feature", "geometry": { "type": "Point", "coordinates": [129.075, 35.180] }, "properties": { "density": 0.4 } }
   *     ]
   * };
   * var heatmap = map.addHeatmap(geoJson);
   * heatmap.Blur = 11;      // 번짐 정도(px)
   * heatmap.Radius = 8;     // 점 반경(px)
   * ```
   * @param GeoJSON Point feature 로 구성된 featureCollection 타입의 GeoJSON. 좌표는 [경도, 위도]
   * @param property 
   */
  addHeatmap(GeoJSON: any, property: any): Heatmap;

  /** 
   * AudMap 전용. DefaultLayer위에 Layer를 추가합니다.
   * `LoadMap` 으로 그린 기본 레이어 위에 다른 GeoJSON 을 별도 레이어로 겹쳐 그립니다.
   *
   * @example
   * ```js
   * // 기본 레이어(LoadMap) 위에 다른 GeoJSON 을 겹쳐 그립니다. 색은 feature 의 properties 로 지정합니다.
   * var geoJson = {
   *     "type": "FeatureCollection",
   *     "features": [{
   *         "type": "Feature",
   *         "properties": { "LABEL": "관심구역", "FILL_COLOR": "#FF5722", "FILL_OPACITY": 0.3, "LINE_COLOR": "#FF5722", "LINE_WIDTH": 2 },
   *         "geometry": { "type": "Polygon", "coordinates": [[[126.9, 37.5], [127.1, 37.5], [127.1, 37.6], [126.9, 37.6], [126.9, 37.5]]] }
   *     }]
   * };
   * var layer = map.addLayer(geoJson, 'AREA_LAYER');
   * ```
   * @param GeoJSON featureCollection 타입의 GeoJSON. 좌표는 [경도, 위도]
   * @param id 레이어 식별자. 생략하면 자동으로 부여됩니다.
   */
  addLayer(GeoJSON: any, id?: string): Layer;
    
  /** 
   * 매개 변수 locations 정보에 맞는 위치에 Line을 생성하고, 해당 Line 객체를 반환합니다.
   *
   * @param locations line 꼭짓점에 해당하는 위도,경도 지리정보가 담긴 Array (eg.[['127.0448', '37.5038'],['126.9602', '37.5788']])
   */
  addLine(locations: any): Line;

  /** 
   * 매개 변수 markerInfos정보에 맞는 위치에 Marker를 생성하고, 생성한 Marker 객체의 배열을 반환합니다.
   * 반환 배열의 순서는 markerInfos 의 순서와 같습니다. `id` 를 생략하면 `name` 이 id 로 쓰이며, `removeMarkers(id)` 로 삭제할 때 사용합니다.
   *
   * @example
   * ```js
   * var markers = map.addMarker([
   *     { name: '서울', id: 'M_SEOUL', lonLat: [126.978, 37.566] },   // lonLat: [경도, 위도]
   *     { name: '부산', id: 'M_BUSAN', lonLat: [129.075, 35.180] }    // id 를 생략하면 name 이 id 가 됩니다
   * ]);
   * markers[0].setImg('pin.png', 0.5);     // 반환 배열 순서는 입력 순서와 같습니다
   *
   * Button.OnClick = function(s, e) {
   *     map.removeMarkers('M_BUSAN');      // id 로 하나만 삭제
   * };
   * ```
   * @param markerInfos 마커 위치에 해당하는 지리정보와 사용자 지정 ID가 담긴 Array (eg.[{'name' : '세방빌딩', 'id' : 'ID_AA', 'lonLat': ['127.0448', '37.5038']},{'name' : '경복궁', 'id' : 'ID_BB', 'lonLat': ['126.9602', '37.5788']}])
   */
  addMarker(markerInfos: any): Marker[];

  /** 
   * 지도 위에 Overlay 를 추가합니다. HTML 요소를 지도 좌표에 고정해 표시하거나, 보고서를 표시할 수 있습니다.
   *
   * @example
   * ```js
   * // 1) HTML 요소를 좌표에 붙이기
   * var el = document.createElement('div');
   * el.innerText = '서울';
   * el.style.cssText = 'padding:4px 8px;background:#fff;border:1px solid #333;';
   * var overlay = map.addOverlay({
   *     element: el,
   *     position: [126.978, 37.566]   // [경도, 위도]
   * });
   *
   * // 2) 보고서를 오버레이로 띄우기 (요소 크기를 지정해야 보고서가 보입니다)
   * var box = document.createElement('div');
   * box.style.width = '150px';
   * box.style.height = '100px';
   * var popup = map.addOverlay({
   *     element: box,
   *     position: [129.075, 35.180],
   *     reportCode: 'REP0000000000000000000000000000000'   // 열 보고서 코드
   * });
   * ```
   * @param options 옵션들
   */
  addOverlay(options?: { element: HTMLElement, position: number[], positioning?: string, offset?: number[], stopEvent?: boolean, reportCode?: string, params?: object, onLoaded?: Function }): Overlay;

  /** 
   * AudMap 전용. 지도 위의 특정 feature 위에 마우스를 올리면 해당 위치에 Tooltip을 생성하고 Tooltip객체를 반환합니다. Tooltip에는 feature의 'label' 정보가 표시됩니다.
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
  createTooltip(): Tooltip;

  /** 
   * AudMap 전용. 매개 변수 featureLabelName과 feature 객체의 LABEL 속성값과 일치하는 feature를 반환합니다.
   *
   * @example
   * ```js
   * var feature = map.getFeature('서울특별시');     // LABEL 이 일치하는 feature, 없으면 undefined
   * if (feature) {
   *     feature.setStyleProperty('FILL_COLOR', '#FF5722');   // FeatureStyleProperty 의 속성명 사용
   *     feature.setStyleProperty('FILL_OPACITY', 0.5);
   *     map.Update();
   * }
   * ```
   * @param featureLabelName 라벨 명
   */
  getFeature(featureLabelName: string): any;

  /** 
   * 매개 변수로 marker의 id 를 전달받고, 특정 marker 또는 전체 marker 를 삭제합니다.
   *
   * @example
   * ```js
   * map.addMarker([
   *     { name: '서울', id: 'M_SEOUL', lonLat: [126.978, 37.566] },
   *     { name: '부산', id: 'M_BUSAN', lonLat: [129.075, 35.180] }
   * ]);
   *
   * Button.OnClick = function(s, e) {
   *     map.removeMarkers('M_BUSAN');   // id 가 'M_BUSAN' 인 마커만 삭제
   *     map.removeMarkers();            // 전체 마커 삭제
   * };
   * ```
   * @param id 해당 id 에 맞는 Marker 만 삭제합니다. 생략하면 전체 Marker 를 삭제합니다.
   */
  removeMarkers(id?: string): void;

  /** 
   * 지도의 중심을 변경합니다.
   *
   * @example
   * ```js
   * Button.OnClick = function(s, e) {
   *     map.setCenter([126.978, 37.566]);   // [경도, 위도]
   * };
   * ```
   * @param coord 좌표 정보: [경도, 위도]
   */
  setCenter(coord: number[]): void;

  /**
   * AudMap 전용. DataTable의 각 행을 기준으로 권역 스타일을 일괄 적용합니다.
   * - DataTable의 `LABEL` 컬럼 값과 feature의 `LABEL` 속성값이 일치하는 권역에 스타일을 적용합니다.
   * - 스타일 컬럼명은 `FeatureStyleProperty`의 속성명(`FILL_COLOR`, `LINE_WIDTH`, `FONT_COLOR` 등)과 동일해야 하며,
   *   각 컬럼 값이 해당 권역의 스타일 속성으로 설정됩니다.
   * - `HOVER_` 접두사가 붙은 컬럼(`HOVER_FILL_COLOR`, `HOVER_FILL_OPACITY`,
   *   `HOVER_LINE_COLOR`, `HOVER_LINE_OPACITY`, `HOVER_LINE_WIDTH`)이 포함된 경우,
   *   해당 값은 마우스 오버 시 적용되는 하이라이트 스타일로 함께 등록됩니다.
   * 
   * @remarks
   * 스타일 변경 후에는 `Update()`를 호출해야 화면에 반영됩니다.
   * 
   * @example
   * ```js
   * map.setFeaturesStyleProperties(Matrix.getObject('DataGrid').getDataTable());
   * map.Update();
   * ```
   * 
   * @param dataTable LABEL column과 스타일 속성 column을 가진 DataTable
   */
  setFeaturesStyleProperties(dataTable: DataTable): void;

  /**
   * AudMap 전용. 특정 권역에 마우스를 올렸을 때 적용할 하이라이트 스타일을 등록합니다.
   * - `UseHighlightStyle`이 `true`일 때만 적용됩니다.
   * - `label`과 feature의 `LABEL` 속성값이 일치하는 권역에 하이라이트 스타일을 등록합니다.
   * - `style`의 속성명은 `FeatureStyleProperty`와 동일하며,
   *   `FILL_COLOR`, `FILL_OPACITY`, `LINE_COLOR`, `LINE_OPACITY`, `LINE_WIDTH`만 적용됩니다.
   *   폰트 관련 속성(`FONT_COLOR`, `FONT_SIZE` 등)은 무시됩니다.
   * - 같은 `label`로 다시 호출하면 기존 하이라이트 스타일을 덮어씁니다.
   * 
   * @remarks
   * 등록한 스타일을 화면에 반영하려면 `Update()`를 호출해야 합니다.
   * 
   * @example
   * ```js
   * map.addFeatureHoverStyle('서울특별시', { FILL_COLOR:'#666666', FILL_OPACITY:0.4 });
   * map.Update();
   * ```
   * @param label 대상 feature의 `LABEL` 속성값
   * @param style 마우스 오버 시 적용할 하이라이트 스타일
   */
  addFeatureHoverStyle(label: string, style: FeatureStyleProperty): void;

  /**
   * AudMap 전용. 등록된 모든 feature의 하이라이트 스타일을 제거합니다.
   * 
   * @remarks
   * 변경 사항을 화면에 반영하려면 `Update()`를 호출해야 합니다.
   * 
   * @example
   * ```js
   * map.clearFeatureHoverStyles();
   * map.Update();
   * ```
   */
  clearFeatureHoverStyles(): void;

  /**
   * @event 
   *
   * Map의 어떠한 Feature를 click시 발생합니다.
해당 Feature 객체를 전달받습니다.
   *
   * @example
   * ```js
   * map.OnFeatureClick = function(sender, args) {
   *     var label = args.feature.get('LABEL');          // 권역 이름 (KakaoMap 등은 args.feature.getProperties().LABEL)
   *     var coord = args.coordinate;                    // AudMap 전용: 클릭한 지점 [경도, 위도]
   *     Matrix.getObject('LBL_INFO').Text = label + ' (' + coord[0] + ', ' + coord[1] + ')';
   * };
   * ```
   * @param args
   *
   * Parameter Info
   */
  OnFeatureClick : (sender : GeoMap
  , args : { 
      /**
       * {X: offsetX, Y: offsetY}
       * 
       */
      point: any
      /**
       * feature 객체
       * 
       */
      feature: any
      /**
       * AudMap 전용. default Layer의 feature 객체
       * 
       */
      defaultFeature: any
      /**
       * AudMap 전용. Map의 모든 Layer의 feature 객체
       * 
       */
      allFeatures: any
      /**
       * AudMap 전용. [longitude, latitude]
       * 
       */
      coordinate: Array<any>
      /**
       * AudMap 전용. feature가 속한 Layer 타입
       * 
       */
      type: enLayerType
  }
  ) => void;


  /**
   * @event 
   *
   * Map의 어떠한 Feature에서 마우스가 벗어날 때 발생합니다.
해당 Feature 객체를 전달받습니다. 단, feature가 없는 경우, undefined를 전달합니다.
   *
   * @example
   * ```js
   * map.OnFeatureMouseOut = function(sender, args) {
   *     var label = args.feature ? args.feature.get('LABEL') : '';   // 벗어난 권역 이름
   *     Matrix.getObject('LBL_INFO').Text = '';
   * };
   * ```
   * @param args
   *
   * Parameter Info
   */
  OnFeatureMouseOut : (sender : GeoMap
  , args : { 
    /**
     * {X: offsetX, Y: offsetY}
     */
    point: any
    /**
     * feature 객체
     */
    feature: any
    /**
     * AudMap 전용. feature가 속한 Layer 타입
     * 
     */
    type: enLayerType
  }
  ) => void;


  /**
   * @event 
   *
   * Map의 어떠한 Feature를 mouseover시 발생합니다.
해당 Feature 객체를 전달받습니다.
   *
   * @example
   * ```js
   * map.OnFeatureMouseOver = function(sender, args) {
   *     var label = args.feature.get('LABEL');          // 마우스를 올린 권역 이름
   *     Matrix.getObject('LBL_INFO').Text = label + ' / X:' + args.point.X + ' Y:' + args.point.Y;
   * };
   * ```
   * @param args
   *
   * Parameter Info
   */
  OnFeatureMouseOver : (sender : GeoMap
  , args : { 
    /**
     * {X: offsetX, Y: offsetY}
     */
    point: any
    /**
     * feature 객체
     */
    feature: any
    /**
     * AudMap 전용. feature가 속한 Layer 타입
     * 
     */
    type: enLayerType
  }
  ) => void;


  /**
   * @event 
   *
   * Map의 Feature와 Marker 객체 외를 클릭할 때 발생합니다.
   *
   * @example
   * ```js
   * map.OnMapClick = function(sender, args) {
   *     var coord = args.coordinate;          // 클릭한 지점 [경도, 위도]
   *     map.setCenter(coord);                 // 클릭한 지점으로 중심 이동
   * };
   * ```
   * @param args
   *
   * Parameter Info
   */
  OnMapClick : (sender : GeoMap
  , args : { 
    /**
     * {X: offsetX, Y: offsetY}
     */
    point: any
    /**
     * [longitude, latitude]
     */
    coordinate: Array<any>
  }
  ) => void;


  /**
   * @event 
   *
   * LoadMap이 끝난 후, 즉 Map이 load되고 나서 발생합니다.
   *
   * @example
   * ```js
   * map.OnMapLoaded = function(sender, args) {
   *     // 지도가 처음 그려질 때와 LoadMap 이 끝날 때마다 발생합니다
   * };
   * ```
   * @param args
   *
   * Parameter Info
   */
  OnMapLoaded : (sender : GeoMap
  , args : { 
  }
  ) => void;


  /**
   * @event 
   *
   * Map에 Marker가 존재하고 해당 Marker를 click시 발생합니다.
해당 Marker 객체와 아래 Layer의 Feature 객체를 전달받습니다.
   *
   * @example
   * ```js
   * map.OnMarkerClick = function(sender, args) {
   *     var id = args.marker.getId();                   // addMarker 에 넘긴 id (없으면 name)
   *     Matrix.getObject('LBL_INFO').Text = id;
   * };
   * ```
   * @param args
   *
   * Parameter Info
   */
  OnMarkerClick : (sender : GeoMap
  , args : { 
    /**
     * {X: offsetX, Y: offsetY}
     * 
     * ※ KakaoMap 미제공
     * 
     */
    point: any
    /**
     * marker 객체
     * 
     */
    marker: any
    /**
     * AudMap 전용. feature 객체 또는 undefined
     * 
     */
    feature: any
    /**
     * AudMap 전용. [longitude, latitude]
     * 
     */
    coordinate: Array<any>
    /**
     * AudMap 전용. MARKER
     * 
     */
    type: enLayerType
  }) => void;


  /**
   * @event 
   *
   * Map에 Marker가 존재하고 해당 Marker 에 마우스아웃시 발생합니다.
   *
   * @example
   * ```js
   * map.OnMarkerMouseOut = function(sender, args) {
   *     var id = args.marker.getId();                   // 벗어난 마커의 id
   *     Matrix.getObject('LBL_INFO').Text = '';
   * };
   * ```
   * @param args
   *
   * Parameter Info
   */
  OnMarkerMouseOut : (sender : GeoMap
  , args : { 
    /**
     * {X: offsetX, Y: offsetY}
     * 
     * ※ KakaoMap 미제공
     * 
     */
    point: any
    /**
     * marker 객체
     * 
     */
    marker: any
    /**
     * AudMap 전용. feature 객체 또는 undefined
     * 
     */
    feature: any
    /**
     * AudMap 전용. MARKER
     * 
     */
    type: enLayerType
  }
  ) => void;


  /**
   * @event 
   *
   * Map에 Marker가 존재하고 해당 Marker를 mouseover시 발생합니다.
해당 Marker 객체를 전달받습니다.
   *
   * @example
   * ```js
   * map.OnMarkerMouseOver = function(sender, args) {
   *     var id = args.marker.getId();                   // 마우스를 올린 마커의 id
   *     Matrix.getObject('LBL_INFO').Text = id;
   * };
   * ```
   * @param args
   *
   * Parameter Info
   */
  OnMarkerMouseOver : (sender : GeoMap
  , args : { 
    /**
     * {X: offsetX, Y: offsetY}
     * 
     * ※ KakaoMap 미제공
     * 
     */
    point: any
    /**
     * marker 객체
     * 
     */
    marker: any
    /**
     * AudMap 전용. feature 객체 또는 undefined
     * 
     */
    feature: any
    /**
     * AudMap 전용. MARKER
     * 
     */
    type: enLayerType
  }
  ) => void;


}
