import {
  hasMatchstickAt,
  type MatchstickBoard,
  type MatchstickDigitSlot,
  type MatchstickOperatorSlot,
  type MatchstickPlace,
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";

const digitSlotLabels = {
  top: "上",
  "upper-left": "左上",
  "upper-right": "右上",
  middle: "真ん中",
  "lower-left": "左下",
  "lower-right": "右下",
  bottom: "下",
} as const satisfies Record<MatchstickDigitSlot, string>;

const operatorSlotLabels = {
  center: "横",
  parallel: "下の横",
  vertical: "縦",
} as const satisfies Record<MatchstickOperatorSlot, string>;

export type MatchstickTargetKind = "stick" | "lifted-stick" | "open-place";

const targetLabels = {
  stick: "の棒",
  "lifted-stick": "の持っている棒",
  "open-place": "のへこんだ場所",
} as const satisfies Record<MatchstickTargetKind, string>;

/** 数字や記号に読める形かどうかは、途中で知らせないので言わない。 */
export function getMatchstickTargetLabel(
  board: MatchstickBoard,
  { cellIndex, slot }: MatchstickPlace,
  kind: MatchstickTargetKind,
): string {
  const parallel = matchstickOperatorSlots.indexOf("parallel");
  const isUpperStick =
    slot === matchstickOperatorSlots.indexOf("center") &&
    hasMatchstickAt(board, { cellIndex, slot: parallel });
  const slotLabels: readonly string[] =
    board[cellIndex]?.kind === "digit"
      ? matchstickDigitSlots.map((name) => digitSlotLabels[name])
      : isUpperStick
        ? ["上の横"]
        : matchstickOperatorSlots.map((name) => operatorSlotLabels[name]);
  return `${cellIndex + 1}文字目 ${slotLabels[slot] ?? ""}${targetLabels[kind]}`;
}
