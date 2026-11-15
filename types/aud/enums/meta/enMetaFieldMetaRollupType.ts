/*	메타의 계산 타입	*/
export enum enMetaFieldMetaRollupType {
  /** rollupNone */
  rollupNone = 0,
  /** rollupBefore */
  rollupBefore = 1, // 쿼리 단에서 풀리는 계산 필드
  /** rollupAfter */
  rollupAfter = 2, // OLAP 그리드에 넘어가서 풀리는 계산 필드
  /** rollupBoth */
  rollupBoth = 3, // Before, After 둘다 계산식이 존재하는 항목
} 