import type { ReactNode } from "react";
import type { Kana } from "@/games/kana";

/** 次に押す所に重ねる印。 */
export type ReadingCue = {
  target:
    | { type: "kana"; kana: Kana }
    | { type: "kanji"; kanji: string }
    | { type: "change-form" }
    | { type: "erase" };
  content: ReactNode;
};
