import { useRef, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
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
  listPegSolitaireJumpTargets,
  operatePegSolitaireFigure,
  type PegSolitaireFigure,
  type PegSolitaireHowToPlayExample,
} from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/HowToPlayFigure";
import { PEG_SOLITAIRE_STUCK_NOTICE_LABEL } from "@/games/peg-solitaire/ui/stuck-notice";
import { usePegSolitaireSoundEffects } from "@/games/peg-solitaire/ui/use-peg-solitaire-sound-effects";

type TouchableExampleProps = {
  example: PegSolitaireHowToPlayExample;
  /** `target` は跳べる穴と跳べない穴に印を付け、`ending` は跳ばした後の盤でまだ跳べるかを例の下に添える。 */
  judges?: "target" | "ending";
};

const targetLabels = { allowed: "跳べる", disallowed: "跳べない" };

const noJumpTargets: ReadonlyMap<number, boolean> = new Map();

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
    // 引く手がかりの例で、ペグを押して選んだときは、跳ぶ先の穴を続けて指す。
    if (
      action.type === "drop" &&
      action.to !== null &&
      isSameState(state, {
        ...followed.state,
        selectedHoleIndex: action.from,
      })
    ) {
      return { type: "press", holeIndex: action.to };
    }
    followed = operatePegSolitaireFigure(followed, action);
  }
  return null;
}

/** 触る前は、手がかりの手を跳ばした後の盤で判定する。 */
function createEndingVerdict(
  { figure: initialFigure, hintActions }: PegSolitaireHowToPlayExample,
  figure: PegSolitaireFigure,
) {
  const jumped = figure.state.pegs !== initialFigure.state.pegs;
  const { board, state } = jumped
    ? figure
    : operatePegSolitaireFigure(initialFigure, hintActions[0]!);
  return (
    <HowToPlayVerdict
      verdict={
        isPegSolitaireStuck(board, state.pegs) ? "disallowed" : "allowed"
      }
      labels={{
        allowed: isPegSolitaireCleared(state.pegs) ? "完成" : "まだ跳べる",
        disallowed: PEG_SOLITAIRE_STUCK_NOTICE_LABEL,
      }}
    />
  );
}

/** 選んだペグか、触る前に指しているペグが、どの穴へ跳べるか。 */
function findJumpTargets(
  example: PegSolitaireHowToPlayExample,
  figure: PegSolitaireFigure,
): ReadonlyMap<number, boolean> {
  const hintAction = findHintAction(example, figure);
  const from =
    figure.state.selectedHoleIndex ??
    (hintAction?.type === "press" ? hintAction.holeIndex : null);
  return from === null
    ? noJumpTargets
    : listPegSolitaireJumpTargets(figure, from);
}

export function TouchableExample({ example, judges }: TouchableExampleProps) {
  const [figure, setFigure] = useState(example.figure);
  const [operation, setOperation] = useState<PegSolitaireOperation | null>(
    null,
  );
  usePegSolitaireSoundEffects(operation, "playing");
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

  const jumpTargets =
    judges === "target" ? findJumpTargets(example, figure) : noJumpTargets;
  const jumpables = [...jumpTargets.values()];

  const captions = {
    target: (
      <HowToPlayMarkLegend
        labels={targetLabels}
        shownMarks={{
          allowed: jumpables.includes(true),
          disallowed: jumpables.includes(false),
        }}
      />
    ),
    ending: createEndingVerdict(example, figure),
  };

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={figure}
          size="example"
          operation={operation}
          hintAction={findHintAction(example, figure)}
          jumpTargets={jumpTargets}
          onOperate={handleOperate}
        />
      }
      caption={judges && captions[judges]}
    />
  );
}
