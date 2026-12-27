import { findGameCatalogEntry } from "@/app/game-integration/game-catalog";
import { useParams } from "@/router";
import { GameHome } from "@/views/GameHomeView/GameHome";
import { NotFoundView } from "@/views/NotFoundView";

export function GameHomeView() {
  const { game: gameId } = useParams("/puzzles/:game");
  const game = findGameCatalogEntry(gameId);

  if (!game) return <NotFoundView />;
  // 別のゲームのホームへ移っても同じルートなので、前のゲームで開いていたレベルと選んでいた問題を引き継がないよう作り直す。
  return <GameHome key={game.id} game={game} />;
}
