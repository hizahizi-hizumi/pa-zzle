import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { skyscrapersCatalogEntry } from "@/app/game-integration/skyscrapers/skyscrapers-catalog-entry";

export function SkyscrapersHomeView() {
  const { screenProps } = useGameHome(skyscrapersCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
