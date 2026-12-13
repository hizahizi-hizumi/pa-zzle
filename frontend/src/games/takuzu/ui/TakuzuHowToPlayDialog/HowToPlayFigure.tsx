import { type CSSProperties, useState } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type { TakuzuCell, TakuzuLine } from "@/games/takuzu/puzzle/board";
import {
  getNextTakuzuCell,
  type TakuzuCycleDirection,
} from "@/games/takuzu/puzzle/transitions";
import type { TakuzuLineViolationView } from "@/games/takuzu/session/session";
import {
  takuzuCellSurfaceClassName,
  takuzuFigureFrameClassName,
} from "@/games/takuzu/ui/board/board-surface-style";
import {
  getTakuzuCellAccessibleName,
  listTakuzuLineViolationNames,
} from "@/games/takuzu/ui/board/cell-accessible-name";
import {
  takuzuCellButtonClassName,
  takuzuCurrentCellClassName,
} from "@/games/takuzu/ui/board/cell-button-style";
import { TakuzuCellFace } from "@/games/takuzu/ui/board/TakuzuCellFace";
import { takuzuTileNames } from "@/games/takuzu/ui/board/tile-names";
import { useTakuzuCellSecondaryClick } from "@/games/takuzu/ui/board/use-cell-secondary-click";
import {
  lineViolationBarClassName,
  lineViolationBarPlacementClassNames,
  overfilledDigitMarkClassName,
  runViolationCellClassName,
} from "@/games/takuzu/ui/board/violation-mark-style";
import {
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
import { terminalSceneColorClassName } from "@/games/takuzu/ui/terminal-scene-colors";
import { cn } from "@/lib/utils";

export type HowToPlayFigureSize = "goal" | "example" | "inherited";

type HowToPlayFigureProps = {
  example: TakuzuExampleBoard;
  /**
   * 違反の印を求める姿。渡すと、印と読み上げ名の違反をこの姿から求め、待たずに出す。
   * 判定の言葉と同じ姿を渡し、印と言葉を同じ描画で替える。渡さなければ `example` から求め、本番と同じく待ってから出す。
   */
  markedExample?: TakuzuExampleBoard;
  size: HowToPlayFigureSize;
  /**
   * 押す所の手がかりを付けるマス。マスの内側の破線の枠と、押し方のアイコン（押す向きでは指、逆の向きではマウスの右ボタン）を、動かさずに描く。
   * 空きのマスでは、押すと入る数字の形は入れた数字に見えるので描かず、マウスを重ねたときだけ、その薄い姿を見せる。
   */
  pressedCells?: readonly number[];
  /**
   * 押せない図で、そのコマで押したマス。本番の盤面でキーボードで選んでいるマスと同じ地と輪郭で示す。
   * 押せる例の手がかり（破線の枠と指）とは見分けられ、押せそうには見せない。
   */
  currentCells?: readonly number[];
  pressDirection?: TakuzuCycleDirection;
  /**
   * 2行の例で、2つの行で違う列の真下（盤面の縁の外）に、見比べる所の短い線を引くか。
   * 本番の列の違反の印と同じ形と置き場所にし、色だけを文字の色にして、違反と見分けられるようにする。
   */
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

const frameLineWidthPx = 2;

const outerBorderWidthPx = frameLineWidthPx * 2;

function getBoardHeight(rowCount: number): string {
  return `calc(${rowCount} * var(--takuzu-figure-cell) + ${outerBorderWidthPx}px)`;
}

function getCellSizeStyle(
  size: HowToPlayFigureSize,
  columnCount: number,
): CSSProperties {
  if (size === "goal") {
    // 置き場所の幅と、置き場所の高さから盤面の下に取る段（見せ直すボタンと、遊び方の層が置くボタン）を除いた高さの、小さい方に合わせる。
    // 高さを渡さない置き場所では、高さは画面の高さになり、幅で決まる。
    const gapsPx = outerBorderWidthPx;
    return {
      "--takuzu-figure-cell": `calc((min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - var(--takuzu-goal-reserved-block, 0px) - var(--how-to-play-goal-below, 0px)) - ${gapsPx}px) / ${columnCount})`,
    } as CSSProperties;
  }
  return {} as CSSProperties;
}

const cellSizeClassNames = {
  goal: "",
  example:
    "[--takuzu-figure-cell:min(40px,calc((100cqw-4px)/8))] lg:[--takuzu-figure-cell:56px]",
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
  const { handlePointerDown, handleContextMenu } =
    useTakuzuCellSecondaryClick();
  const { rowCount, columnCount } = example;
  const marks = getTakuzuExampleMarks(markedExample ?? example);
  const markTimingClassName =
    markedExample === undefined
      ? violationMarkTimingClassName
      : violationMarkImmediateTimingClassName;
  const cells = listTakuzuExampleCells(example);
  const interactive = onTapCell !== undefined;
  // 最初の姿から変わったマスを覚える。変わったことのあるマスの数字だけを現れさせ、最初の姿からある数字は、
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
        takuzuFigureFrameClassName,
        outlined &&
          "border-(--terminal-bezel-strong) shadow-[0_0_0_2px_var(--terminal-bezel-strong)]",
      )}
      style={{
        gridTemplateColumns: `repeat(${columnCount}, var(--takuzu-figure-cell))`,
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
              />
            </span>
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
            <span
              data-takuzu-tile={given ? "given" : "placed"}
              data-clear-wave-step={row}
              className="relative size-[80%] will-change-transform"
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
            {hinted ? (
              // 数字のあるマスでは、数字を隠さないよう指を右下の角に寄せる。
              <HowToPlayPressHint
                ground="dark"
                frame="inside"
                outline="square"
                pointer={cell === null ? "center" : "inside-corner"}
                gesture={pressGestures[pressDirection]}
                hoverPreview={
                  previewsHintTile && hintTile !== null ? (
                    <TakuzuCellFace
                      cell={hintTile}
                      given={false}
                      size="figure"
                    />
                  ) : undefined
                }
              />
            ) : null}
          </>
        );
        const cellClassName = cn(
          "relative flex aspect-square items-center justify-center",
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
            className={cn(cellClassName, takuzuCellButtonClassName)}
          >
            {content}
          </button>
        );
      })}
    </span>
  );

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center",
        terminalSceneColorClassName,
        cellSizeClassNames[size],
      )}
      style={{
        ...getCellSizeStyle(size, columnCount),
        ...(centeredInRowCount === undefined
          ? {}
          : { height: getBoardHeight(centeredInRowCount) }),
      }}
    >
      {grid}
    </span>
  );
}
