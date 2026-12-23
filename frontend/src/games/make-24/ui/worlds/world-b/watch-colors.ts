/** 地・ほうろう・真鍮・鋼・青焼きの鋼・墨の6系統だけで描く。 */
export const watchColors = {
  paper: "#dfe8ea",
  draftLine: "#86a5b2",
  draftText: "#4d7383",
  enamel: "#fbf8ef",
  enamelSide: "#b9b7ab",
  recess: "#cfd8d9",
  recessShade: "#aab7ba",
  ink: "#232c36",
  shadow: "rgb(35 44 54 / 0.2)",
} as const;

/** 部品1つは「上の面・厚みの面・照り」の3色だけで描く。 */
export type WatchMetal = {
  face: string;
  side: string;
  sheen: string;
  plate: string;
  plateSheen: string;
  mark: string;
};

export const brass: WatchMetal = {
  face: "#d9ab48",
  side: "#94691d",
  sheen: "#e6c06a",
  plate: "#edcf86",
  plateSheen: "#f5dfa8",
  mark: watchColors.ink,
};

/** 重なった輪の境が見えるよう、1枚おきに挟む濃い真鍮。 */
export const darkBrass = { face: "#a8702c", side: "#6d4413" } as const;

export const steel: WatchMetal = {
  face: "#b9c2c7",
  side: "#77848c",
  sheen: "#cdd5d9",
  plate: "#d5dbde",
  plateSheen: "#e4e9eb",
  mark: watchColors.ink,
};

export const darkSteel = { face: "#8f9ba2", side: "#5c686f" } as const;

export const bluedSteel: WatchMetal = {
  face: "#2b4f97",
  side: "#152c5c",
  sheen: "#3a62af",
  plate: "#2b4f97",
  plateSheen: "#3a62af",
  mark: "#ffffff",
};
