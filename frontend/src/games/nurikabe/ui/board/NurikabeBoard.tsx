import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
import { NURIKABE_DISPLAY_NAME } from "@/games/nurikabe/display-name";
import type { NurikabeOperation } from "@/games/nurikabe/play/stroke-operation";
import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCycleDirection } from "@/games/nurikabe/puzzle/transitions";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { animateClueRejection } from "@/games/nurikabe/ui/board/animate-clue-rejection";
import type { NurikabeCellCue } from "@/games/nurikabe/ui/board/cell-cue";
import {
  listBloomSteps,
  listSeaWaveSteps,
} from "@/games/nurikabe/ui/board/clear/sea-wave";
import { listClosedIslands } from "@/games/nurikabe/ui/board/NurikabeBoard/closed-islands";
import {
  CELL_ATTRIBUTE,
  CLUE_ATTRIBUTE,
} from "@/games/nurikabe/ui/board/NurikabeBoard/garden-attributes";
import { NurikabeCell } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeCell";
import { NurikabeGarden } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeGarden";
import { useGardenMotion } from "@/games/nurikabe/ui/board/NurikabeBoard/use-garden-motion";
import {
  type BoardPoint,
  findCellAt,
  listEnteredCells,
} from "@/games/nurikabe/ui/board/pointer-cells";
import { nurikabeSceneColorClassName } from "@/games/nurikabe/ui/nurikabe-scene-colors";
import { WallArt } from "@/games/nurikabe/ui/prototype/WallArt";
import { wallColorStyles } from "@/games/nurikabe/ui/prototype/wall-worlds";
import { useWorld } from "@/games/nurikabe/ui/prototype/world";
import { cn } from "@/lib/utils";

export type NurikabeTouchScrollLock = "board" | "none";

type NurikabeBoardProps = {
  width: number;
  height: number;
  cells: readonly NurikabeCellView[];
  operation: NurikabeOperation | null;
  solved: boolean;
  interactionDisabled: boolean;
  touchScrollLock?: NurikabeTouchScrollLock;
  cues?: readonly NurikabeCellCue[];
  spotlitCells?: readonly number[] | null;
  onStartStroke: (cellIndex: number, direction: NurikabeCycleDirection) => void;
  onExtendStroke: (enteredCellIndices: readonly number[]) => void;
  onEndStroke: () => void;
  onCancelStroke: () => void;
};

type PendingTouchPress = { pointerId: number; cell: number };

type PointerStroke = {
  pointerId: number;
  point: BoardPoint;
  currentCell: number;
};

const arrowKeyOffsets: Readonly<Record<string, BoardPoint>> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

function findStrokeDirection(
  event: ReactPointerEvent<HTMLElement>,
): NurikabeCycleDirection | null {
  if (event.pointerType !== "mouse" || event.button === 0) {
    return "forward";
  }
  return event.button === 2 ? "backward" : null;
}

export function NurikabeBoard({
  width,
  height,
  cells,
  operation,
  solved,
  interactionDisabled,
  touchScrollLock = "board",
  cues = [],
  spotlitCells = null,
  onStartStroke,
  onExtendStroke,
  onEndStroke,
  onCancelStroke,
}: NurikabeBoardProps) {
  const world = useWorld();
  const gardenRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const strokeRef = useRef<PointerStroke | null>(null);
  const pendingTouchPressRef = useRef<PendingTouchPress | null>(null);
  const [focusableCell, setFocusableCell] = useState(0);
  const size = { width, height };
  const closedIslands = listClosedIslands(width, height, cells);
  const closedIslandCells = new Set(
    closedIslands.flatMap((island) =>
      island.cells.map(({ cellIndex }) => cellIndex),
    ),
  );
  const seaWaveSteps = solved
    ? listSeaWaveSteps(
        width,
        height,
        cells.map(({ cell }) => cell),
        operation?.type === "painted" ? operation.lastCellIndex : null,
      )
    : [];
  const bloomSteps = listBloomSteps(width, height, seaWaveSteps);

  const { noteStrokeStart } = useGardenMotion(gardenRef, width, cells, solved);
  useLayoutEffect(() => {
    if (operation?.type === "rejected") {
      animateClueRejection(
        boardRef.current?.querySelector(
          `[${CELL_ATTRIBUTE}="${operation.cellIndex}"] [${CLUE_ATTRIBUTE}]`,
        ) ?? null,
      );
    }
  }, [operation]);

  function toBoardPoint(event: ReactPointerEvent<HTMLElement>): BoardPoint {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * width,
      y: ((event.clientY - rect.top) / rect.height) * height,
    };
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const direction = findStrokeDirection(event);
    if (
      interactionDisabled ||
      !event.isPrimary ||
      direction === null ||
      strokeRef.current
    ) {
      return;
    }
    const point = toBoardPoint(event);
    const cell = findCellAt(size, point);
    if (cell === null) {
      return;
    }
    // 指が盤面を押すのか画面を送るのかは離すまで分からないので、離したときに押しとして受ける。
    if (event.pointerType === "touch" && touchScrollLock === "none") {
      pendingTouchPressRef.current = { pointerId: event.pointerId, cell };
      return;
    }
    // 押したマスのボタンへ focus を移さず、マウスの選択やドラッグも始めない。
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    strokeRef.current = {
      pointerId: event.pointerId,
      point,
      currentCell: cell,
    };
    noteStrokeStart(cell);
    onStartStroke(cell, direction);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const stroke = strokeRef.current;
    if (stroke === null || stroke.pointerId !== event.pointerId) {
      return;
    }
    const point = toBoardPoint(event);
    const { enteredCells, cell } = listEnteredCells(
      size,
      stroke.point,
      point,
      stroke.currentCell,
    );
    strokeRef.current = { ...stroke, point, currentCell: cell };
    if (enteredCells.length > 0) {
      onExtendStroke(enteredCells);
    }
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const pending = pendingTouchPressRef.current;
    if (pending?.pointerId === event.pointerId) {
      pendingTouchPressRef.current = null;
      if (findCellAt(size, toBoardPoint(event)) === pending.cell) {
        pressCell(pending.cell);
      }
      return;
    }
    endPointerStroke(event, onEndStroke);
  }

  function handlePointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    pendingTouchPressRef.current = null;
    endPointerStroke(event, onCancelStroke);
  }

  function endPointerStroke(
    event: ReactPointerEvent<HTMLDivElement>,
    notifyEnd: () => void,
  ) {
    if (strokeRef.current?.pointerId !== event.pointerId) {
      return;
    }
    strokeRef.current = null;
    notifyEnd();
  }

  function pressCell(cellIndex: number) {
    noteStrokeStart(cellIndex);
    onStartStroke(cellIndex, "forward");
    onEndStroke();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const offset = arrowKeyOffsets[event.key];
    if (
      interactionDisabled ||
      offset === undefined ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    event.preventDefault();
    const { row, column } = getNurikabeCellPosition(width, focusableCell);
    const nextRow = Math.min(height - 1, Math.max(0, row + offset.y));
    const nextColumn = Math.min(width - 1, Math.max(0, column + offset.x));
    const nextCell = nextRow * width + nextColumn;
    setFocusableCell(nextCell);
    boardRef.current
      ?.querySelector<HTMLButtonElement>(`[${CELL_ATTRIBUTE}="${nextCell}"]`)
      ?.focus();
  }

  return (
    <div
      ref={gardenRef}
      className={cn(
        "relative size-full shadow-[0_0_0_1.5px_var(--nurikabe-frame)] [container-type:inline-size]",
        nurikabeSceneColorClassName,
      )}
      style={world === "now" ? undefined : wallColorStyles[world]}
    >
      {world === "now" ? (
        <NurikabeGarden
          width={width}
          height={height}
          cells={cells}
          closedIslands={closedIslands}
          solved={solved}
        />
      ) : (
        <WallArt
          world={world}
          width={width}
          height={height}
          cells={cells}
          closedIslands={closedIslands}
          solved={solved}
          bloomSteps={bloomSteps}
        />
      )}
      <div
        ref={boardRef}
        role="group"
        aria-label={`${NURIKABE_DISPLAY_NAME}盤面 ${height}行${width}列`}
        className={cn(
          "relative grid size-full select-none [-webkit-touch-callout:none]",
          touchScrollLock === "board" ? "touch-none" : "touch-manipulation",
        )}
        style={{
          gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${height}, minmax(0, 1fr))`,
          fontSize: `calc(100cqw / ${width} * 0.55)`,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handlePointerCancel}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={handleKeyDown}
      >
        {cells.map((view, cellIndex) => {
          const { row, column } = getNurikabeCellPosition(width, cellIndex);
          return (
            <NurikabeCell
              key={`${row}:${column}`}
              width={width}
              cellIndex={cellIndex}
              view={view}
              inClosedIsland={closedIslandCells.has(cellIndex)}
              solved={solved}
              clearWaveStep={seaWaveSteps[cellIndex] ?? null}
              bloomStep={bloomSteps[cellIndex] ?? null}
              disabled={interactionDisabled}
              cue={cues.find((cue) => cue.cellIndex === cellIndex)}
              spotlit={spotlitCells?.includes(cellIndex) ?? false}
              isTabStop={cellIndex === focusableCell}
              onPress={pressCell}
              onFocus={setFocusableCell}
            />
          );
        })}
      </div>
      {spotlitCells === null ? null : (
        <span
          aria-hidden="true"
          {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
          className="pointer-events-none absolute inset-0"
          style={getTutorialSpotlightAreaColorStyle("var(--nurikabe-sand)")}
        />
      )}
    </div>
  );
}
