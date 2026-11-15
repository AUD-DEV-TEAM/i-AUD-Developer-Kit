import { MTXTreeNode } from "@AUD_CLIENT/control/matrixTree/MTXTreeNode";
/**
 * MTXTree
 * @internal
 */
export interface MTXTree{

  /**
   * MTXTree Nodes 
   */
  Nodes: Map<string, MTXTreeNode>;

}
