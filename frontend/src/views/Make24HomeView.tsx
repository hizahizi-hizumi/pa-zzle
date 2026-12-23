import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { make24CatalogEntry } from "@/app/game-integration/make-24/make-24-catalog-entry";

export function Make24HomeView() {
  const { screenProps } = useGameHome(make24CatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
