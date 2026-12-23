import { createProblemSeededRandom } from "@/games/problem-seed";
import reference from "@/games/skyscrapers/problem/generation/difficulty-reference.json";
import {
  type TrialReader,
  traceSkyscrapersTrialSolve,
} from "@/games/skyscrapers/problem/generation/trial-solver";

// 乱数列が調査コードと違うので割合は突き合わせず、振る舞いを確かめる。

const trialCount = 10;

function readCluesOfLevel(level: string): number[] {
  const found = reference.cases.find((entry) => entry.level === level)!;
  return Array.from(found.clues, Number);
}

function runTrials(
  clues: readonly number[],
  reader: TrialReader,
  demolitionLimit: number,
) {
  return Array.from({ length: trialCount }, (_, trial) =>
    traceSkyscrapersTrialSolve({
      clues,
      reader,
      random: createProblemSeededRandom(`trial-${trial}`),
      demolitionLimit,
    }),
  );
}

describe("traceSkyscrapersTrialSolve", () => {
  const easyClues = readCluesOfLevel("1");
  const hardClues = readCluesOfLevel("5");

  test("軽い読みだけで解ける問題は、取り下げずに解くこと", () => {
    const results = runTrials(easyClues, "light", 0);

    expect(results).toEqual(
      results.map(() => ({ solved: true, demolishedCount: 0 })),
    );
  });

  test("取り下げの上限が無ければ、当てずっぽうでもいつかは解くこと", () => {
    const results = runTrials(
      easyClues,
      "colors-only",
      Number.POSITIVE_INFINITY,
    );

    expect(results.every(({ solved }) => solved)).toBe(true);
    expect(results.some(({ demolishedCount }) => demolishedCount > 0)).toBe(
      true,
    );
  });

  test("取り下げが上限を超えたら止めること", () => {
    const results = runTrials(hardClues, "basic", 5);

    expect(
      results.every(
        ({ solved, demolishedCount }) => solved === demolishedCount <= 5,
      ),
    ).toBe(true);
    expect(results.some(({ solved }) => !solved)).toBe(true);
  });
});
