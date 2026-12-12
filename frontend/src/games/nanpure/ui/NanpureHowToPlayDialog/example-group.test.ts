import { createNanpureExampleSession } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import {
  type NanpureExampleGroupState,
  type NanpureExamplePress,
  pressNanpureExampleGroup,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-group";

const region = { row: 0, column: 0, rowCount: 3, columnCount: 3 };
const session = createNanpureExampleSession({
  region,
  rows: ["6 . 8", "3 . 1", "7 2 4"],
});
const nineEntered = createNanpureExampleSession({
  region,
  rows: ["6 . 8", "3 +9 1", "7 2 4"],
});

const emptyCell: NanpureExamplePress = {
  kind: "cell",
  board: 0,
  cellIndex: 10,
};
const nine: NanpureExamplePress = { kind: "digit", digit: 9 };

const initial: NanpureExampleGroupState = {
  sessions: [session],
  selection: null,
  notesMode: false,
};
const emptyCellSelected: NanpureExampleGroupState = {
  ...initial,
  selection: { board: 0, cellIndex: 10 },
};

describe("pressNanpureExampleGroup", () => {
  describe("マスを押した場合", () => {
    test("そのマスを選び、音を鳴らさないこと", () => {
      const result = pressNanpureExampleGroup(initial, emptyCell);

      expect(result).toEqual({ state: emptyCellSelected, sound: null });
    });
  });

  describe("メモのボタンを押した場合", () => {
    test("メモの入れ方を切り替え、音を鳴らさないこと", () => {
      const result = pressNanpureExampleGroup(initial, { kind: "notes" });

      expect(result).toEqual({
        state: { ...initial, notesMode: true },
        sound: null,
      });
    });
  });

  describe("2つ目の盤面の空きのマスを選んで数字を押した場合", () => {
    const twoBoards: NanpureExampleGroupState = {
      sessions: [session, session],
      selection: { board: 1, cellIndex: 10 },
      notesMode: false,
    };

    test("選んだ盤面のマスにだけ数字を入れ、数字を入れた音を返すこと", () => {
      const result = pressNanpureExampleGroup(twoBoards, nine);

      expect(result?.state.sessions[0]).toBe(session);
      expect(result?.state.sessions[1]?.puzzleState[10]).toBe(9);
      expect(result?.sound).toBe("digit-entered");
    });
  });

  describe("入れた数字のマスを選んで消すを押した場合", () => {
    const entered: NanpureExampleGroupState = {
      ...emptyCellSelected,
      sessions: [nineEntered],
    };

    test("数字を消し、音を鳴らさないこと", () => {
      const result = pressNanpureExampleGroup(entered, { kind: "erase" });

      expect(result?.state.sessions[0]?.puzzleState[10]).toBeNull();
      expect(result?.sound).toBeNull();
    });
  });

  describe("9つそろった数字の盤面で空きのマスを選んでいる場合", () => {
    const fivesCompleted: NanpureExampleGroupState = {
      sessions: [
        createNanpureExampleSession({
          region: { row: 0, column: 0, rowCount: 9, columnCount: 9 },
          rows: [
            ". 5 . . . . . . .",
            ". . . . 5 . . . .",
            ". . . . . . . . 5",
            ". . . . . 5 . . .",
            "5 . . . . . . . .",
            ". . . . . . +5 . .",
            ". . 5 . . . . . .",
            ". . . . . . . 5 .",
            ". . . 5 . . . . .",
          ],
        }),
      ],
      selection: { board: 0, cellIndex: 0 },
      notesMode: false,
    };

    test("押せない、そろった数字のボタンでは何もしないこと", () => {
      const result = pressNanpureExampleGroup(fivesCompleted, {
        kind: "digit",
        digit: 5,
      });

      expect(result).toBeNull();
    });
  });

  describe.each([
    {
      name: "マスを選ばずに数字を押した",
      state: initial,
      press: nine,
    },
    {
      name: "最初からある数字のマスを選んで数字を押した",
      state: { ...initial, selection: { board: 0, cellIndex: 0 } },
      press: nine,
    },
    {
      name: "空きのマスを選んで消すを押した",
      state: emptyCellSelected,
      press: { kind: "erase" },
    },
  ] satisfies readonly {
    name: string;
    state: NanpureExampleGroupState;
    press: NanpureExamplePress;
  }[])("$name場合", ({ state, press }) => {
    test("盤面を変えず、何もしないこと", () => {
      const result = pressNanpureExampleGroup(state, press);

      expect(result).toBeNull();
    });
  });
});
