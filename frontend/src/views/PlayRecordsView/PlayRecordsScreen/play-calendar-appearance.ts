import type { PlayAmountLevel } from "@/features/records/play-timeline";
import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";

// 遊んだ量は評価ではないので、評価の色を使わず、濃さだけで示す。
export const playCalendarPieceColors = {
  clear: "#a5b0b8",
  good: "#6b7882",
  great: "#2f3a44",
} as const;

const pieceStatuses: Record<PlayAmountLevel, ZukanProblemStatus> = {
  0: "untouched",
  1: "clear",
  2: "good",
  3: "great",
};

export function getPlayCalendarPieceStatus(
  level: PlayAmountLevel | null,
): ZukanProblemStatus {
  return level === null ? "untouched" : pieceStatuses[level];
}
