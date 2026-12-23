import { type Ref, useId } from "react";

import type {
  PearlLoopBoard,
  PearlLoopPearl,
} from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { getPearlLoopEdgeCells } from "@/games/pearl-loop/puzzle/grid";
import type { PearlLoopPearlState } from "@/games/pearl-loop/puzzle/pearls";
import type { PearlLoopBoardStatus } from "@/games/pearl-loop/puzzle/rules";
import {
  BOARD_MARGIN,
  getCellCenter,
  getEdgeCenter,
} from "@/games/pearl-loop/ui/board/board-geometry";
import { cn } from "@/lib/utils";

type PearlLoopFigureProps = {
  board: PearlLoopBoard;
  edgeStates: PearlLoopEdgeStates;
  status: PearlLoopBoardStatus;
  solved: boolean;
  highlightedEdge: number | null;
  focusedCell: number | null;
  ref?: Ref<SVGSVGElement>;
};

/** マスの一辺を 1 とした寸法。 */
const WEAVE_WIDTH = 0.025;
const THREAD_WIDTH = 0.12;
const CROSS_REACH = 0.09;
const CROSS_WIDTH = 0.045;
const PEARL_RADIUS = 0.33;
const PEARL_RIM_WIDTH = 0.03;
const PEARL_RING_RADIUS = 0.415;
const SATISFIED_RING_WIDTH = 0.045;
const BROKEN_RING_WIDTH = 0.085;
const BRANCHING_KNOT_RADIUS = 0.17;
const FOCUS_INSET = 0.05;
const FOCUS_WIDTH = 0.05;

const pearlAppearances = {
  white: {
    light: "var(--necklace-white-pearl)",
    shade: "var(--necklace-white-pearl-shade)",
    rimClassName: "stroke-(--necklace-white-pearl-rim)",
  },
  black: {
    light: "var(--necklace-black-pearl)",
    shade: "var(--necklace-black-pearl-shade)",
    rimClassName: "stroke-(--necklace-black-pearl-shade)",
  },
} as const satisfies Record<
  PearlLoopPearl,
  { light: string; shade: string; rimClassName: string }
>;

const pearls = Object.keys(pearlAppearances) as PearlLoopPearl[];

function getGridPath({ columns, rows }: PearlLoopBoard): string {
  const verticals = Array.from(
    { length: columns - 1 },
    (_, index) => `M${index + 1} 0V${rows}`,
  );
  const horizontals = Array.from(
    { length: rows - 1 },
    (_, index) => `M0 ${index + 1}H${columns}`,
  );
  return [...verticals, ...horizontals].join("");
}

export function PearlLoopFigure({
  board,
  edgeStates,
  status,
  solved,
  highlightedEdge,
  focusedCell,
  ref,
}: PearlLoopFigureProps) {
  const gradientIdPrefix = useId();
  const { columns, rows } = board;
  // 輪の外に糸が残っているだけの輪は、全部の真珠を通っているので赤くしない。
  const violatedLoopCells = new Set(
    status.prematureLoops.flatMap(({ cells, reason }) =>
      reason === "missed-pearl" ? cells : [],
    ),
  );

  function getGradientId(pearl: PearlLoopPearl): string {
    return `${gradientIdPrefix}-${pearl}`;
  }

  function renderCross(edge: number, faint: boolean) {
    const { x, y } = getEdgeCenter(board, edge);
    const side = CROSS_REACH * 2;
    return (
      <path
        key={edge}
        data-cross={faint ? undefined : edge}
        data-cross-preview={faint ? edge : undefined}
        d={`M${x - CROSS_REACH} ${y - CROSS_REACH}l${side} ${side}m0 ${-side}l${-side} ${side}`}
        strokeWidth={CROSS_WIDTH}
        strokeLinecap="round"
        className={cn(
          "fill-none stroke-(--necklace-cross)",
          faint && "opacity-35",
        )}
      />
    );
  }

  function renderThread(edge: number) {
    const [first, second] = getPearlLoopEdgeCells(board, edge);
    const start = getCellCenter(board, first);
    const end = getCellCenter(board, second);
    const violated = violatedLoopCells.has(first);
    return (
      <line
        key={edge}
        data-thread={edge}
        data-violated={violated || undefined}
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        strokeWidth={THREAD_WIDTH}
        strokeLinecap="round"
        className={
          violated
            ? "stroke-(--necklace-violation)"
            : "stroke-(--necklace-thread)"
        }
      />
    );
  }

  function renderPearlRing(
    { x, y }: { x: number; y: number },
    state: PearlLoopPearlState,
  ) {
    if (state === "pending") {
      return null;
    }
    const broken = state === "broken";
    return (
      <circle
        cx={x}
        cy={y}
        r={PEARL_RING_RADIUS}
        strokeWidth={broken ? BROKEN_RING_WIDTH : SATISFIED_RING_WIDTH}
        className={cn(
          "fill-(--necklace-cloth)",
          broken
            ? "stroke-(--necklace-violation)"
            : "stroke-(--necklace-satisfied)",
        )}
      />
    );
  }

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      viewBox={`${-BOARD_MARGIN} ${-BOARD_MARGIN} ${columns + BOARD_MARGIN * 2} ${rows + BOARD_MARGIN * 2}`}
      className="block size-full"
    >
      <defs>
        {pearls.map((pearl) => (
          <radialGradient
            key={pearl}
            id={getGradientId(pearl)}
            cx="0.36"
            cy="0.32"
            r="0.72"
          >
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.24" stopColor={pearlAppearances[pearl].light} />
            <stop offset="1" stopColor={pearlAppearances[pearl].shade} />
          </radialGradient>
        ))}
      </defs>
      <rect
        x={-BOARD_MARGIN}
        y={-BOARD_MARGIN}
        width={columns + BOARD_MARGIN * 2}
        height={rows + BOARD_MARGIN * 2}
        rx={0.1}
        className="fill-(--necklace-cloth)"
      />
      <path
        d={getGridPath(board)}
        strokeWidth={WEAVE_WIDTH}
        className="fill-none stroke-(--necklace-weave)"
      />
      {highlightedEdge !== null &&
        edgeStates[highlightedEdge] === null &&
        renderCross(highlightedEdge, true)}
      {!solved &&
        edgeStates.map((state, edge) =>
          state === "cross" ? renderCross(edge, false) : null,
        )}
      {edgeStates.map((state, edge) =>
        state === "thread" ? renderThread(edge) : null,
      )}
      {status.branchingCells.map(function renderKnot(cell) {
        const { x, y } = getCellCenter(board, cell);
        return (
          <circle
            key={cell}
            data-branching={cell}
            cx={x}
            cy={y}
            r={BRANCHING_KNOT_RADIUS}
            className="fill-(--necklace-violation)"
          />
        );
      })}
      {board.pearls.map(function renderPearl(pearl, cell) {
        const state = status.pearlStates[cell] ?? "pending";
        if (pearl === null) {
          return null;
        }
        const center = getCellCenter(board, cell);
        return (
          <g
            // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号が真珠の識別になる。
            key={cell}
            data-pearl={cell}
            data-pearl-state={state}
            className="origin-center [transform-box:fill-box]"
          >
            {renderPearlRing(center, state)}
            <circle
              cx={center.x}
              cy={center.y}
              r={PEARL_RADIUS}
              fill={`url(#${getGradientId(pearl)})`}
              strokeWidth={PEARL_RIM_WIDTH}
              className={pearlAppearances[pearl].rimClassName}
            />
          </g>
        );
      })}
      {focusedCell !== null && (
        <rect
          x={(focusedCell % columns) + FOCUS_INSET}
          y={Math.floor(focusedCell / columns) + FOCUS_INSET}
          width={1 - FOCUS_INSET * 2}
          height={1 - FOCUS_INSET * 2}
          rx={0.12}
          strokeWidth={FOCUS_WIDTH}
          className="fill-none stroke-ring"
        />
      )}
    </svg>
  );
}
