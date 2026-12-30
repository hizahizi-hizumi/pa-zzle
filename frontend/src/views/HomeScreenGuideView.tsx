import { Navigate } from "react-router";
import { ReturnableScreen } from "@/app/shell/ReturnableScreen";
import { WallLabel } from "@/components/WallLabel";
import { HomeScreenGuidePanel } from "@/features/settings/HomeScreenGuidePanel";
import { homeScreenGuide } from "@/features/settings/home-screen-guide";
import { settingsPanelTitles } from "@/features/settings/settings-panel";

export function HomeScreenGuideView() {
  const platform = homeScreenGuide.getPlatform();

  if (platform === null) {
    return <Navigate to="/settings" replace />;
  }
  return (
    <ReturnableScreen
      title={settingsPanelTitles["home-screen"]}
      directOpenBackTo="/settings"
    >
      <WallLabel>
        <HomeScreenGuidePanel platform={platform} />
      </WallLabel>
    </ReturnableScreen>
  );
}
