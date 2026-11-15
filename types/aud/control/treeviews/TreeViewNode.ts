import { DataRow } from "@AUD_CLIENT/data/DataRow";

/**
 * TreeViewNode의 자식 컬렉션(IndexCollection). 배열처럼 인덱스 접근이 가능하며, `Count()`로 개수를 확인합니다.
 */
export interface TreeViewNodeChildren {
  /**
   * 자식 노드 개수를 반환합니다.
   */
  Count(): number;

  /**
   * 인덱스로 자식 노드에 접근합니다.
   */
  [index: number]: TreeViewNode;
}

/**
 * TreeViewNode 객체입니다.
 */
export interface TreeViewNode {

  /**
   * 캡션(표시 텍스트)을 가져오거나 설정합니다.
   */
  Caption: string;

  /**
   * 노드에 연결된 원본 DataRow. `GetValue(col)` / `SetValue(col, v)` 로 컬럼에 접근합니다.
   */
  readonly DataRow: DataRow | undefined | null;

  /**
   * 글자 굵기 여부를 가져오거나 설정합니다.
   * @internal
   */
  FontBold: boolean;

  /**
   * 글자 색상을 가져오거나 설정합니다.
   * @internal
   */
  FontColor: string;

  /**
   * 글자체를 가져오거나 설정합니다.
   * @internal
   */
  FontFamily: string;

  /**
   * 글자 이탤릭체 여부를 가져오거나 설정합니다.
   * @internal
   */
  FontItalic: boolean;

  /**
   * 글자 크기를 가져오거나 설정합니다.
   * @internal
   */
  FontSize: number;

  /**
   * 이미지 HTML Element를 가져오거나 설정합니다.
   * @internal
   */
  ImageElement: HTMLImageElement;

  /**
   * 이미지 값(파일 경로)을 가져오거나 설정합니다.
   * @internal
   */
  ImageValue: string;

  /**
   * `HasChildFieldName`이 설정되고 해당 컬럼 값이 'Y'/1/true이면 true. hover 시 refresh 아이콘이 표시됩니다.
   */
  HasChild: boolean;

  /**
   * 서버에서 자식 데이터를 가져왔는지 여부. `AppendTable`로 자식을 주입하면 true가 됩니다.
   */
  IsChildLoaded: boolean;

  /**
   * 체크 상태. 읽기/쓰기 가능. 변경 후 `tree.Update()`가 필요할 수 있습니다.
   */
  IsChecked: boolean;

  /**
   * 펼침 상태. setter는 `ExpandFieldName` 설정 시 DataRow에도 반영됩니다.
   */
  IsExpand: boolean;

  /**
   * `FindAndFocus`로 포커스되었는지 여부.
   */
  IsFocus: boolean;

  /**
   * 로드되었는지 여부를 가져오거나 설정합니다.
   * @internal
   */
  IsLoaded: boolean;

  /**
   * 선택되었는지 여부.
   */
  IsSelected: boolean;

  /**
   * 노드의 고유 키 (`ValueFieldName` 값).
   */
  Key: string;

  /**
   * 부모 키 값 (`ParentFieldName` 값).
   */
  ParentValue: string;

  /**
   * 트리 깊이 (root = 0, 그 자식 = 1 ...).
   */
  readonly Level: number;

  /**
   * 트리 깊이. `Level` 의 구 Tree 호환 alias 입니다.
   */
  readonly Depth: number;

  /**
   * 부모 노드. 최상위 노드의 ParentNode는 RootNode(가상 노드)입니다.
   */
  ParentNode: TreeViewNode;

  /**
   * 자식 노드 컬렉션. `Count()`로 개수를 확인할 수 있습니다.
   */
  readonly Children: TreeViewNodeChildren;

  /**
   * 자식 노드 컬렉션. `Children` 의 구 Tree 호환 alias 입니다.
   */
  readonly Childs: TreeViewNodeChildren;

  /**
   * 다른 노드를 이 노드의 자식으로 이동/추가합니다. Drag&Drop 처리 시 부모를 바꾸는 용도로 사용됩니다.
   *
   * @param newNode 이동/추가할 노드
   */
  Append(newNode: TreeViewNode): void;

  /**
   * 자식 컬렉션을 비웁니다. Lazy-Load 노드를 재조회하기 전에 호출합니다.
   */
  Clear(): void;

  /**
   * 이 노드를 펼칩니다. `tree.Expand(node)` 와 동일한 동작의 Tree 호환 API 입니다.
   */
  Expand(): void;

  /**
   * 이 노드를 접습니다. `tree.Collapse(node)` 와 동일한 동작의 Tree 호환 API 입니다.
   */
  Collapsed(): void;

  /**
   * 체크 상태를 설정합니다. `SetCheckStatus(isChecked)` 의 Tree 호환 alias 입니다.
   *
   * @param isChecked 체크 상태
   */
  SetChecked(isChecked: boolean): void;

  /**
   * DataRow에서 값을 읽어옵니다. `DataRow.GetValue(key)` 의 단축 메서드입니다.
   *
   * @param key 컬럼명
   */
  GetValue(key: string): any;

  /**
   * 하위 노드 목록을 반환합니다.
   *
   * @param isRecursive 리프 노드까지 재귀 조회할지 여부
   */
  GetChildNodeList(isRecursive?: boolean): TreeViewNode[];

  /**
   * 노드의 체크 상태를 설정합니다.
   *
   * @param isChecked 체크 상태
   */
  SetCheckStatus(isChecked: boolean): void;

  /**
   * DataRow에 값을 반영하고, 키가 Option의 특정 필드(`ValueFieldName`/`ParentFieldName`/`LabelFieldName`/`ImageFieldName`/`CheckBoxFieldName`/`ExpandFieldName`/`HasChildFieldName`)와 일치하면 노드 내부 상태(Key/ParentValue/Caption/ImageValue/IsChecked/IsExpand/HasChild)도 동기화됩니다.
   *
   * @param key 컬럼명
   * @param value 값
   */
  SetValue(key?: string, value?: any): void;

}
