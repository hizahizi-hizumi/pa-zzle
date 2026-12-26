type Reagent = {
  name: string;
  color: string;
  /** 液の上に重ねる目盛りの、見分けられる明るさ。 */
  markTone: "light" | "dark";
};

const reagents: readonly Reagent[] = [
  { name: "赤", color: "#ed0936", markTone: "light" },
  { name: "青", color: "#0a71fd", markTone: "light" },
  { name: "緑", color: "#01bd6e", markTone: "light" },
  { name: "黄", color: "#fec301", markTone: "dark" },
  { name: "紫", color: "#854aa3", markTone: "light" },
  { name: "橙", color: "#fd7204", markTone: "light" },
  { name: "水色", color: "#69e8fc", markTone: "dark" },
  { name: "桃", color: "#dc7bba", markTone: "light" },
  { name: "黄緑", color: "#c6f088", markTone: "dark" },
  { name: "薄紫", color: "#aaa4ff", markTone: "dark" },
  { name: "薄い灰", color: "#c4c4c4", markTone: "dark" },
  { name: "青緑", color: "#00948c", markTone: "light" },
];

function getReagent(colorIndex: number): Reagent {
  return (
    reagents[colorIndex] ?? {
      name: `色 ${colorIndex + 1}`,
      color: "#8a8f94",
      markTone: "light",
    }
  );
}

export function getReagentName(colorIndex: number): string {
  return getReagent(colorIndex).name;
}

export function getReagentColor(colorIndex: number): string {
  return getReagent(colorIndex).color;
}

export function getReagentMarkTone(colorIndex: number): Reagent["markTone"] {
  return getReagent(colorIndex).markTone;
}
