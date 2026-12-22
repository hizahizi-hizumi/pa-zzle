import { type RefObject, useLayoutEffect, useRef } from "react";

import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import {
  CLOSED_ISLAND_ATTRIBUTE,
  MOSS_STEP_ATTRIBUTE,
} from "@/games/nurikabe/ui/board/NurikabeBoard/garden-attributes";
import {
  CELL_ATTRIBUTE,
  ISLAND_MARK_ATTRIBUTE,
  RAKE_COVER_ATTRIBUTE,
} from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeCell";
import {
  findRakeHeading,
  type RakeHeading,
} from "@/games/nurikabe/ui/board/NurikabeBoard/rake-heading";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const RAKE_DURATION_MS = 200;
const RAKE_EASING = "cubic-bezier(0.3, 0.2, 0.2, 1)";
const SPROUT_DURATION_MS = 160;
const KERB_DURATION_MS = 160;
const MOSS_DURATION_MS = 260;
const MOSS_STAGGER_MS = 55;

/** 筋を引き終えた側から覆いを切り取る。押した瞬間に手応えが見えるよう、少し引いた所から始める。値は `inset()` の上・右・下・左。 */
const rakeInsets = {
  right: ["0 0 0 25%", "0 0 0 100%"],
  left: ["0 25% 0 0", "0 100% 0 0"],
  down: ["25% 0 0 0", "100% 0 0 0"],
  up: ["0 0 25% 0", "0 0 100% 0"],
} as const satisfies Record<RakeHeading, readonly [string, string]>;

function animateRaking(cover: Element | null, heading: RakeHeading) {
  return cover?.animate?.(
    rakeInsets[heading].map((inset) => ({
      opacity: 1,
      clipPath: `inset(${inset})`,
    })),
    { duration: RAKE_DURATION_MS, easing: RAKE_EASING },
  );
}

function animateSprouting(mark: Element | null) {
  return mark?.animate?.(
    [{ transform: "scale(0.3)" }, { transform: "scale(1)" }],
    {
      duration: SPROUT_DURATION_MS,
      easing: MOTION_EASING.celebrate,
    },
  );
}

function animateMossGrowing(island: Element | null) {
  if (island === null) {
    return [];
  }
  const kerbAnimation = island.animate?.([{ opacity: 0 }, { opacity: 1 }], {
    duration: KERB_DURATION_MS,
    easing: MOTION_EASING.enter,
  });
  const mossAnimations = Array.from(
    island.querySelectorAll(`[${MOSS_STEP_ATTRIBUTE}]`),
    (moss) =>
      moss.animate?.(
        [
          { transform: "scale(0)", opacity: 0 },
          { transform: "scale(1)", opacity: 1 },
        ],
        {
          duration: MOSS_DURATION_MS,
          delay:
            Number(moss.getAttribute(MOSS_STEP_ATTRIBUTE)) * MOSS_STAGGER_MS,
          easing: MOTION_EASING.celebrate,
          fill: "backwards",
        },
      ),
  );
  return [kerbAnimation, ...mossAnimations];
}

/** なぞり始めのマスか、直前に変えたマスから、縦横に数えて近い順。まっすぐ進むなぞりでは、進んだ順になる。 */
function sortByDistance(
  width: number,
  fromCell: number,
  cellIndices: readonly number[],
): number[] {
  const from = getNurikabeCellPosition(width, fromCell);

  function getDistance(cellIndex: number): number {
    const { row, column } = getNurikabeCellPosition(width, cellIndex);
    return Math.abs(row - from.row) + Math.abs(column - from.column);
  }
  return cellIndices.toSorted((a, b) => getDistance(a) - getDistance(b));
}

/** 変わったマスだけを動かす。完成した盤面は完成の演出に任せ、途中の動きも止める。 */
export function useGardenMotion(
  containerRef: RefObject<HTMLElement | null>,
  width: number,
  cells: readonly NurikabeCellView[],
  solved: boolean,
): { noteStrokeStart: (cellIndex: number) => void } {
  const previousRef = useRef({ cells, lastChangedCell: 0 });
  const animationsRef = useRef<Animation[]>([]);

  useLayoutEffect(() => {
    const { cells: before, lastChangedCell } = previousRef.current;
    if (before === cells) {
      return;
    }
    const changedCells = sortByDistance(
      width,
      lastChangedCell,
      cells.flatMap((view, cellIndex) =>
        view.cell === before[cellIndex]?.cell ? [] : [cellIndex],
      ),
    );
    previousRef.current = {
      cells,
      lastChangedCell: changedCells.at(-1) ?? lastChangedCell,
    };
    if (solved) {
      for (const animation of animationsRef.current) {
        animation.cancel();
      }
      animationsRef.current = [];
      return;
    }
    const container = containerRef.current;
    if (container === null || prefersReducedMotion()) {
      return;
    }

    const changeAnimations = changedCells.map((cellIndex, index) => {
      const cellSelector = `[${CELL_ATTRIBUTE}="${cellIndex}"]`;
      switch (cells[cellIndex]?.cell) {
        case "sea":
          return animateRaking(
            container.querySelector(
              `${cellSelector} [${RAKE_COVER_ATTRIBUTE}]`,
            ),
            findRakeHeading(
              width,
              changedCells[index - 1] ?? lastChangedCell,
              cellIndex,
            ),
          );
        case "island":
          return animateSprouting(
            container.querySelector(
              `${cellSelector} [${ISLAND_MARK_ATTRIBUTE}]`,
            ),
          );
        default:
          return undefined;
      }
    });
    const mossAnimations = cells.flatMap((view, cellIndex) =>
      view.settled && !before[cellIndex]?.settled
        ? animateMossGrowing(
            container.querySelector(
              `[${CLOSED_ISLAND_ATTRIBUTE}="${cellIndex}"]`,
            ),
          )
        : [],
    );
    animationsRef.current = [
      ...animationsRef.current.filter(
        ({ playState }) => playState === "running",
      ),
      ...[...changeAnimations, ...mossAnimations].filter(
        (animation) => animation !== undefined,
      ),
    ];
  }, [containerRef, width, cells, solved]);

  return {
    // 塗ってある海からなぞり始めると盤面が変わらないので、引く向きの起点を別に受け取る。
    noteStrokeStart(cellIndex) {
      previousRef.current = {
        ...previousRef.current,
        lastChangedCell: cellIndex,
      };
    },
  };
}
