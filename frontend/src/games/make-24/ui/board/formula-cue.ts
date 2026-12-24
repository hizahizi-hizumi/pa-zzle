import type { ReactNode } from "react";

import type { Make24FormulaEdit } from "@/games/make-24/puzzle/formula";

/** 次に押す所と、そこに重ねるチュートリアルか遊び方の印。 */
export type FormulaCue = {
  edit: Make24FormulaEdit;
  content: ReactNode;
};
