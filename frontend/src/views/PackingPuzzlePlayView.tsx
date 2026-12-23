import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { PlayablePackingPuzzle } from "@/app/game-integration/packing-puzzle/PlayablePackingPuzzle";
import { packingPuzzleCatalogEntry } from "@/app/game-integration/packing-puzzle/packing-puzzle-catalog-entry";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function PackingPuzzlePlayView() {
  const { problemId } = useParams(packingPuzzleCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(
    packingPuzzleCatalogEntry,
    problemId,
  );

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={packingPuzzleCatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayablePackingPuzzle
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
