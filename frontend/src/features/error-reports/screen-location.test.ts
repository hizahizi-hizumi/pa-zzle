import { describeScreen } from "@/features/error-reports/screen-location";

describe("describeScreen", () => {
  test.each([
    ["/", "home", null, null],
    ["/records", "records", null, null],
    ["/settings", "settings", null, null],
    ["/home-screen", "home-screen", null, null],
    ["/about", "about", null, null],
    ["/about/licenses", "licenses", null, null],
    ["/puzzles/nanpure", "game-home", "nanpure", null],
    ["/puzzles/nanpure/how-to", "how-to", "nanpure", null],
    ["/puzzles/nanpure/tutorial", "tutorial", "nanpure", null],
    ["/puzzles/nanpure/play/0123456789", "play", "nanpure", "0123456789"],
    ["/puzzles/nanpure/result/nanpure-1-seed", "result", "nanpure", null],
    ["/puzzles/nanpure/performance", "performance", "nanpure", null],
    ["/puzzles/nanpure/constructor", "other", "nanpure", null],
    ["/puzzles/unknown-name/play/0123456789", "other", null, null],
    ["/unknown/path", "other", null, null],
  ])("%s を %s の画面とすること", (path, screen, gameId, problemId) => {
    const location = describeScreen(path);

    expect(location).toEqual({ screen, gameId, problemId });
  });
});
