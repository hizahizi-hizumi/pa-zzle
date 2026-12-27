import { parseKotobaAteAnswerWords } from "@/games/kotoba-ate/problem/generation/answer-words";

describe("parseKotobaAteAnswerWords", () => {
  test("読みと表記を並びのまま読むこと", () => {
    const answerWords = parseKotobaAteAnswerWords(
      "あおぞら\t青空\nくだもの\t果物\n",
      4,
    );

    expect(answerWords).toEqual([
      { word: "あおぞら", spelling: "青空" },
      { word: "くだもの", spelling: "果物" },
    ]);
  });

  test.each([
    ["順に並んでいない", "くだもの\t果物\nあおぞら\t青空\n"],
    ["同じ言葉が2つある", "くだもの\t果物\nくだもの\t果物\n"],
    ["表記の無い", "くだもの\n"],
    ["文字数の違う", "かくれんぼ\tかくれんぼ\n"],
  ])("%s 一覧を拒むこと", (_, text) => {
    const act = () => parseKotobaAteAnswerWords(text, 4);

    expect(act).toThrow(RangeError);
  });
});
