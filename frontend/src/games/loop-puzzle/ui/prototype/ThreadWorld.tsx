import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import {
  createLoopPath,
  createStringPath,
} from "@/games/loop-puzzle/ui/board/string-geometry";
import {
  BranchingDots,
  Clues,
  Crosses,
  Dots,
  getBoardBox,
  LineReveal,
  listEnclosedCells,
  range,
  vary,
  type WorldProps,
} from "@/games/loop-puzzle/ui/prototype/figure-parts";

const YARN = "#1d4f86";
const YARN_LIGHT = "#5b93cc";

/** 1 糸掛け板: 白木の板に釘を打ち、毛糸を掛ける。 */
export function ThreadWorld({
  id,
  board,
  edgeStates,
  status,
  solved,
  lastChangedEdge,
  closedAtMs,
}: WorldProps) {
  const box = getBoardBox(board);
  const yarn = createStringPath(board, edgeStates);
  const loop = solved ? createLoopPath(board, edgeStates, lastChangedEdge) : "";
  // 輪の端から端へ、毛糸を同じ向きに巻き渡す。
  const threads = range(Math.round(box.height / 0.125))
    .map((order) => {
      const y = box.y + order * 0.125;
      return `M${box.x} ${y - 0.03}L${box.x + box.width} ${y + 0.03}`;
    })
    .join("");
  const plankCount = Math.round(box.height / 1.55);
  const plankHeight = box.height / plankCount;
  return (
    <>
      <defs>
        <radialGradient id={`${id}nail`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="0.45" stopColor="#d9a63d" />
          <stop offset="1" stopColor="#7d5312" />
        </radialGradient>
        <clipPath id={`${id}board`}>
          <rect {...box} rx={0.1} />
        </clipPath>
        <clipPath id={`${id}loop`}>
          <path d={loop} />
        </clipPath>
      </defs>
      <rect
        {...box}
        rx={0.1}
        fill="#e3bd86"
        style={{ filter: "drop-shadow(0 .09px .07px rgb(80 45 10 / .45))" }}
      />
      <g clipPath={`url(#${id}board)`}>
        {range(plankCount).map((plank) => {
          const top = box.y + plank * plankHeight;
          return (
            <g key={plank}>
              <rect
                x={box.x}
                y={top}
                width={box.width}
                height={plankHeight}
                fill={["#e6c18b", "#dfb67c", "#e9c795"][plank % 3]}
              />
              {range(5).map((grain) => {
                const y = top + plankHeight * (0.14 + grain * 0.18);
                const sway = 0.05 + vary(plank * 7 + grain) * 0.09;
                return (
                  <path
                    key={grain}
                    d={`M${box.x} ${y}c${box.width * 0.3} ${sway} ${box.width * 0.35} ${-sway * 1.6} ${box.width * 0.55} ${-sway * 0.4}s${box.width * 0.3} ${sway} ${box.width * 0.5} ${sway * 0.4}`}
                    fill="none"
                    stroke="#b98549"
                    strokeWidth={0.014 + vary(grain, plank) * 0.014}
                    opacity={0.42}
                  />
                );
              })}
              <path
                d={`M${box.x} ${top}h${box.width}`}
                stroke="#8d5f2c"
                strokeWidth={0.03}
                opacity={plank === 0 ? 0 : 0.6}
              />
            </g>
          );
        })}
      </g>
      {solved && (
        <g clipPath={`url(#${id}loop)`}>
          <g
            {...{ [loopClearParts.cloth]: "" }}
            fill="none"
            className="origin-center [transform-box:fill-box]"
          >
            <path
              d={threads}
              transform="translate(0 .022)"
              stroke="#5b3310"
              strokeWidth={0.09}
              opacity={0.3}
            />
            <path d={threads} stroke="#8fbbe4" strokeWidth={0.086} />
            <path
              d={threads}
              transform="translate(0 -.018)"
              stroke="#c3ddf4"
              strokeWidth={0.024}
            />
          </g>
        </g>
      )}
      <Clues
        board={board}
        status={status}
        solved={solved}
        inside={{
          cells: solved ? listEnclosedCells(board, edgeStates) : [],
          color: "#1b4778",
          changesAtMs: closedAtMs,
        }}
        emboss="#f5dcb4"
        colors={{
          open: "#4a2710",
          settled: "#8d6032",
          violation: "#c8321f",
          onViolation: "#fff4e4",
        }}
      />
      <Crosses board={board} edgeStates={edgeStates} solved={solved}>
        {() => (
          <path
            d="M-.09 -.1Q.01 .0 .1 .09M.09 -.09Q0 0 -.1 .1"
            fill="none"
            stroke="#a07c55"
            strokeWidth={0.036}
            strokeLinecap="round"
          />
        )}
      </Crosses>
      <LineReveal id={`${id}reveal`} board={board} edgeStates={edgeStates} />
      <Dots board={board}>
        {() => (
          <ellipse cx={0.045} cy={0.07} rx={0.085} ry={0.06} opacity={0.3} />
        )}
      </Dots>
      <g mask={`url(#${id}reveal)`} fill="none" strokeLinecap="round">
        <path
          d={yarn}
          transform="translate(.03 .06)"
          stroke="#5b3310"
          strokeWidth={0.13}
          opacity={0.32}
        />
        <path d={yarn} stroke="#12335a" strokeWidth={0.155} />
        <path d={yarn} stroke={YARN} strokeWidth={0.125} />
        <path
          d={yarn}
          stroke={YARN_LIGHT}
          strokeWidth={0.115}
          strokeDasharray=".026 .05"
          strokeLinecap="butt"
          opacity={0.75}
        />
      </g>
      {solved && (
        <path
          {...{ [loopClearParts.light]: "" }}
          d={loop}
          pathLength={1}
          strokeWidth={0.16}
          strokeDasharray=".06 2"
          fill="none"
          stroke="#fff8e0"
          opacity={0}
        />
      )}
      <Dots board={board}>
        {() => (
          <>
            <circle r={0.078} fill={`url(#${id}nail)`} />
            <circle
              r={0.078}
              fill="none"
              stroke="#5f3d0c"
              strokeWidth={0.012}
            />
          </>
        )}
      </Dots>
      <BranchingDots
        board={board}
        status={status}
        color="#c8321f"
        core="#fff4e4"
      />
    </>
  );
}
