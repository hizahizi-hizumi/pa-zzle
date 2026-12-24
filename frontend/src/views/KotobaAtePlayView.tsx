import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { kotobaAteCatalogEntry } from "@/app/game-integration/kotoba-ate/kotoba-ate-catalog-entry";
import { PlayableKotobaAte } from "@/app/game-integration/kotoba-ate/PlayableKotobaAte";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function KotobaAtePlayView() {
  const { problemId } = useParams(kotobaAteCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(
    kotobaAteCatalogEntry,
    problemId,
  );

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={kotobaAteCatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayableKotobaAte
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
