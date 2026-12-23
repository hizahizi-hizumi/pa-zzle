import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { PlayableSkyscrapers } from "@/app/game-integration/skyscrapers/PlayableSkyscrapers";
import { skyscrapersCatalogEntry } from "@/app/game-integration/skyscrapers/skyscrapers-catalog-entry";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function SkyscrapersPlayView() {
  const { problemId } = useParams(skyscrapersCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(
    skyscrapersCatalogEntry,
    problemId,
  );

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={skyscrapersCatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayableSkyscrapers
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
