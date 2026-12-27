import type { DataRouter } from "react-router";

import { createAppRouter } from "@/app/navigation/app-router";

const routes = [
  { path: "/", element: null },
  { path: "/puzzles/:game", element: null },
  { path: "/puzzles/:game/play/:problemId", element: null },
  { path: "/puzzles/:game/result/:recordId", element: null },
];

function findResultProblemId(_: string, recordId: string): string | null {
  return recordId === "known-record" ? "solved-problem" : null;
}

describe("createAppRouter", () => {
  let router: DataRouter;

  async function goBack(): Promise<string> {
    const arrived = new Promise<void>((resolve) => {
      const unsubscribe = router.subscribe(({ historyAction, navigation }) => {
        if (historyAction === "POP" && navigation.state === "idle") {
          unsubscribe();
          resolve();
        }
      });
    });
    await router.navigate(-1);
    await arrived;
    const { pathname, search } = router.state.location;
    return pathname + search;
  }

  beforeEach(() => {
    window.history.replaceState(null, "", "/");
    router = createAppRouter(routes, findResultProblemId);
  });
  afterEach(() => {
    router.dispose();
    window.history.replaceState(null, "", "/");
  });

  const returns = [
    [
      "問題を指定せずに開いたゲームのホームへプレイから戻ると、遊んでいた問題を指定する",
      "/puzzles/nanpure",
      "/puzzles/nanpure/play/played",
      "/puzzles/nanpure?problem=played",
    ],
    [
      "ほかの問題を指定していたゲームのホームへプレイから戻ると、遊んでいた問題に替える",
      "/puzzles/nanpure?problem=chosen",
      "/puzzles/nanpure/play/played",
      "/puzzles/nanpure?problem=played",
    ],
    [
      "結果から戻ると、結果の問題を指定する",
      "/puzzles/nanpure",
      "/puzzles/nanpure/result/known-record",
      "/puzzles/nanpure?problem=solved-problem",
    ],
    [
      "問題の分からない結果から戻ると、指定を変えない",
      "/puzzles/nanpure?problem=chosen",
      "/puzzles/nanpure/result/unknown-record",
      "/puzzles/nanpure?problem=chosen",
    ],
    [
      "ほかのゲームのプレイから戻ると、指定を変えない",
      "/puzzles/nanpure?problem=chosen",
      "/puzzles/takuzu/play/played",
      "/puzzles/nanpure?problem=chosen",
    ],
    [
      "ゲームのホームでない画面へ戻ると、URL を変えない",
      "/",
      "/puzzles/nanpure/play/played",
      "/",
    ],
  ] as const;

  test.each(returns)("%sこと", async (_, home, left, expected) => {
    await router.navigate(home);
    await router.navigate(left);

    const returned = await goBack();

    expect(returned).toBe(expected);
  });
});
