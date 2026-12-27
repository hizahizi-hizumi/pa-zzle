import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createTentsDiagnosticSnapshot,
} from "@/games/tents/diagnostics";
import { TENTS_GENERATOR_VERSION } from "@/games/tents/problem/problem";
import { selectTentsProblemForDifficulty } from "@/games/tents/problem-selection";

const {
  parseTentsDiagnosticSnapshot,
  restoreTentsProblemFromDiagnosticSnapshot,
} = _private;

describe("TentsDiagnosticSnapshot", () => {
  const selected = selectTentsProblemForDifficulty("4", "diagnostic-seed");
  const snapshot = createTentsDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const serialized = serializeInternalDiagnosticSnapshot(snapshot);

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseTentsDiagnosticSnapshot(serialized);
    const restored = restoreTentsProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  const missing = createTentsDiagnosticSnapshot({
    difficulty: "1",
    problemIdentity: {
      generatorVersion: TENTS_GENERATOR_VERSION,
      seed: "tents-missing",
      conditions: { size: 7, treeCount: 9, treePlacement: "random" },
    },
    buildRevision: null,
  });

  test("問題集に無い identity は復元できないこと", () => {
    const restored = restoreTentsProblemFromDiagnosticSnapshot(missing);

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
          conditions: { ...snapshot.problemIdentity.conditions, size: 11 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () => parseTentsDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid tents diagnostic snapshot");
  });
});
