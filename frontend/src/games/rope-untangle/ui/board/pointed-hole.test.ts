import { getHolePoints } from "@/games/rope-untangle/puzzle/board-geometry";
import {
  _private,
  findPointedHole,
} from "@/games/rope-untangle/ui/board/pointed-hole";

const { MAXIMUM_POINTING_DISTANCE } = _private;

describe("findPointedHole", () => {
  const [hole] = getHolePoints(15);
  const cases = [
    ["穴の真ん中", 0, 0],
    ["指しているとみなすいちばん遠い所", MAXIMUM_POINTING_DISTANCE, 0],
    ["それより離れた所", MAXIMUM_POINTING_DISTANCE + 1, null],
  ] as const;

  test.each(cases)(
    "%sから、指している穴を答えること",
    (_, distanceTowardCenter, expected) => {
      const found = findPointedHole(15, {
        x: hole!.x,
        y: hole!.y + distanceTowardCenter,
      });

      expect(found).toBe(expected);
    },
  );
});
