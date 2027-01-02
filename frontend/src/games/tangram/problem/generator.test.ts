import researchCases from "@/games/tangram/problem/generation/research-candidate-cases.json";
import { generateTangramCandidate } from "@/games/tangram/problem/generator";
import { formatTangramOutline } from "@/games/tangram/puzzle/notation";

describe("generateTangramCandidate", () => {
  test.each(researchCases)(
    "seed $seed から、調査と同じ影を作ること",
    ({ seed, conditions, outline }) => {
      const candidate = generateTangramCandidate(seed, conditions);

      expect(candidate && formatTangramOutline(candidate)).toBe(outline);
    },
  );
});
