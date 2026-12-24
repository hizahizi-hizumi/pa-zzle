import { readFileSync } from "node:fs";
import { decodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
import {
  formatKotobaAteAnswerWords,
  parseKotobaAteAnswerWords,
} from "@/games/kotoba-ate/problem/generation/answer-words";

const fruit = { word: "くだもの", spelling: "果物" };
const aloha = { word: "あろはー", spelling: "アロハー" };

describe("formatKotobaAteAnswerWords", () => {
  test("読みの文字コード順に並べ、読み戻せる形にすること", () => {
    const text = formatKotobaAteAnswerWords([fruit, aloha]);

    expect(parseKotobaAteAnswerWords(text)).toEqual([aloha, fruit]);
  });
});

describe("parseKotobaAteAnswerWords", () => {
  test.each([
    ["順に並んでいない", "くだもの\t果物\nあろはー\tアロハー\n"],
    ["同じ言葉が2つある", "くだもの\t果物\nくだもの\t果物\n"],
    ["表記の無い", "くだもの\n"],
    ["文字数の違う", "さくら\t桜\n"],
  ])("%s 一覧を拒むこと", (_, text) => {
    const act = () => parseKotobaAteAnswerWords(text);

    expect(act).toThrow(RangeError);
  });

  test("同梱の一覧の言葉を、どれも入力で受け付けること", () => {
    const [answerWordsText, acceptedWordsText] = [
      "./answer-words.tsv",
      "../accepted-words.txt",
    ].map((path) => readFileSync(new URL(path, import.meta.url), "utf8"));
    const acceptedWords = decodeKotobaAteAcceptedWords(acceptedWordsText!);

    const unacceptedWords = parseKotobaAteAnswerWords(answerWordsText!).filter(
      ({ word }) => !acceptedWords.has(word),
    );

    expect(unacceptedWords).toEqual([]);
  });
});
