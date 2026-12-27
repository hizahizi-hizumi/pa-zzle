import {
  countReflectionBoardPieces,
  parseReflectionBoard,
} from "@/games/reflection/puzzle/board";
import { computeReflectionClues } from "@/games/reflection/puzzle/laser";
import {
  isReflectionSolved,
  listReflectionClueMatches,
} from "@/games/reflection/puzzle/rules";

describe("isReflectionSolved", () => {
  const solution = parseReflectionBoard(["...", "./.", "..@"]);
  const target = {
    inventory: countReflectionBoardPieces(solution),
    clues: computeReflectionClues(solution),
  };
  const cases = [
    ["正解配置", ["...", "./.", "..@"], true],
    ["ピースを置き切っていない盤面", ["...", "./.", "..."], false],
    ["ヒントが揃わない盤面", ["/..", "...", "..@"], false],
    ["手持ちに無いピースを置いた盤面", ["o..", "./.", "..@"], false],
  ] as const;

  test.each(cases)("%s のクリアを判定すること", (_, rows, expected) => {
    const result = isReflectionSolved(parseReflectionBoard(rows), target);

    expect(result).toBe(expected);
  });
});

describe("listReflectionClueMatches", () => {
  const solution = parseReflectionBoard(["/..", "...", "..@"]);
  const clues = computeReflectionClues(solution);

  test("正解配置では全外周ヒントが一致すること", () => {
    const matches = listReflectionClueMatches(solution, clues);

    expect(matches).toEqual(Array(12).fill(true));
  });

  test("空の盤面では、まっすぐ抜ける光と同じ外周ヒントだけが一致すること", () => {
    const matches = listReflectionClueMatches(
      parseReflectionBoard(["...", "...", "..."]),
      clues,
    );

    expect(matches).toEqual([
      false,
      true,
      false,
      false,
      true,
      false,
      false,
      true,
      false,
      false,
      true,
      false,
    ]);
  });

  test("行き先が同じでも通るマスの数が違う外周ヒントは一致としないこと", () => {
    const matches = listReflectionClueMatches(
      parseReflectionBoard(["...", "...", "..@"]),
      clues,
    );

    expect(matches).toEqual([
      false,
      true,
      true,
      false,
      true,
      true,
      false,
      true,
      true,
      false,
      true,
      true,
    ]);
  });
  test("退出の数と種類が同じでも、出た先の外周ヒントの目標が違えば一致としないこと", () => {
    const exitClues = computeReflectionClues(
      parseReflectionBoard(["...", "...", "../"]),
    );
    const board = parseReflectionBoard(["...", "...", "/.."]);

    const matches = listReflectionClueMatches(board, exitClues);

    expect(computeReflectionClues(board)[0]).toEqual(exitClues[0]);
    expect(computeReflectionClues(board)[6]).toEqual(exitClues[6]);
    expect(matches).toEqual([
      false,
      true,
      false,
      true,
      true,
      false,
      false,
      true,
      false,
      true,
      true,
      false,
    ]);
  });
});
