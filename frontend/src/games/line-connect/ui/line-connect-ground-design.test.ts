import { lineConnectGroundDesign } from "@/games/line-connect/ui/line-connect-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getColorDistance, getContrastRatio } = createPlayColorMeter(
  lineConnectGroundDesign,
);

describe("lineConnectGroundDesign", () => {
  test.each([
    ["下書きの線", "var(--play-memo)"],
    ["引いた線", "var(--play-own-color)"],
  ])("%sの色が、背景に 3:1 以上の輝度比を持つこと", (_, color) => {
    const ratio = getContrastRatio(color, "var(--play-ground-color)");

    expect(ratio).toBeGreaterThanOrEqual(3);
  });

  test("つながった丸の数字が、丸の塗りに 4.5:1 以上の輝度比を持つこと", () => {
    const ratio = getContrastRatio(
      "var(--play-touch)",
      "var(--play-own-color)",
    );

    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  test("引いた線の色を、間違いの赤から離すこと", () => {
    const distance = getColorDistance(
      "var(--play-own-color)",
      "var(--play-wrong)",
    );

    expect(distance).toBeGreaterThanOrEqual(0.15);
  });
});
