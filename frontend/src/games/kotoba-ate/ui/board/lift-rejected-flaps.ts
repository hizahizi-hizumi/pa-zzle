import type { KotobaAteRejectionReason } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import type { KotobaAteMarkedWord } from "@/games/kotoba-ate/puzzle/rules";
import {
  REJECTION_EMPTY_LIFT_MS,
  REJECTION_LIFT_MS,
} from "@/games/kotoba-ate/ui/board/board-timing";
import { MOTION_EASING, playRejectionShake } from "@/lib/motion";

const letteredFlapKeyframes: Keyframe[] = [
  { transform: "rotateX(0deg)", filter: "brightness(1)" },
  {
    transform: "translateY(-18%) rotateX(32deg)",
    filter: "brightness(1.5)",
    offset: 0.3,
  },
  {
    transform: "translateY(4%) rotateX(-10deg)",
    filter: "brightness(1.2)",
    offset: 0.65,
  },
  { transform: "rotateX(0deg)", filter: "brightness(1)" },
];

// 空いた板は暗い面だけなので、明るさを大きく変えないと動きが見えない。
const emptyFlapKeyframes: Keyframe[] = [
  { transform: "translateY(0)", filter: "brightness(1)" },
  {
    transform: "translateY(-20%)",
    filter: "brightness(2.6)",
    offset: 0.25,
  },
  { transform: "translateY(0)", filter: "brightness(1.2)", offset: 0.5 },
  {
    transform: "translateY(-10%)",
    filter: "brightness(2.2)",
    offset: 0.72,
  },
  { transform: "translateY(0)", filter: "brightness(1)" },
];

export type RejectedFlap = { rowIndex: number; kanaIndex: number };

export function listRejectedFlaps(
  reason: KotobaAteRejectionReason,
  draft: string,
  markedWords: readonly KotobaAteMarkedWord[],
  wordLength: number,
): RejectedFlap[] {
  const draftRowIndex = markedWords.length;
  const kanaIndexes = Array.from({ length: wordLength }, (_, index) => index);
  function listRow(rowIndex: number, indexes: readonly number[]) {
    return indexes.map((kanaIndex) => ({ rowIndex, kanaIndex }));
  }
  switch (reason) {
    case "incomplete":
      return listRow(draftRowIndex, kanaIndexes.slice(draft.length));
    case "repeated":
      return [
        ...listRow(draftRowIndex, kanaIndexes),
        ...listRow(
          markedWords.findIndex(({ word }) => word === draft),
          kanaIndexes,
        ),
      ];
    case "full":
    case "unknown":
    case "dictionary-unavailable":
      return listRow(draftRowIndex, kanaIndexes);
  }
}

export function liftRejectedFlaps(
  rows: readonly (HTMLElement | null)[],
  flaps: readonly RejectedFlap[],
  reason: KotobaAteRejectionReason,
): void {
  const [keyframes, durationMs] =
    reason === "incomplete"
      ? [emptyFlapKeyframes, REJECTION_EMPTY_LIFT_MS]
      : [letteredFlapKeyframes, REJECTION_LIFT_MS];
  for (const { rowIndex, kanaIndex } of flaps) {
    playRejectionShake(rows[rowIndex]?.children[kanaIndex], keyframes, {
      durationMs,
      easing: MOTION_EASING.standard,
    });
  }
}
