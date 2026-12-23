import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { make24CatalogEntry } from "@/app/game-integration/make-24/make-24-catalog-entry";
import { PlayableMake24 } from "@/app/game-integration/make-24/PlayableMake24";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function Make24PlayView() {
  const { problemId } = useParams(make24CatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(make24CatalogEntry, problemId);

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={make24CatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayableMake24
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
