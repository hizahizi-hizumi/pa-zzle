import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { render } from "@testing-library/react";
import type { ComponentType } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import type { GameCatalogEntry } from "@/app/game-integration/game-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";

type PlayTarget = { difficulty: DifficultyLevel; problemId: ProblemId };

/** 1つのゲームのプレイ画面を、その問題の URL で開いた状態で描く。移る先の画面は、着いたことが分かる文だけを出す。 */
export function renderPlayable(
  Playable: ComponentType<PlayTarget>,
  gameId: GameCatalogEntry["id"],
  target: PlayTarget,
): ReturnType<typeof createMemoryRouter> {
  const router = createMemoryRouter(
    [
      {
        path: "/puzzles/:game/play/:problemId",
        element: <Playable {...target} />,
      },
      { path: "/puzzles/:game", element: <p>ゲームのホーム画面</p> },
      { path: "/puzzles/:game/result/:recordId", element: <p>結果画面</p> },
    ],
    { initialEntries: [`/puzzles/${gameId}/play/${target.problemId}`] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
