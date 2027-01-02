import { createContext } from "react";

import type { TapHandlers } from "@/components/touch-tap";

/** `PlayKeyPad` が、並べた `PlayKey` のタップをまとめて受けるときに渡す。`null` なら、キーが1つずつ受ける。 */
export const PlayKeyTapContext = createContext<
  ((onTap: () => void) => TapHandlers) | null
>(null);
