import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { loopPuzzleCatalogEntry } from "@/app/game-integration/loop-puzzle/loop-puzzle-catalog-entry";

export function LoopPuzzleHomeView() {
  const { screenProps } = useGameHome(loopPuzzleCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
