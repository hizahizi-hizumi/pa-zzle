import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createWadoKaichinDiagnosticSnapshot,
} from "@/games/wado-kaichin/diagnostics";
import { createWadoKaichinProblemIdentity } from "@/games/wado-kaichin/problem/problem";
import { selectWadoKaichinProblemForDifficulty } from "@/games/wado-kaichin/problem-selection";

const {
  parseWadoKaichinDiagnosticSnapshot,
  restoreWadoKaichinProblemFromDiagnosticSnapshot,
} = _private;

describe("WadoKaichinDiagnosticSnapshot", () => {
  const selected = selectWadoKaichinProblemForDifficulty(
    "4",
    "diagnostic-seed",
  );
  const snapshot = createWadoKaichinDiagnosticSnapshot({
    difficulty: "4",
    problemIdentity: selected.identity,
    buildRevision: "abcdef1234567890",
  });
  const missing = createWadoKaichinDiagnosticSnapshot({
    difficulty: "1",
    problemIdentity: createWadoKaichinProblemIdentity({
      surroundings: { left: "一", top: "二", right: "三", bottom: "四" },
    }),
    buildRevision: null,
  });

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const parsed = parseWadoKaichinDiagnosticSnapshot(
      serializeInternalDiagnosticSnapshot(snapshot),
    );
    const restored = restoreWadoKaichinProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored?.problem).toEqual(selected.problem);
  });

  test("問題集に無い identity は復元できないこと", () => {
    const restored = restoreWadoKaichinProblemFromDiagnosticSnapshot(missing);

    expect(restored).toBeNull();
  });

  const invalidCases = [
    ["別のゲーム", { ...snapshot, game: "takuzu" }],
    ["未定義の難易度", { ...snapshot, difficulty: "9" }],
    [
      "まわりの漢字を読めない",
      {
        ...snapshot,
        problemIdentity: { ...snapshot.problemIdentity, seed: "決限住" },
      },
    ],
  ] as const;

  test.each(invalidCases)("%s JSON を拒否すること", (_, value) => {
    const act = () => parseWadoKaichinDiagnosticSnapshot(JSON.stringify(value));

    expect(act).toThrow("Invalid wado-kaichin diagnostic snapshot");
  });
});
