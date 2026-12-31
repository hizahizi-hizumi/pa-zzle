import { Navigate } from "react-router";
import { ReturnableScreen } from "@/app/shell/ReturnableScreen";
import { WallLabel } from "@/components/WallLabel";
import { HomeScreenGuidePanel } from "@/features/settings/HomeScreenGuidePanel";
import { homeScreenGuide } from "@/features/settings/home-screen-guide";

export function HomeScreenGuideView() {
  const platform = homeScreenGuide.getPlatform();

  if (platform === null) {
    return <Navigate to="/" replace />;
  }
  return (
    <ReturnableScreen title="ホーム画面に追加" directOpenBackTo="/">
      <WallLabel>
        <HomeScreenGuidePanel platform={platform} />
      </WallLabel>
    </ReturnableScreen>
  );
}
