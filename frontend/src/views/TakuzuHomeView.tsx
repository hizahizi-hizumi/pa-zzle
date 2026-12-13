import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { takuzuCatalogEntry } from "@/app/game-integration/takuzu/takuzu-catalog-entry";

export function TakuzuHomeView() {
  const { screenProps } = useGameHome(takuzuCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
