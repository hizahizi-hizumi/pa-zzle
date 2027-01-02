import {
  countPegSolitairePegs,
  findPegSolitaireHole,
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

function countLonelyPegs(pegs: PegSolitairePegs): number {
  return pegs.filter((peg, holeIndex) => peg && !hasPegBeside(pegs, holeIndex))
    .length;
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
    "ルールでは跳べる穴へ%s跳ばそうとすると、盤を変えずに、印の無い穴へも跳べると言うこと",
    (_, progress, selectedHoleIndex, operation) => {
      const headline = getHeadline(progress);

      expect(headline).toBe("印の無い穴へも跳ばせます");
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

  test("外れの手は離れたペグを増やしてすぐに行き詰まり、待った1回で解ける盤に戻れること", () => {
    const strandings = choices.flatMap(({ pegs, stranding }) =>
      stranding.map((stranded) => ({
        stuck: isStuck(stranded),
        addsLonelyPeg: countLonelyPegs(stranded) > countLonelyPegs(pegs),
        remainingAllLonely:
          countLonelyPegs(stranded) === countPegSolitairePegs(stranded),
      })),
    );

    expect(strandings).toEqual(
      strandings.map(() => ({
        stuck: true,
        addsLonelyPeg: true,
        remainingAllLonely: true,
      })),
    );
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

/** 列と行は 1 から数える。 */
function getHole(row: number, column: number): number {
  return findPegSolitaireHole(pegSolitaireTutorialBoard, {
    row: row - 1,
    column: column - 1,
  })!;
}

function describeProgress(progress: Progress) {
  return getTutorialMessage(pegSolitaireTutorial, progress, {
    entry: "home",
    violationSettled: true,
  }).headline;
}

describe("跳べない穴へ跳ばそうとした場合", () => {
  const unreachableCases = [
    ["斜めの穴", [3, 4], "縦か横から外れた穴です"],
    ["隣の穴", [3, 3], "そこは2つ先の穴ではありません"],
    ["間にペグの無い穴", [4, 3], "間に跳び越えるペグがありません"],
  ] as const;

  test.each(unreachableCases)(
    "%sなら、押しても引いても盤を変えずに、そのわけを言うこと",
    (_, [row, column], headline) => {
      const from = getHole(2, 3);
      const to = getHole(row, column);
      const refused = [
        operate(
          choosing,
          { type: "press", holeIndex: from },
          { type: "press", holeIndex: to },
        ),
        operate(choosing, { type: "drop", from, to }),
      ];

      expect(refused.map(describeProgress)).toEqual([headline, headline]);
      expect(refused.map(({ boardState }) => boardState.pegs)).toEqual([
        choosing.boardState.pegs,
        choosing.boardState.pegs,
      ]);
    },
  );

  test("ペグの上で離すと、ペグがあることを言い、次の操作で手順の一言へ戻すこと", () => {
    const from = getHole(2, 3);
    const refused = operate(choosing, {
      type: "drop",
      from,
      to: getHole(2, 4),
    });
    const reselected = operate(refused, { type: "press", holeIndex: from });

    expect(describeProgress(refused)).toBe("そこにはペグがあります");
    expect(describeProgress(reselected)).toBe(
      pegSolitaireTutorial.steps[2]!.message.headline,
    );
  });

  test("手本の手順で、印の無い跳べる穴の次に跳べない穴を押すと、そのわけに言い替えること", () => {
    const offGuide = operate(
      playing,
      { type: "press", holeIndex: getHole(2, 2) },
      { type: "press", holeIndex: getHole(4, 2) },
    );
    const refused = operate(offGuide, {
      type: "press",
      holeIndex: getHole(4, 4),
    });

    expect(describeProgress(offGuide)).toBe("印の無い穴へも跳ばせます");
    expect(describeProgress(refused)).toBe("縦か横から外れた穴です");
    expect(refused.stepIndex).toBe(0);
  });

  test("手本の手順で、印の無いペグを押すと、手順の一言へ戻すこと", () => {
    const refused = operate(
      playing,
      { type: "press", holeIndex: getHole(2, 2) },
      { type: "press", holeIndex: getHole(4, 4) },
    );
    const pressed = operate(refused, {
      type: "press",
      holeIndex: getHole(3, 3),
    });

    expect(describeProgress(pressed)).toBe(
      pegSolitaireTutorial.steps[0]!.message.headline,
    );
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
      headline: "隣り合うペグが無くなって\n跳べなくなりました",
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
  test("ヒントのとおりに跳ばせば解けて、どの手も、離れたペグを減らすか最後の1つになること", () => {
    let progress = choosing;
    const reasons: string[] = [];
    const lonelyChanges: number[] = [];
    while (progress.phase === "playing") {
      const jump = findPegSolitaireTutorialHint(progress.boardState)!;
      reasons.push(
        describePegSolitaireTutorialHint(progress.boardState)!.headline,
      );
      const lonelyBefore = countLonelyPegs(progress.boardState.pegs);
      progress = operate(progress, drop(jump));
      lonelyChanges.push(
        countLonelyPegs(progress.boardState.pegs) - lonelyBefore,
      );
    }

    expect(progress.phase).toBe("solved");
    expect(lonelyChanges).toEqual([-1, -1, 1]);
    expect(reasons).toEqual([
      "このペグを跳ばすと\n離れたペグが減ります",
      "このペグを跳ばすと\n離れたペグが減ります",
      "このペグを跳ばすと\n最後の1つになります",
    ]);
    expect(progress.boardState.pegs).toEqual(pegSolitaireTutorial.goal().pegs);
  });

  test("待ったで、終えた手順より前の盤へは戻さないこと", () => {
    const undone = operate(released, { type: "undo" });

    expect(undone).toBe(released);
  });
});
