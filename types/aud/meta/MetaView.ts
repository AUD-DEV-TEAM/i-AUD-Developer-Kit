import { DataSet } from "@AUD_CLIENT/data/DataSet";
import { enDbType } from "@AUD_CLIENT/enums/meta/enDbType";
import { IHavingItem, ISelectItem, ISingleView, OpenMetaFieldItem } from "@AUD_CLIENT/model/meta/IMetaView";
import { DataRow } from "@AUD_CLIENT/data/DataRow";
import { IPeriodAnalysis } from "@AUD_CLIENT/model/meta/IPeriodAnalysis";
import { enMetaFieldGroupFunction } from "@AUD_CLIENT/enums/meta/enMetaFieldGroupFunction";
import { TreeViewNode } from "@AUD_CLIENT/control/treeviews/TreeViewNode";
import { enMetaReportControlType } from "@AUD_CLIENT/enums/meta/enMetaReportControlType";
/**
 * 메타 뷰를 가리키는 객체(읽기전용)
 * @internal
 */
export interface MetaView {
  /**
   * View의 Code
   * @internal
   */
  Name: string;

  /**
   * (Name) ViewCaption 형태의 문자열
   * @internal
   */
  FullCaption: string;

  /**
   * Connection Code
   * @internal
   */
  ConnectionCode: string;

  /**
   * i-META 항목 Single View의 DataSet
   * @internal
   */
  DataSet: DataSet;

  /**
   * 오픈한 메타 보고서의 DB type
   * @internal
   */
  DBType: enDbType;

  /**
   * 대용량 파일 여부
   * @internal
   */
  IsMassiveMetaItem : boolean;
  
  /**
   * View에 해당하는 Layout Model
   * @internal
   */
  Layout: ISingleView | null;

  /**
   * Having 연산자
   * @internal
   */
  HavingOperator: string;

  /**
   * 파생항목 부모 DataRow
   * @internal
   */
  UserDefineFolderDataRow: DataRow;

  /**
   * View에 해당하는 Meta 항목의 MetaFieldInfo Map
   * @internal
   */
  MetaFieldInfo : {[metaItemCode : string] : OpenMetaFieldItem};

  /**
   * MetaItem의 Code에 해당하는 Having Item 을 찾아서 반환해주는 메서드
   * @param itemCode 대상 MetaItem의 Code
   * @internal
   */
  FindHavingItem(itemCode : string) : IHavingItem | undefined;

  /**
   * 서버로 부터 받은 layout을 파싱하여 MetaView에 정보를 할당합니다.
   * @param layout 대상 layout
   * @internal
   */
  ParseMetaView(layout: ISingleView) : void;

  /**
   * Select 모델에 항목을 추가합니다.
   * @param position 위치
   * @param metaItemCode MetaItemCode
   * @param groupFunction GroupFunction
   * @param formula 수식
   * @param caption Caption
   * @param insertIdx 위치 Index
   * @param isMetaField MetaField 여부
   * @param code Code
   * @param selected Selected 여부
   * @param timeSeriesItem 시계열 분석 정보
   * @internal
   */
  AddItem(position: enMetaReportControlType, metaItemCode: string, groupFunction: enMetaFieldGroupFunction,formula?: string,
                  caption?: string, insertIdx?: number, isMetaField?: boolean, code?: string, selected?: boolean, timeSeriesItem?: IPeriodAnalysis): ISelectItem | undefined
  
  /**
   * TreeViewNode나 metaItemCode를 받아서 해당 파생항목의 Name을 변경합니다.
   * @param caption 변경할 문자열
   * @param target 대상 항목 / 문자열
   * @internal
   */
  SearchAndChangeCaptionOfUserDefineItems(caption : string, target : TreeViewNode | string) : void;
  
  /**
   * View Caption 수정을 위한 Name을 제거한 순수 Caption만을 반환합니다.
   * @internal
   */
  GetPureCaption(): string;

  /**
   * View Caption을 수정합니다.
   * @param captionValue 변경할 문자열
   * @internal
   */
  ChangeViewCaption(captionValue: string): void;

  /**
   * Merge Mode를 바꿀 때, Layout의 정보를 Clear합니다.
   * @internal
   */
  ClearLayoutData(): void;

  /**
   * View에 배치된 MetaItem이 존재하는지 확인합니다.
   * @internal
   */
  IsMetaItemArranged(): boolean;
}
