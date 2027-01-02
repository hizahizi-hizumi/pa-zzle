import { WIPED_OUT_STYLE } from "@/games/rule-motion";

export const BEFORE_CLEAR_ATTRIBUTE = "data-before-clear";
export const AFTER_CLEAR_ATTRIBUTE = "data-after-clear";

/** 完成の姿では消える物に付ける。完成していなければ、何も付けない。 */
export function getBeforeClearAttributes(completed: boolean): object {
  return completed
    ? { [BEFORE_CLEAR_ATTRIBUTE]: "", style: WIPED_OUT_STYLE }
    : {};
}
