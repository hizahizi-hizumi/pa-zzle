import { gameCatalog } from "@/app/game-integration/game-catalog";
import { findGameScreens } from "@/app/game-integration/game-screens";

describe("findGameScreens", () => {
  const gameIds = gameCatalog.map(({ id }) => id);

  test.each(gameIds)(
    "プレイ画面・遊び方・チュートリアルを見つけられること: %s",
    (gameId) => {
      const screens = findGameScreens(gameId);

      expect(screens).toMatchObject({
        Play: expect.any(Function),
        HowToPlay: expect.any(Function),
        Tutorial: expect.any(Function),
      });
    },
  );
});
