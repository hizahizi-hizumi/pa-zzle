import { listMake24Ways } from "@/games/make-24/problem/generation/answer-ways";
import { findEasiestMake24Way } from "@/games/make-24/problem/generation/easiest-way";

describe("findEasiestMake24Way", () => {
  const cases = [
    ["(7+10−5)×2 のように、すぐ見える", [2, 5, 7, 10], 1],
    ["(1+11)×(13−11) のように、両方の数をつくる", [1, 11, 11, 13], 2],
    ["(10−1)×8÷3 のように、小さな数だけで割って戻す", [1, 3, 8, 10], 3],
    ["(2+13)×2−6 のように、行き過ぎてから引く", [2, 2, 6, 13], 4],
    ["(3×5−7)×3 のように、掛けた数にもう一度掛ける", [3, 3, 5, 7], 5],
    ["6÷(1−3÷4) のように、分数を通る", [1, 3, 4, 6], 5],
  ] as const;

  test.each(cases)("%s 作り方の段を返すこと", (_, numbers, expected) => {
    const easiest = findEasiestMake24Way(listMake24Ways(numbers));

    expect(easiest?.formStage).toBe(expected);
  });

  test("作り方の並びを変えても、同じ作り方を選ぶこと", () => {
    const ways = listMake24Ways([5, 5, 10, 13]);
    const easiest = findEasiestMake24Way(ways);

    const easiestInReverse = findEasiestMake24Way([...ways].reverse());

    expect(easiestInReverse).toEqual(easiest);
  });

  test("同じくらい気づきやすい作り方が並ぶときは、短い式の長さを返すこと", () => {
    const easiest = findEasiestMake24Way(listMake24Ways([1, 3, 11, 12]));

    expect(easiest?.writtenTokenCount).toBe(
      "3×12−11−1".match(/\d+|\D/g)?.length,
    );
  });

  test("作り方が無ければ null を返すこと", () => {
    const easiest = findEasiestMake24Way([]);

    expect(easiest).toBeNull();
  });
});
