import type { SkyscrapersCandidate } from "@/games/skyscrapers/problem/generation/candidate";
import { listCityClues } from "@/games/skyscrapers/problem/generation/city";
import { judgeSkyscrapersPoolCandidate } from "@/games/skyscrapers/problem/generation/pool-rules";
import {
  turnCity,
  turnClues,
} from "@/games/skyscrapers/problem/generation/symmetry";

const quarterTurn = { transposed: true, mirrored: true, flipped: false };

function createShiftedCity(rowShifts: readonly number[]): number[] {
  const size = rowShifts.length;
  return rowShifts.flatMap((shift) =>
    Array.from({ length: size }, (_, column) => ((column + shift) % size) + 1),
  );
}

/** `hiddenPlaces` の外の数字を消した問題。 */
function createCandidate(
  city: readonly number[],
  hiddenPlaces: readonly number[] = [],
): SkyscrapersCandidate {
  return {
    city,
    clues: listCityClues(city).map((clue, place) =>
      hiddenPlaces.includes(place) ? 0 : clue,
    ),
  };
}

function turnCandidate({
  city,
  clues,
}: SkyscrapersCandidate): SkyscrapersCandidate {
  return {
    city: turnCity(city, quarterTurn),
    clues: turnClues(clues, quarterTurn),
  };
}

describe("judgeSkyscrapersPoolCandidate", () => {
  const city4 = createShiftedCity([0, 1, 2, 3]);
  const city5 = createShiftedCity([0, 1, 2, 3, 4]);
  const full4 = createCandidate(city4);
  const sparse4 = createCandidate(city4, [0, 1, 2, 3, 4, 5]);
  const other4 = createCandidate(city4, [8, 9, 10, 11, 12, 13]);
  const full5 = createCandidate(city5);
  const sparse5 = createCandidate(city5, [0, 1, 2, 3, 4, 5]);

  const cases = [
    ["先に採った問題が無い", full4, [], "accept"],
    ["違う大きさだけがある", full4, [full5], "accept"],
    ["4×4 の同じ街が1問ある", sparse4, [full4], "accept"],
    ["4×4 の同じ街が2問ある", other4, [full4, sparse4], "same-city"],
    ["5×5 の同じ街が1問ある", sparse5, [full5], "same-city"],
    ["向きの違う同じ街がある", turnCandidate(sparse5), [full5], "same-city"],
    [
      "向きをそろえると外の数字の違いが2か所の問題がある",
      turnCandidate(createCandidate(city4, [0, 1])),
      [full4],
      "near",
    ],
    [
      "外の数字の違いが3か所の問題がある",
      createCandidate(city4, [0, 1, 2]),
      [full4],
      "accept",
    ],
  ] as const;

  test.each(cases)(
    "%s ときの採否を決めること",
    (_, candidate, accepted, expected) => {
      const decision = judgeSkyscrapersPoolCandidate(candidate, accepted);

      expect(decision).toBe(expected);
    },
  );
});
