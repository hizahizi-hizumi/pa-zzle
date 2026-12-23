import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { PlayableShikaku } from "@/app/game-integration/shikaku/PlayableShikaku";
import { shikakuCatalogEntry } from "@/app/game-integration/shikaku/shikaku-catalog-entry";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function ShikakuPlayView() {
  const { problemId } = useParams(shikakuCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(shikakuCatalogEntry, problemId);

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={shikakuCatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayableShikaku
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
