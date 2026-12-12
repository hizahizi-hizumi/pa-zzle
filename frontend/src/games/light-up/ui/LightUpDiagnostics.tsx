import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { LightUpDiagnosticSnapshot } from "@/games/light-up/diagnostics";
import type {
  LightUpClueRemovalCheck,
  LightUpGenerationConditions,
} from "@/games/light-up/problem/problem";

type LightUpDiagnosticsProps = {
  snapshot: LightUpDiagnosticSnapshot;
  onClose: () => void;
};

const clueRemovalLabels = {
  reading: "読むモデルで解ける",
  "single-lookahead": "1手先までで解ける",
  uniqueness: "一意のみ",
} as const satisfies Record<LightUpClueRemovalCheck, string>;

const percent = 100;

function formatGenerationConditions({
  size,
  blackDensity,
  pointSymmetric,
  clueRemovalCheck,
  clueKeepRatio,
}: LightUpGenerationConditions): string {
  return [
    `${size}×${size}`,
    `黒 ${Math.round(blackDensity * percent)}%${pointSymmetric ? " 点対称" : ""}`,
    `数字を外す条件 ${clueRemovalLabels[clueRemovalCheck]}`,
    `数字を残す目安 ${Math.round(clueKeepRatio * percent)}%`,
  ].join(" / ");
}

export function LightUpDiagnostics({
  snapshot,
  onClose,
}: LightUpDiagnosticsProps) {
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
