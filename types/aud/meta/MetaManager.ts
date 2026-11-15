import { enMergeViewTreeSortLevel } from "@AUD_CLIENT/enums/meta/enMergeViewTreeSortLevel";
import { MetaItemImageManager } from "@AUD_CLIENT/meta/MetaItemImageManager";
import { enMetaMode } from "@AUD_CLIENT/enums/meta/enMetaMode";
import { MetaManagerModel } from "@AUD_CLIENT/meta/MetaManagerModel";
import { enProductMode } from "@AUD_CLIENT/enums/meta/enProductMode";
import { enReportType } from "@AUD_CLIENT/enums/meta/enReportType";
import { enMetaConditionOperator } from "@AUD_CLIENT/enums/meta/enMetaConditionOperator";
import { enMetaConditionDefaultPromptType } from "@AUD_CLIENT/enums/meta/enMetaConditionDefaultPromptType";
import { enFilterItemProtectLevel } from "@AUD_CLIENT/enums/meta/enFilterItemProtectLevel";
import { enMetaConditionFilterType } from "@AUD_CLIENT/enums/meta/enMetaConditionFilterType";
import { enMetaConditionPromptValidate } from "@AUD_CLIENT/enums/meta/enMetaConditionPromptValidate";
import { enMetaReportControlType } from "@AUD_CLIENT/enums/meta/enMetaReportControlType";
import { enMetaFieldGroupFunction } from "@AUD_CLIENT/enums/meta/enMetaFieldGroupFunction";
import { IPeriodAnalysis } from "@AUD_CLIENT/model/meta/IPeriodAnalysis";
import { Control } from "@AUD_CLIENT/control/Control";
import { DataRow } from "@AUD_CLIENT/data/DataRow";
/**
 * Meta Manager
 */
export interface MetaManager{

  /**
   * 뷰어가 오픈된 상태인지 여부
   * @internal
   */
  IsViewerOpen: boolean;

  /**
   * 병합뷰의 항목 순서를 각 서브뷰에 배치된 항목 순으로 처리할 건지 여부
   * @internal
   */
  MergeViewTreeSortLevel: enMergeViewTreeSortLevel;

  /**
   * MetaView Image 관리 객체
   * @internal
   */
  MetaItemImageManager: MetaItemImageManager;

  /**
   * view 모드
   * @internal
   */
  Mode: enMetaMode;

  /**
   * MetaView Model class
   * @internal
   */
  Model: MetaManagerModel;

  /**
   * 제품 모드
   * @internal
   */
  ProductMode: enProductMode;

  /**
   * QueryBuilder창 Option에 대한 프로퍼티입니다.
   * @internal
   */
  QueryBuilderOption: any;

  /**
   * 보고서 유형
   * @internal
   */
  ReportType: enReportType;

  /** 
   * 특정 메타 보고서에 조회 조건을 추가하는 메소드
   *
   * @param itemCode 코드
   * @param filterOperator 비교 연산자
   * @param promptType 입력 유형
   * @param promptName 변수명
   * @param defaultValue 기본값
   * @param protectLevel 보안레벨
   * @param viewName 뷰의 이름. 없을 경우에는 현재 활성화 뷰에 추가(예)V1, V3, V3등
   * @param filterType 필터 유형
   * @param promptValidate 유효성 검사 유형
   * @param parentCode 부모 코드값
   * @param formula 계산 수식
   * @param caption 화면 표시명
   * @internal
   */
  AddFilterItem(itemCode: string, filterOperator: enMetaConditionOperator, promptType: enMetaConditionDefaultPromptType, promptName: string, defaultValue: any, protectLevel: enFilterItemProtectLevel, viewName: string, filterType: enMetaConditionFilterType, promptValidate: enMetaConditionPromptValidate, parentCode: string, formula: string, caption: string): void;

  /** 
   * 특정 메타 보고서에 조회 항목을 추가하는 메소드
   *
   * @param position 추가할 위치
   * @param itemCode 항목 코드
   * @param groupFunction 그룹함수
   * @param viewName 뷰이름
   * @param formula 계산 수식
   * @param caption 화면 표시명
   * @param periodAnalysis 기간별 비교 분석 정보
   * @internal
   */
  AddItemEx(position: enMetaReportControlType, itemCode: string, groupFunction?: enMetaFieldGroupFunction, viewName?: string, formula?: string, caption?: string, periodAnalysis?: IPeriodAnalysis): void;

  /** 
   * layout 정보를 만들어주는 메소드
   *
   * @param control 컨트롤
   * @param resultCallbackFunc 콜백 함수
   * @internal
   */
  ApplyMeta(control: Control, resultCallbackFunc: Function): void;

  /** 
   * 레포트 유형을 변경하는 메소드
   *
   * @param reportType 레포트 유형(1: Analysis, 3: List)
   * @internal
   */
  ChangeReportType(reportType: enReportType): void;

  /** 
   * 병합 폴더를 생성해주는 메소드
   *
   * @param targetNodeList 병합할 항목
   * @param folderName 폴더명
   * @param folderCode 폴더코드
   * @internal
   */
  CreateMergeFolder(targetNodeList: Array<any>, folderName?: string, folderCode?: string): DataRow;

  /** 
   * 특정 메타 보고서에 조회 항목을 삭제하는 메소드
   *
   * @param position 삭제할 위치
   * @param metaItemCode 항목 코드
   * @internal
   */
  DeleteItem(position: enMetaReportControlType, metaItemCode: string): void;

  /** 
   * 병합 폴더를 삭제해주는 메소드
   *
   * @param targetNodeList 삭제할 폴더
   * @internal
   */
  DeleteMergeList(targetNodeList: DataRow[]): void;

  /** 
   * 배치된 항목 갯수 구하는 메소드
   *
   * @internal
   */
  GetItemCount(): number;

  /** 
   * layout 정보를 받아서 view를 불러오는 메소드
   *
   * @param layout 레이아웃 XML
   * @param gridLayoutInfo grid 배치 정보
   * @param callback 콜백 함수
   * @param isShowMeta 팝업 여부
   * @internal
   */
  LoadMeta(layout: string, gridLayoutInfo: object | undefined, callback: Function, isShowMeta?: boolean): void;

  /** 
   * SQLText 요청하는 메소드
   *
   * @param callback 콜백 함수
   * @internal
   */
  MakeSQL(callback: Function): void;

  /** 
   * 메타 보고서를 병합하는 메소드
   *
   * @param reportCode 메타 보고서 코드
   * @param callback 메타 보고서 오픈 콜백 함수
   * @internal
   */
  MergeMeta(reportCode: string, callback: Function): void;

  /** 
   * 메타 보고서 오픈 메소드
   *
   * @param reportCode 메타 보고서 코드
   * @param isMerge 병합인지 여부
   * @param callback 메타 보고서 오픈 콜백 함수
   * @internal
   */
  OpenMeta(reportCode: string, isMerge: boolean, callback?: Function): Promise<any>;

  /** 
   * 메타 보고서 오픈 메소드
   *
   * @param reportCode 보고서 코드
   * @internal
   */
  OpenReport(reportCode: string): void;

}
