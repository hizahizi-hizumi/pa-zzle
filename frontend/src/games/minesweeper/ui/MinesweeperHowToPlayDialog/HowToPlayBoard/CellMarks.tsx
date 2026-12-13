import {
  HowToPlayPressHint,
  type HowToPlayPressHintGesture,
} from "@/components/HowToPlayPressHint";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import type { MinesweeperExampleCandidate } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/example-board";

type CellMarksProps = {
  candidate?: MinesweeperExampleCandidate;
  hint?: HowToPlayPressHintGesture;
  pressed?: boolean;
  occupied?: boolean;
};

const candidateVerdicts = {
  safe: "allowed",
  mine: "disallowed",
} as const satisfies Record<
  MinesweeperExampleCandidate,
  "allowed" | "disallowed"
>;

export function CellMarks({
  candidate,
  hint,
  pressed = false,
  occupied = false,
}: CellMarksProps) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      {pressed ? (
        <span
          data-pressed
          className="absolute inset-[3px] rounded-[3px] border-2 border-muted-foreground"
        />
      ) : null}
      {candidate === undefined ? null : (
        <span className="absolute inset-[28%]">
          <HowToPlayVerdictMark
            verdict={candidateVerdicts[candidate]}
            placement="board-tag"
          />
        </span>
      )}
      {hint === undefined ? null : (
        <HowToPlayPressHint
          frame="inside"
          outline="square"
          pointer={
            occupied || candidate !== undefined ? "inside-corner" : "center"
          }
          gesture={hint}
        />
      )}
    </span>
  );
}
