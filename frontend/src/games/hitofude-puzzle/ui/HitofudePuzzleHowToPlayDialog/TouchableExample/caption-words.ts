import type { HowToPlayVerdictLabels } from "@/components/HowToPlayVerdict";
import type { HitofudePuzzleExtensionRejection } from "@/games/hitofude-puzzle/puzzle/transitions";

export const blockedLabels: HowToPlayVerdictLabels = {
  allowed: "通れる",
  disallowed: "通れない",
};

export const rejectionNames = {
  "outside-board": "盤面の外",
  "not-adjacent": "離れたマス",
  hole: "穴",
  visited: "通ったマス",
} as const satisfies Record<HitofudePuzzleExtensionRejection, string>;

export const shapeLabels: HowToPlayVerdictLabels = {
  allowed: "完成",
  disallowed: "行き止まり",
};

export const rewoundText = "押したマスまで道が戻った";

export function describeRemainingCells(count: number): string {
  return `${count}マス残る`;
}
