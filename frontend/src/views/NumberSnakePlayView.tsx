import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { numberSnakeCatalogEntry } from "@/app/game-integration/number-snake/number-snake-catalog-entry";
import { PlayableNumberSnake } from "@/app/game-integration/number-snake/PlayableNumberSnake";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function NumberSnakePlayView() {
  const { problemId } = useParams(numberSnakeCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(
    numberSnakeCatalogEntry,
    problemId,
  );

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={numberSnakeCatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayableNumberSnake
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
