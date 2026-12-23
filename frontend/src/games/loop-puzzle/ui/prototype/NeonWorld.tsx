import {
  LIT_STRING_LENGTH,
  loopClearParts,
} from "@/games/loop-puzzle/ui/board/play-loop-clear";
import {
  BranchingDots,
  Clues,
  Crosses,
  createLinesPath,
  Dots,
  getBoardBox,
  LineReveal,
  type WorldProps,
} from "@/games/loop-puzzle/ui/prototype/figure-parts";

/** 5 ネオン管: 看板の留め具のあいだにガラス管をつなぎ、1周したら灯る。 */
export function NeonWorld({
  id,
  board,
  edgeStates,
  status,
  solved,
  closedAtMs,
}: WorldProps) {
  const box = getBoardBox(board);
  const tube = createLinesPath(board, edgeStates, 0.24);
  const corners = [
    [box.x + 0.13, box.y + 0.13],
    [box.x + box.width - 0.13, box.y + 0.13],
    [box.x + 0.13, box.y + box.height - 0.13],
    [box.x + box.width - 0.13, box.y + box.height - 0.13],
  ] as const;
  return (
    <>
      <defs>
        <radialGradient id={`${id}panel`} cx="0.5" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#2b2546" />
          <stop offset="1" stopColor="#15112a" />
        </radialGradient>
        <radialGradient id={`${id}metal`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#9b98ab" />
          <stop offset="1" stopColor="#4b4860" />
        </radialGradient>
        <clipPath id={`${id}loop`}>
          <path d={solved ? tube : ""} />
        </clipPath>
      </defs>
      <rect
        {...box}
        rx={0.16}
        fill={`url(#${id}panel)`}
        style={{ filter: "drop-shadow(0 .1px .1px rgb(40 30 60 / .5))" }}
      />
      <rect
        x={box.x + 0.03}
        y={box.y + 0.03}
        width={box.width - 0.06}
        height={box.height - 0.06}
        rx={0.14}
        fill="none"
        stroke="#6b6585"
        strokeWidth={0.03}
      />
      {corners.map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r={0.035} fill="#6b6585" />
      ))}
      {solved && (
        <g clipPath={`url(#${id}loop)`}>
          <circle
            {...{ [loopClearParts.cloth]: "" }}
            cx={board.columns / 2}
            cy={board.rows / 2}
            r={Math.hypot(board.columns, board.rows) / 2 + 0.4}
            fill="#7a2a78"
            className="origin-center [transform-box:fill-box]"
          />
          <path
            d={tube}
            fill="none"
            stroke="#ff5ea8"
            strokeWidth={0.6}
            opacity={0.8}
            className="prototype-fade"
            style={{
              animationDelay: `${closedAtMs}ms`,
              filter: "blur(.2px)",
            }}
          />
        </g>
      )}
      <Clues
        board={board}
        status={status}
        solved={solved}
        colors={{
          open: "#fdf9ff",
          settled: solved ? "#d3a6d2" : "#857e9f",
          violation: "#ff6b57",
          onViolation: "#1c1734",
        }}
      />
      <Crosses board={board} edgeStates={edgeStates} solved={solved}>
        {() => (
          <path
            d="M-.09 -.09L.09 .09M.09 -.09L-.09 .09"
            stroke="#7a7394"
            strokeWidth={0.04}
            strokeLinecap="round"
          />
        )}
      </Crosses>
      <LineReveal id={`${id}reveal`} board={board} edgeStates={edgeStates} />
      <g
        mask={`url(#${id}reveal)`}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d={tube}
          transform="translate(.04 .08)"
          stroke="#07050f"
          strokeWidth={0.16}
          opacity={0.6}
        />
        <path d={tube} stroke="#a59dc4" strokeWidth={0.18} />
        <path d={tube} stroke="#3d3560" strokeWidth={0.135} />
        <path d={tube} stroke="#ff8fc4" strokeWidth={0.045} />
        <path
          d={tube}
          transform="translate(-.03 -.035)"
          stroke="#ffffff"
          strokeWidth={0.026}
          opacity={0.85}
        />
      </g>
      {solved && (
        <>
          <g
            {...{ [loopClearParts.litString]: "" }}
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
            style={{ filter: "drop-shadow(0 0 .14px #ff3f97)" }}
          >
            {(
              [
                ["#ff6fb3", 0.2, 1],
                ["#fff0f7", 0.09, 1],
              ] as const
            ).map(([color, width, opacity]) => (
              <path
                key={width}
                d={tube}
                pathLength={1}
                strokeDasharray={`${LIT_STRING_LENGTH} 2`}
                stroke={color}
                strokeWidth={width}
                opacity={opacity}
              />
            ))}
          </g>
          <path
            {...{ [loopClearParts.light]: "" }}
            d={tube}
            pathLength={1}
            strokeDasharray=".06 2"
            fill="none"
            stroke="#ffffff"
            strokeWidth={0.22}
            opacity={0}
          />
        </>
      )}
      <Dots board={board}>
        {() => <circle r={0.062} fill={`url(#${id}metal)`} />}
      </Dots>
      <BranchingDots
        board={board}
        status={status}
        color="#ff6b57"
        core="#1c1734"
      />
    </>
  );
}
