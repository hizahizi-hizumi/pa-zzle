import {
  type NumberSnakeNumbers,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  countNumberSnakeCorrections,
  initialNumberSnakeJudgments,
  type NumberSnakeJudgments,
  recordNumberSnakeNumbersChange,
} from "@/games/number-snake/session/placement-judgments";

const size = 3;
const startNumbers = parseNumberSnakeNumbers(["1 . 4", ". . .", "9 . ."]);

type State = {
  numbers: NumberSnakeNumbers;
  judgments: NumberSnakeJudgments;
  history: readonly NumberSnakeNumbers[];
};
type Operate = (state: State) => State;

function change(
  { numbers, judgments, history }: State,
  after: NumberSnakeNumbers,
): State {
  return {
    numbers: after,
    judgments: recordNumberSnakeNumbersChange(judgments, {
      size,
      before: numbers,
      after,
      undone: false,
    }),
    history: [...history, numbers],
  };
}

function place(number: number, cellIndex: number): Operate {
  return (state) => change(state, state.numbers.with(cellIndex, number));
}

function remove(cellIndex: number): Operate {
  return (state) => change(state, state.numbers.with(cellIndex, null));
}

function undo({ numbers, judgments, history }: State): State {
  const after = history.at(-1) ?? numbers;
  return {
    numbers: after,
    judgments: recordNumberSnakeNumbersChange(judgments, {
      size,
      before: numbers,
      after,
      undone: true,
    }),
    history: history.slice(0, -1),
  };
}

function countAfter(operations: readonly Operate[]): number {
  const { judgments } = operations.reduce<State>(
    (state, operate) => operate(state),
    {
      numbers: startNumbers,
      judgments: initialNumberSnakeJudgments,
      history: [],
    },
  );
  return countNumberSnakeCorrections(judgments, size);
}

describe("countNumberSnakeCorrections", () => {
  const cases: readonly (readonly [string, readonly Operate[], number])[] = [
    [
      "置いた直後に別のマスへ直しても数えない",
      [place(5, 5), remove(5), place(5, 4), place(8, 3)],
      0,
    ],
    [
      "ほかの数字を置いた後で、別のマスに置き直した時に数える",
      [place(5, 5), place(8, 3), remove(5), place(5, 4)],
      1,
    ],
    [
      "別のマスに置き直した数字を、すぐに外せば、数えた分を戻す",
      [place(5, 5), place(8, 3), remove(5), place(5, 4), remove(4)],
      0,
    ],
    [
      "別のマスに置き直した数字を、すぐに元のマスへ直せば数えない",
      [
        place(5, 5),
        place(8, 3),
        remove(5),
        place(5, 4),
        remove(4),
        place(5, 5),
        place(2, 1),
      ],
      0,
    ],
    [
      "外しただけで、まだ置き直していなければ数えない",
      [place(5, 5), place(8, 3), remove(5), place(2, 1)],
      0,
    ],
    [
      "外した数字を同じマスに置けば数えない",
      [place(5, 5), place(8, 3), remove(5), place(5, 5), place(2, 1)],
      0,
    ],
    [
      "同じ数字を別のマスで試すたびに数える",
      [
        place(5, 5),
        place(8, 3),
        remove(5),
        place(5, 4),
        place(2, 1),
        remove(4),
        place(5, 8),
      ],
      2,
    ],
    [
      "離れた2つの判断を置き直すと、2回と数える",
      [
        place(5, 5),
        place(8, 3),
        place(2, 1),
        remove(5),
        remove(3),
        place(5, 4),
        place(8, 7),
      ],
      2,
    ],
    [
      "つながった数字をまとめて別の道にすると、消した順によらず1回と数える",
      [
        place(5, 5),
        place(6, 8),
        place(7, 7),
        place(2, 4),
        remove(5),
        remove(8),
        remove(7),
        place(5, 1),
        place(6, 3),
        place(7, 8),
      ],
      1,
    ],
    [
      "2つの数字の場所を入れ替えると、1回と数える",
      [
        place(5, 4),
        place(8, 3),
        place(2, 1),
        remove(4),
        remove(3),
        place(5, 3),
        place(8, 4),
      ],
      1,
    ],
    [
      "次の数字を置いた後は、待ったで戻しても減らさない",
      [place(5, 5), place(8, 3), remove(5), place(5, 4), place(2, 1), undo],
      1,
    ],
  ];

  test.each(cases)("%sこと", (_, operations, expected) => {
    const count = countAfter(operations);

    expect(count).toBe(expected);
  });
});
