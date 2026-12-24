import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createPackingPuzzleDiagnosticSnapshot,
} from "@/games/packing-puzzle/diagnostics";
import { selectPackingPuzzleProblemForDifficulty } from "@/games/packing-puzzle/problem-selection";

const {
  parsePackingPuzzleDiagnosticSnapshot,
  restorePackingPuzzleProblemFromDiagnosticSnapshot,
} = _private;

describe("PackingPuzzleDiagnosticSnapshot", () => {
  const selected = selectPackingPuzzleProblemForDifficulty("4", "diagnostic");
  const snapshot = createPackingPuzzleDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const serialized = serializeInternalDiagnosticSnapshot(snapshot);

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parsePackingPuzzleDiagnosticSnapshot(serialized);
    const restored = restorePackingPuzzleProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  const invalidCases = [
    ["形式の版が違う", { ...snapshot, formatVersion: 2 }],
    ["別のゲーム", { ...snapshot, game: "takuzu" }],
    ["未定義の難易度", { ...snapshot, difficulty: "9" }],
    [
      "問題として成り立たない格子",
      {
        ...snapshot,
        problemIdentity: { ...snapshot.problemIdentity, seed: "AAA" },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () =>
      parsePackingPuzzleDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid packing-puzzle diagnostic snapshot");
  });
});
