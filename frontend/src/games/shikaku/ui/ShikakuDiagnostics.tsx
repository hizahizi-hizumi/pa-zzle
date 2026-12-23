import { InternalDiagnosticsDialog } from "@/components/InternalDiagnosticsDialog";
import { serializeInternalDiagnosticSnapshot } from "@/games/diagnostics";
import { getDifficultyLabel } from "@/games/difficulty";
import type { ShikakuDiagnosticSnapshot } from "@/games/shikaku/diagnostics";
import type {
  ShikakuAreaProfile,
  ShikakuGenerationConditions,
} from "@/games/shikaku/problem/problem";

type ShikakuDiagnosticsProps = {
  snapshot: ShikakuDiagnosticSnapshot;
  onClose: () => void;
};

const areaProfileLabels = {
  small: "小さめ",
  medium: "中くらい",
  large: "大きめ",
  "extra-large": "とても大きめ",
} as const satisfies Record<ShikakuAreaProfile, string>;

function formatGenerationConditions({
  rows,
  columns,
  areaProfile,
}: ShikakuGenerationConditions): string {
  return `${rows}行×${columns}列 / 数の選び方 ${areaProfileLabels[areaProfile]}`;
}

export function ShikakuDiagnostics({
  snapshot,
  onClose,
}: ShikakuDiagnosticsProps) {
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
