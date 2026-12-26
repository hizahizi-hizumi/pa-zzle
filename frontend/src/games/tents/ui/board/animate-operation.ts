import type { TentsOperation } from "@/games/tents/play/use-tents-play";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type CellMotion = {
  selector: string;
  keyframes: Keyframe[];
  durationMs: number;
  easing?: string;
};

/** 幕を広げ終える時刻。張る音の低い音をここに合わせる（`scripts/assets/tents_sounds.ts`）。 */
const CLOTH_SPREAD_MS = 165;

/** 幕を左右へ引き広げる。 */
const pitchMotion: CellMotion = {
  selector: "[data-pitched] [data-tent-cloth]",
  keyframes: [
    { transform: "scaleX(0.3)" },
    { transform: "scaleX(1.08)", offset: 0.75 },
    { transform: "scaleX(1)" },
  ],
  durationMs: CLOTH_SPREAD_MS,
  easing: "linear",
};

/** 幕が、その場に低くたたまれる。 */
const foldMotion: CellMotion = {
  selector: "[data-folded]",
  keyframes: [
    { opacity: 1, transform: "scale(1, 1)" },
    { opacity: 1, transform: "scale(1.06, 0.3)", offset: 0.7 },
    { opacity: 0, transform: "scale(0.9, 0.12)" },
  ],
  durationMs: 150,
};

const markMotion: CellMotion = {
  selector: "[data-marked]",
  keyframes: [{ transform: "scale(0.3)" }, { transform: "scale(1)" }],
  durationMs: 150,
};

const motionsByType: Record<TentsOperation["type"], readonly CellMotion[]> = {
  "tent-pitched": [pitchMotion],
  "grass-grown": [foldMotion, markMotion],
  emptied: [foldMotion],
};

const TREE_ANSWER_MS = 260;

/** 押しても何も置けない木が、枝を揺らして、木だと返す。 */
const treeRustleMotion: CellMotion = {
  selector: "[data-tree-standing]",
  keyframes: [0, -5, 4, -2, 0].map((degrees) => ({
    transform: `rotate(${degrees}deg)`,
  })),
  durationMs: TREE_ANSWER_MS,
};

/** 動きを減らす設定では、揺らす代わりに、押したマスの色で返す。 */
const treePressMark: CellMotion = {
  selector: "[data-press-mark]",
  keyframes: [{ opacity: 1 }, { opacity: 1 }],
  durationMs: TREE_ANSWER_MS,
};

function animateCell(
  cellElement: Element | undefined,
  { selector, keyframes, durationMs, easing = MOTION_EASING.enter }: CellMotion,
): void {
  for (const element of cellElement?.querySelectorAll(selector) ?? []) {
    element.animate?.(keyframes, {
      duration: durationMs,
      easing,
    });
  }
}

export function animateOperation(
  operation: TentsOperation,
  findCellElement: (cellIndex: number) => Element | undefined,
): void {
  if (prefersReducedMotion()) {
    return;
  }
  for (const cellIndex of operation.cellIndices) {
    for (const motion of motionsByType[operation.type]) {
      animateCell(findCellElement(cellIndex), motion);
    }
  }
}

export function animateTreePress(cellElement: Element | undefined): void {
  animateCell(
    cellElement,
    prefersReducedMotion() ? treePressMark : treeRustleMotion,
  );
}
