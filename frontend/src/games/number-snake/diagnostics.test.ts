import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createNumberSnakeDiagnosticSnapshot,
} from "@/games/number-snake/diagnostics";
import { NUMBER_SNAKE_GENERATOR_VERSION } from "@/games/number-snake/problem/problem";
import { selectNumberSnakeProblemForDifficulty } from "@/games/number-snake/problem-selection";

const {
  parseNumberSnakeDiagnosticSnapshot,
  restoreNumberSnakeProblemFromDiagnosticSnapshot,
} = _private;

describe("NumberSnakeDiagnosticSnapshot", () => {
  const selected = selectNumberSnakeProblemForDifficulty(
    "4",
    "diagnostic-seed",
  );
  const snapshot = createNumberSnakeDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const serialized = serializeInternalDiagnosticSnapshot(snapshot);

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseNumberSnakeDiagnosticSnapshot(serialized);
    const restored = restoreNumberSnakeProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  const missing = createNumberSnakeDiagnosticSnapshot({
    difficulty: "1",
    problemIdentity: {
      generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
      seed: "number-snake-missing",
      conditions: { size: 5, keepRatio: 0.6, hiddenRunLimit: 2 },
    },
    buildRevision: null,
  });

  test("問題集に無い identity は復元できないこと", () => {
    const restored = restoreNumberSnakeProblemFromDiagnosticSnapshot(missing);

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
          conditions: { size: 9 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    function act() {
      return parseNumberSnakeDiagnosticSnapshot(JSON.stringify(value));
    }

    expect(act).toThrow("Invalid number-snake diagnostic snapshot");
  });
});
