import { useCallback, useState } from "react";

import type { TapHandlers } from "@/components/touch-tap";
import {
  getReflectionCellPosition,
  type ReflectionCell as ReflectionCellState,
} from "@/games/reflection/puzzle/board";
import {
  type ReflectionSide,
  reflectionSides,
} from "@/games/reflection/puzzle/laser";
import type { ReflectionCue } from "@/games/reflection/ui/board/cue";
import { ReflectionCueLayer } from "@/games/reflection/ui/board/ReflectionCueLayer";
import { ReflectionPieceIcon } from "@/games/reflection/ui/board/ReflectionPieceIcon";
import { reflectionPieceLabels } from "@/games/reflection/ui/piece-label";
import { reflectionPieceToneClassNames } from "@/games/reflection/ui/reflection-tone";

const SELECTION_CORNERS =
  "linear-gradient(currentColor,currentColor) top left/28% 2px no-repeat,linear-gradient(currentColor,currentColor) top left/2px 28% no-repeat,linear-gradient(currentColor,currentColor) top right/28% 2px no-repeat,linear-gradient(currentColor,currentColor) top right/2px 28% no-repeat,linear-gradient(currentColor,currentColor) bottom left/28% 2px no-repeat,linear-gradient(currentColor,currentColor) bottom left/2px 28% no-repeat,linear-gradient(currentColor,currentColor) bottom right/28% 2px no-repeat,linear-gradient(currentColor,currentColor) bottom right/2px 28% no-repeat";

import { cn } from "@/lib/utils";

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

function listBoardEdges(
  size: number,
  row: number,
  column: number,
): ReflectionSide[] {
  const touching = {
    top: row === 0,
    right: column === size - 1,
    bottom: row === size - 1,
    left: column === 0,
  } as const satisfies Record<ReflectionSide, boolean>;
  return reflectionSides.filter((side) => touching[side]);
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
      className="relative flex min-h-0 min-w-0 touch-manipulation select-none items-center justify-center text-foreground outline-none transition-colors duration-(--duration-fast) focus-visible:z-10 focus-visible:bg-accent/70 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-foreground/70 disabled:cursor-default enabled:hover:bg-accent/50 enabled:active:bg-accent"
    >
      <ReflectionCueLayer
        cues={cues}
        place="cell"
        cell={cell}
        boardEdges={listBoardEdges(size, row, column)}
      />
      {selected && cell !== null ? (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-[10%]",
            reflectionPieceToneClassNames[cell],
          )}
          data-selection-mark=""
          style={{ background: SELECTION_CORNERS }}
        />
      ) : null}
      {cell !== null ? (
        <ReflectionPieceIcon
          key={cell}
          piece={cell}
          size="cell"
          appearing={!initialPieceStill || cellChanged}
        />
      ) : null}
    </button>
  );
}
