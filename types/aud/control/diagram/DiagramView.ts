import { SelectionController } from "@AUD_CLIENT/model/diagram/SelectionController";
import { MetaDiagramModel } from "@AUD_CLIENT/control/diagram/MetaDiagramModel";

/**
 * [Meta] Diagram View
 * 
 * @internal
 */
export interface DiagramView {
    /**
     * 선택한 Control
     * @internal
     */
    Selection : SelectionController;
 
    /**
     * Diagram Model
     * @internal
     */
    Document: MetaDiagramModel;

    /**
     * Draw 하기 전에 위치에 대한 계산을 진행합니다.
     * @internal
     */
    Calculate(): void;

    /**
     * View를 새로 그려줍니다.
     * @param reset 
     * @internal
     */
    Update(reset?:boolean):void;
}