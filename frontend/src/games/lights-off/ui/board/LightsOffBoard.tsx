import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { useOverlappingTouchTap } from "@/components/touch-tap";
import { LIGHTS_OFF_DISPLAY_NAME } from "@/games/lights-off/display-name";
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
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
import {
  animateLightSpread,
  listLightSpreads,
} from "@/games/lights-off/ui/board/light-spread";
import { windowColorStyle } from "@/games/lights-off/ui/window-colors";
import { prefersReducedMotion } from "@/lib/motion";

type LightsOffBoardProps = {
  board: LightsOffBoardShape;
  lights: LightsOffCellFlags;
  presses: LightsOffCellFlags;
  interactionDisabled: boolean;
  operation?: LightsOffOperation | null;
  completed?: boolean;
  /** キーはマスの番号。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** チュートリアルの覆いを盤に掛けるか。覆いから抜くマスは `cellOverlays` で渡す。 */
  spotlighting?: boolean;
  onPressCell: (cellIndex: number) => void;
};

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

const MARK_POP_MS = 110;

const markPopKeyframes: Keyframe[] = [
  { transform: "scale(1.6)" },
  { transform: "scale(1)" },
];

export function LightsOffBoard({
  board,
  lights,
  presses,
  interactionDisabled,
  operation = null,
  completed = false,
  cellOverlays,
  spotlighting = false,
  onPressCell,
}: LightsOffBoardProps) {
  const { size } = board;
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
    cellElementRefs.current
      .get(operation.cellIndex)
      ?.querySelector("[data-mark]")
      ?.animate?.(markPopKeyframes, { duration: MARK_POP_MS });
    for (const { cellIndex, from } of listLightSpreads(
      board,
      operation.cellIndex,
    )) {
      const lightLayer = cellElementRefs.current
        .get(cellIndex)
        ?.querySelector("[data-light]");
      // 続けて押したときに前の動きが残ると、前の明るさが後から見える。
      lightAnimationsRef.current.get(cellIndex)?.cancel();
      const animation = lightLayer
        ? animateLightSpread(lightLayer, from, lights[cellIndex] === true)
        : null;
      if (animation) {
        lightAnimationsRef.current.set(cellIndex, animation);
      }
    }
  }, [board, lights, operation]);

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

  const boardWidth = `round(down, 100%, ${size}px)`;

  return (
    <div
      {...(spotlighting && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      role="group"
      aria-label={`${LIGHTS_OFF_DISPLAY_NAME}盤面`}
      className="group/board relative grid aspect-square [container-type:inline-size]"
      style={{
        ...windowColorStyle,
        // マスの一辺か盤の左端が半端な px だと、画素に丸めたときに、窓の間の幅と、窓の中の動く物の位置がそろわない。
        width: boardWidth,
        marginLeft: `round(down, (100% - ${boardWidth}) / 2, 1px)`,
        gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
      }}
      onKeyDown={handleKeyDown}
    >
      {lights.map(function renderCell(lit, cellIndex) {
        const position = getLightsOffCellPosition(size, cellIndex);
        const key = `${position.row}:${position.column}`;
        return isLightsOffHole(board, cellIndex) ? (
          // 穴は窓の無い壁なので、へこんだ底（`play-recess`）にせず背景のまま見せる。へこんだ面を足すと、点いた窓・消えた
          // 窓に次ぐ3つ目の明るさに見え、明かりの状態の1つと読み違える。
          <span key={key} aria-hidden="true" />
        ) : (
          <LightsOffCell
            key={key}
            boardSize={size}
            cellIndex={cellIndex}
            position={position}
            lit={lit}
            marked={presses[cellIndex] === true}
            completed={completed}
            disabled={interactionDisabled}
            focusable={cellIndex === focusableCellIndex}
            overlay={cellOverlays?.get(cellIndex)}
            tapHandlers={getTapHandlers(() => onPressCell(cellIndex))}
            onElementChange={handleCellElementChange}
            onFocus={setFocusableCellIndex}
          />
        );
      })}
    </div>
  );
}
