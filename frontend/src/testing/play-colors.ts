import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { getPlaySceneAttributes } from "@/components/play-scene";

/** 0〜1 の、ガンマを掛けた sRGB。 */
type Rgb = readonly [number, number, number];

type Oklab = readonly [number, number, number];

type ParsedColor = { oklab: Oklab; alpha: number };

const globalStyles = readFileSync(
  path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../styles/puzzle.css",
  ),
  "utf8",
);

function readPlaySceneVariables(): [string, string][] {
  const block = /\[data-play-scene\]\s*\{([^}]*)\}/.exec(globalStyles)?.[1];
  if (block === undefined) {
    throw new Error("puzzle.css must have a [data-play-scene] rule");
  }
  return Array.from(
    block.matchAll(/(--[\w-]+):\s*([^;]+);/g),
    ([, name = "", value = ""]) => [name, value.replace(/\s+/g, " ")],
  );
}

function multiply(
  matrix: readonly (readonly [number, number, number])[],
  [x, y, z]: readonly [number, number, number],
): [number, number, number] {
  const [first = 0, second = 0, third = 0] = matrix.map(
    ([a, b, c]) => a * x + b * y + c * z,
  );
  return [first, second, third];
}

function toLinear(channel: number): number {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

function toGamma(channel: number): number {
  const clamped = Math.min(1, Math.max(0, channel));
  return clamped <= 0.0031308
    ? clamped * 12.92
    : 1.055 * clamped ** (1 / 2.4) - 0.055;
}

// 係数は CSS Color 4 と同じ Oklab の定義。
function toOklab([red, green, blue]: Rgb): Oklab {
  const [long, medium, short] = multiply(
    [
      [0.4122214708, 0.5363325363, 0.0514459929],
      [0.2119034982, 0.6806995451, 0.1073969566],
      [0.0883024619, 0.2817188376, 0.6299787005],
    ],
    [toLinear(red), toLinear(green), toLinear(blue)],
  );
  return multiply(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    [Math.cbrt(long), Math.cbrt(medium), Math.cbrt(short)],
  );
}

function toRgb(oklab: Oklab): Rgb {
  const [long, medium, short] = multiply(
    [
      [1, 0.3963377774, 0.2158037573],
      [1, -0.1055613458, -0.0638541728],
      [1, -0.0894841775, -1.291485548],
    ],
    oklab,
  );
  const [red, green, blue] = multiply(
    [
      [4.0767416621, -3.3077115913, 0.2309699292],
      [-1.2684380046, 2.6097574011, -0.3413193965],
      [-0.0041960863, -0.7034186147, 1.707614701],
    ],
    [long ** 3, medium ** 3, short ** 3],
  );
  return [toGamma(red), toGamma(green), toGamma(blue)];
}

function splitTopLevel(text: string): string[] {
  const parts = [""];
  let depth = 0;
  for (const character of text) {
    depth += character === "(" ? 1 : character === ")" ? -1 : 0;
    if (character === "," && depth === 0) {
      parts.push("");
    } else {
      parts[parts.length - 1] += character;
    }
  }
  return parts.map((part) => part.trim());
}

const keywordColors: ReadonlyMap<string, ParsedColor> = new Map([
  ["white", { oklab: toOklab([1, 1, 1]), alpha: 1 }],
  ["black", { oklab: toOklab([0, 0, 0]), alpha: 1 }],
  ["transparent", { oklab: [0, 0, 0], alpha: 0 }],
]);

function parseHex(text: string): ParsedColor {
  const digits =
    text.length === 4
      ? Array.from(text.slice(1), (digit) => digit + digit).join("")
      : text.slice(1);
  const [red = 0, green = 0, blue = 0] = [0, 2, 4].map(
    (start) => Number.parseInt(digits.slice(start, start + 2), 16) / 255,
  );
  return { oklab: toOklab([red, green, blue]), alpha: 1 };
}

/** 透けた色は、CSS と同じく、濃さを掛けてから混ぜる。 */
function mix(
  first: ParsedColor,
  second: ParsedColor,
  firstShare: number,
): ParsedColor {
  const firstWeight = first.alpha * firstShare;
  const secondWeight = second.alpha * (1 - firstShare);
  const alpha = firstWeight + secondWeight;
  function mixChannel(index: 0 | 1 | 2): number {
    return alpha === 0
      ? 0
      : (first.oklab[index] * firstWeight +
          second.oklab[index] * secondWeight) /
          alpha;
  }
  return { oklab: [mixChannel(0), mixChannel(1), mixChannel(2)], alpha };
}

function mixOpaqueInSrgb(
  first: ParsedColor,
  second: ParsedColor,
  firstShare: number,
): ParsedColor {
  const firstRgb = toRgb(first.oklab);
  const secondRgb = toRgb(second.oklab);
  function mixChannel(index: 0 | 1 | 2): number {
    return firstRgb[index] * firstShare + secondRgb[index] * (1 - firstShare);
  }
  return {
    oklab: toOklab([mixChannel(0), mixChannel(1), mixChannel(2)]),
    alpha: 1,
  };
}

function parseColor(
  text: string,
  variables: ReadonlyMap<string, string>,
): ParsedColor {
  const color = text.trim();
  const keyword = keywordColors.get(color);
  if (keyword) {
    return keyword;
  }
  if (/^#([\da-f]{3}|[\da-f]{6})$/i.test(color)) {
    return parseHex(color);
  }
  const [, name, body = ""] = /^([\w-]+)\((.*)\)$/.exec(color) ?? [];
  switch (name) {
    case "var": {
      const value = variables.get(body.trim());
      if (value !== undefined) {
        return parseColor(value, variables);
      }
      break;
    }
    case "oklch": {
      // `puzzle.css` が背景の色から面の色を計算する書き方だけを読む。
      const [, base, darkening, chromaGain, maximumChroma] =
        /^from (\S+) calc\(l - ([\d.]+)\) min\(c \+ ([\d.]+), ([\d.]+)\) h$/.exec(
          body.trim(),
        ) ?? [];
      if (base !== undefined) {
        const {
          oklab: [lightness, a, b],
          alpha,
        } = parseColor(base, variables);
        const chroma = Math.hypot(a, b);
        const scale =
          Math.min(chroma + Number(chromaGain), Number(maximumChroma)) / chroma;
        return {
          oklab: [lightness - Number(darkening), a * scale, b * scale],
          alpha,
        };
      }
      const [lightness = 0, chroma = 0, hue = 0, alpha = 1] = body
        .split(/[\s/]+/)
        .map(Number);
      const angle = (hue * Math.PI) / 180;
      return {
        oklab: [lightness, chroma * Math.cos(angle), chroma * Math.sin(angle)],
        alpha,
      };
    }
    case "rgb": {
      const [red = 0, green = 0, blue = 0, alpha = 1] = body
        .split(/[\s/]+/)
        .map(Number);
      return { oklab: toOklab([red / 255, green / 255, blue / 255]), alpha };
    }
    case "color-mix": {
      const [space, first = "", second = ""] = splitTopLevel(body);
      const [, firstColor, share] = /^(.*) ([\d.]+)%$/.exec(first) ?? [];
      if (firstColor !== undefined) {
        const colors = [
          parseColor(firstColor, variables),
          parseColor(second, variables),
        ] as const;
        const firstShare = Number(share) / 100;
        if (space === "in oklab") {
          return mix(...colors, firstShare);
        }
        if (space === "in srgb") {
          return mixOpaqueInSrgb(...colors, firstShare);
        }
      }
      break;
    }
  }
  throw new Error(`Unsupported color: ${color}`);
}

function getLuminance(rgb: Rgb): number {
  const [red, green, blue] = [
    toLinear(rgb[0]),
    toLinear(rgb[1]),
    toLinear(rgb[2]),
  ];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function compareLuminance(one: Rgb, other: Rgb): number {
  const luminances = [getLuminance(one), getLuminance(other)];
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

/** 渡した地の設定の画面に出る色どうしの、見分けやすさを測る。`var(--play-*)` は puzzle.css から読む。 */
export function createPlayColorMeter(design: PlayGroundDesign) {
  const variables = new Map([
    ...readPlaySceneVariables(),
    ...Object.entries(getPlaySceneAttributes(design).style).map(
      ([name, value]) => [name, String(value)] as const,
    ),
  ]);

  function getRgb(color: string): Rgb {
    return toRgb(parseColor(color, variables).oklab);
  }

  function getRgbOver(color: string, ground: string): Rgb {
    const { alpha } = parseColor(color, variables);
    const rgb = getRgb(color);
    const base = getRgb(ground);
    return [
      rgb[0] * alpha + base[0] * (1 - alpha),
      rgb[1] * alpha + base[1] * (1 - alpha),
      rgb[2] * alpha + base[2] * (1 - alpha),
    ];
  }

  return {
    /** WCAG の輝度比。透けた `foreground` は `ground` に重ねて測る。 */
    getContrastRatio(foreground: string, ground: string): number {
      return compareLuminance(getRgbOver(foreground, ground), getRgb(ground));
    },
    /** 斜めの境目の明るい側にある `one` と、濃い側にある `other` の輝度比。透けた色は背景に重ねて測る。 */
    getContrastRatioAcrossSplit(one: string, other: string): number {
      const ground = "var(--play-ground-color)";
      const shade = getRgb("var(--play-ground-shade)");
      const [red, green, blue] = getRgbOver(other, ground);
      return compareLuminance(getRgbOver(one, ground), [
        red * shade[0],
        green * shade[1],
        blue * shade[2],
      ]);
    },
    /** Oklab の距離。明るさが同じ色の、色みの違いも測れる。 */
    getColorDistance(one: string, other: string): number {
      const [first, second] = [one, other].map(
        (color) => parseColor(color, variables).oklab,
      );
      return Math.hypot(
        ...(first ?? []).map(
          (channel, index) => channel - (second?.[index] ?? 0),
        ),
      );
    },
  };
}
