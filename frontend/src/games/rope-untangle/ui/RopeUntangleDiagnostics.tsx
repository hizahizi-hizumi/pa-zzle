import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { RopeUntangleDiagnosticSnapshot } from "@/games/rope-untangle/diagnostics";

type RopeUntangleDiagnosticsProps = {
  snapshot: RopeUntangleDiagnosticSnapshot;
  onClose: () => void;
};

export function RopeUntangleDiagnostics({
  snapshot,
  onClose,
}: RopeUntangleDiagnosticsProps) {
  const { holeCount, ropeCount, pinnedEndCount } =
    snapshot.problemIdentity.conditions;

  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={snapshot.problemIdentity.seed}
      generatorVersion={snapshot.problemIdentity.generatorVersion}
      generationConditions={`穴 ${holeCount} / ロープ ${ropeCount} / 動かせない端 ${pinnedEndCount}`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
