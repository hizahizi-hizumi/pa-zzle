import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { kotobaAteCatalogEntry } from "@/app/game-integration/kotoba-ate/kotoba-ate-catalog-entry";

export function KotobaAteHomeView() {
  const { screenProps } = useGameHome(kotobaAteCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
