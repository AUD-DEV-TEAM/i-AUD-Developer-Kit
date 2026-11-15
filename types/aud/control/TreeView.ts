import { Control } from "@AUD_CLIENT/control/Control";
import { ContextMenu } from "@AUD_CLIENT/control/ContextMenu";
import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { DataTable } from "@AUD_CLIENT/data/DataTable";
import { DataRow } from "@AUD_CLIENT/data/DataRow";
import { TreeViewNode } from "@AUD_CLIENT/control/treeviews/TreeViewNode";
import { SelectionModel } from "@AUD_CLIENT/control/treeviews/SelectionModel";
import { enMetaItemDropType } from "@AUD_CLIENT/enums/treeview/enMetaItemDropType";
import { ITreeOption } from "@AUD_CLIENT/control/treeviews/ITreeOption";
import { OpenMetaFieldItem } from "@AUD_CLIENT/model/meta/IMetaView";

/**
 * 트리뷰 컨트롤입니다.
 */
export interface TreeView extends Control {

  /**
   * 보고서가 열리면서 자동으로 조회할지 여부를 가져오거나 설정합니다.
   */
  AutoRefresh: boolean;

  /**
   * 컨텍스트 메뉴 객체를 가져옵니다.
   *
   * `OnContextMenuOpening` 이벤트 안에서 `Clear()`, `AddMenu()`, `AddLine()`,
   * `SetImageFolder()` 로 메뉴를 동적으로 구성할 수 있습니다.
   */
  ContextMenu: ContextMenu;

  /**
   * 데이터셋을 가져오거나 설정합니다.
   */
  DataSet: DataSet;

  /**
   * 트리 옵션을 가져오거나 설정합니다.
   *
   * 데이터 매핑(`ParentFieldName`/`LabelFieldName`/`ValueFieldName` 등)과
   * UI 동작 플래그(`ShowCheckBox`/`EnableDragNDrop`/`IsMultiSelect`/`AutoExpandLevel`/`Editable` 등)를 설정합니다.
   *
   * @example
   * ```ts
   * tree.Option = {
   *     ParentFieldName:   "ParentID",
   *     LabelFieldName:    "Description",
   *     ValueFieldName:    "Id",
   *     ImageFieldName:    "ImageField",
   *     ToolTipFieldName:  "COMMENTS",
   *     HasChildFieldName: "HAS_CHILD",
   *     ShowCheckBox:      false,
   *     EnableDragNDrop:   true,
   *     IsMultiSelect:     true,
   *     AutoExpandLevel:   1,
   *     Editable:          true,
   *     Padding: { Left: 10, Top: 10, Right: 10, Bottom: 10 }
   * };
   * ```
   */
  Option: ITreeOption;

  /**
   * 최상위(가상) 루트 노드를 가져옵니다. 루트의 `Children`이 실제 최상위 노드들입니다.
   */
  RootNode: TreeViewNode;

  /**
   * 화면에 펼쳐 보이는 순서의 노드 배열을 가져옵니다. 접혀 있는 노드는 포함되지 않습니다.
   */
  Rows: TreeViewNode[];

  /**
   * 선택 행 정보 객체를 가져옵니다.
   *
   * `Selection.Select(node)` 로 프로그래밍 선택을 할 수 있습니다.
   */
  Selection: SelectionModel;

  /**
   * 현재 선택된 노드 배열을 가져옵니다.
   */
  SelectedRows: TreeViewNode[];

  /**
   * 접혀 있는 노드까지 모두 포함한 전체 노드 배열을 가져옵니다.
   */
  TotalRows: TreeViewNode[];

  /**
   * `HasChildFieldName`이 설정된 노드가 하나라도 있는지 여부(토글 버튼 영역 확보용 내부 플래그).
   * @internal
   */
  HasChildItem: boolean;

  /**
   * 내부 모델 객체. `model.KeyTreeNode[key]`, `model.KeyDataRow[key]` 로 빠른 조회가 가능합니다.
   *
   * @example
   * ```ts
   * var node = tree.model.KeyTreeNode[someKey];
   * var dataRow = tree.model.KeyDataRow[someKey];
   * ```
   */
  model: {
    KeyTreeNode: { [key: string]: TreeViewNode };
    KeyDataRow: { [key: string]: any };
    RootNode: TreeViewNode;
    NodeList: any;
    [key: string]: any;
  };

  /**
   * 행을 추가합니다.
   *
   * @param key 추가하려는 노드의 키(`ValueFieldName` 값)
   * @param parentKey 추가하려는 노드의 부모 키
   * @returns 추가된 TreeViewNode
   */
  AppendRow(key: string, parentKey: string): TreeViewNode | undefined;

  /**
   * DataRow를 지정한 부모 노드의 자식으로 추가합니다. (구 Tree 호환 API)
   *
   * @param parentNode 자식을 추가할 부모 노드 (RootNode를 전달하면 최상위에 추가)
   * @param dataRow 추가할 DataRow (Option의 ValueFieldName/ParentFieldName 등이 자동 반영됨)
   * @returns 추가된 TreeViewNode. 실패 시 null
   */
  AppendNode(parentNode: TreeViewNode, dataRow: DataRow): TreeViewNode | null;

  /**
   * 부모 노드 하위의 기존 자식을 비우고 주어진 DataTable의 각 행을 자식 노드로 추가합니다.
   * 서버에서 하위 목록을 조회해 온 뒤 일괄 주입하는 Lazy-Load 패턴에 사용합니다.
   *
   * 호출 후 `parentNode.IsChildLoaded = true` 가 됩니다.
   *
   * @param parentNode 자식을 추가할 부모 노드
   * @param table 자식으로 전개할 DataTable
   *
   * @example
   * ```ts
   * tree.OnNodeBeforeExpand = function(s, e){
   *     BizObject.READ_COLUMN_LIST(e.Node.GetValue("ENTITY_CODE"), function(ds){
   *         tree.AppendTable(e.Node, ds.GetTable(0));
   *     });
   * };
   * ```
   */
  AppendTable(parentNode: TreeViewNode, table: DataTable): void;

  /**
   * 데이터 계산과 그리기를 수행하는 메서드입니다.
   *
   * @param keepAutoExpandLevel 확장된 노드를 유지할지 여부
   */
  Calculate(keepAutoExpandLevel: boolean): void;

  /**
   * 데이터셋을 초기화합니다. Rows, TotalRows 및 내부 노드 맵이 모두 비워집니다.
   */
  ClearDataSet(): void;

  /**
   * metaFieldItem에 해당하는 Node를 checked에 맞게 체크 여부를 정해줍니다.
   * 
   * @param metaFieldItem 대상 metaFieldInfo
   * @param checked 체크 여부
   * @internal
   */
  ChangeCheckStatus(metaFieldItem: OpenMetaFieldItem, checked: boolean): void;

  /**
   * 내부 모델과 화면 표시를 모두 초기화합니다. `ClearDataSet()`의 alias 성격의 Tree 호환 API입니다.
   */
  Clear(): void;

  /**
   * `FindAndFocus`로 포커스된 노드의 포커스를 해제합니다.
   */
  ClearFocus(): void;

  /**
   * 지정한 노드를 접습니다. 하위 노드들이 Rows에서 제거됩니다.
   *
   * @param node 접으려는 대상 노드
   * @param isNotDraw true이면 화면 갱신을 생략 (여러 노드를 일괄 처리한 후 `Update()` 호출 시 유용)
   */
  Collapse(node: TreeViewNode, isNotDraw?: boolean): void;

  /**
   * 전체 노드를 축소합니다.
   */
  CollapseAll(): void;

  /**
   * 전체 노드를 축소합니다. `CollapseAll()`의 Tree 호환 alias 입니다.
   */
  CollapsedAll(): void;

  /**
   * 선택한 노드들의 부모 값들을 변경합니다.
   *
   * @param dropType 드롭 타입
   * @param targetNode 대상 노드
   * @param draggingRows 드래그 중인 Row들
   * @internal
   * @deprecated 내부 API입니다.
   */
  DragAndDrop(dropType: enMetaItemDropType, targetNode: TreeViewNode, draggingRows: TreeViewNode[]): void;

  /**
   * 지정한 노드의 하위 노드들을 Rows에 추가하여 펼칩니다.
   *
   * `HasChildFieldName`이 설정되어 있고 `node.HasChild`가 true인데 아직 로드되지 않았다면,
   * `OnNodeBeforeExpand` 이벤트를 발생시키고 리턴합니다. 서버에서 자식을 받아와 `AppendTable`로 주입하세요.
   *
   * @param node 펼치려는 노드
   * @param isNotDraw true이면 화면 갱신을 생략
   */
  Expand(node: TreeViewNode, isNotDraw?: boolean): void;

  /**
   * 전체 노드를 확장합니다.
   */
  ExpandAll(): void;

  /**
   * 지정한 깊이까지 재귀적으로 펼칩니다. (루트 자식을 depth 0이라 할 때 depth 레벨까지)
   *
   * @param depth 펼칠 깊이
   */
  ExpandToLevel(depth: number): void;

  /**
   * 라벨 텍스트 기반으로 트리를 필터링합니다. 매칭된 노드의 조상은 유지됩니다.
   * 빈 문자열을 넘기면 필터가 해제됩니다.
   *
   * @param keyword 검색어 (대소문자 무시 부분 일치)
   */
  Filter(keyword: string): void;

  /**
   * 키에 해당하는 Row를 찾아 화면을 스크롤하고 포커스를 줍니다.
   *
   * @param key 노드의 키
   * @returns 찾은 TreeViewNode (없으면 undefined)
   */
  FindAndFocus(key: string): TreeViewNode | undefined;

  /**
   * 지정된 데이터셋을 반환합니다.
   * 
   * @internal
   * @deprecated `DataSet` 속성을 사용하세요.
   */
  GetDataSet(): DataSet;

  /**
   * 키에 해당하는 노드를 반환합니다. `GetTreeNode`의 alias입니다.
   *
   * @param key 찾으려는 노드의 키
   */
  GetNode(key: string): TreeViewNode | undefined;

  /**
   * 키에 해당하는 TreeNode를 반환합니다.
   *
   * @param key 찾으려는 노드의 키
   */
  GetTreeNode(key: string): TreeViewNode | undefined;

  /**
   * 루트(가상) 노드를 반환합니다. `RootNode` 속성과 동일한 객체입니다. (구 Tree 호환 API)
   */
  GetRootNode(): TreeViewNode;

  /**
   * 사용자 편집으로 내용이 변경되었는지 여부를 반환합니다.
   */
  IsModified(): boolean;

  /**
   * Refresh 아이콘 또는 `RefreshNode(node)` 로 재로드 요청 시 호출됩니다.
   * `node.IsChildLoaded`를 false로 초기화한 후 `OnNodeBeforeExpand` 이벤트를 재발생시킵니다.
   *
   * @param node 재로드할 노드
   */
  RefreshNode(node: TreeViewNode): void;

  /**
   * 연결된 DataSource로 서버에 재조회 요청을 보냅니다.
   */
  Refresh(): boolean;

  /**
   * 행을 삭제합니다.
   *
   * @param key 노드의 키
   * @param recursive true이면 하위 자식까지 모두 삭제
   */
  RemoveRow(key: string, recursive?: boolean): void;

  /**
   * 키에 해당하는 노드를 삭제합니다. `RemoveRow(key)`의 Tree 호환 alias 입니다.
   *
   * @param code 삭제할 노드의 키
   */
  RemoveNode(code: string): void;

  /**
   * 키에 해당하는 노드를 선택합니다. (구 Tree 호환 API)
   *
   * @param code 선택할 노드의 키
   */
  SelectNode(code: string): void;

  /**
   * 특정 노드를 선택하는 메서드입니다.
   *
   * @param idx 행 번호
   * @internal
   * @deprecated 내부 API입니다. `Selection.Select(node)` 를 사용하세요.
   */
  SelectRow(idx: number): void;

  /**
   * 전체 Row의 Bound를 계산하는 메서드입니다.
   *
   * @internal
   * @deprecated 내부 API입니다.
   */
  SetBound(): void;

  /**
   * 데이터셋을 지정합니다. 첫 호출 시 `Option.AutoExpandLevel` 깊이까지 자동 펼침됩니다.
   *
   * @param dataSet 지정하려는 데이터셋
   * @param keepAutoExpandLevel (선택) 기존 확장 상태 유지 여부
   */
  SetDataSet(dataSet: DataSet, keepAutoExpandLevel?: boolean): void;

  /**
   * Selection을 지정합니다.
   *
   * @param node 노드의 키 또는 노드 객체
   * @internal
   * @deprecated `Selection.Select(node)` 를 사용하세요.
   */
  SetSelection(node: string | TreeViewNode): void;

  /**
   * 지정한 노드의 자식 노드들을 라벨 기준으로 정렬합니다.
   * DataSet의 Row 순서도 동기화되며, 정렬 후 해당 노드에 포커스를 둡니다.
   *
   * @param node 자식들을 정렬할 부모 노드 (RootNode를 전달하면 최상위 노드들이 정렬됨)
   * @param sortType 정렬 방향 (`enSortType.Asc` / `enSortType.Desc`)
   */
  Sort(node: TreeViewNode, sortType: number): void;

  /**
   * 인라인 편집 모드를 켜거나 끕니다. `Option.Editable = true` 와 함께 사용합니다.
   * editMode가 true이면 현재 선택된 노드의 캡션을 편집할 수 있는 입력박스가 표시됩니다.
   *
   * @param editMode 편집 모드 활성 여부
   */
  EditMode(editMode: boolean): void;

  /**
   * 사용자 편집 상태(Modified)를 false로 되돌립니다.
   */
  Unmodify(): void;

  /**
   * 컨트롤을 다시 그립니다.
   *
   * @param updateRows true이면 Row Bound도 재계산
   */
  Update(updateRows?: boolean): void;

  /**
   * @event
   *
   * Row가 화면에 최초 표시될 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnCellLoaded: (sender: TreeView
    , args: {
      /**
       * 표시되는 노드
       */
      Row: TreeViewNode
      /**
       * Disposed 여부
       */
      IsDisposed: boolean
    }
  ) => void;


  /**
   * @event
   *
   * 트리의 체크박스를 클릭하는 순간 발생합니다.
   *
   * 구 TreeView의 `OnCheckBoxClicked`에서 이름이 변경되었습니다. (구 Tree는 이미 동일한 이름을 사용)
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnNodeCheckboxClick: (sender: TreeView
    , args: {
      /**
       * 컨트롤 이름
       */
      Id: string
      /**
       * 체크 여부
       */
      Checked: boolean
      /**
       * 이 값을 `true`로 설정하면 클릭 처리가 취소됩니다.
       */
      Cancel: boolean
      /**
       * 체크된 노드
       */
      Row: TreeViewNode
      /**
       * 체크한 항목을 메타에 바로 추가할지 여부
       */
      Handled: boolean
    }
  ) => void;


  /**
   * @event
   *
   * 컨텍스트 메뉴가 열릴 때 발생합니다.
   *
   * 구 TreeView의 `OnContextMenuOpenning`(오타)에서 이름이 변경되었습니다. (구 Tree는 이미 동일한 이름을 사용)
   *
   * `e.Menu.Clear()` 로 기본 메뉴를 지우고 `AddMenu({id, name, img, parentId}, handler)`
   * 및 `AddLine()` 으로 원하는 항목을 동적으로 구성합니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnContextMenuOpening: (sender: TreeView
    , args: {
      /**
       * 컨텍스트 메뉴 객체
       */
      Menu: ContextMenu
      /**
       * 이 값을 `true`로 설정하면 메뉴가 표시되지 않습니다.
       */
      Cancel?: boolean
      /**
       * 우클릭한 노드 (우클릭 위치에 노드가 없으면 undefined)
       */
      Row?: TreeViewNode
    }
  ) => void;


  /**
   * @event
   *
   * 더블클릭 시 발생합니다.
   *
   * 구 TreeView의 `OnDoubleClick`에서 이름이 변경되었습니다. (구 Tree는 이미 동일한 이름을 사용)
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnNodeDbClick: (sender: TreeView
    , args: {
      /**
       * 컨트롤 이름
       */
      Id: string
      /**
       * 더블클릭된 노드
       */
      Node: TreeViewNode
    }
  ) => void;


  /**
   * @event
   *
   * 노드를 클릭(좌클릭)했을 때 발생합니다. 선택이 바뀌지 않더라도 클릭 자체로 호출됩니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnNodeClick: (sender: TreeView
    , args: {
      /**
       * 클릭된 노드
       */
      Node: TreeViewNode
    }
  ) => void;


  /**
   * @event
   *
   * 노드를 우클릭했을 때 발생합니다. `OnContextMenuOpening` 직전에 호출됩니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnNodeRightClick: (sender: TreeView
    , args: {
      /**
       * 우클릭된 노드 (노드가 없는 위치에서 우클릭한 경우 undefined)
       */
      Node?: TreeViewNode
    }
  ) => void;


  /**
   * @event
   *
   * 드래그 시 발생합니다. `args.IsParent = true` 로 설정하면 대상 노드 위로 드롭 시 자식으로 편입됩니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnDrag: (sender: TreeView
    , args: {
      /**
       * Disposed 여부
       */
      IsDisposed: boolean
      /**
       * 대상 노드 위에 드롭 시 자식으로 편입할지 여부
       */
      IsParent: boolean
      /**
       * 선택된 Row들
       */
      SelectedRows: TreeViewNode[]
      /**
       * 대상
       */
      Target: TreeViewNode
      /**
       * 드롭 타입
       */
      Type: number
    }
  ) => void;


  /**
   * @event
   *
   * 드롭이 끝난 후 발생합니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnEndDrop: (sender: TreeView
    , args: {
      /**
       * 취소 여부
       */
      Cancel: boolean
      /**
       * Disposed 여부
       */
      IsDisposed: boolean
      /**
       * 선택된 Row들
       */
      SelectedRows: TreeViewNode[]
      /**
       * 대상
       */
      Target: TreeViewNode
      /**
       * 타입
       */
      Type: number
    }
  ) => void;


  /**
   * @event
   *
   * 키 입력 시 발생합니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnKeyDown: (sender: TreeView
    , args: {
      /**
       * 키 이벤트 객체 (`keyCode` 등)
       */
      Event: KeyboardEvent & { keyCode: number }
    }
  ) => void;


  /**
   * @event
   *
   * 노드를 접기 직전에 발생합니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnNodeBeforeCollapsed: (sender: TreeView
    , args: {
      /**
       * 접으려는 노드
       */
      Node: TreeViewNode
    }
  ) => void;


  /**
   * @event
   *
   * 노드를 펼치기 직전에 발생합니다. `HasChildFieldName`이 설정되고 `node.HasChild`가 true인데
   * `IsChildLoaded`가 false이면 이 이벤트 안에서 서버 조회 후 `AppendTable(node, ds.GetTable(0))`로 자식을 주입합니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnNodeBeforeExpand: (sender: TreeView
    , args: {
      /**
       * 펼치려는 노드
       */
      Node: TreeViewNode
    }
  ) => void;


  /**
   * @event
   *
   * 노드가 펼쳐진 후(자식 노드가 Rows에 반영된 후) 발생합니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnNodeAfterExpand: (sender: TreeView
    , args: {
      /**
       * 펼쳐진 노드
       */
      Node: TreeViewNode
    }
  ) => void;


  /**
   * @event
   *
   * 노드가 접힌 후(자식 노드가 Rows에서 제거된 후) 발생합니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnNodeAfterCollapsed: (sender: TreeView
    , args: {
      /**
       * 접힌 노드
       */
      Node: TreeViewNode
    }
  ) => void;


  /**
   * @event
   *
   * 선택된 아이템이 바뀔 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnSelectedItemChanged: (sender: TreeView
    , args: {
      /**
       * 컨트롤 이름
       */
      Id: string
      /**
       * 선택된 노드들
       */
      SelectedNodes: TreeViewNode[]
      /**
       * 마지막으로 선택된 노드
       */
      LastSelectedNode: TreeViewNode
    }
  ) => void;


  /**
   * @event
   *
   * 드래그 시작 시 발생합니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnStartDrag: (sender: TreeView
    , args: {
      /**
       * 컨트롤 이름
       */
      Id: string
      /**
       * 타입
       */
      Type: number
      /**
       * 대상
       */
      Target: TreeViewNode
      /**
       * 선택된 Row들
       */
      SelectedRows: TreeViewNode[]
      /**
       * 취소 여부
       */
      Cancel: boolean
    }
  ) => void;


  /**
   * @event
   *
   * 드롭을 시작할 때 발생합니다. `args.Type`: 1=Up(위), 2=Down(아래), 3=자식으로 편입.
   * `args.Cancel = true` 로 드롭을 막거나 `args.Handled = true` 로 기본 처리를 건너뛸 수 있습니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnStartDrop: (sender: TreeView
    , args: {
      /**
       * 취소 여부
       */
      Cancel: boolean
      /**
       * 기본 처리 수행 여부(true이면 스크립트에서 이미 ParentID 등을 변경했음을 의미)
       */
      Handled: boolean
      /**
       * Disposed 여부
       */
      IsDisposed: boolean
      /**
       * 선택된 Row들
       */
      SelectedRows: TreeViewNode[]
      /**
       * 대상
       */
      Target: TreeViewNode
      /**
       * 드롭 타입. 1=Up, 2=Down, 3=자식으로 편입
       */
      Type: number
    }
  ) => void;


  /**
   * @event
   *
   * 캡션 인라인 편집 후 Enter 또는 포커스 아웃 시 발생합니다.
   *
   * @param sender 이벤트가 발생한 트리뷰 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeView}
   */
  OnTextChange: (sender: TreeView
    , args: {
      /**
       * 편집된 노드
       */
      SelectedRow: TreeViewNode
      /**
       * 새로 입력된 값
       */
      Value: string
    }
  ) => void;


}
