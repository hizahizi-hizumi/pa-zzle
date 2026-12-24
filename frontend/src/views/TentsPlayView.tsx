import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { PlayableTents } from "@/app/game-integration/tents/PlayableTents";
import { tentsCatalogEntry } from "@/app/game-integration/tents/tents-catalog-entry";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function TentsPlayView() {
  const { problemId } = useParams(tentsCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(tentsCatalogEntry, problemId);

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={tentsCatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayableTents
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
