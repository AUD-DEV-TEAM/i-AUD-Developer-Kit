import { Grid } from "@AUD_CLIENT/control/Grid";
import { TreeSetting } from "@AUD_CLIENT/control/grids/TreeSetting";
import { TreeGridNode } from "@AUD_CLIENT/control/grids/TreeGridNode";
import { DataGridRow } from "@AUD_CLIENT/control/grids/DataGridRow";
import { DataGridCell } from "@AUD_CLIENT/control/grids/DataGridCell";
import { enTreeCellArea } from "@AUD_CLIENT/enums/comm/enTreeCellArea";
/**
 * 데이터를 트리 형태로 표현하는 컨트롤입니다.
 */
export interface TreeGrid extends Grid {

  /**
   * 트리 구조 정보 객체를 가져옵니다.
   */
  TreeInfo: TreeSetting;

  /**
   * 체크된 모든 행들을 해제합니다.
   *
   */
  ClearCheckedRows(): void;

  /**
   * 전체 노드를 축소합니다.
   *
   */
  CollapseAll(): void;

  /**
   * 전체 노드를 확장합니다.
   *
   */
  ExpandAll(): void;

  /**
   * 특정 깊이까지 노드를 확장합니다.
   *
   * @param depth 레벨 또는 깊이
   */
  ExpandToLevel(depth: number): void;

  /**
   * 체크된 모든 행들을 반환합니다.
   *
   */
  GetCheckedRows(): TreeGridNode[];

  /**
   * 특정 위치의 레코드(행)를 반환합니다.
   *
   * @param idx 행 위치
   */
  GetRow(idx: number): TreeGridNode;

  /**
   * 전체 레코드(필터로 인해 숨은 레코드 포함)에서 특정 위치의 레코드(행)를 반환합니다.
   *
   * @param idx 행 위치
   */
  GetRowInTotalRows(idx: number): TreeGridNode;

  /**
   * @event
   *
   * 트리 그리드의 트리 형태 셀을 클릭할 때 발생합니다.
   *
   * @param sender 이벤트가 발생한 트리 그리드 컨트롤
   * @param args 이벤트 인자
   *
   * Target : {@link TreeGrid}
   */
  OnTreeCellClick: (sender: TreeGrid
    , args: {
      /**
       * 컨트롤 이름
       */
      Id: string
      /**
       * 데이터 레코드 정보
       */
      Row: DataGridRow
      /**
       * 데이터 셀 정보
       */
      Cell: DataGridCell
      /**
       * 선택한 영역
       */
      Area: enTreeCellArea
    }
  ) => void;


}
