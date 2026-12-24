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
import {
  nightSkyColors,
  recedeIntoSky,
} from "@/games/pearl-loop/ui/night-sky-colors";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * - `clearing`: 完成した輪を星座の姿にする、クリア演出の途中
 * - `finished-loop`: 答えの輪を、マス目を残したまま見せる姿
 * - `constellation`: 演出を終えた姿
 */
export type PearlLoopFigureStage =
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
  stage: PearlLoopFigureStage;
  /** 押すと変わる境目。 */
  highlightedEdge: number | null;
  focusedCell: number | null;
  onClearAnimationComplete: () => void;
};

/** マスの一辺を 1 とした寸法。 */
const GRID_WIDTH = 0.025;
const THREAD_WIDTH = 0.1;
const PEARL_RADIUS = 0.36;
/** 糸が真珠の縁から入り、ここまで見えて中へ隠れる。 */
const PEARL_CORE_RADIUS = 0.25;
const PEARL_SHINE_PATH = "M-0.2175 -0.1014A0.24 0.24 0 0 1 -0.1014 -0.2175";
const PEARL_SHINE_WIDTH = 0.065;
const SATISFIED_RIM_WIDTH = 0.06;
const VIOLATED_RIM_WIDTH = 0.065;
/** 縁取りと真珠の境に下の色を覗かせないよう、縁取りを真珠の下まで広げる。 */
const RIM_UNDERLAP = 0.03;
const BRANCHING_DOT_RADIUS = 0.15;
/** 隣り合う真珠の赤い縁取りにも触れないよう、真珠の並ぶ向きにだけ狭くする。 */
const CROSS_REACH_ALONG = 0.06;
const CROSS_REACH_ACROSS = 0.075;
const CROSS_WIDTH = 0.042;
const ERASE_VEIL_WIDTH = 0.16;
const ERASE_VEIL_REACH = 0.2;
/** 真珠の縁に掛からない長さ。 */
const ERASE_VEIL_REACH_TO_PEARL = 0.075;
const FOCUS_INSET = 0.05;
const FOCUS_WIDTH = 0.05;
/** 隣り合う真珠の間にも短く残るだけ、真珠の手前で途切れさせる。 */
const constellationLine = { gap: 0.43, width: 0.06 } as const;

const pearlColors = {
  white: {
    fill: "white-pearl",
    shine: "white-pearl-shine",
    recededPercent: 45,
  },
  black: {
    fill: "black-pearl",
    shine: "black-pearl-shine",
    recededPercent: 75,
  },
} as const satisfies Record<PearlLoopPearl, object>;

function getGridPath({ columns, rows }: PearlLoopBoard): string {
  const verticals = Array.from(
    { length: columns - 1 },
    (_, index) => `M${index + 1} 0V${rows}`,
  );
  const horizontals = Array.from(
    { length: rows - 1 },
    (_, index) => `M0 ${index + 1}H${columns}`,
  );
  return [...verticals, ...horizontals, `M0 0H${columns}V${rows}H0Z`].join("");
}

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
        from: { gap: PEARL_CORE_RADIUS, width: THREAD_WIDTH },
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
  const recededThreadColor = recedeIntoSky("thread", 40);
  const pearls = board.pearls.flatMap(function getAppearance(pearl, cell) {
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
          ? recedeIntoSky(fill, recededPercent)
          : nightSkyColors[fill],
        shine: loopReceded
          ? recedeIntoSky(shine, recededPercent)
          : nightSkyColors[shine],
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
            ? nightSkyColors.violation
            : loopReceded && !loose
              ? recededThreadColor
              : nightSkyColors.thread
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
    const broken = state === "broken";
    const width = broken ? VIOLATED_RIM_WIDTH : SATISFIED_RIM_WIDTH;
    return (
      <circle
        data-rim={cell}
        data-clear-fade
        cx={x}
        cy={y}
        r={PEARL_RADIUS + (width - RIM_UNDERLAP) / 2}
        stroke={
          broken
            ? nightSkyColors.violation
            : loopReceded
              ? recededThreadColor
              : nightSkyColors.thread
        }
        strokeWidth={width + RIM_UNDERLAP}
        fill="none"
        className="origin-center [transform-box:fill-box]"
      />
    );
  }

  function renderCross(edge: number, preview: boolean) {
    const { x, y } = getEdgeCenter(board, edge);
    const [one, other] = getPearlLoopEdgeCells(board, edge);
    const horizontal = Math.abs(one - other) === 1;
    const [reachX, reachY] = horizontal
      ? [CROSS_REACH_ALONG, CROSS_REACH_ACROSS]
      : [CROSS_REACH_ACROSS, CROSS_REACH_ALONG];
    return (
      <path
        key={edge}
        data-cross={preview ? undefined : edge}
        data-cross-preview={preview ? edge : undefined}
        d={`M${x - reachX} ${y - reachY}L${x + reachX} ${y + reachY}M${x + reachX} ${y - reachY}L${x - reachX} ${y + reachY}`}
        stroke={loopReceded ? recedeIntoSky("cross", 40) : nightSkyColors.cross}
        strokeWidth={CROSS_WIDTH}
        strokeLinecap="round"
        fill="none"
        opacity={preview ? 0.45 : undefined}
      />
    );
  }

  /** 押すと消えることを、消える所を薄くして示す。 */
  function renderEraseVeil(edge: number) {
    const center = getEdgeCenter(board, edge);
    const [from = center, to = center] = getPearlLoopEdgeCells(board, edge).map(
      function getVeilEnd(cell) {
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
        stroke={nightSkyColors.sky}
        strokeWidth={ERASE_VEIL_WIDTH}
        opacity={0.6}
      />
    );
  }

  return (
    <svg
      ref={figureRef}
      aria-hidden="true"
      viewBox={`${-BOARD_MARGIN} ${-BOARD_MARGIN} ${columns + BOARD_MARGIN * 2} ${rows + BOARD_MARGIN * 2}`}
      className="block size-full rounded-md"
      style={{ backgroundColor: nightSkyColors.sky }}
    >
      {!settled && (
        <path
          data-clear-fade
          d={getGridPath(board)}
          stroke={nightSkyColors.grid}
          strokeWidth={GRID_WIDTH}
          strokeLinejoin="round"
          fill="none"
        />
      )}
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
          />
        </g>
      ))}
      <g strokeWidth={THREAD_WIDTH} strokeLinecap="round" fill="none">
        <g data-vanishing stroke={nightSkyColors.thread} />
        <g stroke={nightSkyColors.thread} opacity={0.4}>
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
            stroke={nightSkyColors.thread}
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
            fill={nightSkyColors.violation}
          />
        ))}
      {pearls.map(({ cell, x, y, fill, shine }) => (
        <g key={cell} transform={`translate(${x} ${y})`}>
          <g
            data-pearl={cell}
            className="origin-center [transform-box:fill-box]"
          >
            <circle r={PEARL_CORE_RADIUS} fill={fill} />
            <path
              d={PEARL_SHINE_PATH}
              stroke={shine}
              strokeWidth={PEARL_SHINE_WIDTH}
              strokeLinecap="round"
              fill="none"
            />
          </g>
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
      {highlightedEdge !== null &&
        highlightedState === "cross" &&
        renderEraseVeil(highlightedEdge)}
      {focusedCell !== null && (
        <rect
          data-focused-cell={focusedCell}
          x={(focusedCell % columns) + FOCUS_INSET}
          y={Math.floor(focusedCell / columns) + FOCUS_INSET}
          width={1 - FOCUS_INSET * 2}
          height={1 - FOCUS_INSET * 2}
          rx={0.12}
          stroke={nightSkyColors.focus}
          strokeWidth={FOCUS_WIDTH}
          fill="none"
        />
      )}
    </svg>
  );
}
