import type { RopeUntangleDifficulty } from "@/games/rope-untangle/difficulty";
import { listRopeUntangleGenerationConditions } from "@/games/rope-untangle/difficulty";
import researchCases from "@/games/rope-untangle/problem/generation/research-difficulty-cases.json";
import {
  createRopeUntangleCandidateSeed,
  generateRopeUntangleCandidate,
} from "@/games/rope-untangle/problem/generator";
import { formatRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

describe("generateRopeUntangleCandidate", () => {
  test("同じ番号の候補が、調査コードと同じ盤になること", () => {
    const boards = researchCases.candidates.map(({ level, index }) => {
      const difficulty = level as RopeUntangleDifficulty;
      const conditions = listRopeUntangleGenerationConditions(difficulty);
      const { board, initialRopes } = generateRopeUntangleCandidate(
        createRopeUntangleCandidateSeed(difficulty, index),
        conditions[index % conditions.length]!,
      );
      return formatRopeUntangleArrangement({ board, ropes: initialRopes });
    });

    expect(boards).toEqual(researchCases.candidates.map(({ board }) => board));
  });
});
