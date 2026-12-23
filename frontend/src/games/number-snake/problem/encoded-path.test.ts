import {
  decodeNumberSnakeAnswerPath,
  decodeNumberSnakeProblem,
  encodeNumberSnakePath,
  readNumberSnakeEncodedPathFeatures,
} from "@/games/number-snake/problem/encoded-path";
import featureReference from "@/games/number-snake/problem/research-feature-reference.json";
import { parseNumberSnakeBoard } from "@/games/number-snake/puzzle/board";

describe("decodeNumberSnakeProblem", () => {
  test("始めのマスと向きから道をたどり、大文字の向きで着いた数字だけを見せること", () => {
    const { board } = decodeNumberSnakeProblem("00daCeEghE");

    expect(board).toEqual(parseNumberSnakeBoard(["1 . 4", ". . .", "9 . 6"]));
  });

  const invalidCases = [
    ["盤面の外へ出る", "00aCcEggEccC"],
    ["同じマスを2度通る", "00cGcEgeccC"],
    ["知らない向きのある", "00cxEggecC"],
  ] as const;

  test.each(invalidCases)("%s道を拒否すること", (_, encodedPath) => {
    const act = () => decodeNumberSnakeProblem(encodedPath);

    expect(act).toThrow(RangeError);
  });
});

describe("encodeNumberSnakePath", () => {
  test("読み直すと同じ問題と答えの道になる表記にすること", () => {
    const encodedPath = "00daCeEghE";

    const reencoded = encodeNumberSnakePath(
      decodeNumberSnakeProblem(encodedPath),
      decodeNumberSnakeAnswerPath(encodedPath),
    );

    expect(reencoded).toBe(encodedPath);
  });

  test("隣り合わないマスへ続く道を拒否すること", () => {
    const act = () =>
      encodeNumberSnakePath(decodeNumberSnakeProblem("00daCeEghE"), [0, 8]);

    expect(act).toThrow(RangeError);
  });
});

describe("readNumberSnakeEncodedPathFeatures", () => {
  test("一辺・見えている数字の数・続けて見えない数字の最長を数えること", () => {
    const features = readNumberSnakeEncodedPathFeatures("00daCeEghE");

    expect(features).toEqual({
      size: 3,
      givenCount: 4,
      longestHiddenRunLength: 2,
    });
  });

  test.each(featureReference.cases)(
    "調査の期待値のレベル $level・候補 $candidateNumber で、3つの特徴が調査と一致すること",
    ({ encodedPath, size, givenCount, longestHiddenRunLength }) => {
      const features = readNumberSnakeEncodedPathFeatures(encodedPath);

      expect(features).toEqual({ size, givenCount, longestHiddenRunLength });
    },
  );
});
