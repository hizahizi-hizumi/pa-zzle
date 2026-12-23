import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createLoopPuzzleDiagnosticSnapshot,
} from "@/games/loop-puzzle/diagnostics";
import { LOOP_PUZZLE_GENERATOR_VERSION } from "@/games/loop-puzzle/problem/problem";
import { selectLoopPuzzleProblemForDifficulty } from "@/games/loop-puzzle/problem-selection";

const {
  parseLoopPuzzleDiagnosticSnapshot,
  restoreLoopPuzzleProblemFromDiagnosticSnapshot,
} = _private;

describe("LoopPuzzleDiagnosticSnapshot", () => {
  const selected = selectLoopPuzzleProblemForDifficulty("4", "diagnostic-seed");
  const snapshot = createLoopPuzzleDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const serialized = serializeInternalDiagnosticSnapshot(snapshot);

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseLoopPuzzleDiagnosticSnapshot(serialized);
    const restored = restoreLoopPuzzleProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  const missing = createLoopPuzzleDiagnosticSnapshot({
    difficulty: "1",
    problemIdentity: {
      generatorVersion: LOOP_PUZZLE_GENERATOR_VERSION,
      seed: "loop-puzzle-missing",
      conditions: {
        columns: 5,
        rows: 6,
        enclosedRatio: 0.45,
        clueRemovalCheck: "clue-and-dot",
        clueRatio: 0.45,
      },
    },
    buildRevision: null,
  });

  test("問題集に無い identity は復元できないこと", () => {
    const restored = restoreLoopPuzzleProblemFromDiagnosticSnapshot(missing);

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
          conditions: { columns: 9 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    function act() {
      return parseLoopPuzzleDiagnosticSnapshot(JSON.stringify(value));
    }

    expect(act).toThrow("Invalid loop-puzzle diagnostic snapshot");
  });
});
