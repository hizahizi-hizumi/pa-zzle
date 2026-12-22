import { assertHakoiriMusumeProblem } from "@/games/hakoiri-musume/problem/problem";
import {
  getHakoiriMusumeCellPosition,
  type HakoiriMusumePieceKind,
  isHakoiriMusumePieceInsideBoard,
  listHakoiriMusumePieceCells,
} from "@/games/hakoiri-musume/puzzle/board";
import { hakoiriMusumeClassicLayout } from "@/games/hakoiri-musume/puzzle/classic-board";
import {
  type HakoiriMusumeDirection,
  hakoiriMusumeDirections,
  isHakoiriMusumeCleared,
  moveHakoiriMusumePiece,
} from "@/games/hakoiri-musume/puzzle/rules";
import type { HakoiriMusumeState } from "@/games/hakoiri-musume/puzzle/state";
import {
  _private,
  acceptsHakoiriMusumeTutorialPiece,
  describeHakoiriMusumeTutorialHint,
  describeHakoiriMusumeTutorialStep,
  describeHakoiriMusumeTutorialStray,
  findHakoiriMusumeTutorialNextHand,
  findHakoiriMusumeTutorialPointedHand,
  type HakoiriMusumeTutorialAction,
  type HakoiriMusumeTutorialBoardState,
  type HakoiriMusumeTutorialRuleId,
  hakoiriMusumeTutorial,
  listHakoiriMusumeTutorialFocusPieces,
} from "@/games/hakoiri-musume/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  HakoiriMusumeTutorialRuleId,
  HakoiriMusumeTutorialBoardState
>;

const { findFewestHands, listBlockingPieces, listOneHandResults } = _private;

const layout = hakoiriMusumeClassicLayout;
const { steps } = hakoiriMusumeTutorial;
const start = hakoiriMusumeTutorial.start().puzzle;
const goal = hakoiriMusumeTutorial.goal().puzzle;
const started = finishTutorialIntro(startTutorial(hakoiriMusumeTutorial));

const DAUGHTER = 0;
const FIRST_SMALL = 1;
const DETOUR_SMALL = 2;
const PARTNER = 3;
const BLOCKER = 4;
const RIGHT_TALL = 5;
const EXIT_SMALL = 6;

const opposite = {
  up: "down",
  right: "left",
  down: "up",
  left: "right",
} as const satisfies Record<HakoiriMusumeDirection, HakoiriMusumeDirection>;

function hand(
  pieceIndex: number,
  ...directions: HakoiriMusumeDirection[]
): HakoiriMusumeTutorialAction[] {
  return directions.map((direction) => ({
    type: "move",
    pieceIndex,
    direction,
  }));
}

function push(
  pieceIndex: number,
  direction: HakoiriMusumeDirection,
): HakoiriMusumeTutorialAction {
  return { type: "push", pieceIndex, direction };
}

function perform(
  from: Progress,
  actions: readonly HakoiriMusumeTutorialAction[],
): Progress {
  return actions.reduce(
    (progress, action) =>
      performTutorialAction(hakoiriMusumeTutorial, progress, action),
    from,
  );
}

function messageOf(progress: Progress) {
  return getTutorialMessage(hakoiriMusumeTutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

function isCleared(state: HakoiriMusumeState): boolean {
  return isHakoiriMusumeCleared(layout, state);
}

const afterSwipe = perform(started, hand(FIRST_SMALL, "up"));
const afterPath = perform(
  afterSwipe,
  hand(DETOUR_SMALL, "right", "right", "up"),
);
const afterWidth = perform(afterPath, hand(DAUGHTER, "down"));
const partnerCleared = perform(afterWidth, hand(PARTNER, "up"));
const blockerCleared = perform(partnerCleared, hand(BLOCKER, "left"));
const released = perform(blockerCleared, hand(DAUGHTER, "down"));
const solved = perform(released, [
  ...hand(RIGHT_TALL, "up"),
  ...hand(EXIT_SMALL, "right"),
  ...hand(DAUGHTER, "down"),
]);

/** 重ならずに置ける2つの駒の置き方すべてで、逆向きの1マスで元へ戻せない手を集める。 */
function listIrreversiblePairSteps(
  movedKind: HakoiriMusumePieceKind,
  otherKind: HakoiriMusumePieceKind,
): string[] {
  const cells = Array.from(
    { length: layout.columns * layout.rows },
    (_, cell) => cell,
  );
  return cells.flatMap((cell) =>
    cells.flatMap((otherCell) => {
      const state: HakoiriMusumeState = {
        pieces: [
          { kind: movedKind, target: null, cell },
          { kind: otherKind, target: null, cell: otherCell },
        ],
      };
      if (!isPlaceable(state)) {
        return [];
      }
      return hakoiriMusumeDirections.filter((direction) => {
        const moved = moveHakoiriMusumePiece(layout, state, 0, direction);
        const back =
          moved &&
          moveHakoiriMusumePiece(layout, moved, 0, opposite[direction]);
        return moved !== null && back?.pieces[0]?.cell !== cell;
      });
    }),
  );
}

function isPlaceable({ pieces }: HakoiriMusumeState): boolean {
  const inside = pieces.every(({ kind, cell }) =>
    isHakoiriMusumePieceInsideBoard(
      layout,
      kind,
      getHakoiriMusumeCellPosition(layout, cell),
    ),
  );
  const occupied = inside
    ? pieces.flatMap((piece) => listHakoiriMusumePieceCells(layout, piece))
    : [];
  return inside && new Set(occupied).size === occupied.length;
}

const pieceKinds = [...new Set(start.pieces.map(({ kind }) => kind))];

describe("盤面", () => {
  test("本番と同じ形の問題として受け付けられること", () => {
    const act = () =>
      assertHakoiriMusumeProblem({ layout, pieces: start.pieces });

    expect(act).not.toThrow();
  });

  test("手順と残りの手をたどると、導入で見せるゴールの盤面で完成すること", () => {
    const { phase, boardState } = solved;

    expect(phase).toBe("solved");
    expect(boardState.puzzle.pieces).toEqual(goal.pieces);
  });
});

describe("手を引く手順", () => {
  test("手順どおりに動かすと、1つずつ次の手順へ進み、ルールに合わない手にならないこと", () => {
    const traced = [afterSwipe, afterPath, afterWidth, released];

    expect(traced.map(({ stepIndex }) => stepIndex)).toEqual([1, 2, 3, 4]);
    expect(traced.some(({ violated }) => violated)).toBe(false);
  });

  test("覚えたルールとして振り返るルールを、並ぶ順に1つずつ示すこと", () => {
    const introduced = steps.flatMap(({ introducedRuleId }) =>
      introducedRuleId === null ? [] : [introducedRuleId],
    );

    expect(introduced).toEqual(hakoiriMusumeTutorial.rules.map(({ id }) => id));
  });

  test("駒を選ばせる手順のほかは、運ぶ駒だけを受け付けること", () => {
    const accepted = [started, afterSwipe, afterPath, afterWidth].map(
      (progress) =>
        [...start.pieces.keys()].filter((pieceIndex) =>
          acceptsHakoiriMusumeTutorialPiece(
            getTutorialSituation(hakoiriMusumeTutorial, progress),
            pieceIndex,
          ),
        ),
    );

    expect(accepted).toEqual([
      [FIRST_SMALL],
      [DETOUR_SMALL],
      [DAUGHTER],
      [...start.pieces.keys()],
    ]);
  });

  test("受け付けない駒を動かそうとしても、進行が変わらないこと", () => {
    const progress = perform(started, hand(DETOUR_SMALL, "right"));

    expect(progress).toBe(started);
  });

  test("ルールを示す前は、ふさがれた向きへ動かそうとしても違反にしないこと", () => {
    const progress = perform(started, [push(FIRST_SMALL, "right")]);

    expect(progress).toBe(started);
  });

  test("空いたマスを通す手順では、着く所へまっすぐには動かせず、回り込む道だけが通じること", () => {
    const { puzzle } = afterSwipe.boardState;

    const blockers = listBlockingPieces(puzzle, DETOUR_SMALL, "up");
    const routes = listOneHandResults(puzzle, DETOUR_SMALL).filter(
      ({ state }) =>
        steps[1]!.goalCells.includes(state.pieces[DETOUR_SMALL]!.cell),
    );

    expect(blockers).toEqual([DAUGHTER]);
    expect(routes.map(({ directions }) => directions)).toEqual([
      ["right", "right", "up"],
    ]);
  });

  test("大きな駒の手順では、両脇の小駒が娘の横をふさぎ、下へだけ動かせること", () => {
    const { puzzle } = afterPath.boardState;

    const blockers = (["left", "right"] as const).flatMap((direction) =>
      listBlockingPieces(puzzle, DAUGHTER, direction),
    );
    const open = hakoiriMusumeDirections.filter((direction) =>
      moveHakoiriMusumePiece(layout, puzzle, DAUGHTER, direction),
    );

    expect(blockers).toEqual([FIRST_SMALL, DETOUR_SMALL]);
    expect(open).toEqual(["down"]);
  });

  test("最後の手順では、どかす先の駒・じゃまな駒・娘の順の3手が要り、動かせる駒が2つ以上あること", () => {
    const { puzzle } = afterWidth.boardState;

    const hands = findFewestHands(puzzle, (state) =>
      steps[3]!.goalCells.includes(state.pieces[DAUGHTER]!.cell),
    );
    const movable = [...puzzle.pieces.keys()].filter(
      (pieceIndex) => listOneHandResults(puzzle, pieceIndex).length > 0,
    );

    expect(hands?.map(({ pieceIndex }) => pieceIndex)).toEqual([
      PARTNER,
      BLOCKER,
      DAUGHTER,
    ]);
    expect(movable.length).toBeGreaterThanOrEqual(2);
  });
});

describe("ふさがれた向きへ動かそうとした一言", () => {
  test.each([
    {
      name: "娘にふさがれた小駒",
      from: afterSwipe,
      action: push(DETOUR_SMALL, "up"),
      expected: {
        headline: "上は娘がふさいでいます",
        detail: "空いたマスを通して動かします",
      },
    },
    {
      name: "小駒にふさがれた娘",
      from: afterPath,
      action: push(DAUGHTER, "right"),
      expected: {
        headline: "右はほかの駒がふさいでいます",
        detail: "動かす先のマスがすべて空いている方へ動かします",
      },
    },
    {
      name: "どかす先がふさがった、娘の下の駒",
      from: afterWidth,
      action: push(BLOCKER, "left"),
      expected: {
        headline: "左はほかの駒がふさいでいます",
        detail: "ふさいでいる駒を先に動かします",
      },
    },
    {
      name: "箱のふちに着いた小駒",
      from: afterWidth,
      action: push(PARTNER, "left"),
      expected: {
        headline: "左は箱のふちがふさいでいます",
        detail: "マスが空いている方へ動かします",
      },
    },
    {
      name: "手を離した後の娘",
      from: released,
      action: push(DAUGHTER, "down"),
      expected: {
        headline: "下はほかの駒がふさいでいます",
        detail: "ふさいでいる駒を先に動かします",
      },
    },
  ])(
    "$name には、何にふさがれたかと直し方を、盤面を変えずに返すこと",
    ({ from, action, expected }) => {
      const progress = perform(from, [action]);
      const message = messageOf(progress);

      expect(progress.boardState.puzzle).toBe(from.boardState.puzzle);
      expect(message).toEqual(expected);
    },
  );

  test("駒を動かさずに離したときの一言は、手順ごとに何をするかを言い、手を離した後は動かし方を言い直すこと", () => {
    const messages = [started, afterSwipe, afterPath, afterWidth, released].map(
      (progress) =>
        describeHakoiriMusumeTutorialStray(
          getTutorialSituation(hakoiriMusumeTutorial, progress),
        ),
    );

    expect(messages).toEqual([
      ...steps.map(({ strayMessage }) => strayMessage),
      {
        headline: "駒を押さえたまま\n動かしたい方へなぞって動かします",
        detail: "娘を出口の前まで運びましょう",
      },
    ]);
  });
});

describe("describeHakoiriMusumeTutorialStep", () => {
  const blockedByExitSmall = perform(blockerCleared, hand(EXIT_SMALL, "up"));

  test.each([
    {
      name: "手順を始めたところ",
      progress: afterWidth,
      expected: steps[3]!.message,
    },
    {
      name: "どかす先が空いていない駒を動かしたところ",
      progress: perform(afterWidth, hand(EXIT_SMALL, "up")),
      expected: {
        headline: "娘の下の縦長の駒は左が2マスとも空くと\n左へどかせます",
        detail: "左をふさいでいる駒を先に動かしましょう",
      },
    },
    {
      name: "関わりのない小駒を動かしたところ",
      progress: perform(afterWidth, hand(FIRST_SMALL, "up")),
      expected: {
        headline: "娘の下の駒は左が2マスとも空くと\n左へどかせます",
        detail: "左をふさいでいる駒を先に動かしましょう",
      },
    },
    {
      name: "左の小駒の上にもう1つの小駒を下ろし、右の小駒を上げたところ",
      progress: perform(afterWidth, [
        ...hand(FIRST_SMALL, "down"),
        ...hand(DETOUR_SMALL, "up"),
      ]),
      expected: {
        headline: "娘を右へ動かして\nほかの駒を動かすマスを空けます",
        detail: null,
      },
    },
    {
      name: "縦長を右へ寄せ、左へ1マス戻しただけでは娘の下から外れないところ",
      progress: perform(afterWidth, [
        ...hand(RIGHT_TALL, "up"),
        ...hand(EXIT_SMALL, "right"),
        ...hand(BLOCKER, "right"),
      ]),
      expected: {
        headline: "この駒を先に動かして\nほかの駒を動かすマスを空けます",
        detail: null,
      },
    },
    {
      name: "左の小駒を下へ動かし、その上にもう1つの小駒を下ろしたところ",
      progress: perform(afterWidth, [
        ...hand(PARTNER, "down"),
        ...hand(FIRST_SMALL, "down", "down"),
      ]),
      expected: {
        headline: "この駒を先に動かして\nほかの駒を動かすマスを空けます",
        detail: null,
      },
    },
    {
      name: "どかす先を空けたところ",
      progress: partnerCleared,
      expected: {
        headline: "娘の下の駒の左が\n2マスとも空いています",
        detail: "娘の下の駒を左へどかしましょう",
      },
    },
    {
      name: "じゃまな駒をどかしたところ",
      progress: blockerCleared,
      expected: {
        headline: "娘の下が2マスとも空いています",
        detail: "娘を下へ動かしましょう",
      },
    },
    {
      name: "じゃまな駒をどかした後に、出口の前の小駒で娘の下をふさいだところ",
      progress: blockedByExitSmall,
      expected: {
        headline: "この駒を娘の下からどかします",
        detail: null,
      },
    },
    {
      name: "娘を上へ戻したところ",
      progress: perform(afterWidth, hand(DAUGHTER, "up")),
      expected: {
        headline: "娘の下の駒は左が2マスとも空くと\n左へどかせます",
        detail: "左をふさいでいる駒を先に動かしましょう",
      },
    },
    {
      name: "娘を上へ動かして下へ戻したところ",
      progress: perform(afterWidth, hand(DAUGHTER, "up", "down")),
      expected: steps[3]!.message,
    },
  ])("$name の盤面に合わせて言い分けること", ({ progress, expected }) => {
    const message = describeHakoiriMusumeTutorialStep(
      getTutorialSituation(hakoiriMusumeTutorial, progress),
      progress.boardState,
    );

    expect(message).toEqual(expected);
  });

  test.each([
    {
      name: "動かす駒に印のある手順",
      progress: afterPath,
      expected: [DAUGHTER],
    },
    {
      name: "駒を選ばせる手順を始めたところ",
      progress: afterWidth,
      expected: [DAUGHTER, PARTNER, BLOCKER, EXIT_SMALL],
    },
    {
      name: "左の小駒を縦に重ねて、もう1つの小駒から動かすことになったところ",
      progress: perform(afterWidth, [
        ...hand(PARTNER, "down"),
        ...hand(FIRST_SMALL, "down", "down"),
      ]),
      expected: [DAUGHTER, FIRST_SMALL],
    },
    {
      name: "じゃまな駒をどかした後に、出口の前の小駒で娘の下をふさいだところ",
      progress: blockedByExitSmall,
      expected: [DAUGHTER, EXIT_SMALL],
    },
    { name: "手を離した後", progress: released, expected: [] },
  ])(
    "$name では、今の盤面で見比べる駒だけを薄めないこと",
    ({ progress, expected }) => {
      const focused = listHakoiriMusumeTutorialFocusPieces(
        getTutorialSituation(hakoiriMusumeTutorial, progress),
        progress.boardState,
      );

      expect(focused.toSorted((a, b) => a - b)).toEqual(expected);
    },
  );
});

/** その盤面と、手順を終えずに1手で行ける盤面。 */
function listDetours(from: Progress): Progress[] {
  const { puzzle } = from.boardState;
  const reached = [...puzzle.pieces.keys()].flatMap((pieceIndex) =>
    listOneHandResults(puzzle, pieceIndex).map(({ directions }) =>
      perform(from, hand(pieceIndex, ...directions)),
    ),
  );
  return [
    from,
    ...reached.filter(({ stepIndex }) => stepIndex === from.stepIndex),
  ];
}

/** 娘を手順の着く所まで真下へ下ろすのを、その駒がふさぐか。 */
function isBelowDaughter(state: HakoiriMusumeState, pieceIndex: number) {
  let lowered = state;
  while (!steps[3]!.goalCells.includes(lowered.pieces[DAUGHTER]!.cell)) {
    const next = moveHakoiriMusumePiece(layout, lowered, DAUGHTER, "down");
    if (!next) {
      return listBlockingPieces(lowered, DAUGHTER, "down").includes(pieceIndex);
    }
    lowered = next;
  }
  return false;
}

const directionByName = {
  左: "left",
  右: "right",
} as const satisfies Record<string, HakoiriMusumeDirection>;

/** 一言が言うことのうち、盤面と印と薄めない駒に合わないもの。 */
function listMismatches(progress: Progress): string[] {
  const { boardState } = progress;
  const { puzzle } = boardState;
  const situation = getTutorialSituation(hakoiriMusumeTutorial, progress);
  const { headline, detail } = describeHakoiriMusumeTutorialStep(
    situation,
    boardState,
  );
  const text = `${headline}${detail ?? ""}`.replaceAll("\n", "");
  const next = findHakoiriMusumeTutorialNextHand(situation, boardState)!;
  const pointed = findHakoiriMusumeTutorialPointedHand(situation, boardState);
  const moved = perform(progress, hand(next.pieceIndex, ...next.directions));
  const movedPuzzle = moved.boardState.puzzle;
  const pushedAside = /([左右])へどかしましょう/.exec(text)?.[1];
  const closedSide = /([左右])をふさいでいる駒を先に/.exec(text)?.[1];
  const checks: Record<string, boolean> = {
    次に動かす駒を薄めない: listHakoiriMusumeTutorialFocusPieces(
      situation,
      boardState,
    ).includes(next.pieceIndex),
    駒を指す一言のときだけ次の手に印を付ける:
      (pointed === next) === (/^この駒/.test(text) || detail === null) &&
      (pointed === null || pointed === next),
    この駒と呼ぶのは娘のほかの駒:
      !text.startsWith("この駒") || next.pieceIndex !== DAUGHTER,
    娘を動かす一言は娘が次の駒:
      !/^娘を|娘を下へ動かしましょう/.test(text) ||
      next.pieceIndex === DAUGHTER,
    娘を下へ動かせば手順を終える:
      !text.includes("娘を下へ動かしましょう") || moved.stepIndex === 4,
    娘の下からどかす駒は娘の下から外れる:
      !text.includes("娘の下からどかします") ||
      !isBelowDaughter(movedPuzzle, next.pieceIndex),
  };
  if (pushedAside === "左" || pushedAside === "右") {
    checks.言われた向きへ1マスで娘の下から外れる =
      next.directions.join() === directionByName[pushedAside] &&
      !isBelowDaughter(movedPuzzle, next.pieceIndex);
  }
  if (closedSide === "左" || closedSide === "右") {
    const direction = directionByName[closedSide];
    checks.ふさぐ駒が次の駒で空ければ娘の下の駒をどかせる = [
      ...puzzle.pieces.keys(),
    ].some((below) => {
      const blockers = listBlockingPieces(puzzle, below, direction);
      const opened: HakoiriMusumeState = {
        pieces: puzzle.pieces.filter((_, index) => !blockers.includes(index)),
      };
      const belowAfter = opened.pieces.indexOf(puzzle.pieces[below]!);
      const aside = moveHakoiriMusumePiece(
        layout,
        opened,
        belowAfter,
        direction,
      );
      return (
        isBelowDaughter(puzzle, below) &&
        blockers.includes(next.pieceIndex) &&
        aside !== null &&
        !isBelowDaughter(aside, belowAfter)
      );
    });
  }
  return Object.entries(checks).flatMap(([name, holds]) =>
    holds ? [] : [`${text}: ${name}`],
  );
}

describe("駒を選ばせる手順の寄り道", () => {
  /** 行ける盤面のすべてを確かめると長くかかるので、手順どおりの盤面と2〜3手それた盤面と、そのどれかから1手の所に絞る。 */
  test("手順の近くのどの盤面でも、一言の指す駒・印・薄めない駒・動かした結果が合うこと", () => {
    const boards = [
      afterWidth,
      partnerCleared,
      blockerCleared,
      perform(afterWidth, [
        ...hand(FIRST_SMALL, "down"),
        ...hand(DETOUR_SMALL, "up"),
      ]),
      perform(afterWidth, [
        ...hand(RIGHT_TALL, "up"),
        ...hand(EXIT_SMALL, "right"),
        ...hand(BLOCKER, "right"),
      ]),
    ].flatMap(listDetours);

    const mismatches = boards.flatMap(listMismatches);

    expect(boards.length).toBeGreaterThan(40);
    expect(mismatches).toEqual([]);
  });
});

describe("手を離した後", () => {
  test("残りにも、じゃまな駒より先にどかす先の駒を動かす手が要ること", () => {
    const hands = findFewestHands(released.boardState.puzzle, isCleared);

    expect(hands?.map(({ pieceIndex }) => pieceIndex)).toEqual([
      RIGHT_TALL,
      EXIT_SMALL,
      DAUGHTER,
    ]);
  });

  /**
   * 駒が動けるかは、箱の内側か、ほかの駒の1つずつと重ならないかだけで決まる。2つの駒のどの置き方でも手を逆へ戻せれば、駒がいくつ
   * あっても戻せるので、どの盤面からも手を離した所へ戻って解ける。
   */
  test("駒を1マス動かした手はどこでも逆向きの1マスで戻せ、どう進めても手詰まりにならないこと", () => {
    const irreversible = pieceKinds.flatMap((movedKind) =>
      pieceKinds.flatMap((otherKind) =>
        listIrreversiblePairSteps(movedKind, otherKind),
      ),
    );

    expect(irreversible).toEqual([]);
  });

  test.each([
    {
      name: "どかす先の駒",
      actions: [],
      pieceIndex: RIGHT_TALL,
      headline: "この駒を先に動かして\nほかの駒を動かすマスを空けます",
    },
    {
      name: "出口の前の駒",
      actions: hand(RIGHT_TALL, "up"),
      pieceIndex: EXIT_SMALL,
      headline: "この駒を出口の前からどかします",
    },
    {
      name: "出口の前まで進める娘",
      actions: [...hand(RIGHT_TALL, "up"), ...hand(EXIT_SMALL, "right")],
      pieceIndex: DAUGHTER,
      headline: "娘を出口の前まで運べます",
    },
  ])(
    "$name を、動かすわけと一緒に手がかりに示すこと",
    ({ actions, pieceIndex, headline }) => {
      const { boardState, ...progress } = perform(released, actions);
      const next = findHakoiriMusumeTutorialNextHand(
        getTutorialSituation(hakoiriMusumeTutorial, {
          ...progress,
          boardState,
        }),
        boardState,
      )!;
      const message = describeHakoiriMusumeTutorialHint(boardState, next);

      expect(next.pieceIndex).toBe(pieceIndex);
      expect(message.headline).toBe(headline);
    },
  );

  test.each([
    {
      name: "1つの向きへよける",
      directions: ["left"],
      headline: "娘を左へ動かして\nほかの駒を動かすマスを空けます",
    },
    {
      name: "曲がってよける",
      directions: ["up", "right"],
      headline: "娘を先に動かして\nほかの駒を動かすマスを空けます",
    },
  ] as const)(
    "$name 娘の手がかりは、ほかの駒のためによけると言うこと",
    ({ directions, headline }) => {
      const message = describeHakoiriMusumeTutorialHint(released.boardState, {
        pieceIndex: DAUGHTER,
        directions,
      });

      expect(message.headline).toBe(headline);
    },
  );

  test("解き終えた盤面では、手がかりに示す手が無いこと", () => {
    const { boardState } = solved;

    const next = findHakoiriMusumeTutorialNextHand(
      getTutorialSituation(hakoiriMusumeTutorial, solved),
      boardState,
    );

    expect(next).toBeNull();
  });
});
