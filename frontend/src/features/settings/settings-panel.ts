/** wall: 画面の壁に掛けた白い面の上に置く。 */
export type SettingsPlacement = "dialog" | "wall";

export const settingsPanels = ["order", "random", "sound"] as const;

export type SettingsPanel = (typeof settingsPanels)[number];

export const settingsPanelTitles: Record<SettingsPanel, string> = {
  order: "パズルの並び順",
  random: "ランダム出題",
  sound: "サウンド",
};
