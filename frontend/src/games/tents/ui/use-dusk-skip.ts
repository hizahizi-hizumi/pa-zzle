import { useState } from "react";

type DuskSkip = {
  duskSkipped: boolean;
  skipDusk: () => void;
};

/** クリアの演出を飛ばしたら、盤面の外の野原も一緒に暮れさせる。昼に戻ると、飛ばしたことを忘れる。 */
export function useDuskSkip(dusk: boolean): DuskSkip {
  const [duskSkipped, setDuskSkipped] = useState(false);
  if (!dusk && duskSkipped) {
    setDuskSkipped(false);
  }
  return { duskSkipped, skipDusk: () => setDuskSkipped(true) };
}
