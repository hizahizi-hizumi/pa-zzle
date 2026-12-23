import { type Ref, useId } from "react";

import type {
  PearlLoopBoard,
  PearlLoopPearl,
} from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { getPearlLoopEdgeCells } from "@/games/pearl-loop/puzzle/grid";
import {
  findPearlLoopFinishedLoop,
  type PearlLoopBoardStatus,
} from "@/games/pearl-loop/puzzle/rules";
import {
  BOARD_MARGIN,
  type BoardPoint,
  getCellCenter,
  getEdgeCenter,
} from "@/games/pearl-loop/ui/board/board-geometry";
import {
  createNecklaceGathering,
  getGatheringThreadPath,
} from "@/games/pearl-loop/ui/board/necklace-clear";
import {
  getThreadPath,
  listThreadTrails,
  type ThreadTrail,
} from "@/games/pearl-loop/ui/board/thread-path";
import { cn } from "@/lib/utils";

import "@/games/pearl-loop/ui/board/pearl-loop-board.css";

/** `finished-loop` は、答えの輪を盤面のまま見せる姿。`necklace` は、輪を首飾りの形に整えた姿。 */
export type PearlLoopFigureStage = "playing" | "finished-loop" | "necklace";

type PearlLoopFigureProps = {
  board: PearlLoopBoard;
  edgeStates: PearlLoopEdgeStates;
  /** なぞっている途中で、離すと消える糸。 */
  erasingEdges: readonly number[];
  status: PearlLoopBoardStatus;
  stage: PearlLoopFigureStage;
  animatesLooseThread: boolean;
  /** 押すと変わる境目。 */
  highlightedEdge: number | null;
  focusedCell: number | null;
  ref?: Ref<SVGSVGElement>;
};

/** マスの一辺を 1 とした寸法。 */
const SEAM_WIDTH = 0.025;
const THREAD_WIDTH = 0.095;
const THREAD_TWIST_WIDTH = 0.07;
const THREAD_TWIST_DASHES = "0.035 0.065";
const STITCH_HOLE_WIDTH = 0.085;
const STITCH_HOLE_DASHES = "0 0.1667";
const CROSS_REACH = 0.08;
const CROSS_WIDTH = 0.05;
/** 隣り合う真珠の印の輪を断ち切り、真珠の縁には届かない大きさ。 */
const CROSS_CLEARING_RADIUS = 0.135;
/** 押すと消える糸と×に重ねる、布の色の覆い。 */
const ERASE_VEIL_WIDTH = 0.16;
const ERASE_VEIL_REACH = 0.2;
const PEARL_RADIUS = 0.36;
const PEARL_RIM_WIDTH = 0.022;
const PEARL_SHADOW_RADIUS = 0.45;
const PEARL_SHADOW_DROP = 0.07;
const PEARL_RING_RADIUS = 0.435;
const SATISFIED_RING_WIDTH = 0.05;
const BROKEN_RING_WIDTH = 0.1;
const BRANCHING_KNOT_RADIUS = 0.17;
const FOCUS_INSET = 0.05;
const FOCUS_WIDTH = 0.05;

/** 織り目は、マスの大きさによらず画素にそろう幅で引く。端数の幅では、線の濃さがむらになる。 */
const clothClassName =
  "bg-(--necklace-cloth) bg-[repeating-linear-gradient(0deg,var(--necklace-weave)_0_1px,transparent_1px_4px),repeating-linear-gradient(90deg,var(--necklace-weave)_0_1px,transparent_1px_4px)]";

const pearlAppearances = {
  white: {
    stops: [
      [0, "var(--necklace-white-pearl-shine)"],
      [0.42, "var(--necklace-white-pearl)"],
      [0.88, "var(--necklace-white-pearl-shade)"],
      [1, "var(--necklace-white-pearl)"],
    ],
    rimClassName: "stroke-(--necklace-white-pearl-rim)",
  },
  black: {
    stops: [
      [0, "var(--necklace-black-pearl-shine)"],
      [0.12, "var(--necklace-black-pearl-shine)"],
      [0.32, "var(--necklace-black-pearl)"],
      [0.82, "var(--necklace-black-pearl-shade)"],
      [1, "var(--necklace-black-pearl)"],
    ],
    rimClassName: "stroke-(--necklace-black-pearl-rim)",
  },
} as const satisfies Record<
  PearlLoopPearl,
  {
    stops: readonly (readonly [number, string])[];
    rimClassName: string;
  }
>;

const pearls = Object.keys(pearlAppearances) as PearlLoopPearl[];

function getSeamPath({ columns, rows }: PearlLoopBoard): string {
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
  erasingEdges,
  status,
  stage,
  animatesLooseThread,
  highlightedEdge,
  focusedCell,
  ref,
}: PearlLoopFigureProps) {
  const idPrefix = useId();
  const { columns, rows } = board;
  const gathering =
    stage === "necklace" ? createNecklaceGathering(board, edgeStates) : null;
  const finishedLoopCells = new Set(findPearlLoopFinishedLoop(status));
  const waitsForLooseThread = finishedLoopCells.size > 0;
  // 輪の外に糸が残っているだけの輪は、全部の真珠を通っているので赤くしない。
  const violatedLoopCells = new Set(
    status.prematureLoops.flatMap(({ cells, reason }) =>
      reason === "missed-pearl" ? cells : [],
    ),
  );
  const highlightedState =
    highlightedEdge === null ? null : (edgeStates[highlightedEdge] ?? null);
  const trails = gathering === null ? listThreadTrails(board, edgeStates) : [];
  const erasingTrails = listThreadTrails(
    board,
    erasingEdges.reduce(
      (states, edge) => states.with(edge, "thread"),
      createEmptyPearlLoopEdgeStates(board),
    ),
  );

  function isLoose({ cells: [start] }: ThreadTrail): boolean {
    return (
      waitsForLooseThread &&
      start !== undefined &&
      !finishedLoopCells.has(start)
    );
  }

  function getTrailPath({ cells, closed }: ThreadTrail): string {
    return getThreadPath(
      cells.map((cell) => getCellCenter(board, cell)),
      closed,
    );
  }

  function renderCross(edge: number, faint: boolean) {
    const { x, y } = getEdgeCenter(board, edge);
    const side = CROSS_REACH * 2;
    return (
      <g
        key={edge}
        data-cross={faint ? undefined : edge}
        data-cross-preview={faint ? edge : undefined}
        className={cn(faint && "opacity-45")}
      >
        {/* 真珠どうしが隣り合う狭い境目でも、×が真珠の印の輪に紛れないよう、下の地を空ける。 */}
        {!faint && (
          <circle
            cx={x}
            cy={y}
            r={CROSS_CLEARING_RADIUS}
            className="fill-(--necklace-cloth)"
          />
        )}
        <path
          d={`M${x - CROSS_REACH} ${y - CROSS_REACH}l${side} ${side}m0 ${-side}l${-side} ${side}`}
          strokeWidth={CROSS_WIDTH}
          strokeLinecap="round"
          className="fill-none stroke-(--necklace-cross)"
        />
      </g>
    );
  }

  /** 押すと消えることを、消える所を薄くして示す。 */
  function renderEraseVeil(edge: number) {
    const [from, to] = getPearlLoopEdgeCells(board, edge).map((cell) =>
      getCellCenter(board, cell),
    ) as [BoardPoint, BoardPoint];
    const { x, y } = getEdgeCenter(board, edge);
    const alongX = (to.x - from.x) * ERASE_VEIL_REACH;
    const alongY = (to.y - from.y) * ERASE_VEIL_REACH;
    return (
      <line
        data-erase-preview={edge}
        x1={x - alongX}
        y1={y - alongY}
        x2={x + alongX}
        y2={y + alongY}
        strokeWidth={ERASE_VEIL_WIDTH}
        className="stroke-(--necklace-cloth) opacity-60"
      />
    );
  }

  function renderSilk(path: string, violated: boolean, gathered: boolean) {
    return (
      <>
        <path
          d={path}
          data-necklace-thread={gathered || undefined}
          strokeWidth={THREAD_WIDTH}
          strokeLinecap="round"
          className={cn(
            "fill-none",
            violated
              ? "stroke-(--necklace-violation)"
              : "stroke-(--necklace-thread)",
          )}
        />
        <path
          d={path}
          data-necklace-thread={gathered || undefined}
          strokeWidth={THREAD_TWIST_WIDTH}
          strokeDasharray={THREAD_TWIST_DASHES}
          className="fill-none stroke-(--necklace-thread-shine)"
        />
      </>
    );
  }

  function renderTrail(trail: ThreadTrail) {
    const loose = isLoose(trail);
    const violated =
      trail.closed && violatedLoopCells.has(trail.cells[0] ?? -1);
    return (
      <g
        key={trail.cells.join(" ")}
        data-thread={trail.cells.join(" ")}
        data-violated={violated || undefined}
        data-loose={loose || undefined}
        className={cn(
          loose && animatesLooseThread && "pearl-loop-loose-thread",
        )}
      >
        {renderSilk(getTrailPath(trail), violated, false)}
      </g>
    );
  }

  function renderPearlRing({ x, y }: BoardPoint, cell: number) {
    const state = status.pearlStates[cell] ?? "pending";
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
        data-clear-fade
        className={cn(
          "fill-(--necklace-cloth)",
          broken
            ? "stroke-(--necklace-violation)"
            : "stroke-(--necklace-satisfied)",
          gathering && "opacity-0",
        )}
      />
    );
  }

  function renderPearl(pearl: PearlLoopPearl, cell: number) {
    const center =
      gathering?.to[gathering.cells.indexOf(cell)] ??
      getCellCenter(board, cell);
    return (
      <g
        key={cell}
        data-pearl={cell}
        data-pearl-state={status.pearlStates[cell] ?? "pending"}
      >
        <circle
          cx={center.x}
          cy={center.y + PEARL_SHADOW_DROP}
          r={PEARL_SHADOW_RADIUS}
          fill={`url(#${idPrefix}-shadow)`}
        />
        {renderPearlRing(center, cell)}
        <g
          data-pearl-body={cell}
          className="origin-center [transform-box:fill-box]"
        >
          <circle
            cx={center.x}
            cy={center.y}
            r={PEARL_RADIUS}
            fill={`url(#${idPrefix}-${pearl})`}
            strokeWidth={PEARL_RIM_WIDTH}
            className={pearlAppearances[pearl].rimClassName}
          />
        </g>
      </g>
    );
  }

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      viewBox={`${-BOARD_MARGIN} ${-BOARD_MARGIN} ${columns + BOARD_MARGIN * 2} ${rows + BOARD_MARGIN * 2}`}
      className={cn("block size-full rounded-md", clothClassName)}
    >
      <defs>
        {pearls.map((pearl) => (
          <radialGradient
            key={pearl}
            id={`${idPrefix}-${pearl}`}
            cx="0.5"
            cy="0.5"
            r="0.52"
            fx="0.34"
            fy="0.3"
          >
            {pearlAppearances[pearl].stops.map(([offset, color]) => (
              <stop key={offset} offset={offset} stopColor={color} />
            ))}
          </radialGradient>
        ))}
        <radialGradient id={`${idPrefix}-shadow`}>
          <stop offset="0.7" stopColor="#1c2a1c" stopOpacity="0.42" />
          <stop offset="1" stopColor="#1c2a1c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path
        d={getSeamPath(board)}
        strokeWidth={SEAM_WIDTH}
        data-clear-fade
        className={cn(
          "fill-none stroke-(--necklace-seam)",
          gathering && "opacity-0",
        )}
      />
      {/* 残った糸へ目が行くよう、でき上がった首飾りの側を退かせる。 */}
      <g className={cn(waitsForLooseThread && "opacity-40")}>
        {erasingTrails.map((trail) => (
          <path
            key={trail.cells.join(" ")}
            data-erasing={trail.cells.join(" ")}
            d={getTrailPath(trail)}
            strokeWidth={STITCH_HOLE_WIDTH}
            strokeDasharray={STITCH_HOLE_DASHES}
            strokeLinecap="round"
            className="fill-none stroke-(--necklace-thread)"
          />
        ))}
        {trails.filter((trail) => !isLoose(trail)).map(renderTrail)}
        {highlightedEdge !== null &&
          highlightedState === "thread" &&
          renderEraseVeil(highlightedEdge)}
        {gathering &&
          renderSilk(getGatheringThreadPath(gathering, 1), false, true)}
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
        {board.pearls.map((pearl, cell) =>
          pearl === null ? null : renderPearl(pearl, cell),
        )}
        {/* 真珠どうしが隣り合う狭い境目でも、×が真珠の印に隠れないようにする。 */}
        {highlightedEdge !== null &&
          highlightedState === null &&
          renderCross(highlightedEdge, true)}
        {stage === "playing" &&
          edgeStates.map((state, edge) =>
            state === "cross" ? renderCross(edge, false) : null,
          )}
        {highlightedEdge !== null &&
          highlightedState === "cross" &&
          renderEraseVeil(highlightedEdge)}
      </g>
      {trails.filter(isLoose).map(renderTrail)}
      {focusedCell !== null && (
        <rect
          data-focused-cell={focusedCell}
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
