/** 絵の決まり: 平らな板とチョークの線だけ。色は、書いた数の白・手に取っている物の桃・24の黄の3本。 */
export const BOARD_GREEN = "#1f483b";
export const TRAY_WOOD = "#8a5f3a";

export const chalkColors = {
  white: "#f6f4ea",
  pink: "#ffa196",
  yellow: "#ffdc5c",
} as const;

export type ChalkColor = keyof typeof chalkColors;
