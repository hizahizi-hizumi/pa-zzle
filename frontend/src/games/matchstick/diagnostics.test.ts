import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createMatchstickDiagnosticSnapshot,
} from "@/games/matchstick/diagnostics";
import { listMatchstickPoolProblemIds } from "@/games/matchstick/problem/problem-pool";
import { selectMatchstickProblemById } from "@/games/matchstick/problem-selection";

const {
  parseMatchstickDiagnosticSnapshot,
  restoreMatchstickProblemFromDiagnosticSnapshot,
} = _private;

describe("MatchstickDiagnosticSnapshot", () => {
  const selected = selectMatchstickProblemById(
    "5",
    listMatchstickPoolProblemIds("5")[0]!,
  )!;
  const snapshot = createMatchstickDiagnosticSnapshot({
    difficulty: "5",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseMatchstickDiagnosticSnapshot(
      serializeInternalDiagnosticSnapshot(snapshot),
    );
    const restored = restoreMatchstickProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored).toEqual(selected);
  });

  const invalidCases = [
    ["形式の版が違う", { ...snapshot, formatVersion: 2 }],
    ["別のゲーム", { ...snapshot, game: "light-up" }],
    ["未定義の難易度", { ...snapshot, difficulty: "9" }],
    [
      "動かす本数が範囲の外",
      {
        ...snapshot,
        problemIdentity: {
          ...snapshot.problemIdentity,
          conditions: { moveLimit: 9 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () => parseMatchstickDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid matchstick diagnostic snapshot");
  });
});
