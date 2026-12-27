import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { minesweeperCatalogEntry } from "@/app/game-integration/minesweeper/minesweeper-catalog-entry";
import { usePlayableGame } from "@/app/game-integration/playable-game";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";
import { createMinesweeperDiagnosticSnapshot } from "@/games/minesweeper/diagnostics";
import type { MinesweeperDifficulty } from "@/games/minesweeper/difficulty";
import { useMinesweeperPlay } from "@/games/minesweeper/play/use-minesweeper-play";
import { createMinesweeperPlayAttemptProgress } from "@/games/minesweeper/play-attempt";
import {
  createMinesweeperPlayRecord,
  minesweeperPlayRecordDefinition,
} from "@/games/minesweeper/play-record";
import { selectMinesweeperProblemById } from "@/games/minesweeper/problem-selection";
import { MinesweeperDiagnostics } from "@/games/minesweeper/ui/MinesweeperDiagnostics";
import { MinesweeperPlay } from "@/games/minesweeper/ui/MinesweeperPlay";

type PlayableMinesweeperProps = {
  difficulty: MinesweeperDifficulty;
  problemId: ProblemId;
};

export function PlayableMinesweeper({
  difficulty,
  problemId,
}: PlayableMinesweeperProps) {
  const requestedProblem = useRequestedProblem(
    selectMinesweeperProblemById,
    difficulty,
    problemId,
  );
  const play = useMinesweeperPlay(
    difficulty,
    requestedProblem,
    undefined,
    problemId,
  );
  const { screenProps, diagnostics } = usePlayableGame({
    game: minesweeperCatalogEntry,
    play,
    playRecordDefinition: minesweeperPlayRecordDefinition,
    createPlayRecord: createMinesweeperPlayRecord,
    createPlayAttemptProgress: createMinesweeperPlayAttemptProgress,
    createDiagnosticSnapshot(buildRevision) {
      return createMinesweeperDiagnosticSnapshot({
        difficulty,
        problemIdentity: play.problemIdentity,
        buildRevision,
      });
    },
  });

  return (
    <>
      <MinesweeperPlay
        {...screenProps}
        rows={play.rows}
        columns={play.columns}
        mineCount={play.mineCount}
        flagCount={play.flagCount}
        mistakeCount={play.mistakeCount}
        visibleCells={play.visibleCells}
        operation={play.operation}
        inputMode={play.inputMode}
        onChangeInputMode={play.changeInputMode}
        onRevealCell={play.revealCell}
        onToggleFlag={play.toggleFlag}
        onChordCell={play.chordCell}
      />
      {diagnostics.snapshot && (
        <MinesweeperDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
