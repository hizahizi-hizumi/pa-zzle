import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { minesweeperCatalogEntry } from "@/app/game-integration/minesweeper/minesweeper-catalog-entry";

export function MinesweeperHomeView() {
  const { screenProps } = useGameHome(minesweeperCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
