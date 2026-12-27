import { act } from "@testing-library/react";
import type { DataRouter } from "react-router";

/** 履歴を戻る遷移は `navigate` の後に届くので、届くまで待つ。 */
export async function goBackInBrowser(router: DataRouter): Promise<void> {
  await act(async () => {
    const arrived = new Promise<void>((resolve) => {
      window.addEventListener("popstate", () => resolve(), { once: true });
    });
    await router.navigate(-1);
    await arrived;
  });
}
