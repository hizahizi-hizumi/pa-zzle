import {
  changeKotobaAteDraftInputKanaForm,
  chooseKotobaAteDraftInputSlot,
  completeKotobaAteReply,
  eraseKotobaAteDraftInputKana,
  type KotobaAteDraftInputState,
  makeRoomForKotobaAteKana,
  placeKotobaAteDraftInputKana,
  rejectKotobaAteDraftInput,
  submitKotobaAteDraftInput,
} from "@/games/kotoba-ate/play/draft-input";
import type { KotobaAteRejectionReason } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
import { createKotobaAteSession } from "@/games/kotoba-ate/session/session";

const problem = { answer: "かかかか", openedIndex: 0 };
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
      puzzleState: { guesses: [], draft: createKotobaAteDraft(4, draft) },
    },
    progress: "playing",
    operation: null,
    latestSubmissionId: null,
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

function getDraft({ session }: KotobaAteDraftInputState): string {
  return session.puzzleState.draft.placed.join("");
}

describe("placeKotobaAteDraftInputKana", () => {
  const firstKanaPlaced = createState("か");
  const beforePassingKnownKana: KotobaAteDraftInputState = {
    ...firstKanaPlaced,
    session: {
      ...firstKanaPlaced.session,
      problem: { answer: "かんかん", openedIndex: 1 },
    },
  };
  const rejectedWithChosenSlot = chooseKotobaAteDraftInputSlot(
    createRejectedState("repeated"),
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

  test("もう入れた並びの代わりに、新しい言葉を始めること", () => {
    const state = placeKotobaAteDraftInputKana(
      createRejectedState("repeated"),
      "し",
      "key",
      operationId,
    );

    expect(getDraft(state)).toBe("し");
    expect(state.operation).toEqual({
      id: operationId,
      type: "typed",
      passedIndexes: [],
    });
  });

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
});

describe("makeRoomForKotobaAteKana", () => {
  test("もう入れた並びを空けること", () => {
    const state = makeRoomForKotobaAteKana(
      createRejectedState("repeated"),
      operationId,
    );

    expect(getDraft(state)).toBe("");
    expect(state.operation).toBeNull();
  });
});

describe("eraseKotobaAteDraftInputKana", () => {
  test("断った言葉の最後の文字だけを消し、続きを足せるようにすること", () => {
    const erased = eraseKotobaAteDraftInputKana(
      createRejectedState("repeated"),
    );
    const state = placeKotobaAteDraftInputKana(
      erased,
      "か",
      "key",
      operationId,
    );

    expect(getDraft(state)).toBe("さささか");
  });
});

describe("changeKotobaAteDraftInputKanaForm", () => {
  const firstKanaPlaced = createState("は");
  const beforeMatchingKnownKana = placeKotobaAteDraftInputKana(
    {
      ...firstKanaPlaced,
      session: {
        ...firstKanaPlaced.session,
        problem: { answer: "はだかの", openedIndex: 1 },
      },
    },
    "た",
    "key",
    operationId - 1,
  );

  test("断った言葉の最後の文字だけを変えること", () => {
    const state = changeKotobaAteDraftInputKanaForm(
      createRejectedState("repeated"),
      operationId,
    );

    expect(getDraft(state)).toBe("さささざ");
    expect(state.operation).toEqual({
      id: operationId,
      type: "changed",
      passedIndexes: [],
    });
  });

  test("形を変えて残った文字と同じになれば、通り過ぎた場所を知らせること", () => {
    const state = changeKotobaAteDraftInputKanaForm(
      beforeMatchingKnownKana,
      operationId,
    );

    expect(state.operation).toEqual({
      id: operationId,
      type: "changed",
      passedIndexes: [1],
    });
  });
});

describe("rejectKotobaAteDraftInput", () => {
  test.each([
    ["初めての断り", createState("か"), true],
    ["同じわけの続けての断り", createRejectedState("incomplete", "か"), false],
    ["別のわけの断り", createRejectedState("repeated"), true],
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
  const drafted = createState(wrongWord);
  const wrongWordAgain: KotobaAteDraftInputState = {
    ...drafted,
    session: {
      ...drafted.session,
      puzzleState: { ...drafted.session.puzzleState, guesses: [wrongWord] },
    },
  };

  test("もう入れた並びは、理由を知らせて残すこと", () => {
    const state = submitKotobaAteDraftInput(
      wrongWordAgain,
      submittedAt,
      operationId,
    );

    expect(state.operation).toMatchObject({
      type: "rejected",
      reason: "repeated",
    });
    expect(state.session).toBe(wrongWordAgain.session);
  });

  test("受け付けた言葉に付いた印を知らせること", () => {
    const state = submitKotobaAteDraftInput(
      createState(wrongWord),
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
    submittedAt,
    operationId,
  );
  const missed = submitKotobaAteDraftInput(
    createState(wrongWord),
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
