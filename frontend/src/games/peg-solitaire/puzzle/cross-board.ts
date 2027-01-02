import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";

/** 全レベルで使う、十字の33穴の盤。 */
export const pegSolitaireCrossBoard = parsePegSolitaireGrid([
  "  ...  ",
  "  ...  ",
  ".......",
  ".......",
  ".......",
  "  ...  ",
  "  ...  ",
]).board;
