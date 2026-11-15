/**
 * 스키마의 트리에서 사용하는 Meta 타입
 * @enum
 */
export enum enMetaType {
    /** None */
    "None" = "None", //DataBase

    /** Table */
    "Table" = "Table",

    /** View */
    "View" = "View",

    /** Synonym */
    "Synonym" = "Synonym",

    /** Sequence */
    "Sequence" = "Sequence",

    /** MaterializedView */
    "MaterializedView" = "MaterializedView",

    /** ExtendTable */
    "ExtendTable" = "ExtendTable",

    /** ExtendColumn */
    "ExtendColumn" = "ExtendColumn",

    /** Schema */
    "Schema" = "Schema",

    /** Folder */
    "Folder" = "Folder",

    /** Column */
    "Column" = "Column",

    /** MetaSchemaTableFolder */
    "MetaSchemaTableFolder" = "MetaSchemaTableFolder",

    /** MetaSchemaViewFolder */
    "MetaSchemaViewFolder" = "MetaSchemaViewFolder",

    /** MetaSchemaSynomFolder */
    "MetaSchemaSynomFolder" = "MetaSchemaSynomFolder",

    /** CopyTable */
    "CopyTable" = "CopyTable",                  //제거 레거시와 공유 위해서 필요

    /** PublicSynonym */
    "PublicSynonym" = "PublicSynonym"
}