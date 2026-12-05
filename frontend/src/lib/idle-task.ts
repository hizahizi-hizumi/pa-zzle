/** ブラウザが手の空いたときに `task` を1回動かす。返す関数で取り消す。`requestIdleCallback` が無ければ次の機会に動かす。 */
export function scheduleIdleTask(task: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(task);
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(task, 0);
  return () => window.clearTimeout(handle);
}
