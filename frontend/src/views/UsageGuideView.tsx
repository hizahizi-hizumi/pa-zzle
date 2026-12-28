import { ReturnableScreen } from "@/app/shell/ReturnableScreen";
import { WallLabel } from "@/components/WallLabel";
import { AppUsageGuide } from "@/features/app-tour/ui/AppUsageGuide";
import { settingsPanelTitles } from "@/features/settings/settings-panel";

export function UsageGuideView() {
  return (
    <ReturnableScreen
      title={settingsPanelTitles.guide}
      directOpenBackTo="/settings"
    >
      <WallLabel>
        <AppUsageGuide />
      </WallLabel>
    </ReturnableScreen>
  );
}
