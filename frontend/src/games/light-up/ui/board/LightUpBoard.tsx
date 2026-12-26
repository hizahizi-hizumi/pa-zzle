import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
import { useTouchTap } from "@/components/touch-tap";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import type { LightUpOperation } from "@/games/light-up/play/use-light-up-play";
import {
  getLightUpCellPosition,
  type LightUpPlacement,
} from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { blueprintColorStyle } from "@/games/light-up/ui/blueprint-colors";
import { getLightUpBoardProportions } from "@/games/light-up/ui/board/board-proportions";
import {
  type CellSightBands,
  listCameraSightCells,
  listSightBands,
  SIGHT_STEP_MS,
  sightClipKeyframes,
} from "@/games/light-up/ui/board/camera-sight";
import { listLightUpClearSteps } from "@/games/light-up/ui/board/clear/clear-steps";
import {
  type LightUpArrowKeyMove,
  lightUpArrowKeys,
  lightUpPlacementKeys,
} from "@/games/light-up/ui/board/keyboard-input";
import { LightUpCell } from "@/games/light-up/ui/board/LightUpBoard/LightUpCell";
import { LightUpFloorPlan } from "@/games/light-up/ui/board/LightUpBoard/LightUpFloorPlan";
import { lightUpGroundDesign } from "@/games/light-up/ui/light-up-ground-design";
import { prefersReducedMotion } from "@/lib/motion";

type LightUpBoardProps = {
  size: number;
  cells: readonly LightUpCellView[];
  operation?: LightUpOperation | null;
  interactionDisabled: boolean;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** チュートリアルの覆いを、盤面の範囲に掛ける。 */
  spotlightArea?: boolean;
  completed?: boolean;
  onCycleCell: (cellIndex: number, direction: LightUpCycleDirection) => void;
  onPlaceCell: (cellIndex: number, placement: LightUpPlacement) => void;
};

const placementByInputKey: ReadonlyMap<string, LightUpPlacement> = new Map(
  lightUpPlacementKeys.map(({ key, placement }) => [key, placement]),
);

const offsetByArrowKey: ReadonlyMap<string, LightUpArrowKeyMove> = new Map(
  lightUpArrowKeys.map((move) => [move.key, move]),
);

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

const cameraPlacedKeyframes: Keyframe[] = [
  { transform: "scale(1.35)", opacity: 0.4 },
  { transform: "scale(1)", opacity: 1 },
];
const CAMERA_PLACED_DURATION_MS = 120;
const CAMERA_PLACED_EASING = "ease-out";

const noSights: CellSightBands = { horizontal: null, vertical: null };

export function LightUpBoard({
  size,
  cells,
  operation = null,
  interactionDisabled,
  cellOverlays,
  spotlightArea = false,
  completed = false,
  onCycleCell,
  onPlaceCell,
}: LightUpBoardProps) {
  const [focusableCellIndex, setFocusableCellIndex] = useState(0);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const { getTapHandlers } = useTouchTap();
  const clearSteps = listLightUpClearSteps(size, cells);
  const sights = listSightBands(size, cells);
  const proportions = getLightUpBoardProportions(size);
  const cellsBeforeRef = useRef(cells);
  // 動きを流し終えた操作。読み込み直した直後に復元した操作と、操作の無い描き直しでは流さない。
  const animatedOperationIdRef = useRef(operation?.id ?? null);

  // 映った床は待たずに出し、新しく映った床と視界の帯だけを、カメラから遠いマスほど遅らせて広げる。
  useLayoutEffect(() => {
    const cellsBefore = cellsBeforeRef.current;
    cellsBeforeRef.current = cells;
    if (!operation || animatedOperationIdRef.current === operation.id) {
      return;
    }
    animatedOperationIdRef.current = operation.id;
    if (operation.type !== "bulb-lit" || prefersReducedMotion()) {
      return;
    }
    cellElementRefs.current
      .get(operation.cellIndex)
      ?.querySelector("[data-bulb]")
      ?.animate?.(cameraPlacedKeyframes, {
        duration: CAMERA_PLACED_DURATION_MS,
        easing: CAMERA_PLACED_EASING,
      });
    const sightsBefore = listSightBands(size, cellsBefore);
    for (const { cellIndex, axis, direction, distance } of listCameraSightCells(
      size,
      cells,
      operation.cellIndex,
    )) {
      const cellElement = cellElementRefs.current.get(cellIndex);
      const extended = [
        cellsBefore[cellIndex]?.lit ? null : "[data-lit-layer]",
        sightsBefore[cellIndex]?.[axis] ? null : `[data-sight="${axis}"]`,
      ];
      for (const selector of extended) {
        if (selector !== null) {
          cellElement
            ?.querySelector(selector)
            ?.animate?.(sightClipKeyframes[direction], {
              duration: SIGHT_STEP_MS,
              delay: (distance - 1) * SIGHT_STEP_MS,
              fill: "backwards",
            });
        }
      }
    }
  }, [operation, cells, size]);

  const handleCellElementChange = useCallback(
    (cellIndex: number, element: HTMLButtonElement | null) => {
      if (element) {
        cellElementRefs.current.set(cellIndex, element);
      } else {
        cellElementRefs.current.delete(cellIndex);
      }
    },
    [],
  );

  const cycleBackward = useCallback(
    (cellIndex: number) => onCycleCell(cellIndex, "backward"),
    [onCycleCell],
  );

  function moveFocus(
    cellIndex: number,
    rowOffset: number,
    columnOffset: number,
  ): void {
    const { row, column } = getLightUpCellPosition(size, cellIndex);
    const nextRow = Math.min(size - 1, Math.max(0, row + rowOffset));
    const nextColumn = Math.min(size - 1, Math.max(0, column + columnOffset));
    const nextCellIndex = nextRow * size + nextColumn;
    setFocusableCellIndex(nextCellIndex);
    cellElementRefs.current.get(nextCellIndex)?.focus();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (interactionDisabled || hasModifierKey(event)) {
      return;
    }

    const offset = offsetByArrowKey.get(event.key);
    if (offset) {
      event.preventDefault();
      moveFocus(focusableCellIndex, offset.rowOffset, offset.columnOffset);
      return;
    }

    if (!placementByInputKey.has(event.key)) {
      return;
    }
    event.preventDefault();
    onPlaceCell(focusableCellIndex, placementByInputKey.get(event.key) ?? null);
  }

  return (
    <div
      role="group"
      aria-label={`${LIGHT_UP_DISPLAY_NAME}盤面`}
      data-completed={completed || undefined}
      className="relative grid size-full [container-type:inline-size]"
      style={
        {
          ...blueprintColorStyle,
          ...getTutorialSpotlightAreaColorStyle(
            lightUpGroundDesign.groundColor,
          ),
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          "--light-up-clue-size": `calc(100cqw / ${size} * ${proportions.clueRatio})`,
          "--light-up-camera-size": `${proportions.cameraRatio * 100}%`,
          "--light-up-wall-line-width": `${proportions.wallLineWidth}px`,
          "--light-up-wall-line-inset": `${proportions.wallLineWidth / 2}%`,
          "--light-up-mark-line-width": `${proportions.markLineWidth}px`,
        } as CSSProperties
      }
      onKeyDown={handleKeyDown}
    >
      {cells.map(function renderCell(view, cellIndex) {
        const { row, column } = getLightUpCellPosition(size, cellIndex);
        return (
          <LightUpCell
            key={`${row}:${column}`}
            row={row}
            column={column}
            cellIndex={cellIndex}
            view={view}
            sights={sights[cellIndex] ?? noSights}
            bulbClearStep={clearSteps.bulbSteps[cellIndex] ?? null}
            floorClearStep={clearSteps.floorSteps[cellIndex] ?? null}
            disabled={interactionDisabled}
            focusable={cellIndex === focusableCellIndex}
            overlay={cellOverlays?.get(cellIndex)}
            tapHandlers={getTapHandlers(() =>
              onCycleCell(cellIndex, "forward"),
            )}
            onElementChange={handleCellElementChange}
            onCycleBackward={cycleBackward}
            onFocus={setFocusableCellIndex}
          />
        );
      })}
      <LightUpFloorPlan size={size} cells={cells} />
      {spotlightArea && (
        <span
          aria-hidden="true"
          {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
          className="pointer-events-none absolute"
          // 外周の壁の線は半分が盤面の外へ出るので、線の外側まで覆う。端数を丸めて線が残らないよう、少し余分に広げる。
          style={{
            inset: `calc(-${proportions.wallLineWidth / 2 / size}% - 0.5px)`,
          }}
        />
      )}
    </div>
  );
}
