import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { nurikabeCatalogEntry } from "@/app/game-integration/nurikabe/nurikabe-catalog-entry";
import { PlayableNurikabe } from "@/app/game-integration/nurikabe/PlayableNurikabe";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function NurikabePlayView() {
  const { problemId } = useParams(nurikabeCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(nurikabeCatalogEntry, problemId);

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={nurikabeCatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayableNurikabe
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
