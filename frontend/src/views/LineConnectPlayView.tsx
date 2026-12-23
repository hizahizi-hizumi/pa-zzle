import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { lineConnectCatalogEntry } from "@/app/game-integration/line-connect/line-connect-catalog-entry";
import { PlayableLineConnect } from "@/app/game-integration/line-connect/PlayableLineConnect";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function LineConnectPlayView() {
  const { problemId } = useParams(lineConnectCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(
    lineConnectCatalogEntry,
    problemId,
  );

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={lineConnectCatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayableLineConnect
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
