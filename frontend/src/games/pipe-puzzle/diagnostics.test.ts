import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createPipePuzzleDiagnosticSnapshot,
} from "@/games/pipe-puzzle/diagnostics";
import { listPipePuzzlePoolProblemIds } from "@/games/pipe-puzzle/problem/problem-pool";
import { selectPipePuzzleProblemById } from "@/games/pipe-puzzle/problem-selection";

const {
  parsePipePuzzleDiagnosticSnapshot,
  restorePipePuzzleProblemFromDiagnosticSnapshot,
} = _private;

describe("PipePuzzleDiagnosticSnapshot", () => {
  const selected = selectPipePuzzleProblemById(
    "5",
    listPipePuzzlePoolProblemIds("5")[0]!,
  )!;
  const snapshot = createPipePuzzleDiagnosticSnapshot({
    difficulty: "5",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parsePipePuzzleDiagnosticSnapshot(
      serializeInternalDiagnosticSnapshot(snapshot),
    );
    const restored = restorePipePuzzleProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored).toEqual(selected);
  });

  const invalidCases = [
    ["形式の版が違う", { ...snapshot, formatVersion: 2 }],
    ["別のゲーム", { ...snapshot, game: "light-up" }],
    ["未定義の難易度", { ...snapshot, difficulty: "9" }],
    [
      "盤面の大きさが範囲の外",
      {
        ...snapshot,
        problemIdentity: {
          ...snapshot.problemIdentity,
          conditions: { difficulty: "5", columns: 11, rows: 8 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () => parsePipePuzzleDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid pipe-puzzle diagnostic snapshot");
  });
});
