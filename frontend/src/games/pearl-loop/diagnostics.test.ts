import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createPearlLoopDiagnosticSnapshot,
} from "@/games/pearl-loop/diagnostics";
import { PEARL_LOOP_GENERATOR_VERSION } from "@/games/pearl-loop/problem/problem";
import { selectPearlLoopProblemForDifficulty } from "@/games/pearl-loop/problem-selection";

const {
  parsePearlLoopDiagnosticSnapshot,
  restorePearlLoopProblemFromDiagnosticSnapshot,
} = _private;

describe("PearlLoopDiagnosticSnapshot", () => {
  const selected = selectPearlLoopProblemForDifficulty("4", "diagnostic-seed");
  const snapshot = createPearlLoopDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const serialized = serializeInternalDiagnosticSnapshot(snapshot);

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parsePearlLoopDiagnosticSnapshot(serialized);
    const restored = restorePearlLoopProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  const missing = createPearlLoopDiagnosticSnapshot({
    difficulty: "1",
    problemIdentity: {
      generatorVersion: PEARL_LOOP_GENERATOR_VERSION,
      seed: "pearl-loop-missing",
      conditions: { columns: 6, rows: 6 },
    },
    buildRevision: null,
  });

  test("問題集に無い identity は復元できないこと", () => {
    const restored = restorePearlLoopProblemFromDiagnosticSnapshot(missing);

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
          conditions: { columns: 9, rows: 9 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    function act() {
      return parsePearlLoopDiagnosticSnapshot(JSON.stringify(value));
    }

    expect(act).toThrow("Invalid pearl-loop diagnostic snapshot");
  });
});
