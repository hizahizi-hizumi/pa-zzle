import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createFleetPuzzleDiagnosticSnapshot,
} from "@/games/fleet-puzzle/diagnostics";
import { FLEET_PUZZLE_GENERATOR_VERSION } from "@/games/fleet-puzzle/problem/problem";
import { selectFleetPuzzleProblemForDifficulty } from "@/games/fleet-puzzle/problem-selection";

const {
  parseFleetPuzzleDiagnosticSnapshot,
  restoreFleetPuzzleProblemFromDiagnosticSnapshot,
} = _private;

describe("FleetPuzzleDiagnosticSnapshot", () => {
  const selected = selectFleetPuzzleProblemForDifficulty(
    "4",
    "diagnostic-seed",
  );
  const snapshot = createFleetPuzzleDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const serialized = serializeInternalDiagnosticSnapshot(snapshot);

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseFleetPuzzleDiagnosticSnapshot(serialized);
    const restored = restoreFleetPuzzleProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  const missing = createFleetPuzzleDiagnosticSnapshot({
    difficulty: "1",
    problemIdentity: {
      generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
      seed: "fleet-puzzle-missing",
      conditions: {
        size: 6,
        fleet: "322111",
        revealPolicy: "any",
        hardestTier: "placement",
      },
    },
    buildRevision: null,
  });

  test("問題集に無い identity は復元できないこと", () => {
    const restored = restoreFleetPuzzleProblemFromDiagnosticSnapshot(missing);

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
      return parseFleetPuzzleDiagnosticSnapshot(JSON.stringify(value));
    }

    expect(act).toThrow("Invalid fleet-puzzle diagnostic snapshot");
  });
});
