import { parseReflectionBoard } from "@/games/reflection/puzzle/board";
import { traceReflectionLaser } from "@/games/reflection/puzzle/laser";
import { _private } from "@/games/reflection/ui/board/ReflectionBoard/use-beam-start-progress";

const { getSharedProgress } = _private;

function createLaser(row: string, index = 1) {
  const board = parseReflectionBoard(["...", row, "..."]);
  const entry = { side: "left", index } as const;
  return { entry, trace: traceReflectionLaser(board, entry) };
}

describe("getSharedProgress", () => {
  const cases = [
    ["光を出していなかったので、入った所から", null, createLaser("..."), 0],
    [
      "別のヒントの光に替わったので、入った所から",
      createLaser("...", 0),
      createLaser("..."),
      0,
    ],
    [
      "2マス目に置いた鏡で曲がるので、2マス目の中心から",
      createLaser("..."),
      createLaser("./."),
      1.5 / 3,
    ],
    [
      "2マス目に置いたブラックホールで止まるので、伸ばす所が無い",
      createLaser("..."),
      createLaser(".@."),
      1,
    ],
  ] as const;

  test.each(cases)("%s伸ばすこと", (_, before, after, expected) => {
    const progress = getSharedProgress(before, after);

    expect(progress).toBeCloseTo(expected);
  });
});
