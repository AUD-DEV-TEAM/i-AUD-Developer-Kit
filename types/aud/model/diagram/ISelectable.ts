import { ISize } from "@AUD_CLIENT/model/drawing/IDrawing";

/**
 * 셀렉션 가능한 컨트롤
 * @internal
 */
export interface ISelectable {
    
    /**
     * 셀렉션에서 사용하는 유일 키 (모델 내에서 유일)
     */
    ID:string;
    /**
     * 셀렉션에서 선택 여부
     */
    IsSelected:boolean;

    /**
     * 컨트롤의 Zindex
     */
    ZIndex:number;

    /**
     * 컨트롤의 표시 여부
     */
    Visible:boolean;

    /**
     * 직렬화 여부
     */
    CanSerializable : boolean;
 
    /**
     * 컨트롤의 최소 사이즈 (Selection에서 Resize 처리시 필요함)
     */
    MinSize: ISize;
 
    /**
     * Left
     */
    Left  : number;
    
    /**
     * Top
     */
    Top   : number;

    /**
     * Width
     */
    Width  : number;

    /**
     * Height
     */
    Height  : number;
  
}  