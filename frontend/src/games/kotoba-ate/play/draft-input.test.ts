import {
  changeKotobaAteDraftInputKanaForm,
  chooseKotobaAteDraftInputSlot,
  completeKotobaAteReply,
  eraseKotobaAteDraftInputKana,
  everyWord,
  type KotobaAteDraftInputState,
  makeRoomForKotobaAteKana,
  placeKotobaAteDraftInputKana,
  rejectKotobaAteDraftInput,
  submitKotobaAteDraftInput,
  waitForKotobaAteDictionary,
} from "@/games/kotoba-ate/play/draft-input";
import type { KotobaAteRejectionReason } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
import { createKotobaAteSession } from "@/games/kotoba-ate/session/session";

const problem = { opener: "ああああ", answer: "かかかか" };
const wrongWord = "ささささ";
const submittedAt = 11_000;
const operationId = 7;

function createState(
  draft: string,
  overrides: Partial<KotobaAteDraftInputState> = {},
): KotobaAteDraftInputState {
  const session = createKotobaAteSession(problem, 1_000);
  return {
    session: {
      ...session,
      puzzleState: { guesses: [], draft: createKotobaAteDraft(draft) },
    },
    progress: "playing",
    operation: null,
    latestSubmissionId: null,
    waitingSubmittedAt: null,
    repliedSubmittedAt: null,
    ...overrides,
  };
}

function createRejectedState(
  reason: KotobaAteRejectionReason,
  draft = wrongWord,
): KotobaAteDraftInputState {
  return createState(draft, {
    operation: { id: 1, type: "rejected", reason, changesNotice: true },
  });
}

const waitingState = createState(wrongWord, {
  waitingSubmittedAt: submittedAt,
});

function getDraft({ session }: KotobaAteDraftInputState): string {
  return session.puzzleState.draft.placed.join("");
}

describe("placeKotobaAteDraftInputKana", () => {
  const firstKanaPlaced = createState("か");
  const beforePassingKnownKana: KotobaAteDraftInputState = {
    ...firstKanaPlaced,
    session: {
      ...firstKanaPlaced.session,
      problem: { opener: "さんさん", answer: "かんかん" },
    },
  };
  const rejectedWithChosenSlot = chooseKotobaAteDraftInputSlot(
    createRejectedState("unknown"),
    1,
  );

  test("4文字入っていれば、言葉を変えずに入りきらないことを知らせること", () => {
    const state = placeKotobaAteDraftInputKana(
      createState(wrongWord),
      "か",
      "key",
      operationId,
    );

    expect(getDraft(state)).toBe(wrongWord);
    expect(state.operation).toMatchObject({ type: "rejected", reason: "full" });
  });

  test.each(["unknown", "repeated"] as const)(
    "%s で断った言葉の代わりに、新しい言葉を始めること",
    (reason) => {
      const state = placeKotobaAteDraftInputKana(
        createRejectedState(reason),
        "か",
        "key",
        operationId,
      );

      expect(getDraft(state)).toBe("か");
      expect(state.operation).toEqual({
        id: operationId,
        type: "typed",
        passedIndexes: [],
      });
    },
  );

  test("入る分だけを入れ、入りきらなかったことを知らせること", () => {
    const state = placeKotobaAteDraftInputKana(
      createState("さささ"),
      "しゅ",
      "key",
      operationId,
    );

    expect(getDraft(state)).toBe("さささし");
    expect(state.operation).toMatchObject({ type: "rejected", reason: "full" });
  });

  test("置かずに通り過ぎた文字の場所を知らせること", () => {
    const state = placeKotobaAteDraftInputKana(
      beforePassingKnownKana,
      "ん",
      "key",
      operationId,
    );

    expect(state.operation).toEqual({
      id: operationId,
      type: "typed",
      passedIndexes: [1],
    });
  });

  test("断った言葉の直す場所を選んでいれば、その文字だけを入れ替えること", () => {
    const state = placeKotobaAteDraftInputKana(
      rejectedWithChosenSlot,
      "か",
      "key",
      operationId,
    );

    expect(getDraft(state)).toBe("さかささ");
  });

  test("辞書を待つ間は、言葉も待っている決定も変えないこと", () => {
    const state = placeKotobaAteDraftInputKana(
      waitingState,
      "か",
      "key",
      operationId,
    );

    expect(state).toBe(waitingState);
  });
});

describe("makeRoomForKotobaAteKana", () => {
  test("使えないと分かった言葉を空けること", () => {
    const state = makeRoomForKotobaAteKana(
      createRejectedState("unknown"),
      operationId,
    );

    expect(getDraft(state)).toBe("");
    expect(state.operation).toBeNull();
  });
});

describe("eraseKotobaAteDraftInputKana", () => {
  test("断った言葉の最後の文字だけを消し、続きを足せるようにすること", () => {
    const erased = eraseKotobaAteDraftInputKana(createRejectedState("unknown"));
    const state = placeKotobaAteDraftInputKana(
      erased,
      "か",
      "key",
      operationId,
    );

    expect(getDraft(state)).toBe("さささか");
  });

  test("辞書を待つ決定を取りやめること", () => {
    const state = eraseKotobaAteDraftInputKana(waitingState);

    expect(state.waitingSubmittedAt).toBeNull();
    expect(getDraft(state)).toBe("さささ");
  });
});

describe("changeKotobaAteDraftInputKanaForm", () => {
  test("断った言葉の最後の文字だけを変えること", () => {
    const state = changeKotobaAteDraftInputKanaForm(
      createRejectedState("unknown"),
      operationId,
    );

    expect(getDraft(state)).toBe("さささざ");
    expect(state.operation).toEqual({ id: operationId, type: "changed" });
  });
});

describe("rejectKotobaAteDraftInput", () => {
  test.each([
    ["初めての断り", createState("か"), true],
    ["同じわけの続けての断り", createRejectedState("incomplete", "か"), false],
    ["別のわけの断り", createRejectedState("unknown"), true],
    [
      "待っていた決定の断り",
      { ...createRejectedState("incomplete"), waitingSubmittedAt: submittedAt },
      true,
    ],
  ])("%sで、知らせが変わるかを伝えること", (_, current, changesNotice) => {
    const { operation } = rejectKotobaAteDraftInput(
      current,
      "incomplete",
      operationId,
    );

    expect(operation).toMatchObject({ reason: "incomplete", changesNotice });
  });
});

describe("submitKotobaAteDraftInput", () => {
  test("辞書に無い言葉は、理由を知らせて残すこと", () => {
    const state = submitKotobaAteDraftInput(
      createState(wrongWord),
      { has: () => false },
      submittedAt,
      operationId,
    );

    expect(state.operation).toMatchObject({
      type: "rejected",
      reason: "unknown",
    });
    expect(state.session.puzzleState).toEqual({
      guesses: [],
      draft: createKotobaAteDraft(wrongWord),
    });
  });

  test("受け付けた言葉に付いた印を知らせること", () => {
    const state = submitKotobaAteDraftInput(
      createState(wrongWord),
      everyWord,
      submittedAt,
      operationId,
    );

    expect(state.operation).toEqual({
      id: operationId,
      type: "submitted",
      marks: ["absent", "absent", "absent", "absent"],
      exhausts: false,
    });
    expect(state.latestSubmissionId).toBe(operationId);
  });
});

describe("completeKotobaAteReply", () => {
  const answered = submitKotobaAteDraftInput(
    createState(problem.answer),
    everyWord,
    submittedAt,
    operationId,
  );
  const missed = submitKotobaAteDraftInput(
    createState(wrongWord),
    everyWord,
    submittedAt,
    operationId,
  );

  test("当てた言葉でも、返事を見せ終えるまでクリアに進めないこと", () => {
    const { progress: progressWhileReplying } = answered;

    const { progress } = completeKotobaAteReply(answered);

    expect(progressWhileReplying).toBe("playing");
    expect(progress).toBe("clearing");
  });

  test("外れた言葉では、返事の後もプレイを続けること", () => {
    const { progress, repliedSubmittedAt } = completeKotobaAteReply(missed);

    expect({ progress, repliedSubmittedAt }).toEqual({
      progress: "playing",
      repliedSubmittedAt: null,
    });
  });
});

describe("waitForKotobaAteDictionary", () => {
  test("4文字の新しい言葉なら、決定した時刻を残して待つこと", () => {
    const state = waitForKotobaAteDictionary(
      createState(wrongWord),
      submittedAt,
      operationId,
    );

    expect(state.waitingSubmittedAt).toBe(submittedAt);
    expect(state.session.puzzleState.guesses).toEqual([]);
  });

  test.each([
    ["文字の足りない言葉", "か", "incomplete"],
    ["最初の1語と同じ言葉", problem.opener, "repeated"],
  ])("%sは、待たずに断ること", (_, draft, reason) => {
    const state = waitForKotobaAteDictionary(
      createState(draft),
      submittedAt,
      operationId,
    );

    expect(state.waitingSubmittedAt).toBeNull();
    expect(state.operation).toMatchObject({ type: "rejected", reason });
  });
});
