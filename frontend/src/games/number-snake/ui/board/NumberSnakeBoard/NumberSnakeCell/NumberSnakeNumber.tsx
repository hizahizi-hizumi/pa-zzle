export type NumberSnakeNumberView = {
  number: number;
  given: boolean;
  separated: boolean;
  /** 選んでいる数字が続く先か。 */
  ringed: boolean;
  /** 前か後ろの数字とつながっているか。つながると、下に敷いた胴に載る。 */
  connected: boolean;
  /** 1はしっぽ、最後の数字は頭。 */
  end: { kind: "tail" | "head"; outwardAngle: number } | null;
  /** 1から最後の数字までつながったか。 */
  completed: boolean;
};

const SPOT_RADIUS = 30;
const HEAD_RADIUS = 36;
/** 頭は顔の側へ長いので、数字を首の側へ寄せて目を避ける。 */
const HEAD_NUMBER_SHIFT = 6;

const spotPath = `M0 ${-SPOT_RADIUS}A${SPOT_RADIUS} ${SPOT_RADIUS} 0 1 1 0 ${SPOT_RADIUS}A${SPOT_RADIUS} ${SPOT_RADIUS} 0 1 1 0 ${-SPOT_RADIUS}Z`;
const tailPath = `M0 ${-SPOT_RADIUS}C28.5 ${-SPOT_RADIUS} 34 -4 51 -15C49 12 25.5 ${SPOT_RADIUS} 0 ${SPOT_RADIUS}A${SPOT_RADIUS} ${SPOT_RADIUS} 0 0 1 0 ${-SPOT_RADIUS}Z`;
const headPath = `M-8 ${-HEAD_RADIUS}H0C29 ${-HEAD_RADIUS} 48 -22 48 0S29 ${HEAD_RADIUS} 0 ${HEAD_RADIUS}H-8A${HEAD_RADIUS} ${HEAD_RADIUS} 0 0 1 -8 ${-HEAD_RADIUS}Z`;

const eyeSides = [-1, 1] as const;

function getOutlinePath(end: NumberSnakeNumberView["end"]): string {
  if (end === null) {
    return spotPath;
  }
  return end.kind === "head" ? headPath : tailPath;
}

function HeadFace({ showsTongue }: { showsTongue: boolean }) {
  return (
    <>
      {showsTongue && (
        <path
          data-tongue=""
          d="M42 0H54M53 0l8-7M53 0l8 7"
          fill="none"
          stroke="var(--snake-separated)"
          strokeWidth="5"
          strokeLinecap="round"
          className="origin-left [transform-box:fill-box]"
        />
      )}
      <path d={headPath} />
      {eyeSides.map((side) => (
        <g key={side} transform={`translate(30 ${side * 18})`}>
          <circle r="7" fill="#fff" />
          <circle cx="2" r="3.8" fill="var(--snake-body-ink)" />
        </g>
      ))}
    </>
  );
}

/** 蛇の体に載る数字。親の大きさを1マスとして描き、頭としっぽの先と印は少しはみ出す。 */
export function NumberSnakeNumber({
  number,
  given,
  separated,
  ringed,
  connected,
  end,
  completed,
}: NumberSnakeNumberView) {
  const outlinePath = getOutlinePath(end);
  const rotation = end ? `rotate(${end.outwardAngle})` : undefined;
  const shift = end?.kind === "head" ? -HEAD_NUMBER_SHIFT : 0;
  const radians = ((end?.outwardAngle ?? 0) * Math.PI) / 180;
  // 離れた数字を赤くした後も、押すと外れる置いた数字を見分けられるよう、塗りと縁取りの違いは残す。
  const placedInk = separated
    ? "var(--snake-separated)"
    : "var(--snake-body-ink)";

  return (
    <span aria-hidden="true" className="absolute inset-0">
      {ringed && (
        <svg
          data-ring=""
          viewBox="-50 -50 100 100"
          className="absolute inset-0 size-full overflow-visible"
          fill="none"
        >
          {end ? (
            <g transform={rotation}>
              <path
                d={outlinePath}
                stroke="var(--snake-ring)"
                strokeWidth="22"
              />
              <path
                d={outlinePath}
                stroke="var(--snake-board)"
                strokeWidth="10"
              />
            </g>
          ) : (
            <>
              <circle
                r={SPOT_RADIUS + 6}
                stroke="var(--snake-board)"
                strokeWidth="13"
              />
              <circle
                r={SPOT_RADIUS + 8}
                stroke="var(--snake-ring)"
                strokeWidth="6"
              />
            </>
          )}
        </svg>
      )}
      <span data-number={number} className="absolute inset-0">
        <svg
          viewBox="-50 -50 100 100"
          className="absolute inset-0 size-full overflow-visible"
        >
          {given && (
            <g
              transform={rotation}
              fill={separated ? "var(--snake-separated)" : "var(--snake-spot)"}
            >
              {end?.kind === "head" ? (
                <HeadFace showsTongue={completed} />
              ) : (
                <path d={outlinePath} />
              )}
            </g>
          )}
          {!given && separated && (
            <circle
              r={SPOT_RADIUS - 2.5}
              fill="var(--snake-board)"
              stroke="var(--snake-separated)"
              strokeWidth="5"
            />
          )}
          {!given && !separated && !connected && (
            <circle r={SPOT_RADIUS} fill="var(--snake-body)" />
          )}
          <text
            x={shift * Math.cos(radians)}
            y={shift * Math.sin(radians) + 15.5}
            textAnchor="middle"
            fontSize="44"
            fill={given ? "var(--snake-spot-ink)" : placedInk}
            className="font-bold font-sans tabular-nums tracking-[-0.04em]"
          >
            {number}
          </text>
        </svg>
      </span>
    </span>
  );
}
