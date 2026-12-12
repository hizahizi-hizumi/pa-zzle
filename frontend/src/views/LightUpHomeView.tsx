import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { lightUpCatalogEntry } from "@/app/game-integration/light-up/light-up-catalog-entry";
import { LightUpHowToPlayDialog } from "@/games/light-up/ui/LightUpHowToPlayDialog";

export function LightUpHomeView() {
  const { screenProps } = useGameHome(lightUpCatalogEntry);

  return (
    <GameHomeScreen
      {...screenProps}
      renderHowToPlayDialog={({ open, onClose, onOpenTutorial }) => (
        <LightUpHowToPlayDialog
          open={open}
          onClose={onClose}
          onOpenTutorial={onOpenTutorial}
        />
      )}
    />
  );
}
