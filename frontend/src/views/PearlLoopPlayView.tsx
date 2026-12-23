import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { PlayablePearlLoop } from "@/app/game-integration/pearl-loop/PlayablePearlLoop";
import { pearlLoopCatalogEntry } from "@/app/game-integration/pearl-loop/pearl-loop-catalog-entry";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function PearlLoopPlayView() {
  const { problemId } = useParams(pearlLoopCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(
    pearlLoopCatalogEntry,
    problemId,
  );

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={pearlLoopCatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayablePearlLoop
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
