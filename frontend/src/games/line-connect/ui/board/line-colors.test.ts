import { lineConnectLineCountRange } from "@/games/line-connect/problem/problem";
import {
  _private,
  LINE_CONNECT_CLOTH_COLOR,
} from "@/games/line-connect/ui/board/line-colors";
import { lineConnectGroundDesign } from "@/games/line-connect/ui/line-connect-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { lineColors } = _private;

const { getContrastRatio } = createPlayColorMeter(lineConnectGroundDesign);

describe("lineColors", () => {
  test("いちばん多い本数の線に、違う色があること", () => {
    const colorCount = new Set(lineColors).size;

    expect(colorCount).toBe(lineConnectLineCountRange.maximum);
  });

  test.each(lineColors)(
    "%s が、布と丸の数字に 3:1 以上の輝度比を持つこと",
    (color) => {
      const contrasts = [LINE_CONNECT_CLOTH_COLOR, "var(--play-touch)"].map(
        (other) => getContrastRatio(color, other),
      );

      expect(Math.min(...contrasts)).toBeGreaterThanOrEqual(3);
    },
  );
});
