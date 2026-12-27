import {
  PLAY_OPERATION_LABELS,
  PLAY_OPERATION_PHRASES,
} from "@/games/play-vocabulary";
import {
  playTsumeShogiSessionDefenderReply,
  type TsumeShogiSession,
  undoTsumeShogiSession,
} from "@/games/tsume-shogi/session/session";
import {
  createTsumeShogiExampleSession,
  playTsumeShogiExampleMove,
} from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/example-board";
import { wrongCheckFlowFigure } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/figure-boards";

export type TsumeShogiWrongCheckFlow = {
  frames: readonly TsumeShogiSession[];
  steps: readonly string[];
  caption: string;
  wrongCheckCount: number;
};

/** 1コマの矢印で王手と玉方の応手を進めるため、両方の操作を示す。 */
const checkStep = "王手/逃れる";

function check(
  session: TsumeShogiSession,
  move: Parameters<typeof playTsumeShogiExampleMove>[1],
) {
  return playTsumeShogiSessionDefenderReply(
    playTsumeShogiExampleMove(session, move),
  );
}

export function listTsumeShogiWrongCheckFlows(): TsumeShogiWrongCheckFlow[] {
  const { problem, wrongCheck, continuedCheck, otherWrongCheck } =
    wrongCheckFlowFigure;
  const start = createTsumeShogiExampleSession({ problem, preludeTurns: 0 });
  const wrong = check(start, wrongCheck);
  const continued = check(wrong, continuedCheck);
  const retried = check(undoTsumeShogiSession(wrong), wrongCheck);
  const switched = check(undoTsumeShogiSession(wrong), otherWrongCheck);
  return [
    {
      frames: [start, wrong, continued],
      steps: [checkStep, checkStep],
      caption: "逃れた後も/王手を/かけ続ける",
      wrongCheckCount: continued.wrongCheckCount,
    },
    {
      frames: [start, wrong, retried],
      steps: [checkStep, `${PLAY_OPERATION_PHRASES.undo}/${checkStep}`],
      caption: `「${PLAY_OPERATION_LABELS.undo}」で/戻して/同じ王手を/かける`,
      wrongCheckCount: retried.wrongCheckCount,
    },
    {
      frames: [start, wrong, switched],
      steps: [checkStep, `${PLAY_OPERATION_PHRASES.undo}/${checkStep}`],
      caption: `「${PLAY_OPERATION_LABELS.undo}」で/戻して/別の王手を/かける`,
      wrongCheckCount: switched.wrongCheckCount,
    },
  ];
}
