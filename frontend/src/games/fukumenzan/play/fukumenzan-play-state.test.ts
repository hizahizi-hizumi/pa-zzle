import {
  type FukumenzanPlayState,
  fukumenzanPlayStateCodec,
} from "@/games/fukumenzan/play/fukumenzan-play-state";
import { createFukumenzanProblemIdentity } from "@/games/fukumenzan/problem/problem";
import { selectFukumenzanProblemById } from "@/games/fukumenzan/problem-selection";
import {
  createFukumenzanSession,
  placeFukumenzanSessionDigit,
} from "@/games/fukumenzan/session/session";
import { createProblemId } from "@/games/problem-id";

const pooled = selectFukumenzanProblemById(
  "1",
  createProblemId(
    createFukumenzanProblemIdentity({
      addends: ["MBM", "DFM"],
      result: "MMLB",
    }),
  ),
)!;

const initial: FukumenzanPlayState = {
  problemIdentity: pooled.identity,
  workload: pooled.workload,
  session: createFukumenzanSession(pooled.problem, 1000),
  progress: "playing",
  operation: null,
  notesMode: false,
  selection: null,
};

/** sessionStorage から JSON で戻した値のうち、壊して確かめる所。 */
type StoredValue = {
  session?: {
    puzzleState?: {
      placedDigits: unknown[];
      candidateDigits?: unknown;
      crossedDigits?: unknown;
    };
    history?: unknown;
    placeCount?: unknown;
    noteToggleCount?: unknown;
    crossToggleCount?: unknown;
    problem?: unknown;
  };
};

/** 文字 M に 9 を入れ、文字 B を選んだ挑戦を JSON にして戻した値。 */
function createStoredValue(): StoredValue & {
  session: Required<StoredValue>["session"] & {
    puzzleState: NonNullable<Required<StoredValue>["session"]["puzzleState"]>;
  };
} {
  const state: FukumenzanPlayState = {
    ...initial,
    session: placeFukumenzanSessionDigit(initial.session, 0, 9, 2000),
    notesMode: true,
    selection: { kind: "letter", letter: 1 },
    operation: { id: 3, type: "placed" },
  };
  return JSON.parse(JSON.stringify(fukumenzanPlayStateCodec.serialize(state)));
}

describe("fukumenzanPlayStateCodec", () => {
  test("保存した挑戦を、操作の知らせを除いて戻すこと", () => {
    const restored = fukumenzanPlayStateCodec.deserialize(
      createStoredValue(),
      initial,
    );

    expect(restored).toMatchObject({
      session: {
        placeCount: 1,
        puzzleState: { placedDigits: [9, null, null, null, null] },
      },
      notesMode: true,
      selection: { kind: "letter", letter: 1 },
      operation: null,
    });
  });

  const brokenCases: [
    string,
    (stored: ReturnType<typeof createStoredValue>) => void,
  ][] = [
    [
      "盤面が無い",
      (stored) => Reflect.deleteProperty(stored.session, "puzzleState"),
    ],
    [
      "盤面の文字の数が問題と違う",
      (stored) => stored.session.puzzleState.placedDigits.push(null),
    ],
    [
      "札に無い数字が入っている",
      (stored) => (stored.session.puzzleState.placedDigits[0] = 10),
    ],
    [
      "候補が配列でない",
      (stored) => (stored.session.puzzleState.candidateDigits = "1"),
    ],
    ["待ったの履歴が無い", (stored) => delete stored.session.history],
    [
      "待ったの履歴に壊れた盤面がある",
      (stored) => (stored.session.history = [null]),
    ],
    ["回数が数でない", (stored) => (stored.session.placeCount = "1")],
    [
      "問題が今の問題と違う",
      (stored) => (stored.session.problem = { addends: ["A"], result: "A" }),
    ],
  ];

  test.each(brokenCases)(
    "%s値は、例外を投げずに戻さないこと",
    (_, breakValue) => {
      const stored = createStoredValue();
      breakValue(stored);

      expect(fukumenzanPlayStateCodec.deserialize(stored, initial)).toBeNull();
    },
  );

  const unmatchedSelectionCases: [string, unknown][] = [
    ["無い", undefined],
    ["式に無い文字の", { kind: "letter", letter: 5 }],
    ["札に無い数字の", { kind: "card", digit: 10 }],
  ];

  describe.each(unmatchedSelectionCases)(
    "保存した選びが%s場合",
    (_, selection) => {
      const stored = { ...createStoredValue(), selection };

      test("入れた札を戻し、何も選ばずに戻すこと", () => {
        const restored = fukumenzanPlayStateCodec.deserialize(stored, initial);

        expect(restored?.selection).toBeNull();
        expect(restored?.session.puzzleState.placedDigits[0]).toBe(9);
      });
    },
  );

  describe("メモが × を付ける形で保存した挑戦の場合", () => {
    test("× を候補に読み替えずに消し、× の付け外しの回数をメモの回数として戻すこと", () => {
      const stored = createStoredValue();
      const { session } = stored;
      session.puzzleState = {
        placedDigits: session.puzzleState.placedDigits,
        crossedDigits: [[3], [], [], [], []],
      };
      session.history = [];
      session.crossToggleCount = 2;
      delete session.noteToggleCount;

      expect(
        fukumenzanPlayStateCodec.deserialize(stored, initial)?.session,
      ).toMatchObject({
        puzzleState: { candidateDigits: [[], [], [], [], []] },
        noteToggleCount: 2,
      });
    });

    /** M に 9 を入れ、B に × を付けた盤面と、その前の2つの盤面を × の形で持つ挑戦の値。 */
    function createCrossedHistoryValue(): StoredValue {
      const stored = createStoredValue();
      const { session } = stored;
      session.puzzleState = {
        placedDigits: session.puzzleState.placedDigits,
        crossedDigits: [[], [3], [], [], []],
      };
      session.history = [
        {
          placedDigits: [null, null, null, null, null],
          crossedDigits: [[], [], [], [], []],
        },
        {
          placedDigits: [9, null, null, null, null],
          crossedDigits: [[], [], [], [], []],
        },
      ];
      session.crossToggleCount = 1;
      delete session.noteToggleCount;
      return stored;
    }

    describe("待ったの履歴にも × の形の盤面がある場合", () => {
      const stored = createCrossedHistoryValue();

      test("待ったの履歴の盤面も、× を消した形で戻すこと", () => {
        const restored = fukumenzanPlayStateCodec.deserialize(stored, initial);

        expect(restored?.session.history).toEqual([
          {
            placedDigits: [null, null, null, null, null],
            candidateDigits: [[], [], [], [], []],
          },
          {
            placedDigits: [9, null, null, null, null],
            candidateDigits: [[], [], [], [], []],
          },
        ]);
      });
    });
  });
});
