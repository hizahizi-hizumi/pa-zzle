import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";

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
  isMagicSquareLineViolation,
  type MagicSquareLineEvaluation,
  type MagicSquareLineStatus,
} from "@/games/magic-square/puzzle/rules";
import type { MagicSquareMemo } from "@/games/magic-square/puzzle/state";
import {
  getMagicSquareFrameUnits,
  getMagicSquareLineSumArea,
  getMagicSquareRegionBands,
  getMagicSquareSlabArea,
  getMagicSquareSumBandRatio,
  getMagicSquareWholeRegion,
  isMagicSquareCellInRegion,
  isMagicSquareLineSumInRegion,
  MAGIC_SQUARE_CELL_INSET_RATIO,
  MAGIC_SQUARE_CELL_SIZE_PROPERTY,
  MAGIC_SQUARE_MAGIC_SUM_AREA,
  MAGIC_SQUARE_SLAB_RIM_RATIO,
  type MagicSquareBoardRegion,
  scaleByMagicSquareCell,
} from "@/games/magic-square/ui/board/board-layout";
import {
  animateMagicSquareClear,
  MAGIC_SQUARE_CLEAR_HOLD_MS,
  MAGIC_SQUARE_CLEAR_STILL_HOLD_MS,
} from "@/games/magic-square/ui/board/clear-animation";
import { CellMemo } from "@/games/magic-square/ui/board/MagicSquareBoard/CellMemo";
import { DiagonalMark } from "@/games/magic-square/ui/board/MagicSquareBoard/DiagonalMark";
import { magicSquareTone } from "@/games/magic-square/ui/magic-square-tone";
import { playAnimations, playRejectionShake } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * チュートリアルで次に押すマスに付ける印。`recallId` は `TutorialCue` と同じ。
 * `pointer` は押すしぐさの指を添えるか。指がマスの周りの数（決め手）を隠す手順では添えない。
 */
export type MagicSquareCellCue = {
  cellIndex: number;
  recallId: number | null;
  pointer: boolean;
};

/** チュートリアルで、手順を終えた手のマスに返す合図。`id` が変わるたびにやり直す。 */
export type MagicSquareCellAcknowledgement = {
  cellIndex: number;
  id: number;
};

/** 受け付けなかった操作の知らせ。`id` が変わるたびに、そのマスを揺らす。 */
export type MagicSquareCellRejection = {
  id: number;
  cellIndex: number;
};

type MagicSquareBoardProps = {
  givens: MagicSquareBoardCells;
  /** 最初から置いてある数を含む今の盤面。 */
  board: MagicSquareBoardCells;
  /** マスごとのメモ。渡さなければ、どのマスにもメモを描かない。 */
  memos?: readonly MagicSquareMemo[];
  /** 並びは `listMagicSquareLines` と同じ。 */
  lineEvaluations: readonly MagicSquareLineEvaluation[];
  selectedCellIndex: number | null;
  interactionDisabled: boolean;
  clearing: boolean;
  onSelectCell: (cellIndex: number) => void;
  onClearAnimationComplete: () => void;
  rejection?: MagicSquareCellRejection | null;
  /** チュートリアルだけが渡す。渡さなければ本番と同じに描く。 */
  cue?: MagicSquareCellCue | null;
  /** チュートリアルだけが渡す。 */
  acknowledgement?: MagicSquareCellAcknowledgement | null;
  /**
   * チュートリアルで、覆いから抜いて元の明るさで見せる列（決め手）。列のマスと端の合計、そろえる合計を抜く。
   * 渡さないか空なら覆わない。覆っている間は、選んだマスを通る列の薄い色を、抜いた列にだけ付ける。
   */
  spotlightLines?: readonly MagicSquareLine[];
  /**
   * 遊び方だけが渡す。描くマスの範囲。範囲を描くときは、範囲の行の合計を右の帯に、範囲の縦の列の合計を下の帯に、
   * そろえる合計を左の帯に、範囲がその端の列や行を含むときだけ描く（`getMagicSquareRegionBands`）。斜めの合計は、
   * 置く角の帯を2つとも描くときだけ描く。渡さなければ盤面の全体を描く。
   */
  region?: MagicSquareBoardRegion;
  /** 遊び方だけが渡す。マスの上に重ねる物（押す所の手がかり）。マスのボタンの中に置く。 */
  renderCellOverlay?: (cellIndex: number) => ReactNode;
};

/** マスの一辺に対する、角丸と字の大きさ。 */
const SLAB_RADIUS_RATIO = 0.16;
const CELL_RADIUS_RATIO = 0.12;
/** 選んだマスの縁の太さ。チュートリアルの印は、この内側に置く。 */
const SELECTION_OUTLINE_WIDTH_PX = 3;
const CELL_FONT_RATIO = 0.42;
const SUM_FONT_RATIO = 0.34;
const MAGIC_SUM_LABEL_FONT_RATIO = 0.22;
const MAGIC_SUM_LABEL_MIN_FONT_PX = 10;
/** 選んだ列の合計の下に敷く地の、枠からの退き。 */
const SELECTED_SUM_INSET_RATIO = 0.1;
/** 斜めの合計を、刻みの線の分だけ角の外へ寄せる幅。 */
const DIAGONAL_SUM_OFFSET_RATIO = 0.07;

const cellShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-6%)" },
  { transform: "translateX(6%)" },
  { transform: "translateX(-3%)" },
  { transform: "translateX(0)" },
];

const lineSumColors = {
  incomplete: magicSquareTone.sumInk,
  matched: magicSquareTone.matched,
  unmatched: magicSquareTone.violated,
  overreached: magicSquareTone.violated,
} as const satisfies Record<MagicSquareLineStatus, string>;

/**
 * 読み上げで、色と波線の代わりに伝える列の状態。そろっていないだけの列には付けない。
 * 遊び方の例も、赤くなった列のわけをこの言葉で言う。
 */
export const magicSquareLineStatusPhrases = {
  incomplete: null,
  matched: "そろった",
  unmatched: "埋まって合計が合わない",
  overreached: "空きがあるのに合計に届いた",
} as const satisfies Record<MagicSquareLineStatus, string | null>;

const selectedLineImage = `linear-gradient(${magicSquareTone.selectedLine}, ${magicSquareTone.selectedLine})`;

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

/**
 * マスの面。空きはくぼみ、置いた数はくぼみに収めた札、最初から置いてある数は盤の面に刻んだ字で、面を持たない。
 * 選んだマスを通る列では、面にも列の薄い色を重ねる。
 */
function getCellFaceStyle(
  kind: "empty" | "placed" | "given",
  onSelectedLine: boolean,
): CSSProperties {
  const lineImage = onSelectedLine ? selectedLineImage : undefined;
  switch (kind) {
    case "empty":
      return {
        backgroundColor: magicSquareTone.recess,
        backgroundImage: lineImage,
        boxShadow: `inset 0 ${scaleByMagicSquareCell(0.05)} ${scaleByMagicSquareCell(0.08)} rgba(43,39,34,0.32), inset 0 -1px 0 rgba(255,255,255,0.3)`,
      };
    case "placed":
      return {
        backgroundColor: magicSquareTone.tablet,
        backgroundImage: lineImage,
        boxShadow: `inset 0 -${scaleByMagicSquareCell(0.05)} 0 rgba(43,39,34,0.14), 0 ${scaleByMagicSquareCell(0.03)} ${scaleByMagicSquareCell(0.05)} rgba(43,39,34,0.38)`,
      };
    case "given":
      return {};
  }
}

/** 合計を置く枠のうち、盤の面に接する辺。 */
type MagicSquareSlabSides = { top: boolean; right: boolean; left: boolean };

const magicSumSlabSides: MagicSquareSlabSides = {
  top: false,
  right: true,
  left: false,
};

function getLineSumSlabSides(line: MagicSquareLine): MagicSquareSlabSides {
  switch (line.kind) {
    case "row":
      return { top: false, right: false, left: true };
    case "column":
      return { top: true, right: false, left: false };
    case "diagonal":
      return line.from === "top-left"
        ? { top: true, right: false, left: true }
        : { top: true, right: true, left: false };
  }
}

/**
 * 合計を置く枠の内側の余白。盤の縁は帯へ張り出すので、盤の面に接する辺にはその分の余白を取り、
 * 合計の字を帯のうち盤の縁から外の所の中央に置く。
 */
function getSumAreaPadding({ top, right, left }: MagicSquareSlabSides): string {
  const rim = scaleByMagicSquareCell(MAGIC_SQUARE_SLAB_RIM_RATIO);
  return [top ? rim : "0", right ? rim : "0", "0", left ? rim : "0"].join(" ");
}

/** 選んだ列の合計の下に敷く地の、枠からの退き。盤の面に接する辺では、盤の縁が張り出す分も退き、地を盤の縁に付けない。 */
function getSelectedSumInset({
  top,
  right,
  left,
}: MagicSquareSlabSides): string {
  function inset(onSlab: boolean): string {
    return scaleByMagicSquareCell(
      SELECTED_SUM_INSET_RATIO + (onSlab ? MAGIC_SQUARE_SLAB_RIM_RATIO : 0),
    );
  }
  return [inset(top), inset(right), inset(false), inset(left)].join(" ");
}

/** 斜めの合計と、その下に敷く選んだ列の色を寄せる向き。どちらも盤の角から離れる向きで、下へは同じ幅だけ寄せる。 */
function getDiagonalSumOffset(from: "top-left" | "top-right"): string {
  const horizontal =
    from === "top-left"
      ? DIAGONAL_SUM_OFFSET_RATIO
      : -DIAGONAL_SUM_OFFSET_RATIO;
  return `${scaleByMagicSquareCell(horizontal)} ${scaleByMagicSquareCell(DIAGONAL_SUM_OFFSET_RATIO)}`;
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
  region: regionProp,
  renderCellOverlay,
}: MagicSquareBoardProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const cellElementRefs = useRef(new Map<number, HTMLButtonElement>());
  // 同じ知らせは描き直しても一度だけ揺らす。描き始めにある知らせは、再読み込みで戻した前の操作なので揺らさない。
  const shownRejectionIdRef = useRef(rejection?.id ?? null);
  const { getTapHandlers } = useTouchTap();
  const { size } = board;
  const region = regionProp ?? getMagicSquareWholeRegion(size);
  const bands = getMagicSquareRegionBands(size, region);
  const units = getMagicSquareFrameUnits(size, region);
  const bandRatio = getMagicSquareSumBandRatio(size);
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
  const slabArea = getMagicSquareSlabArea(size, region);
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
      cellElementRefs.current.get(rejection.cellIndex),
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
    paddingTop: scaleByMagicSquareCell(MAGIC_SQUARE_SLAB_RIM_RATIO),
    gridTemplateColumns: [
      bands.left ? `${bandRatio}fr` : null,
      `repeat(${region.columnCount}, 1fr)`,
      bands.right ? `${bandRatio}fr` : null,
    ]
      .filter((track) => track !== null)
      .join(" "),
    gridTemplateRows: [
      `repeat(${region.rowCount}, 1fr)`,
      bands.bottom ? `${bandRatio}fr` : null,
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
        {...(spotlighting && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      >
        {bands.left && (
          <div
            className="relative flex flex-col items-center justify-center leading-none"
            style={{
              gridRow: MAGIC_SQUARE_MAGIC_SUM_AREA.row,
              gridColumn: MAGIC_SQUARE_MAGIC_SUM_AREA.column,
              padding: getSumAreaPadding(magicSumSlabSides),
            }}
          >
            <TutorialSpotlight active={spotlighting} className="inset-0" />
            <span className="sr-only">{`そろえる合計 ${magicSum}`}</span>
            <span
              aria-hidden="true"
              style={{
                color: magicSquareTone.magicSumLabel,
                fontSize: `max(${MAGIC_SUM_LABEL_MIN_FONT_PX}px, ${scaleByMagicSquareCell(MAGIC_SUM_LABEL_FONT_RATIO)})`,
              }}
            >
              合計
            </span>
            <span
              aria-hidden="true"
              data-magic-sum=""
              className="font-bold tabular-nums"
              style={{
                color: magicSquareTone.givenInk,
                fontSize: scaleByMagicSquareCell(SUM_FONT_RATIO),
                marginTop: scaleByMagicSquareCell(0.06),
              }}
            >
              {magicSum}
            </span>
          </div>
        )}
        <div
          className="grid"
          style={{
            gridRow: slabArea.row,
            gridColumn: slabArea.column,
            gridTemplateColumns: `repeat(${region.columnCount}, 1fr)`,
            gridTemplateRows: `repeat(${region.rowCount}, 1fr)`,
            margin: scaleByMagicSquareCell(-MAGIC_SQUARE_SLAB_RIM_RATIO),
            padding: scaleByMagicSquareCell(MAGIC_SQUARE_SLAB_RIM_RATIO),
            borderRadius: scaleByMagicSquareCell(SLAB_RADIUS_RATIO),
            backgroundColor: magicSquareTone.slab,
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -1px 0 rgba(43,39,34,0.12), 0 1px 3px rgba(43,39,34,0.22)",
          }}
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
            const faceKind =
              cell === null ? "empty" : given ? "given" : "placed";
            return (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号そのものが識別になる
                key={cellIndex}
                // キーボードの焦点の輪郭はマスの外へ出るので、焦点のあるマスを隣のマスより手前に描く。
                className="relative has-[:focus-visible]:z-10"
                style={{
                  padding: scaleByMagicSquareCell(
                    MAGIC_SQUARE_CELL_INSET_RATIO,
                  ),
                  backgroundImage: onSelectedLine
                    ? selectedLineImage
                    : undefined,
                }}
              >
                <button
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
                  aria-label={describeCell(row, column, cell, memo)}
                  aria-pressed={selected}
                  data-given={given || undefined}
                  className="group relative flex size-full items-center justify-center outline-none"
                  style={{
                    ...getCellFaceStyle(faceKind, onSelectedLine),
                    borderRadius: scaleByMagicSquareCell(CELL_RADIUS_RATIO),
                    outline: selected
                      ? `${SELECTION_OUTLINE_WIDTH_PX}px solid ${magicSquareTone.selection}`
                      : undefined,
                    outlineOffset: selected ? "-1px" : undefined,
                  }}
                  {...getTapHandlers(() => {
                    if (!interactionDisabled) {
                      onSelectCell(cellIndex);
                    }
                  })}
                >
                  {/* キーボードの焦点は、ほかの押す物と同じく縁から間を空けた輪郭で示す。選んだ縁はマスの内側に描くので、選んだマスでも重ならない。 */}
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
                  {cell !== null && (
                    <span
                      className={cn(
                        "relative tabular-nums leading-none",
                        given ? "font-bold" : "font-semibold",
                      )}
                      style={{
                        color: given
                          ? magicSquareTone.givenInk
                          : magicSquareTone.placedInk,
                        fontSize: scaleByMagicSquareCell(CELL_FONT_RATIO),
                        textShadow: given
                          ? "0 1px 0 rgba(255,255,255,0.4)"
                          : undefined,
                      }}
                    >
                      {cell}
                    </span>
                  )}
                  {memo.length > 0 && <CellMemo memo={memo} />}
                  {renderCellOverlay?.(cellIndex)}
                  {acknowledgement?.cellIndex === cellIndex && (
                    <TutorialCue
                      kind="acknowledgement"
                      id={acknowledgement.id}
                    />
                  )}
                  {cue?.cellIndex === cellIndex && (
                    // 選んだマスの印は、選んだ縁を覆わないよう、縁の内側に置く。
                    <span
                      className="pointer-events-none absolute rounded-[inherit]"
                      style={{
                        inset: selected ? SELECTION_OUTLINE_WIDTH_PX : 0,
                      }}
                    >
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
                {/* 最初から置いてある数は盤の面に刻んだ字で面を持たないので、列は盤の面ごと、マスの枠の形で抜く。 */}
                <TutorialSpotlight
                  active={spotlitCells.has(cellIndex)}
                  className="inset-0"
                />
              </div>
            );
          })}
        </div>
        {lineEvaluations.map(({ line, sum, status }) => {
          if (!isMagicSquareLineSumInRegion(size, line, region)) {
            return null;
          }
          const area = getMagicSquareLineSumArea(size, line, region);
          const violated = isMagicSquareLineViolation(status);
          const onSelectedLine = selectedLines.some((selectedLine) =>
            isSameMagicSquareLine(selectedLine, line),
          );
          const spotlit = isSpotlit(line);
          const diagonalFrom = line.kind === "diagonal" ? line.from : null;
          const slabSides = getLineSumSlabSides(line);
          const sumOffset =
            diagonalFrom === null
              ? undefined
              : getDiagonalSumOffset(diagonalFrom);
          return (
            <div
              key={getLineKey(line)}
              className="relative flex items-center justify-center"
              style={{
                gridRow: area.row,
                gridColumn: area.column,
                padding: getSumAreaPadding(slabSides),
              }}
            >
              {/* 列の端の合計は、合計を置く枠ごと抜く。 */}
              <TutorialSpotlight active={spotlit} className="inset-0" />
              {onSelectedLine && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute"
                  style={{
                    inset: getSelectedSumInset(slabSides),
                    translate: sumOffset,
                    borderRadius: scaleByMagicSquareCell(CELL_RADIUS_RATIO),
                    backgroundColor: magicSquareTone.selectedLine,
                  }}
                />
              )}
              {diagonalFrom && <DiagonalMark from={diagonalFrom} />}
              <span className="sr-only">
                {describeLineSum(line, sum, status)}
              </span>
              <span
                aria-hidden="true"
                data-line-kind={line.kind}
                className={cn(
                  "relative font-semibold tabular-nums leading-none",
                  violated &&
                    "underline decoration-wavy decoration-[0.08em] underline-offset-[0.22em]",
                )}
                style={{
                  color: lineSumColors[status],
                  fontSize: scaleByMagicSquareCell(SUM_FONT_RATIO),
                  translate: sumOffset,
                }}
              >
                {sum}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
