import { lightsOffGroundDesign } from "@/games/lights-off/ui/lights-off-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const meter = createPlayColorMeter(lightsOffGroundDesign);

describe("lightsOffGroundDesign", () => {
  test.each([
    [
      "点いたマスと消えたマス",
      "var(--play-touch)",
      "var(--play-ground-color)",
      1.27,
    ],
    ["点いたマスと穴", "var(--play-touch)", "var(--play-recess)", 1.27],
    ["点と点いたマス", "var(--play-own-color)", "var(--play-touch)", 3],
    ["点と消えたマス", "var(--play-own-color)", "var(--play-ground-color)", 3],
  ] as const)(
    "%sを、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = meter.getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});
