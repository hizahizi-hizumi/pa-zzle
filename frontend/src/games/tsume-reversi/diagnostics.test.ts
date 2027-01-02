import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createTsumeReversiDiagnosticSnapshot,
} from "@/games/tsume-reversi/diagnostics";
import { listTsumeReversiPoolProblemIds } from "@/games/tsume-reversi/problem/problem-pool";
import { selectTsumeReversiProblemById } from "@/games/tsume-reversi/problem-selection";

const {
  parseTsumeReversiDiagnosticSnapshot,
  restoreTsumeReversiProblemFromDiagnosticSnapshot,
} = _private;

describe("TsumeReversiDiagnosticSnapshot", () => {
  const selected = selectTsumeReversiProblemById(
    "5",
    listTsumeReversiPoolProblemIds("5")[0]!,
  )!;
  const snapshot = createTsumeReversiDiagnosticSnapshot({
    difficulty: "5",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseTsumeReversiDiagnosticSnapshot(
      serializeInternalDiagnosticSnapshot(snapshot),
    );
    const restored = restoreTsumeReversiProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored).toEqual(selected);
  });

  const invalidCases = [
    ["形式の版が違う", { ...snapshot, formatVersion: 2 }],
    ["別のゲーム", { ...snapshot, game: "light-up" }],
    ["未定義の難易度", { ...snapshot, difficulty: "9" }],
    [
      "空きの数が負",
      {
        ...snapshot,
        problemIdentity: {
          ...snapshot.problemIdentity,
          conditions: { emptyCount: -1 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () =>
      parseTsumeReversiDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid tsume-reversi diagnostic snapshot");
  });
});
