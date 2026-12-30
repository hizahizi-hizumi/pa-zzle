import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createLightsOffDiagnosticSnapshot,
} from "@/games/lights-off/diagnostics";
import { listLightsOffPoolProblemIds } from "@/games/lights-off/problem/problem-pool";
import { selectLightsOffProblemById } from "@/games/lights-off/problem-selection";

const {
  parseLightsOffDiagnosticSnapshot,
  restoreLightsOffProblemFromDiagnosticSnapshot,
} = _private;

describe("LightsOffDiagnosticSnapshot", () => {
  const selected = selectLightsOffProblemById(
    "5",
    listLightsOffPoolProblemIds("5")[0]!,
  )!;
  const snapshot = createLightsOffDiagnosticSnapshot({
    difficulty: "5",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseLightsOffDiagnosticSnapshot(
      serializeInternalDiagnosticSnapshot(snapshot),
    );
    const restored = restoreLightsOffProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored).toEqual(selected);
  });

  const invalidCases = [
    ["形式の版が違う", { ...snapshot, formatVersion: 2 }],
    ["別のゲーム", { ...snapshot, game: "light-up" }],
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
    const act = () => parseLightsOffDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid lights-off diagnostic snapshot");
  });
});
