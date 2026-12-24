import {
  type KotobaAtePlayState,
  kotobaAtePlayStateCodec,
} from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { createKotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { createKotobaAteSession } from "@/games/kotoba-ate/session/session";

function repeatKana(kana: string): string {
  return kana.repeat(KOTOBA_ATE_WORD_LENGTH);
}

const problem = { opener: repeatKana("あ"), answer: repeatKana("か") };
const initial: KotobaAtePlayState = {
  problemIdentity: createKotobaAteProblemIdentity(problem),
  answerSpelling: "表記",
  targetGuessCount: 3,
  session: createKotobaAteSession(problem, 1_000),
  progress: "playing",
  operation: null,
  latestSubmissionId: null,
  waitingSubmittedAt: null,
  selectedRowKana: "あ",
};
const played: KotobaAtePlayState = {
  ...initial,
  session: {
    ...initial.session,
    puzzleState: { guesses: [repeatKana("さ")], draft: "か" },
  },
  operation: {
    id: 3,
    type: "rejected",
    reason: "incomplete",
    changesNotice: true,
  },
  latestSubmissionId: 2,
  waitingSubmittedAt: 5_000,
  selectedRowKana: "か",
};

const rejectedPlays = (["unknown", "repeated"] as const).map((reason) => ({
  ...played,
  session: {
    ...played.session,
    puzzleState: { guesses: [], draft: repeatKana("さ") },
  },
  operation: { id: 3, type: "rejected", reason, changesNotice: true } as const,
}));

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
  test("入れた言葉と入力中の言葉と選んだ行を戻し、操作の知らせと辞書を待つ決定は戻さないこと", () => {
    const stored = store(kotobaAtePlayStateCodec.serialize(played));
    const restored = kotobaAtePlayStateCodec.deserialize(stored, initial);

    expect(restored).toEqual({
      ...played,
      operation: null,
      latestSubmissionId: null,
      waitingSubmittedAt: null,
    });
  });

  test.each(rejectedPlays)(
    "使えないと分かった言葉（$operation.reason）が入ったままなら、そのわけも戻すこと",
    (rejected) => {
      const stored = store(kotobaAtePlayStateCodec.serialize(rejected));
      const restored = kotobaAtePlayStateCodec.deserialize(stored, initial);

      expect(restored?.operation).toMatchObject({
        type: "rejected",
        reason: rejected.operation.reason,
      });
    },
  );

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
    ["文字数の違う言葉", storeWithPuzzleState({ guesses: ["さ"], draft: "" })],
    [
      "長すぎる入力中の言葉",
      storeWithPuzzleState({ guesses: [], draft: `${repeatKana("さ")}さ` }),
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
