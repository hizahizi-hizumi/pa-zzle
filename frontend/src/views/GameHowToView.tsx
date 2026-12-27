import { useLocation } from "react-router";
import { findGameCatalogEntry } from "@/app/game-integration/game-catalog";
import { findGameScreens } from "@/app/game-integration/game-screens";
import { usePlayClockPause } from "@/app/game-integration/use-play-clock-pause";
import {
  readGameGuidePlayProblemId,
  readGameGuideReturnTo,
} from "@/app/navigation/game-guide-navigation";
import { useHowToPlayPresence } from "@/features/records/hooks/use-how-to-play-presence";
import { useNavigate, useParams } from "@/router";
import { NotFoundView } from "@/views/NotFoundView";

export function GameHowToView() {
  const { game: gameId } = useParams("/puzzles/:game/how-to");
  const game = findGameCatalogEntry(gameId);
  const screens = findGameScreens(gameId);
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = readGameGuideReturnTo(location.state, gameId);
  useHowToPlayPresence(gameId);
  usePlayClockPause(gameId, readGameGuidePlayProblemId(location.state, gameId));

  if (!game || !screens) return <NotFoundView />;
  function openGameHome() {
    navigate("/puzzles/:game", { params: { game: gameId }, replace: true });
  }
  function close() {
    if (returnTo !== null) navigate(-1);
    else openGameHome();
  }
  // 閉じるときに遊び方を開く前の画面へ戻れるよう、履歴を置き換えて遷移元を引き継ぐ。
  function openTutorial() {
    navigate("/puzzles/:game/tutorial", {
      params: { game: gameId },
      replace: true,
      state: location.state,
    });
  }
  return (
    <section className="mx-auto max-w-3xl py-8 text-center">
      <h1 className="text-heading">{game.name}の遊び方</h1>
      <screens.HowToPlay
        open={true}
        onClose={close}
        onOpenTutorial={openTutorial}
      />
    </section>
  );
}
