import type { Ref } from "react";
import { playPartStyles } from "@/components/play-part-styles";
import {
  type BridgesBoard,
  getBridgesNetwork,
} from "@/games/bridges/puzzle/board";
import type { BridgesIslandStatus } from "@/games/bridges/puzzle/rules";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { BlockedAttempt } from "@/games/bridges/ui/board/BridgesFigure/BlockedAttempt";
import { BridgePlanks } from "@/games/bridges/ui/board/BridgesFigure/BridgePlanks";
import {
  BLOCKING_CASING_SIDE,
  BLOCKING_OUTLINE_SIDE,
  bridgesFigureParts,
  CLUE_BASELINE_OFFSET,
  CLUE_FONT_SIZE,
  FOCUS_RING_RADIUS,
  GUIDE_LINE_PX,
  HOVER_GHOST_OPACITY,
  ISLAND_OUTLINE_INSET_PX,
  OVER_RIM_DASH,
  OVER_RIM_RADIUS,
  OVER_RIM_WIDTH,
  SELECTED_RING_OFFSET_PX,
  TARGET_RING_RADIUS,
  UNFOCUSED_ROPE_OPACITY,
} from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
import type {
  BridgesBlockedAttempt,
  BridgesFigureGuide,
  LitDeckWave,
} from "@/games/bridges/ui/board/BridgesFigure/figure-contract";
import { getBlockedAttemptSegment } from "@/games/bridges/ui/board/BridgesFigure/figure-layout";
import { GhostBridge } from "@/games/bridges/ui/board/BridgesFigure/GhostBridge";
import { GridDots } from "@/games/bridges/ui/board/BridgesFigure/GridDots";
import { Rope } from "@/games/bridges/ui/board/BridgesFigure/Rope";
import { SegmentLine } from "@/games/bridges/ui/board/BridgesFigure/SegmentLine";
import {
  type BoardView,
  createBoardView,
  getEdgeViewBand,
  getEdgeViewSegment,
  getIslandCenter,
  getPhoneCellSize,
  ISLAND_RADIUS,
  toViewPoint,
} from "@/games/bridges/ui/board/board-geometry";
import { listClearWaveDepths } from "@/games/bridges/ui/board/clear-wave";
import {
  getFootprintHalfWidth,
  getSeamPitch,
  plankLayouts,
} from "@/games/bridges/ui/board/plank-layout";
import { SeaWaves } from "@/games/bridges/ui/board/SeaWaves";
import {
  FIGURE_WAVE_SPACING,
  listOpenSeaWaves,
  listSeaWaves,
  type OpenSea,
  type SeaWave,
  SHORE_INSET,
} from "@/games/bridges/ui/board/sea-waves";
import {
  bridgesIslandTones,
  bridgesToneClassNames,
} from "@/games/bridges/ui/bridges-tone";
import { cn } from "@/lib/utils";

export { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
export type {
  BridgesBlockedAttempt,
  BridgesFigureGuide,
} from "@/games/bridges/ui/board/BridgesFigure/figure-contract";
export { getGhostBridgeWidth } from "@/games/bridges/ui/board/BridgesFigure/figure-layout";

/** `waves` は、海の地の上に置く盤面に、絵の中の波だけを描く。`OpenSea` は、絵の外の海にも波を描く。 */
export type BridgesFigureSea = "surface" | "waves" | "none" | OpenSea;

type BridgesFigureProps = {
  board: BridgesBoard;
  view?: BoardView;
  bridges: readonly BridgeCount[];
  islandStatuses: readonly BridgesIslandStatus[];
  sea?: BridgesFigureSea;
  guide?: BridgesFigureGuide | null;
  hoverEdge?: number | null;
  candidateEdges?: readonly number[] | null;
  /** 橋を架けられる所として、明るい帯で見せる辺。 */
  openLaneEdges?: readonly number[];
  pressedEdge?: number | null;
  pressedIsland?: number | null;
  selectedIsland?: number | null;
  focusedIsland?: number | null;
  blockingEdges?: readonly number[];
  blockedAttempt?: BridgesBlockedAttempt | null;
  showsBlockingEdges?: boolean;
  retractingEdge?: number | null;
  lit?: boolean;
  clearOriginEdge?: number | null;
  compact?: boolean;
  ref?: Ref<SVGSVGElement>;
};

/** 図の端で波が切れないようにする。 */
const FIGURE_EDGE_CLEARANCE = 0.08;

const centerOrigin = {
  transformBox: "fill-box",
  transformOrigin: "center",
} as const;

export function BridgesFigure({
  board,
  view = createBoardView(board),
  bridges,
  islandStatuses,
  sea = "none",
  guide = null,
  hoverEdge = null,
  candidateEdges = null,
  openLaneEdges = [],
  pressedEdge = null,
  pressedIsland = null,
  selectedIsland = null,
  focusedIsland = null,
  blockingEdges = [],
  blockedAttempt = null,
  showsBlockingEdges = false,
  retractingEdge = null,
  lit = false,
  clearOriginEdge = null,
  compact = false,
  ref,
}: BridgesFigureProps) {
  const layout = compact ? plankLayouts.compact : plankLayouts.regular;
  const { edges } = getBridgesNetwork(board);
  const islandCenters = board.islands.map((island) =>
    toViewPoint(view, getIslandCenter(island)),
  );
  const depths = lit
    ? listClearWaveDepths(board, bridges, clearOriginEdge)
    : [];
  function getLitDeckWave(from: number, to: number): LitDeckWave | null {
    const fromDepth = depths[from] ?? null;
    const toDepth = depths[to] ?? null;
    if (fromDepth === null || toDepth === null) {
      return null;
    }
    if (fromDepth === toDepth) {
      return { depth: fromDepth, origin: null };
    }
    return fromDepth < toDepth
      ? { depth: fromDepth, origin: islandCenters[from]! }
      : { depth: toDepth, origin: islandCenters[to]! };
  }
  const previewEdge = guide?.previewEdge ?? null;
  const pressedGhostEdge =
    pressedEdge !== null &&
    (bridges[pressedEdge] !== 0 ||
      !getBridgesNetwork(board).crossingEdges[pressedEdge]!.some(
        (crossing) => bridges[crossing] !== 0,
      ))
      ? pressedEdge
      : null;
  const ghostEdge =
    previewEdge ?? (pressedEdge === null ? hoverEdge : pressedGhostEdge);
  const ghostOpacity =
    previewEdge === null && pressedEdge === null ? HOVER_GHOST_OPACITY : 1;
  const targetIsland =
    guide === null || previewEdge === null
      ? null
      : edges[previewEdge]!.from === guide.island
        ? edges[previewEdge]!.to
        : edges[previewEdge]!.from;

  const linedEdges = edges.flatMap((_, edge) =>
    bridges[edge] !== 0 ||
    edge === ghostEdge ||
    edge === pressedEdge ||
    guide?.edges.includes(edge) ||
    candidateEdges?.includes(edge) ||
    openLaneEdges.includes(edge)
      ? [edge]
      : [],
  );
  const phoneCell = getPhoneCellSize(board);
  const pixel = 1 / phoneCell;
  const seamPitch = getSeamPitch(layout, phoneCell);
  const islandRadius = ISLAND_RADIUS - ISLAND_OUTLINE_INSET_PX / phoneCell;
  const selectedRingRadius = ISLAND_RADIUS + SELECTED_RING_OFFSET_PX * pixel;
  const seaOrigin = view.margin + SHORE_INSET;

  /** 橋が架かった後の姿まで避け、押している間に波が半透明の橋から透けないようにする。 */
  function getBridgesOverWaves(): BridgeCount[] {
    return edges.map((_, edge) => {
      if (edge === ghostEdge || openLaneEdges.includes(edge)) {
        return 2;
      }
      return linedEdges.includes(edge) && bridges[edge] === 0
        ? 1
        : bridges[edge]!;
    });
  }

  function listWaves(): SeaWave[] {
    if (sea === "none") {
      return [];
    }
    if (typeof sea === "object") {
      return listOpenSeaWaves(board, getBridgesOverWaves(), sea);
    }
    return listSeaWaves(
      board,
      getBridgesOverWaves(),
      {
        left: (FIGURE_EDGE_CLEARANCE - seaOrigin) * phoneCell,
        top: (FIGURE_EDGE_CLEARANCE - seaOrigin) * phoneCell,
        right: (view.width - FIGURE_EDGE_CLEARANCE - seaOrigin) * phoneCell,
        bottom: (view.height - FIGURE_EDGE_CLEARANCE - seaOrigin) * phoneCell,
      },
      sea === "surface" ? FIGURE_WAVE_SPACING : undefined,
    );
  }

  function renderRing(island: number | null, radius: number) {
    if (island === null) {
      return null;
    }
    const { x, y } = islandCenters[island]!;
    const width = GUIDE_LINE_PX.strong * pixel;
    return (
      <>
        <circle
          cx={x}
          cy={y}
          r={radius}
          strokeWidth={width + 2 * GUIDE_LINE_PX.casingSide * pixel}
          className={bridgesToneClassNames.guideCasing}
        />
        <circle
          cx={x}
          cy={y}
          r={radius}
          strokeWidth={width}
          className={bridgesToneClassNames.guide}
        />
      </>
    );
  }

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${view.width} ${view.height}`}
      className="absolute inset-0 size-full"
      // 海の地を塗らない絵は画面全体の海の上に置くので、弾んだ島を絵の外まで描く。
      overflow={sea === "surface" ? "hidden" : "visible"}
      aria-hidden="true"
    >
      {sea === "surface" && (
        <rect
          width={view.width}
          height={view.height}
          className={bridgesToneClassNames.sea}
        />
      )}
      {sea !== "none" && (
        <g
          transform={`translate(${seaOrigin} ${seaOrigin}) scale(${pixel})`}
          // 絵の外の波を押しても、盤面を押したことにしない。
          className="pointer-events-none"
        >
          <SeaWaves waves={listWaves()} />
        </g>
      )}
      {openLaneEdges.length > 0 && (
        <g
          {...{ [bridgesFigureParts.openLanes]: "" }}
          className={bridgesToneClassNames.openLane}
        >
          {openLaneEdges.map((edge) => (
            <rect key={edge} {...getEdgeViewBand(view, edge)} />
          ))}
        </g>
      )}
      <GridDots view={view} hiddenUnderEdges={linedEdges} />
      {ghostEdge !== null && bridges[ghostEdge] !== 2 && (
        <GhostBridge
          segment={getEdgeViewSegment(view, ghostEdge)}
          current={bridges[ghostEdge]!}
          layout={layout}
          opacity={ghostOpacity}
        />
      )}
      {blockedAttempt !== null && bridges[blockedAttempt.edge] === 0 && (
        <BlockedAttempt
          segment={getBlockedAttemptSegment(
            view,
            blockedAttempt,
            blockingEdges,
            bridges,
            layout,
          )}
          layout={layout}
          seamPitch={seamPitch}
          opacity={showsBlockingEdges ? 1 : 0}
        />
      )}
      {edges.map(({ from, to, orientation }, edge) => {
        const count = bridges[edge]!;
        if (count === 0) {
          return null;
        }
        const segment = getEdgeViewSegment(view, edge);
        return (
          <g
            key={`${from}-${to}`}
            {...{
              [bridgesFigureParts.bridgeEdge]: edge,
              [bridgesFigureParts.bridgeAxis]:
                orientation === "horizontal" ? "y" : "x",
            }}
          >
            {blockingEdges.includes(edge) && (
              <g
                {...{ [bridgesFigureParts.blockingOutline]: edge }}
                opacity={showsBlockingEdges ? 1 : 0}
                strokeLinecap="round"
              >
                <SegmentLine
                  segment={segment}
                  className={bridgesToneClassNames.blockingCasing}
                  strokeWidth={
                    (getFootprintHalfWidth(count, layout) +
                      BLOCKING_OUTLINE_SIDE +
                      BLOCKING_CASING_SIDE) *
                    2
                  }
                />
                <SegmentLine
                  segment={segment}
                  className={bridgesToneClassNames.blockingBridge}
                  strokeWidth={
                    (getFootprintHalfWidth(count, layout) +
                      BLOCKING_OUTLINE_SIDE) *
                    2
                  }
                />
              </g>
            )}
            <BridgePlanks
              segment={segment}
              count={count}
              layout={layout}
              seamPitch={seamPitch}
              litWave={lit ? getLitDeckWave(from, to) : null}
            />
          </g>
        );
      })}
      {retractingEdge !== null && (
        <g
          key={`retracting-${retractingEdge}`}
          {...{ [bridgesFigureParts.retracting]: retractingEdge }}
          opacity={0}
        >
          <BridgePlanks
            segment={getEdgeViewSegment(view, retractingEdge)}
            count={2}
            layout={layout}
            seamPitch={seamPitch}
          />
        </g>
      )}
      {ghostEdge !== null && bridges[ghostEdge] === 2 && (
        <GhostBridge
          segment={getEdgeViewSegment(view, ghostEdge)}
          current={2}
          layout={layout}
          opacity={ghostOpacity}
        />
      )}
      {guide && (
        <g>
          {guide.edges.map((edge) => (
            <Rope
              key={`guide-${edge}`}
              edge={edge}
              segment={getEdgeViewSegment(view, edge)}
              variant={edge === guide.previewEdge ? "aimed" : "candidate"}
              onPlank={bridges[edge] !== 0}
              pixel={pixel}
              opacity={
                guide.aimEdge !== null && edge !== guide.aimEdge
                  ? UNFOCUSED_ROPE_OPACITY
                  : 1
              }
            />
          ))}
        </g>
      )}
      {pressedEdge !== null && (
        <g {...{ [bridgesFigureParts.pressedEdge]: pressedEdge }}>
          <Rope
            edge={pressedEdge}
            segment={getEdgeViewSegment(view, pressedEdge)}
            variant="aimed"
            onPlank={bridges[pressedEdge] !== 0}
            pixel={pixel}
          />
        </g>
      )}
      {candidateEdges && (
        <g {...{ [bridgesFigureParts.candidateHint]: "" }}>
          {candidateEdges.map((edge) => (
            <Rope
              key={`crossing-${edge}`}
              edge={edge}
              segment={getEdgeViewSegment(view, edge)}
              variant="candidate"
              onPlank={bridges[edge] !== 0}
              pixel={pixel}
            />
          ))}
        </g>
      )}
      {board.islands.map((island, index) => {
        const center = islandCenters[index]!;
        const tone = bridgesIslandTones[islandStatuses[index]!];
        return (
          <g
            key={`${island.row}:${island.column}`}
            {...{ [bridgesFigureParts.island]: index }}
            style={centerOrigin}
          >
            <circle
              cx={center.x}
              cy={center.y}
              r={islandRadius}
              className={cn(playPartStyles.touch, tone.land)}
            />
            {tone.rim && (
              <circle
                cx={center.x}
                cy={center.y}
                r={OVER_RIM_RADIUS}
                fill="none"
                strokeWidth={OVER_RIM_WIDTH}
                strokeDasharray={OVER_RIM_DASH}
                className={tone.rim}
              />
            )}
            <text
              x={center.x}
              y={center.y + CLUE_FONT_SIZE * CLUE_BASELINE_OFFSET}
              textAnchor="middle"
              fontSize={CLUE_FONT_SIZE}
              className={cn("select-none", tone.clue)}
            >
              {island.clue}
            </text>
          </g>
        );
      })}
      {renderRing(selectedIsland, selectedRingRadius)}
      {pressedIsland !== selectedIsland &&
        renderRing(pressedIsland, selectedRingRadius)}
      {renderRing(targetIsland, TARGET_RING_RADIUS)}
      {renderRing(focusedIsland, FOCUS_RING_RADIUS)}
    </svg>
  );
}
