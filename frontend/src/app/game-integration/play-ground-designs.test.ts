import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";
import { createPlayColorMeter } from "@/testing/play-colors";

const designModules = import.meta.glob<Record<string, unknown>>(
  "../../games/*/ui/*-ground-design.ts",
  { eager: true },
);

function isGroundDesign(value: unknown): value is PlayGroundDesign {
  return typeof value === "object" && value !== null && "groundColor" in value;
}

const designs = Object.entries(designModules).flatMap(([path, module]) =>
  Object.values(module)
    .filter(isGroundDesign)
    .map((design) => [path.split("/")[3], design] as const),
);

const paletteColors = Object.values(playPalette).flatMap((tones) =>
  Object.values(tones),
);

const ground = "var(--play-ground-color)";

const faces = [
  "var(--play-selected)",
  "var(--play-related)",
  "var(--play-recess)",
];

describe("ゲームごとの地の色", () => {
  describe.each(designs)("%s の場合", (_, design) => {
    test("背景・線・遊ぶ人が入れた物の3色を、色の表から選んだ1色にそろえること", () => {
      const { groundColor, lineColor, ownColor } = design;

      expect(paletteColors).toContainEqual({
        groundColor,
        lineColor,
        ownColor,
      });
    });

    test("選んだ所・同じ列・へこみの面を、同じ側の背景とも、斜めの境目の向こうの背景とも見分けられること", () => {
      const meter = createPlayColorMeter(design);

      const weakestOnSameSide = Math.min(
        ...faces.map((face) => meter.getContrastRatio(face, ground)),
      );
      const weakestAcrossSplit = Math.min(
        ...faces.map((face) => meter.getContrastRatioAcrossSplit(face, ground)),
      );

      expect(weakestOnSameSide).toBeGreaterThanOrEqual(1.27);
      expect(weakestAcrossSplit).toBeGreaterThanOrEqual(1.1);
    });
  });
});
