import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { LightsOffDiagnosticSnapshot } from "@/games/lights-off/diagnostics";

type LightsOffDiagnosticsProps = {
  snapshot: LightsOffDiagnosticSnapshot;
  onClose: () => void;
};

export function LightsOffDiagnostics({
  snapshot,
  onClose,
}: LightsOffDiagnosticsProps) {
  const { size, holeCount, pressCount } = snapshot.problemIdentity.conditions;

  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={snapshot.problemIdentity.seed}
      generatorVersion={snapshot.problemIdentity.generatorVersion}
      generationConditions={`盤面 ${size}×${size} / 穴 ${holeCount} / 押すマス ${pressCount}`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
