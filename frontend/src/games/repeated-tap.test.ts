import { resolveRepeatedTap } from "@/games/repeated-tap";

describe("resolveRepeatedTap", () => {
  const previous = { target: 3, clientX: 100, clientY: 100, timeStamp: 1_000 };

  test.each([
    ["すぐ近くを続けて押した", { clientX: 112, timeStamp: 1_300 }, 3],
    ["離れた所を続けて押した", { clientX: 113, timeStamp: 1_300 }, 7],
    ["間を空けて同じ所を押した", { clientX: 100, timeStamp: 1_301 }, 7],
  ])("%s ときの、押した所を決めること", (_, tap, expected) => {
    const target = resolveRepeatedTap(previous, {
      target: 7,
      clientY: 100,
      ...tap,
    });

    expect(target).toBe(expected);
  });

  test("続けて押した2回目が、どこを押したとも言えない所でも、同じ所にすること", () => {
    const target = resolveRepeatedTap(previous, {
      ...previous,
      target: null,
      timeStamp: 1_150,
    });

    expect(target).toBe(3);
  });

  test("前がどこを押したとも言えない所なら、続けて押した所をそのまま返すこと", () => {
    const target = resolveRepeatedTap(
      { ...previous, target: null },
      { ...previous, target: 7, timeStamp: 1_150 },
    );

    expect(target).toBe(7);
  });

  test("最初の1回は、押した所をそのまま返すこと", () => {
    const target = resolveRepeatedTap(null, { ...previous, target: 7 });

    expect(target).toBe(7);
  });
});
