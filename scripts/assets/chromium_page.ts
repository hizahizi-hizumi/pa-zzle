import { createRequire } from "node:module";
import type { Page } from "playwright";

/** `evaluate` は、引数の型が型引数のままでも渡せる形に絞る。playwright の型はハンドルを含む引数を展開するため。 */
type ChromiumPage = Omit<Page, "evaluate"> & {
  evaluate: <Argument, Result>(
    pageFunction: (argument: Argument) => Promise<Result>,
    argument: Argument,
  ) => Promise<Result>;
};

const { loadPlaywright } = createRequire(import.meta.url)(
  "../playwright-load.cjs",
) as {
  loadPlaywright: () => {
    chromium: {
      launch: () => Promise<{
        newPage: () => Promise<ChromiumPage>;
        close: () => Promise<void>;
      }>;
    };
  };
};

export async function withChromiumPage<Result>(
  use: (page: ChromiumPage) => Promise<Result>,
): Promise<Result> {
  const browser = await loadPlaywright().chromium.launch();
  try {
    return await use(await browser.newPage());
  } finally {
    await browser.close();
  }
}
