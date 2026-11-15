/**
 * 사용자 정보를 제공합니다.
 */
export interface UserInfo{

  /**
   * 부서 코드
   */
   readonly DeptCode: string;

  /**
   * 부서 경로
   */
   readonly DeptPath: string;

  /**
   * Client IP
   *
   * **보안 문제로 더 이상 제공하지 않습니다.** 항상 `undefined`가 반환됩니다.
   *
   * 접속 IP가 필요하면 아래와 같이 서버 스크립트에서 세션 속성 `IP_ADDR`을 읽어
   * 클라이언트로 전달받아 사용하십시오.
   *
   * @example
   * ```js
   * // [클라이언트 스크립트]
   * Matrix.RunScriptEx('', 'SS_GET_IP_ADDRESS', undefined, function(p){
   *     if(p.Success == false){
   *         Matrix.Alert(p.Message);
   *         return;
   *     }
   *     var ds = p.DataSet;
   *     var ipAddress = ds["IPAddress"]; // string
   * });
   *
   * // [서버 스크립트: SS_GET_IP_ADDRESS]
   * var session = Matrix.getSession(); // session
   * var res = Matrix.getResponse();    // response
   *
   * var ipAddress = session.getAttribute("IP_ADDR");
   * res.WriteResponseText(JSON.stringify({
   *     "IPAddress": ipAddress
   * }));
   * ```
   */
   readonly IPAddress: undefined;

  /**
   * 다국어 코드
   */
   readonly LangCode: string;

  /**
   * 사용자 코드
   */
   readonly UserCode: string;

  /**
   * 암호화된 사용자 코드
   */
   readonly UserEncCode: string;

  /**
   * 사용자 명
   */
   readonly UserName: string;

  /**
   * 사용자 그룹
   */
   readonly UserRole: string;

}
