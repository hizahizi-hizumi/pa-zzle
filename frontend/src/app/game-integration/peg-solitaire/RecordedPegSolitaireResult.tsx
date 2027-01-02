import {
  type RecordedGameResultProps,
  useRecordedGameResult,
} from "@/app/game-integration/recorded-game-result";
import { createPegSolitaireDiagnosticSnapshot } from "@/games/peg-solitaire/diagnostics";
import type { PegSolitaireDifficulty } from "@/games/peg-solitaire/difficulty";
import type { PegSolitaireResult } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import type { PegSolitaireProblemIdentity } from "@/games/peg-solitaire/problem/problem";
import { PegSolitaireDiagnostics } from "@/games/peg-solitaire/ui/PegSolitaireDiagnostics";
import { PegSolitaireResultScreen } from "@/games/peg-solitaire/ui/result/PegSolitaireResultScreen";

type RecordedPegSolitaireResultProps = RecordedGameResultProps<
  PegSolitaireDifficulty,
  PegSolitaireProblemIdentity,
  PegSolitaireResult
>;

export function RecordedPegSolitaireResult(
  props: RecordedPegSolitaireResultProps,
) {
  const { screenProps, diagnostics } = useRecordedGameResult(
    props,
    function createDiagnosticSnapshot(buildRevision) {
      return createPegSolitaireDiagnosticSnapshot({
        difficulty: props.difficulty,
        problemIdentity: props.problemIdentity,
        buildRevision,
      });
    },
  );

  return (
    <>
      <PegSolitaireResultScreen {...screenProps} />
      {diagnostics.snapshot && (
        <PegSolitaireDiagnostics
          snapshot={diagnostics.snapshot}
          onClose={diagnostics.close}
        />
      )}
    </>
  );
}
