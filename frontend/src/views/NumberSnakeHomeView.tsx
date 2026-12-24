import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { numberSnakeCatalogEntry } from "@/app/game-integration/number-snake/number-snake-catalog-entry";

export function NumberSnakeHomeView() {
  const { screenProps } = useGameHome(numberSnakeCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
