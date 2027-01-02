import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createPegSolitaireDiagnosticSnapshot,
} from "@/games/peg-solitaire/diagnostics";
import { listPegSolitairePoolProblemIds } from "@/games/peg-solitaire/problem/problem-pool";
import { selectPegSolitaireProblemById } from "@/games/peg-solitaire/problem-selection";

const {
  parsePegSolitaireDiagnosticSnapshot,
  restorePegSolitaireProblemFromDiagnosticSnapshot,
} = _private;

describe("PegSolitaireDiagnosticSnapshot", () => {
  const selected = selectPegSolitaireProblemById(
    "5",
    listPegSolitairePoolProblemIds("5")[0]!,
  )!;
  const snapshot = createPegSolitaireDiagnosticSnapshot({
    difficulty: "5",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parsePegSolitaireDiagnosticSnapshot(
      serializeInternalDiagnosticSnapshot(snapshot),
    );
    const restored = restorePegSolitaireProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored).toEqual(selected);
  });

  const invalidCases = [
    ["形式の版が違う", { ...snapshot, formatVersion: 2 }],
    ["別のゲーム", { ...snapshot, game: "water-sort" }],
    ["未定義の難易度", { ...snapshot, difficulty: "9" }],
    [
      "ペグの数が0",
      {
        ...snapshot,
        problemIdentity: {
          ...snapshot.problemIdentity,
          conditions: { pegCount: 0 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () =>
      parsePegSolitaireDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid peg-solitaire diagnostic snapshot");
  });
});
