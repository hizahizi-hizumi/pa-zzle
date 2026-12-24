import type { KotobaAteRejectionReason } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { getKotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";

const quiet = {
  operation: null,
  waitingForDictionary: false,
  ended: false,
  wordLength: 7,
};

describe("getKotobaAteBoardNotice", () => {
  test.each<[KotobaAteRejectionReason, string]>([
    ["incomplete", "7文字に足りない"],
    ["full", "もう7文字入っている"],
    ["repeated", "もう入れた言葉"],
    ["unknown", "辞書に無い言葉"],
    ["dictionary-unavailable", "辞書を読めない。もう一度「決定」"],
  ])("断った理由 %s の文を返すこと", (reason, expected) => {
    const notice = getKotobaAteBoardNotice({
      ...quiet,
      operation: { id: 0, type: "rejected", reason, changesNotice: true },
    });

    expect(notice).toBe(expected);
  });

  test.each([
    [
      "辞書を待つ間",
      { ...quiet, waitingForDictionary: true },
      "辞書を読み込み中",
    ],
    ["使い切った後", { ...quiet, ended: true }, "回数切れ"],
    ["何も起きていない間", quiet, null],
  ])("%sの知らせを返すこと", (_, situation, expected) => {
    const notice = getKotobaAteBoardNotice(situation);

    expect(notice).toBe(expected);
  });
});
