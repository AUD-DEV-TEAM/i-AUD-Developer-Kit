import { ListItem } from "@AUD_CLIENT/control/ListItem";
import { enMetaFieldCategory } from "@AUD_CLIENT/enums/meta/enMetaFieldCategory";
import { ISelectItem, OpenMetaFieldItem } from "@AUD_CLIENT/model/meta/IMetaView";
/**
 * i-META Viewer에서 MetaListBox에 배치한 항목
 */
export interface MetaItem extends ListItem {

  /**
   * 필드의 카테고리
   * @internal
   */
  Category: enMetaFieldCategory;

  /**
   * 메타 항목 Unique ID
   */
  Code: string;

  /**
   * 화면 표시명
   */
  Description: string;

  /**
   * Item과 연결된 MetaFieldInfo
   * @internal
   */
  Field: OpenMetaFieldItem;

  /**
   * Item과 연결된 Select 정보 (MetaView)
   * @internal
   */
  ISelectItem: ISelectItem;

  /**
   * 메타 항목 ID(메타 디자이너 기준)
   */
  MetaItemCode: string;

  /**
   * Item의 카테고리를 반환합니다.
   * @internal
   */
  GetCategory(): enMetaFieldCategory | undefined;

  /**
   * Item의 Caption을 반환합니다.
   * @internal
   */
  GetCaption(): string;

}
