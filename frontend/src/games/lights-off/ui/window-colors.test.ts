import { MOONLIGHT_OPACITY } from "@/games/lights-off/ui/board/clear/moonlight";
import { lightsOffGroundDesign } from "@/games/lights-off/ui/lights-off-ground-design";
import { windowColors } from "@/games/lights-off/ui/window-colors";
import { createPlayColorMeter } from "@/testing/play-colors";

const meter = createPlayColorMeter(lightsOffGroundDesign);
const lit = "var(--play-touch)";
const wall = "var(--play-ground-color)";

describe("windowColors", () => {
  test.each([
    ["点いた窓と暗い窓", lit, windowColors.dark, 7],
    ["点いた窓と壁", lit, wall, 1.27],
    ["暗い窓と壁", windowColors.dark, wall, 3],
    [
      "点いた窓の上の印と、マウスを載せた線・キーボードの枠",
      windowColors.mark,
      lit,
      3,
    ],
    [
      "暗い窓の上の印と、マウスを載せた線・キーボードの枠",
      windowColors.mark,
      windowColors.dark,
      3,
    ],
    ["完成した窓の上の印", lit, windowColors.dark, 7],
    [
      "暗い窓を横切る月明かり",
      `color-mix(in oklab, ${windowColors.moonlight} ${MOONLIGHT_OPACITY * 100}%, transparent)`,
      windowColors.dark,
      3,
    ],
  ] as const)(
    "%sを、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = meter.getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test.each([
    ["点いた窓", lit, 1.27],
    ["暗い窓", windowColors.dark, 3],
  ] as const)(
    "%sを、斜めの境目の濃い側の壁とも見分けられること",
    (_, face, minimum) => {
      const ratio = meter.getContrastRatioAcrossSplit(face);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});
