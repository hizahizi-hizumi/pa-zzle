import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { loopPuzzleCatalogEntry } from "@/app/game-integration/loop-puzzle/loop-puzzle-catalog-entry";
import { PlayableLoopPuzzle } from "@/app/game-integration/loop-puzzle/PlayableLoopPuzzle";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function LoopPuzzlePlayView() {
  const { problemId } = useParams(loopPuzzleCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(
    loopPuzzleCatalogEntry,
    problemId,
  );

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={loopPuzzleCatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayableLoopPuzzle
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
