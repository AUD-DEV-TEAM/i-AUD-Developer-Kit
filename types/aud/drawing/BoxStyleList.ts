import { NamedDictionary } from "@AUD_CLIENT/data/NamedDictionary";
import { BoxStyle } from "@AUD_CLIENT/drawing/BoxStyle";
/**
 * 박스 스타일 목록
 */
export interface BoxStyleList{

  /**
   * 리스트
   * 
   * @internal
   */
  _extraList: NamedDictionary<BoxStyle>;

  /**
   * 리스트
   * 
   * @internal
   */
  _list: NamedDictionary<BoxStyle>;

  /** 
   * List 에 BoxStyle 을 추가합니다.
   * 
   * (사용자 API 제공 안함)
   * 
   *
   * @param boxStyle
   * 
   * 
   * @internal
   */
  Add(boxStyle: BoxStyle): void;

  /** 
   * ExtraList 에 BoxStyle 을 추가합니다.
   * 
   * (사용자 API 제공 안함)
   * 
   *
   * @param boxStyle
   * 
   * 
   * @internal
   */
  AddExtra(boxStyle: BoxStyle): void;

  /** 
   * List 와 ExtraList 를 초기화합니다.
   * 
   * (사용자 API 제공 안함)
   * 
   *
   * @internal
   */
  Clear(): void;

  /** 
   * BoxStyle 을 복사합니다.
   * 
   * (사용자 API 제공 안함)
   * 
   *
   * @param key
   * 
   * 
   * @internal
   */
  Copy(key: string): BoxStyle;

  /** 
   * Unique 한 Name 을 반환합니다.
   * 
   * (사용자 API 제공 안함)
   * 
   *
   * @param targetName
   * 
   * 
   * @internal
   */
  CreateUniqueStyleName(targetName?: string): string;

  /** 
   * List 와 ExtraList 를 순회합니다.
   * 
   * (사용자 API 제공 안함)
   * 
   *
   * @param func
   * 
   * 
   * @internal
   */
  ForEach(func: (idx: number, item: any) => boolean | void): void;

  /** 
   * List 를 순회합니다.
   * 
   * (사용자 API 제공 안함)
   * 
   *
   * @param func
   * 
   * 
   * @internal
   */
  ForEachList(func: (idx: number, item: any) => boolean | void): void;
     
  /** 
   * key에 해당하는 BoxStyle을 가져옵니다.
   *
   * @param key BoxStyle의 키
   */
  Get(key: string): BoxStyle;

  /** 
   * List 의 개수를 반환합니다.
   * 
   * (사용자 API 제공 안함)
   * 
   *
   * @internal
   */
  GetCount(): number;

  /** 
   * 이름에 해당하는 BoxStyle을 가져옵니다.
   *
   * @param name BoxStyle의 이름
   */
  GetItemByStyleName(name: string): BoxStyle;
 
  /** 
   * BoxStyle List 를 반환합니다.
   * 
   * (사용자 API 제공 안함)
   * 
   *
   * @internal
   */
  GetItems(): {[key:string]:any};

  /** 
   * 기본설정을 가지는 새로운 BoxStyle을 생성하여 반환합니다.
   *
   */
  New(): BoxStyle;

  /** 
   * key에 해당하는 BoxStyle을 삭제합니다.
   *
   * @param key BoxStyle의 키
   */
  Remove(key: string): void;

}
  

/**
 * BoxStyle 색상 모델 (Background 등)
 */
export interface IBoxStyleColor {
  ColorR: number;
  ColorG: number;
  ColorB: number;
  ColorA: number;
}

/**
 * BoxStyle 테두리 모델
 */
export interface IBoxStyleBorderData {
  ColorR: number;
  ColorG: number;
  ColorB: number;
  ColorA: number;
  /** 모서리 둥글기 (예: "4,4,4,4") */
  CornerRadius: string;
  /** 선 유형 (none, solid, double, dotted, dashed) */
  LineType: string;
  /** 두께 (예: "1,1,1,1") */
  Thickness: string;
}

/**
 * BoxStyle 글꼴 모델
 */
export interface IBoxStyleFontData {
  Bold: boolean;
  ColorR: number;
  ColorG: number;
  ColorB: number;
  ColorA: number;
  /** 글꼴 패밀리 (예: "inherit", "맑은 고딕") */
  Family: string;
  /** 가로 정렬 (left, center, right) */
  HorizontalAlignment: string;
  Italic: boolean;
  /** 글꼴 크기 */
  Size: number;
  UnderLine: boolean;
  /** 세로 정렬 (top, middle, bottom) */
  VerticalAlignment: string;
}
