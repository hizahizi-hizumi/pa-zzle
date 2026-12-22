import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { useTouchTap } from "@/components/touch-tap";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import type { LightUpOperation } from "@/games/light-up/play/use-light-up-play";
import {
  getLightUpCellPosition,
  type LightUpPlacement,
} from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { listLightUpClearSteps } from "@/games/light-up/ui/board/clear/clear-steps";
import {
  type LightUpArrowKeyMove,
  lightUpArrowKeys,
  lightUpPlacementKeys,
} from "@/games/light-up/ui/board/keyboard-input";
import { LightUpCell } from "@/games/light-up/ui/board/LightUpBoard/LightUpCell";
import {
  LIGHT_BEAM_STEP_MS,
  lightBeamClipKeyframes,
  listLightBeamCells,
} from "@/games/light-up/ui/board/light-beam";
import { gallerySceneColorStyle } from "@/games/light-up/ui/gallery-scene-colors";
import { prefersReducedMotion } from "@/lib/motion";

type LightUpBoardProps = {
  size: number;
  cells: readonly LightUpCellView[];
  /** 置いた電球の光を伸ばすのに使う。プレイ画面と、遊び方の触れる例とゴールの盤面で渡し、押せない図では渡さない。 */
  operation?: LightUpOperation | null;
  interactionDisabled: boolean;
  /** マスの上に重ねる物（遊び方の例の手がかりや押した所の枠、チュートリアルの印・合図・覆いから抜く所）。マスの番号ごとに渡す。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** チュートリアルで覆いから抜く所を重ねている間 `true`。盤面を覆う範囲にする。 */
  spotlightArea?: boolean;
  /** 試作の世界の絵。渡すと、マスは押す所だけになり、見た目はこの絵が持つ。 */
  scene?: ReactNode;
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

/** 置いた電球がふくらんで灯る動き。 */
const bulbLitKeyframes: Keyframe[] = [
  { transform: "scale(0.6)" },
  { transform: "scale(1)" },
];
const BULB_LIT_DURATION_MS = 120;

/**
 * 夜の展示室の見取り図。白いマスは床、黒いマスは光をさえぎる柱で、電球の光が届いた床だけが明るくなる。
 * マスの間は目地の細い線で区切る。
 */
export function LightUpBoard({
  size,
  cells,
  operation = null,
  interactionDisabled,
  cellOverlays,
  spotlightArea = false,
  scene,
  onCycleCell,
  onPlaceCell,
}: LightUpBoardProps) {
  const [focusableCellIndex, setFocusableCellIndex] = useState(0);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const { getTapHandlers } = useTouchTap();
  const clearSteps = listLightUpClearSteps(size, cells);
  const litBeforeRef = useRef(cells.map(({ lit }) => lit));
  // 動きを流し終えた操作。読み込み直した直後に復元した操作と、操作の無い描き直しでは流さない。
  const animatedOperationIdRef = useRef(operation?.id ?? null);

  // 照らされた床は待たずに出し、新しく照らした床だけ、電球から遠いマスほど遅れて光が入ってくる向きに広げる。
  useLayoutEffect(() => {
    const litBefore = litBeforeRef.current;
    litBeforeRef.current = cells.map(({ lit }) => lit);
    if (!operation || animatedOperationIdRef.current === operation.id) {
      return;
    }
    animatedOperationIdRef.current = operation.id;
    if (operation.type !== "bulb-lit" || prefersReducedMotion()) {
      return;
    }
    const bulbCell = cellElementRefs.current.get(operation.cellIndex);
    bulbCell?.querySelector("[data-bulb]")?.animate?.(bulbLitKeyframes, {
      duration: BULB_LIT_DURATION_MS,
      easing: "ease-out",
    });
    for (const { cellIndex, direction, distance } of listLightBeamCells(
      size,
      cells,
      operation.cellIndex,
      litBefore,
    )) {
      cellElementRefs.current
        .get(cellIndex)
        ?.querySelector("[data-lit-layer]")
        ?.animate?.(lightBeamClipKeyframes[direction], {
          duration: LIGHT_BEAM_STEP_MS,
          delay: (distance - 1) * LIGHT_BEAM_STEP_MS,
          fill: "backwards",
        });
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
      {...(spotlightArea && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      className={
        scene
          ? "relative grid size-full [container-type:inline-size]"
          : "grid size-full gap-px border-2 border-(--gallery-frame) bg-(--gallery-frame) [container-type:inline-size]"
      }
      style={
        {
          ...gallerySceneColorStyle,
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          "--light-up-cell-size": `calc(100cqw / ${size})`,
        } as CSSProperties
      }
      onKeyDown={handleKeyDown}
    >
      {scene}
      {cells.map(function renderCell(view, cellIndex) {
        const { row, column } = getLightUpCellPosition(size, cellIndex);
        return (
          <LightUpCell
            key={`${row}:${column}`}
            row={row}
            column={column}
            cellIndex={cellIndex}
            view={view}
            bare={scene !== undefined}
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
    </div>
  );
}
