import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { pearlLoopCatalogEntry } from "@/app/game-integration/pearl-loop/pearl-loop-catalog-entry";

export function PearlLoopHomeView() {
  const { screenProps } = useGameHome(pearlLoopCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
