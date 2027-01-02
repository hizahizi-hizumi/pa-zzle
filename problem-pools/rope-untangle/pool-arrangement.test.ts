import type { DifficultyLevel } from "@/games/difficulty";
import { listRopeUntangleGenerationConditions } from "@/games/rope-untangle/difficulty";
import supplyCases from "@/games/rope-untangle/problem/generation/research-supply-cases.json";
import {
  createRopeUntangleCandidateSeed,
  generateRopeUntangleCandidate,
} from "@/games/rope-untangle/problem/generator";
import {
  parseRopeUntangleArrangement,
  type RopeUntangleArrangement,
} from "@/games/rope-untangle/puzzle/board-notation";
import {
  arrangeRopeUntanglePool,
  listNearProblemKeys,
  looksSimilarRopeProblem,
} from "./pool-arrangement";

function sharesNearKey(first: string, second: string): boolean {
  const keys = listNearProblemKeys(parseRopeUntangleArrangement(first));
  return listNearProblemKeys(parseRopeUntangleArrangement(second)).some((key) =>
    keys.includes(key),
  );
}

describe("listNearProblemKeys", () => {
  const nearCases = [
    ["輪を回すと同じ盤", "10:05-27-34:5", "10:16-38-45:6"],
    ["裏返すと同じ盤", "10:05-27-34:5", "10:05-38-67:5"],
    ["ロープ1本だけが違う盤", "10:05-27-34:5", "10:05-27-89:5"],
    ["重ならない2本の順だけが違う盤", "10:05-34-27:", "10:34-05-27:"],
  ] as const;

  test.each(nearCases)(
    "%sを、同じ鍵を持つ問題にすること",
    (_, first, second) => {
      const isNear = sharesNearKey(first, second);

      expect(isNear).toBe(true);
    },
  );

  const distantCases = [
    ["重なりの上下がすべて逆の盤", "12:05-28-39-7b:", "12:7b-39-28-05:"],
    ["動かせない端が2本とも違う盤", "12:05-28-39-7b:02", "12:05-28-39-7b:58"],
    ["穴の数が違う盤", "10:05-27-34:", "11:05-27-34:"],
  ] as const;

  test.each(distantCases)(
    "ロープが同じ所にあっても、%sには、同じ鍵を持たせないこと",
    (_, first, second) => {
      const isNear = sharesNearKey(first, second);

      expect(isNear).toBe(false);
    },
  );

  test("先に採った問題と近いとして飛ばす候補が、調査コードと同じになること", () => {
    const usedKeys = new Set<string>();

    const skipped = supplyCases.conditions.map(
      ({ level, admitted, illegible }) =>
        admitted.filter((index) => {
          if (illegible.includes(index)) {
            return false;
          }
          const keys = listNearProblemKeys(
            createCandidateArrangement(level as DifficultyLevel, index),
          );
          if (keys.some((key) => usedKeys.has(key))) {
            return true;
          }
          for (const key of keys) {
            usedKeys.add(key);
          }
          return false;
        }),
    );

    expect(skipped).toEqual(
      supplyCases.conditions.map(({ nearlySame }) => nearlySame),
    );
  });
});

function createCandidateArrangement(
  level: DifficultyLevel,
  index: number,
): RopeUntangleArrangement {
  const conditions = listRopeUntangleGenerationConditions(level);
  const { board, initialRopes } = generateRopeUntangleCandidate(
    createRopeUntangleCandidateSeed(level, index),
    conditions[index % conditions.length]!,
  );
  return { board, ropes: initialRopes };
}

describe("looksSimilarRopeProblem", () => {
  const base = parseRopeUntangleArrangement("10:05-27-34:");

  test("回して3本中2本が重なる2問を、似て見えると答えること", () => {
    const turned = parseRopeUntangleArrangement("10:16-38-90:");

    const isSimilar = looksSimilarRopeProblem(base, turned);

    expect(isSimilar).toBe(true);
  });

  const differentCases = [
    ["3本中1本だけが重なる2問", "10:05-14-69:"],
    ["ロープの数が違う2問", "10:05-27-34-89:"],
  ] as const;

  test.each(differentCases)("%sを、似て見えないと答えること", (_, other) => {
    const isSimilar = looksSimilarRopeProblem(
      base,
      parseRopeUntangleArrangement(other),
    );

    expect(isSimilar).toBe(false);
  });
});

describe("arrangeRopeUntanglePool", () => {
  function createProblems(texts: readonly string[]) {
    return texts.map((text) => ({
      text,
      arrangement: parseRopeUntangleArrangement(text),
    }));
  }

  test("作る条件の組を、件数の比で順に回すこと", () => {
    const groups = [
      createProblems(["10:05-16-27:", "10:04-17-28:"]),
      createProblems(
        ["12:05", "12:06", "12:07", "12:08"].map((text) => `${text}-1a:`),
      ),
    ];

    const arranged = arrangeRopeUntanglePool(groups);

    expect(
      arranged.map(({ arrangement }) => arrangement.board.holeCount),
    ).toEqual([12, 10, 12, 12, 10, 12]);
  });

  test("始めの問題と似る問題を、3問より後ろへ送ること", () => {
    const similar = ["10:05-27-34:", "10:16-38-45:"];
    const others = ["12:05-1a-27:", "13:05-1a-27:", "14:05-1a-27:"];

    const arranged = arrangeRopeUntanglePool([
      createProblems([...similar, ...others]),
    ]);

    expect(arranged.map(({ text }) => text)).toEqual([
      similar[0],
      ...others,
      similar[1],
    ]);
  });

  test("似る問題が終わりに残るときは、前後と似ない所へ戻すこと", () => {
    const others = ["12:05-1a-27:", "13:05-1a-27:", "14:05-1a-27:"];
    const similar = ["10:05-27-34:", "10:16-38-45:"];

    const arranged = arrangeRopeUntanglePool([
      createProblems([...others, ...similar]),
    ]);

    expect(arranged.map(({ text }) => text)).toEqual([
      similar[1],
      ...others,
      similar[0],
    ]);
  });
});
