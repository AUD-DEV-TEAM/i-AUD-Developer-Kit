import { Control } from "@AUD_CLIENT/control/Control";
import { enInitType } from "@AUD_CLIENT/enums/comm/enInitType";
import { enRefreshType } from "@AUD_CLIENT/enums/comm/enRefreshType";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
/**
 * 목록에서 단일 값을 선택할 수 있는 콤보박스 컨트롤입니다.
 */
export interface ComboBox extends Control{

  /**
   * 이 콤보박스의 조회가 끝난 뒤 이어서 다시 조회할 컨트롤 이름 목록을 가져오거나 설정합니다.
   *
   * 이벤트가 아니라 속성입니다. 여러 개는 쉼표로 공백 없이 구분합니다(`"cboGugun,grdList"`).
   * 디자이너 속성 창에서는 대상 컨트롤을 체크해 고릅니다. 콤보박스 자체가 조회되어야(자동 조회·클릭 조회·`Matrix.doRefresh`) 실행됩니다.
   *
   * @example
   * ```js
   * // 시도 콤보를 고르면 구군 콤보가 다시 조회되도록(구군 SQL 조건은 :cboSido)
   * Matrix.getObject("cboSido").AfterRefresh = "cboGugun";
   * ```
   */
  AfterRefresh: string;

  /**
   * 보고서를 열 때 자동으로 조회할지 여부를 가져오거나 설정합니다. (기본값: false — 처음 클릭할 때 조회)
   */
  AutoRefresh: boolean;

  /**
   * 초기값 유형을 가져오거나 설정합니다. 디자이너에서 보고서를 저장할 때 {@link InitValue} 에 무엇을 남길지 정합니다.
   *
   * - `0` CurrentValue — 저장 시점에 선택돼 있던 값을 InitValue 로 저장 (기본값)
   * - `1` InitValue — 입력한 {@link InitValue} 를 그대로 저장
   * - `3` Auto — InitValue 를 비워 저장 (조회 후 첫 항목 선택)
   *
   * 디자이너 목록에 2 는 없습니다. 실행 중 조회 후 선택은 InitType 이 아니라 {@link InitValue} 로만 정해집니다.
   * 디자이너에서 InitValue 를 지정하려면 `InitType = 1` 로 두어야 저장 때 유지됩니다.
   */
  InitType: enInitType;

  /**
   * 초기값을 가져오거나 설정합니다.
   *
   * 데이터 조회(Refresh) 후 자동으로 선택될 값입니다. 목록에 없거나 비어 있으면 첫 항목이 선택됩니다.
   * 실행 중에는 이 값만 바꾸면 다음 조회에 반영됩니다. 디자이너 저장 시에는 {@link InitType} 이 1 일 때만 유지됩니다.
   */
  InitValue: string;

  /**
   * 읽기 전용 여부를 가져오거나 설정합니다.
   */
  IsReadOnly: boolean;

  /**
   * 콤보박스에 연결된 항목의 수를 가져옵니다.
   */
   readonly ItemCount: number;

  /**
   * 컨트롤의 왼쪽 여백(px)을 가져오거나 설정합니다. (기본값: `6`)
   */
  PaddingLeft: number;

  /**
   * 데이터 조회 방식을 가져오거나 설정합니다.
   */
  RefreshType: enRefreshType;

  /**
   * 현재 선택된 항목의 인덱스를 가져오거나 설정합니다.
   */
  SelectedIndex: number;

  /**
   * 현재 선택된 항목의 표시 텍스트를 가져오거나 설정합니다.
   */
  Text: string;

  /**
   * "전체" 항목 사용 여부를 가져오거나 설정합니다.
   */
  UseAllItems: boolean;

  /**
   * {@link UseAllItems} 로 추가되는 '전체' 항목의 표시 텍스트를 가져오거나 설정합니다. 비우면 '전체' 입니다.
   */
  UseAllItemsText: string;

  /**
   * 현재 선택된 항목의 값을 가져오거나 설정합니다.
   */
  Value: string;

  /**
   * 항목을 추가합니다.
   *
   * @example
   * ```js
   * // 콤보박스에 항목 동적 추가
   * var cboStatus = Matrix.getObject("cboStatus");
   * cboStatus.ClearValue();
   * cboStatus.AddItem("", "전체");
   * cboStatus.AddItem("Y", "사용");
   * cboStatus.AddItem("N", "미사용");
   * cboStatus.SelectedIndex = 0;
   * ```
   * @param value 항목 값
   * @param name 항목 표시 텍스트
   */
  AddItem(value: string, name: string): void;

  /**
   * 컨트롤에 바인딩된 데이터셋을 초기화합니다.
   *
   */
  ClearDataSet(): void;

  /**
   * 컨트롤의 데이터를 모두 삭제합니다.
   *
   */
  ClearValue(): void;

  /**
   * 컨트롤에 바인딩된 데이터셋 객체를 반환합니다.
   *
   */
  GetDataSet(): DataSet;

  /**
   * 컨트롤에 데이터셋 객체를 바인딩합니다.
   *
   * @example
   * ```js
   * // 데이터셋을 콤보박스에 바인딩
   * var ds = Matrix.CreateDataSet();
   * var dt = ds.CreateTable("combo");
   * dt.AddColumn("CODE");
   * dt.AddColumn("NAME");
   * dt.AppendRow(["001", "영업팀"]);
   * dt.AppendRow(["002", "개발팀"]);
   * dt.AppendRow(["003", "기획팀"]);
   *
   * var cboDept = Matrix.getObject("cboDept");
   * cboDept.SetDataSet(ds);
   * ```
   * @param ds 데이터셋 객체
   */
  SetDataSet(ds: DataSet): void;

  /**
   * 지정한 이름의 데이터소스를 바인딩합니다.
   *
   * @param name 데이터소스 이름
   */
  SetDataSourceName(name: string): void;

  /**
   * @event
   *
   * 컨트롤에 데이터셋이 바인딩된 후 발생합니다.
   *
   * @param sender 이벤트가 발생한 콤보박스 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link ComboBox}
   */
  OnDataBindEnd : (sender : ComboBox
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
   * 사용자가 콤보박스를 클릭해 데이터 조회가 시작될 때 발생합니다. `args.Cancel = true` 로 조회를 취소할 수 있습니다.
   *
   * @param sender 이벤트가 발생한 콤보박스 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link ComboBox}
   */
  OnExecuteStart : (sender : ComboBox
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 이 값을 true로 설정 시 실행이 취소됩니다.
     */
    Cancel: boolean
  }
  ) => void;


  /**
   * @event
   *
   * 콤보박스의 선택 값이 변경될 때 발생합니다.
   *
   * @example
   * ```js
   * // 콤보박스 값 변경 시 그리드 조회
   * var cboDept = Matrix.getObject("cboDept");
   * cboDept.OnValueChanged = function(sender, args) {
   *     console.log("선택된 값: " + args.Value);
   *     console.log("선택 인덱스: " + args.SelectedIndex);
   *     Matrix.doRefresh("grdEmployee");
   * };
   * ```
   * @param sender 이벤트가 발생한 콤보박스 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link ComboBox}
   */
  OnValueChanged : (sender : ComboBox
  , args : {
    /**
     * 컨트롤 이름
     */
    Id: string
    /**
     * 선택된 값
     */
    Value: string
    /**
     * 선택된 항목의 인덱스
     */
    SelectedIndex: number
  }
  ) => void;

  /** 콤보박스의 선택된 값 배열을 반환합니다. */
  GetValue(): string[];
}
