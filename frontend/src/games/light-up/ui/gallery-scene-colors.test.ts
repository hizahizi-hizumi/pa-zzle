import {
  type GallerySceneColorName,
  gallerySceneColorStyle,
  gallerySceneColors,
} from "@/games/light-up/ui/gallery-scene-colors";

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
  foreground: GallerySceneColorName,
  background: GallerySceneColorName,
): number {
  const [lighter, darker] = [
    getRelativeLuminance(gallerySceneColors[foreground]),
    getRelativeLuminance(gallerySceneColors[background]),
  ].sort((left, right) => right - left);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

describe("gallerySceneColors", () => {
  const cases = [
    ["照らされていない床と柱", "dark-floor", "pillar", 3],
    ["照らされた床と照らされていない床", "lit-floor", "dark-floor", 3],
    ["柱の数字と柱", "pillar-ink", "pillar", 7],
    ["多すぎる数字の赤と柱", "violation", "pillar", 3],
    ["照らし合う電球の赤と照らされた床", "violation", "lit-floor", 3],
    ["暗い床の印と暗い床", "mark-dark", "dark-floor", 3],
    ["照らされた床の印と照らされた床", "mark-lit", "lit-floor", 3],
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
    ["照らされていない床", "press", "dark-floor"],
    ["照らされた床", "press-lit", "lit-floor"],
  ] as const;

  test.each(cases)(
    "%s に %s を重ねると、輝度比 1.3 以上で見分けられること",
    (_, press, floor) => {
      const floorColor = gallerySceneColors[floor];
      const pressed = compositeOver(gallerySceneColors[press], floorColor);

      const ratio = getHexContrastRatio(pressed, floorColor);

      expect(ratio).toBeGreaterThanOrEqual(1.3);
    },
  );
});

describe("gallerySceneColorStyle", () => {
  test("表のすべての色を、--gallery- で始まる CSS 変数として持たせること", () => {
    const names = Object.keys(gallerySceneColorStyle);

    expect(names).toEqual(
      Object.keys(gallerySceneColors).map((name) => `--gallery-${name}`),
    );
  });
});
