import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createRopeUntangleDiagnosticSnapshot,
} from "@/games/rope-untangle/diagnostics";
import { listRopeUntanglePoolProblemIds } from "@/games/rope-untangle/problem/problem-pool";
import { selectRopeUntangleProblemById } from "@/games/rope-untangle/problem-selection";

const {
  parseRopeUntangleDiagnosticSnapshot,
  restoreRopeUntangleProblemFromDiagnosticSnapshot,
} = _private;

describe("RopeUntangleDiagnosticSnapshot", () => {
  const selected = selectRopeUntangleProblemById(
    "5",
    listRopeUntanglePoolProblemIds("5")[0]!,
  )!;
  const snapshot = createRopeUntangleDiagnosticSnapshot({
    difficulty: "5",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseRopeUntangleDiagnosticSnapshot(
      serializeInternalDiagnosticSnapshot(snapshot),
    );
    const restored = restoreRopeUntangleProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored).toEqual(selected);
  });

  const invalidCases = [
    ["形式の版が違う", { ...snapshot, formatVersion: 2 }],
    ["別のゲーム", { ...snapshot, game: "light-up" }],
    ["未定義の難易度", { ...snapshot, difficulty: "9" }],
    [
      "穴の数が無い",
      {
        ...snapshot,
        problemIdentity: {
          ...snapshot.problemIdentity,
          conditions: { ropeCount: 7, pinnedEndCount: 2 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () =>
      parseRopeUntangleDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid rope-untangle diagnostic snapshot");
  });
});
