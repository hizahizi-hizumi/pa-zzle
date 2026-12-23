export const metalLayers = ["rim", "skin", "crest", "core"] as const;
export type MetalLayer = (typeof metalLayers)[number];

type Temperature = Record<MetalLayer | "sandFar" | "sandNear", string> & {
  /** 熱が砂を照らす広さ。 */
  spread: number;
};

/** 砂の色。何にも照らされていない所。 */
export const SAND = "#2c241f";

/** -1: 冷え切った、0: 置いてある、1: 選んだ、2: 溶けている。 */
const temperatures: readonly Temperature[] = [
  {
    rim: "#151111",
    skin: "#2f2927",
    crest: "#5d524d",
    core: "#453c39",
    sandNear: "#2c241f",
    sandFar: "#2c241f",
    spread: 0.6,
  },
  {
    rim: "#451409",
    skin: "#8c2a12",
    crest: "#ea6a3c",
    core: "#cf4a22",
    sandNear: "#542d1f",
    sandFar: "#3b2a23",
    spread: 1,
  },
  {
    rim: "#b23512",
    skin: "#ef6426",
    crest: "#ffc093",
    core: "#ff9152",
    sandNear: "#87401f",
    sandFar: "#573324",
    spread: 1.5,
  },
  {
    rim: "#ef5a20",
    skin: "#ff9458",
    crest: "#fff0e4",
    core: "#ffc9a4",
    sandNear: "#9f4c26",
    sandFar: "#653a27",
    spread: 1.7,
  },
];

function mix(from: string, to: string, ratio: number): string {
  const channel = (color: string, index: number) =>
    Number.parseInt(color.slice(1 + index * 2, 3 + index * 2), 16);
  const mixed = [0, 1, 2].map((index) =>
    Math.round(
      channel(from, index) +
        (channel(to, index) - channel(from, index)) * ratio,
    ),
  );
  return `rgb(${mixed.join(" ")})`;
}

export function getTemperature(heat: number): Temperature {
  const position = Math.min(Math.max(heat + 1, 0), temperatures.length - 1);
  const index = Math.min(Math.floor(position), temperatures.length - 2);
  const from = temperatures[index]!;
  const to = temperatures[index + 1]!;
  const ratio = position - index;
  return {
    rim: mix(from.rim, to.rim, ratio),
    skin: mix(from.skin, to.skin, ratio),
    crest: mix(from.crest, to.crest, ratio),
    core: mix(from.core, to.core, ratio),
    sandNear: mix(from.sandNear, to.sandNear, ratio),
    sandFar: mix(from.sandFar, to.sandFar, ratio),
    spread: from.spread + (to.spread - from.spread) * ratio,
  };
}
