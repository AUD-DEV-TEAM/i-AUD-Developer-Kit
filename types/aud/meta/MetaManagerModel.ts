import { enJoinType } from "@AUD_CLIENT/enums/meta/enJoinType";
import { NamedDictionary } from "@AUD_CLIENT/data/NamedDictionary";
import { MetaView } from "@AUD_CLIENT/meta/MetaView";
/**
 * MetaManager Model
 * @internal
 */
export interface MetaManagerModel{

  /**
   * 활성화된 MetaView
   * @internal
   */
  ActiveView: MetaView;

  /**
   * 중복 항목 제거
   * @internal
   */
  DistinctRecord: boolean;

  /**
   * 병합 유형
   * @internal
   */
  JoinType: enJoinType;

  /**
   * MetaView 집합
   * @internal
   */
  Views: NamedDictionary<MetaView>;

  /** 
   * 확인 버튼 클릭 시 layout 모델을 만들어주는 메소드
   *
   * @param callback 콜백 함수
   * @internal
   */
  ApplyMetaModel(callback: Function): void;

  /** 
   * 쿼리 요청 모델을 만들어주는 메소드
   * 
   *
   * @param isEncrypt
   * 암호화 여부
   * 
   * @param IncludeAlias
   * 컬럼 Alias 포함 여부
   * 
   * @param useLanguageCodeComment
   * 컬럼 Alias를 Language Code값을 사용할지 여부
   * 
   * @param callback
   * 콜백 함수
   * 
   * @internal
   */
  MakeSQLModel(isEncrypt: boolean, IncludeAlias: boolean, useLanguageCodeComment: boolean, callback: Function): void;
  
  /** 
   * 언어 코드를 요청하는 메소드
   *
   * @param strLangList 다국어 문자열 리스트
   * @param langRows 문자열 Rows들
   * @param callbackFunc 콜백함수
   * @param isNormalView Normal View 여부
   * @internal
   */
  RequestLanguageListRows(strLangList: string, langRows: any, callbackFunc?: Function, isNormalView?: boolean): void;

}
