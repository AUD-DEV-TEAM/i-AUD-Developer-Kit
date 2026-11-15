import { Control } from "@AUD_CLIENT/control/Control";
import { ChartOptions } from "@AUD_CLIENT/control/charts/ChartOptions";
import { ExtraSeriesInfoCollection } from "@AUD_CLIENT/control/charts/ExtraSeriesInfoCollection";
import { NamedDictionary } from "@AUD_CLIENT/data/NamedDictionary";
import { Legend } from "@AUD_CLIENT/control/charts/Legend";
import { PlotOptions } from "@AUD_CLIENT/control/charts/PlotOptions";
import { Title } from "@AUD_CLIENT/control/charts/Title";
import { XAxis } from "@AUD_CLIENT/control/charts/XAxis";
import { YAxis } from "@AUD_CLIENT/control/charts/YAxis";
import { ExtraSeries } from "@AUD_CLIENT/control/charts/ExtraSeries";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { Chart } from "@AUD_CLIENT/control/Chart";
/**
 * Scatter 유형의 차트를 표현할 수 있는 차트 컨트롤입니다.
 */
export interface ScatterChart extends Control{

  /**
   * 보고서가 열리면서 자동으로 조회할지 여부를 가져오거나 설정합니다.
   */
  AutoRefresh: boolean;

  /**
   * Scatter 차트의 영역과 기본 옵션 정보를 가져옵니다.
   */
  ChartOptions: ChartOptions;

  /**
   * 내보내기 활성화 여부를 가져오거나 설정합니다.
   */
  DoExport: boolean;

  /**
   * 전체 조회 동작에서 조회 대상인지 여부를 가져오거나 설정합니다.
   */
  DoRefresh: boolean;

  /**
   * Scatter 차트에 바인딩된 계열의 객체 정보를 가져옵니다.
   */
  ExtraSeriesInfo: ExtraSeriesInfoCollection;

  /**
   * Scatter 차트의 데이터셋 필드 정보를 가져옵니다.
   */
  FieldInfo: NamedDictionary<any>;

  /**
   * 범례에 대한 정보를 가져옵니다.
   */
  Legend: Legend;

  /**
   * 계열별 차트 종류에 대한 구성 옵션 정보를 가져옵니다.
   */
  PlotOptions: PlotOptions;

  /**
   * Scatter 차트의 제목 옵션 정보를 가져옵니다.
   */
  Title: Title;

  /**
   * X축에 대한 정보를 가져옵니다.
   */
  XAxis: XAxis;

  /**
   * Y1축에 대한 정보를 가져옵니다.
   */
  Y1Axis: YAxis;

  /**
   * Y2축에 대한 정보를 가져옵니다.
   */
  Y2Axis: YAxis;

  /**
   * 차트의 계열을 추가합니다.
   *
   */
  AddSeries(): ExtraSeries;

  /**
   * Scatter 차트에 바인딩된 데이터셋을 초기화합니다.
   *
   */
  ClearDataSet(): DataSet;

  /**
   * 차트의 계열을 전부 삭제합니다.
   *
   */
  ClearSeries(): void;

  /**
   * Scatter 차트의 현재 정보를 기준으로 새로 그립니다.
   *
   */
  Draw(): void;

  /**
   * Scatter 차트에 바인딩된 데이터셋을 반환합니다.
   *
   */
  GetDataSet(): DataSet;

  /**
   * Scatter 차트에 바인딩된 데이터소스 이름을 반환합니다.
   *
   */
  GetDataSourceName(): string;

  /**
   * 엑셀 내보내기를 위한 JSON 정보를 반환합니다.
   *
   * @param range 엑셀 시트의 표시 시작 위치 (예: A5:J11)
   */
  GetExcelExportJSON(range: string): string;

  /**
   * 차트의 계열을 삭제합니다.
   *
   * @param seriesName 삭제할 계열 이름
   */
  RemoveSeries(seriesName: string): void;

  /**
   * Scatter 차트의 데이터셋을 변경합니다.
   *
   * @param dataset 데이터셋 객체
   */
  SetDataSet(dataset: DataSet): void;

  /**
   * Scatter 차트의 데이터소스를 변경합니다.
   *
   * @param name 변경할 데이터소스 이름
   */
  SetDataSourceName(name: string): void;

  /**
   * Base64 인코딩된 이미지 결과를 반환합니다.
   *
   * @param callback 이미지 변환 완료 후 호출되는 콜백 함수
   * ```js
   * function(base64ext){
   * 
   *               }	
   * ```
   */
  getBase64Image(callback: (value:string) => void): void;

  /**
   * @event
   *
   * 컨트롤에 데이터셋이 바인딩된 후 발생합니다.
   *
   * @param sender 이벤트가 발생한 Scatter 차트 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link ScatterChart}
   */
  OnDataBindEnd : (sender : ScatterChart
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 데이터셋의 레코드 수
     */
    RecordCount: number
  }
  ) => void;


  /**
   * @event
   *
   * 분산형/거품형 차트 컨트롤의 데이터 포인트를 클릭할 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 Scatter 차트 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link ScatterChart}
   */
  OnDataPointClick : (sender : ScatterChart
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 차트 종류
     */
    Type: number
    /**
     * 계열 이름
     */
    Series: string
    /**
     * X값 필드 이름
     */
    PointX: string
    /**
     * Y값 필드 이름
     */
    PointY: string
    /**
     * Z값 필드 이름 (거품형의 경우)
     */
    PointZ: string
    /**
     * Label값 필드 이름
     */
    PointLabel: string
    /**
     * X 값
     */
    ValueX: number
    /**
     * Y 값
     */
    ValueY: number
    /**
     * Z 값 (거품형의 경우)
     */
    ValueZ: number
    /**
     * Label 값
     */
    ValueLabel: number
    /**
     * 포인트 인덱스
     */
    PointIndex: number
  }
  ) => void;


  /**
   * @event
   *
   * 차트의 데이터 포인트를 클릭할 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 차트 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link ScatterChart}
   */
  OnLegendPointClick : (sender : ScatterChart
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 클릭한 포인트 이름
     */
    Label: string
    /**
     * 클릭한 포인트 색상
     */
    Color: string
    /**
     * 클릭 후 계열의 숨김 상태
     */
    Visible: boolean
    /**
     * 글자 색상
     */
    FontColor: string
    /**
     * 글자 굵기
     */
    FontWeight: string
    /**
     * 글자 크기
     */
    FontSize: string
    /**
     * 심볼 색상
     */
    SymbolColor: string
    /**
     * 취소 여부(계열을 비활성화 하지 않음)
     */
    Cancel: boolean
  }
  ) => void;
}
