import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createLightUpDiagnosticSnapshot,
} from "@/games/light-up/diagnostics";
import { LIGHT_UP_GENERATOR_VERSION } from "@/games/light-up/problem/problem";
import { selectLightUpProblemForDifficulty } from "@/games/light-up/problem-selection";

const {
  parseLightUpDiagnosticSnapshot,
  restoreLightUpProblemFromDiagnosticSnapshot,
} = _private;

describe("LightUpDiagnosticSnapshot", () => {
  const selected = selectLightUpProblemForDifficulty("4", "diagnostic-seed");
  const snapshot = createLightUpDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const serialized = serializeInternalDiagnosticSnapshot(snapshot);

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseLightUpDiagnosticSnapshot(serialized);
    const restored = restoreLightUpProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  const missing = createLightUpDiagnosticSnapshot({
    difficulty: "1",
    problemIdentity: {
      generatorVersion: LIGHT_UP_GENERATOR_VERSION,
      seed: "light-up-missing",
      conditions: {
        size: 6,
        blackDensity: 0.2,
        pointSymmetric: true,
        clueRemovalCheck: "uniqueness",
        clueKeepRatio: 0.6,
      },
    },
    buildRevision: null,
  });

  test("問題集に無い identity は復元できないこと", () => {
    const restored = restoreLightUpProblemFromDiagnosticSnapshot(missing);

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
          conditions: { size: 11 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    function act() {
      return parseLightUpDiagnosticSnapshot(JSON.stringify(value));
    }

    expect(act).toThrow("Invalid light-up diagnostic snapshot");
  });
});
