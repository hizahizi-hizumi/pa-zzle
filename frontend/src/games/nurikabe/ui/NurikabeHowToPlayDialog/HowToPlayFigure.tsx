import type { CSSProperties } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayTraceHint } from "@/components/HowToPlayTraceHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { NurikabeOperation } from "@/games/nurikabe/play/stroke-operation";
import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCycleDirection } from "@/games/nurikabe/puzzle/transitions";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import {
  NurikabeBoard,
  type NurikabeTouchScrollLock,
} from "@/games/nurikabe/ui/board/NurikabeBoard";
import type { NurikabeExampleHint } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/example-board";
import {
  getNurikabeFigureSpan,
  type HowToPlayFigureSize,
  nurikabeFigureCellClassNames,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-size";
import { nurikabeGroundDesign } from "@/games/nurikabe/ui/nurikabe-ground-design";
import { cn } from "@/lib/utils";

export type HowToPlayFigureInput = {
  touchScrollLock: NurikabeTouchScrollLock;
  onStartStroke: (cellIndex: number, direction: NurikabeCycleDirection) => void;
  onExtendStroke: (enteredCellIndices: readonly number[]) => void;
  onEndStroke: () => void;
  onCancelStroke: () => void;
};

type HowToPlayFigureProps = {
  width: number;
  height: number;
  cells: readonly NurikabeCellView[];
  size: HowToPlayFigureSize;
  operation?: NurikabeOperation | null;
  solved?: boolean;
  hint?: NurikabeExampleHint | null;
  pressedCell?: number | null;
  /** 渡さない図は、押せない図にする。 */
  input?: HowToPlayFigureInput;
};

const playSceneAttributes = getPlaySceneAttributes(nurikabeGroundDesign);

const pressGestures = {
  forward: "press",
  backward: "secondary-press",
} as const satisfies Record<NurikabeCycleDirection, string>;

const inertInput: HowToPlayFigureInput = {
  touchScrollLock: "none",
  onStartStroke() {},
  onExtendStroke() {},
  onEndStroke() {},
  onCancelStroke() {},
};

function getCellsBoxStyle(
  width: number,
  firstCell: number,
  cellCount: number,
): CSSProperties {
  const { row, column } = getNurikabeCellPosition(width, firstCell);
  return {
    left: getNurikabeFigureSpan(column),
    top: getNurikabeFigureSpan(row),
    width: getNurikabeFigureSpan(cellCount),
    height: getNurikabeFigureSpan(1),
  };
}

export function HowToPlayFigure({
  width,
  height,
  cells,
  size,
  operation = null,
  solved = false,
  hint = null,
  pressedCell = null,
  input,
}: HowToPlayFigureProps) {
  const {
    touchScrollLock,
    onStartStroke,
    onExtendStroke,
    onEndStroke,
    onCancelStroke,
  } = input ?? inertInput;

  function renderHint(shown: NurikabeExampleHint) {
    if (shown.kind === "trace") {
      const [firstCell = 0] = shown.cells;
      return (
        <span
          data-traced-cells={shown.cells.join(",")}
          className="pointer-events-none absolute"
          style={getCellsBoxStyle(width, firstCell, shown.cells.length)}
        >
          <HowToPlayTraceHint
            ground={
              shown.cells.some((cell) => cells[cell]?.cell === "sea")
                ? "mixed"
                : "light"
            }
          />
        </span>
      );
    }
    const view = cells[shown.cell];
    return (
      <span
        data-hinted-cell={shown.cell}
        className="pointer-events-none absolute"
        style={getCellsBoxStyle(width, shown.cell, 1)}
      >
        <HowToPlayPressHint
          ground="light"
          frame="inside"
          outline="slightly-rounded"
          pointer={
            view?.cell === "island" ? "inside-corner" : "fingertip-on-center"
          }
          gesture={pressGestures[shown.direction]}
        />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "relative block shrink-0",
        nurikabeFigureCellClassNames[size],
      )}
      {...playSceneAttributes}
      style={{
        ...playSceneAttributes.style,
        width: getNurikabeFigureSpan(width),
        height: getNurikabeFigureSpan(height),
      }}
      inert={input === undefined}
    >
      <NurikabeBoard
        width={width}
        height={height}
        cells={cells}
        operation={operation}
        solved={solved}
        interactionDisabled={input === undefined}
        touchScrollLock={touchScrollLock}
        onStartStroke={onStartStroke}
        onExtendStroke={onExtendStroke}
        onEndStroke={onEndStroke}
        onCancelStroke={onCancelStroke}
      />
      {hint === null ? null : renderHint(hint)}
      {pressedCell === null ? null : (
        <span
          data-pressed-cell={pressedCell}
          className="absolute"
          style={getCellsBoxStyle(width, pressedCell, 1)}
        >
          <span className="absolute inset-[-3px] rounded-sm border-(length:--border-width-strong) border-muted-foreground" />
        </span>
      )}
    </span>
  );
}
