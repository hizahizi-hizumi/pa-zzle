import { LockMark } from "@/games/pipe-puzzle/ui/board/LockMark";

/** 固定すると盤面のマスの四隅に付く留め具。 */
export function LockIcon() {
  return (
    <svg
      viewBox="-.5 -.5 1 1"
      aria-hidden="true"
      className="size-5 shrink-0 outline-(length:--border-width-play-line) outline-current outline-solid"
    >
      <LockMark />
    </svg>
  );
}
