import type { ReactNode } from "react";

import type { Make24FormulaEdit } from "@/games/make-24/puzzle/formula";

/** 次に押す所と、そこに重ねるチュートリアルか遊び方の印。 */
export type FormulaCue = {
  edit: Make24FormulaEdit;
  content: ReactNode;
};

/** 式の `start` から `end` の手前までの字と、そこに重ねるチュートリアルの合図。 */
export type FormulaHighlight = {
  start: number;
  end: number;
  content: ReactNode;
};
