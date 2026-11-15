import { TreeViewNode } from "@AUD_CLIENT/control/treeviews/TreeViewNode";
/**
 * TreeView 선택 모델입니다.
 */
export interface SelectionModel {

  /**
   * 해당 노드를 단일 선택합니다. 기존 선택은 모두 해제됩니다.
   *
   * @param node 노드
   */
  Select(node: TreeViewNode): void;

  /**
   * 해당 노드를 선택에 추가합니다. (멀티 선택)
   *
   * @param node 노드
   */
  AddSelect(node: TreeViewNode): void;

  /**
   * 해당 노드를 선택에서 제외합니다.
   *
   * @param node 노드
   */
  DeSelect(node: TreeViewNode): void;

  /**
   * 모든 선택을 해제합니다.
   */
  ClearSelect(): void;

  /**
   * 해당 노드가 현재 선택되어 있는지 확인합니다.
   *
   * @param node 노드
   */
  Has(node: TreeViewNode): boolean;

  /**
   * 현재 선택된 노드 수를 반환합니다.
   */
  Count(): number;

  /**
   * 인덱스로 선택된 노드에 접근합니다.
   *
   * @param idx 인덱스
   */
  Get(idx: number): TreeViewNode;

  /**
   * 선택된 노드 배열을 반환합니다.
   */
  SelectedRows(): TreeViewNode[];
}
