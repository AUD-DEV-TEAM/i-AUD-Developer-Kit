/**
 * 메타 조회 조건을 가리키는 객체(읽기전용)
 * @internal
 */
export interface MetaFilterItem{

  /**
   * 비교 연산자
   * @internal
   */
  ComparisonOperator: number;

  /**
   * 데이터소스 코드(데이터셋 유형일 경우 사용)
   * @internal
   */
  DataSetSourceCode: string;

  /**
   * 조회 항목 코드(데이터셋 유형일 경우 사용)
   * @internal
   */
  DataSetUseFieldCode: string;

  /**
   * 필터 유형
   * @internal
   */
   readonly FilterType: number;

  /**
   * 표시명
   * @internal
   */
  Name: string;

  /**
   * 비교 연산자
   * @internal
   */
  Operator: number;

  /**
   * 프롬프트 유형
   * @internal
   */
   readonly PromptType: number;

  /**
   * 필수 입력 유형
   * @internal
   */
  PromptValidate: number;

  /**
   * 보호 레벨
   * @internal
   */
  ProtectLevel: number;

  /**
   * 첫번째 값
   * @internal
   */
  Value1: any;

  /**
   * 두번째 값
   * @internal
   */
  Value2: any;

  /**
   * 변수 이름
   * @internal
   */
   readonly VariableName: string;

}
