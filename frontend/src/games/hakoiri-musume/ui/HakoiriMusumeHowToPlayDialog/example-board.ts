import {
  getHakoiriMusumeCell,
  getHakoiriMusumeCellPosition,
  type HakoiriMusumeCellPosition,
  type HakoiriMusumeLayout,
  hakoiriMusumePieceShapes,
  isHakoiriMusumePieceInsideBoard,
} from "@/games/hakoiri-musume/puzzle/board";
import {
  type HakoiriMusumeDirection,
  hakoiriMusumeDirections,
  hakoiriMusumeStepByDirection,
  isHakoiriMusumeCleared,
  moveHakoiriMusumePiece,
} from "@/games/hakoiri-musume/puzzle/rules";
import type { HakoiriMusumeState } from "@/games/hakoiri-musume/puzzle/state";
import type {
  HakoiriMusumeExampleStep,
  HakoiriMusumeHowToPlayExample,
  HakoiriMusumeStepExample,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-boards";

export type HakoiriMusumeExampleMove = {
  state: HakoiriMusumeState;
  from: number;
  to: number;
  cellCount: number;
};

/** 続けてなぞる手がかり。`directions` は1マスごとの向きを順に並べる。 */
export type HakoiriMusumeExampleHint = {
  pieceIndex: number;
  directions: readonly HakoiriMusumeDirection[];
};

export type HakoiriMusumeDirectionMark = HakoiriMusumeExampleStep & {
  allowed: boolean;
};

export type HakoiriMusumeStepAnswer = "allowed" | "disallowed" | "done";

/** 行き先を描かない盤面は、`isHakoiriMusumeCleared` では運び終えたことになるので、解き終えない盤面として扱う。 */
export function isHakoiriMusumeExampleCleared(
  layout: HakoiriMusumeLayout,
  state: HakoiriMusumeState,
): boolean {
  return layout.goals.length > 0 && isHakoiriMusumeCleared(layout, state);
}

/** 動けない向きに当たるか解き終えたら、そこで止める。1マスも動かなければ `null`。 */
export function moveHakoiriMusumeExamplePiece(
  layout: HakoiriMusumeLayout,
  before: HakoiriMusumeState,
  pieceIndex: number,
  directions: readonly HakoiriMusumeDirection[],
): HakoiriMusumeExampleMove | null {
  let state = before;
  let cellCount = 0;
  for (const direction of directions) {
    const next = isHakoiriMusumeExampleCleared(layout, state)
      ? null
      : moveHakoiriMusumePiece(layout, state, pieceIndex, direction);
    if (next === null) {
      break;
    }
    state = next;
    cellCount += 1;
  }
  return cellCount === 0
    ? null
    : {
        state,
        from: before.pieces[pieceIndex]!.cell,
        to: state.pieces[pieceIndex]!.cell,
        cellCount,
      };
}

export function isHakoiriMusumeExampleChanged(
  { pieces }: HakoiriMusumeHowToPlayExample,
  state: HakoiriMusumeState,
): boolean {
  return state.pieces.some(
    (piece, pieceIndex) => piece.cell !== pieces[pieceIndex]?.cell,
  );
}

type HintPath = {
  pieceIndex: number;
  directions: readonly HakoiriMusumeDirection[];
  /** 始めの所から終わりまでに、駒の左上が順に通るマス。 */
  cells: readonly number[];
};

/** 誘う手を、駒ごとの道にまとめる。 */
function listHintPaths({
  layout,
  pieces,
  hints,
}: HakoiriMusumeHowToPlayExample): HintPath[] {
  const pieceIndices = [...new Set(hints.map(({ pieceIndex }) => pieceIndex))];
  return pieceIndices.map((pieceIndex) => {
    const directions = hints
      .filter((hint) => hint.pieceIndex === pieceIndex)
      .map(({ direction }) => direction);
    const cells = [pieces[pieceIndex]!.cell];
    for (const direction of directions) {
      cells.push(
        getHakoiriMusumeCell(
          layout,
          stepPosition(
            getHakoiriMusumeCellPosition(layout, cells.at(-1)!),
            direction,
          ),
        ),
      );
    }
    return { pieceIndex, directions, cells };
  });
}

/**
 * どの駒も誘う道の上か始めの所にあれば、運び終えていない駒の残りの道を返す。運ぶ順を替えられる例では、後の駒から先に運んでも続きを
 * 示す。
 */
export function findHakoiriMusumeExampleHint(
  example: HakoiriMusumeHowToPlayExample,
  state: HakoiriMusumeState,
): HakoiriMusumeExampleHint | null {
  const paths = listHintPaths(example);
  const onPath = state.pieces.every((piece, pieceIndex) =>
    (
      paths.find((path) => path.pieceIndex === pieceIndex)?.cells ?? [
        example.pieces[pieceIndex]!.cell,
      ]
    ).includes(piece.cell),
  );
  if (!onPath) {
    return null;
  }
  for (const { pieceIndex, directions, cells } of paths) {
    const rest = directions.slice(
      cells.indexOf(state.pieces[pieceIndex]!.cell),
    );
    if (
      rest.length > 0 &&
      moveHakoiriMusumePiece(example.layout, state, pieceIndex, rest[0]!)
    ) {
      return { pieceIndex, directions: rest };
    }
  }
  return null;
}

/**
 * 指のスクロールを止める駒。手がかりの付いた駒と、今の盤面で上か下へ動かせる駒にして、通る手はどれも指で試せるようにする。縦に
 * 動かせない駒の上では、指でページを送れる。
 */
export function listHakoiriMusumeTouchLockPieces(
  { layout }: HakoiriMusumeHowToPlayExample,
  state: HakoiriMusumeState,
  hint: HakoiriMusumeExampleHint | null,
): number[] {
  return state.pieces.flatMap((_, pieceIndex) =>
    pieceIndex === hint?.pieceIndex ||
    moveHakoiriMusumePiece(layout, state, pieceIndex, "up") ||
    moveHakoiriMusumePiece(layout, state, pieceIndex, "down")
      ? [pieceIndex]
      : [],
  );
}

function stepPosition(
  { row, column }: HakoiriMusumeCellPosition,
  direction: HakoiriMusumeDirection,
): HakoiriMusumeCellPosition {
  const step = hakoiriMusumeStepByDirection[direction];
  return { row: row + step.row, column: column + step.column };
}

/** 箱の外へ向かう向きは、縁で止まることが見て分かるので含めない。 */
export function listHakoiriMusumeDirectionMarks(
  layout: HakoiriMusumeLayout,
  state: HakoiriMusumeState,
  pieceIndex: number,
): HakoiriMusumeDirectionMark[] {
  const piece = state.pieces[pieceIndex]!;
  const position = getHakoiriMusumeCellPosition(layout, piece.cell);
  return hakoiriMusumeDirections
    .filter((direction) =>
      isHakoiriMusumePieceInsideBoard(
        layout,
        piece.kind,
        stepPosition(position, direction),
      ),
    )
    .map((direction) => ({
      pieceIndex,
      direction,
      allowed:
        moveHakoiriMusumePiece(layout, state, pieceIndex, direction) !== null,
    }));
}

/** 始めの所から `step` の向きへ進んでいれば、その手を試し終えたとみなす。 */
function judgeMove(
  { layout, pieces, step }: HakoiriMusumeStepExample,
  state: HakoiriMusumeState,
): HakoiriMusumeStepAnswer {
  const { pieceIndex, direction } = step;
  const start = getHakoiriMusumeCellPosition(layout, pieces[pieceIndex]!.cell);
  const now = getHakoiriMusumeCellPosition(
    layout,
    state.pieces[pieceIndex]!.cell,
  );
  const vector = hakoiriMusumeStepByDirection[direction];
  const advanced =
    (now.row - start.row) * vector.row +
    (now.column - start.column) * vector.column;
  if (advanced > 0) {
    return "done";
  }
  return moveHakoiriMusumePiece(layout, state, pieceIndex, direction) === null
    ? "disallowed"
    : "allowed";
}

function judgeExit(
  { layout, step }: HakoiriMusumeStepExample,
  state: HakoiriMusumeState,
): HakoiriMusumeStepAnswer {
  if (isHakoiriMusumeExampleCleared(layout, state)) {
    return "done";
  }
  const next = moveHakoiriMusumePiece(
    layout,
    state,
    step.pieceIndex,
    step.direction,
  );
  return next && isHakoiriMusumeExampleCleared(layout, next)
    ? "allowed"
    : "disallowed";
}

/** 例が見せる手の、今の盤面での答え。 */
export function judgeHakoiriMusumeExampleStep(
  example: HakoiriMusumeStepExample,
  state: HakoiriMusumeState,
): HakoiriMusumeStepAnswer {
  return example.question === "move"
    ? judgeMove(example, state)
    : judgeExit(example, state);
}

/** `goals` の順に、その娘が今、行き先に着いているか。 */
export function listHakoiriMusumeTargetArrivals(
  layout: HakoiriMusumeLayout,
  state: HakoiriMusumeState,
): boolean[] {
  return layout.goals.map((goal, target) =>
    state.pieces.some(
      (piece) =>
        piece.target === target && goal.placements.includes(piece.cell),
    ),
  );
}

type FigurePoint = { x: number; y: number };

/** なぞる道の矢印が、行き先に着いた駒の前の端の手前に残す長さ（マス幅に対する割合）。 */
const HINT_TIP_MARGIN_CELLS = 0.2;

/**
 * 手がかりの矢印を伸ばす所。`destination` は行き先まで、`piece-edge` は駒の中だけ。隣のマスに判定の札がある盤面では、札に掛からない
 * `piece-edge` にする。
 */
export type HakoiriMusumeHintReach = "destination" | "piece-edge";

/**
 * 手がかりの矢印が通る点。箱の中の左上を原点に、マス幅を 1 とした座標。`destination` では、駒の前の端から始め、駒の真ん中が通る道の
 * 上で曲がり、行き先に着いた駒の前の端の手前で終える。
 */
export function listHakoiriMusumeHintPoints(
  layout: HakoiriMusumeLayout,
  state: HakoiriMusumeState,
  { pieceIndex, directions }: HakoiriMusumeExampleHint,
  reach: HakoiriMusumeHintReach,
): FigurePoint[] {
  const { kind, cell } = state.pieces[pieceIndex]!;
  const { row, column } = getHakoiriMusumeCellPosition(layout, cell);
  const half = {
    x: hakoiriMusumePieceShapes[kind].columns / 2,
    y: hakoiriMusumePieceShapes[kind].rows / 2,
  };
  function toLeadingEdge(
    center: FigurePoint,
    direction: HakoiriMusumeDirection,
    margin: number,
  ): FigurePoint {
    const step = hakoiriMusumeStepByDirection[direction];
    return {
      x: center.x + step.column * (half.x - margin),
      y: center.y + step.row * (half.y - margin),
    };
  }
  let center: FigurePoint = { x: column + half.x, y: row + half.y };
  const start = toLeadingEdge(center, directions[0]!, 0);
  if (reach === "piece-edge") {
    return [center, start];
  }
  const points = [start];
  for (const [index, direction] of directions.entries()) {
    const step = hakoiriMusumeStepByDirection[direction];
    center = { x: center.x + step.column, y: center.y + step.row };
    const next = directions[index + 1];
    if (next === undefined) {
      points.push(toLeadingEdge(center, direction, HINT_TIP_MARGIN_CELLS));
    } else if (next !== direction) {
      points.push(center);
    }
  }
  return points;
}
