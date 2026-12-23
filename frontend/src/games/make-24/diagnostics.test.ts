import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createMake24DiagnosticSnapshot,
} from "@/games/make-24/diagnostics";
import { createMake24ProblemIdentity } from "@/games/make-24/problem/problem";
import { selectMake24ProblemForDifficulty } from "@/games/make-24/problem-selection";

const {
  parseMake24DiagnosticSnapshot,
  restoreMake24ProblemFromDiagnosticSnapshot,
} = _private;

describe("Make24DiagnosticSnapshot", () => {
  const selected = selectMake24ProblemForDifficulty("4", "diagnostic-seed");
  const snapshot = createMake24DiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const missing = createMake24DiagnosticSnapshot({
    difficulty: "1",
    problemIdentity: createMake24ProblemIdentity({ numbers: [1, 1, 1, 1] }),
    buildRevision: null,
  });

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseMake24DiagnosticSnapshot(
      serializeInternalDiagnosticSnapshot(snapshot),
    );
    const restored = restoreMake24ProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  test("問題集に無い identity は復元できないこと", () => {
    const restored = restoreMake24ProblemFromDiagnosticSnapshot(missing);

    expect(restored).toBeNull();
  });

  const invalidCases = [
    ["別のゲーム", { ...snapshot, game: "takuzu" }],
    ["未定義の難易度", { ...snapshot, difficulty: "9" }],
    [
      "数の組を読めない",
      {
        ...snapshot,
        problemIdentity: { ...snapshot.problemIdentity, seed: "1.2.3" },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () => parseMake24DiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid make-24 diagnostic snapshot");
  });
});
