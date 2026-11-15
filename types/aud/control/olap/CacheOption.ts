/**
 * Pivot Grid Cache option
 */
export interface CacheOption{

  /**
   * 만료시간
   */
  ExpiredMinutes: number;

  /**
   * 갱신 시간
   */
  UpdateMinutes: number;

  /**
   * Hybrid 쿼리 사용여부
   *   Hybrid 쿼리가 활성화 된 경우 화면에 배치된 필드 기준으로 쿼리가 다시 생성됩니다.
   */
  UseHybrid : boolean;
}
