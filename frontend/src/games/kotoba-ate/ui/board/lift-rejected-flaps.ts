import type { KotobaAteRejectionReason } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import type { KotobaAteMarkedWord } from "@/games/kotoba-ate/puzzle/rules";
import { REJECTION_LIFT_MS } from "@/games/kotoba-ate/ui/board/board-timing";
import { MOTION_EASING, playRejectionShake } from "@/lib/motion";

const liftKeyframes: Keyframe[] = [
  { transform: "rotateX(0deg)", filter: "brightness(1)" },
  {
    transform: "translateY(-14%) rotateX(42deg)",
    filter: "brightness(1.4)",
    offset: 0.3,
  },
  {
    transform: "translateY(4%) rotateX(-10deg)",
    filter: "brightness(1.2)",
    offset: 0.65,
  },
  { transform: "rotateX(0deg)", filter: "brightness(1)" },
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
    case "unknown":
    case "dictionary-unavailable":
      return listRow(draftRowIndex, kanaIndexes);
  }
}

export function liftRejectedFlaps(
  rows: readonly (HTMLElement | null)[],
  flaps: readonly RejectedFlap[],
): void {
  for (const { rowIndex, kanaIndex } of flaps) {
    playRejectionShake(rows[rowIndex]?.children[kanaIndex], liftKeyframes, {
      durationMs: REJECTION_LIFT_MS,
      easing: MOTION_EASING.standard,
    });
  }
}
