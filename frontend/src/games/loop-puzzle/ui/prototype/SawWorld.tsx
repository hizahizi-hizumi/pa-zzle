import { getEdgeCenter } from "@/games/loop-puzzle/ui/board/board-geometry";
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
  range,
  vary,
  type WorldProps,
} from "@/games/loop-puzzle/ui/prototype/figure-parts";

const PAINT = "#2f7f8f";
const WOOD = "#f0cf98";

/** 6 糸のこ板: 色を塗った板に切り込みを入れ、1周したら1枚が外れる。 */
export function SawWorld({
  id,
  board,
  edgeStates,
  status,
  solved,
  closedAtMs,
}: WorldProps) {
  const box = getBoardBox(board);
  const cut = createLinesPath(board, edgeStates, 0.16);
  const clueColors = {
    open: "#fffaf0",
    settled: "#9cc6cd",
    violation: "#e2452f",
    onViolation: "#fffaf0",
  };
  const brush = range(Math.round(box.height * 5)).map((stroke) => (
    <path
      key={stroke}
      d={`M${box.x} ${box.y + (stroke + vary(stroke)) * 0.2}h${box.width}`}
      stroke={vary(stroke, 2) > 0.5 ? "#ffffff" : "#0d4450"}
      strokeWidth={0.02 + vary(stroke, 3) * 0.04}
      opacity={0.07}
    />
  ));
  return (
    <>
      <defs>
        <clipPath id={`${id}board`}>
          <rect {...box} rx={0.08} />
        </clipPath>
        <clipPath id={`${id}loop`}>
          <path d={solved ? cut : ""} />
        </clipPath>
      </defs>
      <rect
        {...box}
        rx={0.08}
        fill="#c79a5c"
        transform="translate(0 .1)"
        style={{ filter: "drop-shadow(0 .08px .08px rgb(70 45 20 / .5))" }}
      />
      <rect {...box} rx={0.08} fill={PAINT} />
      <g clipPath={`url(#${id}board)`}>{brush}</g>
      <Dots board={board}>
        {() => (
          <>
            <circle r={0.066} fill={WOOD} />
            <circle r={0.044} fill="#2a1a0c" />
          </>
        )}
      </Dots>
      <Clues
        board={board}
        status={status}
        solved={solved}
        colors={clueColors}
      />
      <Crosses board={board} edgeStates={edgeStates} solved={solved}>
        {() => (
          <path
            d="M-.09 -.1Q0 0 .1 .09M.1 -.09Q.01 0 -.09 .1"
            fill="none"
            stroke="#74adb7"
            strokeWidth={0.038}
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
          d={cut}
          transform="translate(.018 .034)"
          stroke={WOOD}
          strokeWidth={0.12}
        />
        <path d={cut} stroke="#1c1108" strokeWidth={0.095} />
        {edgeStates.flatMap((state, edge) =>
          state === "line"
            ? range(5).map((chip) => {
                const seed = edge * 11 + chip;
                const { x, y } = getEdgeCenter(board, edge);
                return (
                  <ellipse
                    key={seed}
                    cx={x + (vary(seed, 1) - 0.5) * 0.62}
                    cy={y + (vary(seed, 2) - 0.5) * 0.62}
                    rx={0.03}
                    ry={0.014}
                    transform={`rotate(${vary(seed, 3) * 180} ${x + (vary(seed, 1) - 0.5) * 0.62} ${y + (vary(seed, 2) - 0.5) * 0.62})`}
                    fill="#f6deb2"
                    stroke="none"
                    opacity={0.9}
                  />
                );
              })
            : [],
        )}
      </g>
      {solved && (
        <>
          <path
            {...{ [loopClearParts.litString]: "" }}
            d={cut}
            pathLength={1}
            strokeDasharray={`${LIT_STRING_LENGTH} 2`}
            fill="none"
            stroke="#fff1cf"
            strokeWidth={0.09}
          />
          <path
            {...{ [loopClearParts.light]: "" }}
            d={cut}
            pathLength={1}
            strokeDasharray=".04 2"
            fill="none"
            stroke="#ffffff"
            strokeWidth={0.2}
            opacity={0}
          />
          <path
            d={`M${box.x - 0.08} ${box.y - 0.08}h${box.width + 0.16}v${box.height + 0.44}h${-box.width - 0.16}Z${cut}`}
            fillRule="evenodd"
            fill="#e9ddc8"
            className="prototype-fade"
            style={{ animationDelay: `${closedAtMs}ms` }}
          />
          <g transform="translate(0 -.12)">
            <g
              className="prototype-lift"
              style={{ animationDelay: `${closedAtMs}ms` }}
            >
              <path
                d={cut}
                fill="#6d4a1f"
                opacity={0.35}
                transform="translate(.05 .3)"
              />
              <path
                d={cut}
                fill="#b98645"
                stroke="#b98645"
                strokeWidth={0.02}
                transform="translate(0 .14)"
              />
              <path d={cut} fill={PAINT} />
              <g clipPath={`url(#${id}loop)`}>
                {brush}
                <Dots board={board}>
                  {() => (
                    <>
                      <circle r={0.066} fill={WOOD} />
                      <circle r={0.044} fill="#2a1a0c" />
                    </>
                  )}
                </Dots>
                <Clues
                  board={board}
                  status={status}
                  solved={solved}
                  colors={clueColors}
                />
              </g>
              <path d={cut} fill="none" stroke={WOOD} strokeWidth={0.06} />
            </g>
          </g>
        </>
      )}
      <BranchingDots
        board={board}
        status={status}
        color="#e2452f"
        core="#fffaf0"
      />
    </>
  );
}
