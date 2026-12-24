import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { fleetPuzzleCatalogEntry } from "@/app/game-integration/fleet-puzzle/fleet-puzzle-catalog-entry";

export function FleetPuzzleHomeView() {
  const { screenProps } = useGameHome(fleetPuzzleCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
