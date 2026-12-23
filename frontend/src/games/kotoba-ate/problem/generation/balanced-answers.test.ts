import { selectBalancedKotobaAteAnswers } from "@/games/kotoba-ate/problem/generation/balanced-answers";

describe("selectBalancedKotobaAteAnswers", () => {
  const words = ["ああいい", "ああうう", "かかいい", "かかうう", "ささええ"];

  test("上限を守って、並びの先の言葉から選ぶこと", () => {
    const selected = selectBalancedKotobaAteAnswers(words, 2, {
      start: 2,
      ending: 2,
    });

    expect(selected).toEqual(["ああいい", "ああうう"]);
  });

  describe("先の言葉を選んだままでは、後の言葉を足せない場合", () => {
    // 「ああいい」を選ぶと、残りは始まりか終わりが重なる。外して入れ替えると2語になる。
    const crossingWords = ["ああいい", "ああうう", "かかいい"];

    test("選んだ言葉を入れ替えて、数をそろえること", () => {
      const selected = selectBalancedKotobaAteAnswers(crossingWords, 2, {
        start: 1,
        ending: 1,
      });

      expect(selected).toEqual(["ああうう", "かかいい"]);
    });
  });

  test("上限を守ると足りなければ、null を返すこと", () => {
    const selected = selectBalancedKotobaAteAnswers(words, 4, {
      start: 1,
      ending: 1,
    });

    expect(selected).toBeNull();
  });
});
