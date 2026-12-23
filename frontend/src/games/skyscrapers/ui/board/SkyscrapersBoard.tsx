import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from "react";
import { useTouchTap } from "@/components/touch-tap";
import { SKYSCRAPERS_DISPLAY_NAME } from "@/games/skyscrapers/display-name";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  getSkyscrapersCellPosition,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import type { SkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import { CityLot } from "@/games/skyscrapers/ui/board/SkyscrapersBoard/CityLot";
import { ClueButton } from "@/games/skyscrapers/ui/board/SkyscrapersBoard/ClueButton";
import { cityColorStyle } from "@/games/skyscrapers/ui/city-colors";
import { prefersReducedMotion } from "@/lib/motion";

type SkyscrapersBoardProps = {
  city: SkyscrapersCityView;
  selectedCellIndex: number | null;
  operation?: SkyscrapersOperation | null;
  interactionDisabled: boolean;
  completed?: boolean;
  renderLotOverlay?: (cellIndex: number) => ReactNode;
  onSelectCell: (cellIndex: number) => void;
  onViewFrom: (viewpoint: SkyscrapersViewpoint) => void;
};

/** 盤面の大きさによらず押せる幅を同じにする。 */
const CLUE_BAND_PX = 28;
const WIDEST_CITY = "42rem";

const buildKeyframes: Keyframe[] = [
  { transform: "translateY(-18%)", opacity: 0.4 },
  { transform: "translateY(0)", opacity: 1, offset: 0.7 },
  { transform: "scaleY(0.96)" },
  { transform: "scaleY(1)" },
];
const BUILD_DURATION_MS = 160;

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
  renderLotOverlay,
  onSelectCell,
  onViewFrom,
}: SkyscrapersBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const { getTapHandlers } = useTouchTap();
  // 読み込み直した直後に復元した操作では、建てる動きを流さない。
  const animatedOperationIdRef = useRef(operation?.id ?? null);
  const { size, lots, clues } = city;
  const selected =
    selectedCellIndex === null
      ? null
      : getSkyscrapersCellPosition(size, selectedCellIndex);
  const tracks = `${CLUE_BAND_PX}px repeat(${size}, var(--city-cell)) ${CLUE_BAND_PX}px`;

  useLayoutEffect(() => {
    if (!operation || animatedOperationIdRef.current === operation.id) {
      return;
    }
    animatedOperationIdRef.current = operation.id;
    if (operation.type !== "built" || prefersReducedMotion()) {
      return;
    }
    boardRef.current
      ?.querySelector(
        `[data-cell-index="${operation.cellIndex}"] [data-lot-building]`,
      )
      ?.animate?.(buildKeyframes, {
        duration: BUILD_DURATION_MS,
        easing: "ease-out",
      });
  }, [operation]);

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
        data-completed={completed || undefined}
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
          data-clear-part="street"
          className={
            completed ? "bg-(--city-evening-street)" : "bg-(--city-street)"
          }
          style={{
            gridArea: `2 / 2 / span ${size} / span ${size}`,
            display: "grid",
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {lots.map(function renderLot(lot, cellIndex) {
            const { row, column } = getSkyscrapersCellPosition(size, cellIndex);
            return (
              <CityLot
                key={`${row}:${column}`}
                size={size}
                cellIndex={cellIndex}
                row={row}
                column={column}
                lot={lot}
                selected={cellIndex === selectedCellIndex}
                onSelectedLine={
                  selected?.row === row || selected?.column === column
                }
                completed={completed}
                focusable={cellIndex === (selectedCellIndex ?? 0)}
                overlay={renderLotOverlay?.(cellIndex)}
                tapHandlers={getHandlers(() => onSelectCell(cellIndex))}
              />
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
