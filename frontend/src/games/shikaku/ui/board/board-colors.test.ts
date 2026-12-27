import {
  draftFaceColor,
  flashedFaceColor,
  violatingClueColor,
} from "@/games/shikaku/ui/board/board-colors";
import { shikakuGroundDesign } from "@/games/shikaku/ui/shikaku-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(shikakuGroundDesign);

const fittingFace = "var(--play-own-color)";
const violation = "var(--play-wrong)";
const ground = "var(--play-ground-color)";
const groundCut = "var(--play-ground-cut)";

describe("盤面の色", () => {
  const readableCases = [
    ["まだ囲んでいない数字と背景", "var(--play-given)", ground, 4.5],
    ["なぞっている四角の数字と面", "var(--play-given)", draftFaceColor, 4.5],
    ["引いた四角の数字と面", "var(--play-touch)", fittingFace, 4.5],
    ["引いた四角と背景の濃い側", fittingFace, groundCut, 3],
    ["反した四角の線と背景", violation, ground, 3],
    ["反した四角の線と背景の濃い側", violation, groundCut, 2.6],
    ["反した四角の数字と背景の濃い側", violatingClueColor, groundCut, 3],
    ["なぞっている四角と背景", draftFaceColor, ground, 1.4],
    ["なぞっている四角の線と背景の濃い側", fittingFace, groundCut, 3],
    ["引いた四角と、なぞっている四角", fittingFace, draftFaceColor, 2],
    ["光った四角の数字と面", "var(--play-touch)", flashedFaceColor, 3],
    ["光った四角と、光る前の四角", flashedFaceColor, fittingFace, 1.5],
    ["マスの区切りと背景", "var(--play-rule)", ground, 1.7],
  ] as const;

  test.each(readableCases)(
    "%s を見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});
