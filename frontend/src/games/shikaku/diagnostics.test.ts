import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createShikakuDiagnosticSnapshot,
} from "@/games/shikaku/diagnostics";
import { SHIKAKU_GENERATOR_VERSION } from "@/games/shikaku/problem/problem";
import { selectShikakuProblemForDifficulty } from "@/games/shikaku/problem-selection";

const {
  parseShikakuDiagnosticSnapshot,
  restoreShikakuProblemFromDiagnosticSnapshot,
} = _private;

describe("ShikakuDiagnosticSnapshot", () => {
  const selected = selectShikakuProblemForDifficulty("4", "diagnostic-seed");
  const snapshot = createShikakuDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const serialized = serializeInternalDiagnosticSnapshot(snapshot);

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseShikakuDiagnosticSnapshot(serialized);
    const restored = restoreShikakuProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  const missing = createShikakuDiagnosticSnapshot({
    difficulty: "1",
    problemIdentity: {
      generatorVersion: SHIKAKU_GENERATOR_VERSION,
      seed: "missing",
      conditions: { rows: 7, columns: 7, areaProfile: "medium" },
    },
    buildRevision: null,
  });

  test("問題集に無い identity は復元できないこと", () => {
    const restored = restoreShikakuProblemFromDiagnosticSnapshot(missing);

    expect(restored).toBeNull();
  });

  const invalidCases = [
    ["形式の版が違う", { ...snapshot, formatVersion: 2 }],
    ["別のゲーム", { ...snapshot, game: "takuzu" }],
    ["未定義の難易度", { ...snapshot, difficulty: "9" }],
    [
      "盤面の行数が範囲の外",
      {
        ...snapshot,
        problemIdentity: {
          ...snapshot.problemIdentity,
          conditions: { ...snapshot.problemIdentity.conditions, rows: 13 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () => parseShikakuDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid shikaku diagnostic snapshot");
  });
});
