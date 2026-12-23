import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { shikakuCatalogEntry } from "@/app/game-integration/shikaku/shikaku-catalog-entry";

export function ShikakuHomeView() {
  const { screenProps } = useGameHome(shikakuCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
