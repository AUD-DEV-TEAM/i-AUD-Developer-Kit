/**
 * 엑셀 모델을 HTML Table 형태로 출력하는 기능을 제공합니다.
 *
 * @example
 * ```js
 * var req = Matrix.getRequest();
 * var res = Matrix.getResponse();
 * var util = Matrix.getUtility();
 * var fso = Matrix.getFileSystemObject();
 *
 * //----------------------------------------------
 * // 패턴1: MX-GRID 엑셀 모델을 HTML 파일로 변환
 * //----------------------------------------------
 * var wb = Matrix.OpenWorkBook(req.getReportCode(), "MX_GRID_CODE", true);
 * wb.Calculate(true);
 *
 * var folderName = "_TEMP_";
 * var fileName = util.getUniqueKey("HTM") + ".htm";
 * // HTML 파일 생성 (전체 시트)
 * wb.getHtmlTableConverter().WriteToFile(folderName, fileName);
 *
 * // 클라이언트에 파일 경로 전달
 * res.WriteResponseText(JSON.stringify({
 *     "FOLDER_NAME": folderName,
 *     "FILE_NAME": fileName
 * }));
 *
 * //----------------------------------------------
 * // 패턴2: CSS/JavaScript를 추가하여 HTML 파일 생성
 * //----------------------------------------------
 * var htmlConverter = wb.getHtmlTableConverter();
 * // 외부 CSS 파일 링크 추가
 * htmlConverter.AddCssLink("/css/print-style.css");
 * // 인라인 CSS 추가
 * htmlConverter.AddCssText("table { border-collapse: collapse; } td { padding: 4px; }");
 * // 인라인 JavaScript 추가
 * htmlConverter.AddScriptText("window.onload = function(){ window.print(); }");
 * // 특정 시트만 HTML로 출력
 * htmlConverter.WriteToFile(folderName, fileName, "V1,V2");
 *
 * //----------------------------------------------
 * // 패턴3: HTML Table 문자열 직접 가져오기
 * //----------------------------------------------
 * var htmlConverter2 = wb.getHtmlTableConverter();
 * // V1 시트의 HTML Table 태그를 문자열로 반환
 * var htmlText = htmlConverter2.getHtmlTable("V1");
 * // 최대 100행까지만 출력
 * var htmlText2 = htmlConverter2.getHtmlTable("V1", 100);
 *
 * //----------------------------------------------
 * // 패턴4: 엑셀 차트를 동작하는 차트로 내보내기
 * //----------------------------------------------
 * var htmlConverter3 = wb.getHtmlTableConverter();
 * // 0: 이미지(기본값), 1: 스크립트 차트
 * htmlConverter3.setChartMode(1);
 * htmlConverter3.WriteToFile(folderName, fileName);
 * ```
 */
export interface HTMLTableConverter{

  /**
   * 출력 문서에 외부 CSS 파일 링크를 추가합니다.
   *
   * @param path CSS 파일 경로
   */
  AddCssLink(path: string): void;

  /**
   * 출력 문서에 인라인 CSS 구문을 추가합니다.
   *
   * @param code CSS 코드
   */
  AddCssText(code: string): void;

  /**
   * 출력 문서에 외부 JavaScript 파일 링크를 추가합니다.
   *
   * @param path JavaScript 파일 경로
   */
  AddScriptLink(path: string): void;

  /**
   * 출력 문서에 인라인 JavaScript 구문을 추가합니다.
   *
   * @param code JavaScript 코드
   */
  AddScriptText(code: string): void;

  /**
   * HTML 파일을 생성합니다.
   *
   * @param folderName 폴더명
   * @param fileName 파일명
   */
  WriteToFile(folderName: string, fileName: string): void;

  /**
   * 특정 시트만 대상으로 HTML 파일을 생성합니다.
   *
   * @param folderName 폴더명
   * @param fileName 파일명
   * @param targetSheetNames 대상 시트명 (`,`로 구분, e.g. `"V1,V2"`)
   */
  WriteToFile(folderName: string, fileName: string, targetSheetNames: string): void;

  /**
   * 특정 시트의 HTML Table 태그 문자열을 반환합니다.
   *
   * @param targetSheetNames 대상 시트명 (`,`로 구분, e.g. `"V1,V2"`)
   */
  getHtmlTable(targetSheetNames: string): string;

  /**
   * 특정 시트의 HTML Table 태그 문자열을 지정된 행 수만큼 반환합니다.
   *
   * @param targetSheetNames 대상 시트명 (`,`로 구분, e.g. `"V1,V2"`)
   * @param limitRows 최대 출력 행 수
   */
  getHtmlTable(targetSheetNames: string, limitRows: number): string;

  /**
   * 엑셀 차트의 출력 방식을 지정합니다. `WriteToFile`로 생성하는 HTML 파일에만 적용됩니다.
   *
   * - `0`: 이미지 (기본값). 화면에서 내보낼 때 클라이언트가 만든 차트 이미지를 출력합니다. 서버 스크립트만으로 내보내면 차트가 출력되지 않습니다.
   * - `1`: 스크립트 차트. 엑셀 차트를 이미지 대신 동작하는 차트(툴팁, 범례 클릭)로 출력합니다. 차트 라이브러리(Apache ECharts)를 HTML 파일 안에 넣으므로 파일 하나로 동작하며, 서버 스크립트만으로 내보내도 차트가 출력됩니다. 파일 크기는 약 1.1MB 늘어납니다.
   *
   * `0`, `1` 이외의 숫자는 `0`으로 처리합니다. 대상 시트에 엑셀 차트가 없으면 `1`을 지정해도 출력 결과는 `0`과 같습니다.
   *
   * @param mode 차트 출력 방식 (`0`: 이미지, `1`: 스크립트 차트)
   *
   * @example
   * ```js
   * var wb = Matrix.OpenWorkBook(Matrix.getRequest().getReportCode(), "MX_GRID_CODE", true);
   * wb.Calculate(true);
   *
   * var htmlConverter = wb.getHtmlTableConverter();
   * // 엑셀 차트를 동작하는 차트로 출력
   * htmlConverter.setChartMode(1);
   * htmlConverter.WriteToFile("_TEMP_", "report.htm");
   * ```
   */
  setChartMode(mode: number): void;

  /**
   * 엑셀 차트의 출력 방식을 반환합니다. (`0`: 이미지, `1`: 스크립트 차트)
   */
  getChartMode(): number;

}
