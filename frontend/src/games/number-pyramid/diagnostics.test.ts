import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createNumberPyramidDiagnosticSnapshot,
} from "@/games/number-pyramid/diagnostics";
import { listNumberPyramidPoolProblemIds } from "@/games/number-pyramid/problem/problem-pool";
import { selectNumberPyramidProblemById } from "@/games/number-pyramid/problem-selection";

const {
  parseNumberPyramidDiagnosticSnapshot,
  restoreNumberPyramidProblemFromDiagnosticSnapshot,
} = _private;

describe("NumberPyramidDiagnosticSnapshot", () => {
  const selected = selectNumberPyramidProblemById(
    "5",
    listNumberPyramidPoolProblemIds("5")[0]!,
  )!;
  const snapshot = createNumberPyramidDiagnosticSnapshot({
    difficulty: "5",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseNumberPyramidDiagnosticSnapshot(
      serializeInternalDiagnosticSnapshot(snapshot),
    );
    const restored = restoreNumberPyramidProblemFromDiagnosticSnapshot(parsed);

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
          conditions: { baseSize: 11, clueCount: 4 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () =>
      parseNumberPyramidDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid number-pyramid diagnostic snapshot");
  });
});
