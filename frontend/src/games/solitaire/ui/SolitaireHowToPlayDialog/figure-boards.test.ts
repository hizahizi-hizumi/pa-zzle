import {
  type SolitairePile,
  selectSolitairePile,
} from "@/games/solitaire/puzzle/pile-selection";
import { applySolitaireMove } from "@/games/solitaire/puzzle/rules";
import {
  countSolitaireFoundationCards,
  isSameSolitaireState,
  isSolitaireCleared,
  SOLITAIRE_COLUMN_COUNT,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import {
  applySolitaireSessionMove,
  type SolitaireSession,
  undoSolitaireSession,
} from "@/games/solitaire/session/session";
import {
  emptyColumnExamples,
  foundationOrderExamples,
  foundationPressExample,
  foundationReturnExamples,
  foundationRunExample,
  goalFigure,
  moveOperationExample,
  retractionFlows,
  runAmountExamples,
  type SolitaireHowToPlayExample,
  type SolitaireHowToPlayFrame,
  type SolitaireRetractionFlow,
  stackDestinationExample,
  stockDrawExample,
  stockRecycleExample,
  stockWhileSelectedExample,
  wasteTopExample,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import {
  createSolitaireExampleBoard,
  findExampleTrialRejection,
  findExampleTrialTransfer,
  pressSolitaireExamplePile,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/TouchableExample/example-board";

/** 例が見せる手を、本番の押し方で最初から押していったときの、押すごとの受け付け方。 */
function listPressResults(example: SolitaireHowToPlayExample): string[] {
  let board = createSolitaireExampleBoard(example);
  return example.presses.map((pile) => {
    const { board: next, selection } = pressSolitaireExamplePile(
      board,
      pile,
      example,
    );
    board = next;
    return selection.type;
  });
}

/** 例の盤面に並べた山。例で押せるのはこの山だけ。 */
function listLayoutPiles(example: SolitaireHowToPlayExample): SolitairePile[] {
  return [
    ...example.layout.topRow.filter((pile) => pile !== null),
    ...example.layout.columns.map(
      (columnIndex): SolitairePile => ({ pile: "column", columnIndex }),
    ),
  ];
}

/** 例の盤面に並べた山を本番の押し方でどう押しても届く盤面のうち、いちばん長い列の枚数。 */
function findLongestReachableColumn(
  example: SolitaireHowToPlayExample,
): number {
  const piles = listLayoutPiles(example);
  const seen = new Set<string>();
  const queue: SolitaireState[] = [example.state];
  let longest = 0;
  for (let state = queue.shift(); state; state = queue.shift()) {
    const key = JSON.stringify(state);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    longest = Math.max(longest, ...state.columns.map(({ length }) => length));
    for (const source of [null, ...piles]) {
      const selected =
        source === null ? null : selectSolitairePile(state, null, source);
      const selectedSource =
        selected?.type === "source-selected" ? selected.source : null;
      if (source !== null && selectedSource === null) {
        continue;
      }
      for (const pile of piles) {
        const selection = selectSolitairePile(state, selectedSource, pile);
        const next =
          selection.type === "move"
            ? applySolitaireMove(state, selection.move)
            : null;
        if (next) {
          queue.push(next);
        }
      }
    }
  }
  return longest;
}

/** 例が見せる手を打てるかを、本番の判定で求める。 */
function judgeTrial(example: SolitaireHowToPlayExample): boolean {
  return (
    findExampleTrialTransfer(createSolitaireExampleBoard(example), example) !==
    null
  );
}

/** 流れの図の盤面から始めたセッション。本番のセッションの数え方で、取り消した手を数える。 */
function createSessionAt(state: SolitaireState): SolitaireSession {
  return {
    status: "playing",
    problem: {
      columns: [],
      stock: [],
    } as unknown as SolitaireSession["problem"],
    puzzleState: state,
    history: [],
    startedAt: 0,
    clearedAt: null,
    moveCount: 0,
    undoCount: 0,
    restartCount: 0,
    retractedMoveCount: 0,
  };
}

/** 流れの矢印の操作を、本番のセッションで行う。動かす手は、コマで選んでいる置き元から列へ置く。 */
function playFlowStep(
  session: SolitaireSession,
  step: SolitaireRetractionFlow["step"],
  frame: SolitaireHowToPlayFrame,
): SolitaireSession {
  const selection =
    step === "draw"
      ? selectSolitairePile(session.puzzleState, null, { pile: "stock" })
      : selectSolitairePile(session.puzzleState, frame.selectedSource ?? null, {
          pile: "column",
          columnIndex: 0,
        });
  return selection.type === "move"
    ? applySolitaireSessionMove(session, selection.move, 0)
    : session;
}

/**
 * 流れを始まりのコマから本番のセッションで進め、矢印の手の後に2つ目のコマの盤面になったか、待ったの後に始まりのコマの盤面に
 * 戻ったかと、数えた取り消した手を返す。
 */
function playRetractionFlow(flow: SolitaireRetractionFlow) {
  const [start, after] = flow.frames;
  const played = playFlowStep(createSessionAt(start.state), flow.step, start);
  const undone = undoSolitaireSession(played);
  return {
    reachedFrames: [
      isSameSolitaireState(played.puzzleState, after.state),
      isSameSolitaireState(undone.puzzleState, start.state),
    ],
    retractedMoveCount: undone.retractedMoveCount,
  };
}

/** 始まりの盤面から、ゴールの盤面の手を本番の遷移で順に打った盤面。打てない手があれば `null`。 */
function playGoalMoves(): (SolitaireState | null)[] {
  const states: (SolitaireState | null)[] = [goalFigure.start];
  for (const move of goalFigure.moves) {
    const previous = states.at(-1);
    states.push(previous ? applySolitaireMove(previous, move) : null);
  }
  return states;
}

describe("ルールの例の場合", () => {
  const stackDestinations = [1, 2, 3].map(
    (columnIndex) => ({ pile: "column", columnIndex }) as const,
  );
  const verdictPairs = [
    ["空いた列", emptyColumnExamples],
    ["組札の順", foundationOrderExamples],
    ["組札から列へ置く", foundationReturnExamples],
  ] as const;
  const pressPaths = [
    ["列に重ねる", stackDestinationExample, ["move"]],
    ["山札をめくる", stockDrawExample, ["move"]],
    [
      "捨て札のいちばん上を動かす",
      wasteTopExample,
      ["source-selected", "move"],
    ],
    [
      "捨て札を山札へ戻して何周もめくる",
      stockRecycleExample,
      ["move", "move", "move", "move"],
    ],
    ["空いた列へ置く", emptyColumnExamples[0], ["move"]],
    [
      "動かし方",
      moveOperationExample,
      ["source-selected", "source-deselected", "source-selected", "move"],
    ],
    [
      "選んでいる間に山札を押す",
      stockWhileSelectedExample,
      ["move", "source-selected"],
    ],
    ["組札の押し方", foundationPressExample, ["source-selected", "move"]],
    ["並びを組札へ運ぶ", foundationRunExample, ["source-selected", "move"]],
  ] as const;

  const touchableExamples = [
    ["列に重ねる", stackDestinationExample],
    ["並びの3枚が動く", runAmountExamples[0]],
    ["並びの2枚が動く", runAmountExamples[1]],
    ["空いた列に置ける", emptyColumnExamples[0]],
    ["空いた列に置けない", emptyColumnExamples[1]],
    ["組札へ運べる", foundationOrderExamples[0]],
    ["組札へ運べない", foundationOrderExamples[1]],
    ["組札から列へ置ける", foundationReturnExamples[0]],
    ["組札から列へ置けない", foundationReturnExamples[1]],
    ["山札をめくる", stockDrawExample],
    ["捨て札のいちばん上を動かす", wasteTopExample],
    ["捨て札を山札へ戻す", stockRecycleExample],
    ["動かし方", moveOperationExample],
    ["選んでいる間に山札を押す", stockWhileSelectedExample],
    ["組札の押し方", foundationPressExample],
    ["並びを組札へ運ぶ", foundationRunExample],
  ] as const;

  test.each(touchableExamples)(
    "%sの例は、どう押しても列が列に取る高さより長くならないこと",
    (_, example) => {
      const longest = findLongestReachableColumn(example);

      expect(longest).toBeLessThanOrEqual(example.columnCardCapacity);
    },
  );

  test("空いた列の対は、奥に札のある K の並びは置けて、いちばん奥の K から始まる列は置けないわけになること", () => {
    const rejections = emptyColumnExamples.map((example) =>
      findExampleTrialRejection(createSolitaireExampleBoard(example), example),
    );

    expect(rejections).toEqual([null, "bottom-king"]);
  });

  test("列に重ねる例の置き元からは、♠8 の列にだけ置けること", () => {
    const results = stackDestinations.map(
      (pile) =>
        selectSolitairePile(
          stackDestinationExample.state,
          stackDestinationExample.selectedSource,
          pile,
        ).type,
    );

    expect(results).toEqual(["invalid", "move", "invalid"]);
  });

  test("並びの例は、置く所によって動く枚数が3枚と2枚になること", () => {
    const counts = runAmountExamples.map(
      (example) =>
        findExampleTrialTransfer(createSolitaireExampleBoard(example), example)
          ?.cardCount,
    );

    expect(counts).toEqual([3, 2]);
  });

  test.each(verdictPairs)(
    "%sの対は、左の手を打てて右の手を打てないこと",
    (_, examples) => {
      const verdicts = examples.map(judgeTrial);

      expect(verdicts).toEqual([true, false]);
    },
  );

  test.each(pressPaths)(
    "%sの例は、手がかりの順に押すと手を打ち終えること",
    (_, example, expected) => {
      const results = listPressResults(example);

      expect(results).toEqual(expected);
    },
  );

  test("組札の押し方の例は、♥3 を選んで ♠ の組札を押しても、♥ の組札へ運ばれること", () => {
    const board = foundationPressExample.presses.reduce(
      (current, pile) =>
        pressSolitaireExamplePile(current, pile, foundationPressExample).board,
      createSolitaireExampleBoard(foundationPressExample),
    );

    expect(board.state.foundations).toEqual({
      spades: 0,
      hearts: 3,
      diamonds: 0,
      clubs: 0,
    });
  });

  test("並びを組札へ運ぶ例は、♣4・♥3 の並びを選んで組札を押すと、いちばん手前の ♥3 だけが運ばれること", () => {
    const board = foundationRunExample.presses.reduce(
      (current, pile) =>
        pressSolitaireExamplePile(current, pile, foundationRunExample).board,
      createSolitaireExampleBoard(foundationRunExample),
    );

    expect(board.state.foundations.hearts).toBe(3);
    expect(board.state.columns[0]).toHaveLength(1);
  });

  test("捨て札のいちばん上を動かす例は、上の ♠8 を列へ置くと、下の ♣5 が捨て札のいちばん上に出ること", () => {
    const board = wasteTopExample.presses.reduce(
      (current, pile) =>
        pressSolitaireExamplePile(current, pile, wasteTopExample).board,
      createSolitaireExampleBoard(wasteTopExample),
    );

    expect(board.state.columns[0]).toHaveLength(2);
    expect(board.state.waste).toEqual([wasteTopExample.state.waste[0]]);
  });

  test("選んでいる間に山札を押す例は、めくって選ぶのをやめること", () => {
    const board = pressSolitaireExamplePile(
      createSolitaireExampleBoard(stockWhileSelectedExample),
      { pile: "stock" },
      stockWhileSelectedExample,
    ).board;

    expect(board.selectedSource).toBeNull();
    expect(board.state.waste).toHaveLength(1);
  });
});

describe("ゴールの盤面の場合", () => {
  test("始まりの盤面は、配ったときの形（7つの列に1枚から7枚・山札24枚・組札は空）で、52枚を1回ずつ配ること", () => {
    const { columns, stock, waste } = goalFigure.start;
    const cards = [...columns.flat(), ...stock, ...waste];

    expect(columns.map(({ length }) => length)).toEqual(
      Array.from({ length: SOLITAIRE_COLUMN_COUNT }, (_, index) => index + 1),
    );
    expect(stock).toHaveLength(24);
    expect(waste).toHaveLength(0);
    expect(countSolitaireFoundationCards(goalFigure.start.foundations)).toBe(0);
    expect(new Set(cards).size).toBe(52);
  });

  test("始まりの盤面から本番の手で全手を打ち直すと、最後の手でクリアの盤面になること", () => {
    const states = playGoalMoves();

    expect(states.every((state) => state !== null)).toBe(true);
    expect(isSolitaireCleared(states.at(-1)!)).toBe(true);
    expect(isSolitaireCleared(states.at(-2)!)).toBe(false);
  });

  test("列の高さは、いちばん長い列（7枚）が入る高さにすること", () => {
    const longest = Math.max(
      ...goalFigure.start.columns.map(({ length }) => length),
    );

    expect(goalFigure.columnCardCapacity).toBe(longest);
  });
});

describe("取り消した手の流れの場合", () => {
  const flows = retractionFlows.map(
    (flow, index) => [index + 1, flow] as const,
  );

  test.each(flows)(
    "流れ%iのコマが本番の手と待ったでつながり、本番の数え方で数えた取り消した手を添えること",
    (_, flow) => {
      const { reachedFrames, retractedMoveCount } = playRetractionFlow(flow);

      expect(reachedFrames).toEqual([true, true]);
      expect(retractedMoveCount).toBe(flow.retractedMoveCount);
    },
  );

  const starts = retractionFlows.map(({ frames }) => frames[0]!.state);

  test("どの流れも同じ始まりの盤面から始まること", () => {
    const sameStarts = starts.map((state) =>
      isSameSolitaireState(state, starts[0]!),
    );

    expect(sameStarts).toEqual(starts.map(() => true));
  });
});
