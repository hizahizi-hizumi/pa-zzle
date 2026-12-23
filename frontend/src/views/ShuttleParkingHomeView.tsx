import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { shuttleParkingCatalogEntry } from "@/app/game-integration/shuttle-parking/shuttle-parking-catalog-entry";

export function ShuttleParkingHomeView() {
  const { screenProps } = useGameHome(shuttleParkingCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
