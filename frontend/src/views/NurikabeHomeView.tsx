import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { nurikabeCatalogEntry } from "@/app/game-integration/nurikabe/nurikabe-catalog-entry";

export function NurikabeHomeView() {
  const { screenProps } = useGameHome(nurikabeCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
