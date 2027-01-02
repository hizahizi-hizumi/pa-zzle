import { listPegHoles } from "@/games/peg-solitaire/problem/generation/peg-position";
import {
  drawPegSolitaireCandidate,
  listPegSolitaireCandidates,
} from "@/games/peg-solitaire/problem/generator";

describe("listPegSolitaireCandidates", () => {
  const candidates = listPegSolitaireCandidates(8);
  /** 調査で数えた、1つにできる並びの数と、見る順の先頭の5つ。 */
  const references = [
    [6, 2_369, [3310084, 4394048, 1261704, 289808, 35875]],
    [7, 10_224, [51397392, 4269856, 4623362, 98859, 27984]],
    [8, 40_468, [2903120, 12684306, 14747692, 2169624, 13176328]],
  ] as const;

  test.each(references)(
    "ペグ%d個の候補の数と、見る順が、調査と一致すること",
    (pegCount, count, first) => {
      const positions = candidates.get(pegCount)!;

      expect(positions).toHaveLength(count);
      expect(positions.slice(0, 5)).toEqual(first);
    },
  );
});

describe("drawPegSolitaireCandidate", () => {
  test("同じ番号なら、いつも同じ並びを引くこと", () => {
    const drawn = drawPegSolitaireCandidate(13, 7);

    const drawnAgain = drawPegSolitaireCandidate(13, 7);

    expect(drawnAgain).toBe(drawn);
    expect(listPegHoles(drawn)).toHaveLength(13);
  });

  test("番号ごとに違う並びを引くこと", () => {
    const drawn = Array.from({ length: 50 }, (_, drawIndex) =>
      drawPegSolitaireCandidate(12, drawIndex),
    );

    expect(new Set(drawn).size).toBe(50);
  });
});
