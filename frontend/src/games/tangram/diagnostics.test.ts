import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createTangramDiagnosticSnapshot,
} from "@/games/tangram/diagnostics";
import {
  listTangramPoolEntries,
  toTangramPooledProblem,
} from "@/games/tangram/problem/problem-pool";

const {
  parseTangramDiagnosticSnapshot,
  restoreTangramProblemFromDiagnosticSnapshot,
} = _private;

describe("TangramDiagnosticSnapshot", () => {
  const selected = toTangramPooledProblem(listTangramPoolEntries("4")[0]!);
  const snapshot = createTangramDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const serialized = serializeInternalDiagnosticSnapshot(snapshot);

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseTangramDiagnosticSnapshot(serialized);
    const restored = restoreTangramProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  const invalidCases = [
    ["形式の版が違う", { ...snapshot, formatVersion: 2 }],
    ["別のゲーム", { ...snapshot, game: "takuzu" }],
    ["未定義の難易度", { ...snapshot, difficulty: "9" }],
    [
      "問題として成り立たない輪郭",
      {
        ...snapshot,
        problemIdentity: { ...snapshot.problemIdentity, seed: "0,0" },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () => parseTangramDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid tangram diagnostic snapshot");
  });
});
