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
  getSkyscrapersViewpointKey,
  listSkyscrapersSightline,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import type { SkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import { getSkyscrapersLotAccessibleName } from "@/games/skyscrapers/ui/board/accessible-names";
import { animateSkyscrapersOperation } from "@/games/skyscrapers/ui/board/building-animation";
import { moveSkyscrapersCellByKey } from "@/games/skyscrapers/ui/board/keyboard-input";
import { CityScene } from "@/games/skyscrapers/ui/board/SkyscrapersBoard/CityScene";
import { ClueButton } from "@/games/skyscrapers/ui/board/SkyscrapersBoard/ClueButton";
import { useMatchedLight } from "@/games/skyscrapers/ui/board/SkyscrapersBoard/use-matched-light";
import { animateSightline } from "@/games/skyscrapers/ui/board/sightline-animation";
import { cityColorStyle } from "@/games/skyscrapers/ui/city-colors";
import { useAreaKeyDown } from "@/games/skyscrapers/ui/use-area-key-down";

/** 左上の角から見せる範囲。 */
export type SkyscrapersShownRange = { rowCount: number; columnCount: number };

type SkyscrapersBoardProps = {
  city: SkyscrapersCityView;
  selectedCellIndex: number | null;
  operation?: SkyscrapersOperation | null;
  interactionDisabled: boolean;
  completed?: boolean;
  /** 建てて数字と合った所で、見えるビルを明るくするか。 */
  lightsMatchedClues?: boolean;
  /** 盤面の外でも矢印キーを受ける範囲。渡さなければ、盤面の中にフォーカスがある間だけ受ける。 */
  keyboardAreaRef?: RefObject<HTMLElement | null>;
  /** 渡すと、範囲の外のマスと、範囲の中に無い外の数字の帯を描かない。 */
  shownRange?: SkyscrapersShownRange;
  renderLotOverlay?: (cellIndex: number) => ReactNode;
  renderClueOverlay?: (viewpoint: SkyscrapersViewpoint) => ReactNode;
  onSelectCell: (cellIndex: number) => void;
  onViewFrom: (viewpoint: SkyscrapersViewpoint) => void;
};

/** 外の数字の帯の、いちばん狭い幅。押せる幅を保つため、マスが小さくてもこれより狭めない。 */
export const SKYSCRAPERS_CLUE_BAND_PX = 28;
const WIDEST_CLUE_BAND_PX = 44;
/** 広い画面でビルの数字が大きくなったとき、外の数字だけが小さく残らないよう、帯をマスよりこれだけ狭い幅まで広げる。 */
const CLUE_BAND_INSET_PX = 64;
const CLUE_BAND = `clamp(${SKYSCRAPERS_CLUE_BAND_PX}px, var(--city-cell) - ${CLUE_BAND_INSET_PX}px, ${WIDEST_CLUE_BAND_PX}px)`;
const WIDEST_CITY = "42rem";
/** 押せる範囲（`ClueButton`）の中で、札が帯の外へはみ出す幅の上限。 */
const CLUE_SIGN_OVERHANG_PX = 8;
/** 帯を広げるとマスが狭くなるので、マスが大きい画面では、札だけを帯の外まで広げる。 */
const CLUE_SIGN = `clamp(var(--city-clue-band), var(--city-cell) - 50px, var(--city-clue-band) + ${CLUE_SIGN_OVERHANG_PX}px)`;

/** `extent` の中に、マス `count` 個と、`CLUE_BAND` の幅の帯2本がちょうど収まるマスの大きさ。 */
function getFittingCell(
  extent: string,
  count: number,
  hasBand: boolean,
): string {
  const shown = `min(${extent}, ${WIDEST_CITY})`;
  if (!hasBand) {
    return `${shown} / ${count}`;
  }
  const besideNarrowest = `(${shown} - ${SKYSCRAPERS_CLUE_BAND_PX * 2}px) / ${count}`;
  const besideWidest = `(${shown} - ${WIDEST_CLUE_BAND_PX * 2}px) / ${count}`;
  const besideGrowing = `(${shown} + ${CLUE_BAND_INSET_PX * 2}px) / ${count + 2}`;
  return `min(${besideNarrowest}, max(${besideGrowing}, ${besideWidest}))`;
}

/** 左上の角から `columnCount` 列を見せる中での番号。 */
function toShownIndex(
  size: number,
  columnCount: number,
  cellIndex: number,
): number {
  const { row, column } = getSkyscrapersCellPosition(size, cellIndex);
  return row * columnCount + column;
}

function isAlongRow({ side }: SkyscrapersViewpoint): boolean {
  return side === "left" || side === "right";
}

function getSightlineLotCount(
  { rowCount, columnCount }: SkyscrapersShownRange,
  viewpoint: SkyscrapersViewpoint,
): number {
  return isAlongRow(viewpoint) ? columnCount : rowCount;
}

function getClueArea(
  { rowCount, columnCount }: SkyscrapersShownRange,
  { side, index }: SkyscrapersViewpoint,
): CSSProperties {
  const along = index + 2;
  switch (side) {
    case "left":
      return { gridRow: along, gridColumn: 1 };
    case "right":
      return { gridRow: along, gridColumn: columnCount + 2 };
    case "top":
      return { gridRow: 1, gridColumn: along };
    case "bottom":
      return { gridRow: rowCount + 2, gridColumn: along };
  }
}

export function SkyscrapersBoard({
  city,
  selectedCellIndex,
  operation = null,
  interactionDisabled,
  completed = false,
  lightsMatchedClues = true,
  keyboardAreaRef,
  shownRange,
  renderLotOverlay,
  renderClueOverlay,
  onSelectCell,
  onViewFrom,
}: SkyscrapersBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  const [focusedCellIndex, setFocusedCellIndex] = useState<number | null>(null);
  const { getTapHandlers } = useTouchTap();
  // 読み込み直した直後に復元した操作では、建てる動きを流さない。
  const animatedOperationIdRef = useRef(operation?.id ?? null);
  const { size } = city;
  const range = shownRange ?? { rowCount: size, columnCount: size };
  const { rowCount, columnCount } = range;
  const cellIndices = city.lots.flatMap(function listShown(_, cellIndex) {
    const { row, column } = getSkyscrapersCellPosition(size, cellIndex);
    return row < rowCount && column < columnCount ? [cellIndex] : [];
  });
  const lots = city.lots.filter((_, cellIndex) =>
    cellIndices.includes(cellIndex),
  );
  const clues = city.clues.filter(
    ({ viewpoint }) =>
      viewpoint.index < (isAlongRow(viewpoint) ? rowCount : columnCount),
  );
  const hasEveryBand = shownRange === undefined;
  const hasSideBand =
    hasEveryBand || clues.some(({ viewpoint }) => isAlongRow(viewpoint));
  const hasEndBand =
    hasEveryBand || clues.some(({ viewpoint }) => !isAlongRow(viewpoint));
  const sideBand = hasSideBand ? "var(--city-clue-band)" : "0px";
  const endBand = hasEndBand ? "var(--city-clue-band)" : "0px";
  const currentCellIndex = focusedCellIndex ?? selectedCellIndex;

  useLayoutEffect(() => {
    if (!operation || animatedOperationIdRef.current === operation.id) {
      return;
    }
    animatedOperationIdRef.current = operation.id;
    if (boardRef.current) {
      animateSkyscrapersOperation(boardRef.current, size, {
        ...operation,
        cellIndex: toShownIndex(size, columnCount, operation.cellIndex),
      });
    }
  }, [operation, size, columnCount]);

  const viewpoint = clues.find(({ viewed }) => viewed)?.viewpoint ?? null;
  const viewpointKey =
    viewpoint === null ? null : getSkyscrapersViewpointKey(viewpoint);

  const litViewpointKeyRef = useRef(viewpointKey);

  useLayoutEffect(() => {
    if (litViewpointKeyRef.current === viewpointKey) {
      return;
    }
    litViewpointKeyRef.current = viewpointKey;
    if (boardRef.current && viewpoint !== null) {
      animateSightline(boardRef.current, {
        side: viewpoint.side,
        lotCount: getSightlineLotCount({ rowCount, columnCount }, viewpoint),
        startMs: 0,
      });
    }
  }, [viewpointKey, viewpoint, rowCount, columnCount]);

  useMatchedLight({
    boardRef,
    enabled: lightsMatchedClues && !completed,
    city,
    operation,
    viewpoint,
    getSightlineLotCount: (from) => getSightlineLotCount(range, from),
    toShownIndex: (cellIndex) => toShownIndex(size, columnCount, cellIndex),
  });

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
      if (!cellIndices.includes(nextCellIndex)) {
        return;
      }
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
            "--city-cell": `min(${getFittingCell("100cqw", columnCount, hasSideBand)}, ${getFittingCell("100cqh", rowCount, hasEndBand)})`,
            "--city-clue-band": CLUE_BAND,
            "--city-clue-sign": CLUE_SIGN,
            gridTemplateColumns: `${sideBand} repeat(${columnCount}, var(--city-cell)) ${sideBand}`,
            gridTemplateRows: `${endBand} repeat(${rowCount}, var(--city-cell)) ${endBand}`,
          } as CSSProperties
        }
      >
        <div
          className="relative grid"
          style={{
            gridArea: `2 / 2 / span ${rowCount} / span ${columnCount}`,
            gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))`,
          }}
          onBlur={() => setFocusedCellIndex(null)}
        >
          <CityScene
            size={size}
            rowCount={rowCount}
            columnCount={columnCount}
            lots={lots}
            selectedCellIndex={
              selectedCellIndex === null
                ? null
                : toShownIndex(size, columnCount, selectedCellIndex)
            }
            viewpoint={viewpoint}
            sightline={
              viewpoint === null
                ? []
                : listSkyscrapersSightline(size, viewpoint)
                    .filter((cellIndex) => cellIndices.includes(cellIndex))
                    .map((cellIndex) =>
                      toShownIndex(size, columnCount, cellIndex),
                    )
            }
            demolished={
              operation?.type === "demolished"
                ? {
                    cellIndex: toShownIndex(
                      size,
                      columnCount,
                      operation.cellIndex,
                    ),
                    height: operation.buildingHeight,
                  }
                : null
            }
            completed={completed}
          />
          {lots.map(function renderLotButton(lot, shownIndex) {
            const cellIndex = cellIndices[shownIndex]!;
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
                className="relative p-[5%] outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:outline-none data-[completed]:outline-none"
                data-completed={completed || undefined}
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
            key={getSkyscrapersViewpointKey(clue.viewpoint)}
            data-clue={getSkyscrapersViewpointKey(clue.viewpoint)}
            className="relative"
            style={getClueArea(range, clue.viewpoint)}
          >
            <ClueButton
              clue={clue}
              tapHandlers={getHandlers(() => onViewFrom(clue.viewpoint))}
              overlay={renderClueOverlay?.(clue.viewpoint)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
