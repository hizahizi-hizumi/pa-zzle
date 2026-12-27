import { ReturnableScreen } from "@/app/shell/ReturnableScreen";
import { GameSelectionOrderPanel } from "@/features/settings/GameSelectionOrderPanel";
import { settingsPanelTitles } from "@/features/settings/settings-panel";

export function GameOrderSettingsView() {
  return (
    <ReturnableScreen
      title={settingsPanelTitles.order}
      directOpenBackTo="/settings"
    >
      <GameSelectionOrderPanel placement="wall" />
    </ReturnableScreen>
  );
}
