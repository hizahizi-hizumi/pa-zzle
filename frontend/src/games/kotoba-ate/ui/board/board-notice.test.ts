import type { KotobaAteRejectionReason } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { getKotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";

const quiet = {
  operation: null,
  waitingForDictionary: false,
  clearedAnswerSpelling: null,
};

describe("getKotobaAteBoardNotice", () => {
  test.each<[KotobaAteRejectionReason, string]>([
    ["incomplete", `${KOTOBA_ATE_WORD_LENGTH}文字に足りない`],
    ["repeated", "もう入れた言葉"],
    ["unknown", "辞書に無い言葉"],
    ["dictionary-unavailable", "辞書を読めない。もう一度「決定」"],
  ])("断った理由 %s を「%s」と知らせること", (reason, expected) => {
    const notice = getKotobaAteBoardNotice({
      ...quiet,
      operation: { id: 0, type: "rejected", reason },
    });

    expect(notice).toBe(expected);
  });

  test.each([
    [
      "辞書を待つ間",
      { ...quiet, waitingForDictionary: true },
      "辞書を読み込み中",
    ],
    ["クリアした後", { ...quiet, clearedAnswerSpelling: "怪獣" }, "怪獣"],
    ["何も起きていないとき", quiet, ""],
  ])("%s の知らせを返すこと", (_, situation, expected) => {
    const notice = getKotobaAteBoardNotice(situation);

    expect(notice).toBe(expected);
  });
});
