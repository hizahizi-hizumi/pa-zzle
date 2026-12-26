import { type CSSProperties, useState } from "react";
import { useCellSecondaryClick } from "@/components/cell-secondary-click";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { playPartStyles } from "@/components/play-part-styles";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { TakuzuCell, TakuzuLine } from "@/games/takuzu/puzzle/board";
import {
  getNextTakuzuCell,
  type TakuzuCycleDirection,
} from "@/games/takuzu/puzzle/transitions";
import type { TakuzuLineViolationView } from "@/games/takuzu/session/session";
import {
  takuzuCellSurfaceClassName,
  takuzuCurrentFigureClassName,
  takuzuScreenClassName,
} from "@/games/takuzu/ui/board/board-surface-style";
import {
  getTakuzuCellAccessibleName,
  listTakuzuLineViolationNames,
} from "@/games/takuzu/ui/board/cell-accessible-name";
import {
  takuzuCellButtonClassName,
  takuzuCurrentCellClassName,
  takuzuFocusFrameClassName,
} from "@/games/takuzu/ui/board/cell-button-style";
import { TakuzuCellFace } from "@/games/takuzu/ui/board/TakuzuCellFace";
import {
  getTerminalScreenHeight,
  getTerminalScreenWidth,
  TERMINAL_CELL_HEIGHT,
  TERMINAL_CELL_WIDTH,
  TERMINAL_SCREEN_PADDING,
  toTerminalCellWidths,
} from "@/games/takuzu/ui/board/terminal-geometry";
import { takuzuTileNames } from "@/games/takuzu/ui/board/tile-names";
import {
  lineViolationBarClassName,
  lineViolationBarPlacementClassNames,
  overfilledDigitMarkClassName,
  runViolationCellClassName,
  runViolationDigitClassName,
  violatedCellPressClassName,
} from "@/games/takuzu/ui/board/violation-mark-style";
import {
  violationDigitImmediateTimingClassName,
  violationDigitTimingClassName,
  violationMarkImmediateTimingClassName,
  violationMarkTimingClassName,
} from "@/games/takuzu/ui/board/violation-mark-timing";
import {
  getTakuzuExampleMarks,
  listTakuzuExampleCells,
  listTakuzuExampleDifferingColumns,
  listTakuzuExampleOverfilledTileCells,
  type TakuzuExampleBoard,
  type TakuzuExampleMarks,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/example-board";
import { RowDifferenceBar } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/RowDifferenceBar";
import { takuzuGroundDesign } from "@/games/takuzu/ui/takuzu-ground-design";
import { cn } from "@/lib/utils";

export type HowToPlayFigureSize = "goal" | "example" | "inherited";

type HowToPlayFigureProps = {
  example: TakuzuExampleBoard;
  markedExample?: TakuzuExampleBoard;
  size: HowToPlayFigureSize;
  pressedCells?: readonly number[];
  currentCells?: readonly number[];
  pressDirection?: TakuzuCycleDirection;
  marksRowDifferences?: boolean;
  marksOverfilledTiles?: boolean;
  centeredInRowCount?: number;
  outlined?: boolean;
  label?: string;
  onTapCell?: (
    figureIndex: number,
    direction: TakuzuCycleDirection,
    element: HTMLElement,
  ) => void;
};

type LineEdge = "start" | "end";

function getFigureLength(length: number): string {
  return `calc(${toTerminalCellWidths(length)} * var(--takuzu-figure-cell))`;
}

/** いちばん横に長い例の、横のマスの数。 */
const WIDEST_EXAMPLE_COLUMN_COUNT = 8;

const exampleCellSizeStyle = {
  "--takuzu-widest-example": toTerminalCellWidths(
    getTerminalScreenWidth(WIDEST_EXAMPLE_COLUMN_COUNT),
  ),
} as CSSProperties;

/** ゴールの盤面のまわりに見せる地の幅。白いページの上で盤面の端が見えるようにする。 */
const GOAL_GROUND_PADDING_PX = 8;

const figurePaddingStyle = {
  "--takuzu-screen-padding-inline": `${(100 * TERMINAL_SCREEN_PADDING) / TERMINAL_CELL_WIDTH}%`,
  "--takuzu-screen-padding-block": `${(100 * TERMINAL_SCREEN_PADDING) / TERMINAL_CELL_HEIGHT}%`,
} as CSSProperties;

function getCellSizeStyle(
  size: HowToPlayFigureSize,
  { rowCount, columnCount }: TakuzuExampleBoard,
): CSSProperties {
  if (size === "goal") {
    // 高さ方向のコンテナがない場合、cqh は小さいビューポートの高さを基準にする。
    const groundSpace = 2 * GOAL_GROUND_PADDING_PX;
    const widthInCells = toTerminalCellWidths(
      getTerminalScreenWidth(columnCount),
    );
    const heightInCells =
      rowCount + 2 * toTerminalCellWidths(TERMINAL_SCREEN_PADDING);
    return {
      "--takuzu-figure-cell": `min((min(100cqw, var(--how-to-play-goal-board-max, 100cqw)) - ${groundSpace}px) / ${widthInCells}, (100cqh - var(--takuzu-goal-reserved-block, 0px) - var(--how-to-play-goal-below, 0px) - ${groundSpace}px) / ${heightInCells})`,
    } as CSSProperties;
  }
  return size === "example" ? exampleCellSizeStyle : {};
}

const cellSizeClassNames = {
  goal: "",
  example:
    "[--takuzu-figure-cell:min(40px,calc(100cqw/var(--takuzu-widest-example)))] lg:[--takuzu-figure-cell:56px]",
  inherited: "",
} as const satisfies Record<HowToPlayFigureSize, string>;

function getLineEdge(position: number, length: number): LineEdge | null {
  if (position === 0) {
    return "start";
  }
  return position === length - 1 ? "end" : null;
}

const pressGestures = {
  forward: "press",
  backward: "secondary-press",
} as const satisfies Record<TakuzuCycleDirection, string>;

function findLineViolation(
  marks: TakuzuExampleMarks,
  { axis, index }: TakuzuLine,
): TakuzuLineViolationView | undefined {
  function isSameLine(line: TakuzuLine): boolean {
    return line.axis === axis && line.index === index;
  }
  const overfilled = marks.overfilledLines.some(isSameLine);
  const duplicated = marks.duplicateLines.some(isSameLine);
  return overfilled || duplicated
    ? { axis, index, overfilled, duplicated }
    : undefined;
}

function getCellName({
  row,
  column,
  cell,
  given,
  marks,
  inRun,
  hintTile,
  differs,
}: {
  row: number;
  column: number;
  cell: TakuzuCell;
  given: boolean;
  marks: TakuzuExampleMarks;
  inRun: boolean;
  hintTile: TakuzuCell;
  differs: boolean;
}): string {
  const lineViolationNames = [
    ...listTakuzuLineViolationNames(
      findLineViolation(marks, { axis: "row", index: row }),
    ),
    ...listTakuzuLineViolationNames(
      findLineViolation(marks, { axis: "column", index: column }),
    ),
  ];
  return [
    getTakuzuCellAccessibleName(
      { row, column },
      { cell, given, inViolatingRun: inRun },
      lineViolationNames,
    ),
    hintTile === null ? null : `押すと${takuzuTileNames[hintTile]}`,
    differs ? "もう1行と違う" : null,
  ]
    .filter((part) => part !== null)
    .join(" ");
}

export function HowToPlayFigure({
  example,
  markedExample,
  size,
  pressedCells = [],
  pressDirection = "forward",
  currentCells = [],
  marksRowDifferences = false,
  marksOverfilledTiles = false,
  centeredInRowCount,
  outlined = false,
  label,
  onTapCell,
}: HowToPlayFigureProps) {
  const { handlePointerDown, handleContextMenu } = useCellSecondaryClick();
  const { rowCount, columnCount } = example;
  const marks = getTakuzuExampleMarks(markedExample ?? example);
  const markTimingClassName =
    markedExample === undefined
      ? violationMarkTimingClassName
      : violationMarkImmediateTimingClassName;
  const digitTimingClassName =
    markedExample === undefined
      ? violationDigitTimingClassName
      : violationDigitImmediateTimingClassName;
  const cells = listTakuzuExampleCells(example);
  const interactive = onTapCell !== undefined;
  // 最初からある数字を動かさず、変わったことのあるマスだけを点灯させる。
  const [initialCells] = useState(cells);
  const [changedCells, setChangedCells] = useState<ReadonlySet<number>>(
    () => new Set(),
  );
  const newlyChangedCells = cells.flatMap(({ cell }, figureIndex) =>
    cell !== initialCells[figureIndex]?.cell && !changedCells.has(figureIndex)
      ? [figureIndex]
      : [],
  );
  if (newlyChangedCells.length > 0) {
    setChangedCells(new Set([...changedCells, ...newlyChangedCells]));
  }
  const differingColumns = marksRowDifferences
    ? listTakuzuExampleDifferingColumns(example)
    : [];
  const overfilledTileCells = marksOverfilledTiles
    ? listTakuzuExampleOverfilledTileCells(markedExample ?? example)
    : [];

  const grid = (
    <span
      aria-hidden={interactive || label !== undefined ? undefined : true}
      role={interactive ? "group" : label === undefined ? undefined : "img"}
      aria-label={interactive ? undefined : label}
      className={cn(
        // フォーカスの重なり順を図の中に閉じ、送られて上に留まるタブの列より前に出さない。
        "relative isolate inline-grid shrink-0",
        takuzuScreenClassName,
        outlined && takuzuCurrentFigureClassName,
      )}
      style={{
        gridTemplateColumns: `repeat(${columnCount}, var(--takuzu-figure-cell))`,
        // 遊び方の最初の画面で続きのルールまで見えるよう、ゴールの盤面はマスを正方形にして低くする。
        gridAutoRows: getFigureLength(
          size === "goal" ? TERMINAL_CELL_WIDTH : TERMINAL_CELL_HEIGHT,
        ),
        padding: getFigureLength(TERMINAL_SCREEN_PADDING),
      }}
    >
      {cells.map(function renderCell({ cell, given }, figureIndex) {
        const row = Math.floor(figureIndex / columnCount);
        const column = figureIndex % columnCount;
        const rowEdge = getLineEdge(column, columnCount);
        const columnEdge = getLineEdge(row, rowCount);
        const hinted = pressedCells.includes(figureIndex);
        const hintTile =
          hinted && !given ? getNextTakuzuCell(cell, pressDirection) : null;
        // 空きマスに常時薄い数字を出すと入力済みに見える。
        const previewsHintTile = interactive && cell === null;
        const content = (
          <>
            {row === rowCount - 1 && differingColumns.includes(column) ? (
              <RowDifferenceBar placement="below-cell" />
            ) : null}
            <span
              data-violated={marks.runCells.includes(figureIndex) || undefined}
              className="group pointer-events-none absolute inset-0"
            >
              <span
                className={cn(
                  "absolute inset-0",
                  markTimingClassName,
                  runViolationCellClassName,
                )}
              >
                <span className={violatedCellPressClassName} />
              </span>
              <span
                data-takuzu-tile={given ? "given" : "placed"}
                data-clear-wave-step={row}
                className={cn(
                  "absolute inset-0 will-change-transform",
                  given
                    ? playPartStyles.given
                    : [
                        playPartStyles.own,
                        runViolationDigitClassName,
                        digitTimingClassName,
                      ],
                )}
              >
                <TakuzuCellFace
                  key={cell}
                  cell={cell}
                  given={given}
                  size={interactive || size === "goal" ? "board" : "figure"}
                  settledOnMount={
                    !changedCells.has(figureIndex) &&
                    !newlyChangedCells.includes(figureIndex)
                  }
                />
              </span>
            </span>
            {interactive ? (
              <span className={takuzuFocusFrameClassName} />
            ) : null}
            {rowEdge !== null ? (
              <span
                data-violated={marks.violatedRows.includes(row) || undefined}
                className="group pointer-events-none absolute inset-0"
              >
                <span
                  className={cn(
                    "absolute",
                    lineViolationBarClassName,
                    lineViolationBarPlacementClassNames.row[rowEdge],
                    markTimingClassName,
                  )}
                />
              </span>
            ) : null}
            {columnEdge !== null ? (
              <span
                data-violated={
                  marks.violatedColumns.includes(column) || undefined
                }
                className="group pointer-events-none absolute inset-0"
              >
                <span
                  className={cn(
                    "absolute",
                    lineViolationBarClassName,
                    lineViolationBarPlacementClassNames.column[columnEdge],
                    markTimingClassName,
                  )}
                />
              </span>
            ) : null}
            {marksOverfilledTiles ? (
              <span
                data-violated={
                  overfilledTileCells.includes(figureIndex) || undefined
                }
                className="group pointer-events-none absolute inset-0"
              >
                <span
                  className={cn(
                    "absolute",
                    overfilledDigitMarkClassName,
                    markTimingClassName,
                  )}
                />
              </span>
            ) : null}
            {hinted ? (
              // 数字のあるマスでは、数字を隠さないよう指を右下の角に寄せる。
              <HowToPlayPressHint
                ground="light"
                frame="inside"
                outline="square"
                pointer={cell === null ? "center" : "inside-corner"}
                gesture={pressGestures[pressDirection]}
                hoverPreview={
                  previewsHintTile && hintTile !== null ? (
                    // 手がかりの余白（10%）を打ち消し、入れた数字と同じ所に見せる。
                    <span
                      className={cn(
                        "absolute -inset-[12.5%]",
                        playPartStyles.own,
                      )}
                    >
                      <TakuzuCellFace
                        cell={hintTile}
                        given={false}
                        size="figure"
                      />
                    </span>
                  ) : undefined
                }
              />
            ) : null}
          </>
        );
        const cellClassName = cn(
          "relative flex items-center justify-center",
          takuzuCellSurfaceClassName,
          currentCells.includes(figureIndex) && takuzuCurrentCellClassName,
        );
        if (!interactive) {
          return (
            <span key={`${row}:${column}`} className={cellClassName}>
              {content}
            </span>
          );
        }
        return (
          <button
            key={`${row}:${column}`}
            type="button"
            aria-label={getCellName({
              row,
              column,
              cell,
              given,
              marks,
              inRun: marks.runCells.includes(figureIndex),
              hintTile,
              differs: differingColumns.includes(column),
            })}
            aria-disabled={given || undefined}
            onClick={(event) =>
              onTapCell(figureIndex, "forward", event.currentTarget)
            }
            onContextMenu={(event) => {
              const element = event.currentTarget;
              handleContextMenu(event, () =>
                onTapCell(figureIndex, "backward", element),
              );
            }}
            onPointerDown={handlePointerDown}
            className={cn("group", cellClassName, takuzuCellButtonClassName)}
          >
            {content}
          </button>
        );
      })}
    </span>
  );

  const { style: sceneStyle, ...sceneAttributes } =
    getPlaySceneAttributes(takuzuGroundDesign);

  return (
    <span
      {...sceneAttributes}
      className={cn(
        "inline-flex shrink-0 items-center",
        size === "goal" && "rounded-lg bg-play-ground",
        cellSizeClassNames[size],
      )}
      style={{
        ...sceneStyle,
        ...figurePaddingStyle,
        padding: size === "goal" ? GOAL_GROUND_PADDING_PX : undefined,
        ...getCellSizeStyle(size, example),
        ...(centeredInRowCount === undefined
          ? {}
          : {
              height: getFigureLength(
                getTerminalScreenHeight(centeredInRowCount),
              ),
            }),
      }}
    >
      {grid}
    </span>
  );
}
