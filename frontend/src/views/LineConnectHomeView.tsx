import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { lineConnectCatalogEntry } from "@/app/game-integration/line-connect/line-connect-catalog-entry";

export function LineConnectHomeView() {
  const { screenProps } = useGameHome(lineConnectCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
