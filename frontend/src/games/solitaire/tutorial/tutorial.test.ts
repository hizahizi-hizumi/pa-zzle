import {
  createSolitaireCard as card,
  getSolitaireCardRank,
  getSolitaireCardSuit,
  SOLITAIRE_CARD_COUNT,
  type SolitaireCard,
  solitaireSuits,
} from "@/games/solitaire/puzzle/card";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import {
  applySolitaireMove,
  listSolitaireMoves,
  type SolitaireMove,
} from "@/games/solitaire/puzzle/rules";
import {
  countSolitaireFoundationCards,
  findSolitaireRunStart,
  isSolitaireCleared,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import {
  _private,
  describeSolitaireTutorialOffStep,
  describeSolitaireTutorialStep,
  findSolitaireTutorialHint,
  getSolitaireTutorialHintMark,
  getSolitaireTutorialProgressRatio,
  getSolitaireTutorialStepMark,
  isSolitaireTutorialHintKept,
  listSolitaireTutorialMoveRequirements,
  SOLITAIRE_TUTORIAL_HAND_OFF_OPERATION_IDS,
  SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT,
  type SolitaireTutorialBoardState,
  type SolitaireTutorialRequirement,
  type SolitaireTutorialRuleId,
  solitaireTutorial,
} from "@/games/solitaire/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

const {
  startState,
  goalState,
  countShortestMovesToClear,
  isReturnFromFoundation,
  nameMovedCards,
} = _private;

type Progress = TutorialProgress<
  SolitaireTutorialRuleId,
  SolitaireTutorialBoardState
>;

function column(columnIndex: number): SolitairePile {
  return { pile: "column", columnIndex };
}

function tap(progress: Progress, pile: SolitairePile): Progress {
  return performTutorialAction(solitaireTutorial, progress, { pile });
}

/** 今の手順の印の山を押す。 */
function tapMark(progress: Progress): Progress {
  const mark = getSolitaireTutorialStepMark(
    getTutorialSituation(solitaireTutorial, progress),
    progress.boardState,
  );
  if (mark === null) {
    throw new Error("印がありません");
  }
  return tap(progress, mark.pile);
}

/** 印の山を、置き元、置き先の順（山札を押す手順は山札）に押し、手順を1つ終える。 */
function finishMarkedStep(progress: Progress): Progress {
  const afterSource = tapMark(progress);
  return afterSource.stepIndex === progress.stepIndex
    ? tapMark(afterSource)
    : afterSource;
}

function startGuiding(): Progress {
  return finishTutorialIntro(startTutorial(solitaireTutorial));
}

/** 印のある手順を `count` 個終えた進行。 */
function progressThroughMarkedSteps(count: number): Progress {
  let progress = startGuiding();
  for (let index = 0; index < count; index += 1) {
    progress = finishMarkedStep(progress);
  }
  return progress;
}

/** 読みの手順で、列3 の Q♦ を組札へ運んで手を離す。 */
function handOffFrom(reading: Progress): Progress {
  return tap(tap(reading, column(2)), { pile: "foundation", suit: "diamonds" });
}

/** 印のある手順を終え、読みの手順で Q♦ を組札へ運んで手を離した進行。 */
function handOff(): Progress {
  return handOffFrom(progressThroughMarkedSteps(markedStepCount));
}

/** 手を離した後に、山札の 9♥・10♥ をめくって組札へ運び、山札と捨て札を空にした進行。 */
function carryStockHearts(free: Progress): Progress {
  return [1, 2].reduce(
    (progress) =>
      tap(tap(tap(progress, { pile: "stock" }), { pile: "waste" }), {
        pile: "foundation",
        suit: "hearts",
      }),
    free,
  );
}

/** ルールに合わない手の後に出す一言。 */
function readViolation(progress: Progress) {
  return getTutorialMessage(solitaireTutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

/** 組札に無い札の数。 */
function countSolitaireLooseCards(state: SolitaireState): number {
  return state.columns.flat().length + state.stock.length + state.waste.length;
}

const markedStepCount = solitaireTutorial.steps.filter(
  (step) => step.move !== null,
).length;
const readingStepIndex = solitaireTutorial.steps.findIndex(
  (step) => step.move === null,
);
const wasteStepIndex = solitaireTutorial.steps.findIndex(
  (step) => step.introducedRuleId === "waste",
);

/** 組札から戻す手を除いた、打てる手。 */
function listForwardMoves(state: SolitaireState): SolitaireMove[] {
  return listSolitaireMoves(state).filter(
    (move) => !isReturnFromFoundation(move),
  );
}

/** `taught` のルールと操作だけで打てる手。 */
function listMovesTaughtBy(
  taught: readonly SolitaireTutorialRequirement[],
): (state: SolitaireState) => SolitaireMove[] {
  return (state) =>
    listSolitaireMoves(state).filter((move) =>
      listSolitaireTutorialMoveRequirements(state, move).every((requirement) =>
        taught.includes(requirement),
      ),
    );
}

const ruleIds: readonly SolitaireTutorialRequirement[] =
  solitaireTutorial.rules.map((rule) => rule.id);

function listForwardTransfers(state: SolitaireState): SolitaireMove[] {
  return listForwardMoves(state).filter((move) => move.kind === "transfer");
}

/** 列の並びを入れ替えても同じ盤面になるので、列を並べ替えて同じ盤面を1つにまとめる。 */
function createStateKey(state: SolitaireState): string {
  return JSON.stringify([
    state.columns.map((cards) => cards.join(",")).sort(),
    state.stock,
    state.waste,
    state.foundations,
  ]);
}

/** `listMoves` の手（決めなければ、組札から戻す手を除いた手）で `start` から届く盤面と、盤面ごとに1手で届く盤面。 */
function exploreForward(
  start: SolitaireState,
  listMoves: (state: SolitaireState) => SolitaireMove[] = listForwardMoves,
) {
  const states = new Map([[createStateKey(start), start]]);
  const nextKeys = new Map<string, string[]>();
  const queue = [start];
  while (queue.length > 0) {
    const state = queue.pop()!;
    const keys: string[] = [];
    for (const move of listMoves(state)) {
      const next = applySolitaireMove(state, move)!;
      const key = createStateKey(next);
      keys.push(key);
      if (!states.has(key)) {
        states.set(key, next);
        queue.push(next);
      }
    }
    nextKeys.set(createStateKey(state), keys);
  }
  return { states, nextKeys };
}

/** `listMoves` の手（決めなければ、組札から戻す手を除いた手）で `start` から届く盤面のうち、そこから解き終えた盤面へ届かない盤面。 */
function listStuckStates(
  start: SolitaireState,
  listMoves?: (state: SolitaireState) => SolitaireMove[],
): SolitaireState[] {
  const { states, nextKeys } = exploreForward(start, listMoves);
  const previousKeys = new Map<string, string[]>();
  for (const [key, keys] of nextKeys) {
    for (const next of keys) {
      previousKeys.set(next, [...(previousKeys.get(next) ?? []), key]);
    }
  }
  const clearable = new Set(
    [...states]
      .filter(([, state]) => isSolitaireCleared(state))
      .map(([key]) => key),
  );
  const queue = [...clearable];
  while (queue.length > 0) {
    for (const previous of previousKeys.get(queue.pop()!) ?? []) {
      if (!clearable.has(previous)) {
        clearable.add(previous);
        queue.push(previous);
      }
    }
  }
  return [...states]
    .filter(([key]) => !clearable.has(key))
    .map(([, state]) => state);
}

function listCards(state: SolitaireState): SolitaireCard[] {
  return [
    ...state.columns.flat(),
    ...state.stock,
    ...state.waste,
    ...solitaireSuits.flatMap((suit) =>
      Array.from(
        { length: state.foundations[suit] },
        (_, index) => solitaireSuits.indexOf(suit) * 13 + index,
      ),
    ),
  ];
}

/** 組札から戻す手を除いて、札を動かせる山の数。手を離した後は本番どおり並びの途中からも動かせるので、その手も数える。 */
function countMovableSources(state: SolitaireState): number {
  return new Set(
    listForwardTransfers(state).map((move) =>
      move.kind === "transfer" ? JSON.stringify(move.source) : "",
    ),
  ).size;
}

/** 列の札が奥から手前まで、数が1つずつ小さく色が交互に変わる1つの並びになっているか。 */
function isEveryColumnOneRun(state: SolitaireState): boolean {
  return state.columns.every((cards) => findSolitaireRunStart(cards) === 0);
}

/** 手を打った山を押す順。組札へ運ぶ手は、運ぶ札のマークの組札を押す。 */
function listMovePresses(
  state: SolitaireState,
  move: SolitaireMove,
): SolitairePile[] {
  if (move.kind !== "transfer") {
    return [{ pile: "stock" }];
  }
  if (move.destination.pile === "column") {
    return [move.source, move.destination];
  }
  const sourceCards =
    move.source.pile === "column"
      ? state.columns[move.source.columnIndex]!
      : state.waste;
  return [
    move.source,
    { pile: "foundation", suit: getSolitaireCardSuit(sourceCards.at(-1)!) },
  ];
}

/** 読みの手順を終えるどの道筋でも届く、手を離したときの進行。動かせる札があるうちは山札をめくれないので、読みを始めた盤面から1手で終える。 */
function listHandOffs(reading: Progress): Progress[] {
  return listForwardTransfers(reading.boardState.state).map((move) =>
    listMovePresses(reading.boardState.state, move).reduce(tap, reading),
  );
}

/** 組札から戻す手を除いて、`start` から解き終えるまでの最短の手数を、近い盤面から全部たどって数える。解けなければ `null`。 */
function countShortestMovesByBreadthFirst(
  start: SolitaireState,
): number | null {
  const seen = new Set([createStateKey(start)]);
  let frontier = [start];
  for (let moveCount = 0; frontier.length > 0; moveCount += 1) {
    if (frontier.some(isSolitaireCleared)) {
      return moveCount;
    }
    const next: SolitaireState[] = [];
    for (const state of frontier) {
      for (const move of listForwardMoves(state)) {
        const after = applySolitaireMove(state, move)!;
        const key = createStateKey(after);
        if (!seen.has(key)) {
          seen.add(key);
          next.push(after);
        }
      }
    }
    frontier = next;
  }
  return null;
}

/** 手がかりの印を押し続けた進行。手がかりは、それで手を打つか、手がかりの置き元と違う札を選ぶまで同じ手を示す。 */
function followHints(start: Progress, pressLimit: number): Progress {
  let progress = start;
  let shown: SolitaireMove | null = null;
  for (
    let press = 0;
    press < pressLimit && progress.phase === "playing";
    press += 1
  ) {
    shown ??= findSolitaireTutorialHint(progress.boardState)!;
    const next = tap(
      progress,
      getSolitaireTutorialHintMark(progress.boardState, shown).pile,
    );
    if (
      !isSolitaireTutorialHintKept(shown, progress.boardState, next.boardState)
    ) {
      shown = null;
    }
    progress = next;
  }
  return progress;
}

/** 組札に無い札のうち数のいちばん小さい札から、組札へ運んでいく。運べる札が出るまでは山札を押す。 */
function clearFromSmallestCard(start: SolitaireState): boolean {
  let state = start;
  for (let turn = 0; turn < 5000 && !isSolitaireCleared(state); turn += 1) {
    const looseCards = [
      ...state.columns.flat(),
      ...state.stock,
      ...state.waste,
    ];
    const smallestRank = Math.min(...looseCards.map(getSolitaireCardRank));
    const moves = listSolitaireMoves(state);
    const move =
      moves.find(
        (candidate) =>
          candidate.kind === "transfer" &&
          candidate.destination.pile === "foundation" &&
          candidate.source.pile !== "foundation" &&
          getSolitaireCardRank(
            (candidate.source.pile === "column"
              ? state.columns[candidate.source.columnIndex]!
              : state.waste
            ).at(-1)!,
          ) === smallestRank,
      ) ?? moves.find((candidate) => candidate.kind !== "transfer");
    if (move === undefined) {
      return false;
    }
    state = applySolitaireMove(state, move)!;
  }
  return isSolitaireCleared(state);
}

/** 決まった種から、毎回同じ順に並ぶ 0 以上 1 未満の数。 */
function createRandom(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 1103515245 + 12345) % 2147483648;
    return value / 2147483648;
  };
}

/**
 * 手を離した盤面から、組札から戻す手を含めて届く盤面。全部は数え切れないので、近い盤面から `limit` まで集め、
 * さらに、組札から戻せるときは半分の割合で戻す手を選ぶ道筋を `walkLength` 手たどって、組札を深く崩した盤面も集める。
 */
function sampleStatesWithReturns(
  starts: readonly SolitaireState[],
  limit: number,
  walkLength = 300,
): SolitaireState[] {
  const seen = new Map(starts.map((state) => [createStateKey(state), state]));
  const queue = [...starts];
  while (queue.length > 0 && seen.size < limit) {
    const state = queue.shift()!;
    for (const move of listSolitaireMoves(state)) {
      const next = applySolitaireMove(state, move)!;
      const key = createStateKey(next);
      if (!seen.has(key)) {
        seen.set(key, next);
        queue.push(next);
      }
    }
  }
  const random = createRandom(1);
  for (const start of starts) {
    let state = start;
    for (let move = 0; move < walkLength; move += 1) {
      const moves = listSolitaireMoves(state);
      const returns = moves.filter(isReturnFromFoundation);
      const choices = returns.length > 0 && random() < 0.5 ? returns : moves;
      state = applySolitaireMove(
        state,
        choices[Math.floor(random() * choices.length)]!,
      )!;
      seen.set(createStateKey(state), state);
    }
  }
  return [...seen.values()];
}

describe("solitaireTutorial", () => {
  describe("盤面", () => {
    test("始めの盤面に52枚の札を1枚ずつ置くこと", () => {
      const cards = new Set(listCards(startState));

      expect(cards.size).toBe(SOLITAIRE_CARD_COUNT);
    });

    test("解き終えた盤面を、4つの組札にKまで積み上げた盤面にすること", () => {
      const cleared = isSolitaireCleared(goalState);

      expect(cleared).toBe(true);
    });
  });

  describe("手を引く間", () => {
    const states = Array.from({ length: markedStepCount + 1 }, (_, count) =>
      progressThroughMarkedSteps(count),
    );

    test("印の山を順に押すと、どの手順も1手で終わり、印を付けない読みの手順まで進むこと", () => {
      const stepIndices = states.map((progress) => progress.stepIndex);

      expect(stepIndices).toEqual(
        Array.from({ length: markedStepCount + 1 }, (_, index) => index),
      );
      expect(markedStepCount).toBe(readingStepIndex);
    });

    test("操作を教える手の後も、解き終えた盤面へ届くこと", () => {
      const remaining = countShortestMovesToClear(states[1]!.boardState.state);

      expect(remaining).not.toBeNull();
    });

    test("どの手順の手も、それまでに伝えたルールだけで打てること", () => {
      const unearned = solitaireTutorial.steps.flatMap((step, index) => {
        if (step.move === null) {
          return [];
        }
        const before = states[index]!;
        const earned: readonly SolitaireTutorialRequirement[] =
          before.earnedRuleIds;
        return listSolitaireTutorialMoveRequirements(
          before.boardState.state,
          step.move,
        ).filter((requirement) => !earned.includes(requirement));
      });

      expect(unearned).toEqual([]);
    });

    test("印の手を打つ途中（置き元を選んだ盤面）は、札を動かさず、ルールに合わない手にならず、手順で動かす札だけを選んで囲むこと", () => {
      // 選んで囲む札は、列なら動かせる並び全体、捨て札ならいちばん上の1枚。手順で動かす札より多く囲むと、
      // まだ伝えていない「並びをまとめて動かす」や「並びの一部だけを動かす」を見せてしまう。
      const midway = solitaireTutorial.steps.flatMap((step, index) => {
        const move = step.move;
        if (move?.kind !== "transfer") {
          return [];
        }
        const before = states[index]!;
        const selected = tapMark(before);
        const { source } = move;
        const cards =
          source.pile === "column"
            ? before.boardState.state.columns[source.columnIndex]!
            : before.boardState.state.waste;
        return [
          {
            stepIndex: selected.stepIndex - index,
            sameCards: selected.boardState.state === before.boardState.state,
            violated: selected.violated,
            selectedSource: selected.boardState.selectedSource,
            selectedCount:
              source.pile === "column"
                ? cards.length - findSolitaireRunStart(cards)
                : 1,
          },
        ];
      });

      expect(midway.length).toBeGreaterThan(0);
      expect(midway).toEqual(
        solitaireTutorial.steps.flatMap((step) =>
          step.move?.kind === "transfer"
            ? [
                {
                  stepIndex: 0,
                  sameCards: true,
                  violated: false,
                  selectedSource: step.move.source,
                  selectedCount: step.move.cardCount,
                },
              ]
            : [],
        ),
      );
    });

    test("手を引く間と読みの手順の盤面には、並びのいちばん手前の札だけを組札へ運ぶ手が無いこと", () => {
      // 手を離すときに伝える操作なので、それより前には打てる盤面を作らない。
      const early = states.flatMap((progress) => {
        const state = progress.boardState.state;
        return listSolitaireMoves(state).filter((move) =>
          listSolitaireTutorialMoveRequirements(state, move).includes(
            "front-card",
          ),
        );
      });

      expect(early).toEqual([]);
    });

    test("教えるルールのそれぞれが、どれかの手順の手の決め手になること", () => {
      const used = new Set(
        solitaireTutorial.steps.flatMap((step, index) =>
          step.move === null
            ? []
            : listSolitaireTutorialMoveRequirements(
                states[index]!.boardState.state,
                step.move,
              ),
        ),
      );

      expect([...used].sort()).toEqual(
        solitaireTutorial.rules.map((rule) => rule.id).sort(),
      );
    });

    test.each(
      solitaireTutorial.steps.flatMap((step, index) =>
        step.move === null ? [] : [[index + 1] as const],
      ),
    )(
      "%i番目の手順では、印の無い札のある列を押しても盤面を変えないこと",
      (stepNumber) => {
        const before = states[stepNumber - 1]!;
        const mark = getSolitaireTutorialStepMark(
          getTutorialSituation(solitaireTutorial, before),
          before.boardState,
        )!;
        const otherColumn = before.boardState.state.columns.findIndex(
          (cards, columnIndex) =>
            cards.length > 0 &&
            !(
              mark.pile.pile === "column" &&
              mark.pile.columnIndex === columnIndex
            ),
        );

        const after = tap(before, column(otherColumn));

        expect(after).toBe(before);
      },
    );
  });

  describe("列の札を動かす手順で、印の札を選んだまま捨て札を押した場合", () => {
    const cases = solitaireTutorial.steps.flatMap((step, index) =>
      step.move?.kind === "transfer" && step.move.source.pile === "column"
        ? [[index + 1, tapMark(progressThroughMarkedSteps(index))] as const]
        : [],
    );

    test.each(cases)("%i番目の手順では、盤面を変えないこと", (_, selected) => {
      const after = tap(selected, { pile: "waste" });

      expect(after).toBe(selected);
    });
  });

  describe("空いた列のルールを伝える前に、選んだ並びで空いた列を押した場合", () => {
    const stackStep = progressThroughMarkedSteps(1);
    const selected = tapMark(stackStep);

    test("ルールに合わない手とせず、盤面を変えないこと", () => {
      const after = tap(selected, column(5));

      expect(after).toBe(selected);
    });
  });

  describe("列に重ねるルールを伝えた後に、重ねられない列を押した場合", () => {
    const runStep = progressThroughMarkedSteps(2);
    const selected = tapMark(runStep);

    test("選んだまま、ルールに合わない手として、並びの始まりの札と置き先の札で何に当たったかを言うこと", () => {
      // Q♣・J♥ の並びを列3 の Q♥ に置こうとする。丸ごと動かすと Q♣ が Q♥ に重なるので、数に当たる。
      const after = tap(selected, column(2));

      const message = readViolation(after);

      expect(after.violated).toBe(true);
      expect(after.boardState.selectedSource).toEqual(column(1));
      expect(message.headline).toBe(
        "Q♣はQ♥の上に置けません\n数が1つ小さい札だけ置けます",
      );
    });
  });

  describe("操作を教える手順で置き元を選んだ場合", () => {
    const selected = tapMark(startGuiding());

    test("一言を、置き先を押す一言に替えること", () => {
      const step = solitaireTutorial.steps[0]!;

      const message = describeSolitaireTutorialStep(step, selected.boardState);

      expect(message).toBe(step.destinationMessage);
    });

    test("手順に無い山を押したときの一言を、置き先を押す一言にすること", () => {
      const step = solitaireTutorial.steps[0]!;

      const before = describeSolitaireTutorialOffStep(
        step,
        startGuiding().boardState,
        column(1),
      );
      const after = describeSolitaireTutorialOffStep(
        step,
        selected.boardState,
        column(1),
      );

      expect(before).toBe(step.offStepMessage);
      expect(after).toBe(step.destinationOffStepMessage);
    });

    test("選んだ置き元をもう一度押すと、選ぶのをやめること", () => {
      const after = tap(selected, column(0));

      expect(after.boardState.selectedSource).toBeNull();
    });
  });

  describe.each(["hearts", "diamonds", "clubs"] as const)(
    "操作を教える手順で、Q♠ を選んだまま印の無い %s の組札を押した場合",
    (suit) => {
      const selected = tapMark(startGuiding());

      test("運ばずに、盤面を変えないこと", () => {
        const after = tap(selected, { pile: "foundation", suit });

        expect(after).toBe(selected);
      });
    },
  );

  describe("空いた列の手順で、並びを選んだまま印の無い空いた列を押した場合", () => {
    const kingStep = progressThroughMarkedSteps(3);
    const selected = tapMark(kingStep);

    test("動かさずに、盤面を変えず、いちばん左の空いた列をタップすると言うこと", () => {
      const after = tap(selected, column(5));

      const message = describeSolitaireTutorialOffStep(
        solitaireTutorial.steps[3]!,
        selected.boardState,
        column(5),
      );

      expect(after).toBe(selected);
      expect(message.headline).toBe(
        "いちばん左の空いた列をタップして\nK♣とQ♥の並びを置きます",
      );
    });

    test("違反の直し方でも、いちばん左の空いた列を言うこと", () => {
      // 並びを列1 の J♥ に置こうとする。
      const after = tap(selected, column(0));

      const message = getTutorialMessage(solitaireTutorial, after, {
        entry: "home",
        violationSettled: true,
      });

      expect(message.detail).toBe(
        "K♣とQ♥の並びをいちばん左の空いた列に置きます",
      );
    });
  });

  test("空いた列へ置く手順の置き先は、どれもいちばん左の空いた列であること", () => {
    const destinations = solitaireTutorial.steps.flatMap((step, index) => {
      const move = step.move;
      if (move?.kind !== "transfer" || move.destination.pile !== "column") {
        return [];
      }
      const { columns } = progressThroughMarkedSteps(index).boardState.state;
      return columns[move.destination.columnIndex]!.length === 0
        ? [
            {
              destination: move.destination.columnIndex,
              leftmostEmpty: columns.findIndex((cards) => cards.length === 0),
            },
          ]
        : [];
    });

    expect(destinations.length).toBeGreaterThanOrEqual(2);
    expect(
      destinations.every(
        ({ destination, leftmostEmpty }) => destination === leftmostEmpty,
      ),
    ).toBe(true);
  });

  describe("読みの手順", () => {
    const reading = progressThroughMarkedSteps(markedStepCount);
    const readingStep = solitaireTutorial.steps[readingStepIndex]!;

    test("印を付けず、組札へ運ぶか列に置く手が2通り以上あり、山札にも札があること", () => {
      const mark = getSolitaireTutorialStepMark(
        getTutorialSituation(solitaireTutorial, reading),
        reading.boardState,
      );

      expect(mark).toBeNull();
      expect(
        listForwardTransfers(reading.boardState.state).length,
      ).toBeGreaterThanOrEqual(2);
      expect(reading.boardState.state.stock.length).toBeGreaterThan(0);
    });

    test("読み（動かせる札を先に動かし、無くなったら山札をめくる）が、伝えたルールで打てる手のうち札を動かす手に決めること", () => {
      // 伝えたルールだけでは、山札をめくる手も、組札へ運ぶか列に置く手も打てる。
      const state = reading.boardState.state;
      const allowedByRules = listMovesTaughtBy(reading.earnedRuleIds)(state);

      const afterDraw = tap(reading, { pile: "stock" });

      expect(allowedByRules).toContainEqual({ kind: "draw" });
      expect(allowedByRules.some((move) => move.kind === "transfer")).toBe(
        true,
      );
      expect(afterDraw).toBe(reading);
      expect(
        listHandOffs(reading).every(
          (progress) => progress.stepIndex === solitaireTutorial.steps.length,
        ),
      ).toBe(true);
    });

    test("動かせる札があるうちに山札を押すと、めくらずに盤面を変えず、山札をめくる前に動かせる札を探すよう勧めること", () => {
      const after = tap(reading, { pile: "stock" });

      const message = describeSolitaireTutorialOffStep(
        readingStep,
        reading.boardState,
        { pile: "stock" },
      );

      expect(after).toBe(reading);
      expect(message.headline).toBe(
        "山札をめくる前に\n動かせる札を探してみましょう",
      );
    });

    test("動かせる札が無ければ、山札を押すと本番と同じく1枚めくり、手順を続けること", () => {
      // 動かせる札の無い盤面にして確かめる。列は奥の K♥ だけで、♥ の組札は 8 なので、K♥ はどこにも置けない。
      const stuck: Progress = {
        ...reading,
        boardState: {
          ...reading.boardState,
          state: {
            ...reading.boardState.state,
            columns: [[card("hearts", 13)], [], [], [], [], [], []],
          },
        },
      };

      const after = tap(stuck, { pile: "stock" });

      expect(after.boardState.state.waste).toHaveLength(1);
      expect(after.stepIndex).toBe(reading.stepIndex);
    });

    test("並びの途中から動かす手で2つの列の間を行き来できるだけなら、山札を押すと1枚めくること", () => {
      // 列を K♣・Q♥ と K♠ だけにし、♠ の組札を J にして K♠ を組札へ運べないようにする。Q♥ は K♣ と K♠ の間を行き来できる。
      const shuttling: Progress = {
        ...reading,
        boardState: {
          ...reading.boardState,
          state: {
            ...reading.boardState.state,
            columns: [
              [card("clubs", 13), card("hearts", 12)],
              [card("spades", 13)],
              [],
              [],
              [],
              [],
              [],
            ],
            foundations: {
              ...reading.boardState.state.foundations,
              spades: 11,
            },
          },
        },
      };

      const after = tap(shuttling, { pile: "stock" });

      expect(
        listForwardTransfers(shuttling.boardState.state).length,
      ).toBeGreaterThan(0);
      expect(after.boardState.state.waste).toHaveLength(1);
      expect(after.stepIndex).toBe(reading.stepIndex);
    });

    test.each([
      // 列4 の K♣・Q♥ を選び、列2 の K♠ を押す。Q♥ だけが K♠ に重なる。
      ["Q♥ を K♠ の上へ", 3, 1, 1],
      // 列1 の K♥・Q♣・J♥ を選び、列5 の K♦ を押す。Q♣・J♥ だけが K♦ に重なる。
      ["Q♣・J♥ を K♦ の上へ", 0, 4, 2],
    ] as const)(
      "本番と同じく、並びの途中から動かす手（%s）でも、動かして手を離すこと",
      (_, sourceIndex, destinationIndex, movedCount) => {
        const after = tap(
          tap(reading, column(sourceIndex)),
          column(destinationIndex),
        );

        expect(after.stepIndex).toBe(solitaireTutorial.steps.length);
        expect(after.boardState.state.columns[sourceIndex]).toHaveLength(
          reading.boardState.state.columns[sourceIndex]!.length - movedCount,
        );
      },
    );

    test("組札の札を選ぼうとすると、選ばずに盤面を変えず、列にある動かせる札を運ぶか置くと言うこと", () => {
      const after = tap(reading, { pile: "foundation", suit: "spades" });

      const message = describeSolitaireTutorialOffStep(
        readingStep,
        reading.boardState,
        { pile: "foundation", suit: "spades" },
      );

      expect(after).toBe(reading);
      expect(message).toBe(readingStep.offStepMessage);
    });

    test("何も選ばずに空いた列を押すと、盤面を変えず、列にある動かせる札を運ぶか置くと言うこと", () => {
      const after = tap(reading, column(5));

      const message = describeSolitaireTutorialOffStep(
        readingStep,
        reading.boardState,
        column(5),
      );

      expect(after).toBe(reading);
      expect(message).toBe(readingStep.offStepMessage);
    });

    test("札を選んだまま捨て札を押すと、選んだまま、ルールに合わない手として、捨て札に置けないことと直し方を言うこと", () => {
      // 列3 の Q♦ を選んで、空の捨て札を押す。
      const after = tap(tap(reading, column(2)), { pile: "waste" });

      expect(after.violated).toBe(true);
      expect(after.boardState.selectedSource).toEqual(column(2));
      expect(readViolation(after)).toEqual({
        headline: "Q♦は捨て札に置けません\n捨て札には山札の札だけ重なります",
        detail: "Q♦を組札へ運びます",
      });
    });

    test("動かせる札を選んで置くと、手を離すこと", () => {
      const after = handOff();

      expect(after.stepIndex).toBe(solitaireTutorial.steps.length);
    });

    test("組札から戻す手を除いて、読みを始める盤面で打てるどの手で終えても、手を離すこと", () => {
      const handOffs = listHandOffs(reading);

      expect(
        handOffs.every(
          (progress) => progress.stepIndex === solitaireTutorial.steps.length,
        ),
      ).toBe(true);
    });
  });

  describe("空いた列のルールを伝える手順", () => {
    test("印のKが空いた列に置けるのは奥に札があるからだと、置けることで補足に言うこと", () => {
      const kingStep = solitaireTutorial.steps.find(
        (step) => step.introducedRuleId === "king",
      )!;

      expect(kingStep.message.detail).toBe(
        "列のKはK♣のように奥に札があるときだけ\n空いた列に置けます",
      );
    });
  });

  describe("置けない置き先を押した場合", () => {
    const reading = progressThroughMarkedSteps(markedStepCount);

    test("手を引く手順では、印の置き先へ置く直し方を言うこと", () => {
      // 列に重ねる手順で、Q♥ を列2 の J♥ に置こうとする。
      const stack = tap(tapMark(progressThroughMarkedSteps(1)), column(1));
      // 並びの手順で、Q♣・J♥ を列3 の Q♥ に置こうとする。
      const run = tap(tapMark(progressThroughMarkedSteps(2)), column(2));

      expect(readViolation(stack).detail).toBe("Q♥をK♣の上に置きます");
      expect(readViolation(run).detail).toBe("Q♣とJ♥の並びをK♥の上に置きます");
    });

    test.each([
      // 読みの手順で、Q♦ を列5 の K♦ に置こうとする。数は合うが色が同じ。
      [
        "色",
        column(2),
        column(4),
        "Q♦はK♦の上に置けません\n色が違う札だけ置けます",
      ],
      // 読みの手順で、Q♦ を空いた列へ置こうとする。
      [
        "空いた列",
        column(2),
        column(5),
        "Q♦は空いた列に置けません\nKかKから始まる並びだけ置けます",
      ],
      // 読みの手順で、K♥・Q♣・J♥ の列1 を♥の組札へ運ぼうとする。いちばん手前の J♥ は、組札の8の次の9♥でない。
      [
        "組札",
        column(0),
        { pile: "foundation", suit: "hearts" } as const,
        "J♥は♥の組札へ運べません\n♥の組札には次に9♥を運べます",
      ],
    ] as const)(
      "%sのルールに当たったときは、動かそうとした札と置き先を今の盤面の札で言うこと",
      (_, source, destination, headline) => {
        const after = tap(tap(reading, source), destination);

        expect(after.violated).toBe(true);
        expect(readViolation(after).headline).toBe(headline);
      },
    );

    describe("列のいちばん奥にあるKを空いた列へ動かそうとした場合", () => {
      test("選んだまま盤面を変えず、何に当たったかを言い、Kを組札へ運べるなら組札へ運ぶ直し方を言うこと", () => {
        // 読みの手順で、K♠ だけの列2 を空いた列へ動かそうとする。
        const selected = tap(reading, column(1));
        const after = tap(selected, column(5));

        expect(after.violated).toBe(true);
        expect(after.boardState.state).toBe(selected.boardState.state);
        expect(after.boardState.selectedSource).toEqual(column(1));
        expect(readViolation(after)).toEqual({
          headline:
            "K♠は空いた列に置けません\n列のKは奥に札があるときだけ置けます",
          detail: "K♠を組札へ運びます",
        });
      });

      test("選んだ札をどこにも置けず、捨て札が空なら、選択を外す直し方を言うこと", () => {
        // K♠ を組札へ運んで手を離し、K♣・Q♥ の列4 を空いた列へ動かそうとする。
        const free = tap(tap(reading, column(1)), {
          pile: "foundation",
          suit: "spades",
        });
        const after = tap(tap(free, column(3)), column(5));

        expect(after.boardState.state.waste).toEqual([]);
        expect(readViolation(after)).toEqual({
          headline:
            "K♣は空いた列に置けません\n列のKは奥に札があるときだけ置けます",
          detail: "選んだ札をもう一度タップして選択を外します",
        });
      });
    });

    test("Kを選んで列の札に重ねようとしたときは、Kを置ける組札か空いた列を言うこと", () => {
      // 手を離した後に、K♠ を列4 の Q♥ に置こうとする。
      const ontoQueen = tap(tap(handOff(), column(1)), column(3));
      // 捨て札の札を動かす手順で、捨て札の K♦ を列1 の J♥ に置こうとする。
      const ontoJack = tap(
        tapMark(progressThroughMarkedSteps(wasteStepIndex)),
        column(0),
      );

      expect(readViolation(ontoQueen).detail).toBe("K♠を組札へ運びます");
      expect(readViolation(ontoJack).detail).toBe(
        "K♦をいちばん左の空いた列に置きます",
      );
    });

    describe("選んだ並びの一部だけを動かす手を直し方に言う場合", () => {
      test("列の札に重ねるときは、動かす札に「だけ」を付けて、重ねる札を言うこと", () => {
        // 手を離した後に、K♣・Q♥ の列4 を列1 の J♥ に置こうとする。Q♥ だけなら K♠ に重ねられる。
        const after = tap(tap(handOff(), column(3)), column(0));

        expect(readViolation(after)).toEqual({
          headline: "K♣はJ♥の上に置けません\n数が1つ小さい札だけ置けます",
          detail: "Q♥だけをK♠の上に置きます",
        });
      });

      test("並びの一部を列の札に重ねるときは、動かす2枚に「だけ」を付けること", () => {
        // 手を離した後に、K♥・Q♣・J♥ の列1 を空いた列へ動かそうとする。Q♣・J♥ だけなら K♦ に重ねられる。
        const after = tap(tap(handOff(), column(0)), column(5));

        expect(readViolation(after).detail).toBe(
          "Q♣とJ♥だけをK♦の上に置きます",
        );
      });

      describe("手を離した後に 9♥・10♥ を組札へ運び、K♥・Q♣・J♥ の列1 を選んだ場合", () => {
        const hearts = carryStockHearts(handOff());
        const selected = tap(hearts, column(0));

        test("組札へ運ぶときは、いちばん手前の札に「だけ」を付けること", () => {
          // 列1 を空いた列へ動かそうとする。
          const after = tap(selected, column(2));

          expect(hearts.boardState.state.foundations.hearts).toBe(10);
          expect(readViolation(after).detail).toBe("J♥だけを組札へ運びます");
        });
      });

      test.each([
        // K♣・Q♥ の列4 を列3 の Q♦ に置こうとする。Q♥ だけなら K♠ に重ねられる。
        ["K♣・Q♥ を Q♦ の上へ", 3, 2, "Q♥だけをK♠の上に置きます"],
        // K♥・Q♣・J♥ の列1 を空いた列へ動かそうとする。Q♣・J♥ だけなら K♦ に重ねられる。
        ["K♥・Q♣・J♥ を空いた列へ", 0, 5, "Q♣とJ♥だけをK♦の上に置きます"],
      ] as const)(
        "読みの手順（%s）でも、並びの一部を列の札に重ねる直し方を言うこと",
        (_, sourceIndex, destinationIndex, detail) => {
          const after = tap(
            tap(reading, column(sourceIndex)),
            column(destinationIndex),
          );

          expect(after.violated).toBe(true);
          expect(readViolation(after).detail).toBe(detail);
        },
      );
    });

    test("直し方で動かす札は、1枚なら札を、2枚なら2枚を、3枚以上なら並びのいちばん奥と手前の札を言い、選んだ札の一部なら「だけ」を付けること", () => {
      const cards = [card("clubs", 13), card("hearts", 12), card("spades", 11)];

      const whole = [1, 2, 3].map((count) =>
        nameMovedCards(cards.slice(0, count), count),
      );
      const part = [1, 2, 3].map((count) =>
        nameMovedCards(cards.slice(0, count), 4),
      );

      expect(whole).toEqual(["K♣", "K♣とQ♥の並び", "K♣からJ♠までの並び"]);
      expect(part).toEqual(["K♣だけ", "K♣とQ♥だけ", "K♣からJ♠までだけ"]);
    });
  });

  describe("手を離した後", () => {
    const reading = progressThroughMarkedSteps(markedStepCount);
    const handOffStates = listHandOffs(reading).map(
      (progress) => progress.boardState.state,
    );

    test("読みの手順をどの道筋で終えても、手を離した盤面に動かせる札が2枚以上あり、山札にも札が残ること", () => {
      const fewest = Math.min(...handOffStates.map(countMovableSources));

      expect(fewest).toBeGreaterThanOrEqual(2);
      expect(handOffStates.every((state) => state.stock.length > 0)).toBe(true);
    });

    test("組札から戻さない手だけでどう進めても、解き終えた盤面へ届くこと", () => {
      const stuck = listStuckStates(reading.boardState.state);

      expect(stuck).toEqual([]);
    });

    test("伝えたルールと、手を離すときに伝える操作だけでどう進めても、解き終えた盤面へ届くこと", () => {
      // 並びの途中から列へ動かす手と、組札から戻す手は、遊び方に任せるので使わない。
      const listTaughtMoves = listMovesTaughtBy([
        ...ruleIds,
        ...SOLITAIRE_TUTORIAL_HAND_OFF_OPERATION_IDS,
      ]);

      const stuck = handOffStates.flatMap((state) =>
        listStuckStates(state, listTaughtMoves),
      );

      expect(stuck).toEqual([]);
    });

    test("伝えたルールだけでは、並びのいちばん手前の札を組札へ運べず、どう進めても解き終えられないこと", () => {
      const listRuleMoves = listMovesTaughtBy(ruleIds);

      const cleared = handOffStates.filter((state) =>
        [...exploreForward(state, listRuleMoves).states.values()].some(
          isSolitaireCleared,
        ),
      );

      expect(SOLITAIRE_TUTORIAL_HAND_OFF_OPERATION_IDS).toEqual(["front-card"]);
      expect(cleared).toEqual([]);
    });

    describe("9♥・10♥ を組札へ運び、K♥・Q♣・J♥ の列1 を選んだ場合", () => {
      const selected = tap(carryStockHearts(handOff()), column(0));

      test("手を離すときの一言で、並びを選んで組札を押すと、いちばん手前の札だけを運ぶと伝え、そのとおりに運ぶこと", () => {
        const after = tap(selected, { pile: "foundation", suit: "hearts" });

        expect(solitaireTutorial.freePlay.detail).toBe(
          "並びを選択して組札をタップすると\nいちばん手前の札だけを運べます",
        );
        expect(selected.boardState.selectedSource).toEqual(column(0));
        expect(after.boardState.state.columns[0]).toEqual([
          card("hearts", 13),
          card("clubs", 12),
        ]);
        expect(after.boardState.state.foundations.hearts).toBe(11);
      });
    });

    /**
     * 組札から何回戻しても手詰まりにならないことを、次の3つで確かめる。届く盤面は数え切れないので、2つ目と3つ目は、
     * 手を離した盤面の近くと、組札から戻す手を多く選ぶ道筋の先の盤面で確かめる。
     * - 手を離した盤面では、どの列も奥から手前まで1つの並びになっている。
     * - 1つの並びの列に置けるのは、手前の札に重なる札か、空いた列への K から始まる並びだけなので、組札から戻す手を含むどの手を打っても、
     *   どの列も1つの並びのままになる。
     * - どの列も1つの並びなら、組札に無い札のうち数のいちばん小さい札は、列のいちばん手前か、山札・捨て札にある（手前に重なる札は
     *   数がもっと小さいので無い）。その札のマークの組札は1つ前の数まで積んであるので、列からはそのまま、山札・捨て札からはめくって
     *   いけば運べる。これを繰り返すと解き終える。
     */
    describe("組札から何回戻しても", () => {
      const sampled = sampleStatesWithReturns(handOffStates, 3000);

      test("手を離した盤面では、どの列も奥から手前まで1つの並びになっていること", () => {
        expect(handOffStates.every(isEveryColumnOneRun)).toBe(true);
      });

      test("組札から戻す手を含めて届く盤面でも、どの列も1つの並びのままであること", () => {
        const returned = sampled.filter(
          (state) =>
            countSolitaireLooseCards(state) >
            countSolitaireLooseCards(handOffStates[0]!),
        );

        expect(returned.length).toBeGreaterThan(0);
        expect(sampled.every(isEveryColumnOneRun)).toBe(true);
      });

      test("その盤面のどこからでも、数のいちばん小さい札から組札へ運んでいくと解き終えること", () => {
        const stuck = sampled.filter((state) => !clearFromSmallestCard(state));

        expect(stuck).toEqual([]);
      });
    });

    test("本番と同じく、どの組札を押しても札のマークの組札へ運ぶこと", () => {
      // 列2 の K♠ を選び、♥ の組札を押す。
      const after = tap(tap(handOff(), column(1)), {
        pile: "foundation",
        suit: "hearts",
      });

      expect(after.boardState.state.foundations.spades).toBe(13);
    });

    test("本番と同じく、動かせる札があっても山札をめくれること", () => {
      const free = handOff();

      const after = tap(free, { pile: "stock" });

      expect(
        listForwardTransfers(free.boardState.state).length,
      ).toBeGreaterThan(0);
      expect(after.boardState.state.waste).toHaveLength(1);
    });

    test("山札を押さずに札を動かすだけでは、解き終えられないこと", () => {
      const state = reading.boardState.state;
      const seen = new Set([createStateKey(state)]);
      const queue = [state];
      let cleared = false;
      while (queue.length > 0 && !cleared) {
        const current = queue.pop()!;
        cleared = isSolitaireCleared(current);
        for (const move of listForwardTransfers(current)) {
          const next = applySolitaireMove(current, move)!;
          const key = createStateKey(next);
          if (!seen.has(key)) {
            seen.add(key);
            queue.push(next);
          }
        }
      }

      expect(cleared).toBe(false);
    });
  });

  describe("手を離した後に、札を選ぶことも動かすこともできない山を押した場合", () => {
    const free = handOff();
    const cases = [
      // 列1 の K♥・Q♣・J♥ を選んで、空の捨て札を押す。
      [
        "並びを選んだまま捨て札",
        tap(free, column(0)),
        { pile: "waste" },
        {
          headline:
            "K♥からJ♥までの並びは捨て札に置けません\n捨て札には山札の札だけ重なります",
          detail: "Q♣とJ♥だけをK♦の上に置きます",
        },
      ],
      // ♠ の組札の Q♠ を選んで、♥ の組札を押す。
      [
        "組札の札を選んだままほかの組札",
        tap(free, { pile: "foundation", suit: "spades" }),
        { pile: "foundation", suit: "hearts" },
        {
          headline: "Q♠はもう♠の組札にあります",
          detail: "Q♠をK♦の上に置きます",
        },
      ],
      [
        "何も選ばずに空いた列",
        free,
        column(5),
        {
          headline: "空いた列には選択できる札がありません",
          detail: "動かす札をタップして選択します",
        },
      ],
      [
        "何も選ばずに空の捨て札",
        free,
        { pile: "waste" },
        {
          headline: "捨て札には選択できる札がありません",
          detail: "動かす札をタップして選択します",
        },
      ],
    ] as const satisfies readonly (readonly [
      string,
      Progress,
      SolitairePile,
      { headline: string; detail: string },
    ])[];

    test.each(cases)(
      "%sを押すと、選びをそのままに、ルールに合わない手として、何に当たったかと直し方を言うこと",
      (_, before, pile, message) => {
        const after = tap(before, pile);

        expect(after.violated).toBe(true);
        expect(after.boardState.state).toBe(before.boardState.state);
        expect(after.boardState.selectedSource).toEqual(
          before.boardState.selectedSource,
        );
        expect(readViolation(after)).toEqual(message);
      },
    );

    describe("山札にも捨て札にも札が無い場合", () => {
      const emptied = carryStockHearts(free);

      test("山札を押すと、ルールに合わない手として、札が無いことを言うこと", () => {
        const after = tap(emptied, { pile: "stock" });

        expect(emptied.boardState.state.stock).toEqual([]);
        expect(emptied.boardState.state.waste).toEqual([]);
        expect(after.violated).toBe(true);
        expect(readViolation(after)).toEqual({
          headline: "山札にも捨て札にも札がありません",
          detail: "動かす札をタップして選択します",
        });
      });
    });

    describe("手を離した後のどの盤面（組札から戻した盤面を含む）で、どの札を選んでいる場合", () => {
      const reading = progressThroughMarkedSteps(markedStepCount);
      const handOffStates = listHandOffs(reading).map(
        (progress) => progress.boardState.state,
      );
      // 手を離した盤面の近くの、組札から戻した盤面を含む標本。山札と捨て札が空の盤面は「山札にも捨て札にも札が無い場合」で確かめる。
      const states = sampleStatesWithReturns(handOffStates, 10, 0);
      const returned = states.filter(
        (state) =>
          countSolitaireLooseCards(state) >
          countSolitaireLooseCards(handOffStates[0]!),
      );
      // 見出しの2行目（1行の見出しは文末）の言い方と、何に当たったかの種類。
      const rejectionKinds = [
        ["選択できる札がありません", "empty"],
        ["捨て札には山札の札だけ重なります", "waste"],
        ["の組札へ運べません", "foundation"],
        ["の組札にあります", "foundation-card"],
        ["KかKから始まる並びだけ置けます", "not-king"],
        ["列のKは奥に札があるときだけ置けます", "bottom-king"],
        ["色が違う札だけ置けます", "same-color"],
        ["数が1つ小さい札だけ置けます", "rank"],
      ] as const;
      const piles: SolitairePile[] = [
        { pile: "stock" },
        { pile: "waste" },
        ...startState.columns.map((_, index) => column(index)),
        ...solitaireSuits.map(
          (suit): SolitairePile => ({ pile: "foundation", suit }),
        ),
      ];
      // 盤面ごとに、何も選んでいない進行と、選べる山をそれぞれ選んだ進行。
      const selections = states.flatMap((state) => {
        const start: Progress = {
          ...free,
          boardState: { ...free.boardState, state, selectedSource: null },
        };
        return [
          start,
          ...piles
            .map((pile) => tap(start, pile))
            .filter((progress) => progress.boardState.selectedSource !== null),
        ];
      });

      test("札を選ぶことも動かすこともできない山を押すと、何に当たったかを言うこと", () => {
        const presses = selections.flatMap((before) =>
          piles.map((pile) => ({ before, pile, after: tap(before, pile) })),
        );

        const silent = presses
          .filter(
            ({ before, after }) =>
              after === before ||
              (after.boardState.lastPress?.selection.type === "invalid" &&
                (!after.violated ||
                  readViolation(after).headline === "そこには置けません")),
          )
          .map(({ before, pile }) => ({ before: before.boardState, pile }));
        const shownKinds = new Set(
          presses
            .filter(({ after }) => after.violated)
            .map(({ after }) => readViolation(after).headline)
            .flatMap((headline) =>
              rejectionKinds
                .filter(([phrase]) => headline.includes(phrase))
                .map(([, kind]) => kind),
            ),
        );

        expect(returned.length).toBeGreaterThan(0);
        expect(shownKinds).toEqual(
          new Set(rejectionKinds.map(([, kind]) => kind)),
        );
        expect(silent).toEqual([]);
      });
    });
  });

  describe("手を離した後に、置けない置き先を押した場合", () => {
    // 列2 の K♠ を選ぶ。
    const selected = tap(handOff(), column(1));

    test("数が合わないことを、動かそうとした札と置き先の札で言うこと", () => {
      // 列4 の Q♥ の上に置こうとする。
      const after = tap(selected, column(3));

      const message = readViolation(after);

      expect(after.violated).toBe(true);
      expect(message.headline).toBe(
        "K♠はQ♥の上に置けません\n数が1つ小さい札だけ置けます",
      );
    });
  });

  describe("手を離した後の手がかり", () => {
    const free = handOff();
    const hint = findSolitaireTutorialHint(free.boardState)!;
    const sourceMark = getSolitaireTutorialHintMark(free.boardState, hint);
    // 手がかりの置き元でない、札のある列。
    const otherColumn = free.boardState.state.columns.findIndex(
      (cards, columnIndex) =>
        cards.length > 0 &&
        !(
          sourceMark.pile.pile === "column" &&
          sourceMark.pile.columnIndex === columnIndex
        ),
    );

    test("置き元を選ぶ前は置き元に印を付け、選ぶと置き先に印を移すこと", () => {
      const selected = tap(free, sourceMark.pile);

      const destinationMark = getSolitaireTutorialHintMark(
        selected.boardState,
        hint,
      );

      expect(sourceMark.pile).toEqual(
        hint.kind === "transfer" ? hint.source : null,
      );
      expect(
        isSolitaireTutorialHintKept(hint, free.boardState, selected.boardState),
      ).toBe(true);
      expect(destinationMark.pile).not.toEqual(sourceMark.pile);
    });

    test("置き先を押して手を打つと、手がかりを消すこと", () => {
      const selected = tap(free, sourceMark.pile);
      const placed = tap(
        selected,
        getSolitaireTutorialHintMark(selected.boardState, hint).pile,
      );

      expect(placed.boardState.state).not.toBe(selected.boardState.state);
      expect(
        isSolitaireTutorialHintKept(
          hint,
          selected.boardState,
          placed.boardState,
        ),
      ).toBe(false);
    });

    test("選んだ置き元をもう一度押して選ぶのをやめたときは、手がかりを残すこと", () => {
      const selected = tap(free, sourceMark.pile);
      const deselected = tap(selected, sourceMark.pile);

      expect(deselected.boardState.selectedSource).toBeNull();
      expect(
        isSolitaireTutorialHintKept(
          hint,
          selected.boardState,
          deselected.boardState,
        ),
      ).toBe(true);
    });

    test("手がかりの置き元と違う札を選ぶと、手がかりを消すこと", () => {
      const other = tap(free, column(otherColumn));

      expect(other.boardState.selectedSource).toEqual(column(otherColumn));
      expect(
        isSolitaireTutorialHintKept(hint, free.boardState, other.boardState),
      ).toBe(false);
    });

    test("ほかの札を選んでいるときは、選んでいる札に印を付けて、選ぶのをやめさせること", () => {
      const other = tap(free, column(otherColumn));

      const mark = getSolitaireTutorialHintMark(other.boardState, hint);

      expect(mark.pile).toEqual(column(otherColumn));
    });

    test("手がかりの印を押し続けると、解き終えること", () => {
      const progress = followHints(free, 60);

      expect(progress.phase).toBe("solved");
    });

    describe("手を離したどの盤面と、そこから組札から戻す手を含めて近い盤面の場合", () => {
      const reading = progressThroughMarkedSteps(markedStepCount);
      const states = sampleStatesWithReturns(
        listHandOffs(reading).map((progress) => progress.boardState.state),
        40,
      ).slice(0, 40);

      test("手がかりの手は、解き終えるまでの手数がいちばん少なくなる手であること", () => {
        const longer = states.filter((state) => {
          const move = findSolitaireTutorialHint({
            ...free.boardState,
            state,
            selectedSource: null,
          })!;
          return (
            1 +
              countShortestMovesByBreadthFirst(
                applySolitaireMove(state, move)!,
              )! !==
            countShortestMovesByBreadthFirst(state)
          );
        });

        expect(longer).toEqual([]);
      });
    });

    describe("組札の札を全部列へ戻した盤面の場合", () => {
      // 手を離した盤面から、組札から戻せるときは半分の割合で戻す手を選んでたどり、組札の札がいちばん少ない盤面を選ぶ。
      const reading = progressThroughMarkedSteps(markedStepCount);
      const [deepest] = sampleStatesWithReturns(
        listHandOffs(reading).map((progress) => progress.boardState.state),
        0,
      ).sort(
        (left, right) =>
          countSolitaireFoundationCards(left.foundations) -
          countSolitaireFoundationCards(right.foundations),
      );
      const start: Progress = {
        ...free,
        boardState: {
          ...free.boardState,
          state: deepest!,
          selectedSource: null,
        },
      };

      test("手がかりの印を押し続けると、解き終えること", () => {
        const progress = followHints(start, 400);

        expect(countSolitaireFoundationCards(deepest!.foundations)).toBe(0);
        expect(progress.phase).toBe("solved");
      });
    });
  });
});

describe("getSolitaireTutorialProgressRatio", () => {
  const step = 1 / SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT;

  /**
   * 印の山を押し、読みの手順で `endReading` の手を打ち、手を離した後は手がかりの山を押して解き終えるまでの、押すごとの進み具合と、
   * 読みの手順を終えた手での進み。`withReturn` なら、手を離した後に組札から列へ戻せる盤面で、1回だけ戻す。
   */
  function listRatios(
    withReturn: boolean,
    endReading: (reading: Progress) => Progress = handOffFrom,
  ) {
    let readingRise = 0;
    let progress = startGuiding();
    let returned = false;
    const ratios = [ratio(progress)];
    for (
      let press = 0;
      press < 200 && progress.phase === "playing";
      press += 1
    ) {
      const { step } = getTutorialSituation(solitaireTutorial, progress);
      const returnMove = listSolitaireMoves(progress.boardState.state).find(
        isReturnFromFoundation,
      );
      if (step?.move) {
        progress = tapMark(progress);
      } else if (step) {
        const before = ratio(progress);
        progress = endReading(progress);
        readingRise = ratio(progress) - before;
      } else if (
        withReturn &&
        !returned &&
        returnMove?.kind === "transfer" &&
        progress.boardState.selectedSource === null
      ) {
        progress = tap(
          tap(progress, returnMove.source),
          returnMove.destination as SolitairePile,
        );
        returned = true;
      } else {
        progress = tap(
          progress,
          getSolitaireTutorialHintMark(
            progress.boardState,
            findSolitaireTutorialHint(progress.boardState)!,
          ).pile,
        );
      }
      ratios.push(ratio(progress));
    }
    return { ratios, returned, readingRise, phase: progress.phase };
  }

  function ratio(progress: Progress): number {
    return getSolitaireTutorialProgressRatio(
      progress.stepIndex,
      progress.boardState,
    );
  }

  test.each([
    ["組札へ運んで", handOffFrom],
    // 列3 の Q♦ を列2 の K♠ の上に置く。
    [
      "列に置いて",
      (reading: Progress) => tap(tap(reading, column(2)), column(1)),
    ],
  ] as const)(
    "読みの手順を%s終えても、始めは0で、読みの手順を終えた手で1つ進み、1手で1つまで進み、解き終えると1にすること",
    (_, endReading) => {
      const { ratios, readingRise, phase } = listRatios(false, endReading);
      const rises = ratios
        .slice(1)
        .map((value, index) => value - ratios[index]!);

      expect(phase).toBe("solved");
      expect(ratios[0]).toBe(0);
      expect(readingRise).toBeCloseTo(step);
      expect(ratios.at(-1)).toBeCloseTo(1);
      expect(rises.every((rise) => rise > -1e-9 && rise < step + 1e-9)).toBe(
        true,
      );
    },
  );

  test("組札から列へ戻しても下げず、0から1の間に収めること", () => {
    const { ratios, returned, phase } = listRatios(true);
    const rises = ratios.slice(1).map((value, index) => value - ratios[index]!);

    expect(returned).toBe(true);
    expect(phase).toBe("solved");
    expect(ratios.every((value) => value >= 0 && value <= 1 + 1e-9)).toBe(true);
    expect(rises.every((rise) => rise > -1e-9 && rise < step + 1e-9)).toBe(
      true,
    );
  });
});
