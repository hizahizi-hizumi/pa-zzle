import type { NavigateFunction } from "react-router";
import {
  openGameGuide,
  readGameGuideDifficulty,
  readGameGuideReturnTo,
} from "@/app/navigation/game-guide-navigation";

describe("readGameGuideReturnTo", () => {
  const gameId = "nanpure";
  const valid = [
    "/puzzles/nanpure",
    "/puzzles/nanpure?level=3",
    "/puzzles/nanpure/play/np-123456",
  ];
  const invalid = [
    "/",
    "/puzzles/water-sort",
    "/puzzles/nanpure/playful",
    "https://example.com",
    "/puzzles/nanpure/tutorial",
  ];

  test.each(valid)("元の画面を開けるURLを取得できること: %s", (returnTo) => {
    const result = readGameGuideReturnTo({ returnTo }, gameId);

    expect(result).toBe(returnTo);
  });

  test.each(invalid)(
    "元の画面として不適切なURLを採用しないこと: %s",
    (returnTo) => {
      const result = readGameGuideReturnTo({ returnTo }, gameId);

      expect(result).toBeNull();
    },
  );
});

describe("readGameGuideDifficulty", () => {
  const selectedLevel = { difficulty: "3" };

  test("ゲームホームで選んだレベルを取得できること", () => {
    const result = readGameGuideDifficulty(selectedLevel);

    expect(result).toBe("3");
  });
});

describe("openGameGuide", () => {
  let navigate: NavigateFunction;

  beforeEach(() => {
    navigate = vi.fn();
  });

  test("履歴を置き換えずに、開いた画面と選んでいたレベルを渡して遊び方へ移ること", () => {
    openGameGuide(
      navigate,
      "nanpure",
      "how-to",
      "/puzzles/nanpure?level=3",
      "3",
    );

    expect(navigate).toHaveBeenCalledWith("/puzzles/nanpure/how-to", {
      state: { returnTo: "/puzzles/nanpure?level=3", difficulty: "3" },
    });
  });
});
