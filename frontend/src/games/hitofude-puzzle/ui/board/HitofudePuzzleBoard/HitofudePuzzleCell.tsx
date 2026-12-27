import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import { getHitofudePuzzleCellPosition } from "@/games/hitofude-puzzle/puzzle/board";
import type { HitofudePuzzleCellCue } from "@/games/hitofude-puzzle/ui/board/cell-cue";
import { cn } from "@/lib/utils";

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

/**
 * 印と応えは、盤面の絵のマスと同じ四角に沿って囲む。マスの縁の格子線や穴の縁と重ねると線に紛れるので、
 * マスの内側へ少し寄せて、格子線と離した四角にする。
 */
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
      // ポインター入力は盤面で扱うため、押下を二重に実行しない。
      onClick={(event) => {
        if (event.detail === 0) {
          onPress(cell);
        }
      }}
      // フォーカスの枠は先端の丸と重ならないよう、マスの外側に沿わせる。
      className={cn(
        "relative min-h-0 min-w-0 rounded-[22%] outline-none focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default",
        // 先端の白い丸を、フォーカスの膜で灰色にしない。
        !isHead && "focus-visible:bg-ring/25",
      )}
    >
      <TutorialSpotlight active={spotlit} className="inset-0" />
      {cue?.kind === "extended" && (
        <span
          aria-hidden="true"
          data-cell-cue={cue.kind}
          className={cuePlacementClassName}
        >
          <TutorialCue ground="light" kind="acknowledgement" id={cue.id} />
        </span>
      )}
      {cue?.kind === "mark" && (
        <span
          aria-hidden="true"
          data-cell-cue="mark"
          className={cuePlacementClassName}
        >
          {state === "visited" && (
            // 印の黒い線が濃い道に沈まないよう、線の下に白い線を敷く。
            <span className="absolute inset-0 border-4 border-white" />
          )}
          {/* 下の縁から指すと、下の段の印では盤面の下の一言に指が重なるので、まだ何も無いマスの中を指す。 */}
          {cue.pointed ? (
            <TutorialCue
              ground="light"
              kind="pointer"
              recallId={cue.recallId}
              placement="center"
            />
          ) : (
            <TutorialCue ground="light" kind="mark" recallId={cue.recallId} />
          )}
        </span>
      )}
    </button>
  );
}
