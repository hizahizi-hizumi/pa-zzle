import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { tentsCatalogEntry } from "@/app/game-integration/tents/tents-catalog-entry";

export function TentsHomeView() {
  const { screenProps } = useGameHome(tentsCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
