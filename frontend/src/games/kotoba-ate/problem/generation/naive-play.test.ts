import { createKotobaAteMarkTable } from "@/games/kotoba-ate/problem/generation/mark-table";
import { countKotobaAteNaiveGuesses } from "@/games/kotoba-ate/problem/generation/naive-play";
import { createProblemSeededRandom } from "@/games/problem-seed";

describe("countKotobaAteNaiveGuesses", () => {
  const lookalikes = ["あいいい", "かいいい", "さいいい", "たいいい"];
  const table = createKotobaAteMarkTable(lookalikes);
  const candidates = [...lookalikes.keys()];

  function playMany(seed: string): number[] {
    const random = createProblemSeededRandom(seed);
    return Array.from({ length: 40 }, () =>
      countKotobaAteNaiveGuesses(table, candidates, 2, random),
    );
  }

  test("同じ乱数なら、同じ回数で当てること", () => {
    const plays = [playMany("same"), playMany("same")];

    expect(plays[0]).toEqual(plays[1]);
  });

  test("一度外した言葉を入れ直さず、残る言葉の数以内に当てること", () => {
    const guessCounts = playMany("bounded");

    expect(new Set(guessCounts)).toEqual(new Set([1, 2, 3, 4]));
  });
});
