import { enJoinType } from "@AUD_CLIENT/enums/meta/enJoinType";
import { enMetaJoinOperatorType } from "@AUD_CLIENT/enums/meta/enMetaJoinOperatorType";
import { enMetaType } from "@AUD_CLIENT/enums/meta/enMetaType";
import { enDataType } from "@AUD_CLIENT/enums/meta/designers/enDataType";
import { IPoint, IRectangle } from "@AUD_CLIENT/model/drawing/IDrawing";

/**
 * Diagram 동적 Model
 * @internal
 */
export interface DiagramModel {
    Tables : Array<DiagramTableModel>;
    Joins : Array<DiagramJoinModel>;
}

/**
 * Diagram Table 모델
 * @internal
 */
export interface DiagramTableModel {
    Code : string;
    Name : string;
    Description : string;
    PhysicalCode : string;
    MetaType : enMetaType;          // default : Table
    Owner : string;
    Criteria ?: string;
    Left : number;
    Top : number;
    Width : number;
    Height : number;
    // Checked : boolean;              // default : false   2024-02-07 사용 안하는 속성 삭제 with 박성열
    Collapsed : boolean;            // default : false
    DisplayOrder : string;          // default : dispName
    AliasCustom ?: string;
    IsCopy : boolean;               // default : false
    DrivingWeight : number;         // default : 0
    //SourceTableCode ?: string;     // 복사 일 경우 원본 코드 2025-03-17 MTX_META_DIAGRAM_TABLE에 컬럼 추가해야 되는 상황이 발생하여
                                        // ==> (BCRM #F0994) [국방전산정보원] i-META 테이블 필드 목록 새로 고침 오류
                                        // ==> PHYSICAL CODE로 대체(SID.SCHEMA_NAME.TABLE_NAME)
    Columns : Array<DiagramFieldModel>;
}

/**
 * Diagram Join 모델
 * @internal
 */
export interface DiagramJoinModel {
    Code : string;
    FromTableCode : string;
    FromFieldCode : string;
    ToTableCode : string;
    ToFieldCode : string;
    Operator : enMetaJoinOperatorType;          // default : = (=, >, =>, <, <=, <>, SQL)
    JoinType : enJoinType;
    SQL ?: string;
    JoinWeight : number;        // default : 0
}

/**
 * Diagram Field 모델
 * @internal
 */
export interface DiagramFieldModel {
    Code : string;
    Name : string;
    ParentCode : string;
    Description : string;
    PhysicalCode : string;
    MetaType : enMetaType;       // default : Table
    Position : number;           // 1부터 순서대로 2,3,4...
    KeyPosition : number;        // default : 0
    DataType : enDataType;
    Checked : boolean;           // default : true
    DataTypeDesc ?: string;
    // GroupFunction : enGroupFunc; // default : Count  사용 안함
    Formula ?: string;    
}

/**
 * Diagram Field Check 이벤트 Argument 모델
 * @internal
 */
export interface FieldCheckedArgs{
    Fields : Array<FieldModel>,
    TableName? : string    // check 해제 시에는 필요 없음, i-META항목에는 TableName이 있음.
}

/**
 * Diagram Selection Change 이벤트 Argument 모델
 * @internal
 */
export interface SelectionChangeArgs{
    Tables : Array<TableModel>;
}

/**
 * Diagram 선택 Field 모델
 * @internal
 */
export interface ISelectFieldModel{
    Table: TableModel;
    Field?: FieldModel;
}

/**
 * Diagram 더블클릭 이벤트 Argument 모델
 * @internal
 */
export interface DoubleClickArgs{
    Field: FieldModel;
}

/**
 * Connector Hit 정보
 * @internal
 */
export interface IConnectorHitInfo{
    Points: Array<IPoint>;
    JOIN: JoinModel|undefined
}

/**
 * Diagram Join 동적 모델
 * @internal
 */
export interface JoinModel extends DiagramJoinModel{
    /// 디자인 TIME에 동적으로 등록되는 모델
    ClassName ?: string; // "Join" or "Table"
    FromTable ?: TableModel;
    ToTable   ?: TableModel;
    FromColumn ?:FieldModel;
    ToColumn  ?:FieldModel;
    drawingNo  ?: number; // drawing no
    IsSelected ?:boolean; //선택되었는지 여부
}
 
/**
 * Diagram Field 동적 모델
 * @internal
 */
export interface FieldModel extends DiagramFieldModel{
    /// 디자인 TIME에 동적으로 등록되는 모델
    DrawedRect ?: IRectangle; //화면 내 그려진 절대 위치
    SelectRect ?: IRectangle;//필드 자체 선택 영역
    IsSelected ?:boolean; //선택되었는지 여부
    HasLink   ?:boolean;//링크가 존재하는지 여부
    drawingNo  ?: number; // drawing no 
}

/**
 * Diagram Table 모델
 * @internal
 */
export interface TableModel extends DiagramTableModel {
    /// 디자인 TIME에 동적으로 등록되는 모델
    ClassName ?: string; // "Join" or "Table"
    Joins ?: JoinModel[];// JOIN 객체 동적으로 mapping
    COLUMN_KEY ?: any;  //컬럼 키 목록 {[key: string]: FieldModel} 
    drawingNo  ?: number; // drawing no
    CheckdType ?: number; //선택된 타입 (Unchecked = 0, Checked = 1, Mixed = 2)
}

/**
 * Diagram Key 모델
 * @internal
 */
export interface IMetaDiagramModel extends DiagramModel{
    ///디자인 TIME에 동적으로 등록되는 모델
    //table과 Join에 대한 빠른 access를 위해 key를 관리한다.
    TABLE_KEYS : {[key: string]: TableModel};
    JOIN_KEYS  : {[key: string]: JoinModel};
}