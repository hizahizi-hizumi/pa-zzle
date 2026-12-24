import { listMake24Ways } from "@/games/make-24/problem/generation/answer-ways";
import { findEasiestMake24Way } from "@/games/make-24/problem/generation/easiest-way";
import { countMake24WrittenTokens } from "@/games/make-24/problem/generation/written-formula";

describe("countMake24WrittenTokens", () => {
  test.each([
    ["2×7+3+7", [2, 3, 7, 7], 7],
    ["(10−1)×8÷3", [1, 3, 8, 10], 9],
    ["6÷(1−3÷4)", [1, 3, 4, 6], 9],
    ["(1+11)×(13−11)", [1, 11, 11, 13], 11],
  ])("%s を書く、数・記号・かっこの数を数えること", (_, numbers, expected) => {
    const easiest = findEasiestMake24Way(listMake24Ways(numbers));

    const count = easiest && countMake24WrittenTokens(easiest.way);

    expect(count).toBe(expected);
  });
});
