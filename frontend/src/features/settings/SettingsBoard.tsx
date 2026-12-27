import type { ReactNode } from "react";
import { WallLabel } from "@/components/WallLabel";
import type { SettingsPlacement } from "@/features/settings/settings-panel";

type SettingsBoardProps = {
  placement: SettingsPlacement;
  children: ReactNode;
};

export function SettingsBoard({ placement, children }: SettingsBoardProps) {
  return placement === "wall" ? (
    <WallLabel padding="none">{children}</WallLabel>
  ) : (
    children
  );
}
