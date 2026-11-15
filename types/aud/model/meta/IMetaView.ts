
import { enJoinType } from "@AUD_CLIENT/enums/meta/designers/enJoinType";
import { enSummaryType } from "@AUD_CLIENT/enums/meta/designers/enSummaryType";
import { enDbType } from "@AUD_CLIENT/enums/meta/enDbType";
import { enFilterItemProtectLevel } from "@AUD_CLIENT/enums/meta/enFilterItemProtectLevel";
import { enMetaConditionDefaultPromptType } from "@AUD_CLIENT/enums/meta/enMetaConditionDefaultPromptType";
import { enMetaConditionFilterType } from "@AUD_CLIENT/enums/meta/enMetaConditionFilterType";
import { enMetaConditionOperator } from "@AUD_CLIENT/enums/meta/enMetaConditionOperator";
import { enMetaConditionPromptValidate } from "@AUD_CLIENT/enums/meta/enMetaConditionPromptValidate";
import { enMetaFieldCategory } from "@AUD_CLIENT/enums/meta/enMetaFieldCategory";
import { enMetaFieldGroupFunction } from "@AUD_CLIENT/enums/meta/enMetaFieldGroupFunction";
import { enMetaFieldMetaRollupType } from "@AUD_CLIENT/enums/meta/enMetaFieldMetaRollupType";
import { enMetaItemType } from "@AUD_CLIENT/enums/meta/enMetaItemType";
import { enMetaReportControlType } from "@AUD_CLIENT/enums/meta/enMetaReportControlType";
import { enSortDirection } from "@AUD_CLIENT/enums/meta/enSortDirection";
import { enDataType } from "@AUD_CLIENT/enums/meta/views/enDataType";
import { IPeriodAnalysis } from "@AUD_CLIENT/model/meta/IPeriodAnalysis";

/**
 * MetaFieldInfo Model
 * @internal
 */
export interface OpenMetaFieldItem{
    AfterRollUpType : enMetaFieldGroupFunction,    // default : None
    BaseSummaryField ?: string,
    CaptionDesc : string,
    Category : enMetaFieldCategory,
    ColumnDesc : string,
    ColumnName : string,
    DataMaskRule : string,
    DataType : enDataType, // enDataTypeDescription
    DefaultFormat ?: string,
    Description : string,
    Encryped : boolean,           // default : false
    FieldType : enMetaItemType,
    FilterMask ?: string,
    Formula : string,
    FormulaEx : string,
    RefFormula : string,
    GroupOrder : number,
    Hidden : boolean,               // default : false
    Id : string,
    LOVDisabled : boolean,          // default : false
    LOV_SQL : string,
    LabelField : string,
    LanguageCode : string,
    MetaItemPath : string,
    Name : string,
    OriginalRelativeCode? : string,
    ParentID : string,
    PeriodConvertCommand ?: string,
    PeriodConvertCommand2 ?: string,
    PeriodConvertType : any,
    PeriodRollUpType : any,
    RelativeFields : OpenMetaFieldItem[],
    RelationFields : { "BaseItem" : OpenMetaFieldItem[] },
    RollUpType : enMetaFieldMetaRollupType,
    SortField : string,
    SummaryType : enSummaryType,    // default : Count
    TableDesc : string,
    TableName : string,
    TimeSeriesItem? : TimeSeriesModel,
    ToolTip : string,
    SourceCode? : string,            // 병합 항목 생성 시 원 MetaItemCode
    CaptionDescForMerge? : string,    // 병합 항목 생성 시 원 caption명 (자동 병합 시 필요)
    ViewName?: string,
    Valid? : boolean;
    JoinType?: string;
    IsGridField?: boolean;              // OlapGrid, DataGrid에서 생성한 필드인지 여부
}

/**
 * 시계열 분석 Model
 * @internal
 */
export interface TimeSeriesModel extends IPeriodAnalysis{
    MODE? : string,
    Caption? : string,
    MeasureItemName? : string
}

/**
 * Request Model에 들어갈 View Model
 * @internal
 */
export interface ISingleView {
    DBType: enDbType,
    Code: string,                            // 병합뷰의 viewName V1, V3, ....
    ViewCaption: string,                     // View 의 Caption ( MetaView Caption 에서 Name 제거한 문자열 )
    Select: Array<ISelectItem>,
    From: string,                            // 메타 보고서 코드
    Where: IFilterItem | undefined,          // 조회 조건 Root Filter
    Where2?: IFilterItem | undefined,        // 분석 항목 설정 Root Filter
    OrderBy?: Array<IOrderByItem>,
    Having?: Array<IHavingItem>,
    UserDefineItems?: Array<IDeriveItem>,
    DerivativeList?: Array<IDerivativeList>,
    HavingOperator?: string,                 // AND, OR TODO: 추후 filterItem 처럼 hierarchy 구조로 수정할 것.
    MergeFolder?: Array<IMergeFolder>,
    MetaFieldCollection?: Array<OpenMetaFieldItem> | undefined,
    MetaViewOrder?: number                   // 병합뷰 조인 순서 (1부터)
    // DrillFilters?: Array<IFilterItem>
}

/**
 * Request Model에 들어갈 공통 항목 Model
 * @internal
 */
export interface ICommonItem {
    MetaItemCode: string,       // Meta Designer상의 ID
    Code: string,               // Meta View 상의 ID(MetaItem을 중복해서 배치가 가능 하므로)
    Name: string,            // 화면 표시명
    Formula?: string,                       // 파생 항목일 경우만 필요
    FieldType?: enMetaItemType,
    // DataType?: enDataType, // enDataTypeDescription,            // 파생 항목일 경우만 필요(union 일 때 ''로 할지 0으로 할지 구분
    // Format?: string                         // 파생 항목의 수식 format
    LanguageCode?: string,                   // 파생 항목의 LanguageCode
    ToolTip?: string
}

/**
 * Request Model에 들어갈 Select 항목 Model
 * @internal
 */
export interface ISelectItem extends ICommonItem {
    IsMetaField: boolean,
    Selected: boolean,
    // AfterRollUpField 여부, true이면 쿼리에 포함 안함(Selected false처럼)
    // 안에 있는 참조 필드가 layout 포함되고 이 필드는 layout에 포함되더라도 To-Be와 같이 쿼리에 포함안됨
    // 나중에 load 할 때에는 나와야 함.
    IsAfterRollUp?: boolean,
    ControlType: enMetaReportControlType,              // Layout 용
    GroupFunction: enMetaFieldGroupFunction
    Childs?: Array<ISelectItem>,            // hierarchy
    TimeSeriesItem?: IPeriodAnalysis,
    Description?: string
}

/**
 * Request Model에 들어갈 병합 항목 폴더 Model
 * @internal
 */
export interface IMergeFolder extends ICommonItem {
    ItemType: enMetaItemType;   // 6으로 고정인데 넘겨줘야 되나
    Category: enMetaFieldCategory;
    DefaultFormat: string;
    JoinType?: enJoinType,      // Join류인 경우엔 여기에 위치
    Childs?: Array<IMergeItem>;
    DataType?: enDataType;
}

/**
 * Request Model에 들어갈 병합 항목 Model
 * @internal
 */
export interface IMergeItem {
    ViewName: string;
    Code: string;
    MetaItemCode: string;
    Name: string
}

/**
 * Request Model에 들어갈 FilterItem Model
 * @internal
 */
export interface IFilterItem extends ICommonItem {
    VariableName?: string,
    Value1?: string | number,
    Value1Inner?: string,       // 서버에서 사용 안함..LOV 체크값 복원용
    Value2?: string | number,
    Value2Inner?: string,       // 서버에서 사용 안함..LOV 체크값 복원용
    PromptValidate?: enMetaConditionPromptValidate,
    FilterType: enMetaConditionFilterType,          // VS_변수로 표시할지 Fixed Value이면 그냥 값으로 표시할지 때문에 필요, AND, OR는 필요 없음
    PromptType?: enMetaConditionDefaultPromptType,
    Operator: enMetaConditionOperator,
    ProtectLevel?: enFilterItemProtectLevel,
    IsHierarchyGroupChild?: boolean,
    DataSetSourceCode?: string,
    DataSetSourceName?: string,        // 서버에서 사용 안함..화면 표시용
    DataSetUseFieldCode?: string,
    DataSetUseFieldName?: string,        // 서버에서 사용 안함..화면 표시용
    DefaultPromptValue?: string,
    InitValue1?: string | number,   // 서버에서 사용 안함..control 생성 시 셋팅
    InitValue2?: string | number,   // 서버에서 사용 안함..control 생성 시 셋팅
    Childs?: Array<IFilterItem>,            // hierarchy
    // ParentCode?: string,

    Category?: enMetaFieldCategory,
    DefaultValue?: string,      // 서버에서 사용 안함..복원용
    FilterValue?: string,       // 서버에서 사용 안함..복원용
    LOV_SQL?: string            // 서버에서 사용 안함..Matrix 에서 쿼리 표시용
}

/**
 * Request Model에 들어갈 OrderBy Model
 * @internal
 */
export interface IOrderByItem {
    Code: string,
    SortDirection: enSortDirection
}

/**
 * Request Model에 들어갈 Having Model
 * @internal
 */
export interface IHavingItem {
    Code: string,
    Having: string  // =200 operator, value 묶음..., GroupFunction은 고정
}

/**
 * Request Model에 들어갈 파생항목 Model
 * @internal
 */
export interface IDeriveItem {
    
    MetaItemCode: string,       // Meta Designer상의 ID
    Name: string,               // 화면 표시명
    ItemType: enMetaItemType,      // Folder, Field, CalcField, Hint
    
    // 파생 항목일 경우만 필요
    Formula: string,
    RefFormula: string,
    
    Category: enMetaFieldCategory,
    DataType: enDataType ,//enDataTypeDescription,
    DefaultFormat?: string,
    Format?: string,
    LanguageCode?: string
}

/**
 * Request Model에 들어갈 파생변수 Model
 * @internal
 */
export interface IDerivativeList {
    Code: string,       // ITMBD450A6C1E3F412A8904A949BD9C1D3E
    Name: string,       // :VS_NEWITEM
    Formula: string,    // :VS_FUNC(111)
}