import { useRef, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import type { PegSolitaireOperation } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import {
  operatePegSolitaireBoard,
  type PegSolitaireAction,
  type PegSolitaireBoardState,
} from "@/games/peg-solitaire/puzzle/board-operation";
import {
  isPegSolitaireCleared,
  isPegSolitaireStuck,
} from "@/games/peg-solitaire/puzzle/rules";
import {
  operatePegSolitaireFigure,
  type PegSolitaireFigure,
  type PegSolitaireHowToPlayExample,
} from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/HowToPlayFigure";
import { PEG_SOLITAIRE_STUCK_NOTICE_LABEL } from "@/games/peg-solitaire/ui/stuck-notice";

type TouchableExampleProps = {
  example: PegSolitaireHowToPlayExample;
  /** 完成したか、行き詰まったかを、例の下に添える。 */
  judged?: boolean;
};

const endingLabels = {
  allowed: "完成",
  disallowed: PEG_SOLITAIRE_STUCK_NOTICE_LABEL,
};

function isSameState(
  left: PegSolitaireBoardState,
  right: PegSolitaireBoardState,
): boolean {
  return (
    left.selectedHoleIndex === right.selectedHoleIndex &&
    left.pegs.every((peg, holeIndex) => peg === right.pegs[holeIndex])
  );
}

/** 今の図が、手がかりのとおりに操作していく途中の図と同じ間だけ、次の操作を指す。 */
function findHintAction(
  { figure: initialFigure, hintActions }: PegSolitaireHowToPlayExample,
  { state }: PegSolitaireFigure,
): PegSolitaireAction | null {
  let followed = initialFigure;
  for (const action of hintActions) {
    if (isSameState(state, followed.state)) {
      return action;
    }
    followed = operatePegSolitaireFigure(followed, action);
  }
  return null;
}

function getVerdict({ board, state: { pegs } }: PegSolitaireFigure) {
  if (isPegSolitaireCleared(pegs)) {
    return "allowed";
  }
  return isPegSolitaireStuck(board, pegs) ? "disallowed" : "incomplete";
}

export function TouchableExample({
  example,
  judged = false,
}: TouchableExampleProps) {
  const [figure, setFigure] = useState(example.figure);
  const [operation, setOperation] = useState<PegSolitaireOperation | null>(
    null,
  );
  const operationIdRef = useRef(0);
  // 前の指を離す前に触れた穴は、描き直す前の関数で知らされるので、描いた図ではなく最新の図から進める。
  const latestFigureRef = useRef(figure);
  const reportChange = useReportHowToPlayExampleChange();

  function update(next: PegSolitaireFigure): void {
    latestFigureRef.current = next;
    setFigure(next);
    reportChange(!isSameState(next.state, example.figure.state));
  }

  const { selectedHoleIndex } = figure.state;
  useHowToPlayExampleSelection(selectedHoleIndex !== null, () => {
    const { board, state } = latestFigureRef.current;
    update({ board, state: { ...state, selectedHoleIndex: null } });
  });

  function handleOperate(action: PegSolitaireAction): void {
    const { board, state } = latestFigureRef.current;
    const change = operatePegSolitaireBoard(board, state, action);
    if (change === null) {
      return;
    }
    operationIdRef.current += 1;
    setOperation({ id: operationIdRef.current, ...change.operation });
    update({ board, state: change.state });
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={figure}
          size="example"
          operation={operation}
          hintAction={findHintAction(example, figure)}
          onOperate={handleOperate}
        />
      }
      caption={
        judged ? (
          <HowToPlayVerdict
            verdict={getVerdict(figure)}
            labels={endingLabels}
          />
        ) : undefined
      }
    />
  );
}
