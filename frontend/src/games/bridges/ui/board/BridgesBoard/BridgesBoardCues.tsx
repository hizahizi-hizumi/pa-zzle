import type { CSSProperties } from "react";

import { TutorialCue } from "@/components/TutorialCue";
import {
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
  TutorialSpotlight,
} from "@/components/TutorialSpotlight";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { getGhostBridgeWidth } from "@/games/bridges/ui/board/BridgesFigure";
import type {
  BridgesBoardCue,
  BridgesBoardSpotlight,
} from "@/games/bridges/ui/board/board-cue";
import {
  type BoardRect,
  type BoardView,
  getEdgeViewBand,
  getEdgeViewSegment,
  getIslandViewRect,
  getPhoneCellSize,
} from "@/games/bridges/ui/board/board-geometry";
import {
  getPlankOffsets,
  getPlankWidth,
  plankLayouts,
  RAIL_OVERHANG_PX,
} from "@/games/bridges/ui/board/plank-layout";

function toPlacementStyle(view: BoardView, rect: BoardRect): CSSProperties {
  return {
    left: `${(rect.x / view.width) * 100}%`,
    top: `${(rect.y / view.height) * 100}%`,
    width: `${(rect.width / view.width) * 100}%`,
    height: `${(rect.height / view.height) * 100}%`,
  };
}

/** 橋の板ごとの、縁の線まで含めた範囲。島の岸の丸みとの間に隙間を残さないよう、島の中心まで延ばす。 */
function listPlankViewRects(
  view: BoardView,
  edge: number,
  count: BridgeCount,
  compact: boolean,
): BoardRect[] {
  const { start, end } = getEdgeViewSegment(view, edge);
  const layout = compact ? plankLayouts.compact : plankLayouts.regular;
  const width =
    getPlankWidth(count, layout) +
    (2 * RAIL_OVERHANG_PX) / getPhoneCellSize(view.board);
  return getPlankOffsets(count, layout).map((offset) =>
    start.y === end.y
      ? {
          x: start.x,
          y: start.y + offset - width / 2,
          width: end.x - start.x,
          height: width,
        }
      : {
          x: start.x + offset - width / 2,
          y: start.y,
          width,
          height: end.y - start.y,
        },
  );
}

type BridgesBoardCuesProps = {
  view: BoardView;
  bridges: readonly BridgeCount[];
  cues: readonly BridgesBoardCue[];
  spotlight: BridgesBoardSpotlight | null;
  compact: boolean;
};

export function BridgesBoardCues({
  view,
  bridges,
  cues,
  spotlight,
  compact,
}: BridgesBoardCuesProps) {
  const washedIslands =
    spotlight === null
      ? []
      : [...view.board.islands.keys()].filter(
          (island) => !spotlight.islands.includes(island),
        );
  const washedEdges =
    spotlight === null
      ? []
      : [...bridges.keys()].filter(
          (edge) => bridges[edge] !== 0 && !spotlight.edges.includes(edge),
        );
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {cues.map((cue) => (
        <span
          key={`${cue.kind}-${cue.edge}`}
          data-cue-edge={cue.edge}
          className="absolute rounded-sm"
          style={toPlacementStyle(
            view,
            getEdgeViewBand(
              view,
              cue.edge,
              getGhostBridgeWidth(bridges[cue.edge]!, compact),
            ),
          )}
        >
          {cue.kind === "mark" ? (
            cue.pointed ? (
              // 板の帯は細く、下の縁の外には島や別の帯が詰まるので、指は帯の中に置く。
              <TutorialCue
                kind="pointer"
                recallId={cue.recallId}
                placement="center"
              />
            ) : (
              <TutorialCue kind="mark" recallId={cue.recallId} />
            )
          ) : (
            <TutorialCue kind="acknowledgement" id={cue.id} />
          )}
        </span>
      ))}
      {/* 盤面は画面全体の海の上にあるので、盤面の四角を覆うと海の途中に板があるように見える。目立たせない島と橋だけを覆う。 */}
      {washedIslands.map((island) => (
        <span
          key={`washed-island-${island}`}
          {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
          className="absolute rounded-full"
          style={toPlacementStyle(view, getIslandViewRect(view, island))}
        />
      ))}
      {washedEdges.flatMap((edge) =>
        listPlankViewRects(view, edge, bridges[edge]!, compact).map((rect) => (
          <span
            key={`washed-plank-${edge}-${rect.x}-${rect.y}`}
            {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
            className="absolute"
            style={toPlacementStyle(view, rect)}
          />
        )),
      )}
      {spotlight?.islands.map((island) => (
        <span
          key={`spotlit-island-${island}`}
          data-spotlit-island={island}
          className="absolute rounded-full"
          style={toPlacementStyle(view, getIslandViewRect(view, island))}
        >
          <TutorialSpotlight active className="inset-0 rounded-full" />
        </span>
      ))}
      {spotlight?.edges.map((edge) => (
        <span
          key={`spotlit-edge-${edge}`}
          data-spotlit-edge={edge}
          className="absolute rounded-sm"
          style={toPlacementStyle(view, getEdgeViewBand(view, edge))}
        >
          <TutorialSpotlight active className="inset-0 rounded-sm" />
        </span>
      ))}
    </div>
  );
}
