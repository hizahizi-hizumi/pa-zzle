import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { MatchstickDiagnosticSnapshot } from "@/games/matchstick/diagnostics";

type MatchstickDiagnosticsProps = {
  snapshot: MatchstickDiagnosticSnapshot;
  onClose: () => void;
};

export function MatchstickDiagnostics({
  snapshot,
  onClose,
}: MatchstickDiagnosticsProps) {
  const { moveLimit } = snapshot.problemIdentity.conditions;

  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={snapshot.problemIdentity.seed}
      generatorVersion={snapshot.problemIdentity.generatorVersion}
      generationConditions={`動かす棒 ${moveLimit}本`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
