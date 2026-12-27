import { useLocation } from "react-router";
import { findGameCatalogEntry } from "@/app/game-integration/game-catalog";
import { toZukanGameSource } from "@/app/game-integration/game-catalog-entry";
import { findGameScreens } from "@/app/game-integration/game-screens";
import { usePlayClockPause } from "@/app/game-integration/use-play-clock-pause";
import {
  readGameGuideDifficulty,
  readGameGuidePlayProblemId,
  readGameGuideReturnTo,
} from "@/app/navigation/game-guide-navigation";
import {
  selectAnyRandomProblemId,
  selectRandomProblemId,
} from "@/features/random-play/random-problem-selection";
import { parseDifficultyLevel } from "@/games/difficulty";
import { useNavigate, useParams } from "@/router";
import { NotFoundView } from "@/views/NotFoundView";

export function GameTutorialView() {
  const { game: gameId } = useParams("/puzzles/:game/tutorial");
  const game = findGameCatalogEntry(gameId);
  const screens = findGameScreens(gameId);
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = readGameGuideReturnTo(location.state, gameId);
  const playProblemId = readGameGuidePlayProblemId(location.state, gameId);
  usePlayClockPause(gameId, playProblemId);
  const difficulty =
    parseDifficultyLevel(
      readGameGuideDifficulty(location.state) ?? undefined,
    ) ?? "1";

  if (!game || !screens) return <NotFoundView />;
  function openGameHome() {
    navigate("/puzzles/:game", { params: { game: gameId }, replace: true });
  }
  function close() {
    if (returnTo !== null) navigate(-1);
    else openGameHome();
  }
  function startPlay() {
    const currentGame = findGameCatalogEntry(gameId);
    if (!currentGame) return;
    const source = toZukanGameSource(currentGame);
    const problemId =
      selectRandomProblemId(source, difficulty) ??
      selectAnyRandomProblemId(source, difficulty);
    if (problemId === null) {
      openGameHome();
      return;
    }
    navigate("/puzzles/:game/play/:problemId", {
      params: { game: gameId, problemId },
      replace: true,
    });
  }
  return (
    <section className="mx-auto max-w-3xl py-8 text-center">
      <h1 className="text-heading">{game.name}のチュートリアル</h1>
      <screens.Tutorial
        open={true}
        onClose={close}
        playStart={
          playProblemId !== null
            ? undefined
            : { difficulty, onStart: startPlay }
        }
      />
    </section>
  );
}
