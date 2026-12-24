import type { TentsOperation } from "@/games/tents/play/use-tents-play";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type CellMotion = {
  selector: string;
  keyframes: Keyframe[];
  durationMs: number;
  easing?: string;
};

/** ペグが地面に入る時刻。張る音の、ペグの低い音をここに合わせる（`scripts/assets/tents_sounds.ts`）。 */
const PEG_IN_MS = 165;

/** 柱を立て、幕を左右へ引き広げ、最後にペグを打つ。 */
const pitchMotions: readonly CellMotion[] = [
  {
    selector: '[data-pitched] [data-tent-part="poles"]',
    keyframes: [{ transform: "scaleY(0.2)" }, { transform: "scaleY(1)" }],
    durationMs: 70,
  },
  {
    selector: '[data-pitched] [data-tent-part="cloth"]',
    keyframes: [
      { transform: "scaleX(0.06)" },
      { transform: "scaleX(0.06)", offset: 0.2 },
      { transform: "scaleX(1.08)", offset: 0.75 },
      { transform: "scaleX(1)" },
    ],
    durationMs: 190,
    easing: "linear",
  },
  {
    selector: '[data-pitched] [data-tent-part="shadow"]',
    keyframes: [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }],
    durationMs: 190,
  },
  {
    selector: '[data-pitched] [data-tent-part="pegs"]',
    keyframes: [
      { opacity: 0, transform: "translateY(-14px)" },
      { opacity: 1, transform: "translateY(-14px)", offset: 0.7 },
      { opacity: 1, transform: "translateY(0)" },
    ],
    durationMs: PEG_IN_MS,
    easing: "linear",
  },
];

/** 柱から外れた幕が、その場に低くたたまれる。 */
const foldMotion: CellMotion = {
  selector: "[data-folded]",
  keyframes: [
    { opacity: 1, transform: "scale(1, 1)" },
    { opacity: 1, transform: "scale(1.06, 0.3)", offset: 0.7 },
    { opacity: 0, transform: "scale(0.9, 0.12)" },
  ],
  durationMs: 150,
};

/** 野原がマスの中ほどから広がり、草が伸びる。 */
const growMotions: readonly CellMotion[] = [
  {
    selector: '[data-land="meadow"]',
    keyframes: [
      { transform: "scale(0.35)", borderRadius: "50%" },
      { transform: "scale(1)" },
    ],
    durationMs: 150,
  },
  {
    selector: "[data-grown]",
    keyframes: [{ transform: "scale(0.7, 0.1)" }, { transform: "scale(1, 1)" }],
    durationMs: 170,
  },
];

const motionsByType: Record<TentsOperation["type"], readonly CellMotion[]> = {
  "tent-pitched": pitchMotions,
  "grass-grown": [foldMotion, ...growMotions],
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
