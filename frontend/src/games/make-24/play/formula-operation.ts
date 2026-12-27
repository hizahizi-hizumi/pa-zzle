import type { Make24FormulaToken } from "@/games/make-24/puzzle/formula";

export type Make24FormulaOperationContent =
  | { type: "inserted"; token: Make24FormulaToken }
  | { type: "replaced"; token: Make24FormulaToken }
  | { type: "deleted"; token: Make24FormulaToken }
  | { type: "digits-pending"; digits: string }
  | { type: "digits-cancelled"; digits: string }
  | { type: "caret-moved" }
  | { type: "refused" };

export type Make24FormulaOperation = {
  id: number;
} & Make24FormulaOperationContent;
