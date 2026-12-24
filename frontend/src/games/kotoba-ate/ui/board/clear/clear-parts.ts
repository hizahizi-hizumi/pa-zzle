/** 当たりの演出で動かす、盤面とキーの部分。 */
export const CLEAR_PART_ATTRIBUTE = "data-kotoba-ate-clear-part";

export type KotobaAteClearPart =
  | "surroundings"
  | "kana"
  | "spelling"
  | "reading";

export function markClearPart(part: KotobaAteClearPart) {
  return { [CLEAR_PART_ATTRIBUTE]: part };
}

/** 当たった後は、答えのまわりを引かせる。 */
export const clearedSurroundingsClassName = "pointer-events-none opacity-0";
