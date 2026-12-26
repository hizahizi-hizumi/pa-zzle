import { useState } from "react";

import type { TutorialStageBoardIntro } from "@/components/TutorialOverlay";
import type { GameProgress } from "@/games/play";
import type { ReflectionLaserView } from "@/games/reflection/play/use-reflection-play";
import type {
  ReflectionBoard as ReflectionBoardState,
  ReflectionInventory,
  ReflectionPiece,
} from "@/games/reflection/puzzle/board";
import type {
  ReflectionClue,
  ReflectionEntry,
} from "@/games/reflection/puzzle/laser";
import { listReflectionClueMatches } from "@/games/reflection/puzzle/rules";
import type { ReflectionSelection } from "@/games/reflection/session/session";
import { getReflectionStageStyles } from "@/games/reflection/ui/board/board-geometry";
import type { ReflectionCue } from "@/games/reflection/ui/board/cue";
import { ReflectionBoard } from "@/games/reflection/ui/board/ReflectionBoard";
import { ReflectionStock } from "@/games/reflection/ui/ReflectionStock";
import { ReflectionTutorialRewind } from "@/games/reflection/ui/ReflectionTutorial/ReflectionTutorialStage/ReflectionTutorialRewind";

export type ReflectionTutorialView = {
  board: ReflectionBoardState;
  stock: ReflectionInventory;
  selection: ReflectionSelection | null;
  laser: ReflectionLaserView | null;
  cues: readonly ReflectionCue[];
};

type ReflectionTutorialStageProps = {
  intro: TutorialStageBoardIntro;
  clues: readonly ReflectionClue[];
  inventory: ReflectionInventory;
  goal: ReflectionTutorialView;
  solvingView: ReflectionTutorialView;
  progress: GameProgress;
  interactionDisabled: boolean;
  onSelectCell: (cellIndex: number) => void;
  onSelectStockPiece: (piece: ReflectionPiece) => void;
  onSelectClue: (entry: ReflectionEntry) => void;
  onRemovePiece: (cellIndex: number) => void;
  onClearAnimationComplete: () => void;
};

// 縦に使うのは、盤面とストックの間（gap-3.5）と、上下の余白（pt-4・pb-8）。
const stageStyles = getReflectionStageStyles({
  reservedHeight: "3.875rem",
  maximumWidth: "28rem",
});

export function ReflectionTutorialStage({
  intro: { scene, playing, onSceneEnd },
  clues,
  inventory,
  goal,
  solvingView,
  progress,
  interactionDisabled,
  onSelectCell,
  onSelectStockPiece,
  onSelectClue,
  onRemovePiece,
  onClearAnimationComplete,
}: ReflectionTutorialStageProps) {
  const goalShown = scene === "goal";
  const [goalLightSpread, setGoalLightSpread] = useState(false);
  const view = goalShown ? goal : solvingView;
  const boardProgress: GameProgress = goalShown
    ? goalLightSpread
      ? "result"
      : "clearing"
    : progress;

  function handleGoalLightSpread(): void {
    setGoalLightSpread(true);
  }

  return (
    // 上下に余白を取る。上は、上の辺の外周ヒントの外に出す今の光のマスの数を、上の進み具合に重ねないため。
    // 下は、ストックを指す指を、盤面の下の一言に重ねないため。
    <div className="flex flex-col items-center gap-3.5 pt-4 pb-8">
      <div className="relative aspect-square" style={stageStyles.board}>
        <ReflectionTutorialRewind
          active={scene === "start" && playing}
          goal={goal.board}
          onComplete={onSceneEnd}
        >
          <ReflectionBoard
            board={view.board}
            clues={clues}
            clueMatches={listReflectionClueMatches(view.board, clues)}
            selection={view.selection}
            laser={view.laser}
            interactionDisabled={interactionDisabled || scene !== null}
            progress={boardProgress}
            cues={view.cues}
            onSelectCell={onSelectCell}
            onSelectClue={onSelectClue}
            onRemovePiece={onRemovePiece}
            onClearAnimationComplete={
              goalShown ? handleGoalLightSpread : onClearAnimationComplete
            }
          />
        </ReflectionTutorialRewind>
      </div>
      <div style={stageStyles.stock}>
        <ReflectionStock
          inventory={inventory}
          stock={view.stock}
          selection={view.selection}
          selectedBoardPiece={
            view.selection?.type === "cell"
              ? (view.board.cells[view.selection.cellIndex] ?? null)
              : null
          }
          // 導入の間は盤面の領域ごと押せないので、始めの盤面ではピースを押せる姿のまま見せる。
          disabled={false}
          cues={view.cues}
          onSelectStockPiece={onSelectStockPiece}
        />
      </div>
    </div>
  );
}
