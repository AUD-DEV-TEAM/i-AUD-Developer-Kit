import { DiagramView } from "@AUD_CLIENT/control/diagram/DiagramView";
import { ISelectControl } from "@AUD_CLIENT/model/diagram/ISelectControl";

/**
 * Select가 가능한 컨트롤 Interface
 * @internal
 */
export interface SelectionController {
    /**
     * ClipBoard내용을 붙여 넣어줍니다.
     * @param text 붙여넣을 내용
     * @internal
     */
    executeClipBoardPaste(text:string): void;

    /**
     * 선택한 항목을 반환 합니다.
     * @internal
     */
    getSelections() : Array<ISelectControl>;

    /**
     * Diagram View를 반환 합니다.
     * @internal
     */
    getView(): DiagramView;

    /**
     * 하단으로 정렬합니다.
     * @internal
     */
    AlignBottom(): void;

    /**
     * 중앙으로 정렬합니다. (Top / Bottom)
     * @internal
     */
    AlignCenter(): void;

    /**
     * 좌측으로 정렬합니다.
     * @internal
     */
    AlignLeft(): void;

    /**
     * 가운데로 정렬합니다. (Left / Right)
     * @internal
     */
    AlignMiddle(): void;

    /**
     * 오른쪽으로 정렬합니다.
     * @internal
     */
    AlignRight(): void;

    /**
     * 상단으로 정렬합니다.
     * @internal
     */
    AlignTop(): void;

    /**
     * 복사를 진행합니다.
     * @internal
     */
    Copy(): string;

    /**
     * 다시 실행을 진행합니다.
     * @internal
     */
    Redo(): void;

    /**
     * 되돌리기를 진행합니다.
     * @internal
     */
    Undo(): void;
}