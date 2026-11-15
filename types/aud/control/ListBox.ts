import { IPoint } from "@AUD_CLIENT/model/drawing/IDrawing";
import { Control } from "@AUD_CLIENT/control/Control";
import { enScrollBarVisibilityType } from "@AUD_CLIENT/enums/comm/enScrollBarVisibilityType";
import { ListItem } from "@AUD_CLIENT/control/ListItem";
/**
 * ListBox 컨트롤입니다.
 * @internal
 */
export interface ListBox extends Control{

  /**
   * ListBox내 존재하는 Item 배열
   * @internal
   */
  Items: Array<ListItem>

  /** 
   * Group 명
   * @internal
   */
  GroupName: string | undefined;

  /**
   * 아이템을 추가합니다.
   *
   * @param caption 캡션
   * @param Id ID
   * @param image Base64 문자열
   * @internal
   */
  AddItem(caption: string, Id: string, image: string): void;

  /**
   * 선택된 아이템 목록에 아이템을 추가합니다.
   *
   * @param item 아이템 객체
   * @internal
   */
  AddSelectedItem(item: object): void;

  /**
   * 전체 아이템을 선택합니다.
   * @internal
   */
  AllSelect(): void;

  /**
   * 아이템 목록을 초기화합니다.
   * @internal
   */
  ClearItems(): void;

  /**
   * 선택된 아이템 목록에서 특정 아이템을 제거합니다.
   *
   * @param index 인덱스
   * @param item 아이템 객체
   * @internal
   */
  DelSelectedItem(index: number, item: object): void;

  /**
   * 현재 컨트롤이 포커스 되었을 때 동작합니다.
   * @internal
   */
	Focus(): void;

  /**
   * 스크롤바 표시 여부를 반환합니다.
   *
   * @param visibleType 출력 타입
   * @param IsEnabled 사용 가능 여부
   * @internal
   */
  IsScrollBarVisible(visibleType: enScrollBarVisibilityType, IsEnabled: boolean): boolean;

  /**
   * 옵션을 설정합니다.
   *
   * @param option 옵션 객체
   * @internal
   */
  SetOption(option: object): void;

  /**
   * 컬럼 및 로우 사이즈 수정 후 스크롤바 값을 복구합니다.
   * @param scrollValueIsMax scroll 값이 최대인지 여부
   * @internal
   */
	ResetScrollBar(scrollValueIsMax?: boolean): void;

  /**
   * 컨트롤 사이즈 변경 시 동작합니다.
   * @internal
   */
	Resize(): void;

  /**
   * ListBox 를 그려줍니다.
   * @param isSelf 로직 내에서 실행한 건지 여부
   * @internal
   */
	Update(isSelf?: boolean): void;

  /**
   * 선택된 영역을 그려줍니다.
   * @param pos 위치
   * @internal
   */ 
	UpdateSelectPanel(pos?: IPoint): void;

}
