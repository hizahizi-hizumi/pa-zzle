import type { Ref } from "react";
import {
  type BridgesBoard,
  getBridgesNetwork,
} from "@/games/bridges/puzzle/board";
import type { BridgesIslandStatus } from "@/games/bridges/puzzle/rules";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { BridgePlanks } from "@/games/bridges/ui/board/BridgesFigure/BridgePlanks";
import {
  bridgesFigureParts,
  FOCUS_RING_RADIUS,
  GUIDE_LINE_PX,
  HOVER_GHOST_OPACITY,
  TARGET_RING_RADIUS,
  UNFOCUSED_GUIDE_LINE_OPACITY,
} from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
import type {
  BridgesFigureChange,
  BridgesFigureGuide,
} from "@/games/bridges/ui/board/BridgesFigure/figure-contract";
import { offsetSegment } from "@/games/bridges/ui/board/BridgesFigure/figure-layout";
import { GhostBridge } from "@/games/bridges/ui/board/BridgesFigure/GhostBridge";
import {
  EdgeDots,
  GridDots,
} from "@/games/bridges/ui/board/BridgesFigure/GridDots";
import { GuideLine } from "@/games/bridges/ui/board/BridgesFigure/GuideLine";
import { IslandDisc } from "@/games/bridges/ui/board/BridgesFigure/IslandDisc";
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
import {
  getPlankOffsets,
  getPlankWidth,
  plankLayouts,
} from "@/games/bridges/ui/board/plank-layout";
import { bridgesToneClassNames } from "@/games/bridges/ui/bridges-tone";
import { WIPED_OUT_STYLE } from "@/games/rule-motion";

export {
  bridgesFigureParts,
  HOVER_GHOST_OPACITY,
} from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
export type {
  BridgesFigureChange,
  BridgesFigureGuide,
  BridgesPreview,
} from "@/games/bridges/ui/board/BridgesFigure/figure-contract";

type BridgesFigureProps = {
  board: BridgesBoard;
  view?: BoardView;
  bridges: readonly BridgeCount[];
  islandStatuses: readonly BridgesIslandStatus[];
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
  change?: BridgesFigureChange | null;
  lit?: boolean;
  compact?: boolean;
  ref?: Ref<SVGSVGElement>;
};

export function BridgesFigure({
  board,
  view = createBoardView(board),
  bridges,
  islandStatuses,
  guide = null,
  hoverEdge = null,
  candidateEdges = null,
  openLaneEdges = [],
  pressedEdge = null,
  pressedIsland = null,
  selectedIsland = null,
  focusedIsland = null,
  blockingEdges = [],
  change = null,
  lit = false,
  compact = false,
  ref,
}: BridgesFigureProps) {
  const layout = compact ? plankLayouts.compact : plankLayouts.regular;
  const { edges } = getBridgesNetwork(board);
  const islandCenters = board.islands.map((island) =>
    toViewPoint(view, getIslandCenter(island)),
  );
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

  const bridgedEdges = edges.flatMap((_, edge) =>
    bridges[edge] === 0 ? [] : [edge],
  );
  const markedEdges = [
    ...bridgedEdges,
    ...(guide?.edges ?? []),
    ...(candidateEdges ?? []),
    ...(ghostEdge === null ? [] : [ghostEdge]),
    ...(pressedEdge === null ? [] : [pressedEdge]),
  ];
  /** 直前の1手で橋を外し、ほかの線も掛かっていない辺。 */
  const uncoveredEdge =
    change !== null && !markedEdges.includes(change.edge) ? change.edge : null;
  const phoneCell = getPhoneCellSize(board);
  const pixel = 1 / phoneCell;
  const selectedRingRadius =
    ISLAND_RADIUS +
    (GUIDE_LINE_PX.casingSide + GUIDE_LINE_PX.strong / 2) * pixel;

  function renderRing(island: number | null, radius: number) {
    if (island === null) {
      return null;
    }
    const { x, y } = islandCenters[island]!;
    return (
      <>
        <circle
          cx={x}
          cy={y}
          r={radius}
          strokeWidth={
            (GUIDE_LINE_PX.strong + 2 * GUIDE_LINE_PX.casingSide) * pixel
          }
          className={bridgesToneClassNames.guideCasing}
        />
        <circle
          cx={x}
          cy={y}
          r={radius}
          strokeWidth={GUIDE_LINE_PX.strong * pixel}
          className={bridgesToneClassNames.guide}
        />
      </>
    );
  }

  function renderPreviousGhost({
    edge,
    previousCount,
    preview,
  }: BridgesFigureChange) {
    return preview === null ? null : (
      <GhostBridge
        segment={getEdgeViewSegment(view, edge)}
        current={previousCount}
        layout={layout}
        opacity={preview.opacity}
      />
    );
  }

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${view.width} ${view.height}`}
      className="absolute inset-0 size-full"
      // 通らない操作で寄った外周の島は、絵の外へはみ出す。
      overflow="visible"
      aria-hidden="true"
    >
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
      <g
        {...{ [bridgesFigureParts.gridDots]: "" }}
        style={lit ? WIPED_OUT_STYLE : undefined}
      >
        <GridDots
          view={view}
          hiddenUnderEdges={
            uncoveredEdge === null
              ? markedEdges
              : [...markedEdges, uncoveredEdge]
          }
        />
        {uncoveredEdge !== null && (
          <g
            key={`uncovered-${change?.id}`}
            {...{ [bridgesFigureParts.uncoveredDots]: "" }}
          >
            <EdgeDots view={view} edge={uncoveredEdge} />
          </g>
        )}
      </g>
      {ghostEdge !== null && bridges[ghostEdge] !== 2 && (
        <GhostBridge
          segment={getEdgeViewSegment(view, ghostEdge)}
          current={bridges[ghostEdge]!}
          layout={layout}
          opacity={ghostOpacity}
        />
      )}
      {edges.map(({ from, to }, edge) => {
        const count = bridges[edge]!;
        if (count === 0) {
          return null;
        }
        const segment = getEdgeViewSegment(view, edge);
        return (
          <g
            key={`${from}-${to}`}
            {...{ [bridgesFigureParts.bridgeEdge]: edge }}
          >
            <BridgePlanks segment={segment} count={count} layout={layout} />
            {blockingEdges.includes(edge) && (
              <g {...{ [bridgesFigureParts.blockingBridge]: edge }} opacity={0}>
                {getPlankOffsets(count, layout).map((offset) => (
                  <SegmentLine
                    key={offset}
                    segment={offsetSegment(segment, offset)}
                    className={bridgesToneClassNames.blockingBridge}
                    strokeWidth={getPlankWidth(count, layout)}
                  />
                ))}
              </g>
            )}
          </g>
        );
      })}
      {change !== null && (
        <g
          key={`previous-bridge-${change.id}`}
          {...{ [bridgesFigureParts.previous]: "bridge" }}
          style={WIPED_OUT_STYLE}
        >
          {change.previousCount === 0 && change.preview === null && (
            <EdgeDots view={view} edge={change.edge} />
          )}
          {change.previousCount !== 2 && renderPreviousGhost(change)}
          <BridgePlanks
            segment={getEdgeViewSegment(view, change.edge)}
            count={change.previousCount}
            layout={layout}
          />
          {change.previousCount === 2 && renderPreviousGhost(change)}
          {change.preview?.aimed && (
            <GuideLine
              edge={change.edge}
              segment={getEdgeViewSegment(view, change.edge)}
              variant="aimed"
              bridgeCount={change.previousCount}
              pixel={pixel}
            />
          )}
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
            <GuideLine
              key={`guide-${edge}`}
              edge={edge}
              segment={getEdgeViewSegment(view, edge)}
              variant={edge === guide.previewEdge ? "aimed" : "candidate"}
              bridgeCount={bridges[edge]!}
              pixel={pixel}
              opacity={
                guide.aimEdge !== null && edge !== guide.aimEdge
                  ? UNFOCUSED_GUIDE_LINE_OPACITY
                  : 1
              }
            />
          ))}
        </g>
      )}
      {pressedEdge !== null && (
        <g {...{ [bridgesFigureParts.pressedEdge]: pressedEdge }}>
          <GuideLine
            edge={pressedEdge}
            segment={getEdgeViewSegment(view, pressedEdge)}
            variant="aimed"
            bridgeCount={bridges[pressedEdge]!}
            pixel={pixel}
          />
        </g>
      )}
      {candidateEdges && (
        <g {...{ [bridgesFigureParts.candidateHint]: "" }}>
          {candidateEdges.map((edge) => (
            <GuideLine
              key={`crossing-${edge}`}
              edge={edge}
              segment={getEdgeViewSegment(view, edge)}
              variant="candidate"
              bridgeCount={bridges[edge]!}
              pixel={pixel}
            />
          ))}
        </g>
      )}
      {board.islands.map((island, index) => (
        <g
          key={`${island.row}:${island.column}`}
          {...{ [bridgesFigureParts.island]: index }}
        >
          <IslandDisc
            center={islandCenters[index]!}
            clue={island.clue}
            status={islandStatuses[index]!}
          />
        </g>
      ))}
      {change !== null && (
        <g
          key={`previous-islands-${change.id}`}
          {...{ [bridgesFigureParts.previous]: "islands" }}
          style={WIPED_OUT_STYLE}
        >
          {[edges[change.edge]!.from, edges[change.edge]!.to].map((island) => (
            <IslandDisc
              key={island}
              center={islandCenters[island]!}
              clue={board.islands[island]!.clue}
              status={change.previousIslandStatuses[island]!}
            />
          ))}
        </g>
      )}
      {lit && (
        <g {...{ [bridgesFigureParts.lit]: "" }}>
          {bridgedEdges.map((edge) => (
            <BridgePlanks
              key={`lit-${edge}`}
              segment={getEdgeViewSegment(view, edge)}
              count={bridges[edge]!}
              layout={layout}
              lit
            />
          ))}
          {board.islands.map((island, index) => (
            <IslandDisc
              key={`lit-${island.row}:${island.column}`}
              center={islandCenters[index]!}
              clue={island.clue}
              status={islandStatuses[index]!}
              lit
            />
          ))}
        </g>
      )}
      {renderRing(selectedIsland, selectedRingRadius)}
      {pressedIsland !== selectedIsland &&
        renderRing(pressedIsland, selectedRingRadius)}
      {renderRing(targetIsland, TARGET_RING_RADIUS)}
      {renderRing(focusedIsland, FOCUS_RING_RADIUS)}
    </svg>
  );
}
