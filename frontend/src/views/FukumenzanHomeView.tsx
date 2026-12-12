import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { fukumenzanCatalogEntry } from "@/app/game-integration/fukumenzan/fukumenzan-catalog-entry";

export function FukumenzanHomeView() {
  const { screenProps } = useGameHome(fukumenzanCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
