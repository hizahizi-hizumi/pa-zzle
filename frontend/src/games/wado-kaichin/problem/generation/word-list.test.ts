import { parseWadoKaichinWordList } from "@/games/wado-kaichin/problem/generation/word-list";

describe("parseWadoKaichinWordList", () => {
  test("熟語を、書いてある順に読むこと", () => {
    const words = parseWadoKaichinWordList("人生\n学生\n人間\n");

    expect(words).toEqual(["人生", "学生", "人間"]);
  });

  test.each([
    ["3字の言葉がある", "人生\n人生観\n"],
    ["1字の言葉がある", "人\n"],
    ["同じ字を重ねた言葉がある", "人人\n"],
    ["同じ言葉が2つある", "人生\n学生\n人生\n"],
  ])("%s一覧を拒むこと", (_, text) => {
    const act = () => parseWadoKaichinWordList(text);

    expect(act).toThrow(RangeError);
  });
});
