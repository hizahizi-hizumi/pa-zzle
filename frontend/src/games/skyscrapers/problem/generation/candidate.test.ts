import {
  createSkyscrapersCandidateIdentity,
  generateSkyscrapersCandidate,
} from "@/games/skyscrapers/problem/generation/candidate";
import { listCityClues } from "@/games/skyscrapers/problem/generation/city";
import { readSkyscrapers } from "@/games/skyscrapers/problem/generation/read-model";

describe("createSkyscrapersCandidateIdentity", () => {
  test("盤面の大きさと外の数字を残す割合を巡回すること", () => {
    const conditions = Array.from({ length: 6 }, (_, index) => {
      const { size, clueKeepRatio } = createSkyscrapersCandidateIdentity(
        "1",
        index,
      ).conditions;
      return [size, clueKeepRatio];
    });

    expect(conditions).toEqual([
      [4, 0],
      [5, 0],
      [4, 0.4],
      [5, 0.4],
      [4, 0.55],
      [5, 0.55],
    ]);
  });
});

describe("generateSkyscrapersCandidate", () => {
  const identities = (["1", "2", "3"] as const).flatMap((difficulty) =>
    Array.from({ length: 6 }, (_, index) =>
      createSkyscrapersCandidateIdentity(difficulty, index),
    ),
  );
  const candidates = identities.map(generateSkyscrapersCandidate);

  test("同じ identity から同じ候補を作ること", () => {
    const regenerated = identities.map(generateSkyscrapersCandidate);

    expect(regenerated).toEqual(candidates);
  });

  test("街から見える数だけを、決めた割合以上残すこと", () => {
    const valid = candidates.every((candidate, index) => {
      const cityClues = listCityClues(candidate!.city);
      const left = candidate!.clues.filter((clue) => clue > 0).length;
      const { clueKeepRatio } = identities[index]!.conditions;
      return (
        candidate!.clues.every(
          (clue, place) => clue === 0 || clue === cityClues[place],
        ) && left >= Math.round(clueKeepRatio * cityClues.length)
      );
    });

    expect(valid).toBe(true);
  });

  test("生成条件の読みで、元の街まで解けること", () => {
    const solved = candidates.map((candidate, index) => {
      const { readingWeightLimit, crossCheckRounds } =
        identities[index]!.conditions;
      return readSkyscrapers(
        candidate!.clues,
        { weightLimit: readingWeightLimit, crossCheckRounds },
        "both-sides",
      ).candidates.map((mask) => Math.log2(mask) + 1);
    });

    expect(solved).toEqual(candidates.map((candidate) => candidate!.city));
  });
});
