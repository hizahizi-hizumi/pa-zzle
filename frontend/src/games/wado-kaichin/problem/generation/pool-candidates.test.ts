import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { difficultyLevels } from "@/games/difficulty";
import {
  assessWadoKaichinAnswer,
  groupWadoKaichinWordsByAnswer,
} from "@/games/wado-kaichin/problem/generation/pool-candidates";
import researchReference from "@/games/wado-kaichin/problem/generation/research-reference.json";
import { createWadoKaichinWordLinks } from "@/games/wado-kaichin/problem/generation/word-links";
import { parseWadoKaichinWordList } from "@/games/wado-kaichin/problem/generation/word-list";

function readWords(name: string): string[] {
  // Vite は `new URL(..., import.meta.url)` を配信用の URL へ書き換えるので、ファイルのパスから求める。
  const directory = path.dirname(fileURLToPath(import.meta.url));
  return parseWadoKaichinWordList(
    readFileSync(path.resolve(directory, name), "utf8"),
  );
}

describe("groupWadoKaichinWordsByAnswer", () => {
  test("前と後に2字ずつ以上ある字だけを、答えの候補にすること", () => {
    const groups = groupWadoKaichinWordsByAnswer([
      "限定",
      "決定",
      "定着",
      "定住",
      "着陸",
    ]);

    expect(groups).toEqual([
      { answer: "定", before: ["決", "限"], after: ["住", "着"] },
    ]);
  });
});

describe("assessWadoKaichinAnswer", () => {
  const words = {
    possible: createWadoKaichinWordLinks([
      ...readWords("accepted-words.txt"),
      ...readWords("wide-words.txt"),
    ]),
    recalled: createWadoKaichinWordLinks(readWords("recall-words.txt")),
  };
  const groups = groupWadoKaichinWordsByAnswer(readWords("problem-words.txt"));

  test.each(Object.entries(researchReference.candidateCounts))(
    "「%s」が答えの候補の数が、どのレベルでも調査コードと一致すること",
    (answer, expected) => {
      const group = groups.find((candidate) => candidate.answer === answer)!;
      const { candidates } = assessWadoKaichinAnswer(group, words);
      const counts = difficultyLevels.map(
        ({ id }) => candidates.get(id)?.length ?? 0,
      );

      expect(counts).toEqual(expected);
    },
  );
});
