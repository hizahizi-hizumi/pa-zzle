import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import {
  BranchingDots,
  Clues,
  Crosses,
  createLinesPath,
  Dots,
  getBoardBox,
  LineReveal,
  listEnclosedCells,
  range,
  vary,
  type WorldProps,
} from "@/games/loop-puzzle/ui/prototype/figure-parts";

const sprinkleColors = ["#ffffff", "#ffd84d", "#6fd0c0", "#8b5cd6", "#ff6f6f"];

/** ビスケットの縁の丸い切り口。 */
function createScallops(width: number, height: number): string {
  const across = Math.round(width / 0.27);
  const down = Math.round(height / 0.27);
  const w = width / across;
  const h = height / down;
  return `${range(across)
    .map(() => `a${w / 2} ${w / 2.4} 0 0 1 ${w} 0`)
    .join("")}${range(down)
    .map(() => `a${h / 2.4} ${h / 2} 0 0 1 0 ${h}`)
    .join("")}${range(across)
    .map(() => `a${w / 2} ${w / 2.4} 0 0 1 ${-w} 0`)
    .join("")}${range(down)
    .map(() => `a${h / 2.4} ${h / 2} 0 0 1 0 ${-h}`)
    .join("")}Z`;
}

/** 2 アイシングクッキー: 焼いたクッキーに縁取りを絞り、中へ流し込む。 */
export function CookieWorld({
  id,
  board,
  edgeStates,
  status,
  solved,
  closedAtMs,
}: WorldProps) {
  const box = getBoardBox(board);
  const enclosed = solved ? listEnclosedCells(board, edgeStates) : [];
  const inset = 0.1;
  const biscuit = `M${box.x + inset} ${box.y + inset}${createScallops(box.width - inset * 2, box.height - inset * 2)}`;
  const icing = createLinesPath(board, edgeStates, 0.2);
  return (
    <>
      <defs>
        <radialGradient id={`${id}bake`} cx="0.5" cy="0.48" r="0.75">
          <stop offset="0" stopColor="#d6a05e" />
          <stop offset="0.65" stopColor="#cb8f4b" />
          <stop offset="1" stopColor="#ad6d31" />
        </radialGradient>
        <clipPath id={`${id}loop`}>
          <path d={solved ? icing : ""} />
        </clipPath>
      </defs>
      <path
        d={biscuit}
        fill="#7f4516"
        transform="translate(0 .06)"
        style={{ filter: "drop-shadow(0 .08px .08px rgb(50 60 80 / .4))" }}
      />
      <path d={biscuit} fill={`url(#${id}bake)`} />
      {range(board.columns * board.rows * 3).map((crumb) => (
        <circle
          key={crumb}
          cx={vary(crumb, 1) * board.columns}
          cy={vary(crumb, 2) * board.rows}
          r={0.012 + vary(crumb, 3) * 0.022}
          fill="#e9bf8a"
          opacity={0.55}
        />
      ))}
      <Dots board={board}>
        {() => (
          <>
            <circle cy={0.018} r={0.062} fill="#e6b67c" opacity={0.75} />
            <circle r={0.055} fill="#5e3110" />
          </>
        )}
      </Dots>
      {solved && (
        <g clipPath={`url(#${id}loop)`}>
          <g
            {...{ [loopClearParts.cloth]: "" }}
            className="origin-center [transform-box:fill-box]"
          >
            <circle
              cx={board.columns / 2}
              cy={board.rows / 2}
              r={Math.hypot(board.columns, board.rows) / 2 + 0.4}
              fill="#f58fae"
            />
          </g>
          <path
            d={icing}
            fill="none"
            stroke="#d9638a"
            strokeWidth={0.44}
            opacity={0.35}
            transform="translate(0 .04)"
            className="prototype-fade"
            style={{ animationDelay: `${closedAtMs + 250}ms` }}
          />
        </g>
      )}
      <Clues
        board={board}
        status={status}
        solved={solved}
        inside={{
          cells: enclosed,
          color: "#a03a5f",
          changesAtMs: closedAtMs,
        }}
        emboss="#eec694"
        colors={{
          open: "#421f08",
          settled: "#834c1a",
          violation: "#c81e45",
          onViolation: "#fff5f2",
        }}
      />
      <Crosses board={board} edgeStates={edgeStates} solved={solved}>
        {() => (
          <>
            <path
              d="M-.09 -.08L.09 .11M.09 -.08L-.09 .11"
              stroke="#eec694"
              strokeWidth={0.03}
              strokeLinecap="round"
            />
            <path
              d="M-.09 -.1L.09 .09M.09 -.1L-.09 .09"
              stroke="#94602a"
              strokeWidth={0.04}
              strokeLinecap="round"
            />
          </>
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
          d={icing}
          transform="translate(.02 .055)"
          stroke="#4f260a"
          strokeWidth={0.22}
          opacity={0.42}
        />
        <path d={icing} stroke="#d8cfc6" strokeWidth={0.225} />
        <path
          d={icing}
          transform="translate(-.008 -.014)"
          stroke="#fffdf9"
          strokeWidth={0.18}
        />
        <path
          d={icing}
          transform="translate(.022 .03)"
          stroke="#e9e1d8"
          strokeWidth={0.05}
        />
      </g>
      {solved && (
        <>
          <path
            {...{ [loopClearParts.light]: "" }}
            d={icing}
            pathLength={1}
            strokeWidth={0.2}
            strokeDasharray=".06 2"
            fill="none"
            stroke="#ffd1df"
            opacity={0}
          />
          {enclosed.flatMap((cell) => {
            const column = cell % board.columns;
            const row = Math.floor(cell / board.columns);
            const count = board.clues[cell] === null ? 5 : 2;
            return range(count).map((order) => {
              const seed = cell * 9 + order;
              const y =
                board.clues[cell] === null
                  ? 0.24 + vary(seed, 2) * 0.52
                  : 0.2 + (order % 2) * 0.6;
              return (
                <path
                  key={seed}
                  d={`M${column + 0.22 + vary(seed, 1) * 0.56} ${row + y}l${Math.cos(vary(seed, 3) * 6) * 0.11} ${Math.sin(vary(seed, 3) * 6) * 0.11}`}
                  stroke={sprinkleColors[seed % sprinkleColors.length]}
                  strokeWidth={0.05}
                  strokeLinecap="round"
                  className="prototype-pop"
                  style={{
                    animationDelay: `${closedAtMs + 300 + vary(seed, 5) * 300}ms`,
                  }}
                />
              );
            });
          })}
        </>
      )}
      <BranchingDots
        board={board}
        status={status}
        color="#c81e45"
        core="#fff5f2"
      />
    </>
  );
}
