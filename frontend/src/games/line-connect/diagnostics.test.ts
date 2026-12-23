import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createLineConnectDiagnosticSnapshot,
} from "@/games/line-connect/diagnostics";
import { LINE_CONNECT_GENERATOR_VERSION } from "@/games/line-connect/problem/problem";
import { selectLineConnectProblemForDifficulty } from "@/games/line-connect/problem-selection";

const {
  parseLineConnectDiagnosticSnapshot,
  restoreLineConnectProblemFromDiagnosticSnapshot,
} = _private;

describe("LineConnectDiagnosticSnapshot", () => {
  const selected = selectLineConnectProblemForDifficulty(
    "4",
    "diagnostic-seed",
  );
  const snapshot = createLineConnectDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const serialized = serializeInternalDiagnosticSnapshot(snapshot);

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseLineConnectDiagnosticSnapshot(serialized);
    const restored = restoreLineConnectProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  const missing = createLineConnectDiagnosticSnapshot({
    difficulty: "1",
    problemIdentity: {
      generatorVersion: LINE_CONNECT_GENERATOR_VERSION,
      seed: "line-connect-missing",
      conditions: {
        width: 5,
        height: 5,
        lineCount: 4,
        readingDepthLimit: 6,
        deepeningStepCount: 0,
      },
    },
    buildRevision: null,
  });

  test("問題集に無い identity は復元できないこと", () => {
    const restored = restoreLineConnectProblemFromDiagnosticSnapshot(missing);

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
          conditions: { width: 9, height: 9, lineCount: 9 },
        },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () => parseLineConnectDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid line-connect diagnostic snapshot");
  });
});
