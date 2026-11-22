import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { hakoiriMusumeCatalogEntry } from "@/app/game-integration/hakoiri-musume/hakoiri-musume-catalog-entry";

export function HakoiriMusumeHomeView() {
  const { screenProps } = useGameHome(hakoiriMusumeCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
