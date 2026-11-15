import { NamedDictionary } from "@AUD_CLIENT/data/NamedDictionary";
/**
 * AUD 공용 Utility 정보
 * 
 * @internal
 */
export interface Utility{

  /** 
   * NamedDictionary 를 생성하는 함수
   * 
   *
   * @internal
   */
  CreateNamedDictionary(): NamedDictionary<any>;

}
