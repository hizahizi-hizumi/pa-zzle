import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { NumberSnakeDiagnosticSnapshot } from "@/games/number-snake/diagnostics";
import type { NumberSnakeGenerationConditions } from "@/games/number-snake/problem/problem";

type NumberSnakeDiagnosticsProps = {
  snapshot: NumberSnakeDiagnosticSnapshot;
  onClose: () => void;
};

const percent = 100;

function formatGenerationConditions({
  size,
  keepRatio,
  hiddenRunLimit,
}: NumberSnakeGenerationConditions): string {
  return [
    `${size}×${size}`,
    `残す割合の下限 ${Math.round(keepRatio * percent)}%`,
    `続けて隠す上限 ${hiddenRunLimit === null ? "なし" : `${hiddenRunLimit}個`}`,
  ].join(" / ");
}

export function NumberSnakeDiagnostics({
  snapshot,
  onClose,
}: NumberSnakeDiagnosticsProps) {
  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={snapshot.problemIdentity.seed}
      generatorVersion={snapshot.problemIdentity.generatorVersion}
      generationConditions={formatGenerationConditions(
        snapshot.problemIdentity.conditions,
      )}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
