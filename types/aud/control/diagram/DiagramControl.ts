import { Control } from "@AUD_CLIENT/control/Control";
import { ContextMenuItem } from "@AUD_CLIENT/control/ContextMenuItem";
import { enDiagramModelType } from "@AUD_CLIENT/enums/diagram/enDiagramModelType";
import { DiagramView } from "@AUD_CLIENT/control/diagram/DiagramView";
import { MetaDiagramModel } from "@AUD_CLIENT/control/diagram/MetaDiagramModel";

/**
 * 다이어그램 컨트롤
 * 
 * @internal
 */
export interface DiagramControl extends Control{
  /**
   * Diagram UI 객체 정보
   * @internal
   */
  View: DiagramView; 

  /**
   * Diagram Model 정보
   * @internal
   */
  Document: MetaDiagramModel;

  /**
   * 컨텍스트 메뉴 아이템 목록을 반환합니다.
   * @internal
   */
  GetContextMenuList(): Array<ContextMenuItem>;

  /**
   * 현재 설정된 다이어그램 모델 타입을 반환합니다.
   * @internal
   */
  getModelType(): enDiagramModelType;

  /**
   * 다이어그램의 모델 타입을 설정합니다.
   *
   * @param name 설정할 다이어그램 모델 타입
   * @internal
   */
  setModelType(name: enDiagramModelType): void;

  /**
   * @event
   *
   * 컨텍스트 메뉴가 열릴 때 발생합니다.
   * @internal
   */
  OnContextMenuOpening : (sender : DiagramControl
  , args : {
  }
  ) => void;

}
