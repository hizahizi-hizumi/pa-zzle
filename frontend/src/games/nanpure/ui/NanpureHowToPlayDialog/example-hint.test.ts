import { createNanpureExampleSession } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import {
  type NanpureExampleGroupState,
  type NanpureExamplePress,
  pressNanpureExampleGroup,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-group";
import {
  createNanpureExampleHintProgress,
  findNanpureExampleHint,
  followNanpureExampleHint,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-hint";
import {
  completedDigitAssistExample,
  enterOperationExample,
  eraseOperationExample,
  mistakeAssistExample,
  type NanpureHowToPlayExample,
  notesClearedAssistExample,
  notesOperationExample,
  replaceOperationExample,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/figure-boards";

const region = { row: 0, column: 0, rowCount: 3, columnCount: 3 };
const session = createNanpureExampleSession({
  region,
  rows: ["6 . 8", "3 . 1", "7 2 4"],
});
const changed = createNanpureExampleSession({
  region,
  rows: ["6 . 8", "3 +9 1", "7 2 4"],
});
const otherChange = createNanpureExampleSession({
  region,
  rows: ["6 +4 8", "3 . 1", "7 2 4"],
});

const hintedCell: NanpureExamplePress = {
  kind: "cell",
  board: 0,
  cellIndex: 10,
};
const otherCell: NanpureExamplePress = { kind: "cell", board: 0, cellIndex: 1 };
const hintedDigit: NanpureExamplePress = { kind: "digit", digit: 9 };
const hints = [hintedCell, hintedDigit] as const;

const initial: NanpureExampleGroupState = {
  sessions: [session],
  selection: null,
  notesMode: false,
};
const hintedCellSelected: NanpureExampleGroupState = {
  ...initial,
  selection: { board: 0, cellIndex: 10 },
};
const otherCellSelected: NanpureExampleGroupState = {
  ...initial,
  selection: { board: 0, cellIndex: 1 },
};
const start = createNanpureExampleHintProgress(initial);

describe("findNanpureExampleHint", () => {
  const afterCell = followNanpureExampleHint(
    hints,
    start,
    hintedCell,
    hintedCellSelected,
    initial,
  );

  test("最初は、最初の手のマスを示すこと", () => {
    const hint = findNanpureExampleHint(hints, start, initial);

    expect(hint).toEqual(hintedCell);
  });

  test("手がかりのマスを選ぶと、次の手のボタンを示すこと", () => {
    const hint = findNanpureExampleHint(hints, afterCell, hintedCellSelected);

    expect(hint).toEqual(hintedDigit);
  });

  describe("ボタンを示した後に別のマスを選び直した場合", () => {
    const progress = followNanpureExampleHint(
      hints,
      afterCell,
      otherCell,
      otherCellSelected,
      initial,
    );

    test("選ぶマスに手がかりを戻すこと", () => {
      const hint = findNanpureExampleHint(hints, progress, otherCellSelected);

      expect(hint).toEqual(hintedCell);
    });
  });

  describe("手がかりの手を押し終えた場合", () => {
    const next: NanpureExampleGroupState = {
      ...hintedCellSelected,
      sessions: [changed],
    };
    const progress = followNanpureExampleHint(
      hints,
      afterCell,
      hintedDigit,
      next,
      initial,
    );

    test("手がかりを出さないこと", () => {
      const hint = findNanpureExampleHint(hints, progress, next);

      expect(hint).toBeNull();
    });
  });
});

describe("followNanpureExampleHint", () => {
  describe("ほかの手で盤面を変えた場合", () => {
    const offTrack: NanpureExampleGroupState = {
      ...otherCellSelected,
      sessions: [otherChange],
    };
    const offTrackProgress = followNanpureExampleHint(
      hints,
      start,
      { kind: "digit", digit: 4 },
      offTrack,
      initial,
    );

    test("手がかりを出さないこと", () => {
      const hint = findNanpureExampleHint(hints, offTrackProgress, offTrack);

      expect(hint).toBeNull();
    });

    test("その後に最初の盤面に戻ると、最初の手から出し直すこと", () => {
      const progress = followNanpureExampleHint(
        hints,
        offTrackProgress,
        { kind: "erase" },
        otherCellSelected,
        initial,
      );

      const hint = findNanpureExampleHint(hints, progress, otherCellSelected);

      expect(hint).toEqual(hintedCell);
    });
  });

  describe("メモをオンにした後に、最初の手のマスを選んだままメモをオフに戻した場合", () => {
    const notesPress: NanpureExamplePress = { kind: "notes" };
    const hintsWithNotes = [hintedCell, notesPress, hintedDigit] as const;
    const notesOn: NanpureExampleGroupState = {
      ...hintedCellSelected,
      notesMode: true,
    };
    const afterCellWithNotes = followNanpureExampleHint(
      hintsWithNotes,
      start,
      hintedCell,
      hintedCellSelected,
      initial,
    );
    const afterNotes = followNanpureExampleHint(
      hintsWithNotes,
      afterCellWithNotes,
      notesPress,
      notesOn,
      initial,
    );

    test("マスを選び直さずに、メモのボタンから出し直すこと", () => {
      const progress = followNanpureExampleHint(
        hintsWithNotes,
        afterNotes,
        notesPress,
        hintedCellSelected,
        initial,
      );

      const hint = findNanpureExampleHint(
        hintsWithNotes,
        progress,
        hintedCellSelected,
      );

      expect(hint).toEqual(notesPress);
    });
  });
});

/** 例の最初の姿から手がかりの手を順に押していったときの、押す前ごとと、押し終えた後に示す手がかり。 */
function listHintsShownWhileFollowing(
  example: NanpureHowToPlayExample,
): (NanpureExamplePress | null)[] {
  const first: NanpureExampleGroupState = {
    sessions: example.boards.map(createNanpureExampleSession),
    selection: null,
    notesMode: false,
  };
  let state = first;
  let progress = createNanpureExampleHintProgress(first);
  const shown = example.hints.map((press) => {
    const hint = findNanpureExampleHint(example.hints, progress, state);
    const result = pressNanpureExampleGroup(state, press);
    if (result !== null) {
      progress = followNanpureExampleHint(
        example.hints,
        progress,
        press,
        result.state,
        first,
      );
      state = result.state;
    }
    return hint;
  });
  return [...shown, findNanpureExampleHint(example.hints, progress, state)];
}

describe("手がかりの手を順に押した場合", () => {
  const examples = [
    ["入れ方", enterOperationExample],
    ["入れ替え", replaceOperationExample],
    ["答えと違う数字", mistakeAssistExample],
    ["9つそろった数字", completedDigitAssistExample],
    ["メモが消える", notesClearedAssistExample],
    ["消し方", eraseOperationExample],
    ["メモ", notesOperationExample],
  ] as const satisfies readonly (readonly [string, NanpureHowToPlayExample])[];

  test.each(examples)(
    "%s の例は、押す前ごとにその手を示し、押し終えると手がかりを出さないこと",
    (_, example) => {
      const shown = listHintsShownWhileFollowing(example);

      expect(shown).toEqual([...example.hints, null]);
    },
  );
});
