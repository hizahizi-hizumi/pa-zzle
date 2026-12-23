import { difficultyLevels } from "@/games/difficulty";
import { listMake24Ways } from "@/games/make-24/problem/generation/answer-ways";
import { findEasiestMake24Way } from "@/games/make-24/problem/generation/easiest-way";
import {
  arrangeMake24PoolLevel,
  countMake24OrderClashes,
  getMake24WayLook,
  type Make24PoolCandidate,
} from "@/games/make-24/problem/generation/pool-arrangement";
import researchReference from "@/games/make-24/problem/generation/research-reference.json";
import {
  listMake24PoolEntries,
  toMake24PooledProblem,
} from "@/games/make-24/problem/problem-pool";

function createCandidate(numbers: readonly number[]): Make24PoolCandidate {
  const easiest = findEasiestMake24Way(listMake24Ways(numbers));
  if (!easiest) {
    throw new Error("Candidate must have a way");
  }
  return { numbers, easiestWay: easiest.way };
}

describe("arrangeMake24PoolLevel", () => {
  const difficulties = difficultyLevels.map(({ id }) => id);

  test.each(difficulties)(
    "レベル %s に分類された問題から、問題集と同じ問題を同じ順に並べること",
    (difficulty) => {
      const candidates = researchReference.rows
        .map((row) => row.split(" "))
        .filter((columns) => columns.at(-1) === difficulty)
        .map(([seed = ""]) => createCandidate(seed.split(".").map(Number)));

      const arranged = arrangeMake24PoolLevel(candidates, difficulty);

      expect(arranged.map(({ numbers }) => numbers)).toEqual(
        listMake24PoolEntries(difficulty).map(
          (entry) => toMake24PooledProblem(entry).problem.numbers,
        ),
      );
    },
  );
});

describe("getMake24WayLook", () => {
  test("打ち消す数だけが違う作り方を、同じ見た目とみなすこと", () => {
    const looks = [
      [5, 5, 9, 9],
      [5, 5, 10, 10],
    ].map((numbers) => getMake24WayLook(createCandidate(numbers).easiestWay));

    expect(looks[0]).toBe(looks[1]);
  });
});

describe("countMake24OrderClashes", () => {
  const candidate = createCandidate([2, 3, 7, 7]);
  const cases = [
    ["3つの数が重なる", [[2, 3, 7, 9]], 1],
    ["似ていない", [[1, 11, 11, 13]], 0],
  ] as const;

  test.each(cases)(
    "%s 問題が直前にあるときの、似て見える理由の数を返すこと",
    (_, previous, expected) => {
      const clashCount = countMake24OrderClashes(
        candidate,
        previous.map(createCandidate),
      );

      expect(clashCount).toBe(expected);
    },
  );
});
