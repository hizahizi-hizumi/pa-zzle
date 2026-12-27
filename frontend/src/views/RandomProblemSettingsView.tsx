import { useSettingsOpenerGame } from "@/app/game-integration/settings-opener-game";
import { createSettingsLocation } from "@/app/navigation/settings-navigation";
import { ReturnableScreen } from "@/app/shell/ReturnableScreen";
import { RandomProblemSettingsPanel } from "@/features/settings/RandomProblemSettingsPanel";
import { settingsPanelTitles } from "@/features/settings/settings-panel";

export function RandomProblemSettingsView() {
  const game = useSettingsOpenerGame();

  return (
    <ReturnableScreen
      title={settingsPanelTitles.random}
      directOpenBackTo={createSettingsLocation(game?.id ?? null)}
    >
      <RandomProblemSettingsPanel placement="wall" initialGameId={game?.id} />
    </ReturnableScreen>
  );
}
