import { countLoopPuzzleLines } from "@/games/loop-puzzle/puzzle/edge-state";
import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import {
  BranchingDots,
  Clues,
  Crosses,
  createLinesPath,
  Dots,
  describeLinedDots,
  getBoardBox,
  LineReveal,
  listEnclosedCells,
  vary,
  type WorldProps,
} from "@/games/loop-puzzle/ui/prototype/figure-parts";

const roofs = ["#d9483b", "#e8a13a", "#3f7fc1"];

function Building({ seed }: { seed: number }) {
  return vary(seed, 1) > 0.42 ? (
    <>
      <ellipse cx={0.03} cy={0.235} rx={0.26} ry={0.05} opacity={0.2} />
      <rect x={-0.18} y={-0.06} width={0.36} height={0.3} fill="#fbf1dc" />
      <path d="M-.25 -.04L0 -.26L.25 -.04Z" fill={roofs[seed % 3]} />
      <rect x={-0.05} y={0.08} width={0.1} height={0.16} fill="#9c6b3a" />
    </>
  ) : (
    <>
      <ellipse cx={0.03} cy={0.24} rx={0.17} ry={0.045} opacity={0.2} />
      <rect x={-0.03} y={0.08} width={0.06} height={0.16} fill="#9c6b3a" />
      <circle cy={-0.06} r={0.19} fill="#2f7d4a" />
      <circle cx={-0.05} cy={-0.11} r={0.08} fill="#5aa86c" />
    </>
  );
}

/** 3 おもちゃの線路: 遊びマットの上で木のレールをつなぐ。 */
export function RailWorld({
  id,
  board,
  edgeStates,
  status,
  solved,
  closedAtMs,
}: WorldProps) {
  const box = getBoardBox(board);
  const track = createLinesPath(board, edgeStates, 0.36);
  const enclosed = solved ? listEnclosedCells(board, edgeStates) : [];
  const linedDots = describeLinedDots(board, edgeStates);
  const length = Math.max(countLoopPuzzleLines(edgeStates) * 0.93, 1);
  const car = 0.5 / length;
  const pitch = 0.6 / length;
  return (
    <>
      <defs>
        <clipPath id={`${id}loop`}>
          <path d={solved ? track : ""} />
        </clipPath>
      </defs>
      <rect
        {...box}
        rx={0.22}
        fill="#3b8a5a"
        style={{ filter: "drop-shadow(0 .05px .05px rgb(70 45 20 / .4))" }}
      />
      <rect
        x={box.x + 0.07}
        y={box.y + 0.07}
        width={box.width - 0.14}
        height={box.height - 0.14}
        rx={0.16}
        fill="none"
        stroke="#d6efc9"
        strokeWidth={0.022}
        strokeDasharray=".09 .06"
      />
      {solved && (
        <g clipPath={`url(#${id}loop)`}>
          <circle
            {...{ [loopClearParts.cloth]: "" }}
            cx={board.columns / 2}
            cy={board.rows / 2}
            r={Math.hypot(board.columns, board.rows) / 2 + 0.4}
            fill="#a9d977"
            className="origin-center [transform-box:fill-box]"
          />
        </g>
      )}
      <Dots board={board}>
        {(dot) =>
          linedDots.has(dot) ? null : (
            <>
              <circle r={0.085} fill="#2a6e45" />
              <circle r={0.055} fill="#e4f3d8" />
            </>
          )
        }
      </Dots>
      <Clues
        board={board}
        status={status}
        solved={solved}
        inside={{
          cells: enclosed,
          color: "#47803a",
          changesAtMs: closedAtMs,
        }}
        colors={{
          open: "#ffffff",
          settled: "#9ccbaa",
          violation: "#d92f22",
          onViolation: "#ffffff",
        }}
      />
      <Crosses board={board} edgeStates={edgeStates} solved={solved}>
        {() => (
          <path
            d="M-.1 -.1L.1 .1M.1 -.1L-.1 .1"
            stroke="#1f5c39"
            strokeWidth={0.055}
            strokeLinecap="round"
          />
        )}
      </Crosses>
      {solved &&
        enclosed
          .filter((cell) => board.clues[cell] === null)
          .map((cell, order) => (
            <g
              key={cell}
              transform={`translate(${(cell % board.columns) + 0.5} ${Math.floor(cell / board.columns) + 0.5})`}
            >
              <g
                className="prototype-rise"
                style={{
                  animationDelay: `${closedAtMs + 120 + (order % 9) * 45}ms`,
                }}
              >
                <Building seed={cell} />
              </g>
            </g>
          ))}
      <LineReveal id={`${id}reveal`} board={board} edgeStates={edgeStates} />
      <g
        mask={`url(#${id}reveal)`}
        fill="none"
        strokeLinecap="butt"
        strokeLinejoin="round"
      >
        <path
          d={track}
          transform="translate(0 .05)"
          stroke="#1f5a36"
          strokeWidth={0.31}
          opacity={0.45}
        />
        <path d={track} stroke="#a8712f" strokeWidth={0.3} />
        <path d={track} stroke="#eec88d" strokeWidth={0.265} />
        <path d={track} stroke="#a8712f" strokeWidth={0.16} />
        <path d={track} stroke="#f3d29c" strokeWidth={0.09} />
        <Dots board={board}>
          {(dot) => {
            const shape = linedDots.get(dot);
            return shape === "across" || shape === "down" ? (
              <path
                d={shape === "across" ? "M0 -.13V.13" : "M-.13 0H.13"}
                stroke="#8a5a22"
                strokeWidth={0.022}
              />
            ) : null;
          }}
        </Dots>
      </g>
      {solved && (
        <>
          <path
            {...{ [loopClearParts.light]: "" }}
            d={track}
            pathLength={1}
            fill="none"
            strokeDasharray=".06 2"
            strokeWidth={0.12}
            stroke="#fff6da"
            opacity={0}
          />
          <g className="prototype-train" fill="none" strokeLinecap="butt">
            {["#d92f22", "#2f6fc0", "#f0b32e"].map((color, order) => {
              const lead = 0.25 - order * pitch;
              return (
                <g key={color}>
                  <path
                    d={track}
                    pathLength={1}
                    strokeDasharray={`0 ${lead} ${car} ${1 - lead - car}`}
                    strokeWidth={0.27}
                    stroke="#00000055"
                    transform="translate(0 .05)"
                  />
                  <path
                    d={track}
                    pathLength={1}
                    strokeDasharray={`0 ${lead} ${car} ${1 - lead - car}`}
                    strokeWidth={0.25}
                    stroke={color}
                  />
                  <path
                    d={track}
                    pathLength={1}
                    strokeDasharray={`0 ${lead + car * 0.18} ${car * 0.5} ${1 - lead - car * 0.68}`}
                    strokeWidth={0.13}
                    stroke="#ffffff"
                    opacity={0.75}
                  />
                </g>
              );
            })}
          </g>
        </>
      )}
      <BranchingDots
        board={board}
        status={status}
        color="#d92f22"
        core="#ffffff"
      />
    </>
  );
}
