/**
 * feature의 style 및 mouseover 시의 하이라이트 style 객체.
 * hover(mouseover) 스타일에는 fill/stroke 속성만 적용되고 폰트(FONT_*) 속성은 무시됩니다.
 */
export interface FeatureStyleProperty{

  /**
   * 채우기(fill) 색상. hex 코드 (예: '#666666')
   */
  FILL_COLOR?: string;

  /**
   * 채우기(fill) 불투명도. 0(투명) ~ 1(불투명)
   */
  FILL_OPACITY?: number;

  /**
   * 외곽선(stroke) 색상. hex 코드 (예: '#333333')
   */
  LINE_COLOR?: string;

  /**
   * 외곽선(stroke) 두께. 픽셀 단위
   */
  LINE_WIDTH?: number;

  /**
   * 외곽선(stroke) 불투명도. 0(투명) ~ 1(불투명)
   */
  LINE_OPACITY?: number;

  /**
   * 라벨 글자 색상. hex 코드 (hover 스타일에는 적용되지 않음)
   */
  FONT_COLOR?: string;

  /**
   * 라벨 글자 크기. 픽셀 단위 (hover 스타일에는 적용되지 않음)
   */
  FONT_SIZE?: number;

  /**
   * 라벨 글꼴명 (hover 스타일에는 적용되지 않음)
   */
  FONT_FAMILY?: string;

  /**
   * 라벨 글자 굵기. 예: 400(보통), 700(굵게) (hover 스타일에는 적용되지 않음)
   */
  FONT_WEIGHT?: number;

}
