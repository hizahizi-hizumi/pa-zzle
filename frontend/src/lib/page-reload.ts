const SERVER_CHECK_LIMIT_MS = 5_000;

/** 通信できないまま読み込み直すと、アプリごとブラウザのエラー画面に置き換わる。 */
export async function canReloadPage(): Promise<boolean> {
  try {
    const { ok, type } = await fetch(window.location.href, {
      method: "HEAD",
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(SERVER_CHECK_LIMIT_MS),
    });
    // ログインが切れていると、ログイン画面へ転送される。
    return ok || type === "opaqueredirect";
  } catch {
    return false;
  }
}
