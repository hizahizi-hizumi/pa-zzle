import { useSyncExternalStore } from "react";
import { UnseenDot } from "@/components/UnseenDot";
import { homeScreenGuide } from "@/features/settings/home-screen-guide";

export function HomeScreenGuideUnseenDot() {
  const isUnseen = useSyncExternalStore(
    homeScreenGuide.subscribe,
    homeScreenGuide.isUnseen,
  );

  return isUnseen ? <UnseenDot /> : null;
}
