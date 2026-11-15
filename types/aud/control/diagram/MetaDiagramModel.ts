import { enJoinType } from "@AUD_CLIENT/enums/meta/designers/enJoinType";
import { enDiagramReportType } from "@AUD_CLIENT/enums/diagram/enDiagramReportType"
import { enMetaDiagramSelectableType } from "@AUD_CLIENT/enums/meta/enMetaDiagramSelectableType";
import { enMetaJoinOperatorType } from "@AUD_CLIENT/enums/meta/enMetaJoinOperatorType";
import { DoubleClickArgs, FieldCheckedArgs, FieldModel, IMetaDiagramModel, JoinModel, TableModel } from "@AUD_CLIENT/model/diagram/IMetaDiagram";
import { ISelectable } from "@AUD_CLIENT/model/diagram/ISelectable";
import { IRectangle } from "@AUD_CLIENT/model/drawing/IDrawing";

/**
 * [Meta] Diagram 모델
 * 
 * @internal
 */
export interface MetaDiagramModel {
    
    /**
     * Diagram Table, Join 현황 모델
     * @internal
     */
    Diagram: IMetaDiagramModel;

    /**
     * 테이블의 copy & paste 가능 여부
     * @internal
     */
    DisableCopyPaste: boolean;

    /**
     * 테이블 삭제 stopper 사용 여부 (조인 관계는 삭제 가능)
     * @internal
     */
    PreventTableDelete: boolean;

    /**
     * Conflux 에서 사용하는 MiniMap 스타일 이용 여부
     * @internal
     */
    UseConfluxMiniMap: boolean;

    /**
     * Join Select Box 사용 여부
     * @internal
     */
    UseJoinSelectBox: boolean;

    /**
     * Diagram 수정 여부
     * @internal
     */
    IsModified: boolean;

    /**
     * Drawing을 위한 계산을 진행합니다.
     * @param lockSelect 선택 내용 초기화 여부
     * @internal
     */
    Calculate(lockSelect?: boolean):void;

    /**
     * Diagram Model에 관한 정보를 모두 삭제합니다.
     * @internal
     */
    Clear(): void;

    /**
     * 다중 컬럼 선택을 해제합니다.
     * @param columns 선택 해제할 Code 배열
     * @internal
     */
    UncheckColumns(columns: Array<string>):void;

    /**
     * Join 생성하는 메서드
     * @param fromTable From 테이블 Code
     * @param fromField From Field Code
     * @param toTable To 테이블 Code
     * @param toField To Field Code
     * @param joinType Join 타입
     * @param operator 연산자
     * @param sql SQL 문
     * @internal
     */
    addJoin(fromTable: string, fromField: string, toTable: string, toField: string, joinType?: enJoinType, operator?: enMetaJoinOperatorType, sql?: string): JoinModel | undefined

    /**
     * 선택 가능한 컨트롤 목록을 순회합니다.
     * @param callbackfn 컨트롤 목록에 대한 콜백 함수
     * @param rect 선택 영역
     * @internal
     */
    forEachSelectable(callbackfn: (control: ISelectable) => void, rect?: IRectangle): void;

    /**
     * 문서 편집이 가능한 버전인지 확인합니다.
     * @internal
     */
    getEditable(): boolean;

    /**
     * 테이블 복사 시, MetaDesigner와 QueryBuilder에서 컬럼들의 체크가 그대로 복사할 지에 대한 여부를 결정하는 요소
     * @param value 보고서 타입
     * @internal
     */
    setReportMode(value: enDiagramReportType): void;

    /** 
     * MINI MAP 사용 여부를 결정합니다.
     * @param value 사용 여부
     * @internal
     */
    setUseMiniMap(value: boolean): void;

    /**
     * (G3679) i-META Designer 의 MiniMap 토글 버튼 사용 여부를 설정합니다. 켜면 미니맵은 꺼진 상태로 시작하고 버튼으로만 켜고 끕니다.
     * @param value 사용 여부
     * @internal
     */
    setUseDesignerMiniMap(value: boolean): void;

    /**
     * [SCRIPT 전용 이벤트] 필드 선택이 변경된 시점에 동작합니다.
     * @param args 이벤트 Arguments
     * @internal
     */
    OnFieldCheckStatusChanged: (args: FieldCheckedArgs) => void;

    /**
     * [SCRIPT 전용 이벤트] 특정 항목(테이블, 필드, 링크 등)을 선택하는 시점에 동작합니다.
     * @param type 선택한 항목의 타입
     * @param args 이벤트 Arguments
     * @internal
     */
    OnControlClick: (type: enMetaDiagramSelectableType, args: any)=>void;

    /**
     * [SCRIPT 전용 이벤트] Diagram Join SelectBox 에서 Join Type을 변경했을 때 동작합니다.
     * @param joins 변경 대상 Join Model 배열
     * @param changedJoinType 변경된 Join Type
     * @internal
     */
    OnJoinSelectBoxButtonClick: (joins: Array<JoinModel>, changedJoinType: enJoinType) => void;

    /**
     * [SCRIPT 전용 이벤트] MouseUp 으로 Join 관계가 만들어지기 전에 동작합니다.
     * @param args 이벤트 Arguments
     * @internal
     */
    OnStartToJoinLink: (args: {FromTable:TableModel, FromField:FieldModel, ToTable: TableModel, ToField:FieldModel, IsCancel:boolean}) => void;

    /**
     * [SCRIPT 전용 이벤트] MouseUp 으로 Join 관계가 만들어졌을 때 동작합니다.
     * @param join 생성된 Join Model
     * @internal
     */
    OnJoinLinkAdded: (join: JoinModel) => void | undefined

    /**
     * [SCRIPT 전용 이벤트] Diagram 에서 삭제가 일어났을 때 동작합니다.
     * @param params 삭제 대상 테이블 / Join 배열 객체
     * @internal
     */
    OnDeleted: (params: {tableKey: Array<string>, joinKey: Array<string>, joinArr: Array<ISelectable>;}) => void | undefined;

    /**
     * [SCRIPT 전용 이벤트] 선택 항목 Double Click 시 동작합니다.
     * @param args 이벤트 Arguments
     * @internal
     */
    OnDoubleClick: (args: DoubleClickArgs) => void; 
}