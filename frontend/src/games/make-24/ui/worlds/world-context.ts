import { createContext, use } from "react";

import type { TapHandlers } from "@/components/touch-tap";
import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import type { Make24WorldProps } from "@/games/make-24/ui/worlds/world-contract";

type WorldButtonsContextValue = Pick<
  Make24WorldProps,
  "selection" | "enabled" | "onPressCard" | "onPressOperator"
> & {
  cards: Make24Cards;
  getTapHandlers: (onTap: () => void) => TapHandlers;
};

export const WorldButtonsContext =
  createContext<WorldButtonsContextValue | null>(null);

export function useWorldButtons(): WorldButtonsContextValue {
  const value = use(WorldButtonsContext);
  if (value === null) {
    throw new Error("世界の札と記号は WorldScreen の中に置く");
  }
  return value;
}
