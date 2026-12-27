import { difficultyLevels } from "@/games/difficulty";
import { assessTentsDifficulty } from "@/games/tents/difficulty";
import {
  analyzeTentsDifficulty,
  createTentsSolveWorkload,
} from "@/games/tents/problem/difficulty-analysis";
import { isCurrentTentsProblemIdentity } from "@/games/tents/problem/problem";
import {
  decodeTentsLayout,
  encodeTentsLayout,
  findTentsPoolEntry,
  findTentsPoolProblemFeatures,
  listTentsPoolEntries,
  listTentsPoolProblemIds,
  measureTentsProblemFeatures,
  toTentsPoolEntry,
  toTentsPooledProblem,
  toTentsPoolIdentity,
} from "@/games/tents/problem/problem-pool";
import researchCases from "@/games/tents/problem/research-feature-cases.json";
import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";
import { isTentsSolved } from "@/games/tents/puzzle/rules";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  const entries = difficulties.flatMap(listTentsPoolEntries);

  test("どのレベルも500問を候補番号の順に持つこと", () => {
    const candidateNumbers = difficulties.map((difficulty) =>
      listTentsPoolEntries(difficulty).map(([number]) => number),
    );

    expect(candidateNumbers.map((numbers) => numbers.length)).toEqual(
      Array(5).fill(500),
    );
    expect(candidateNumbers).toEqual(
      candidateNumbers.map((numbers) =>
        numbers.toSorted((left, right) => left - right),
      ),
    );
  });

  test("どの問題も、記法に書いた答えでクリアになること", () => {
    const unsolved = entries.filter(([, size, , encodedLayout]) => {
      const { board, solution } = decodeTentsLayout(size, encodedLayout);
      return !isTentsSolved(board, solution);
    });

    expect(unsolved).toEqual([]);
  });

  test("どの問題の identity も、今の生成器が受け付ける条件であること", () => {
    const invalid = entries
      .map(toTentsPoolIdentity)
      .filter((identity) => !isCurrentTentsProblemIdentity(identity));

    expect(invalid).toEqual([]);
  });

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listTentsPoolProblemIds);

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });

  const sampledEntries = difficulties.flatMap((difficulty) =>
    listTentsPoolEntries(difficulty)
      .filter((_, index) => index % 100 === 0)
      .map((entry) => [difficulty, entry] as const),
  );

  test.each(sampledEntries)(
    "盤面から分析し直しても、同じレベルと作業の量になること（L%s %j）",
    (difficulty, entry) => {
      const { problem, workload } = toTentsPooledProblem(entry);

      const analysis = analyzeTentsDifficulty(problem);
      const assessment = assessTentsDifficulty(analysis);
      const analyzedWorkload =
        analysis.status === "analyzed" && createTentsSolveWorkload(analysis);

      expect(assessment).toMatchObject({ status: "classified", difficulty });
      expect(analyzedWorkload).toEqual(workload);
    },
  );
});

describe("encodeTentsLayout", () => {
  const cases = [
    [
      "木とテントが上下左右に並ぶ盤面",
      ["TA...", "...A.", "AT.T.", "...T.", "...A."],
    ],
    [
      "木の間が15マス以上空く盤面",
      ["AT....", "......", "......", "......", "......", "....AT"],
    ],
  ] as const;

  test.each(cases)("%s を、書いて読み戻すと同じになること", (_, rows) => {
    const layout = parseTentsSolvedLayout(rows);

    const encoded = encodeTentsLayout(layout.board, layout.solution);
    const decoded = decodeTentsLayout(rows.length, encoded);

    expect(decoded).toEqual(layout);
  });
});

describe("toTentsPooledProblem", () => {
  const identity = {
    generatorVersion: "1",
    seed: "10000019",
    conditions: { size: 6, treeCount: 2, treePlacement: "apart" },
  } as const;
  const layout = parseTentsSolvedLayout([
    "AT....",
    "......",
    "......",
    "......",
    "......",
    "....AT",
  ]);
  const workload = {
    treeCount: 2,
    basicRoundCount: 3,
    stallCount: 2,
    combiningStallCount: 0,
  };

  test("問題集に書いた問題を、同じ盤面・identity・作業の量で読み戻すこと", () => {
    const pooled = toTentsPooledProblem(
      toTentsPoolEntry(identity, layout, workload),
    );

    expect(pooled).toEqual({
      problem: { board: layout.board },
      identity,
      workload,
    });
  });
});

describe("findTentsPoolEntry", () => {
  const [entry] = listTentsPoolEntries("1");
  const identity = entry ? toTentsPoolIdentity(entry) : null;

  test("問題集の identity から同じ問題を引くこと", () => {
    const result = identity ? findTentsPoolEntry(identity) : null;

    expect(result).toBe(entry);
  });

  test("生成条件が違う identity からは引かないこと", () => {
    const result = identity
      ? findTentsPoolEntry({
          ...identity,
          conditions: { ...identity.conditions, size: 9 },
        })
      : entry;

    expect(result).toBeNull();
  });
});

function listTreeIndices(rows: readonly string[]): number[] {
  return [...rows.join("")].flatMap((square, cellIndex) =>
    square === "T" ? [cellIndex] : [],
  );
}

describe("measureTentsProblemFeatures", () => {
  test("調査コードの期待値の全問と同じ値を返すこと", () => {
    const measured = researchCases.cases.map(({ rows }) =>
      measureTentsProblemFeatures(rows.length, listTreeIndices(rows)),
    );

    expect(measured).toEqual(
      researchCases.cases.map(({ features }) => features),
    );
  });

  test("斜めにほかの木がある木を、まわりに木の無い木に数えないこと", () => {
    const { isolatedTreeCount } = measureTentsProblemFeatures(
      4,
      listTreeIndices(["T...", ".T..", "....", "...T"]),
    );

    expect(isolatedTreeCount).toBe(1);
  });
});

describe("findTentsPoolProblemFeatures", () => {
  const [entry] = listTentsPoolEntries("1");
  const [problemId = ""] = listTentsPoolProblemIds("1");

  test("盤面に戻した問題から数えた特徴と同じ値を返すこと", () => {
    const features = findTentsPoolProblemFeatures("1", problemId);
    const board = entry && toTentsPooledProblem(entry).problem.board;

    expect(features).toEqual(
      board &&
        measureTentsProblemFeatures(
          board.size,
          board.squares.flatMap((square, cellIndex) =>
            square === "tree" ? [cellIndex] : [],
          ),
        ),
    );
  });

  test("別の難易度の問題 ID には null を返すこと", () => {
    const features = findTentsPoolProblemFeatures("2", problemId);

    expect(features).toBeNull();
  });
});
