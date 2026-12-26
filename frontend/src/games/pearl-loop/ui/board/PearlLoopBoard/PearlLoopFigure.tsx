import { useLayoutEffect, useMemo, useRef } from "react";

import type {
  PearlLoopBoard,
  PearlLoopPearl,
} from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { getPearlLoopEdgeCells } from "@/games/pearl-loop/puzzle/grid";
import { findPearlLoopOnlyLoop } from "@/games/pearl-loop/puzzle/loop";
import {
  findPearlLoopFinishedLoop,
  type PearlLoopBoardStatus,
} from "@/games/pearl-loop/puzzle/rules";
import {
  BOARD_MARGIN,
  getCellCenter,
  getEdgeCenter,
  PEARL_RADIUS,
} from "@/games/pearl-loop/ui/board/board-geometry";
import { playConstellationClear } from "@/games/pearl-loop/ui/board/constellation-clear";
import { getConstellationPath } from "@/games/pearl-loop/ui/board/constellation-lines";
import { useChangeResponse } from "@/games/pearl-loop/ui/board/PearlLoopBoard/use-change-response";
import { useThreadGrowth } from "@/games/pearl-loop/ui/board/PearlLoopBoard/use-thread-growth";
import {
  getThreadPath,
  listThreadTrails,
  type ThreadTrail,
} from "@/games/pearl-loop/ui/board/thread-path";
import { recedeIntoSky, skyColors } from "@/games/pearl-loop/ui/sky-colors";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * - `clearing`: 完成した輪を星座の姿にする、クリア演出の途中
 * - `finished-loop`: 答えの輪を、マスの点と縁取りを残したまま見せる姿
 * - `constellation`: 演出を終えた姿
 */
export type PearlLoopBoardStage =
  | "playing"
  | "clearing"
  | "finished-loop"
  | "constellation";

type PearlLoopFigureProps = {
  board: PearlLoopBoard;
  edgeStates: PearlLoopEdgeStates;
  /** なぞっている途中で、離すと消える糸。 */
  erasingEdges: readonly number[];
  status: PearlLoopBoardStatus;
  stage: PearlLoopBoardStage;
  /** 押すと変わる境目。 */
  highlightedEdge: number | null;
  focusedCell: number | null;
  onClearAnimationComplete: () => void;
};

/** マスの一辺を 1 とした寸法。 */
const CELL_DOT_RADIUS = 0.048;
const THREAD_WIDTH = 0.11;
const PEARL_SHINE_PATH = "M-0.196 -0.091A0.216 0.216 0 0 1 -0.091 -0.196";
const PEARL_SHINE_WIDTH = 0.055;
const rims = {
  satisfied: { radius: 0.387, width: 0.05 },
  /** 縁取りの青と明るさが近いので、太さでも見分けられるようにする。 */
  broken: { radius: 0.3925, width: 0.065 },
} as const;
const BRANCHING_DOT_RADIUS = 0.15;
/** 隣り合う真珠の赤い縁取りにも触れない長さ。 */
const CROSS_REACH = 0.058;
const CROSS_WIDTH = 0.042;
/** 押すと消える物を、残して見せる濃さ。 */
const ERASE_PREVIEW_OPACITY = 0.4;
const ERASE_VEIL_REACH = 0.2;
/** 真珠の縁に掛からない長さ。 */
const ERASE_VEIL_REACH_TO_PEARL = 0.075;
const FOCUS_INSET = 0.05;
const FOCUS_WIDTH = 0.05;
/** 隣り合う真珠の間にも短く残るだけ、真珠の手前で途切れさせる。 */
const constellationLine = { gap: 0.4, width: 0.06 } as const;

const THREAD_COLOR = "var(--play-own-color)";
const CROSS_COLOR = "var(--play-mark)";
const VIOLATION_COLOR = "var(--play-wrong)";
const PEARL_OUTLINE_COLOR = "var(--play-line-color)";

const pearlColors = {
  white: {
    fill: "white-pearl",
    shine: "white-pearl-shine",
    recededPercent: 45,
  },
  black: {
    fill: "black-pearl",
    shine: "black-pearl-shine",
    // 残った糸より弱く見える濃さ。
    recededPercent: 35,
  },
} as const satisfies Record<PearlLoopPearl, object>;

export function PearlLoopFigure({
  board,
  edgeStates,
  erasingEdges,
  status,
  stage,
  highlightedEdge,
  focusedCell,
  onClearAnimationComplete,
}: PearlLoopFigureProps) {
  const figureRef = useRef<SVGSVGElement>(null);
  const { columns, rows } = board;
  const clearing = stage === "clearing";
  const settled =
    stage === "constellation" || (clearing && prefersReducedMotion());
  const trails = useMemo(
    () => listThreadTrails(board, edgeStates),
    [board, edgeStates],
  );
  const loopCells = useMemo(
    () =>
      clearing || settled
        ? (findPearlLoopOnlyLoop(board, edgeStates) ?? [])
        : [],
    [board, clearing, edgeStates, settled],
  );
  const lastDrawnRef = useThreadGrowth(
    figureRef,
    board,
    edgeStates,
    trails,
    settled,
  );
  useChangeResponse(figureRef, { board, edgeStates, erasingEdges, status });

  useLayoutEffect(() => {
    if (!clearing || figureRef.current === null) {
      return;
    }
    return playConstellationClear(figureRef.current, {
      board,
      loopCells,
      lastDrawn: lastDrawnRef.current,
      lineShapes: {
        from: { gap: PEARL_RADIUS, width: THREAD_WIDTH },
        to: constellationLine,
      },
      onFinished: onClearAnimationComplete,
    });
  }, [board, clearing, lastDrawnRef, loopCells, onClearAnimationComplete]);

  const finishedLoopCells = new Set(findPearlLoopFinishedLoop(status));
  // 残った糸へ目が行くよう、でき上がった輪の側を退かせる。
  const loopReceded = finishedLoopCells.size > 0;
  // 輪の外に糸が残っているだけの輪は、全部の真珠を通っているので赤くしない。
  const violatedLoopCells = new Set(
    status.prematureLoops.flatMap(({ cells, reason }) =>
      reason === "missed-pearl" ? cells : [],
    ),
  );
  const highlightedState =
    highlightedEdge === null ? null : (edgeStates[highlightedEdge] ?? null);
  const erasingTrails = listThreadTrails(
    board,
    erasingEdges.reduce(
      (states, edge) => states.with(edge, "thread"),
      createEmptyPearlLoopEdgeStates(board),
    ),
  );
  const threadedCells = new Set(
    [...trails, ...erasingTrails].flatMap(({ cells }) => cells),
  );
  const recededThreadColor = recedeIntoSky(THREAD_COLOR, 40);
  const pearls = board.pearls.flatMap((pearl, cell) => {
    if (pearl === null) {
      return [];
    }
    const { fill, shine, recededPercent } = pearlColors[pearl];
    return [
      {
        cell,
        ...getCellCenter(board, cell),
        state: status.pearlStates[cell] ?? "pending",
        fill: loopReceded
          ? recedeIntoSky(skyColors[fill], recededPercent)
          : skyColors[fill],
        shine: loopReceded
          ? recedeIntoSky(skyColors[shine], recededPercent)
          : skyColors[shine],
        outline: loopReceded
          ? recedeIntoSky(PEARL_OUTLINE_COLOR, recededPercent)
          : PEARL_OUTLINE_COLOR,
      },
    ];
  });

  function getTrailPath({ cells, closed }: ThreadTrail): string {
    return getThreadPath(
      cells.map((cell) => getCellCenter(board, cell)),
      closed,
    );
  }

  function renderTrail(trail: ThreadTrail) {
    const [start = -1] = trail.cells;
    const violated = trail.closed && violatedLoopCells.has(start);
    const loose = loopReceded && !finishedLoopCells.has(start);
    const cells = trail.cells.join(" ");
    return (
      <g
        // 演出が書き換えた線を、次の場面へ残さない。
        key={`${stage} ${cells}`}
        data-thread={cells}
        data-violated={violated || undefined}
        data-loose={loose || undefined}
        stroke={
          violated
            ? VIOLATION_COLOR
            : loopReceded && !loose
              ? recededThreadColor
              : THREAD_COLOR
        }
      >
        <path data-line d={getTrailPath(trail)} />
      </g>
    );
  }

  function renderRim({ cell, x, y, state }: (typeof pearls)[number]) {
    if (state === "pending" || settled) {
      return null;
    }
    const { radius, width } = rims[state];
    return (
      <circle
        data-rim={cell}
        data-clear-fade
        cx={x}
        cy={y}
        r={radius}
        stroke={
          state === "broken"
            ? VIOLATION_COLOR
            : loopReceded
              ? recededThreadColor
              : THREAD_COLOR
        }
        strokeWidth={width}
        fill="none"
        className="origin-center [transform-box:fill-box]"
      />
    );
  }

  function renderCross(edge: number, preview: boolean) {
    const { x, y } = getEdgeCenter(board, edge);
    const erasing = !preview && edge === highlightedEdge;
    return (
      <path
        key={edge}
        data-cross={preview ? undefined : edge}
        data-cross-preview={preview ? edge : undefined}
        data-erase-preview={erasing ? edge : undefined}
        d={`M${x - CROSS_REACH} ${y - CROSS_REACH}L${x + CROSS_REACH} ${y + CROSS_REACH}M${x + CROSS_REACH} ${y - CROSS_REACH}L${x - CROSS_REACH} ${y + CROSS_REACH}`}
        stroke={loopReceded ? recedeIntoSky(CROSS_COLOR, 40) : CROSS_COLOR}
        strokeWidth={CROSS_WIDTH}
        strokeLinecap="round"
        fill="none"
        opacity={preview ? 0.45 : erasing ? ERASE_PREVIEW_OPACITY : undefined}
      />
    );
  }

  /** 押すと消えることを、消える所の糸を薄くして示す。背景は2色なので、糸の外へははみ出させない。 */
  function renderEraseVeil(edge: number) {
    const center = getEdgeCenter(board, edge);
    const [from = center, to = center] = getPearlLoopEdgeCells(board, edge).map(
      (cell) => {
        const { x, y } = getCellCenter(board, cell);
        const reach =
          board.pearls[cell] === null
            ? ERASE_VEIL_REACH
            : ERASE_VEIL_REACH_TO_PEARL;
        return {
          x: center.x + (x - center.x) * 2 * reach,
          y: center.y + (y - center.y) * 2 * reach,
        };
      },
    );
    return (
      <line
        data-erase-preview={edge}
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        strokeWidth={THREAD_WIDTH}
        opacity={1 - ERASE_PREVIEW_OPACITY}
        className="stroke-play-ground"
      />
    );
  }

  return (
    <svg
      ref={figureRef}
      aria-hidden="true"
      viewBox={`${-BOARD_MARGIN} ${-BOARD_MARGIN} ${columns + BOARD_MARGIN * 2} ${rows + BOARD_MARGIN * 2}`}
      className="block size-full"
    >
      {!settled && (
        <g data-clear-fade fill={skyColors["cell-dot"]}>
          {board.pearls.map((pearl, cell) => {
            if (pearl !== null || threadedCells.has(cell)) {
              return null;
            }
            const { x, y } = getCellCenter(board, cell);
            return (
              <circle
                key={`${x} ${y}`}
                data-cell-dot={cell}
                cx={x}
                cy={y}
                r={CELL_DOT_RADIUS}
              />
            );
          })}
        </g>
      )}
      <g strokeWidth={THREAD_WIDTH} strokeLinecap="round" fill="none">
        <g data-vanishing stroke={THREAD_COLOR} />
        <g stroke={THREAD_COLOR} opacity={ERASE_PREVIEW_OPACITY}>
          {erasingTrails.map((trail) => (
            <path
              key={trail.cells.join(" ")}
              data-erasing={trail.cells.join(" ")}
              d={getTrailPath(trail)}
            />
          ))}
        </g>
        {settled ? (
          <path
            data-constellation
            d={getConstellationPath(board, loopCells, constellationLine.gap)}
            strokeWidth={constellationLine.width}
            stroke={THREAD_COLOR}
          />
        ) : (
          trails.map(renderTrail)
        )}
      </g>
      {highlightedEdge !== null &&
        highlightedState === "thread" &&
        renderEraseVeil(highlightedEdge)}
      {/* 真珠の上の枝分かれは、赤い縁取りが示す。 */}
      {status.branchingCells
        .filter((cell) => board.pearls[cell] === null)
        .map((cell) => ({ cell, ...getCellCenter(board, cell) }))
        .map(({ cell, x, y }) => (
          <circle
            key={cell}
            data-branching={cell}
            cx={x}
            cy={y}
            r={BRANCHING_DOT_RADIUS}
            fill={VIOLATION_COLOR}
          />
        ))}
      {pearls.map((pearl) => (
        <g
          key={pearl.cell}
          data-pearl={pearl.cell}
          data-pearl-state={pearl.state}
          className="origin-center [transform-box:fill-box]"
        >
          {renderRim(pearl)}
          <circle
            cx={pearl.x}
            cy={pearl.y}
            r={PEARL_RADIUS}
            fill={pearl.fill}
            stroke={pearl.outline}
            vectorEffect="non-scaling-stroke"
            className="stroke-(length:--border-width-play-line)"
          />
          <path
            d={PEARL_SHINE_PATH}
            transform={`translate(${pearl.x} ${pearl.y})`}
            stroke={pearl.shine}
            strokeWidth={PEARL_SHINE_WIDTH}
            strokeLinecap="round"
            fill="none"
          />
        </g>
      ))}
      {highlightedEdge !== null &&
        highlightedState === null &&
        renderCross(highlightedEdge, true)}
      {!settled && stage !== "finished-loop" && (
        <g data-clear-fade>
          {edgeStates.map((state, edge) =>
            state === "cross" ? renderCross(edge, false) : null,
          )}
        </g>
      )}
      {focusedCell !== null && (
        <rect
          data-focused-cell={focusedCell}
          x={(focusedCell % columns) + FOCUS_INSET}
          y={Math.floor(focusedCell / columns) + FOCUS_INSET}
          width={1 - FOCUS_INSET * 2}
          height={1 - FOCUS_INSET * 2}
          rx={0.12}
          stroke={skyColors.focus}
          strokeWidth={FOCUS_WIDTH}
          fill="none"
        />
      )}
    </svg>
  );
}
