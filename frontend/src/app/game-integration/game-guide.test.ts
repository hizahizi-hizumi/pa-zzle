import { gameCatalog } from "@/app/game-integration/game-catalog";
import { findGameGuide } from "@/app/game-integration/game-guide";

describe("findGameGuide", () => {
  // ことば当てのチュートリアルは、まだ作られていない。登録したら除外を外す。
  const gameIds = gameCatalog
    .map(({ id }) => id)
    .filter((id) => id !== "kotoba-ate");

  test.each(gameIds)(
    "遊び方とチュートリアルを見つけられること: %s",
    (gameId) => {
      const guide = findGameGuide(gameId);

      expect(guide).toEqual({
        HowToPlay: expect.any(Function),
        Tutorial: expect.any(Function),
      });
    },
  );
});
