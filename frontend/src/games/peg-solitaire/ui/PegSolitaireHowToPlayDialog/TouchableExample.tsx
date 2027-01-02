import { useRef, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { PegSolitaireOperation } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import {
  operatePegSolitaireBoard,
  type PegSolitaireAction,
  type PegSolitaireBoardState,
} from "@/games/peg-solitaire/puzzle/board-operation";
import {
  isPegSolitaireCleared,
  isPegSolitaireStuck,
  listPegSolitaireJumpsFrom,
} from "@/games/peg-solitaire/puzzle/rules";
import { applyPegSolitaireJump } from "@/games/peg-solitaire/puzzle/transitions";
import { useRejectionFlash } from "@/games/peg-solitaire/ui/board/use-rejection-flash";
import {
  listPegSolitaireJumpTargets,
  operatePegSolitaireFigure,
  type PegSolitaireFigure,
  type PegSolitaireHowToPlayExample,
} from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/HowToPlayFigure";
import { PEG_SOLITAIRE_STUCK_NOTICE_LABEL } from "@/games/peg-solitaire/ui/stuck-notice";
import { useJumpSettled } from "@/games/peg-solitaire/ui/use-jump-settled";
import { usePegSolitaireSoundEffects } from "@/games/peg-solitaire/ui/use-peg-solitaire-sound-effects";

type TouchableExampleProps = {
  example: PegSolitaireHowToPlayExample;
  /** `target` は跳べる穴と跳べない穴に印を付け、`ending` は跳ばした後の盤でも跳べるかを例の下に添える。 */
  judges?: "target" | "ending";
};

const targetLabels = { allowed: "跳べる", disallowed: "跳べない" };

const jumpResultLabels = {
  allowed: "跳ばした後も跳べる",
  disallowed: "跳ばした後は跳べない",
};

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
    // 引く手がかりの例も、本番と同じく押して跳ばせるので、ペグを押して選んだら、跳ぶ先の穴を続けて指す。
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

function isRefused(operation: PegSolitaireOperation | null): boolean {
  return (
    operation?.type === "rejected" ||
    (operation?.type === "returned" && operation.refusedBy !== null)
  );
}

/** 選んだペグ。何も触っていない間は、手がかりが指すペグ。 */
function findJumpingPeg(
  { figure: initialFigure, hintActions }: PegSolitaireHowToPlayExample,
  { state: { pegs, selectedHoleIndex } }: PegSolitaireFigure,
): number | null {
  if (selectedHoleIndex !== null || pegs !== initialFigure.state.pegs) {
    return selectedHoleIndex;
  }
  const hintAction = hintActions[0]!;
  return hintAction.type === "press" ? hintAction.holeIndex : hintAction.from;
}

function createEndingVerdict(
  example: PegSolitaireHowToPlayExample,
  figure: PegSolitaireFigure,
  stuckNoticeShown: boolean,
) {
  const {
    board,
    state: { pegs },
  } = figure;
  if (pegs !== example.figure.state.pegs) {
    return (
      <HowToPlayVerdict
        verdict={isPegSolitaireStuck(board, pegs) ? "disallowed" : "allowed"}
        labels={{
          allowed: isPegSolitaireCleared(pegs) ? "完成" : "まだ跳べる",
          disallowed: stuckNoticeShown
            ? PEG_SOLITAIRE_STUCK_NOTICE_LABEL
            : jumpResultLabels.disallowed,
        }}
      />
    );
  }
  const from = findJumpingPeg(example, figure);
  // この例のペグは、跳べる先を多くても1つしか持たない。
  const jump =
    from === null ? undefined : listPegSolitaireJumpsFrom(board, pegs, from)[0];
  const stuckAfterJump =
    jump !== undefined &&
    isPegSolitaireStuck(board, applyPegSolitaireJump(pegs, jump));
  return (
    <HowToPlayVerdict
      verdict={
        jump === undefined
          ? "incomplete"
          : stuckAfterJump
            ? "disallowed"
            : "allowed"
      }
      labels={jumpResultLabels}
    />
  );
}

function findJumpTargets(
  example: PegSolitaireHowToPlayExample,
  figure: PegSolitaireFigure,
): ReadonlyMap<number, boolean> {
  const from = findJumpingPeg(example, figure);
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

  // 本番と同じく、最後のペグが着いて色が変わるのと同時に言う。
  const stuckNoticeShown = useJumpSettled(
    isPegSolitaireStuck(figure.board, figure.state.pegs),
    figure.state.pegs,
  );
  const refusingHoleIndex = useRejectionFlash(operation);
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
    ending: createEndingVerdict(example, figure, stuckNoticeShown),
  };

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={figure}
          size="example"
          operation={operation}
          hintAction={
            isRefused(operation) ? null : findHintAction(example, figure)
          }
          // 本番の、跳べなかった穴の印と重ねない。
          jumpTargets={
            new Map(
              [...jumpTargets].filter(
                ([holeIndex]) => holeIndex !== refusingHoleIndex,
              ),
            )
          }
          onOperate={handleOperate}
        />
      }
      caption={judges && captions[judges]}
    />
  );
}
