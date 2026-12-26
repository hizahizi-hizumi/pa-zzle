import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { playPartStyles } from "@/components/play-part-styles";
import { TutorialCue } from "@/components/TutorialCue";
import {
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
  TutorialSpotlight,
} from "@/components/TutorialSpotlight";
import { useTouchTap } from "@/components/touch-tap";
import { MAGIC_SQUARE_DISPLAY_NAME } from "@/games/magic-square/display-name";
import {
  getMagicSquareCellPosition,
  getMagicSquareLineCellIndices,
  getMagicSquareMagicSum,
  isSameMagicSquareLine,
  listMagicSquareLinesThroughCell,
  type MagicSquareBoard as MagicSquareBoardCells,
  type MagicSquareLine,
} from "@/games/magic-square/puzzle/board";
import {
  isMagicSquareGivenCell,
  type MagicSquareLineEvaluation,
  type MagicSquareLineStatus,
} from "@/games/magic-square/puzzle/rules";
import type { MagicSquareMemo } from "@/games/magic-square/puzzle/state";
import {
  getMagicSquareFaceArea,
  getMagicSquareFigureRatios,
  getMagicSquareFrameUnits,
  getMagicSquareLineSumArea,
  getMagicSquareRegionBands,
  getMagicSquareWholeRegion,
  isMagicSquareCellInRegion,
  isMagicSquareLineSumInRegion,
  MAGIC_SQUARE_CELL_SIZE_PROPERTY,
  type MagicSquareBoardRegion,
  type MagicSquareFigureRatios,
  scaleByMagicSquareCell,
} from "@/games/magic-square/ui/board/board-layout";
import {
  animateMagicSquareClear,
  MAGIC_SQUARE_CLEAR_HOLD_MS,
  MAGIC_SQUARE_CLEAR_STILL_HOLD_MS,
} from "@/games/magic-square/ui/board/clear-animation";
import { CellMemo } from "@/games/magic-square/ui/board/MagicSquareBoard/CellMemo";
import { DiagonalMark } from "@/games/magic-square/ui/board/MagicSquareBoard/DiagonalMark";
import { MagicSumHeading } from "@/games/magic-square/ui/board/MagicSquareBoard/MagicSumHeading";
import { RuleLines } from "@/games/magic-square/ui/board/MagicSquareBoard/RuleLines";
import { magicSquareTone } from "@/games/magic-square/ui/magic-square-tone";
import { playAnimations, playRejectionShake } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type MagicSquareCellCue = {
  cellIndex: number;
  recallId: number | null;
  pointer: boolean;
};

export type MagicSquareCellAcknowledgement = {
  cellIndex: number;
  id: number;
};

export type MagicSquareCellRejection = {
  id: number;
  cellIndex: number;
};

type MagicSquareBoardProps = {
  givens: MagicSquareBoardCells;

  board: MagicSquareBoardCells;

  memos?: readonly MagicSquareMemo[];

  lineEvaluations: readonly MagicSquareLineEvaluation[];
  selectedCellIndex: number | null;
  interactionDisabled: boolean;
  clearing: boolean;
  onSelectCell: (cellIndex: number) => void;
  onClearAnimationComplete: () => void;
  rejection?: MagicSquareCellRejection | null;

  cue?: MagicSquareCellCue | null;

  acknowledgement?: MagicSquareCellAcknowledgement | null;

  spotlightLines?: readonly MagicSquareLine[];

  /** 合った列の合計を薄くするか。そろった合計を読ませる場面では薄くしない。 */
  fadesMatchedSums?: boolean;

  region?: MagicSquareBoardRegion;

  renderCellOverlay?: (cellIndex: number) => ReactNode;
};

const SUM_MIN_FONT_PX = 14;

const cellShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-6%)" },
  { transform: "translateX(6%)" },
  { transform: "translateX(-3%)" },
  { transform: "translateX(0)" },
];

const violatedSumTagClassName = cn(
  playPartStyles.wrongFace,
  "h-[1.5em] min-w-[1.9em] rounded-full px-[0.2em]",
);

const lineSumClassNames = {
  incomplete: playPartStyles.given,
  matched: playPartStyles.given,
  unmatched: playPartStyles.wrong,
  overreached: playPartStyles.wrong,
} as const satisfies Record<MagicSquareLineStatus, string>;

export const magicSquareLineStatusPhrases = {
  incomplete: null,
  matched: "そろった",
  unmatched: "埋まって合計が合わない",
  overreached: "空きがあるのに合計に届いた",
} as const satisfies Record<MagicSquareLineStatus, string | null>;

function describeLine(line: MagicSquareLine): string {
  switch (line.kind) {
    case "row":
      return `${line.index + 1}行目`;
    case "column":
      return `${line.index + 1}列目`;
    case "diagonal":
      return line.from === "top-left" ? "左上からの斜め" : "右上からの斜め";
  }
}

function describeLineSum(
  line: MagicSquareLine,
  sum: number,
  status: MagicSquareLineStatus,
): string {
  const phrase = magicSquareLineStatusPhrases[status];
  const description = `${describeLine(line)}の合計 ${sum}`;
  return phrase === null ? description : `${description} ${phrase}`;
}

function getLineKey(line: MagicSquareLine): string {
  return line.kind === "diagonal"
    ? `diagonal-${line.from}`
    : `${line.kind}-${line.index}`;
}

function getCellFaceClassName(
  selected: boolean,
  onSelectedLine: boolean,
): string | null {
  if (selected) {
    return playPartStyles.selectedFace;
  }
  return onSelectedLine ? playPartStyles.relatedFace : null;
}

/** 盤の角に当たるマスだけを、盤の角の形に丸める。 */
function getCellRadius(
  row: number,
  column: number,
  region: MagicSquareBoardRegion,
): string {
  const top = row === region.row;
  const bottom = row === region.row + region.rowCount - 1;
  const left = column === region.column;
  const right = column === region.column + region.columnCount - 1;
  return [top && left, top && right, bottom && right, bottom && left]
    .map((corner) => (corner ? "var(--radius-lg)" : "0"))
    .join(" ");
}

/** 合計の面を、盤の面から離し、帯の外側にも広げない。 */
function getSumAreaPadding(
  line: MagicSquareLine,
  { sumGap, sideBand, sumBand }: MagicSquareFigureRatios,
): CSSProperties {
  const gap = scaleByMagicSquareCell(sumGap);
  const outside = scaleByMagicSquareCell(sideBand - sumBand);
  switch (line.kind) {
    case "row":
      return { paddingLeft: gap, paddingRight: outside };
    case "column":
      return { paddingTop: gap };
    case "diagonal":
      return line.from === "top-left"
        ? { paddingTop: gap, paddingLeft: gap, paddingRight: outside }
        : { paddingTop: gap, paddingRight: gap, paddingLeft: outside };
  }
}

function getLineSumFaceClassName(
  onSelectedLine: boolean,
  violated: boolean,
): string | null {
  if (!onSelectedLine) {
    return null;
  }
  // 選んだ列の面に違反の札を重ねると、札が面に沈んで違反が目立たなくなるので、面ごと違反の色にする。
  return violated ? playPartStyles.wrongFace : playPartStyles.relatedFace;
}

/** 札の角が斜めの印にかからないだけ、札にする合計を外へ寄せる。 */
const TAGGED_DIAGONAL_SUM_OUTSET = "0.3em";

function getDiagonalSumOffset(
  from: "top-left" | "top-right",
  ratios: MagicSquareFigureRatios,
  tagged: boolean,
): string {
  const { diagonalSum, sumBand, sumGap, sumFont } = ratios;
  const outward = scaleByMagicSquareCell(diagonalSum - (sumBand + sumGap) / 2);
  // 小さい盤で字を下限の大きさにした分、斜めの印に重ならないよう外へ離す。
  const enlarged = `max(0px, ${SUM_MIN_FONT_PX}px - ${scaleByMagicSquareCell(sumFont)})`;
  const outset = tagged ? TAGGED_DIAGONAL_SUM_OUTSET : "0px";
  return `calc((${outward} + ${enlarged} + ${outset}) * ${from === "top-left" ? 1 : -1})`;
}

function describeCell(
  row: number,
  column: number,
  cell: number | null,
  memo: MagicSquareMemo,
): string {
  const position = `${row + 1}行${column + 1}列`;
  if (cell !== null) {
    return `${position} ${cell}`;
  }
  return memo.length > 0
    ? `${position} 空き メモ ${memo.join(" ")}`
    : `${position} 空き`;
}

export function MagicSquareBoard({
  givens,
  board,
  memos,
  lineEvaluations,
  selectedCellIndex,
  interactionDisabled,
  clearing,
  onSelectCell,
  onClearAnimationComplete,
  rejection = null,
  cue = null,
  acknowledgement = null,
  spotlightLines = [],
  fadesMatchedSums = true,
  region: regionProp,
  renderCellOverlay,
}: MagicSquareBoardProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const cellFigureRefs = useRef(new Map<number, HTMLSpanElement>());
  // 復元された過去の操作の知らせでは揺らさない。
  const shownRejectionIdRef = useRef(rejection?.id ?? null);
  const { getTapHandlers } = useTouchTap();
  const { size } = board;
  const region = regionProp ?? getMagicSquareWholeRegion(size);
  const bands = getMagicSquareRegionBands(size, region);
  const units = getMagicSquareFrameUnits(size, region);
  const ratios = getMagicSquareFigureRatios(size);
  const spotlighting = spotlightLines.length > 0;
  function isSpotlit(line: MagicSquareLine) {
    return spotlightLines.some((spotlightLine) =>
      isSameMagicSquareLine(spotlightLine, line),
    );
  }
  // 覆いの下に列の薄い色が残ると、暗い覆いと混ざって濁り、どの列を抜いたのか読みにくくなる。
  const selectedLines = (
    selectedCellIndex === null
      ? []
      : listMagicSquareLinesThroughCell(size, selectedCellIndex)
  ).filter((line) => !spotlighting || isSpotlit(line));
  const selectedLineCells = new Set(
    selectedLines.flatMap((line) => getMagicSquareLineCellIndices(size, line)),
  );
  const faceArea = getMagicSquareFaceArea(size, region);
  const magicSum = getMagicSquareMagicSum(size);
  const spotlitCells = new Set(
    spotlightLines.flatMap((line) => getMagicSquareLineCellIndices(size, line)),
  );

  useLayoutEffect(() => {
    if (!rejection || shownRejectionIdRef.current === rejection.id) {
      return;
    }
    shownRejectionIdRef.current = rejection.id;
    playRejectionShake(
      cellFigureRefs.current.get(rejection.cellIndex),
      cellShakeKeyframes,
      { durationMs: 220, easing: "ease-out" },
    );
  }, [rejection]);

  useEffect(() => {
    if (!clearing) {
      return;
    }
    return playAnimations({
      animate() {
        const frame = frameRef.current;
        if (typeof frame?.animate !== "function") {
          return [];
        }
        return animateMagicSquareClear(frame, size);
      },
      completion: {
        type: "after-animations",
        holdMs: MAGIC_SQUARE_CLEAR_HOLD_MS,
      },
      reducedMotionHoldMs: MAGIC_SQUARE_CLEAR_STILL_HOLD_MS,
      unanimatedHoldMs: MAGIC_SQUARE_CLEAR_STILL_HOLD_MS,
      onFinished: onClearAnimationComplete,
    });
  }, [clearing, onClearAnimationComplete, size]);

  const frameStyle = {
    [MAGIC_SQUARE_CELL_SIZE_PROPERTY]: `min(calc(100cqw / ${units.columns}), calc(100cqh / ${units.rows}))`,
    width: scaleByMagicSquareCell(units.columns),
    height: scaleByMagicSquareCell(units.rows),
    gridTemplateColumns: [
      bands.left ? `${ratios.sideBand}fr` : null,
      `repeat(${region.columnCount}, 1fr)`,
      bands.right ? `${ratios.sideBand}fr` : null,
    ]
      .filter((track) => track !== null)
      .join(" "),
    gridTemplateRows: [
      bands.heading ? `${ratios.heading}fr` : null,
      `repeat(${region.rowCount}, 1fr)`,
      bands.bottom ? `${ratios.sumBand}fr` : null,
    ]
      .filter((track) => track !== null)
      .join(" "),
  } as CSSProperties;

  return (
    <div className="flex size-full items-center justify-center [container-type:size]">
      <div
        ref={frameRef}
        role="group"
        aria-label={`${MAGIC_SQUARE_DISPLAY_NAME}の盤面`}
        className="box-border grid touch-manipulation select-none font-sans [-webkit-touch-callout:none]"
        style={frameStyle}
      >
        {bands.heading && (
          <MagicSumHeading
            headingRatio={ratios.heading}
            magicSum={magicSum}
            gridColumn={faceArea.column}
          />
        )}
        <div
          className={cn("relative grid rounded-lg", playPartStyles.board)}
          style={{
            gridRow: faceArea.row,
            gridColumn: faceArea.column,
            gridTemplateColumns: `repeat(${region.columnCount}, 1fr)`,
            gridTemplateRows: `repeat(${region.rowCount}, 1fr)`,
          }}
          {...(spotlighting && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
        >
          {board.cells.map((cell, cellIndex) => {
            if (!isMagicSquareCellInRegion(size, cellIndex, region)) {
              return null;
            }
            const { row, column } = getMagicSquareCellPosition(size, cellIndex);
            const given = isMagicSquareGivenCell(givens, cellIndex);
            const selected = cellIndex === selectedCellIndex;
            const onSelectedLine = selectedLineCells.has(cellIndex);
            const memo = cell === null ? (memos?.[cellIndex] ?? []) : [];
            return (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号そのものが識別になる
                key={cellIndex}
                // キーボードの焦点の輪郭はマスの外へ出るので、焦点のあるマスを隣のマスより手前に描く。
                className="relative has-[:focus-visible]:z-10"
              >
                <button
                  type="button"
                  aria-label={describeCell(row, column, cell, memo)}
                  aria-pressed={selected}
                  data-given={given || undefined}
                  className={cn(
                    "group relative flex size-full items-center justify-center outline-none",
                    getCellFaceClassName(selected, onSelectedLine),
                  )}
                  style={{
                    borderRadius: getCellRadius(row, column, region),
                  }}
                  {...getTapHandlers(() => {
                    if (!interactionDisabled) {
                      onSelectCell(cellIndex);
                    }
                  })}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 hidden rounded-[inherit] outline-2 outline-offset-2 outline-ring group-focus-visible:block"
                  />
                  {/* 光は数の字の下に敷き、字を薄めない。 */}
                  {(["first", "second"] as const).map((layer) => (
                    <span
                      key={layer}
                      aria-hidden="true"
                      data-clear-glint={layer}
                      data-row={row}
                      data-column={column}
                      className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0"
                      style={{ backgroundColor: magicSquareTone.clearGlint }}
                    />
                  ))}
                  <span
                    // 面ごと揺らすと、隣のマスや盤の外にはみ出すので、数とメモだけを揺らす。
                    ref={(element) => {
                      if (!element) {
                        return;
                      }
                      cellFigureRefs.current.set(cellIndex, element);
                      return () => {
                        cellFigureRefs.current.delete(cellIndex);
                      };
                    }}
                    data-cell-figure=""
                    className="relative flex size-full items-center justify-center"
                  >
                    {cell !== null && (
                      <span
                        className={cn(
                          "leading-none",
                          given ? playPartStyles.given : playPartStyles.own,
                        )}
                        style={{
                          fontSize: scaleByMagicSquareCell(ratios.cellFont),
                        }}
                      >
                        {cell}
                      </span>
                    )}
                    {memo.length > 0 && (
                      <CellMemo memo={memo} fontRatio={ratios.memoFont} />
                    )}
                  </span>
                  {renderCellOverlay?.(cellIndex)}
                  {acknowledgement?.cellIndex === cellIndex && (
                    <TutorialCue
                      kind="acknowledgement"
                      id={acknowledgement.id}
                    />
                  )}
                  {cue?.cellIndex === cellIndex && (
                    <span className="pointer-events-none absolute inset-0">
                      {cue.pointer ? (
                        <TutorialCue
                          kind="pointer"
                          recallId={cue.recallId}
                          placement="center"
                        />
                      ) : (
                        <TutorialCue kind="mark" recallId={cue.recallId} />
                      )}
                    </span>
                  )}
                </button>
                <TutorialSpotlight
                  active={spotlitCells.has(cellIndex)}
                  className="inset-0"
                />
              </div>
            );
          })}
          <RuleLines
            rowCount={region.rowCount}
            columnCount={region.columnCount}
          />
        </div>
        {lineEvaluations.map(({ line, sum, status }) => {
          if (!isMagicSquareLineSumInRegion(size, line, region)) {
            return null;
          }
          const area = getMagicSquareLineSumArea(size, line, region);
          const onSelectedLine = selectedLines.some((selectedLine) =>
            isSameMagicSquareLine(selectedLine, line),
          );
          const diagonalFrom = line.kind === "diagonal" ? line.from : null;
          const violated = status === "unmatched" || status === "overreached";
          const tagged = violated && !onSelectedLine;
          const dimmed = spotlighting && !isSpotlit(line);
          const faded =
            status === "matched" &&
            fadesMatchedSums &&
            !(spotlighting && isSpotlit(line));
          return (
            <div
              key={getLineKey(line)}
              // 合計は盤の外の地に置かれるので、覆わずに字を薄くする。覆うと、地の上に板があるように見える。
              // 盤の覆いと同じ時間で戻し、盤より先に濃くならないようにする。
              className={cn(
                "relative transition-opacity duration-(--duration-normal) ease-standard motion-reduce:transition-none",
                // 合った合計はもともと薄いので、ほかの合計と同じ薄さに見える所で止める。
                dimmed && (faded ? "opacity-60" : "opacity-40"),
              )}
              style={{
                gridRow: area.row,
                gridColumn: area.column,
                ...getSumAreaPadding(line, ratios),
              }}
            >
              <span className="sr-only">
                {describeLineSum(line, sum, status)}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "relative flex size-full items-center justify-center rounded-md",
                  getLineSumFaceClassName(onSelectedLine, violated),
                )}
              >
                <span
                  data-line-kind={line.kind}
                  className={cn(
                    "flex items-center justify-center leading-none",
                    lineSumClassNames[status],
                    tagged && violatedSumTagClassName,
                  )}
                  style={{
                    color: faded ? magicSquareTone.matchedSum : undefined,
                    fontSize: `max(${SUM_MIN_FONT_PX}px, ${scaleByMagicSquareCell(ratios.sumFont)})`,
                    translate:
                      diagonalFrom === null
                        ? undefined
                        : getDiagonalSumOffset(diagonalFrom, ratios, tagged),
                  }}
                >
                  <span className="[text-box:trim-both_cap_alphabetic]">
                    {sum}
                  </span>
                </span>
              </span>
              {diagonalFrom && (
                <DiagonalMark from={diagonalFrom} ratios={ratios} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
