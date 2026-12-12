import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { lightUpCatalogEntry } from "@/app/game-integration/light-up/light-up-catalog-entry";
import { PlayableLightUp } from "@/app/game-integration/light-up/PlayableLightUp";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function LightUpPlayView() {
  const { problemId } = useParams(lightUpCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(lightUpCatalogEntry, problemId);

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={lightUpCatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayableLightUp
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
