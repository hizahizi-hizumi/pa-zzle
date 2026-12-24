import type { KotobaAteRejectionReason } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { getKotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";

const quiet = {
  operation: null,
  ended: false,
  wordLength: 7,
};

describe("getKotobaAteBoardNotice", () => {
  test.each<[KotobaAteRejectionReason, string]>([
    ["incomplete", "7文字に足りない"],
    ["full", "もう7文字入っている"],
    ["repeated", "もう入れた並び"],
  ])("断った理由 %s の文を返すこと", (reason, expected) => {
    const notice = getKotobaAteBoardNotice({
      ...quiet,
      operation: { id: 0, type: "rejected", reason, changesNotice: true },
    });

    expect(notice).toBe(expected);
  });

  test.each([
    ["使い切った後", { ...quiet, ended: true }, "回数切れ"],
    ["何も起きていない間", quiet, null],
  ])("%sの知らせを返すこと", (_, situation, expected) => {
    const notice = getKotobaAteBoardNotice(situation);

    expect(notice).toBe(expected);
  });
});
