import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { packingPuzzleCatalogEntry } from "@/app/game-integration/packing-puzzle/packing-puzzle-catalog-entry";

export function PackingPuzzleHomeView() {
  const { screenProps } = useGameHome(packingPuzzleCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
