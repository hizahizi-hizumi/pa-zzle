import { solitaireGroundDesign } from "@/games/solitaire/ui/solitaire-ground-design";
import { getSolitaireSuitColor } from "@/games/solitaire/ui/solitaire-tone";
import { createPlayColorMeter } from "@/testing/play-colors";

describe("getSolitaireSuitColor", () => {
  const { getContrastRatio } = createPlayColorMeter(solitaireGroundDesign);

  test.each(["hearts", "spades"] as const)(
    "%s の色と札の面の色を入れ替えても、小さい字が読めること",
    (suit) => {
      const ratio = getContrastRatio(
        "var(--play-touch)",
        getSolitaireSuitColor(suit),
      );

      expect(ratio).toBeGreaterThanOrEqual(4);
    },
  );
});
