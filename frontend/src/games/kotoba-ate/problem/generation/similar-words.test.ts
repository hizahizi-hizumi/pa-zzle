import {
  areSimilarKotobaAteAnswers,
  differsByOneKana,
} from "@/games/kotoba-ate/problem/generation/similar-words";

describe("differsByOneKana", () => {
  test.each([
    ["1文字だけ違う", "かいだん", "かいがん", true],
    ["同じ", "かいだん", "かいだん", false],
    ["2文字違う", "かいだん", "かんばん", false],
    ["文字数の違う", "かいだん", "かいだんし", false],
  ])("%s言葉の組を見分けること", (_, word, other, expected) => {
    const differs = differsByOneKana(word, other);

    expect(differs).toBe(expected);
  });
});

describe("areSimilarKotobaAteAnswers", () => {
  test.each([
    ["始まりの2文字が同じ", "かいてんもくば", "かいがらひろい", true],
    ["終わりの2文字が同じ", "どんぐりひろい", "かみしばい", false],
    ["終わりの2文字まで同じ", "たけのこ", "きのこ", true],
    ["1文字だけ違う", "かいだん", "かいがん", true],
    ["どこも重ならない", "たけのこ", "かみなり", false],
  ])("%s答えの組を見分けること", (_, word, other, expected) => {
    const similar = areSimilarKotobaAteAnswers(word, other);

    expect(similar).toBe(expected);
  });
});
