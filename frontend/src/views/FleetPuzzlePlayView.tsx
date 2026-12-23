import { fleetPuzzleCatalogEntry } from "@/app/game-integration/fleet-puzzle/fleet-puzzle-catalog-entry";
import { PlayableFleetPuzzle } from "@/app/game-integration/fleet-puzzle/PlayableFleetPuzzle";
import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";

export function FleetPuzzlePlayView() {
  const { problemId } = useParams(fleetPuzzleCatalogEntry.playPath);
  const difficulty = findGameProblemDifficulty(
    fleetPuzzleCatalogEntry,
    problemId,
  );

  if (!difficulty) {
    return (
      <PlayUnavailableNotice
        title="この問題は現在遊べません"
        backTo={fleetPuzzleCatalogEntry.homePath}
      />
    );
  }

  return (
    <PlayableFleetPuzzle
      key={problemId}
      difficulty={difficulty}
      problemId={problemId}
    />
  );
}
