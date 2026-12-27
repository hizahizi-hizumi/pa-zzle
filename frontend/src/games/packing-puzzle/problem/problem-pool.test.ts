import { difficultyLevels } from "@/games/difficulty";
import {
  createPackingPuzzleSolution,
  PACKING_PUZZLE_GENERATOR_VERSION,
} from "@/games/packing-puzzle/problem/problem";
import {
  findPackingPuzzlePoolEntry,
  findPackingPuzzlePoolProblemFeatures,
  listPackingPuzzlePoolEntries,
  listPackingPuzzlePoolProblemIds,
  readPackingPuzzleGridFeatures,
  toPackingPuzzlePooledProblem,
  toPackingPuzzlePoolIdentity,
} from "@/games/packing-puzzle/problem/problem-pool";
import problemPoolJson from "@/games/packing-puzzle/problem/problem-pool.json";
import featureReference from "@/games/packing-puzzle/problem/research-feature-reference.json";
import {
  createInitialPackingPuzzleState,
  listPackingPuzzleOpenCells,
} from "@/games/packing-puzzle/puzzle/board";
import { isPackingPuzzleSolved } from "@/games/packing-puzzle/puzzle/rules";
import {
  dropPackingPuzzlePiece,
  tapPackingPuzzlePiece,
} from "@/games/packing-puzzle/puzzle/transitions";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  const pooledByDifficulty = difficulties.map((difficulty) =>
    listPackingPuzzlePoolEntries(difficulty).map(toPackingPuzzlePooledProblem),
  );

  test("どの問題も、手元から答えのとおりに回して置くと完成すること", () => {
    const unsolved = pooledByDifficulty
      .flat()
      .filter(({ problem, identity }) => {
        let state = createInitialPackingPuzzleState(problem);
        for (const [pieceIndex, { rotation, position }] of Object.entries(
          createPackingPuzzleSolution(identity),
        )) {
          for (let turn = 0; turn < rotation; turn += 1) {
            state = tapPackingPuzzlePiece(problem, state, Number(pieceIndex));
          }
          state = dropPackingPuzzlePiece(
            problem,
            state,
            Number(pieceIndex),
            position!,
          );
        }
        return !isPackingPuzzleSolved(problem, state);
      });

    expect(unsolved).toEqual([]);
  });

  test("どのレベルも500問あること", () => {
    const counts = pooledByDifficulty.map((pooled) => pooled.length);

    expect(counts).toEqual([500, 500, 500, 500, 500]);
  });

  test("今の生成器の版の問題集であること", () => {
    expect(problemPoolJson.generatorVersion).toBe(
      PACKING_PUZZLE_GENERATOR_VERSION,
    );
  });

  test("レベルが上がるほど枠が狭くならないこと", () => {
    const smallestFrames = pooledByDifficulty.map((pooled) =>
      Math.min(
        ...pooled.map(
          ({ problem }) => listPackingPuzzleOpenCells(problem.frame).length,
        ),
      ),
    );

    expect(smallestFrames).toEqual(
      smallestFrames.toSorted((left, right) => left - right),
    );
  });

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listPackingPuzzlePoolProblemIds);

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});

describe("toPackingPuzzlePooledProblem", () => {
  test("始めの向きを1文字ずつ読み、読みの量を問題集の値から渡すこと", () => {
    const { identity, workload } = toPackingPuzzlePooledProblem([
      "AAAB#/AABBB/CC##D/CCDDD",
      "3201",
      2,
      7,
    ]);

    expect(identity.conditions.initialRotations).toEqual([3, 2, 0, 1]);
    expect(workload).toEqual({
      pieceCount: 4,
      rotationCount: 6,
      lookaheadStepCount: 2,
      imaginedPlacementCount: 7,
    });
  });
});

describe("findPackingPuzzlePoolEntry", () => {
  const [entry] = listPackingPuzzlePoolEntries("5");
  const identity = toPackingPuzzlePoolIdentity(entry!);

  test("レベルを問わず、identity の問題を引くこと", () => {
    const found = findPackingPuzzlePoolEntry(identity);

    expect(found).toBe(entry);
  });

  test("始めの向きが違う問題は引かないこと", () => {
    const found = findPackingPuzzlePoolEntry({
      ...identity,
      conditions: {
        initialRotations: identity.conditions.initialRotations.with(0, 0),
      },
    });

    expect(found).toBeNull();
  });
});

describe("readPackingPuzzleGridFeatures", () => {
  test("枠の大きさと、外接する四角の長い辺がいちばん長いピースの長さを読むこと", () => {
    const features = readPackingPuzzleGridFeatures("AAAAB/#BBBB");

    expect(features).toEqual({
      rowCount: 2,
      columnCount: 5,
      innerClosedGroupCount: 0,
      longestPieceLength: 4,
      pieceCount: 2,
    });
  });

  test("調査の期待値のどの格子でも、枠の大きさ・内側の置けないまとまり・最長のピース・ピースの数が一致すること", () => {
    const features = featureReference.cases.map(({ rows }) =>
      readPackingPuzzleGridFeatures(rows.join("/")),
    );

    expect(features).toEqual(
      featureReference.cases.map(({ source: _, rows, ...expected }) => ({
        rowCount: rows.length,
        columnCount: rows[0]!.length,
        ...expected,
      })),
    );
  });

  const innerClosedCases = [
    ["縁に並ぶマス", "#AAAA/BBBB#", 0],
    ["縁から内側へつながるマス", "AA#AA/BB#CC/BBCCC", 0],
    ["縁のマスと角だけで触れる内側のマス", "#AAAA/B#CCA/BBCCD/BDDDD", 1],
    ["つながった内側のマス", "AAAAA/B##CC/BBBCC", 1],
    ["離れた内側のマス", "AAAAAA/B#CC#D/BBCCDD", 2],
  ] as const;

  test.each(innerClosedCases)(
    "%sを含む枠の、内側の置けないまとまりを $2 か所と数えること",
    (_, grid, expected) => {
      const features = readPackingPuzzleGridFeatures(grid);

      expect(features.innerClosedGroupCount).toBe(expected);
    },
  );
});

describe("findPackingPuzzlePoolProblemFeatures", () => {
  test("問題集に無い問題 ID には null を返すこと", () => {
    const features = findPackingPuzzlePoolProblemFeatures("1", "unknown");

    expect(features).toBeNull();
  });
});
