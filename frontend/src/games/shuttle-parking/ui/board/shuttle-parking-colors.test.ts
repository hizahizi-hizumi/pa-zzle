import {
  shuttleParkingColorNames,
  shuttleParkingColorPaints,
} from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";
import { shuttleParkingGroundDesign } from "@/games/shuttle-parking/ui/shuttle-parking-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(shuttleParkingGroundDesign);

describe("shuttleParkingColorPaints", () => {
  const cases = (["a", "b", "c", "d", "e", "f"] as const).map(
    (id) =>
      [
        shuttleParkingColorNames[id],
        shuttleParkingColorPaints[id].color,
      ] as const,
  );

  test.each(cases)("%sの席を、白い車体の上で数えられること", (_, color) => {
    const ratio = getContrastRatio(color, "var(--play-touch)");

    expect(ratio).toBeGreaterThanOrEqual(3);
  });

  test.each(cases)("%sの乗客を、背景の上で見つけられること", (_, color) => {
    const ratio = getContrastRatio(color, "var(--play-ground-color)");

    expect(ratio).toBeGreaterThanOrEqual(2.3);
  });
});
