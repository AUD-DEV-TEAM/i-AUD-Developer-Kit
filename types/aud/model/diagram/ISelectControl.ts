import { IHitTestResult, IRectangle } from "@AUD_CLIENT/model/drawing/IDrawing";
import { ISelectable } from "@AUD_CLIENT/model/diagram/ISelectable";

/**
 * 선택 가능한 Control Model
 * @internal
 */
export interface ISelectControl{
    /** 대상의 Rect */
    Rect      : IRectangle; //최초 선택될 시 Rectangel 사이즈 및 위치는 이 기준으로 처리해야 합니다.
    /** 선택된 Control */
    Control   : ISelectable;
    /** Hit 정보 */
    HitInfo   : IHitTestResult;
}