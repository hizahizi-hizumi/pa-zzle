import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { nanpureCatalogEntry } from "@/app/game-integration/nanpure/nanpure-catalog-entry";

export function NanpureHomeView() {
  const { screenProps } = useGameHome(nanpureCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
