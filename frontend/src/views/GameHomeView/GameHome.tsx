import { useEffect } from "react";
import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import type { GameCatalogEntry } from "@/app/game-integration/game-catalog-entry";

type GameHomeProps = { game: GameCatalogEntry };

export function GameHome({ game }: GameHomeProps) {
  const { screenProps } = useGameHome(game);
  useEffect(() => game.preloadProblemPool?.(), [game]);

  return <GameHomeScreen {...screenProps} />;
}
