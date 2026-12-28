import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useRef,
  useState,
} from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { useOverlappingTouchTap } from "@/components/touch-tap";
import { LIGHTS_OFF_DISPLAY_NAME } from "@/games/lights-off/display-name";
import {
  getLightsOffCellPosition,
  isLightsOffHole,
  type LightsOffBoard as LightsOffBoardShape,
  type LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";
import {
  findNextLightsOffCell,
  lightsOffArrowKeys,
} from "@/games/lights-off/ui/board/keyboard-input";
import { LightsOffCell } from "@/games/lights-off/ui/board/LightsOffBoard/LightsOffCell";
import { LightsOffGridLines } from "@/games/lights-off/ui/board/LightsOffBoard/LightsOffGridLines";

type LightsOffBoardProps = {
  board: LightsOffBoardShape;
  lights: LightsOffCellFlags;
  presses: LightsOffCellFlags;
  interactionDisabled: boolean;
  /** 完成した盤で、最後に押したマス。完成演出はここから広がる。 */
  clearOriginCellIndex?: number | null;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** チュートリアルの覆いを、盤面の範囲に掛ける。 */
  spotlightArea?: boolean;
  onPressCell: (cellIndex: number) => void;
};

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

function getDistance(size: number, from: number, to: number): number {
  const start = getLightsOffCellPosition(size, from);
  const end = getLightsOffCellPosition(size, to);
  return Math.abs(start.row - end.row) + Math.abs(start.column - end.column);
}

export function LightsOffBoard({
  board,
  lights,
  presses,
  interactionDisabled,
  clearOriginCellIndex = null,
  cellOverlays,
  spotlightArea = false,
  onPressCell,
}: LightsOffBoardProps) {
  const { size } = board;
  const [focusableCellIndex, setFocusableCellIndex] = useState(() =>
    lights.findIndex((_, cellIndex) => !isLightsOffHole(board, cellIndex)),
  );
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const { getTapHandlers } = useOverlappingTouchTap();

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
      role="group"
      aria-label={`${LIGHTS_OFF_DISPLAY_NAME}盤面`}
      className="relative grid size-full"
      style={{
        gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
      }}
      onKeyDown={handleKeyDown}
    >
      {lights.map(function renderCell(lit, cellIndex) {
        const position = getLightsOffCellPosition(size, cellIndex);
        const key = `${position.row}:${position.column}`;
        return isLightsOffHole(board, cellIndex) ? (
          <span
            key={key}
            aria-hidden="true"
            data-hole=""
            className={playPartStyles.hollow}
          />
        ) : (
          <LightsOffCell
            key={key}
            cellIndex={cellIndex}
            position={position}
            lit={lit}
            marked={presses[cellIndex] === true}
            clearDistance={
              clearOriginCellIndex === null
                ? null
                : getDistance(size, clearOriginCellIndex, cellIndex)
            }
            disabled={interactionDisabled}
            focusable={cellIndex === focusableCellIndex}
            overlay={cellOverlays?.get(cellIndex)}
            tapHandlers={getTapHandlers(() => onPressCell(cellIndex))}
            onElementChange={handleCellElementChange}
            onFocus={setFocusableCellIndex}
          />
        );
      })}
      <LightsOffGridLines size={size} />
      {spotlightArea && (
        <span
          aria-hidden="true"
          {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
          // 盤の外枠の線は半分が盤面の外へ出るので、線の外側まで覆う。
          className="pointer-events-none absolute -inset-px"
        />
      )}
    </div>
  );
}
