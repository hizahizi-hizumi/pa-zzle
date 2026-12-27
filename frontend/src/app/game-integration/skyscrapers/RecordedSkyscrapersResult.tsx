import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createSkyscrapersDiagnosticSnapshot } from "@/games/skyscrapers/diagnostics";
import type { SkyscrapersDifficulty } from "@/games/skyscrapers/difficulty";
import type { SkyscrapersResult } from "@/games/skyscrapers/play/use-skyscrapers-play";
import type { SkyscrapersProblemIdentity } from "@/games/skyscrapers/problem/problem";
import { SkyscrapersResultScreen } from "@/games/skyscrapers/ui/result/SkyscrapersResultScreen";
import { SkyscrapersDiagnostics } from "@/games/skyscrapers/ui/SkyscrapersDiagnostics";

type RecordedSkyscrapersResultProps = RecordedGameResultProps<
  SkyscrapersDifficulty,
  SkyscrapersProblemIdentity,
  SkyscrapersResult
>;

export function RecordedSkyscrapersResult(
  props: RecordedSkyscrapersResultProps,
) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createSkyscrapersDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <SkyscrapersResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <SkyscrapersDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
