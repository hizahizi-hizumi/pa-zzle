import { findGameCatalogEntry } from "@/app/game-integration/game-catalog";
import { findGameProblemDifficulty } from "@/app/game-integration/game-catalog-entry";
import { findGameScreens } from "@/app/game-integration/game-screens";
import { PlayUnavailableNotice } from "@/components/PlayUnavailableNotice";
import { useParams } from "@/router";
import { NotFoundView } from "@/views/NotFoundView";

export function GamePlayView() {
  const { game: gameId, problemId } = useParams(
    "/puzzles/:game/play/:problemId",
  );
  const game = findGameCatalogEntry(gameId);
  const screens = findGameScreens(gameId);

  if (!game || !screens) return <NotFoundView />;
  const { Play, ProblemPoolGate } = screens;
  const difficulty = findGameProblemDifficulty(game, problemId);
  const play = difficulty ? (
    <Play key={problemId} difficulty={difficulty} problemId={problemId} />
  ) : (
    <PlayUnavailableNotice
      title="この問題は遊べません"
      backTo={game.homePath}
    />
  );
  return ProblemPoolGate ? <ProblemPoolGate>{play}</ProblemPoolGate> : play;
}
