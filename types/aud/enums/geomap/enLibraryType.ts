/**
 * Library 타입
 * 
 * @enum
 */
export enum enLibraryType{

  /**
   * AudMap. 기본 지도. 별도의 API 키 없이 사용 가능합니다.
   */  "AUD" = 0,

  /**
   * KakaoMap. 카카오 지도 API 키가 제품별 옵션에 등록되어 있어야 합니다.
   */  "KAKAO" = 1,

  /**
   * MapBox. MapBox API 키가 제품별 옵션에 등록되어 있어야 합니다.
   */  "MAPBOX" = 2,

  /**
   * VWorld. 브이월드 API 키가 제품별 옵션에 등록되어 있어야 합니다.
   */  "VWORLD" = 3,

  /**
   * GoogleMap. 구글 지도 API 키가 제품별 옵션에 등록되어 있어야 합니다.
   */  "GOOGLE" = 4,

}
