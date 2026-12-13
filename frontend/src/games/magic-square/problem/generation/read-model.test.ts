import reference from "@/games/magic-square/problem/generation/difficulty-reference.json";
import { readMagicSquare } from "@/games/magic-square/problem/generation/read-model";
import { magicSquareReadingParts } from "@/games/magic-square/problem/generation/reading-parts";
import { hashProblemSeed } from "@/games/problem-seed";


type ReferenceStep = [
  number,
  number,
  number[],
  number,
  string[],
  boolean,
  number[],
  number,
];

const STEP_DIGEST_LENGTH = 6;

function digestPartSteps(
  status: string,
  steps: readonly {
    tier: number;
    sweeps: number;
    found: number;
    cells: readonly number[];
  }[],
): string {
  const record = [
    status,
    steps.map(({ tier, sweeps, found, cells }) => [tier, sweeps, found, cells]),
  ];
  return hashProblemSeed(JSON.stringify(record))
    .toString(16)
    .padStart(8, "0")
    .slice(0, STEP_DIGEST_LENGTH);
}

describe("readMagicSquare", () => {
  const cases = reference.cases.map((entry) => [entry.id, entry] as const);

  describe("基準の読み方の場合", () => {
    const readCases = reference.cases.map(
      (entry) =>
        [entry.id, entry, readMagicSquare(entry.size, entry.givens)] as const,
    );

    test.each(readCases)(
      "%s の所ごとの段・巡・決まったマス・使った読みが調査コードと同じで、読み切った盤面が答えの魔方陣で、単位の読みを打ち切らないこと",
      (_, entry, result) => {
        const steps = result.steps.map(
          (step): ReferenceStep => [
            step.tier,
            step.sweeps,
            [...step.cells],
            step.found,
            [...step.kinds],
            step.lock,
            [...step.combos],
            step.chain,
          ],
        );
        const { status, grid, cappedReads } = result;

        expect({ status, steps, grid, cappedReads }).toEqual({
          status: entry.read.status,
          steps: entry.read.steps as unknown as ReferenceStep[],
          grid: entry.solution,
          cappedReads: 0,
        });
      },
    );
  });

  describe("読み方の部品の場合", () => {
    test.each(cases)(
      "%s を34の部品で読んだ所ごとの記録が調査コードと同じこと",
      (_, entry) => {
        const digests = magicSquareReadingParts
          .map(({ options }) => {
            const result = readMagicSquare(entry.size, entry.givens, options);
            return digestPartSteps(result.status, result.steps);
          })
          .join("");

        expect(digests).toBe(entry.partStepDigests);
      },
    );
  });

  describe("同じ盤面を2回読む場合", () => {
    const [, entry] = cases[0]!;

    test("同じ記録を返すこと", () => {
      const first = readMagicSquare(entry.size, entry.givens);
      const second = readMagicSquare(entry.size, entry.givens);

      expect(second).toEqual(first);
    });
  });

  describe("与える数が答えに合わない場合", () => {
    const givens = [1, 2, 3, 0, ...Array(12).fill(0)];

    test("矛盾として止まること", () => {
      const result = readMagicSquare(4, givens);

      expect({ status: result.status, grid: result.grid }).toEqual({
        status: "contradiction",
        grid: null,
      });
    });
  });
});
