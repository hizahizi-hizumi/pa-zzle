import {
  type ShipDecisionInput,
  type ShipDecisionState,
  startShipDecisions,
  updateShipDecisions,
} from "@/games/fleet-puzzle/play/ship-decision";
import {
  type FleetPuzzleMarks,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";

const markByNotation = { "#": "ship", "~": "water", ".": null } as const;
type Notation = keyof typeof markByNotation;

/** 1行目だけに船と海を置く、5×5 の盤面。 */
function parseFirstRow(row: string): FleetPuzzleMarks {
  return Array.from(
    row.padEnd(25, "."),
    (notation) => markByNotation[notation as Notation],
  );
}

const board = parseFleetPuzzleBoard(
  "5x5|33222221111|44444|44444|.........................",
);
const blankInput: ShipDecisionInput = {
  board,
  committedMarks: parseFirstRow("....."),
  operation: null,
  playing: true,
  round: 0,
};

type Step = { row: string } & Partial<
  Omit<ShipDecisionInput, "committedMarks">
>;

function advance(
  start: ShipDecisionState,
  steps: readonly Step[],
): ShipDecisionState {
  return steps.reduce(
    (state, { row, ...changes }, index) =>
      updateShipDecisions(state, {
        ...state.observed,
        operation: { id: (state.observed.operation?.id ?? index) + 1 },
        ...changes,
        committedMarks: parseFirstRow(row),
      }),
    start,
  );
}

const blank = startShipDecisions(blankInput);
const decided = advance(blank, [{ row: "##..." }, { row: "##~.." }]);

describe("updateShipDecisions", () => {
  test("端が決まった船を、その操作と一緒に知らせること", () => {
    const { decision, observed } = decided;

    expect(decision).toEqual({
      id: 0,
      ships: [[0, 1]],
      operationId: observed.operation?.id,
    });
  });

  test("置いた知らせの後で指を離して決まった船は、置いた操作と結び付けずに知らせること", () => {
    const operation = { id: 7 };
    const { decision } = advance(blank, [
      { row: ".....", operation },
      { row: "##~..", operation },
    ]);

    expect(decision?.operationId).toBeNull();
  });

  const repeatedCases = [
    ["端の海を空白へ戻し、また海にした", [{ row: "##..." }, { row: "##~.." }]],
    [
      "隣に船を足し、また消して海を付けた",
      [{ row: "###.." }, { row: "##~.." }],
    ],
    [
      "待ったで船が消えた後に、同じ船を手で決め直した",
      [{ row: ".....", operation: null }, { row: "##..." }, { row: "##~.." }],
    ],
  ] as const;

  test.each(repeatedCases)(
    "%s ときに、同じ船をもう一度知らせないこと",
    (_, steps) => {
      const { nextId } = advance(decided, steps);

      expect(nextId).toBe(decided.nextId);
    },
  );

  test("違う長さで決まれば、違う船として知らせること", () => {
    const { decision } = advance(decided, [{ row: "###.." }, { row: "###~." }]);

    expect(decision?.ships).toEqual([[0, 1, 2]]);
  });

  test("待ったで決まった姿へ戻った船は、後のほかの操作でも知らせないこと", () => {
    const { nextId } = advance(blank, [
      { row: "##~..", operation: null },
      { row: "##~~." },
    ]);

    expect(nextId).toBe(0);
  });

  test("盤面を戻すと忘れて、同じ船をまた知らせること", () => {
    const { decision } = advance(decided, [
      { row: ".....", operation: null, round: 1 },
      { row: "##..." },
      { row: "##~.." },
    ]);

    expect(decision?.ships).toEqual([[0, 1]]);
    expect(decision?.id).toBe(1);
  });

  test("開いたときに決まっている船は、知らせ終えたものとすること", () => {
    const reopened = startShipDecisions({
      ...blankInput,
      committedMarks: parseFirstRow("##~.."),
      operation: { id: 3 },
    });
    const { decision } = advance(reopened, [{ row: "##~~." }]);

    expect(decision).toBeNull();
  });

  test("クリアした手で決まった船は知らせないこと", () => {
    const { decision } = advance(blank, [{ row: "##~..", playing: false }]);

    expect(decision).toBeNull();
  });

  describe("決まりに反している船がある場合", () => {
    // 1マスの船は1隻だけなので、両方が決まると一覧より多い。
    const surplusBoard = parseFleetPuzzleBoard(
      "5x5|22221|30303|22221|.........................",
    );
    const surplus = advance(
      startShipDecisions({ ...blankInput, board: surplusBoard }),
      [{ row: "#~#~." }],
    );

    test("反している間は知らせず、直して正しく決まったら1回だけ知らせること", () => {
      const fixed = advance(surplus, [{ row: "#~.~." }]);
      const again = advance(fixed, [{ row: "#~~~." }]);

      expect(surplus.decision).toBeNull();
      expect(fixed.decision?.ships).toEqual([[0]]);
      expect(again.nextId).toBe(fixed.nextId);
    });
  });
});
