/** 長い処理を分けるために、描画と操作を先に済ませてから続ける。隠れた画面では遅らされるので、タイマーは使わない。 */
export function yieldToBrowser(): Promise<void> {
  const { port1, port2 } = new MessageChannel();
  return new Promise((resolve) => {
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
}
