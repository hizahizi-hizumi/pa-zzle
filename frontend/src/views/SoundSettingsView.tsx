import { ReturnableScreen } from "@/app/shell/ReturnableScreen";
import { WallLabel } from "@/components/WallLabel";
import { SoundSettingsPanel } from "@/features/settings/SoundSettingsPanel";
import { settingsPanelTitles } from "@/features/settings/settings-panel";

export function SoundSettingsView() {
  return (
    <ReturnableScreen
      title={settingsPanelTitles.sound}
      directOpenBackTo="/settings"
    >
      <WallLabel>
        <SoundSettingsPanel />
      </WallLabel>
    </ReturnableScreen>
  );
}
