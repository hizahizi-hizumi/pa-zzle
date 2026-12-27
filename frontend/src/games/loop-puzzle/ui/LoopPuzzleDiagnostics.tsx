import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { LoopPuzzleDiagnosticSnapshot } from "@/games/loop-puzzle/diagnostics";
import type {
  LoopPuzzleClueRemovalCheck,
  LoopPuzzleGenerationConditions,
} from "@/games/loop-puzzle/problem/problem";

type LoopPuzzleDiagnosticsProps = {
  snapshot: LoopPuzzleDiagnosticSnapshot;
  onClose: () => void;
};

const clueRemovalLabels = {
  "clue-and-dot": "数字とつながりで解ける",
  "clue-dot-and-loop": "数字とつながりと輪で解ける",
  corner: "角の定石までで解ける",
  loop: "角の定石と輪で解ける",
  "two-steps": "2手先までで解ける",
  "four-steps": "4手先までで解ける",
} as const satisfies Record<LoopPuzzleClueRemovalCheck, string>;

function toPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}

function formatGenerationConditions({
  columns,
  rows,
  enclosedRatio,
  clueRemovalCheck,
  clueRatio,
}: LoopPuzzleGenerationConditions): string {
  return [
    `${rows}行×${columns}列`,
    `囲む目安 ${toPercent(enclosedRatio)}`,
    `数字を外す条件 ${clueRemovalLabels[clueRemovalCheck]}`,
    `数字を残す目安 ${toPercent(clueRatio)}`,
  ].join(" / ");
}

export function LoopPuzzleDiagnostics({
  snapshot,
  onClose,
}: LoopPuzzleDiagnosticsProps) {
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
