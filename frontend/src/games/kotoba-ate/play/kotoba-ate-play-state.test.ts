import {
  type KotobaAtePlayState,
  kotobaAtePlayStateCodec,
} from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { createKotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import {
  chooseKotobaAteDraftSlot,
  createKotobaAteDraft,
} from "@/games/kotoba-ate/puzzle/draft";
import { createKotobaAteSession } from "@/games/kotoba-ate/session/session";

function repeatKana(kana: string): string {
  return kana.repeat(4);
}

const problem = { answer: repeatKana("か"), openedIndex: 0 };
const initial: KotobaAtePlayState = {
  problemIdentity: createKotobaAteProblemIdentity(problem),
  answerSpelling: "表記",
  session: createKotobaAteSession(problem, 1_000),
  progress: "playing",
  operation: null,
  latestSubmissionId: null,
  repliedSubmittedAt: null,
  selectedRowKana: "あ",
};
const draft = chooseKotobaAteDraftSlot(createKotobaAteDraft(4, "か"), 3);
const played: KotobaAtePlayState = {
  ...initial,
  session: {
    ...initial.session,
    puzzleState: { guesses: [repeatKana("さ")], draft },
    pausedMs: 500,
  },
  operation: {
    id: 3,
    type: "rejected",
    reason: "incomplete",
    changesNotice: true,
  },
  latestSubmissionId: 2,
  repliedSubmittedAt: 4_000,
  selectedRowKana: "か",
};

const repeatedPlay: KotobaAtePlayState = {
  ...played,
  session: {
    ...played.session,
    puzzleState: {
      guesses: [repeatKana("さ")],
      draft: createKotobaAteDraft(4, repeatKana("さ")),
    },
  },
  operation: {
    id: 3,
    type: "rejected",
    reason: "repeated",
    changesNotice: true,
  },
};

function store(state: unknown): unknown {
  return JSON.parse(JSON.stringify(state));
}

function storeWithPuzzleState(puzzleState: unknown): unknown {
  return store({
    problemIdentity: played.problemIdentity,
    session: { ...played.session, puzzleState },
    progress: "playing",
  });
}

describe("kotobaAtePlayStateCodec", () => {
  test("入れた言葉と打ちかけの文字と選んだ場所と行を戻し、操作の知らせと返事を見せている決定は戻さないこと", () => {
    const stored = store(kotobaAtePlayStateCodec.serialize(played));
    const restored = kotobaAtePlayStateCodec.deserialize(stored, initial);

    expect(restored).toEqual({
      ...played,
      operation: null,
      latestSubmissionId: null,
      repliedSubmittedAt: null,
    });
  });

  test("もう入れた並びが入ったままなら、そのわけも戻すこと", () => {
    const stored = store(kotobaAtePlayStateCodec.serialize(repeatedPlay));
    const restored = kotobaAtePlayStateCodec.deserialize(stored, initial);

    expect(restored?.operation).toMatchObject({
      type: "rejected",
      reason: "repeated",
    });
  });

  test.each([undefined, 3, "x"])(
    "選んだ行として読めない値（%s）は、最初の行にして戻すこと",
    (selectedRowKana) => {
      const stored = store({
        ...(kotobaAtePlayStateCodec.serialize(played) as object),
        selectedRowKana,
      });
      const restored = kotobaAtePlayStateCodec.deserialize(stored, initial);

      expect(restored?.selectedRowKana).toBe("あ");
      expect(restored?.session).toEqual(played.session);
    },
  );

  test("答えの表記を保存しないこと", () => {
    const serialized = JSON.stringify(
      kotobaAtePlayStateCodec.serialize(played),
    );

    expect(serialized).not.toContain(played.answerSpelling);
  });

  test.each([
    ["オブジェクトでない値", null],
    ["盤面の無い保存", storeWithPuzzleState(undefined)],
    [
      "文字数の違う言葉",
      storeWithPuzzleState({ guesses: ["さ".repeat(5)], draft }),
    ],
    [
      "文字列で持った入力中の言葉",
      storeWithPuzzleState({ guesses: [], draft: "か" }),
    ],
    [
      "置いた場所と順の合わない入力中の言葉",
      storeWithPuzzleState({
        guesses: [],
        draft: { ...draft, placedOrder: [0, 1] },
      }),
    ],
    [
      "場所の外を選んだ入力中の言葉",
      storeWithPuzzleState({
        guesses: [],
        draft: { ...draft, selection: { index: 4, origin: "chosen" } },
      }),
    ],
    [
      "最初の言葉を見せて始めた版の盤面",
      store({
        problemIdentity: {
          generatorVersion: "1",
          seed: `${repeatKana("あ")}/${problem.answer}`,
          conditions: {},
        },
        session: {
          ...played.session,
          problem: { opener: repeatKana("あ"), answer: problem.answer },
        },
        progress: "playing",
        draftRejection: "unknown",
        selectedRowKana: "あ",
      }),
    ],
    [
      "別の問題の盤面",
      store({
        ...played,
        session: {
          ...played.session,
          problem: { ...problem, answer: repeatKana("た") },
        },
      }),
    ],
  ])("%s は戻さないこと", (_, stored) => {
    const restored = kotobaAtePlayStateCodec.deserialize(stored, initial);

    expect(restored).toBeNull();
  });
});
