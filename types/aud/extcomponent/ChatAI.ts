import { OlapGrid } from "@AUD_CLIENT/control/OlapGrid";
import { DataGrid } from "@AUD_CLIENT/control/DataGrid";
import { Chart } from "@AUD_CLIENT/control/Chart";

/**
 * AUD Copilot(채팅 AI) 컴포넌트의 스크립트 모델 객체입니다.
 *
 * 보고서 데이터를 자연어로 질의·분석하고 화면을 제어하는 AI Chat 컴포넌트로,
 * ExternalComponent 컨트롤(`Matrix.getObject("chatAI")`)의 {@link ExternalComponent.getModel}로 획득합니다.
 *
 * 컴포넌트는 비동기로 로딩되므로, 모든 설정(그리드 등록, 모드·프로필 지정, 커스텀 파라미터)은
 * 반드시 ExternalComponent 컨트롤의 `OnComponentReady` 이벤트 안에서 수행하세요.
 *
 * @example
 * ```ts
 * let ec = Matrix.getObject("chatAI") as ExternalComponent;
 * ec.OnComponentReady = function() {
 *     let chat = ec.getModel() as ChatAI;
 *
 *     // 분석 대상 등록(데이터 갱신·추천질문 자동 처리)
 *     chat.addGrid(Matrix.getObject("olapSales") as OlapGrid);
 *     // 보조 데이터로 차트 등록
 *     chat.setChart(Matrix.getObject("chartSales") as Chart);
 *     // LLM 프로필 지정
 *     chat.setLLMName("GPT_OSS_120B");
 * };
 * ```
 */
/**
 * 코파일럿에 노출할 **보고서 스크립트 도구** 정의 — {@link ChatAI.registerTool}의 인자.
 *
 * 등록된 함수는 LLM에게 일반 도구(function calling)로 보이며, LLM이 호출하면 브라우저에서 `handler`가 실행되고
 * 반환값이 다음 답변의 근거로 전달됩니다(2-턴 연속 요청). 설계: `데이터_코파일럿_보고서스크립트도구_설계.md`.
 *
 * - `description`이 곧 프롬프트입니다: 무엇을 돌려주는지(또는 바꾸는지), 어떤 사용자 표현에서 호출하는지, 쓰면 안 되는 경우를 1~3문장으로 씁니다.
 * - `kind:"action"`(화면·데이터 변경)은 기본적으로 사용자 승인 버튼을 거칩니다. 저장/삭제/전송은 반드시 `confirm:true`를 유지하세요.
 * - `handler` 반환값은 JSON 직렬화 가능해야 합니다(컨트롤/DOM 객체 금지). 32KB를 넘으면 잘립니다. `alert/confirm` 사용 금지.
 */
export interface ICopilotToolDefinition {
  /** 도구명. 영문자로 시작, 영숫자/밑줄, 3~47자. 보고서 안에서 유일. 서버가 `script_` 접두사를 붙여 LLM에 노출.
   *  예약 접두사(`control`, `execute`, `search`, `load`, `render`, `query`, `find`, `calculate`, `validate`, `describe`) 금지. */
  name: string;
  /** LLM이 가장 먼저 읽는 설명(10자 이상). 한국어 가능, 파라미터 키는 영문. */
  description: string;
  /** 인자 JSON Schema (`{type:"object", properties:{...}, required?:[...]}`). 생략 시 인자 없음. */
  parameters?: object;
  /** `"query"` = 결과를 LLM이 사용(기본, 자동 실행) / `"action"` = 화면·데이터 변경(기본 승인 후 실행). 기본 `"query"`. */
  kind?: "query" | "action";
  /** 실행 전 사용자 승인 버튼 표시 여부. 기본: action=true, query=false. */
  confirm?: boolean;
  /** 승인 카드에 표시할 라벨(선택). 기본 도구명. */
  label?: string;
  /** 실제 실행 함수. LLM이 만든 `args`(parameters 스키마 형태)를 받아 값 또는 Promise를 반환. 서버로 전송되지 않습니다. 시간 상한은 없습니다. */
  handler: (args: any) => any | Promise<any>;
  /** 도구가 도는 동안 채팅의 진행 표시에 보일 문구(선택). 생략하면 「보고서 함수 실행 중: label」. 실행 중에 바꾸려면 {@link ChatAI.setProgress}. */
  progressLabel?: string;
  /** 도구 실행 중 사용자가 취소했을 때(입력창 [중단] 클릭, 대화 지우기) 호출됩니다(선택). 기다리지 않으므로 긴 작업을 여기서 끊으세요. 결과는 버려집니다. */
  onCancel?: () => void;
}

/**
 * 코파일럿이 **서버에서 실행**할 보고서 데이터소스 정의 — {@link ChatAI.registerDataSource}의 인자.
 *
 * LLM이 `ds_<name>` 도구를 호출하면 서버가 이 보고서의 DataSource SQL을 파라미터 바인딩(`:VS_/:VN_/@/%/$` 규약 그대로)해
 * 실행하고, 결과를 CSV로 캐시한 뒤 DuckDB 테이블 `<name>`으로 붙입니다. LLM은 `queryUploadData(sql)`로 현재 화면 데이터(`data`)와
 * 조인·집계합니다. 원인 추적("왜 부족한가")처럼 화면에 없는 연관 데이터(재고·스케줄·마스터)가 필요할 때 씁니다.
 * 설계: `데이터_코파일럿_데이터소스도구_설계.md`.
 *
 * - `handler`가 없습니다(서버 실행). 승인 카드도 없습니다(읽기 전용 조회).
 * - `description`이 곧 프롬프트입니다: 무슨 데이터인지, 어떤 질문에서 쓰는지, `data`와 어떤 컬럼으로 조인하는지 씁니다.
 * - 결과 테이블의 컬럼명은 SQL alias입니다(캡션 아님). `columns`로 캡션/조인 키를 알려주면 LLM이 SQL을 정확히 씁니다.
 * - 결과는 파라미터 조합별로 캐시됩니다(`cacheTtlSec`). SQL을 수정하면 자동으로 새 캐시가 됩니다.
 */
export interface ICopilotDataSourceDefinition {
  /** 도구명이자 DuckDB 테이블명. 영문자 시작, 영숫자/밑줄, 3~40자, 보고서 안에서 유일. `data`·예약 접두사(`control`, `query`, `script_`, `ds_` 등) 불가. */
  name: string;
  /** 보고서 DataSource 이름 (`.design.json`의 `DataSources.Datas[].Name`). */
  dataSource: string;
  /** LLM이 읽는 설명(10자 이상). 한국어 가능. */
  description: string;
  /** 파라미터 — `name`은 SQL의 `:VS_XXX` / `:VN_XXX` 변수명 그대로. */
  params?: Array<{
    name: string;
    /** 예: "제품 코드. 여러 개면 콤마 구분" */
    description: string;
    /** 필수 여부. 기본 false. 필수인데 LLM이 못 채우면 서버가 MISSING_PARAM을 돌려주고 LLM이 사용자에게 묻습니다. */
    required?: boolean;
    /** 기본 "string". `VN_` 변수는 "number" 권장 — 서버가 숫자 검증. */
    type?: "string" | "number" | "date";
    example?: string;
    /** 요청 시점에 실행해 기본값을 만듭니다(LLM이 채우지 않은 경우에만 사용). 서버로 전송되지 않습니다. */
    valueProvider?: () => any;
  }>;
  /** 결과 컬럼 캡션/설명/조인 키(선택). DS에 바인딩된 그리드가 있으면 `GetField(i).Caption`으로 채우세요. */
  columns?: Array<{ name: string; caption?: string; description?: string; key?: string }>;
  /** 캐시 TTL(초). 생략 시 서버 설정(TUNING.DS_CACHE_TTL_SEC, 기본 600). 0이면 항상 재실행. */
  cacheTtlSec?: number;
  /** 최대 행(서버 상한 TUNING.DS_MAX_ROWS 이내). 초과분은 truncated:true로 LLM에 알립니다. */
  maxRows?: number;
}

/**
 * 코파일럿이 만든 분석 보고서 한 건 — {@link ChatAI.addReportAction} 핸들러의 인자.
 * 파일은 서버의 REPORT_PATH 아래 임시 폴더에 있고 브라우저에는 없습니다. 메일 발송처럼 파일이 필요한 작업은
 * `folder`·`file` 을 서버 스크립트에 넘겨 서버에서 읽습니다.
 */
export interface ICopilotReportInfo {
  /** REPORT_PATH 기준 폴더 (끝에 '/' 포함) */
  folder: string;
  /** 파일명 (AIREPORT-….html) */
  file: string;
  /** folder + file */
  path: string;
  /** 다운로드 때 쓰는 저장 파일명 (제목.html) */
  saveName: string;
  /** 보고서 제목 */
  title: string;
  /** 템플릿 이름 (executive · dashboard …) */
  template: string;
}

export interface ChatAI extends IComponentBridge {

  /**
   * 보고서 DataSource를 코파일럿 **데이터소스 도구**로 등록합니다 — LLM이 호출하면 **서버가** 실행합니다.
   *
   * {@link registerTool}(브라우저에서 handler 실행)과 달리 handler가 없고, 결과가 DuckDB 테이블로 붙어 LLM이 SQL로 조인합니다.
   * `OnComponentReady` 안에서 호출하세요. 한 보고서에 최대 10개. 검증 실패 시 콘솔 경고 후 미등록.
   *
   * @param def 데이터소스 도구 정의
   *
   * @example
   * ```ts
   * // 생산계획 OlapGrid(data: 제품_코드, BUCKET, 수요량, 생산량) 옆에 재고 데이터소스를 붙인다
   * chat.registerDataSource({
   *     name: "inventory",
   *     dataSource: "DS_INVENTORY",
   *     description: "제품별·주차별 가용재고. '부족 원인', '재고 고려' 질문에 사용. data 와 ITEM_CD=제품_코드, BUCKET=BUCKET 으로 조인한다.",
   *     params: [
   *         { name: "VS_ITEM_CD", description: "제품 코드 (콤마 구분 여러 개 가능)", required: true },
   *         { name: "VS_PLAN_VER", description: "계획 버전", valueProvider: function () { return (Matrix.getObject("cboVer") as ComboBox).Value; } }
   *     ],
   *     columns: [
   *         { name: "ITEM_CD", caption: "제품 코드", key: "ITEM" },
   *         { name: "BUCKET", caption: "주차", key: "WEEK" },
   *         { name: "ON_HAND", caption: "가용재고" }
   *     ],
   *     cacheTtlSec: 600
   * });
   * chat.setInstructions("부족량 = 수요량 - 생산량 - 가용재고. 원인은 재고 → 스케줄 → 수요 순으로 본다.");
   * ```
   */
  registerDataSource(def: ICopilotDataSourceDefinition): void;

  /**
   * 등록한 데이터소스 도구를 해제합니다.
   *
   * @param name 도구명
   */
  unregisterDataSource(name: string): void;

  /**
   * 등록된 데이터소스 도구 목록(valueProvider 제외 복사본)을 조회합니다. 디버그·문서 생성용.
   *
   * @returns `{name, dataSource, description, params, columns, cacheTtlSec?, maxRows?}` 배열
   */
  getRegisteredDataSources(): Array<Omit<ICopilotDataSourceDefinition, "params"> & { params?: Array<{ name: string; description: string; required: boolean; type: string; example: string }> }>;


  /**
   * 보고서 스크립트 함수를 코파일럿 **도구**로 등록합니다.
   *
   * 등록 목록(handler 제외)은 질문마다 서버에 전달되어 LLM 도구 목록에 합쳐집니다. LLM이 호출하면 브라우저에서
   * `handler`가 실행되고 반환값이 다음 답변에 반영됩니다. 같은 `name`을 다시 등록하면 덮어씁니다.
   * 검증 실패(이름 규칙·설명 길이·스키마·handler 누락) 시 예외 대신 콘솔 경고 후 등록되지 않습니다.
   *
   * `OnComponentReady` 안에서 호출하세요. 한 보고서에 최대 20개.
   *
   * @param def 도구 정의
   *
   * @example
   * ```ts
   * // [코파일럿 도구] 선택 행 조회 — "선택한 행 기준으로 …" 질문에 사용
   * chat.registerTool({
   *     name: "getSelectedRows",
   *     description: "현재 그리드에서 사용자가 선택한 행을 반환한다. 선택이 없으면 빈 배열. '선택한/체크한 행' 질문에 먼저 호출.",
   *     parameters: { type: "object", properties: { maxRows: { type: "integer", description: "최대 행 수, 기본 100" } } },
   *     kind: "query",
   *     handler: function (args) {
   *         let max = (args && args.maxRows) ? args.maxRows : 100;
   *         let grid = Matrix.getObject("grdData") as DataGrid;
   *         let selected = grid.GetSelectedRows();
   *         let rows: any[] = [];
   *         for (let i = 0; i < selected.length && i < max; i++) {
   *             rows.push({ code: selected[i].GetValue("CODE"), amount: selected[i].GetValue("AMOUNT") });
   *         }
   *         return rows;   // JSON 직렬화 가능한 값만 반환 (DataGridRow 객체 자체는 금지)
   *     }
   * });
   *
   * // [코파일럿 도구] 상세 팝업 열기 — action 이므로 사용자 승인 후 실행
   * chat.registerTool({
   *     name: "openDetailPopup",
   *     description: "지정한 거래처 코드의 상세 팝업을 연다. 사용자가 '상세 보여줘/팝업 열어줘'라고 할 때만 호출.",
   *     parameters: { type: "object", properties: { code: { type: "string" } }, required: ["code"] },
   *     kind: "action",
   *     label: "상세 팝업 열기",
   *     handler: function (args) { Matrix.ShowReportDialog("CUST_DETAIL", { CODE: args.code }); return { ok: true }; }
   * });
   * ```
   */
  registerTool(def: ICopilotToolDefinition): void;

  /**
   * 등록한 스크립트 도구를 해제합니다.
   *
   * @param name 도구명
   */
  unregisterTool(name: string): void;

  /**
   * 채팅의 진행 표시 문구를 바꿉니다 — 보통 {@link registerTool}의 handler 안에서, 오래 걸리는 단계마다 부릅니다.
   * 도구가 도는 동안 진행 표시(점 3개 + 문구)는 유지되며, 이 메서드는 문구만 바꿉니다.
   * 도구 실행 중이 아닐 때 부르면 진행 버블을 새로 열고 입력을 막으므로 {@link clearProgress}로 닫아야 합니다.
   *
   * @param text 표시할 문구 (예: "원인 조사 중 · 5초")
   *
   * @example
   * ```ts
   * chat.registerTool({
   *     name: "investigateCause", description: "...", progressLabel: "원인 조사 중",
   *     handler: async function (args) {
   *         chat.setProgress("원인 조사 중 · 재고 확인");
   *         let stock = await loadStock(args);
   *         chat.setProgress("원인 조사 중 · 스케줄 확인");
   *         let plan = await loadPlan(args);
   *         return { stock: stock, plan: plan };
   *     },
   *     onCancel: function () { abortPending(); }
   * });
   * ```
   */
  setProgress(text: string): void;

  /**
   * {@link setProgress}로 바꾼 문구를 기본 문구로 되돌립니다(도구 실행 중). 도구 실행 없이 연 진행 버블은 닫습니다.
   */
  clearProgress(): void;

  /**
   * 등록된 스크립트 도구 목록(handler 제외 복사본)을 조회합니다. 디버그·문서 생성용.
   *
   * @returns `{name, description, parameters, kind, confirm, label}` 배열
   */
  getRegisteredTools(): Omit<ICopilotToolDefinition, "handler">[];

  /**
   * 분석 보고서 결과(다운로드 버튼) 옆에 보고서가 정한 버튼을 추가합니다 — 메일 발송 등.
   * 같은 라벨로 다시 등록하면 교체됩니다. 라벨은 그대로 표시되므로 다국어 문구는 호출하는 쪽이 고릅니다.
   * 핸들러가 Promise 를 돌려주면 끝날 때까지 버튼이 비활성화되고, 실패는 채팅의 시스템 메시지로만 알립니다.
   *
   * @example
   * ```ts
   * chat.addReportAction("메일 발송", function (report) {
   *   // report.folder + report.file 은 REPORT_PATH 기준 상대 경로 — 서버 스크립트에 넘겨 첨부 발송
   *   return sendMailViaServerScript(report.folder, report.file, report.title);   // Promise
   * });
   * ```
   */
  addReportAction(label: string, handler: (report: ICopilotReportInfo) => any): void;

  /** {@link addReportAction} 의 별칭 */
  addEvent(label: string, handler: (report: ICopilotReportInfo) => any): void;

  /** 등록한 보고서 액션을 제거합니다. 라벨을 비우면 전부 제거합니다. */
  removeReportAction(label?: string): void;

  /**
   * 분석 대상 그리드를 활성 그리드로 지정합니다.
   *
   * 그리드 이벤트를 후킹하지 않는 **최소 등록**입니다. 첫 질문 시점에 CSV를 Export하여 분석합니다.
   * `setGrid`만 사용하면 추천 질문·메타 필드 안내·데이터 갱신 자동 감지는 동작하지 않으므로,
   * 데이터가 바뀔 때 {@link refreshDataContext}를 직접 호출해야 합니다.
   *
   * @param gridNameOrObj 분석 대상 그리드 컨트롤 객체 또는 컨트롤명
   *
   * @example
   * ```ts
   * let olap = Matrix.getObject("olapGrid1") as OlapGrid;
   * chat.setGrid(olap);
   * olap.OnDataBindEnd = function(sender, args) {
   *     chat.refreshDataContext();   // 데이터 갱신 시 컨텍스트 수동 갱신
   * };
   * ```
   */
  setGrid(gridNameOrObj: string | OlapGrid | DataGrid): void;

  /**
   * 그리드를 등록하면서 `OnClick`(클릭 시 활성 그리드 전환)과
   * `OnDataBindEnd`(데이터 갱신 시 컨텍스트 재적재 + 추천 질문 + 메타 필드 로드)를 자동 바인딩합니다.
   *
   * 여러 그리드를 등록하면 클릭으로 분석 대상이 전환됩니다.
   *
   * **주의**: 대상 그리드의 `OnClick` / `OnDataBindEnd` 핸들러를 덮어씁니다.
   * 해당 그리드에 이미 이벤트 스크립트가 있다면 충돌하므로,
   * 기존 핸들러가 필요하면 {@link setGrid} + 수동 {@link refreshDataContext}를 사용하세요.
   *
   * @param gridNameOrObj 등록할 그리드 컨트롤 객체 또는 컨트롤명
   *
   * @example
   * ```ts
   * chat.addGrid(Matrix.getObject("olapGrid1") as OlapGrid);
   * chat.addGrid(Matrix.getObject("dataGrid1") as DataGrid);   // 클릭하면 분석 대상 전환
   * ```
   */
  addGrid(gridNameOrObj: string | OlapGrid | DataGrid): void;

  /**
   * 활성 그리드를 수동으로 전환합니다.
   *
   * **현재 대화를 초기화**하고 새 그리드 기준으로 컨텍스트를 다시 구성합니다.
   * 진행 중인 스트리밍을 취소하고 대화 메시지를 모두 비우므로, 대화 유지가 필요한 UX라면 주의하세요.
   *
   * @param gridNameOrObj 전환할 그리드 컨트롤 객체 또는 컨트롤명
   *
   * @example
   * ```ts
   * chat.switchGrid(Matrix.getObject("olapGrid2") as OlapGrid);
   * ```
   */
  switchGrid(gridNameOrObj: string | OlapGrid | DataGrid): void;

  /**
   * 차트를 **보조 데이터**로 등록합니다.
   *
   * 차트의 시리즈 데이터를 서버에 업로드하여 분석 컨텍스트에 포함하며, `OnDataBindEnd` 시 자동 재업로드됩니다.
   * {@link addGrid}와 달리 차트의 기존 `OnDataBindEnd`를 **유지(체이닝)** 합니다.
   *
   * @param chartNameOrObj 보조 데이터로 등록할 Chart 컨트롤 객체 또는 컨트롤명
   *
   * @example
   * ```ts
   * chat.setGrid(Matrix.getObject("olapGrid1") as OlapGrid);   // 본문 데이터
   * chat.setChart(Matrix.getObject("chart1") as Chart);        // 보조 데이터
   * ```
   */
  setChart(chartNameOrObj: string | Chart): void;

  /**
   * 현재 활성 그리드의 데이터를 다시 추출하여 텍스트 컨텍스트(`dataContext`)를 갱신합니다.
   *
   * {@link setGrid}로 등록한 경우(자동 바인딩 없음) 데이터가 바뀔 때 직접 호출하는 용도입니다.
   * {@link addGrid} 사용 시에는 자동 처리되므로 불필요합니다.
   *
   * @example
   * ```ts
   * olap.OnDataBindEnd = function() { chat.refreshDataContext(); };
   * ```
   */
  refreshDataContext(): void;

  /**
   * 서버 핸들러(모드)를 설정합니다. 컴포넌트 옵션값보다 우선 적용됩니다.
   *
   * @param handler `"LLMToolChatStream"`(Full) 또는 `"LLMLiteChatStream"`(Lite)
   *
   * @example
   * ```ts
   * chat.setServerHandler("LLMLiteChatStream");   // Lite 모드로 전환
   * ```
   */
  setServerHandler(handler: "LLMToolChatStream" | "LLMLiteChatStream"): void;

  /**
   * 현재 서버 핸들러(모드)명을 조회합니다.
   *
   * @returns 현재 핸들러명(기본 `"LLMToolChatStream"`)
   */
  getServerHandler(): string;

  /**
   * 커스텀 LLM config 파일명을 설정합니다. 컴포넌트 옵션값보다 우선 적용됩니다.
   *
   * @param fileName config 파일명 (예: `"aud_llm_lite_config.json"`)
   *
   * @example
   * ```ts
   * chat.setLLMConfigFile("aud_llm_lite_config.json");
   * ```
   */
  setLLMConfigFile(fileName: string): void;

  /**
   * 현재 설정된 LLM config 파일명을 조회합니다.
   *
   * @returns config 파일명
   */
  getLLMConfigFile(): string;

  /**
   * LLM 프로필명을 설정합니다. 컴포넌트 옵션값보다 우선 적용됩니다.
   *
   * **주의**: 존재하지 않는 프로필명을 지정하면 오류 없이 config의 첫 번째 프로필로 조용히 fallback되므로,
   * 프로필명을 정확히 확인하세요.
   *
   * @param name 프로필명 (config의 `NAME`)
   *
   * @example
   * ```ts
   * chat.setLLMName("LITE_DEFAULT");
   * ```
   */
  setLLMName(name: string): void;

  /**
   * 가져올 다른 보고서의 등록 데이터(데이터 학습 설정으로 등록한 데이터 실행용)를 지정합니다. 비어 있지 않으면 가져오기가 켜집니다.
   * 컴포넌트 옵션 `CrossReportCodes` 보다 우선 적용됩니다.
   *
   * 항목은 데이터 코드(`data_service_code`) · 보고서 코드(그 보고서의 등록 데이터 전부) · 폴더 코드(그 폴더 보고서 전부, 하위 폴더 제외) ·
   * `보고서코드:데이터코드`(복사 보고서로 코드가 겹칠 때)를 섞어 적습니다. 항목 뒤에 `!execute` 를 붙이면 승인 카드 없이 즉시 실행합니다
   * (기본 접근은 CONFIRM — {@link setCrossReportAccess}).
   * 다른 보고서 데이터를 읽어 답하면 답변 아래에 근거 카드(보고서 › 데이터 · 적용 조건 · [보고서 열기])가 붙습니다.
   * 권한은 서버가 현재 사용자 기준으로 거릅니다. 빈 배열이면 가져오기를 끕니다.
   *
   * @param codes 가져올 데이터 코드 목록 (접미사 `!execute` = 승인 없이 즉시 실행)
   *
   * @example
   * ```ts
   * chat.setCrossReportCodes(['DS_SALES_M', 'RPT_INVENTORY!execute']);   // DS_SALES_M 은 승인 카드 뒤, RPT_INVENTORY 는 즉시
   * ```
   */
  setCrossReportCodes(codes: string[]): void;

  /**
   * 보고서 안내의 범위를 지정합니다. 안내는 다른 보고서의 데이터를 실행하지 않고 "이 보고서에서 확인하세요" 카드
   * (조건이 채워진 [보고서 열기])로 알려 주는 기능입니다. 컴포넌트 옵션 `FindReportScope` · `FindReportCodes` 보다 우선 적용됩니다.
   *
   * - `'ALL'` : 권한 있는 전체 보고서에서 질문 뜻으로 찾습니다 (벡터 색인 검색)
   * - `'IN'`  : `codes` 의 폴더 코드(그 폴더 보고서 전부) · 보고서 코드 안에서 찾습니다. codes 가 비면 안내를 끕니다 (기본)
   *
   * 등록 데이터가 있는 보고서만 찾습니다.
   *
   * @param scope 'IN' | 'ALL'
   * @param codes IN 범위의 폴더 · 보고서 코드 (ALL 이면 생략)
   *
   * @example
   * ```ts
   * chat.setFindReportScope('IN', ['FLD_SALES', 'FLD_INVENTORY']);   // 매출·재고 폴더의 보고서로 안내
   * chat.setFindReportScope('ALL');                                  // 권한 있는 전체 보고서로 안내
   * ```
   */
  setFindReportScope(scope: 'IN' | 'ALL', codes?: string[]): void;

  /**
   * 가져올 데이터(`setCrossReportCodes` · `CrossReportCodes`)의 기본 접근 방식을 지정합니다.
   * - `'CONFIRM'` (기본) — 데이터를 가져오기 전에 "어느 데이터를 어떤 조건으로" 승인 카드를 보여 주고 [가져오기]를 누르면 실행합니다.
   *   같은 조건의 결과가 캐시에 있으면 승인 없이 바로 씁니다.
   * - `'EXECUTE'` — 종전처럼 즉시 실행합니다.
   * 항목 접미사 `!execute`(예: `'REP_PLAN!execute'`)는 이 값보다 우선합니다. 컴포넌트 옵션 `CrossReportAccess` 보다 우선 적용됩니다.
   *
   * @example
   * ```ts
   * chat.setCrossReportCodes(['DS_STOCK_BY_STORE', 'REP_PLAN!execute']);   // REP_PLAN 만 즉시, 나머지는 승인 카드 뒤
   * chat.setCrossReportAccess('EXECUTE');                                  // 전부 즉시 실행으로 바꿀 때
   * ```
   */
  setCrossReportAccess(mode: 'CONFIRM' | 'EXECUTE'): void;

  /**
   * 현재 적용 중인 타 보고서 참조 설정을 조회합니다 — codes(가져올 데이터) · access · findScope · findCodes · enabled.
   */
  getCrossReportSettings(): { codes: string[]; access: string; findScope: string; findCodes: string[]; enabled: boolean };

  /**
   * 입력창에 글을 채우고 포커스만 둡니다. 전송은 사용자가 합니다. 팝업 모드면 팝업을 먼저 엽니다.
   * 다른 보고서에서 넘어온 질문을 보여 주거나, 보고서 스크립트가 제안 문장을 미리 채울 때 씁니다.
   *
   * @example
   * ```ts
   * chat.fillInput('이번 달 매장별 재고 금액 보여줘');
   * ```
   */
  fillInput(text: string): void;

  /**
   * 현재 설정된 LLM 프로필명을 조회합니다.
   *
   * @returns LLM 프로필명
   */
  getLLMName(): string;

  /**
   * 서버 요청에 커스텀 파라미터를 추가합니다.
   *
   * 서버 SYSTEM_PROMPT의 `{key}` placeholder 치환에 사용됩니다 (Lite·Full 모드 모두. Full 모드는 요청에 그 키가 있을 때만 치환하고,
   * 없는 `{xxx}`는 그대로 둡니다). 지침 문장 자체를 추가하려면 {@link setInstructions}, 질문마다 바뀌는 값은 {@link setContextProvider}를 사용하세요.
   *
   * **주의**: 예약 키 `_WORK_TYPE_`, `#CLASS_NAME#`은 무시됩니다(콘솔 경고).
   * 그 외 키는 `csvPath`·`llmName` 등 동일 이름의 내장 파라미터를 덮어써 오동작할 수 있으므로 고유한 이름을 권장합니다.
   *
   * @param key 파라미터 키(필수)
   * @param value 파라미터 값(문자열로 변환되어 저장; null이면 빈 문자열)
   *
   * @example
   * ```ts
   * chat.addParam("userName", Matrix.GetUserInfo().Name);  // "{userName}" → 홍길동
   * chat.addParam("orgName", "서울지부");
   * ```
   */
  addParam(key: string, value: any): void;

  /**
   * 지정한 커스텀 파라미터를 제거합니다.
   *
   * @param key 제거할 파라미터 키
   */
  removeParam(key: string): void;

  /**
   * 이 보고서 전용 **추가 지침**을 설정합니다.
   *
   * 서버가 config의 SYSTEM_PROMPT를 교체하지 않고 그 뒤에 `[Report Instructions]` 섹션으로 덧붙이므로,
   * 도구 호출 규칙·보안 규칙은 유지된 채 업무 용어·답변 톤·컬럼 해석 규칙 등을 추가할 수 있습니다.
   * 매 질문(연속 요청 포함)에 함께 전송되며, 4,096자를 넘는 부분은 서버가 잘라냅니다. `null`/빈 문자열이면 해제.
   *
   * @param text 추가 지침 텍스트 (한국어 가능)
   *
   * @example
   * ```ts
   * chat.setInstructions(
   *     "- '매출'은 SALE_AMT 컬럼, '목표'는 PLAN_AMT 컬럼을 뜻한다.\n" +
   *     "- 금액은 백만 원 단위로 요약하고, 지역 비교는 항상 수도권을 먼저 언급한다.\n" +
   *     "- 개인정보(주민번호·연락처) 컬럼은 답변에 표시하지 않는다."
   * );
   * ```
   */
  setInstructions(text: string | null): void;

  /**
   * 현재 설정된 추가 지침을 조회합니다.
   *
   * @returns 지침 텍스트 (없으면 `""`)
   */
  getInstructions(): string;

  /**
   * **요청 시점 컨텍스트 공급자**를 설정합니다.
   *
   * 매 질문을 보내기 직전에 `fn()`을 호출해 반환값(문자열 또는 JSON 직렬화 가능한 객체)을 `[Report Context]` 섹션으로
   * 함께 전송합니다. 현재 사용자·조회 기간·선택된 필터 값처럼 질문마다 바뀌지만 도구 호출 없이 바로 알아야 하는 값에 적합합니다.
   * 서버는 이 값을 **데이터**로만 취급하며(지시로 따르지 않음), 8,192자를 넘는 부분은 잘라냅니다.
   * `fn`이 예외를 던지거나 직렬화에 실패하면 그 요청에서는 생략되고 콘솔 경고가 남습니다. `null`이면 해제.
   *
   * @param fn 컨텍스트를 반환하는 함수 또는 `null`
   *
   * @example
   * ```ts
   * chat.setContextProvider(function () {
   *     let user = Matrix.GetUserInfo();
   *     return {
   *         userName: user.UserName,
   *         dept: (Matrix.getObject("cboDept") as ComboBox).Value,
   *         period: (Matrix.getObject("calFrom") as Calendar).Text + "~" + (Matrix.getObject("calTo") as Calendar).Text
   *     };
   * });
   * ```
   */
  setContextProvider(fn: (() => any) | null): void;

  /**
   * 모든 커스텀 파라미터를 초기화합니다.
   */
  clearParams(): void;

  /**
   * 저장된 커스텀 파라미터 값을 조회합니다.
   *
   * @param key 조회할 파라미터 키
   * @returns 파라미터 값(없으면 `""`)
   */
  getParam(key: string): string;

  /**
   * 저장된 모든 커스텀 파라미터를 조회합니다.
   *
   * @returns 전체 파라미터 객체(복사본)
   */
  getParams(): { [key: string]: string };

  /**
   * 내장 SSE 통신을 **비활성화**하고, 사용자가 메시지를 보낼 때 지정한 콜백으로 직접 처리합니다.
   *
   * 콜백을 설정하면 서버 핸들러/UI 제어 액션 등 내장 파이프라인이 사용되지 않으므로,
   * 응답 표시는 {@link appendMessage} 등으로 직접 처리해야 합니다.
   * `null`을 전달하면 내장 SSE로 복원됩니다.
   *
   * @param callback 전송 가로채기 콜백 또는 `null`
   * - `message` 사용자 입력
   * - `dataContext` 현재 그리드에서 추출한 데이터 컨텍스트
   * - `history` 현재까지의 메시지 배열 복사본
   *
   * @example
   * ```ts
   * chat.setOnSend(function(message, dataContext, history) {
   *     myCustomLLM(message, dataContext).then(function(answer) {
   *         chat.appendMessage("assistant", answer);
   *     });
   * });
   * chat.setOnSend(null);   // 내장 SSE로 복원
   * ```
   */
  setOnSend(callback: ((message: string, dataContext: string, history: any[]) => void) | null): void;

  /**
   * 프로그래밍 방식으로 질문을 전송합니다(입력 후 전송과 동일).
   *
   * @param text 전송할 질문 텍스트
   *
   * @example
   * ```ts
   * chat.sendMessage("이번 달 매출 합계");   // 버튼 클릭 시 미리 정의된 질문 전송 등
   * ```
   */
  sendMessage(text: string): void;

  /**
   * 대화에 메시지를 직접 추가합니다.
   *
   * @param role 메시지 역할 — `"user"` | `"assistant"` | `"system"`
   * @param content 메시지 내용
   *
   * @example
   * ```ts
   * chat.appendMessage("assistant", "조회가 완료되었습니다.");
   * ```
   */
  appendMessage(role: "user" | "assistant" | "system", content: string): void;

  /**
   * 대화 내용을 초기화합니다.
   */
  clearChat(): void;

  /**
   * 현재 메시지 배열(복사본)을 조회합니다.
   *
   * @returns 메시지 배열
   */
  getMessages(): any[];

  /**
   * 데이터 컨텍스트 텍스트를 직접 지정합니다.
   *
   * @param data 데이터 컨텍스트 텍스트
   */
  setDataContext(data: string): void;

  /**
   * 팝업을 엽니다. (`DisplayMode=popup` 전용 — `inline` 모드에서는 무동작)
   */
  open(): void;

  /**
   * 팝업을 닫습니다. (`DisplayMode=popup` 전용 — `inline` 모드에서는 무동작)
   */
  close(): void;

  /**
   * 팝업 열림/닫힘을 토글합니다. (`DisplayMode=popup` 전용 — `inline` 모드에서는 무동작)
   */
  toggle(): void;

}
