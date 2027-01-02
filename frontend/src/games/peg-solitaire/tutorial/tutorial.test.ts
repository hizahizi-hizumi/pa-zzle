import {
  countPegSolitairePegs,
  type PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";
import {
  isPegSolitaireCleared,
  isPegSolitaireStuck,
  listPegSolitaireJumps,
  type PegSolitaireJump,
} from "@/games/peg-solitaire/puzzle/rules";
import { applyPegSolitaireJump } from "@/games/peg-solitaire/puzzle/transitions";
import {
  describePegSolitaireTutorialHint,
  findPegSolitaireTutorialHint,
  type PegSolitaireTutorialAction,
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
  ...actions: readonly PegSolitaireTutorialAction[]
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(pegSolitaireTutorial, current, action),
    progress,
  );
}

function drop({ from, to }: Pick<PegSolitaireJump, "from" | "to">) {
  return { type: "drop", from, to } as const;
}

function isStuck(pegs: PegSolitairePegs): boolean {
  return isPegSolitaireStuck(pegSolitaireTutorialBoard, pegs);
}

/** 自分で選ばせる並びを、最後の1つに着く手だけでたどる。 */
function listSolvableChoices(pegs: PegSolitairePegs): {
  pegs: PegSolitairePegs;
  solving: PegSolitairePegs[];
  stranding: PegSolitairePegs[];
}[] {
  const jumped = listPegSolitaireJumps(pegSolitaireTutorialBoard, pegs).map(
    (jump) => applyPegSolitaireJump(pegs, jump),
  );
  const solving = jumped.filter(canClear);
  return [
    { pegs, solving, stranding: jumped.filter((next) => !canClear(next)) },
    ...solving
      .filter((next) => !isPegSolitaireCleared(next))
      .flatMap(listSolvableChoices),
  ];
}

function canClear(pegs: PegSolitairePegs): boolean {
  return (
    isPegSolitaireCleared(pegs) ||
    listPegSolitaireJumps(pegSolitaireTutorialBoard, pegs).some((jump) =>
      canClear(applyPegSolitaireJump(pegs, jump)),
    )
  );
}

function hasPegBeside(pegs: PegSolitairePegs, holeIndex: number): boolean {
  const { holes } = pegSolitaireTutorialBoard;
  const { row, column } = holes[holeIndex]!;
  return holes.some(
    (hole, otherIndex) =>
      pegs[otherIndex] &&
      Math.abs(hole.row - row) + Math.abs(hole.column - column) === 1,
  );
}

function hasAdjacentPegs(pegs: PegSolitairePegs): boolean {
  return pegs.some((peg, holeIndex) => peg && hasPegBeside(pegs, holeIndex));
}

const [pressGuide, dragGuide] = pegSolitaireTutorial.steps.flatMap(
  ({ guide }) => guide ?? [],
);
const playing = finishTutorialIntro(startTutorial(pegSolitaireTutorial));
const dragging = operate(playing, drop(pressGuide!.jump));
const choosing = operate(dragging, drop(dragGuide!.jump));
const released = operate(
  choosing,
  drop(findPegSolitaireTutorialHint(choosing.boardState)!),
);

function findStrandingJump({
  boardState: { pegs },
}: Progress): PegSolitaireJump {
  return listPegSolitaireJumps(pegSolitaireTutorialBoard, pegs).find((jump) =>
    isStuck(applyPegSolitaireJump(pegs, jump)),
  )!;
}

describe("手を引く手順", () => {
  test("始まりは6つのペグで、ゴールは最後の1つであること", () => {
    const counts = [
      countPegSolitairePegs(pegSolitaireTutorial.start().pegs),
      countPegSolitairePegs(pegSolitaireTutorial.goal().pegs),
    ];

    expect(counts).toEqual([6, 1]);
  });

  test("ペグと先の穴を押すと、跳んで次の手順へ進むこと", () => {
    const { from, to } = pressGuide!.jump;
    const selected = operate(playing, { type: "press", holeIndex: from });
    const jumped = operate(selected, { type: "press", holeIndex: to });

    expect(selected.stepIndex).toBe(0);
    expect(selected.boardState.selectedHoleIndex).toBe(from);
    expect(jumped.stepIndex).toBe(1);
    expect(countPegSolitairePegs(jumped.boardState.pegs)).toBe(5);
  });

  test("引く操作を教える手順でも、押して跳ばせること", () => {
    const { from, to } = dragGuide!.jump;
    const jumped = operate(
      dragging,
      { type: "press", holeIndex: from },
      { type: "press", holeIndex: to },
    );

    expect(jumped.boardState.pegs).toEqual(choosing.boardState.pegs);
    expect(jumped.stepIndex).toBe(2);
  });

  const ignoredActions = [
    [
      "印の無いペグを押した",
      { type: "press", holeIndex: dragGuide!.jump.from },
    ],
    ["待ったの", { type: "undo" }],
  ] as const;

  test.each(ignoredActions)("%s操作は、受けないこと", (_, action) => {
    const progress = operate(playing, action);

    expect(progress).toBe(playing);
  });
});

describe("手本と違う手", () => {
  const { from, to } = pressGuide!.jump;
  const below = listPegSolitaireJumps(
    pegSolitaireTutorialBoard,
    playing.boardState.pegs,
  ).find((jump) => jump.from === from && jump.to !== to)!;
  const selected = operate(playing, { type: "press", holeIndex: from });

  function getHeadline(progress: Progress): string {
    return getTutorialMessage(pegSolitaireTutorial, progress, {
      entry: "home",
      violationSettled: true,
    }).headline;
  }

  const offGuideCases = [
    [
      "押して",
      operate(selected, { type: "press", holeIndex: below.to }),
      from,
      null,
    ],
    [
      "引いて",
      operate(playing, drop(below)),
      null,
      { type: "returned", holeIndex: from, refusedBy: null },
    ],
  ] as const;

  test.each(offGuideCases)(
    "ルールでは跳べる穴へ%s跳ばそうとすると、盤を変えずに、その穴へも跳べると言うこと",
    (_, progress, selectedHoleIndex, operation) => {
      const headline = getHeadline(progress);

      expect(headline).toBe("その穴へも跳ばせます");
      expect(progress.stepIndex).toBe(0);
      expect(progress.boardState).toMatchObject({
        pegs: playing.boardState.pegs,
        selectedHoleIndex,
        operation,
      });
    },
  );

  test("引いたペグを途中で離すと、元の穴へ戻し、手順の一言のままにすること", () => {
    const returned = operate(playing, { type: "drop", from, to: null });

    const headline = getHeadline(returned);

    expect(returned.boardState.operation).toEqual({
      type: "returned",
      holeIndex: from,
      refusedBy: null,
    });
    expect(returned.boardState.pegs).toEqual(playing.boardState.pegs);
    expect(headline).toBe(pegSolitaireTutorial.steps[0]!.message.headline);
  });
});

describe("自分で選ばせる盤", () => {
  const choices = listSolvableChoices(choosing.boardState.pegs);

  test("教えた手の後から、印の無い手順と手を離した後の両方で、離れたペグを残す手を見分けさせること", () => {
    const trapPegCounts = choices
      .filter(({ stranding }) => stranding.length > 0)
      .map(({ pegs }) => countPegSolitairePegs(pegs));

    expect(choosing.stepIndex).toBe(2);
    expect(pegSolitaireTutorial.steps[2]!.guide).toBeNull();
    expect(trapPegCounts).toEqual([4, 3]);
  });

  test("外れの手はすぐに行き詰まって離れたペグだけを残し、待った1回で解ける盤に戻れること", () => {
    const strandings = choices.flatMap(({ stranding }) => stranding);

    expect(strandings.every(isStuck)).toBe(true);
    expect(strandings.some(hasAdjacentPegs)).toBe(false);
  });

  test("最後の1つに着く手をたどると、どれもゴールの盤面になること", () => {
    const endings = choices
      .flatMap(({ solving }) => solving)
      .filter(isPegSolitaireCleared);

    expect(new Set(endings.map(String))).toEqual(
      new Set([String(pegSolitaireTutorial.goal().pegs)]),
    );
  });
});

describe("離れたペグを残さない手を選ぶ手順", () => {
  test("最後の1つに着く手を選ぶと、手を離すこと", () => {
    const { phase, stepIndex } = released;

    expect(phase).toBe("playing");
    expect(stepIndex).toBe(pegSolitaireTutorial.steps.length);
  });
});

describe.each([
  ["手を選ぶ手順", choosing],
  ["手を離した後", released],
] as const)("%sに、跳べない穴へ跳ばそうとした場合", (_, progress) => {
  const { from } = findPegSolitaireTutorialHint(progress.boardState)!;
  const farHole = pegSolitaireTutorialBoard.holes.length - 1;
  const refusals = [
    operate(
      progress,
      { type: "press", holeIndex: from },
      { type: "press", holeIndex: farHole },
    ),
    operate(progress, { type: "drop", from, to: farHole }),
  ];

  test("押しても引いても盤を変えずに、どの穴へ跳べるかを言い、次の操作で手順の一言へ戻すこと", () => {
    const headlines = refusals.map(
      (refused) =>
        getTutorialMessage(pegSolitaireTutorial, refused, {
          entry: "home",
          violationSettled: true,
        }).headline,
    );
    const reselected = operate(refusals[1]!, {
      type: "press",
      holeIndex: from,
    });

    expect(headlines).toEqual(
      Array(2).fill(
        "縦か横の隣のペグを跳び越えて\n2つ先の空いた穴へ跳ばせます",
      ),
    );
    expect(refusals.map(({ boardState }) => boardState.pegs)).toEqual(
      Array(2).fill(progress.boardState.pegs),
    );
    expect(reselected.violated).toBe(false);
  });
});

describe.each([
  ["手を選ぶ手順", choosing],
  ["手を離した後", released],
] as const)("%sに行き詰まった場合", (_, progress) => {
  const stuck = operate(progress, drop(findStrandingJump(progress)));

  test("手順を進めずに、そのわけと戻し方を言うこと", () => {
    const message = getTutorialMessage(pegSolitaireTutorial, stuck, {
      entry: "home",
      violationSettled: true,
    });

    expect(stuck.stepIndex).toBe(progress.stepIndex);
    expect(message).toEqual({
      headline: "ペグどうしが離れて\n跳べなくなりました",
      detail: "「待った」を押して1手取り消します",
    });
  });

  test("盤を押しても変わらず、待ったで1手戻ること", () => {
    const pressed = operate(stuck, { type: "press", holeIndex: 0 });
    const returned = operate(stuck, { type: "undo" });

    expect(pressed).toBe(stuck);
    expect(returned.boardState.pegs).toEqual(progress.boardState.pegs);
    expect(returned.violated).toBe(false);
  });
});

describe("手を離した後", () => {
  test("ヒントのとおりに跳ばせば解けて、どの手も、ほかのペグと隣り合うか最後の1つになること", () => {
    let progress = choosing;
    const reasons: string[] = [];
    const landedBesidePeg: boolean[] = [];
    while (progress.phase === "playing") {
      const jump = findPegSolitaireTutorialHint(progress.boardState)!;
      reasons.push(
        describePegSolitaireTutorialHint(progress.boardState)!.headline,
      );
      progress = operate(progress, drop(jump));
      landedBesidePeg.push(hasPegBeside(progress.boardState.pegs, jump.to));
    }

    expect(progress.phase).toBe("solved");
    expect(landedBesidePeg).toEqual([true, true, false]);
    expect(reasons).toEqual([
      "このペグを跳ばすと\nほかのペグと隣り合います",
      "このペグを跳ばすと\nほかのペグと隣り合います",
      "このペグを跳ばすと\n最後の1つになります",
    ]);
    expect(progress.boardState.pegs).toEqual(pegSolitaireTutorial.goal().pegs);
  });

  test("待ったで、終えた手順より前の盤へは戻さないこと", () => {
    const undone = operate(released, { type: "undo" });

    expect(undone).toBe(released);
  });
});
