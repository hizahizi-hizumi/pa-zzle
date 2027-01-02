import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { TsumeReversiDiagnosticSnapshot } from "@/games/tsume-reversi/diagnostics";

type TsumeReversiDiagnosticsProps = {
  snapshot: TsumeReversiDiagnosticSnapshot;
  onClose: () => void;
};

export function TsumeReversiDiagnostics({
  snapshot,
  onClose,
}: TsumeReversiDiagnosticsProps) {
  const { emptyCount } = snapshot.problemIdentity.conditions;

  return (
    <InternalDiagnosticsDialog
      difficultyLabel={getDifficultyLabel(snapshot.difficulty)}
      seed={snapshot.problemIdentity.seed}
      generatorVersion={snapshot.problemIdentity.generatorVersion}
      generationConditions={`空いているマス ${emptyCount}`}
      buildRevision={snapshot.buildRevision}
      serializedSnapshot={serializeInternalDiagnosticSnapshot(snapshot)}
      onClose={onClose}
    />
  );
}
