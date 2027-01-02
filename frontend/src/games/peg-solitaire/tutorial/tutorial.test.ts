import { countPegSolitairePegs } from "@/games/peg-solitaire/puzzle/board";
import type { PegSolitaireAction } from "@/games/peg-solitaire/puzzle/board-operation";
import {
  isPegSolitaireCleared,
  isPegSolitaireStuck,
  listPegSolitaireJumps,
} from "@/games/peg-solitaire/puzzle/rules";
import { applyPegSolitaireJump } from "@/games/peg-solitaire/puzzle/transitions";
import {
  findPegSolitaireTutorialHint,
  type PegSolitaireTutorialBoardState,
  type PegSolitaireTutorialRuleId,
  pegSolitaireTutorial,
  pegSolitaireTutorialBoard,
} from "@/games/peg-solitaire/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  PegSolitaireTutorialRuleId,
  PegSolitaireTutorialBoardState
>;

function operate(
  progress: Progress,
  ...actions: readonly PegSolitaireAction[]
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(pegSolitaireTutorial, current, action),
    progress,
  );
}

const [pressStep, dragStep] = pegSolitaireTutorial.steps.map(
  ({ jump }) => jump,
);
const pressJump: PegSolitaireAction[] = [
  { type: "press", holeIndex: pressStep!.from },
  { type: "press", holeIndex: pressStep!.to },
];
const playing = finishTutorialIntro(startTutorial(pegSolitaireTutorial));
const dragging = operate(playing, ...pressJump);
const released = operate(dragging, { type: "drop", ...dragStep! });
const stuckJump = listPegSolitaireJumps(
  pegSolitaireTutorialBoard,
  released.boardState.pegs,
).find((jump) =>
  isPegSolitaireStuck(
    pegSolitaireTutorialBoard,
    applyPegSolitaireJump(released.boardState.pegs, jump),
  ),
);

describe("手を引く手順", () => {
  test("始まりは5つのペグで、ゴールは最後の1つであること", () => {
    const counts = [
      countPegSolitairePegs(pegSolitaireTutorial.start().pegs),
      countPegSolitairePegs(pegSolitaireTutorial.goal().pegs),
    ];

    expect(counts).toEqual([5, 1]);
  });

  test("ペグと先の穴を押すと、跳んで次の手順へ進むこと", () => {
    const selected = operate(playing, pressJump[0]!);
    const jumped = operate(selected, pressJump[1]!);

    expect(selected.stepIndex).toBe(0);
    expect(selected.boardState.selectedHoleIndex).toBe(pressStep!.from);
    expect(jumped.stepIndex).toBe(1);
    expect(countPegSolitairePegs(jumped.boardState.pegs)).toBe(4);
  });

  test("引く操作を教える手順でも、押して跳ばせること", () => {
    const jumped = operate(
      dragging,
      { type: "press", holeIndex: dragStep!.from },
      { type: "press", holeIndex: dragStep!.to },
    );

    expect(jumped.boardState.pegs).toEqual(released.boardState.pegs);
    expect(jumped.stepIndex).toBe(pegSolitaireTutorial.steps.length);
  });

  const ignoredActions = [
    ["別のペグを押した", { type: "press", holeIndex: dragStep!.from }],
    [
      "引いたペグを途中で離した",
      { type: "drop", from: pressStep!.from, to: null },
    ],
  ] as const;

  test.each(ignoredActions)("%s操作は、受けないこと", (_, action) => {
    const progress = operate(playing, action);

    expect(progress).toBe(playing);
  });
});

describe("手を離した後", () => {
  test("ルールを渡し、跳ぶ順を間違えると行き詰まる盤を残すこと", () => {
    const { phase, stepIndex } = released;

    expect(phase).toBe("playing");
    expect(stepIndex).toBe(pegSolitaireTutorial.steps.length);
    expect(countPegSolitairePegs(released.boardState.pegs)).toBe(3);
    expect(stuckJump).toBeDefined();
  });

  test("ヒントのとおりに跳ばせば解けること", () => {
    let progress = released;
    while (progress.phase === "playing") {
      const { from, to } = findPegSolitaireTutorialHint(progress.boardState)!;
      progress = operate(progress, { type: "drop", from, to });
    }

    expect(progress.phase).toBe("solved");
    expect(isPegSolitaireCleared(progress.boardState.pegs)).toBe(true);
  });

  test("行き詰まると、そのわけと戻し方を言い、盤を押すと1手前に戻ること", () => {
    const stuck = operate(released, {
      type: "drop",
      from: stuckJump!.from,
      to: stuckJump!.to,
    });
    const message = getTutorialMessage(pegSolitaireTutorial, stuck, {
      entry: "home",
      violationSettled: true,
    });
    const returned = operate(stuck, { type: "press", holeIndex: 0 });

    expect(message).toEqual({
      headline: "離れた2つが残って\n跳べなくなりました",
      detail: "盤を押すと1手前に戻ります",
    });
    expect(returned.boardState.pegs).toEqual(released.boardState.pegs);
    expect(returned.violated).toBe(false);
  });
});
