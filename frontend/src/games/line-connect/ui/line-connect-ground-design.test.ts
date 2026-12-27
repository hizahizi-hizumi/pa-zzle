import { lineConnectGroundDesign } from "@/games/line-connect/ui/line-connect-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(lineConnectGroundDesign);

describe("lineConnectGroundDesign", () => {
  test("しつけ糸の縁に使う線の色が、布に 3:1 以上の輝度比を持つこと", () => {
    const ratio = getContrastRatio(
      "var(--play-line-color)",
      "var(--play-ground-color)",
    );

    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});
