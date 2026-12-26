import type { CSSProperties } from "react";

import type {
  ReflectionEntry,
  ReflectionSide,
} from "@/games/reflection/puzzle/laser";
import {
  getReflectionBoardOrigin,
  getReflectionFigureExtent,
} from "@/games/reflection/ui/board/board-geometry";

const CLUE_BAND_UNITS = getReflectionBoardOrigin().x;

/** Tailwindが動的なクラス名を検出できないため、値はリテラルで書く。 */
export const reflectionFigureUnitClassName =
  "[--reflection-figure-unit:min(calc((100vw-32px)/7),calc(max(100svh-24rem,70vw)/7),56px)] lg:[--reflection-figure-unit:48px] [--how-to-play-unit:var(--reflection-figure-unit)]";

export const reflectionGoalUnitMaxClassName =
  "[--reflection-goal-unit-max:56px] lg:[--reflection-goal-unit-max:48px]";

export function getReflectionFigureSide(size: number): string {
  return `calc(var(--reflection-figure-unit) * ${getReflectionFigureExtent(size)})`;
}

/** 上下の余分な帯を詰め、左右は格子の中心を言葉や対の例とそろえるため対称に残す。 */
export function getReflectionFigureFrame(
  size: number,
  visibleEntries: readonly ReflectionEntry[] | undefined,
): { frame: CSSProperties; board: CSSProperties } {
  function hasBand(sides: readonly ReflectionSide[]): boolean {
    return (
      visibleEntries === undefined ||
      visibleEntries.some((entry) => sides.includes(entry.side))
    );
  }
  const horizontal = hasBand(["left", "right"]) ? 0 : CLUE_BAND_UNITS;
  const top = hasBand(["top"]) ? 0 : CLUE_BAND_UNITS;
  const bottom = hasBand(["bottom"]) ? 0 : CLUE_BAND_UNITS;
  const extent = getReflectionFigureExtent(size);
  const unit = "var(--reflection-figure-unit)";
  return {
    frame: {
      width: `calc(${unit} * ${extent - horizontal * 2})`,
      height: `calc(${unit} * ${extent - top - bottom})`,
    },
    board: {
      left: `calc(${unit} * ${-horizontal})`,
      top: `calc(${unit} * ${-top})`,
      width: `calc(${unit} * ${extent})`,
      height: `calc(${unit} * ${extent})`,
    },
  };
}
