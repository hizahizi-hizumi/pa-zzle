import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { bridgesCatalogEntry } from "@/app/game-integration/bridges/bridges-catalog-entry";

export function BridgesHomeView() {
  const { screenProps } = useGameHome(bridgesCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
