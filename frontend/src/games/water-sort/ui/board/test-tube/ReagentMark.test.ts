import { getReagentMarkTransform } from "@/games/water-sort/ui/board/test-tube/ReagentMark";
import {
  getSlotCenter,
  getTubeGeometry,
  TUBE_SLOT_COUNT,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

describe("getReagentMarkTransform", () => {
  test.each([
    ["標準の太さの試験管", getTubeGeometry()],
    ["細い試験管", getTubeGeometry(0.2)],
  ])("%sで、どの段の印も同じ大きさにすること", (_, geometry) => {
    const transforms = Array.from({ length: TUBE_SLOT_COUNT }, (_, slot) =>
      getReagentMarkTransform(geometry, {
        center: getSlotCenter(geometry, slot),
      }),
    );
    const scales = transforms.map((transform) => transform.split("scale")[1]);

    expect(new Set(scales).size).toBe(1);
  });
});
