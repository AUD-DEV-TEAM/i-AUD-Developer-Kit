/**
 * Meta Diagram Join 연산자 타입
 * @enum
 */
export enum enMetaJoinOperatorType {
    /** opEqual */
    "opEqual" = "=",

    /** opLessthen */
    "opLessthen" = "<",

    /** opGreaterthen */
    "opGreaterthen" = ">",

    /** opLessEqual */
    "opLessEqual" = "<=",

    /** opGreaterEqual */
    "opGreaterEqual" = ">=",

    /** opNot */
    "opNot" = "<>",

    /** opSQL */
    "opSQL" = "SQL"
}