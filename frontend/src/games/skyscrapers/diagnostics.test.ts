import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createSkyscrapersDiagnosticSnapshot,
} from "@/games/skyscrapers/diagnostics";
import { selectSkyscrapersProblemForDifficulty } from "@/games/skyscrapers/problem-selection";

const {
  parseSkyscrapersDiagnosticSnapshot,
  restoreSkyscrapersProblemFromDiagnosticSnapshot,
} = _private;

describe("SkyscrapersDiagnosticSnapshot", () => {
  const selected = selectSkyscrapersProblemForDifficulty("4", "diagnostic");
  const snapshot = createSkyscrapersDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseSkyscrapersDiagnosticSnapshot(
      serializeInternalDiagnosticSnapshot(snapshot),
    );
    const restored = restoreSkyscrapersProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  test("問題集に無い identity は復元できないこと", () => {
    const restored = restoreSkyscrapersProblemFromDiagnosticSnapshot({
      ...snapshot,
      problemIdentity: { ...snapshot.problemIdentity, seed: "missing" },
    });

    expect(restored).toBeNull();
  });

  const invalidCases = [
    ["形式の版が違う", { ...snapshot, formatVersion: 2 }],
    ["別のゲーム", { ...snapshot, game: "takuzu" }],
    ["未定義の難易度", { ...snapshot, difficulty: "9" }],
    [
      "盤面の大きさが範囲の外",
      {
        ...snapshot,
        problemIdentity: {
          ...snapshot.problemIdentity,
          conditions: { ...snapshot.problemIdentity.conditions, size: 8 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () => parseSkyscrapersDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid skyscrapers diagnostic snapshot");
  });
});
