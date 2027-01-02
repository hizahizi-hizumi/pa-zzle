import type { DifficultyLevel } from "@/games/difficulty";
import { listRopeUntangleGenerationConditions } from "@/games/rope-untangle/difficulty";
import { hasDistinctCrossings } from "@/games/rope-untangle/problem/generation/crossing-visibility";
import supplyCases from "@/games/rope-untangle/problem/generation/research-supply-cases.json";
import {
  createRopeUntangleCandidateSeed,
  generateRopeUntangleCandidate,
} from "@/games/rope-untangle/problem/generator";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

describe("hasDistinctCrossings", () => {
  const cases = [
    ["3本の重なりが1か所に集まる盤", "13:07-13-56-9c-4a-8b:089", false],
    [
      "近い2つの重なりの間に、ロープの切れ端だけが残る盤",
      "13:45-6c-38-17-2b-9a:2",
      false,
    ],
    [
      "下のロープが、2本の上のロープの下を続けて通る盤",
      "14:01-8a-29-4d-6c-3b:",
      false,
    ],
    [
      "下のロープの切れ端が、ロープの太さより短い盤",
      "13:0a-23-5b-17-49-68:26",
      false,
    ],
    ["2本だけが重なる盤", "10:05-27:", true],
  ] as const;

  test.each(cases)("%sの見分けやすさを答えること", (_, text, expected) => {
    const isDistinct = hasDistinctCrossings(parseRopeUntangleArrangement(text));

    expect(isDistinct).toBe(expected);
  });

  test("見分けられないとして外す候補が、調査コードと同じになること", () => {
    const indistinct = supplyCases.conditions.map(({ level, admitted }) => {
      const difficulty = level as DifficultyLevel;
      const conditions = listRopeUntangleGenerationConditions(difficulty);
      return admitted.filter((index) => {
        const { board, initialRopes } = generateRopeUntangleCandidate(
          createRopeUntangleCandidateSeed(difficulty, index),
          conditions[index % conditions.length]!,
        );
        return !hasDistinctCrossings({ board, ropes: initialRopes });
      });
    });

    expect(indistinct).toEqual(
      supplyCases.conditions.map(({ illegible }) => illegible),
    );
  });
});
