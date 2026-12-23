import {
  bluedSteel,
  brass,
  steel,
  watchColors,
} from "@/games/make-24/ui/worlds/world-b/watch-colors";
import {
  DIAL_CENTER,
  GEAR_RADIUS,
  getGearPath,
  PINION_RADIUS,
  PINION_TEETH,
  PINION_TOOTH_HEIGHT,
  placeCenters,
  SEATED_SCALE,
} from "@/games/make-24/ui/worlds/world-b/watch-geometry";

const HOURS = 24;
const hours = Array.from({ length: HOURS }, (_, index) => index);
const pinion = getGearPath(PINION_RADIUS, PINION_TOOTH_HEIGHT, PINION_TEETH);
const SEAT_RADIUS = GEAR_RADIUS * SEATED_SCALE + 1.2;
const PINION_SEAT_RADIUS = PINION_RADIUS + 1.2;

function RecessShape() {
  return (
    <>
      <circle cx={DIAL_CENTER} cy={DIAL_CENTER} r={SEAT_RADIUS} />
      {placeCenters.map(({ x, y }) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={PINION_SEAT_RADIUS} />
      ))}
    </>
  );
}

/** 24時間の文字盤。中央のくぼみが、24の歯車の収まる場所。空いた置き場所には小歯車が見える。 */
export function WatchDial({ finished }: { finished: boolean }) {
  return (
    <svg
      role="img"
      aria-label={finished ? "24の歯車が収まった文字盤" : "目標の24"}
      viewBox="0 0 100 100"
      className="absolute top-0 left-0 size-[100cqw] overflow-visible"
    >
      <title>{finished ? "24ができた" : "目標の24"}</title>
      <g stroke={watchColors.draftLine} strokeWidth="0.25" fill="none">
        <path d="M-4 50H104M50 -3V103" strokeDasharray="5 1 1 1" />
        <path d="M2 13V2H13M87 2H98V13M98 87V98H87M13 98H2V87" />
      </g>
      <circle cx="51.2" cy="51.7" r="49" fill={watchColors.shadow} />
      <circle cx="50.35" cy="50.6" r="49" fill={brass.side} />
      <circle cx="50" cy="50" r="49" fill={brass.face} />
      <circle cx="50" cy="50" r="47.8" fill={watchColors.enamel} />

      <clipPath id="watch-recess">
        <RecessShape />
      </clipPath>
      <g clipPath="url(#watch-recess)">
        <rect width="100" height="100" fill={watchColors.recessShade} />
        <g transform="translate(1.2 1.7)" fill={watchColors.recess}>
          <RecessShape />
        </g>
      </g>

      {hours.map((hour) => (
        <g key={hour} transform={`rotate(${(hour * 360) / HOURS} 50 50)`}>
          <rect
            x={hour % 6 === 0 ? 49 : 49.55}
            y="3"
            width={hour % 6 === 0 ? 2 : 0.9}
            height={hour % 6 === 0 ? 4 : 2.4}
            fill={watchColors.ink}
          />
          {finished && (
            <rect
              data-passed={hour}
              x="49"
              y="3"
              width="2"
              height={hour % 6 === 0 ? 4 : 3}
              fill={bluedSteel.face}
            />
          )}
          <rect
            x="49.85"
            y="3"
            width="0.3"
            height="1.3"
            fill={watchColors.ink}
            transform={`rotate(${180 / HOURS} 50 50)`}
          />
        </g>
      ))}
      <GoalPlate finished={finished} />

      {placeCenters.map(({ x, y }) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <g transform="translate(1.2 1.7)">
            <Pinion fill={watchColors.shadow} />
          </g>
          <g transform="translate(0.35 0.6)">
            <Pinion fill={steel.side} />
          </g>
          <Pinion fill={steel.face} />
          <circle cx="0.35" cy="0.6" r="2" fill={steel.side} />
          <circle r="2" fill={steel.plate} />
        </g>
      ))}
      <g transform="translate(50 50)">
        <circle cx="1.2" cy="1.7" r="2.6" fill={watchColors.shadow} />
        <circle cx="0.35" cy="0.6" r="2.6" fill={steel.side} />
        <circle r="2.6" fill={steel.plate} />
      </g>
    </svg>
  );
}

/** 目標の札。24時の位置で文字盤の縁から飛び出し、目盛りとも歯車とも別の物に見せる。 */
function GoalPlate({ finished }: { finished: boolean }) {
  const plate = { x: 39.5, y: -4.7, width: 21, height: 14, rx: 2.6 };
  return (
    <g>
      <rect
        {...plate}
        transform="translate(1.2 1.7)"
        fill={watchColors.shadow}
      />
      <rect {...plate} transform="translate(0.35 0.6)" fill={brass.side} />
      <rect {...plate} fill={brass.face} />
      <rect
        data-goal=""
        x="40.5"
        y="-3.7"
        width="19"
        height="12"
        rx="1.7"
        fill={finished ? bluedSteel.face : watchColors.ink}
      />
      <text
        x="50"
        y="6.65"
        fontSize="12"
        fontWeight="700"
        textAnchor="middle"
        className="tabular-nums"
        fill={watchColors.enamel}
      >
        24
      </text>
    </g>
  );
}

function Pinion({ fill }: { fill: string }) {
  return (
    <g transform={`rotate(${180 / PINION_TEETH})`}>
      <path data-pinion="" d={pinion} fill={fill} />
    </g>
  );
}

/** 青焼きの針。中央に収まった歯車の輪と式の札の間に挟むので、親の倍率を打ち消して描く。 */
export function WatchHand() {
  const shape = "M-1.1 -12.4L-2.1 -23L0 -33.2L2.1 -23L1.1 -12.4Z";
  return (
    <svg
      aria-hidden="true"
      viewBox="-50 -50 100 100"
      className="pointer-events-none absolute size-[100cqw] max-w-none overflow-visible"
      style={{
        left: "-50cqw",
        top: "-50cqw",
        transform: `scale(${1 / SEATED_SCALE})`,
      }}
    >
      {[
        { offset: "translate(1.2 1.7)", fill: watchColors.shadow },
        { offset: "translate(0.35 0.6)", fill: bluedSteel.side },
        { offset: "translate(0 0)", fill: bluedSteel.face },
      ].map(({ offset, fill }) => (
        <g key={offset} transform={offset}>
          <path data-hand="" d={shape} fill={fill} fillRule="evenodd" />
        </g>
      ))}
    </svg>
  );
}
