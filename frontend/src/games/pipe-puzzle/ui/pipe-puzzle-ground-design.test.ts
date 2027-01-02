import { pipePuzzleGroundDesign } from "@/games/pipe-puzzle/ui/pipe-puzzle-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(pipePuzzleGroundDesign);

const dryPipe = "var(--play-touch)";
const wetPipe = "var(--play-own-color)";
const lock = "var(--play-wall)";
const blockedLock = "var(--play-wrong)";

describe("pipePuzzleGroundDesign", () => {
  const partCases = [
    ["水の届かないパイプ", dryPipe, 1.9],
    ["水の届いたパイプ", wetPipe, 3],
    ["留め具", lock, 1.7],
    ["回らないと返す留め具", blockedLock, 2.5],
  ] as const;

  test.each(partCases)(
    "%sを、斜めの境目のどちら側の背景とも見分けられること",
    (_, part, minimum) => {
      const weakest = Math.min(
        ...["var(--play-ground-color)", "var(--play-ground-cut)"].map(
          (ground) => getContrastRatio(part, ground),
        ),
      );

      expect(weakest).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("水の届いたパイプと、届かないパイプを見分けられること", () => {
    const ratio = getContrastRatio(wetPipe, dryPipe);

    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});
