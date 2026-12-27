import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { SkyscrapersDiagnosticSnapshot } from "@/games/skyscrapers/diagnostics";
import type { SkyscrapersGenerationConditions } from "@/games/skyscrapers/problem/problem";

type SkyscrapersDiagnosticsProps = {
  snapshot: SkyscrapersDiagnosticSnapshot;
  onClose: () => void;
};

const percent = 100;

function formatGenerationConditions({
  size,
  readingWeightLimit,
  crossCheckRounds,
  clueKeepRatio,
}: SkyscrapersGenerationConditions): string {
  return [
    `${size}×${size}`,
    `1本の並び ${readingWeightLimit}通りまで`,
    `突き合わせ ${crossCheckRounds === 0 ? "なし" : "あり"}`,
    `数字を残す目安 ${Math.round(clueKeepRatio * percent)}%`,
  ].join(" / ");
}

export function SkyscrapersDiagnostics({
  snapshot,
  onClose,
}: SkyscrapersDiagnosticsProps) {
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
