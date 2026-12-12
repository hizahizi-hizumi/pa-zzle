import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { iceFloorMazeCatalogEntry } from "@/app/game-integration/ice-floor-maze/ice-floor-maze-catalog-entry";

export function IceFloorMazeHomeView() {
  const { screenProps } = useGameHome(iceFloorMazeCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
