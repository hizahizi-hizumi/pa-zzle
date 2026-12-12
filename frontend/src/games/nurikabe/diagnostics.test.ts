import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createNurikabeDiagnosticSnapshot,
} from "@/games/nurikabe/diagnostics";
import { selectNurikabeProblemForDifficulty } from "@/games/nurikabe/problem-selection";

const {
  parseNurikabeDiagnosticSnapshot,
  restoreNurikabeProblemFromDiagnosticSnapshot,
} = _private;

describe("NurikabeDiagnosticSnapshot", () => {
  const selected = selectNurikabeProblemForDifficulty("4", "diagnostic-seed");
  const snapshot = createNurikabeDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const missing = createNurikabeDiagnosticSnapshot({
    difficulty: "1",
    problemIdentity: { ...selected.identity, seed: "nk-polishkeep-999999" },
    buildRevision: null,
  });
  const invalidCases = [
    ["形式の版が違う", { ...snapshot, formatVersion: 2 }],
    ["別のゲーム", { ...snapshot, game: "takuzu" }],
    ["未定義の難易度", { ...snapshot, difficulty: "9" }],
    [
      "盤の幅が無い",
      {
        ...snapshot,
        problemIdentity: {
          ...snapshot.problemIdentity,
          conditions: { height: 10 },
        },
      },
    ],
  ] as const;

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const serialized = serializeInternalDiagnosticSnapshot(snapshot);
    const parsed = parseNurikabeDiagnosticSnapshot(serialized);
    const restored = restoreNurikabeProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  test("問題集に無い identity は復元できないこと", () => {
    const restored = restoreNurikabeProblemFromDiagnosticSnapshot(missing);

    expect(restored).toBeNull();
  });

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    function act() {
      return parseNurikabeDiagnosticSnapshot(JSON.stringify(value));
    }

    expect(act).toThrow("Invalid nurikabe diagnostic snapshot");
  });
});
