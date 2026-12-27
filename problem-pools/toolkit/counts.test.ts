import { countOccurrences } from "./counts";

describe("countOccurrences", () => {
  test.each([
    ["文字の順", false, ["10", 1], ["9", 2]],
    ["数の順", true, ["9", 2], ["10", 1]],
  ])("値ごとの件数を%sに並べること", (_, numeric, ...expected) => {
    const counts = countOccurrences([9, 10, 9], { numeric });

    expect(counts).toEqual(expected);
  });
});
