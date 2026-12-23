import { findArrowKeyDirection } from "@/games/arrow-key-direction";

describe("findArrowKeyDirection", () => {
  const cases = [
    ["ArrowUp", "up"],
    ["ArrowRight", "right"],
    ["ArrowDown", "down"],
    ["ArrowLeft", "left"],
    ["Enter", null],
  ] as const;

  test.each(cases)("%s を向き %s に読み替えること", (key, expected) => {
    const direction = findArrowKeyDirection(key);

    expect(direction).toBe(expected);
  });
});
