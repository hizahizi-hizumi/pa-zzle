/** wall: 画面の壁に掛けた白い面の上に置く。 */
export type SettingsPlacement = "dialog" | "wall";

export type SettingsPanel = "order" | "random" | "sound" | "guide" | "about";

export const settingsPanelTitles: Record<SettingsPanel, string> = {
  order: "パズルの並び順",
  random: "ランダム出題",
  sound: "サウンド",
  guide: "アプリの使い方",
  about: "このアプリについて",
};
