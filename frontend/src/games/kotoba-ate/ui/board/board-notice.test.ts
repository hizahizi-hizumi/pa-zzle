import type { KotobaAteRejectionReason } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { getKotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";

const quiet = { operation: null, waitingForDictionary: false, ended: false };

describe("getKotobaAteBoardNotice", () => {
  test.each<[KotobaAteRejectionReason, string, boolean]>([
    ["incomplete", `${KOTOBA_ATE_WORD_LENGTH}文字に足りない`, true],
    ["full", `もう${KOTOBA_ATE_WORD_LENGTH}文字入っている`, true],
    ["repeated", "もう入れた言葉", false],
    ["unknown", "辞書に無い言葉", false],
    ["dictionary-unavailable", "辞書を読めない。もう一度「決定」", false],
  ])(
    "断った理由 %s の文と、動きだけで分かるかを返すこと",
    (reason, text, conveyedByMotion) => {
      const notice = getKotobaAteBoardNotice({
        ...quiet,
        operation: { id: 0, type: "rejected", reason, changesNotice: true },
      });

      expect(notice).toMatchObject({ text, conveyedByMotion });
    },
  );

  test.each([
    [
      "辞書を待つ間",
      { ...quiet, waitingForDictionary: true },
      "辞書を読み込み中",
    ],
    ["使い切った後", { ...quiet, ended: true }, "回数切れ"],
    ["何も起きていない間", quiet, undefined],
  ])("%sの知らせを返すこと", (_, situation, expected) => {
    const notice = getKotobaAteBoardNotice(situation);

    expect(notice?.text).toBe(expected);
  });
});
