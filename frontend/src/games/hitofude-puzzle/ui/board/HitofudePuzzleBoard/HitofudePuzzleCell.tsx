import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import { getHitofudePuzzleCellPosition } from "@/games/hitofude-puzzle/puzzle/board";
import type { HitofudePuzzleCellCue } from "@/games/hitofude-puzzle/ui/board/cell-cue";

export type HitofudePuzzleCellState = "hole" | "unvisited" | "visited";

type HitofudePuzzleCellProps = {
  size: number;
  cell: number;
  state: HitofudePuzzleCellState;
  isStart: boolean;
  isHead: boolean;
  isDeadEnd: boolean;
  disabled: boolean;
  isTabStop: boolean;
  cue: HitofudePuzzleCellCue | undefined;
  spotlit: boolean;
  shown: boolean;
  onPress: (cell: number) => void;
  onFocus: (cell: number) => void;
};

const CELL_ATTRIBUTE = "data-cell";

const cuePlacementClassName = "pointer-events-none absolute inset-[7%]";

export function findCellButton(
  board: HTMLElement,
  cell: number,
): HTMLButtonElement | null {
  return board.querySelector<HTMLButtonElement>(
    `[${CELL_ATTRIBUTE}="${cell}"]`,
  );
}

const cellStateLabels = {
  hole: "穴",
  unvisited: "未通過",
  visited: "通過済み",
} as const satisfies Record<HitofudePuzzleCellState, string>;

function describeCell(
  state: HitofudePuzzleCellState,
  isStart: boolean,
  isHead: boolean,
  isDeadEnd: boolean,
): string {
  const marks = [
    isStart && "始点",
    isHead && "先端",
    isDeadEnd && "行き止まり",
  ].filter(Boolean);
  return marks.length > 0 ? marks.join(" ") : cellStateLabels[state];
}

export function HitofudePuzzleCell({
  size,
  cell,
  state,
  isStart,
  isHead,
  isDeadEnd,
  disabled,
  isTabStop,
  cue,
  spotlit,
  shown,
  onPress,
  onFocus,
}: HitofudePuzzleCellProps) {
  const { row, column } = getHitofudePuzzleCellPosition(size, cell);
  const label = [
    `${row + 1}行${column + 1}列`,
    describeCell(state, isStart, isHead, isDeadEnd),
  ].join(" ");

  return (
    <button
      type="button"
      aria-label={label}
      {...{ [CELL_ATTRIBUTE]: cell }}
      disabled={disabled}
      style={shown ? undefined : { visibility: "hidden" }}
      tabIndex={isTabStop ? 0 : -1}
      onFocus={() => onFocus(cell)}
      onClick={(event) => {
        if (event.detail === 0) {
          onPress(cell);
        }
      }}
      className="relative min-h-0 min-w-0 rounded-[22%] outline-none focus-visible:z-10 focus-visible:bg-ring/25 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default"
    >
      <TutorialSpotlight active={spotlit} className="inset-0" />
      {cue?.kind === "extended" && (
        <span
          aria-hidden="true"
          data-cell-cue={cue.kind}
          className={cuePlacementClassName}
        >
          <TutorialCue kind="acknowledgement" id={cue.id} />
        </span>
      )}
      {cue?.kind === "mark" && (
        <span
          aria-hidden="true"
          data-cell-cue="mark"
          className={cuePlacementClassName}
        >
          { }
          {cue.pointed ? (
            <TutorialCue
              kind="pointer"
              recallId={cue.recallId}
              placement="center"
            />
          ) : (
            <TutorialCue kind="mark" recallId={cue.recallId} />
          )}
        </span>
      )}
    </button>
  );
}
