import { resolveTappedEdge } from "@/games/loop-puzzle/ui/board/repeated-tap";

describe("resolveTappedEdge", () => {
  const previous = { edge: 3, clientX: 100, clientY: 100, timeStamp: 1_000 };

  test.each([
    ["すぐ近くを続けて押した", { clientX: 112, timeStamp: 1_300 }, 3],
    ["離れた所を続けて押した", { clientX: 113, timeStamp: 1_300 }, 7],
    ["間を空けて同じ所を押した", { clientX: 100, timeStamp: 1_301 }, 7],
  ])("%s ときの辺を決めること", (_, tap, expected) => {
    const edge = resolveTappedEdge(previous, { edge: 7, clientY: 100, ...tap });

    expect(edge).toBe(expected);
  });

  test("続けて押した2回目が、どの辺とも言えない所でも、同じ辺にすること", () => {
    const edge = resolveTappedEdge(previous, {
      ...previous,
      edge: null,
      timeStamp: 1_150,
    });

    expect(edge).toBe(3);
  });

  test("前がどの辺とも言えない所なら、続けて押した辺をそのまま返すこと", () => {
    const edge = resolveTappedEdge(
      { ...previous, edge: null },
      { ...previous, edge: 7, timeStamp: 1_150 },
    );

    expect(edge).toBe(7);
  });

  test("最初の1回は、押した辺をそのまま返すこと", () => {
    const edge = resolveTappedEdge(null, { ...previous, edge: 7 });

    expect(edge).toBe(7);
  });
});
