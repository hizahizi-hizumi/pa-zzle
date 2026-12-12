import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { magicSquareCatalogEntry } from "@/app/game-integration/magic-square/magic-square-catalog-entry";

export function MagicSquareHomeView() {
  const { screenProps } = useGameHome(magicSquareCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
