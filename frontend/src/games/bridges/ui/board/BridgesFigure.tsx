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
  CLUE_BASELINE_OFFSET,
  CLUE_FONT_SIZE,
  FOCUS_RING_RADIUS,
  GUIDE_LINE_PX,
  HOVER_GHOST_OPACITY,
  OVER_RIM_RADIUS,
  OVER_RIM_WIDTH,
  TARGET_RING_RADIUS,
  UNFOCUSED_GUIDE_LINE_OPACITY,
} from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
import type { BridgesFigureGuide } from "@/games/bridges/ui/board/BridgesFigure/figure-contract";
import { offsetSegment } from "@/games/bridges/ui/board/BridgesFigure/figure-layout";
import { GhostBridge } from "@/games/bridges/ui/board/BridgesFigure/GhostBridge";
import { GridDots } from "@/games/bridges/ui/board/BridgesFigure/GridDots";
import { GuideLine } from "@/games/bridges/ui/board/BridgesFigure/GuideLine";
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
import {
  bridgesIslandTones,
  bridgesToneClassNames,
} from "@/games/bridges/ui/bridges-tone";
import { cn } from "@/lib/utils";

export { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
export type { BridgesFigureGuide } from "@/games/bridges/ui/board/BridgesFigure/figure-contract";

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
  showsBlockingEdges?: boolean;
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
  showsBlockingEdges = false,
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

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${view.width} ${view.height}`}
      className="absolute inset-0 size-full"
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
      <GridDots view={view} hiddenUnderEdges={markedEdges} hidden={lit} />
      {ghostEdge !== null && bridges[ghostEdge] !== 2 && (
        <GhostBridge
          segment={getEdgeViewSegment(view, ghostEdge)}
          current={bridges[ghostEdge]!}
          layout={layout}
          opacity={ghostOpacity}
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
              [bridgesFigureParts.bridgeCrossAxis]:
                orientation === "horizontal" ? "y" : "x",
            }}
          >
            <BridgePlanks
              segment={segment}
              count={count}
              layout={layout}
              lit={lit}
            />
            {blockingEdges.includes(edge) && (
              <g
                {...{ [bridgesFigureParts.blockingBridge]: edge }}
                opacity={showsBlockingEdges ? 1 : 0}
              >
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
      {board.islands.map((island, index) => {
        const center = islandCenters[index]!;
        const tone = bridgesIslandTones[islandStatuses[index]!];
        return (
          <g key={`${island.row}:${island.column}`}>
            <circle
              cx={center.x}
              cy={center.y}
              r={ISLAND_RADIUS}
              className={tone.land}
            />
            {lit && (
              <circle
                data-clear="appear"
                cx={center.x}
                cy={center.y}
                r={ISLAND_RADIUS}
                className={bridgesToneClassNames.islandLit}
              />
            )}
            {tone.rim && (
              <circle
                cx={center.x}
                cy={center.y}
                r={OVER_RIM_RADIUS}
                fill="none"
                strokeWidth={OVER_RIM_WIDTH}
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
