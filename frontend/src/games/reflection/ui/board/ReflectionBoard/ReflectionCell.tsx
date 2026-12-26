import { type CSSProperties, useCallback, useState } from "react";

import type { TapHandlers } from "@/components/touch-tap";
import {
  getReflectionCellPosition,
  type ReflectionCell as ReflectionCellState,
} from "@/games/reflection/puzzle/board";
import {
  type ReflectionSide,
  reflectionSides,
} from "@/games/reflection/puzzle/laser";
import { getReflectionFrameWidth } from "@/games/reflection/ui/board/board-geometry";
import type { ReflectionCue } from "@/games/reflection/ui/board/cue";
import { ReflectionCueLayer } from "@/games/reflection/ui/board/ReflectionCueLayer";
import { ReflectionPieceIcon } from "@/games/reflection/ui/board/ReflectionPieceIcon";
import { reflectionPieceLabels } from "@/games/reflection/ui/piece-label";

type ReflectionCellProps = {
  size: number;
  cellIndex: number;
  cell: ReflectionCellState;
  selected: boolean;
  disabled: boolean;
  focusable: boolean;
  onElementChange: (key: string, element: HTMLButtonElement | null) => void;
  selectHandlers: TapHandlers;
  onFocus: (key: string) => void;
  focusKey: string;
  cues?: readonly ReflectionCue[];
  initialPieceStill?: boolean;
};

/** 盤面の端のマスでは、枠の口にある光路の端まで浮かび上がらせる。 */
function getSpotlightInsets(
  size: number,
  row: number,
  column: number,
): CSSProperties {
  const touching = {
    top: row === 0,
    right: column === size - 1,
    bottom: row === size - 1,
    left: column === 0,
  } as const satisfies Record<ReflectionSide, boolean>;
  const inset = `${-getReflectionFrameWidth(size) * 100}%`;
  return Object.fromEntries(
    reflectionSides
      .filter((side) => touching[side])
      .map((side) => [side, inset]),
  );
}

export function ReflectionCell({
  size,
  cellIndex,
  cell,
  selected,
  disabled,
  focusable,
  onElementChange,
  selectHandlers,
  onFocus,
  focusKey,
  cues = [],
  initialPieceStill = false,
}: ReflectionCellProps) {
  const { row, column } = getReflectionCellPosition(size, cellIndex);
  const [initialCell] = useState(cell);
  const [cellChanged, setCellChanged] = useState(false);
  if (!cellChanged && cell !== initialCell) {
    setCellChanged(true);
  }
  const content = cell === null ? "空き" : reflectionPieceLabels[cell];
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(focusKey, element),
    [focusKey, onElementChange],
  );

  return (
    // 光路をマスの下に描くため、マスは地も罫線も持たない。どちらも盤面が光路より下の層に描く。
    <button
      ref={buttonRef}
      type="button"
      aria-label={`${row + 1}行${column + 1}列 ${content}`}
      aria-pressed={selected}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onPointerUp={selectHandlers.onPointerUp}
      onClick={selectHandlers.onClick}
      onFocus={() => onFocus(focusKey)}
      className="relative flex min-h-0 min-w-0 touch-manipulation select-none items-center justify-center outline-none transition-colors duration-(--duration-fast) focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-play-given disabled:cursor-default enabled:hover:bg-play-own/10 enabled:active:bg-play-own/20"
    >
      <ReflectionCueLayer
        cues={cues}
        place="cell"
        cell={cell}
        spotlightInsets={getSpotlightInsets(size, row, column)}
      />
      {cell !== null ? (
        <ReflectionPieceIcon
          key={cell}
          piece={cell}
          place={{ type: "cell", boardSize: size }}
          appearing={!initialPieceStill || cellChanged}
        />
      ) : null}
    </button>
  );
}
