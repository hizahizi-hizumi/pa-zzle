import {
  countLoopPuzzleDots,
  getLoopPuzzleEdgeDots,
} from "@/games/loop-puzzle/puzzle/grid";
import { getDotPoint } from "@/games/loop-puzzle/ui/board/board-geometry";
import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import {
  BranchingDots,
  Clues,
  Crosses,
  createLinesPath,
  getBoardBox,
  LineReveal,
  listEnclosedCells,
  range,
  vary,
  type WorldProps,
} from "@/games/loop-puzzle/ui/prototype/figure-parts";

const PICKETS_PER_EDGE = 5;

type FencePart = {
  key: string;
  x: number;
  y: number;
  post: boolean;
  halfWidth: number;
};

function listFenceParts({
  board,
  edgeStates,
}: Pick<WorldProps, "board" | "edgeStates">): FencePart[] {
  const posts = range(countLoopPuzzleDots(board)).map((dot) => ({
    ...getDotPoint(board, dot),
    key: `post-${dot}`,
    post: true,
    halfWidth: 0.055,
  }));
  const pickets = edgeStates.flatMap((state, edge) => {
    if (state !== "line") {
      return [];
    }
    const [from, to] = getLoopPuzzleEdgeDots(board, edge);
    const start = getDotPoint(board, from);
    const end = getDotPoint(board, to);
    return range(PICKETS_PER_EDGE - 1).map((order) => {
      const ratio = (order + 1) / PICKETS_PER_EDGE;
      return {
        key: `picket-${edge}-${order}`,
        x: start.x + (end.x - start.x) * ratio,
        y: start.y + (end.y - start.y) * ratio,
        post: false,
        // 奥へ続く柵は板が重なって見えるので、横と同じ太さの1本に見えるよう広げる。
        halfWidth: start.x === end.x ? 0.085 : 0.055,
      };
    });
  });
  return [...posts, ...pickets].sort(
    (left, right) => left.y - right.y || left.x - right.x,
  );
}

function Sheep({ flipped }: { flipped: boolean }) {
  return (
    <g transform={flipped ? "scale(-1 1)" : undefined}>
      <ellipse cy={0.2} rx={0.24} ry={0.05} opacity={0.22} />
      <path
        d="M-.1 .1V.2M-.02 .1V.21M.08 .1V.2"
        stroke="#3b3330"
        strokeWidth={0.045}
        strokeLinecap="round"
      />
      {[
        [-0.14, 0, 0.1],
        [-0.05, -0.08, 0.12],
        [0.07, -0.05, 0.11],
        [0.1, 0.05, 0.09],
        [-0.03, 0.06, 0.12],
      ].map(([x, y, r]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="#fffaf0" />
      ))}
      <ellipse cx={0.2} cy={-0.05} rx={0.075} ry={0.09} fill="#3b3330" />
      <ellipse cx={0.13} cy={-0.1} rx={0.05} ry={0.025} fill="#3b3330" />
      <circle cx={0.215} cy={-0.07} r={0.014} fill="#fffaf0" />
    </g>
  );
}

/** 4 牧場の柵: 草地の杭のあいだに白い柵を立て、羊を囲う。 */
export function FarmWorld({
  id,
  board,
  edgeStates,
  status,
  solved,
  closedAtMs,
}: WorldProps) {
  const box = getBoardBox(board);
  const loop = solved ? createLinesPath(board, edgeStates, 0) : "";
  const parts = listFenceParts({ board, edgeStates });
  const openCells = solved
    ? listEnclosedCells(board, edgeStates).filter(
        (cell) => board.clues[cell] === null,
      )
    : [];
  return (
    <>
      <defs>
        <clipPath id={`${id}loop`}>
          <path d={loop} />
        </clipPath>
        <clipPath id={`${id}board`}>
          <rect {...box} rx={0.3} />
        </clipPath>
      </defs>
      <rect {...box} rx={0.3} fill="#8cc152" />
      <g clipPath={`url(#${id}board)`}>
        {range(Math.ceil(box.width)).map((stripe) =>
          stripe % 2 === 0 ? null : (
            <rect
              key={stripe}
              x={stripe}
              y={box.y}
              width={1}
              height={box.height}
              fill="#86bc4e"
            />
          ),
        )}
        {range(board.columns * board.rows * 2)
          .filter((blade) => {
            // 数字のあるマスには草を描かない。
            const column = Math.floor(vary(blade, 1) * board.columns);
            const row = Math.floor(vary(blade, 2) * board.rows);
            return board.clues[row * board.columns + column] === null;
          })
          .map((blade) => (
            <path
              key={blade}
              d={`M${vary(blade, 1) * board.columns} ${vary(blade, 2) * board.rows}l-.03 -.07m.03 .07l0 -.09m0 .09l.03 -.07`}
              stroke="#6aa038"
              strokeWidth={0.016}
              strokeLinecap="round"
            />
          ))}
      </g>
      {solved && (
        <g clipPath={`url(#${id}loop)`}>
          <circle
            {...{ [loopClearParts.cloth]: "" }}
            cx={board.columns / 2}
            cy={board.rows / 2}
            r={Math.hypot(board.columns, board.rows) / 2 + 0.4}
            fill="#c6e86f"
            className="origin-center [transform-box:fill-box]"
          />
        </g>
      )}
      <Clues
        board={board}
        status={status}
        solved={solved}
        colors={{
          open: "#1f3f12",
          settled: "#457420",
          violation: "#d5402b",
          onViolation: "#fffaf0",
        }}
      />
      <Crosses board={board} edgeStates={edgeStates} solved={solved}>
        {(edge) => (
          <g transform={`rotate(${(vary(edge) - 0.5) * 24})`}>
            <path
              d="M-.1 -.08L.1 .1M.1 -.08L-.1 .1"
              stroke="#a4d36c"
              strokeWidth={0.045}
              strokeLinecap="round"
              transform="translate(0 .025)"
            />
            <path
              d="M-.1 -.1L.1 .08M.1 -.1L-.1 .08"
              stroke="#5f9632"
              strokeWidth={0.045}
              strokeLinecap="round"
            />
          </g>
        )}
      </Crosses>
      {openCells.map((cell, order) => (
        <g
          key={cell}
          transform={`translate(${(cell % board.columns) + 0.5} ${Math.floor(cell / board.columns) + 0.56})`}
        >
          <g
            className="prototype-rise"
            style={{
              animationDelay: `${closedAtMs + 120 + (order % 9) * 45}ms`,
            }}
          >
            {vary(cell, 6) > 0.25 ? (
              <Sheep flipped={vary(cell, 7) > 0.5} />
            ) : (
              range(3).map((flower) => (
                <g
                  key={flower}
                  transform={`translate(${-0.2 + flower * 0.2} ${vary(cell, flower) * 0.3 - 0.15})`}
                >
                  <circle r={0.06} fill="#ffffff" />
                  <circle r={0.026} fill="#f2b632" />
                </g>
              ))
            )}
          </g>
        </g>
      ))}
      {solved && (
        <path
          {...{ [loopClearParts.light]: "" }}
          d={createLinesPath(board, edgeStates, 0.12)}
          pathLength={1}
          fill="none"
          strokeDasharray=".06 2"
          strokeWidth={0.42}
          strokeLinejoin="round"
          stroke="#fff3a8"
          opacity={0}
        />
      )}
      <LineReveal id={`${id}reveal`} board={board} edgeStates={edgeStates} />
      {edgeStates.some((state) => state === "line") && (
        <g mask={`url(#${id}reveal)`} fill="none">
          <path
            d={createLinesPath(board, edgeStates, 0)}
            transform="translate(.04 .13)"
            stroke="#3f6d1c"
            strokeWidth={0.12}
            opacity={0.35}
          />
          <path
            d={createLinesPath(board, edgeStates, 0)}
            transform="translate(0 .055)"
            stroke="#d9d2c2"
            strokeWidth={0.05}
          />
          <path
            d={createLinesPath(board, edgeStates, 0)}
            transform="translate(0 -.045)"
            stroke="#ffffff"
            strokeWidth={0.05}
          />
        </g>
      )}
      {parts.map(({ key, x, y: groundY, post, halfWidth }) => {
        // 立っている物の高さの中ほどを、点の高さに合わせる。
        const y = groundY + 0.075;
        return post ? (
          <g key={key} transform={`translate(${x} ${y})`}>
            <ellipse
              cx={0.03}
              cy={0.07}
              rx={0.09}
              ry={0.04}
              fill="#3f6d1c"
              opacity={0.4}
            />
            <rect
              x={-0.055}
              y={-0.2}
              width={0.11}
              height={0.28}
              rx={0.03}
              fill="#9a6a3a"
            />
            <ellipse cy={-0.19} rx={0.055} ry={0.03} fill="#d4a468" />
          </g>
        ) : (
          <g key={key} className="prototype-rise">
            <path
              d={`M${x - halfWidth} ${y + 0.06}V${y - 0.17}L${x} ${y - 0.24}L${x + halfWidth} ${y - 0.17}V${y + 0.06}Z`}
              fill="#ffffff"
              stroke="#b9b1a0"
              strokeWidth={0.014}
            />
          </g>
        );
      })}
      <BranchingDots
        board={board}
        status={status}
        color="#d5402b"
        core="#fffaf0"
      />
    </>
  );
}
