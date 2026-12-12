import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { solitaireCatalogEntry } from "@/app/game-integration/solitaire/solitaire-catalog-entry";

export function SolitaireHomeView() {
  const { screenProps } = useGameHome(solitaireCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
