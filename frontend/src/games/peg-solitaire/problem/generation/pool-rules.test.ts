import { assessPegSolitaireDifficulty } from "@/games/peg-solitaire/difficulty";
import { analyzePegPosition } from "@/games/peg-solitaire/problem/difficulty-analysis";
import {
  listPegHoles,
  readPegPosition,
  toPegSolitairePegs,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import {
  arrangePegSolitairePool,
  createPegSolitairePoolCandidate,
  findPegSolitaireSimilarity,
  orientPegSolitairePoolPosition,
  type PegSolitairePickOutcome,
  type PegSolitairePoolCandidate,
  pegSolitairePoolPlans,
  pickPegSolitairePool,
} from "@/games/peg-solitaire/problem/generation/pool-rules";
import { createPositionReader } from "@/games/peg-solitaire/problem/generation/position-reader";
import { toCanonicalPosition } from "@/games/peg-solitaire/problem/generation/symmetry";
import { listPegSolitaireCandidates } from "@/games/peg-solitaire/problem/generator";
import {
  decodePegSolitairePegs,
  encodePegSolitairePegs,
  listPegSolitairePoolEntries,
} from "@/games/peg-solitaire/problem/problem-pool";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";

const reader = createPositionReader();
const candidatePositions = listPegSolitaireCandidates(8);

function createCandidate(
  position: number,
  overrides: Partial<PegSolitairePoolCandidate> = {},
): PegSolitairePoolCandidate {
  return {
    position,
    pegCount: 9,
    figure: position,
    figuresWithoutOnePeg: new Set(),
    openingFigures: new Set(),
    cruxFigures: new Set(),
    ...overrides,
  };
}

describe("createPegSolitairePoolCandidate", () => {
  /** 1手目の自然な手が間違いで、ほかに間違いになる所が無い問題。 */
  const position = readPegPosition(
    decodePegSolitairePegs(".../.../..#.#../#####../.##..../.../..."),
  );

  test("間違いになる所の並びを山場にし、ペグを1つずつ除いた形を全部持つこと", () => {
    const candidate = createPegSolitairePoolCandidate(reader, position, {
      difficulty: "2",
      readingDepth: 2,
    });

    expect(candidate.pegCount).toBe(9);
    expect(candidate.cruxFigures.size).toBeGreaterThan(0);
    expect(candidate.openingFigures.has(candidate.figure)).toBe(true);
    expect(candidate.figuresWithoutOnePeg.size).toBeGreaterThan(1);
  });
});

describe("findPegSolitaireSimilarity", () => {
  const base = createCandidate(1, {
    figuresWithoutOnePeg: new Set([10, 11]),
    openingFigures: new Set([1, 20]),
  });
  const cases = [
    ["同じ形", createCandidate(2, { figure: 1 }), "same-figure"],
    [
      "ペグを1つ移した形",
      createCandidate(2, { figuresWithoutOnePeg: new Set([11, 12]) }),
      "one-peg-moved",
    ],
    ["ペグが1つ少ない形", createCandidate(10), "one-peg-added"],
    [
      "ペグが1つ多い形",
      createCandidate(2, { figuresWithoutOnePeg: new Set([1]) }),
      "one-peg-added",
    ],
    [
      "1回跳ぶと同じになる形",
      createCandidate(2, { openingFigures: new Set([2, 20]) }),
      "joined-within-one-jump",
    ],
    ["どれでもない形", createCandidate(2), null],
  ] as const;

  test.each(cases)("%sかを見分けること", (_, other, expected) => {
    const similarity = findPegSolitaireSimilarity(base, other);

    expect(similarity).toBe(expected);
  });
});

describe("pickPegSolitairePool", () => {
  describe("レベル1の候補を、調査で見た所まで見た場合", () => {
    /** レベル1の200問がそろうまでに、調査で見た候補の数。 */
    const lookedThrough = [
      [6, 2_368],
      [7, 257],
      [8, 184],
    ] as const;
    const groups = lookedThrough.map(([pegCount, count]) => ({
      pegCount,
      candidates: candidatePositions
        .get(pegCount)!
        .slice(0, count)
        .flatMap((position) => {
          const assessment = assessPegSolitaireDifficulty(
            analyzePegPosition(reader, position),
          );
          return assessment.status === "classified" &&
            assessment.difficulty === "1"
            ? [
                createPegSolitairePoolCandidate(reader, position, {
                  difficulty: "1",
                  readingDepth: assessment.features.readingDepth,
                }),
              ]
            : [];
        }),
    }));

    test("採った問題と並びが問題集と一致し、除いた数が調査と一致すること", () => {
      const outcomes = new Map<PegSolitairePickOutcome, number>();
      const picked = pickPegSolitairePool(
        groups,
        pegSolitairePoolPlans["1"],
        (_, outcome) => outcomes.set(outcome, (outcomes.get(outcome) ?? 0) + 1),
      );

      const arranged = arrangePegSolitairePool(picked).map(({ position }) =>
        encodePegSolitairePegs(
          toPegSolitairePegs(orientPegSolitairePoolPosition(position)),
        ),
      );

      expect(arranged).toEqual(
        listPegSolitairePoolEntries("1").map(([encodedPegs]) => encodedPegs),
      );
      expect(Object.fromEntries(outcomes)).toEqual({
        "same-figure": 117,
        "one-peg-moved": 1_306,
        "one-peg-added": 33,
        "joined-within-one-jump": 162,
        taken: 200,
      });
    });
  });

  describe("同じ山場の候補が続く場合", () => {
    const candidates = [1, 2, 3, 4].map((position) =>
      createCandidate(position, {
        cruxFigures: new Set([position < 4 ? 100 : 200]),
      }),
    );

    test("同じ山場の問題を、決めた数までしか採らないこと", () => {
      const picked = pickPegSolitairePool([{ pegCount: 9, candidates }], {
        problemCount: 10,
        sameCruxLimit: 2,
      });

      const positions = picked.map(({ position }) => position);

      expect(positions).toEqual([1, 2, 4]);
    });
  });

  describe("片方のペグの数の候補が先に尽きる場合", () => {
    const groups = [
      { pegCount: 8, candidates: [createCandidate(1, { pegCount: 8 })] },
      {
        pegCount: 9,
        candidates: [2, 3, 4, 5].map((position) => createCandidate(position)),
      },
    ];

    test("足りない分を、ほかのペグの数で埋めること", () => {
      const picked = pickPegSolitairePool(groups, {
        problemCount: 4,
        sameCruxLimit: 1,
      });

      const positions = picked.map(({ position }) => position);

      expect(positions).toEqual([1, 2, 3, 4]);
    });
  });
});

describe("arrangePegSolitairePool", () => {
  const candidates = Array.from({ length: 60 }, (_, index) =>
    createCandidate(index + 1, {
      pegCount: index % 3 === 0 ? 8 : 9,
      cruxFigures: new Set([index % 30]),
    }),
  );

  test("ペグの数を割合どおりに混ぜ、同じ山場の問題を10番以上離すこと", () => {
    const arranged = arrangePegSolitairePool(candidates);

    const pegCounts = [0, 1, 2, 3, 4, 5].map(
      (part) =>
        arranged
          .slice(part * 10, (part + 1) * 10)
          .filter(({ pegCount }) => pegCount === 8).length,
    );
    const closest = Math.min(
      ...arranged.flatMap(({ cruxFigures }, index) =>
        arranged
          .slice(0, index)
          .flatMap((other, otherIndex) =>
            cruxFigures.isDisjointFrom(other.cruxFigures)
              ? []
              : [index - otherIndex],
          ),
      ),
    );

    expect(arranged.toSorted((a, b) => a.position - b.position)).toEqual(
      candidates,
    );
    expect(Math.max(...pegCounts) - Math.min(...pegCounts)).toBeLessThan(2);
    expect(closest).toBeGreaterThanOrEqual(10);
  });
});

describe("orientPegSolitairePoolPosition", () => {
  const positions = candidatePositions.get(6)!;
  const oriented = positions.map(orientPegSolitairePoolPosition);

  test("回転・裏返しだけを変え、いつも同じ向きを選ぶこと", () => {
    const canonical = oriented.map(toCanonicalPosition);
    const orientedAgain = positions.map(orientPegSolitairePoolPosition);

    expect(canonical).toEqual(positions);
    expect(orientedAgain).toEqual(oriented);
  });

  test("盤の上下左右のどの端にも、同じくらいの数の問題でペグを置くこと", () => {
    const { holes } = pegSolitaireCrossBoard;
    const edges = [
      holes.map(({ row }) => row === 0),
      holes.map(({ row }) => row === 6),
      holes.map(({ column }) => column === 0),
      holes.map(({ column }) => column === 6),
    ];

    const shares = edges.map(
      (edge) =>
        oriented.filter((position) =>
          listPegHoles(position).some((holeIndex) => edge[holeIndex]),
        ).length / oriented.length,
    );

    expect(Math.max(...shares) - Math.min(...shares)).toBeLessThan(0.05);
  });
});
