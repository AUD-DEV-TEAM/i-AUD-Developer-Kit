/**
 * TreeView 컨트롤의 옵션입니다.
 *
 * 디자이너의 PropertyGrid(Data 그룹)에서 `LabelField/ValueField/HasChildField/ImageField/ParentKeyField/ToolTipField`를
 * 설정하면 `.mtsd`의 `DataSourceInfo`로 저장되어 Deserialize 시 자동 반영됩니다.
 * 스크립트에서 `tree.Option = {...}` 로 재설정할 수도 있습니다.
 */
export interface ITreeOption {
  /** 부모 키 컬럼명 */
  ParentFieldName?: string;
  /** 화면에 표시될 라벨 컬럼명 */
  LabelFieldName?: string;
  /** 노드 고유 키 컬럼명 */
  ValueFieldName?: string;
  /** 아이콘 이미지 경로 컬럼명 */
  ImageFieldName?: string;
  /** 툴팁으로 표시될 컬럼명 */
  ToolTipFieldName?: string;
  /** 체크 상태를 바인딩할 컬럼명 */
  CheckBoxFieldName?: string;
  /** 확장 상태를 바인딩할 컬럼명 */
  ExpandFieldName?: string;
  /** 'Y'/1/true 값이면 서버 로드형 자식이 있다고 표시할 컬럼명. hover 시 refresh 아이콘이 표시됩니다. */
  HasChildFieldName?: string;

  /** 체크박스 선택 타입. 1=Hierarchy(부모↔자식 전파), 2=SingleNode */
  CheckBoxSelectType?: number;
  /** 체크박스 표시 여부 */
  ShowCheckBox?: boolean;
  /** 행 높이(px) */
  RowHeight?: number;
  /** 들여쓰기 폭(px) */
  IndentWidth?: number;
  /** 노드 내부 요소 간 여백(px) */
  NodeInnerPadding?: number;
  /** 체크박스 크기(px) */
  CheckBoxSize?: number;
  /** SetDataSet 시 자동 펼침 깊이 */
  AutoExpandLevel?: number;
  /** 캡션 더블클릭 인라인 편집 허용 여부 */
  Editable?: boolean;
  /** 드래그 앤 드롭 허용 여부 */
  EnableDragNDrop?: boolean;
  /** 멀티 선택 허용 여부 */
  IsMultiSelect?: boolean;
  /** 내부 여백 */
  Padding?: { Left: number; Top: number; Right: number; Bottom: number };
  /** 이미지-텍스트 사이 여백(px) */
  ImageMargin?: number;
  /** 이미지 로드 전 사용할 기본 이미지 크기(px) */
  DefaultImageSize?: number;
}