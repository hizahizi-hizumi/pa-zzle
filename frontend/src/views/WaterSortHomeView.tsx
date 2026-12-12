import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { waterSortCatalogEntry } from "@/app/game-integration/water-sort/water-sort-catalog-entry";

export function WaterSortHomeView() {
  const { screenProps } = useGameHome(waterSortCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
