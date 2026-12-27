import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import {
  _private,
  createKotobaAteDiagnosticSnapshot,
} from "@/games/kotoba-ate/diagnostics";
import { listKotobaAtePoolProblemIds } from "@/games/kotoba-ate/problem/problem-pool";
import { selectKotobaAteProblemById } from "@/games/kotoba-ate/problem-selection";

const {
  parseKotobaAteDiagnosticSnapshot,
  restoreKotobaAteProblemFromDiagnosticSnapshot,
} = _private;

describe("KotobaAteDiagnosticSnapshot", () => {
  const pooled = selectKotobaAteProblemById(
    "3",
    listKotobaAtePoolProblemIds("3")[0]!,
  )!;
  const snapshot = createKotobaAteDiagnosticSnapshot({
    difficulty: "3",
    problemIdentity: pooled.identity,
    buildRevision: "abcdef1234567890",
  });

  test("コピー形式を復元して同じ問題を再現できること", () => {
    const serialized = serializeInternalDiagnosticSnapshot(snapshot);
    const parsed = parseKotobaAteDiagnosticSnapshot(serialized);
    const restored = restoreKotobaAteProblemFromDiagnosticSnapshot(parsed);

    expect(parsed).toEqual(snapshot);
    expect(restored).toEqual(pooled);
  });

  test("診断形式ではない JSON を拒否すること", () => {
    const act = () =>
      parseKotobaAteDiagnosticSnapshot(
        JSON.stringify({ formatVersion: 2, game: "kotoba-ate" }),
      );

    expect(act).toThrow("Invalid kotoba-ate diagnostic snapshot");
  });
});
