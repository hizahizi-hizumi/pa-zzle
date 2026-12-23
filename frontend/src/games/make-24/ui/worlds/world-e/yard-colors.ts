/**
 * 絵の決まり: 朝日は左上から低く差す。物はすべて真上から見た平らな面で描き、
 * 輪郭線・ぼかし・階調は使わない。高さは、右下へ落ちるくっきりした影の長さだけで表す。
 * 屋根は棟の上側が日なた、下側が日かげ。
 */
export const yardColors = {
  ballast: "#d8d2c9",
  ballastLight: "#e6e1d9",
  ballastDark: "#c5bdb2",
  sleeper: "#a69585",
  rail: "#5d5761",
  railLight: "#fbf4e8",
  shadow: "rgb(66 48 72 / 0.34)",
  roofLit: "#a44a33",
  roofShade: "#933f2b",
  roofSeam: "#7d3424",
  frame: "#3f2723",
  restLit: "#85736b",
  restShade: "#796860",
  restSeam: "#695952",
  restFrame: "#3f3633",
  usedLit: "#cbc1b6",
  usedShade: "#bdb2a6",
  headlight: "#fff1a8",
  paint: "#fff9ee",
  sunlit: "#ffe39a",
  deck: "#8f8c97",
  plate: "#1d4270",
  steel: "#45434e",
  steelDim: "#a59c94",
  yellow: "#f7b928",
  red: "#e0452f",
  green: "#18b56c",
  lampOff: "#6c6975",
  ink: "#26232b",
} as const;
