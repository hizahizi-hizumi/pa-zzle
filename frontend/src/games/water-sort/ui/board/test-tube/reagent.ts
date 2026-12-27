import type { PlayGlyph } from "@/components/play-glyphs";

/** 塗る面の小さい形が、ほかの形より弱く見えないようにする倍率。 */
const glyphScales: Partial<Record<PlayGlyph, number>> = {
  dots: 1.24,
  half: 1.18,
};

type Reagent = {
  /** 印の形の名前。 */
  name: string;
  glyph: PlayGlyph;
  hue: number;
  shade: "pale" | "deep";
};

/** 同じ色みの2つを見分けられるよう、液の濃さを、背景の斜めの境目で出る明るさの差より大きく変える。 */
const shades = {
  pale: { liquid: "0.935 0.036", mark: "0.52 0.128" },
  deep: { liquid: "0.82 0.075", mark: "0.42 0.11" },
} as const;

/**
 * 種類の少ない問題でも上下の液の境目が見えるよう、薄い液と濃い液を交互に並べる。
 * 続く番号で、形も色みもはっきり変え、同じ色みの2つには、似ていない形を付ける。
 */
const reagents: readonly Reagent[] = [
  { name: "丸", glyph: "circle", hue: 255, shade: "pale" },
  { name: "三角", glyph: "triangle", hue: 75, shade: "deep" },
  { name: "四角", glyph: "square", hue: 20, shade: "pale" },
  { name: "ひし形", glyph: "diamond", hue: 190, shade: "deep" },
  { name: "十字", glyph: "cross", hue: 130, shade: "pale" },
  { name: "輪", glyph: "ring", hue: 315, shade: "deep" },
  { name: "二本線", glyph: "bars", hue: 190, shade: "pale" },
  { name: "半円", glyph: "half", hue: 20, shade: "deep" },
  { name: "逆三角", glyph: "down", hue: 315, shade: "pale" },
  { name: "砂時計", glyph: "hourglass", hue: 130, shade: "deep" },
  { name: "二つ丸", glyph: "dots", hue: 75, shade: "pale" },
  { name: "四角い枠", glyph: "frame", hue: 255, shade: "deep" },
];

function getReagent(colorIndex: number): Reagent {
  return (
    reagents[colorIndex] ?? {
      name: `印 ${colorIndex + 1}`,
      glyph: "circle",
      hue: 220,
      shade: "pale",
    }
  );
}

export function getReagentName(colorIndex: number): string {
  return getReagent(colorIndex).name;
}

export function getReagentColor(colorIndex: number): string {
  const { hue, shade } = getReagent(colorIndex);
  return `oklch(${shades[shade].liquid} ${hue})`;
}

/** 白いガラスの前を落ちる細い流れでも見えるよう、液より濃くする。 */
export function getReagentStreamColor(colorIndex: number): string {
  return `color-mix(in oklab, ${getReagentMark(colorIndex).color} 80%, ${getReagentColor(colorIndex)})`;
}

export function getReagentMark(colorIndex: number): {
  glyph: PlayGlyph;
  scale: number;
  color: string;
} {
  const { glyph, hue, shade } = getReagent(colorIndex);
  return {
    glyph,
    scale: glyphScales[glyph] ?? 1,
    color: `oklch(${shades[shade].mark} ${hue})`,
  };
}
