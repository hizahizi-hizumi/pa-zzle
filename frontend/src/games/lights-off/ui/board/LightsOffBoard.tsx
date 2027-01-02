import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import { playPartStyles } from "@/components/play-part-styles";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { useOverlappingTouchTap } from "@/components/touch-tap";
import { getBoardLineUnit } from "@/games/board-line-unit";
import { LIGHTS_OFF_DISPLAY_NAME } from "@/games/lights-off/display-name";
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import { lightsOffBoardSizes } from "@/games/lights-off/problem/problem";
import {
  createEmptyLightsOffCellFlags,
  getLightsOffCellPosition,
  isLightsOffHole,
  type LightsOffBoard as LightsOffBoardShape,
  type LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";
import { listLightsOffAffectedCells } from "@/games/lights-off/puzzle/rules";
import {
  findNextLightsOffCell,
  lightsOffArrowKeys,
} from "@/games/lights-off/ui/board/keyboard-input";
import { LightsOffCell } from "@/games/lights-off/ui/board/LightsOffBoard/LightsOffCell";
import { animateLightSpread } from "@/games/lights-off/ui/board/light-spread";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type LightsOffBoardProps = {
  board: LightsOffBoardShape;
  lights: LightsOffCellFlags;
  interactionDisabled: boolean;
  operation?: LightsOffOperation | null;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** チュートリアルの覆いを盤に掛けるか。覆いから抜くマスは `cellOverlays` で渡す。 */
  spotlighting?: boolean;
  onPressCell: (cellIndex: number) => void;
};

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

/** 隣り合うマスの間の線。マスの一辺を1とする。 */
function createGridPath(board: LightsOffBoardShape): string {
  return createEmptyLightsOffCellFlags(board)
    .flatMap((_, cellIndex) => {
      const { row, column } = getLightsOffCellPosition(board.size, cellIndex);
      const affectedCells = listLightsOffAffectedCells(board, cellIndex);
      return [
        affectedCells.includes(cellIndex + 1) ? `M${column + 1} ${row}v1` : "",
        affectedCells.includes(cellIndex + board.size)
          ? `M${column} ${row + 1}h1`
          : "",
      ];
    })
    .join("");
}

/** 穴の並びを、つながった穴どうしの境目が出ない1つの図形にする。 */
function createHolePath({
  size,
  holeCellIndices,
}: LightsOffBoardShape): string {
  return holeCellIndices
    .map((cellIndex) => {
      const { row, column } = getLightsOffCellPosition(size, cellIndex);
      return `M${column} ${row}h1v1h-1z`;
    })
    .join("");
}

export function LightsOffBoard({
  board,
  lights,
  interactionDisabled,
  operation = null,
  cellOverlays,
  spotlighting = false,
  onPressCell,
}: LightsOffBoardProps) {
  const { size } = board;
  const holeFilterId = `lights-off-hole-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // 描いている間に `board` の穴の並びは替わらないので、始めの盤からだけ決める。
  const [focusableCellIndex, setFocusableCellIndex] = useState(() =>
    lights.findIndex((_, cellIndex) => !isLightsOffHole(board, cellIndex)),
  );
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const { getTapHandlers } = useOverlappingTouchTap();
  // 動きを流し終えた操作。読み込み直した直後に復元した操作と、操作の無い描き直しでは流さない。
  const animatedOperationIdRef = useRef(operation?.id ?? null);
  const lightAnimationsRef = useRef(new Map<number, Animation>());

  useLayoutEffect(() => {
    if (!operation || animatedOperationIdRef.current === operation.id) {
      return;
    }
    animatedOperationIdRef.current = operation.id;
    if (prefersReducedMotion()) {
      return;
    }
    const pressed = getLightsOffCellPosition(size, operation.cellIndex);
    for (const cellIndex of listLightsOffAffectedCells(
      board,
      operation.cellIndex,
    )) {
      const lightLayer = cellElementRefs.current
        .get(cellIndex)
        ?.querySelector("[data-light]");
      // 続けて押したときに前の動きが残ると、前の明るさが後から見える。
      lightAnimationsRef.current.get(cellIndex)?.cancel();
      const animation = lightLayer
        ? animateLightSpread(
            lightLayer,
            getLightsOffCellPosition(size, cellIndex),
            pressed,
            lights[cellIndex] === true,
          )
        : null;
      if (animation) {
        lightAnimationsRef.current.set(cellIndex, animation);
      }
    }
  }, [board, size, lights, operation]);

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

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (interactionDisabled || hasModifierKey(event)) {
      return;
    }
    // 押し続けた Enter は click を繰り返し起こし、同じマスを押しては戻す。
    if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
      return;
    }
    const move = lightsOffArrowKeys.find(({ key }) => key === event.key);
    if (move === undefined) {
      return;
    }
    event.preventDefault();
    const nextCellIndex = findNextLightsOffCell(
      board,
      focusableCellIndex,
      move,
    );
    setFocusableCellIndex(nextCellIndex);
    cellElementRefs.current.get(nextCellIndex)?.focus();
  }

  return (
    <div
      {...(spotlighting && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      role="group"
      aria-label={`${LIGHTS_OFF_DISPLAY_NAME}盤面`}
      className="relative grid aspect-square w-full"
      style={{
        gridTemplate: `repeat(${size}, minmax(0, 1fr)) / repeat(${size}, minmax(0, 1fr))`,
      }}
      onKeyDown={handleKeyDown}
    >
      {lights.map(function renderCell(lit, cellIndex) {
        const position = getLightsOffCellPosition(size, cellIndex);
        const key = `${position.row}:${position.column}`;
        return isLightsOffHole(board, cellIndex) ? (
          <span key={key} aria-hidden="true" />
        ) : (
          <LightsOffCell
            key={key}
            cellIndex={cellIndex}
            position={position}
            lit={lit}
            disabled={interactionDisabled}
            focusable={cellIndex === focusableCellIndex}
            overlay={cellOverlays?.get(cellIndex)}
            tapHandlers={getTapHandlers(() => onPressCell(cellIndex))}
            onElementChange={handleCellElementChange}
            onFocus={setFocusableCellIndex}
          />
        );
      })}
      <svg
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 size-full",
          playPartStyles.boardEdge,
        )}
      >
        {board.holeCellIndices.length > 0 && (
          <>
            <PlayRecessFilter
              id={holeFilterId}
              depth="deep"
              unitsPerPixel={getBoardLineUnit({
                columnCount: size,
                minimumColumnCount: lightsOffBoardSizes[0],
              })}
            />
            <path
              d={createHolePath(board)}
              filter={`url(#${holeFilterId})`}
              className="fill-play-recess"
            />
          </>
        )}
        <path d={createGridPath(board)} className={playPartStyles.rule} />
      </svg>
    </div>
  );
}
