import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTouchTap } from "@/components/touch-tap";
import { SKYSCRAPERS_DISPLAY_NAME } from "@/games/skyscrapers/display-name";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  getSkyscrapersCellPosition,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import type { SkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import { getSkyscrapersLotAccessibleName } from "@/games/skyscrapers/ui/board/accessible-names";
import { animateSkyscrapersOperation } from "@/games/skyscrapers/ui/board/building-animation";
import { CityScene } from "@/games/skyscrapers/ui/board/CityScene";
import { moveSkyscrapersCellByKey } from "@/games/skyscrapers/ui/board/keyboard-input";
import { ClueButton } from "@/games/skyscrapers/ui/board/SkyscrapersBoard/ClueButton";
import { cityColorStyle } from "@/games/skyscrapers/ui/city-colors";
import { useAreaKeyDown } from "@/games/skyscrapers/ui/use-area-key-down";

type SkyscrapersBoardProps = {
  city: SkyscrapersCityView;
  selectedCellIndex: number | null;
  operation?: SkyscrapersOperation | null;
  interactionDisabled: boolean;
  completed?: boolean;
  /** 盤面の外でも矢印キーを受ける範囲。渡さなければ、盤面の中にフォーカスがある間だけ受ける。 */
  keyboardAreaRef?: RefObject<HTMLElement | null>;
  renderLotOverlay?: (cellIndex: number) => ReactNode;
  onSelectCell: (cellIndex: number) => void;
  onViewFrom: (viewpoint: SkyscrapersViewpoint) => void;
};

/** 盤面の大きさによらず押せる幅を同じにする。 */
const CLUE_BAND_PX = 28;
const WIDEST_CITY = "42rem";

function getClueArea(
  size: number,
  { side, index }: SkyscrapersViewpoint,
): CSSProperties {
  const along = index + 2;
  switch (side) {
    case "left":
      return { gridRow: along, gridColumn: 1 };
    case "right":
      return { gridRow: along, gridColumn: size + 2 };
    case "top":
      return { gridRow: 1, gridColumn: along };
    case "bottom":
      return { gridRow: size + 2, gridColumn: along };
  }
}

export function SkyscrapersBoard({
  city,
  selectedCellIndex,
  operation = null,
  interactionDisabled,
  completed = false,
  keyboardAreaRef,
  renderLotOverlay,
  onSelectCell,
  onViewFrom,
}: SkyscrapersBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const [focusedCellIndex, setFocusedCellIndex] = useState<number | null>(null);
  const { getTapHandlers } = useTouchTap();
  // 読み込み直した直後に復元した操作では、建てる動きを流さない。
  const animatedOperationIdRef = useRef(operation?.id ?? null);
  const { size, lots, clues } = city;
  const currentCellIndex = focusedCellIndex ?? selectedCellIndex;
  const tracks = `${CLUE_BAND_PX}px repeat(${size}, var(--city-cell)) ${CLUE_BAND_PX}px`;

  useLayoutEffect(() => {
    if (!operation || animatedOperationIdRef.current === operation.id) {
      return;
    }
    animatedOperationIdRef.current = operation.id;
    if (boardRef.current) {
      animateSkyscrapersOperation(boardRef.current, operation);
    }
  }, [operation]);

  useAreaKeyDown({
    areaRef: keyboardAreaRef ?? boardRef,
    enabled: !interactionDisabled,
    receivesUnfocused: keyboardAreaRef !== undefined,
    onKeyDown(event) {
      const movedCellIndex = moveSkyscrapersCellByKey(
        event.key,
        size,
        currentCellIndex ?? 0,
      );
      if (movedCellIndex === null) {
        return;
      }
      event.preventDefault();
      const nextCellIndex = currentCellIndex === null ? 0 : movedCellIndex;
      cellElementRefs.current
        .get(nextCellIndex)
        ?.focus({ preventScroll: true });
      onSelectCell(nextCellIndex);
    },
  });

  function getHandlers(onTap: () => void) {
    return getTapHandlers(() => {
      if (!interactionDisabled) {
        onTap();
      }
    });
  }

  return (
    <div className="flex size-full items-center justify-center [container-type:size]">
      <div
        ref={boardRef}
        role="group"
        aria-label={`${SKYSCRAPERS_DISPLAY_NAME}の盤面`}
        className="grid touch-manipulation select-none font-sans [-webkit-touch-callout:none]"
        style={
          {
            ...cityColorStyle,
            "--city-cell": `calc((min(100cqw, 100cqh, ${WIDEST_CITY}) - ${CLUE_BAND_PX * 2}px) / ${size})`,
            gridTemplateColumns: tracks,
            gridTemplateRows: tracks,
          } as CSSProperties
        }
      >
        <div
          className="relative grid"
          style={{
            gridArea: `2 / 2 / span ${size} / span ${size}`,
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
          onBlur={() => setFocusedCellIndex(null)}
        >
          <CityScene
            size={size}
            rowCount={size}
            columnCount={size}
            lots={lots}
            selectedCellIndex={selectedCellIndex}
            viewpoint={clues.find(({ viewed }) => viewed)?.viewpoint}
            demolished={
              operation?.type === "demolished"
                ? {
                    cellIndex: operation.cellIndex,
                    height: operation.buildingHeight,
                  }
                : null
            }
            completed={completed}
          />
          {lots.map(function renderLotButton(lot, cellIndex) {
            const { row, column } = getSkyscrapersCellPosition(size, cellIndex);
            return (
              <button
                key={`${row}:${column}`}
                ref={(element) => {
                  if (!element) {
                    return;
                  }
                  cellElementRefs.current.set(cellIndex, element);
                  return () => {
                    cellElementRefs.current.delete(cellIndex);
                  };
                }}
                type="button"
                aria-label={getSkyscrapersLotAccessibleName(row, column, lot)}
                aria-pressed={cellIndex === selectedCellIndex}
                tabIndex={cellIndex === (currentCellIndex ?? 0) ? 0 : -1}
                className="relative p-[5%] outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:outline-none"
                onFocus={() => setFocusedCellIndex(cellIndex)}
                {...getHandlers(() => onSelectCell(cellIndex))}
              >
                {renderLotOverlay && (
                  <span className="relative block size-full">
                    {renderLotOverlay(cellIndex)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {clues.map((clue) => (
          <div
            key={`${clue.viewpoint.side}:${clue.viewpoint.index}`}
            style={getClueArea(size, clue.viewpoint)}
          >
            <ClueButton
              clue={clue}
              tapHandlers={getHandlers(() => onViewFrom(clue.viewpoint))}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
