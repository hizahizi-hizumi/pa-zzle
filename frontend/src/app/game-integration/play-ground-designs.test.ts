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
    const meter = createPlayColorMeter(design);

    test("背景・線・遊ぶ人が入れた物・ピクトグラムの色を、色の表から選んだ1色にそろえること", () => {
      const { partColors: _, ...colors } = design;

      expect(paletteColors).toContainEqual(colors);
    });

    test("マスの位置を示す点を、斜めの境目のどちら側の背景とも見分けられること", () => {
      const weakest = Math.min(
        ...[ground, "var(--play-ground-cut)"].map((side) =>
          meter.getContrastRatio("var(--play-dot)", side),
        ),
      );

      expect(weakest).toBeGreaterThanOrEqual(2.2);
    });

    test("選んだ所・同じ列・へこみの面を、斜めの境目の明るい側の背景とも、濃い側の背景とも見分けられること", () => {
      const weakestOnLitSide = Math.min(
        ...faces.map((face) => meter.getContrastRatio(face, ground)),
      );
      const weakestOnShadedSide = Math.min(
        ...faces.map((face) => meter.getContrastRatioAcrossSplit(face)),
      );

      expect(weakestOnLitSide).toBeGreaterThanOrEqual(1.27);
      expect(weakestOnShadedSide).toBeGreaterThanOrEqual(1.1);
    });
  });
});
