import type { ScoreItem } from "@/games/score";

// 狭い所で文節の間に折り返しを入れられるよう、区切りに / を使う。
export const PLAY_OPERATION_PHRASES = {
  undo: "待った",
  restart: "盤面を/戻す",
  replay: "リセット",
  startNewProblem: "別の/問題",
} as const;

export type PlayOperation = keyof typeof PLAY_OPERATION_PHRASES;

export const PLAY_OPERATION_LABELS = Object.fromEntries(
  Object.entries(PLAY_OPERATION_PHRASES).map(([operation, phrases]) => [
    operation,
    phrases.replaceAll("/", ""),
  ]),
) as Record<PlayOperation, string>;

/** 押すと、数などを入れる代わりに候補を書く切り替えの名前。 */
export const MEMO_INPUT_LABEL = "メモ";
/** 「メモ」のボタンは絵だけなので、文ではその絵で呼ぶ。 */
export const MEMO_BUTTON_NAME = "鉛筆のボタン";
export const ERASE_BUTTON_NAME = "消しゴムのボタン";
export const ERASE_INPUT_LABEL = "消す";
/** 最後に入れたかなを、濁点・半濁点の付く字や小さい字に替えるキーの名前。 */
export const CHANGE_KANA_FORM_INPUT_LABEL = "゛゜小";

export const SCORE_ITEM_LABELS = {
  accuracy: "正確さ",
  efficiency: "効率",
  speed: "速さ",
  stability: "安定性",
} as const satisfies Record<ScoreItem, string>;
