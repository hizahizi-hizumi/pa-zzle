import type { CSSProperties } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { BridgesEdgeNotice } from "@/games/bridges/play/use-bridges-play";
import {
  type BridgesBoard as BridgesBoardState,
  getBridgesNetwork,
} from "@/games/bridges/puzzle/board";
import type { BridgesIslandStatus } from "@/games/bridges/puzzle/rules";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import type {
  BridgesExampleCandidate,
  BridgesExampleCycle,
} from "@/games/bridges/ui/BridgesHowToPlayDialog/example-board";
import type { BridgesHowToPlayHint } from "@/games/bridges/ui/BridgesHowToPlayDialog/figure-boards";
import {
  bridgesFigureCellClassName,
  getBridgesFigureBoxStyle,
} from "@/games/bridges/ui/BridgesHowToPlayDialog/figure-size";
import { getBridgesHintPlacement } from "@/games/bridges/ui/BridgesHowToPlayDialog/TouchableExample/hint-placement";
import { BridgesBoard } from "@/games/bridges/ui/board/BridgesBoard";
import {
  type BoardRect,
  type BoardView,
  createBoardView,
  getIslandCenter,
  toViewPoint,
} from "@/games/bridges/ui/board/board-geometry";
import { bridgesGroundDesign } from "@/games/bridges/ui/bridges-ground-design";
import { cn } from "@/lib/utils";

type ExampleBoardProps = {
  board: BridgesBoardState;
  bridges: readonly BridgeCount[];
  islandStatuses: readonly BridgesIslandStatus[];
  edgeNotice: BridgesEdgeNotice | null;
  clearing: boolean;
  solved: boolean;
  hint: BridgesHowToPlayHint | null;
  candidates: readonly BridgesExampleCandidate[];
  selectedIsland: number | null;
  onCycleEdge: (cycle: BridgesExampleCycle) => void;
  onSelectIsland: (island: number | null) => void;
  onShowCandidates: () => void;
  onMissPress: () => void;
  onClearAnimationComplete: () => void;
};

const playScene = getPlaySceneAttributes(bridgesGroundDesign);

const CANDIDATE_MARK_SIZE =
  "max(18px, calc(var(--bridges-figure-cell) * 0.42))";

function toPlacementStyle(view: BoardView, rect: BoardRect): CSSProperties {
  return {
    left: `${(rect.x / view.width) * 100}%`,
    top: `${(rect.y / view.height) * 100}%`,
    width: `${(rect.width / view.width) * 100}%`,
    height: `${(rect.height / view.height) * 100}%`,
  };
}

function renderHint(view: BoardView, hint: BridgesHowToPlayHint) {
  const { rect, outline, pointer, corner, gesture } = getBridgesHintPlacement(
    view,
    hint,
  );
  return (
    <span
      aria-hidden="true"
      data-hint={hint.kind}
      className="pointer-events-none absolute"
      style={
        {
          ...toPlacementStyle(view, rect),
          "--how-to-play-unit": "var(--bridges-figure-cell)",
        } as CSSProperties
      }
    >
      <HowToPlayPressHint
        frame="edge"
        outline={outline}
        pointer={pointer}
        corner={corner}
        gesture={gesture}
      />
    </span>
  );
}

export function ExampleBoard({
  board,
  bridges,
  islandStatuses,
  edgeNotice,
  clearing,
  solved,
  hint,
  candidates,
  selectedIsland,
  onCycleEdge,
  onSelectIsland,
  onShowCandidates,
  onMissPress,
  onClearAnimationComplete,
}: ExampleBoardProps) {
  const view = createBoardView(board);
  const { edges } = getBridgesNetwork(board);

  function getCandidateStyle({ edge, island }: BridgesExampleCandidate) {
    const other =
      edges[edge]!.from === island ? edges[edge]!.to : edges[edge]!.from;
    const start = getIslandCenter(board.islands[island]!);
    const end = getIslandCenter(board.islands[other]!);
    const center = toViewPoint(view, {
      x: start.x + Math.sign(end.x - start.x),
      y: start.y + Math.sign(end.y - start.y),
    });
    return {
      left: `${(center.x / view.width) * 100}%`,
      top: `${(center.y / view.height) * 100}%`,
      width: CANDIDATE_MARK_SIZE,
      height: CANDIDATE_MARK_SIZE,
    };
  }

  return (
    <div
      {...playScene}
      className={cn(
        "relative shrink-0 overflow-hidden rounded-md",
        bridgesFigureCellClassName,
      )}
      style={{ ...playScene.style, ...getBridgesFigureBoxStyle(board) }}
    >
      <BridgesBoard
        board={board}
        bridges={bridges}
        islandStatuses={islandStatuses}
        edgeNotice={edgeNotice}
        clearing={clearing}
        solved={solved}
        interactionDisabled={solved}
        sea="surface"
        touchScrollLock="islands"
        selectedIsland={selectedIsland}
        onCycleEdge={(edge, gesture) =>
          onCycleEdge({ edge, gesture, direction: "forward" })
        }
        onCycleEdgeBackward={(edge) =>
          onCycleEdge({ edge, gesture: "edge", direction: "backward" })
        }
        onIneffectivePress={(kind) => {
          if (kind === "candidates") {
            onShowCandidates();
          } else {
            onMissPress();
          }
        }}
        onSelectIsland={onSelectIsland}
        onClearAnimationComplete={onClearAnimationComplete}
      />
      {candidates.map((candidate) => (
        <span
          key={candidate.edge}
          aria-hidden="true"
          data-candidate-edge={candidate.edge}
          data-candidate-verdict={candidate.allowed ? "allowed" : "disallowed"}
          className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2"
          style={getCandidateStyle(candidate)}
        >
          <HowToPlayVerdictMark
            verdict={candidate.allowed ? "allowed" : "disallowed"}
            placement="board-tag"
          />
        </span>
      ))}
      {hint === null ? null : renderHint(view, hint)}
    </div>
  );
}
