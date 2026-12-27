import {
  campColorStyle,
  campColors,
  FINAL_NIGHT_OPACITY,
} from "@/games/tents/ui/camp-colors";
import { tentsGroundDesign } from "@/games/tents/ui/tents-ground-design";

type Rgb = [red: number, green: number, blue: number];

function readHex(hex: string): Rgb {
  return [1, 3, 5].map((start) =>
    Number.parseInt(hex.slice(start, start + 2), 16),
  ) as Rgb;
}

/** `#rrggbb` か、`#rrggbb` の地に重ねる `rgb(r g b / a)` を読む。 */
function readColor(color: string, background: string): Rgb {
  if (color.startsWith("#")) {
    return readHex(color);
  }
  const [red = 0, green = 0, blue = 0, alpha = 0] = (
    color.match(/[\d.]+/g) ?? []
  ).map(Number);
  return readHex(background).map(
    (base, index) =>
      alpha * ([red, green, blue][index] ?? 0) + (1 - alpha) * base,
  ) as Rgb;
}

/** WCAG の相対輝度。 */
function getRelativeLuminance(color: Rgb): number {
  const [red = 0, green = 0, blue = 0] = color.map((value) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function getContrastRatio(foreground: string, background: string): number {
  const [lighter = 0, darker = 0] = [
    getRelativeLuminance(readColor(foreground, background)),
    getRelativeLuminance(readColor(background, background)),
  ].sort((left, right) => right - left);
  return (lighter + 0.05) / (darker + 0.05);
}

const colors = {
  ...campColors,
  // 空き地は塗らず、画面の野原を見せる。
  soil: tentsGroundDesign.groundColor,
  touch: "#fffefb",
  line: tentsGroundDesign.lineColor,
  // テスト環境は `color-mix()` を計算しないので、このゲームの `play-given` をブラウザが描く値で書く。
  given: "#2c3c2b",
  // `play-wrong` は、全ゲーム共通の値。
  wrong: "#b3261b",
} as const;

describe("campColors", () => {
  const cases = [
    ["外の数字と野原", "given", "ground", 7],
    ["多すぎる外の数字と赤い丸", "touch", "wrong", 4.5],
    // 赤と緑は色みでも見分けられる。
    ["赤い木と草地", "wrong", "meadow", 2.3],
    ["木と草地", "canopy", "meadow", 3],
    ["テントの縁と空き地", "line", "soil", 3],
    ["テントの入口と幕", "tent-door", "tent", 3],
    ["赤いテントと空き地", "wrong", "soil", 3],
    ["草の葉と草地", "grass-blade", "meadow", 2.5],
    ["外の数字と宵の野原", "given", "twilight", 7],
    ["押したマスと空き地", "press", "soil", 1.3],
  ] as const;

  test.each(cases)(
    "%s を、輝度比 %s:%s で %s 以上に見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(colors[foreground], colors[background]);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});

describe("FINAL_NIGHT_OPACITY", () => {
  const cases = [
    // 明るい夜なので輝度の差は小さく、橙の色みとまわりの光でも見分けさせる。
    ["灯ったテント", "lit-tent", 1.5],
    ["ロープの灯り", "lamp", 1.5],
  ] as const;

  test.each(cases)(
    "%s（%s）を、宵の野原に夜を重ねた地面から輝度比 %s 以上に見分けられること",
    (_, foreground, minimum) => {
      const [red, green, blue] = readHex(campColors.night);
      const nightSoil = readColor(
        `rgb(${red} ${green} ${blue} / ${FINAL_NIGHT_OPACITY})`,
        campColors.twilight,
      )
        .map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
        .join("");

      const ratio = getContrastRatio(campColors[foreground], `#${nightSoil}`);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});

describe("campColorStyle", () => {
  test("表のすべての色を、--camp- で始まる CSS 変数として持たせること", () => {
    const names = Object.keys(campColorStyle);

    expect(names).toEqual(
      Object.keys(campColors).map((name) => `--camp-${name}`),
    );
  });
});
