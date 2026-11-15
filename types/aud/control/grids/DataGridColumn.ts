import { enDataColumnType } from "@AUD_CLIENT/enums/grid/enDataColumnType";
import { DataColumn } from "@AUD_CLIENT/data/DataColumn";
import { enDataType } from "@AUD_CLIENT/enums/comm/enDataType";
import { enSizeType } from "@AUD_CLIENT/enums/comm/enSizeType";
import { enKeyType } from "@AUD_CLIENT/enums/comm/enKeyType";
import { enPropFontAlignV } from "@AUD_CLIENT/enums/comm/enPropFontAlignV";
import { FilterCondition } from "@AUD_CLIENT/control/grids/FilterCondition";
import { enCheckBoxValueType } from "@AUD_CLIENT/enums/grid/enCheckBoxValueType";
import { enTextAlign } from "@AUD_CLIENT/enums/comm/enTextAlign";
import { enGridFilterType } from "@AUD_CLIENT/enums/grid/enGridFilterType";
/**
 * 그리드의 필드에 대한 정보를 제공합니다.
 */
export interface DataGridColumn{

  /**
   * 필드 표시명
   */
  Caption: string;

  /**
   * 표시 필드. ComboBox 필드 유형 시에만 사용 가능합니다.
   * 
   */
  CaptionField: string;

  /**
   * 체크박스 유형일 때 체크 시 값
   */
  CheckedValue: string | undefined;

  /**
   * 체크박스 유형일 때 미체크 시 값
   */
  UnCheckedValue: string | undefined;

  /**
   * 컬럼 타입
   */
  ColumnType: enDataColumnType;

  /**
   * 필드 데이터 객체
   */
  Data: DataColumn;

  /**
   * 데이터소스 코드. ComboBox 필드 유형 시에만 사용 가능합니다.
   * 
   */
  DataSource: string;

  /**
   * 필드 데이터 타입
   */
  DataType: enDataType;

  /**
   * 콤보 박스 유형일 때 항목 정의
   */
  DefinedItems: string;

  /**
   * 필드 데이터 수정 가능 여부
   */
  Editable: boolean;

  /**
   * 병합 참조 필드. DataGrid에서만 사용 가능합니다.
   */
  FieldForMerge: string;

  /**
   * 데이터 ToolTip 연계 필드 명
   */
  FieldForTooltip: string;

  /**
   * 필드 기능 활성화 여부
   */
  Filterable: boolean;

  /**
   * 데이터 표현식
   */
  Format: string;

  /**
   * 필드의 넓이 유형(0:Pixel/1:Star)
   */
  GridColumnWidthType: enSizeType;

  /**
   * 헤더 정렬 방식(start:왼쪽정렬/center:중앙정렬/end:오른쪽정렬)
   */
  HeaderPosition: enTextAlign;

  /**
   * 레코드 추가 시 해당 컬럼의 초기 값
   */
  InitValue: string | number | boolean | null;

  /**
   * 필드의 헤더에 체크박스가 있을 경우 체크 유무
   */
  IsCheckBoxAllSelected: enCheckBoxValueType | undefined;

  /**
   * 필드 키 타입
   */
  KeyType: enKeyType;

  /**
   * 다국어 적용 코드
   */
  LanguageCode: string;

  /**
   * 필드의 병합 가능 여부
   */
  Mergeable: boolean;

  /**
   * 필드명
   */
  Name: string;

  /**
   * 부모 코드 필드. ComboBox 필드 유형 시에만 사용 가능합니다.
   * 
   */
  ParentField: string;

  /**
   * 필드의 너비 조정 가능 여부
   */
  Resizable: boolean;

  /**
   * 정렬 기능 활성화 여부
   */
  Sortable: boolean;

  /**
   * 데이터 가로 정렬 방식(start:왼쪽정렬/center:중앙정렬/end:오른쪽정렬)
   */
  TextPosition: enTextAlign;

  /**
   * 필드의 수치데이터 표현 단위
   */
  Unit: number;

  /**
   * 해당 필드의 내보내기 유무
   */
  UseExport: boolean;

  /**
   * 코드 필드. ComboBox 필드 유형 시에만 사용 가능합니다.
   * 
   */
  ValueField: string;

  /**
   * 데이터 세로 정렬 방식(top:상단맞춤/middle:가운데맞춤/bottom:하단맞춤)
   */
  VerticalAlign: enPropFontAlignV;

  /**
   * 필드 표시 여부
   */
  Visible: boolean;

  /**
   * 필드의 넓이
   */
  Width: number;

  /**
   * 필터를 추가하는 메소드
   *
   * @param type 필터 타입(0 : Dimension, 1 : Measure)
   * @param operator 비교 연산자(Dimension : [In,NotIn,Between], Measure : [=,>,<,>=,<=,<>])
   * @param value 필터 조건 값. Dimension 필터의 In/NotIn은 배열, Between은 [from, to] 배열, Measure 필터는 단일 값
   * @param isAnd AND 인지 OR 인지 유무(필터 타입이 Measure일 경우에만 사용. 기본값은 true)
   */
  AddFilter(type: enGridFilterType, operator: string, value: string | number | string[] | number[], isAnd: boolean): void;

  /**
   * 컬럼의 데이타 스타일을 삭제해주는 메소드
   */
  ClearBoxStyle(): void;

  /**
   * 필터 모델 정보를 삭제해준다.(UI로 반영은 Calculate를 호출해줘야만 한다.)
   */
  ClearFilter(): void;

  /**
   * 컬럼의 실제 사이즈를 반환해주는 메소드
   */
  GetActualWidth(): number;

  /**
   * 컬럼의 필터정보를 반환해주는 메소드
   */
  GetFilter(): FilterCondition[];

  /**
   * 컬럼의 데이타 스타일을 적용해주는 메소드
   *
   * @param BoxStyleCode 설정할 BoxStyle의 코드명
   */
  SetBoxStyle(BoxStyleCode: string): void;

  /**
   * 컬럼의 헤더 스타일을 적용해주는 메소드
   *
   * @param BoxStyleCode 설정할 BoxStyle의 코드명
   */
  SetHeaderBoxStyle(BoxStyleCode: string): void;

  /**
   * 컬럼의 사이즈를 설정해주는 메소드
   *
   * @param width 설정할 컬럼 사이즈
   */
  SetWidth(width: number): void;

}
