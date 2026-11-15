import { ISelectable } from "@AUD_CLIENT/model/diagram/ISelectable";

/**
 * 사각형 Model
 * @internal
 */
export interface IRectangle{
    Left : number;
    Top : number;
    Width : number;
    Height: number;
}

/**
 * 포인트 Model
 * @internal
 */
export interface IPoint {
    X: number;
    Y: number;
}

/**
 * 사이즈 Model
 * @internal
 */
export interface ISize {
    Width: number;
    Height: number;
}

/**
 * 마우스 이벤트 Argument Model
 * @internal
 */
export interface IMouseEventArgs{
   
    InControl : boolean; //뷰어(컨틀롤) 내에서 발새하는 이벤트 인가?
                         // mousemove, mouseup은 document의 이벤트를 캡처 합니다.
    //Handled:boolean;
    // Capture?:boolean; // mouse 동작을 받기 위해 캡처 함
    // Selectable?:boolean;
    // Moveable?:boolean; //컨트롤이 마우스로 이동 가능한지 여부
    point : IPoint;
    rect  ?: IRectangle;

    
    altKey   : boolean;
    ctrlKey  : boolean;
    shiftKey : boolean;

    metaKey?  : boolean; //ios 의 ctrl key==>metakey(command)
    
    button: number;
    buttons: number;
    clientX: number;
    clientY: number;
    offsetX: number;
    offsetY: number;
    preventDefault():void;
    target : HTMLElement;
    originalEvent: MouseEvent;
}

/**
 * Hit Test Model
 * @internal
 */
export interface IHitTestResult{
    Control      : ISelectable;
    Selectable  ?: boolean;  // 선택 동작이 있는지 여부
    MoveAble    ?: boolean;  // 위치 이동 가능한지 여부
    OnClick       ?: (args:IMouseEventArgs)=>void;  //Click 이벤트 handler
    OnDoubleClick ?: (args:IMouseEventArgs)=>void;  //double click 
    MouseOver   ?: boolean;  // mouse leave, mouse enter 수용 여부
    Resizable   ?: boolean;  //사이즈 조정 가능 한지 여부
    FixWidth   ?: boolean;  // Width Fix 여부
    FixHeight  ?: boolean;  // Height Fix 여부
    ResizeCursor ?: number;// enResizeType; //resize 모양
    Cursor ?:string;//cursor 모양
}