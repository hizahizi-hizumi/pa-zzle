import {
  type BlueprintColorName,
  blueprintColorStyle,
  blueprintColors,
} from "@/games/light-up/ui/blueprint-colors";

/** WCAG の相対輝度。`#rrggbb` だけを読む。 */
function getRelativeLuminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
}

function getContrastRatio(
  foreground: BlueprintColorName,
  background: BlueprintColorName,
): number {
  const [lighter, darker] = [
    getRelativeLuminance(blueprintColors[foreground]),
    getRelativeLuminance(blueprintColors[background]),
  ].sort((left, right) => right - left);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

describe("blueprintColors", () => {
  const cases = [
    ["映っている床と死角", "covered-floor", "blind-floor", 3],
    ["壁の線と死角", "line", "blind-floor", 4.5],
    ["壁と映っている床", "wall", "covered-floor", 7],
    ["壁の数字と壁", "line", "wall", 7],
    ["多すぎる数字の赤と壁", "violated-clue", "wall", 4.5],
    ["映り合うカメラの赤とカメラの台", "violated-camera", "line", 3],
    ["カメラとカメラの台", "camera", "line", 7],
    ["死角の印と死角", "mark-blind", "blind-floor", 3],
    ["映っている床の印と映っている床", "mark-covered", "covered-floor", 3],
  ] as const;

  test.each(cases)(
    "%s を、輝度比 %s:%s で %s 以上に見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});

/** `rgb(r g b / a)` の色を `#rrggbb` の地に重ねた色。 */
function compositeOver(overlay: string, background: string): string {
  const [red, green, blue, alpha] = (overlay.match(/[\d.]+/g) ?? []).map(
    Number,
  );
  const channels = [red, green, blue].map((channel, index) => {
    const base = Number.parseInt(
      background.slice(1 + index * 2, 3 + index * 2),
      16,
    );
    return Math.round(
      (alpha ?? 0) * (channel ?? 0) + (1 - (alpha ?? 0)) * base,
    );
  });
  return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function getHexContrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [
    getRelativeLuminance(foreground),
    getRelativeLuminance(background),
  ].sort((left, right) => right - left);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

describe("押した層の色", () => {
  const cases = [
    ["死角", "press", "blind-floor"],
    ["映っている床", "press-covered", "covered-floor"],
  ] as const;

  test.each(cases)(
    "%s に %s を重ねると、輝度比 1.3 以上で見分けられること",
    (_, press, floor) => {
      const floorColor = blueprintColors[floor];
      const pressed = compositeOver(blueprintColors[press], floorColor);

      const ratio = getHexContrastRatio(pressed, floorColor);

      expect(ratio).toBeGreaterThanOrEqual(1.3);
    },
  );
});

describe("blueprintColorStyle", () => {
  test("表のすべての色を、--blueprint- で始まる CSS 変数として持たせること", () => {
    const names = Object.keys(blueprintColorStyle);

    expect(names).toEqual(
      Object.keys(blueprintColors).map((name) => `--blueprint-${name}`),
    );
  });
});
