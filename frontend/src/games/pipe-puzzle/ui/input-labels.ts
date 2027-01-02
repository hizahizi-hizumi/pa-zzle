import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";

export const PIPE_PUZZLE_INPUT_MODE_LABELS = {
  turn: "回す",
  lock: "固定",
} as const satisfies Record<PipePuzzleInputMode, string>;
