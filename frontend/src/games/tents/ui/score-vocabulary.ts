import { TENTS_REMOVED_TENT_PENALTY } from "@/games/tents/score";

export const TENTS_REMOVED_TENT_LABEL = "外したテント";

/** 文節の切れ目を `/` で区切る。 */
export const TENTS_ALREADY_PITCHED_REMOVED_TENT_PHRASES = `${TENTS_REMOVED_TENT_PENALTY}点を/引いた時に/張ってあった/テント`;

export const TENTS_ALREADY_PITCHED_REMOVED_TENT_LABEL =
  TENTS_ALREADY_PITCHED_REMOVED_TENT_PHRASES.replaceAll("/", "");

export const TENTS_TREE_LABEL = "木";
