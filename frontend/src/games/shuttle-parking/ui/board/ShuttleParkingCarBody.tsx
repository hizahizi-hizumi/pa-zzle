import type {
  ShuttleParkingCar,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import { shuttleParkingColorPaints } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

type ShuttleParkingCarBodyProps = {
  car: Pick<ShuttleParkingCar, "capacity" | "color">;
  /** 出ていく側の辺。 */
  front: ShuttleParkingSide;
  /** 駐車場では屋根に定員を書き、待機枠では屋根を開けて座席を見せる。 */
  roof: { type: "closed" } | { type: "open"; seatedCount: number };
  /** 押せる物の中に描くときは、押せる物が名前を持つので渡さない。 */
  label?: string;
};

/** 車の幅を占める1マスの長さ。 */
const CELL = 100;
/** 待機枠では定員によらず同じ大きさにし、座席の数だけを変える。 */
const OPEN_LENGTH = 210;
const CABIN_TOP = 42;
const CABIN_BOTTOM_INSET = 16;

const frontAngles = {
  top: 0,
  right: 90,
  bottom: 180,
  left: 270,
} as const satisfies Record<ShuttleParkingSide, number>;

/** 待機枠に描いたときの、車の幅と長さ。 */
export function getOpenCarSize(box: { width: number; height: number }): {
  width: number;
  length: number;
} {
  const scale = Math.min(box.width / OPEN_LENGTH, box.height / CELL);
  return { width: CELL * scale, length: OPEN_LENGTH * scale };
}

/** 上を向けて描いた車を、出ていく側へ向ける。 */
function getFrontTransform(front: ShuttleParkingSide, length: number): string {
  switch (front) {
    case "top":
      return "matrix(1 0 0 1 0 0)";
    case "right":
      return `matrix(0 1 -1 0 ${length} 0)`;
    case "bottom":
      return `matrix(-1 0 0 -1 ${CELL} ${length})`;
    case "left":
      return `matrix(0 -1 1 0 0 ${CELL})`;
  }
}

/** 屋根の中央。文字は車の向きによらず正立させるので、向きを変えた後の位置で返す。 */
function getRoofCenter(
  front: ShuttleParkingSide,
  length: number,
): { x: number; y: number } {
  const along = (CABIN_TOP + length - CABIN_BOTTOM_INSET) / 2;
  const across = CELL / 2;
  switch (front) {
    case "top":
      return { x: across, y: along };
    case "right":
      return { x: length - along, y: across };
    case "bottom":
      return { x: across, y: length - along };
    case "left":
      return { x: along, y: across };
  }
}

export function ShuttleParkingCarBody({
  car,
  front,
  roof,
  label,
}: ShuttleParkingCarBodyProps) {
  const paint = shuttleParkingColorPaints[car.color];
  const length = roof.type === "open" ? OPEN_LENGTH : car.capacity * CELL;
  const horizontal = front === "left" || front === "right";
  const cabinLength = length - CABIN_TOP - CABIN_BOTTOM_INSET;
  const seatPitch = cabinLength / car.capacity;
  const seatSize = Math.min(56, seatPitch * 0.84);
  const roofCenter = getRoofCenter(front, length);
  const wheelRows = [24, length - 46];
  return (
    <svg
      viewBox={horizontal ? `0 0 ${length} ${CELL}` : `0 0 ${CELL} ${length}`}
      role={label === undefined ? undefined : "img"}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      className="block size-full overflow-visible"
    >
      <rect
        x="10"
        y="12"
        width={(horizontal ? length : CELL) - 14}
        height={(horizontal ? CELL : length) - 14}
        rx="22"
        fill="#000000"
        fillOpacity="0.32"
      />
      <g transform={getFrontTransform(front, length)}>
        {wheelRows.map((y) => (
          <rect
            key={y}
            x="3"
            y={y}
            width="94"
            height="22"
            rx="5"
            fill="#15181b"
          />
        ))}
        <rect
          x="8"
          y="5"
          width="84"
          height={length - 10}
          rx="22"
          fill={paint.body}
          stroke={paint.dark}
          strokeWidth="4"
        />
        <path d="M19 15 H34 V10 Q24 10 19 15Z" fill="#fff6d2" />
        <path d="M81 15 H66 V10 Q76 10 81 15Z" fill="#fff6d2" />
        <path
          d="M20 38 L25 21 Q50 16 75 21 L80 38 Q50 33 20 38Z"
          fill="#d9ecf5"
        />
        {roof.type === "closed" ? (
          <>
            <rect
              x="17"
              y={CABIN_TOP}
              width="66"
              height={cabinLength}
              rx="13"
              fill={paint.light}
            />
            {/* 長い車が何マス分かを、屋根の継ぎ目で示す。 */}
            {Array.from({ length: car.capacity - 1 }, (_, seam) => (
              <rect
                // biome-ignore lint/suspicious/noArrayIndexKey: 継ぎ目は位置で決まる
                key={seam}
                x="17"
                y={(seam + 1) * CELL - 1.5}
                width="66"
                height="3"
                fill={paint.dark}
                fillOpacity="0.28"
              />
            ))}
            <path
              d={`M24 ${CABIN_TOP + 14} V${length - CABIN_BOTTOM_INSET - 14} M76 ${CABIN_TOP + 14} V${length - CABIN_BOTTOM_INSET - 14}`}
              stroke="#ffffff"
              strokeOpacity="0.38"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d={`M26 ${length - 20} H74 L70 ${length - 11} H30Z`}
              fill="#bcd3de"
            />
          </>
        ) : (
          <>
            <rect
              x="16"
              y={CABIN_TOP}
              width="68"
              height={cabinLength}
              rx="11"
              fill={paint.dark}
            />
            {Array.from({ length: car.capacity }, (_, seat) => (
              // 乗客は前の席から座る。
              <g
                // biome-ignore lint/suspicious/noArrayIndexKey: 座席は位置で決まる
                key={seat}
                data-seat={seat < roof.seatedCount ? "taken" : "empty"}
                transform={`translate(50 ${CABIN_TOP + seatPitch * (seat + 0.5)})`}
              >
                <rect
                  x={-26}
                  y={-seatSize / 2}
                  width="52"
                  height={seatSize}
                  rx={seatSize * 0.28}
                  fill={paint.light}
                  fillOpacity="0.8"
                />
                {seat < roof.seatedCount ? (
                  <g transform={`rotate(${-frontAngles[front]})`}>
                    <g fill="#ffffff" stroke={paint.dark} strokeWidth="2">
                      <circle cy={-seatSize * 0.17} r={seatSize * 0.23} />
                      <path
                        d={`M${-seatSize * 0.4} ${seatSize * 0.44} Q${-seatSize * 0.4} ${seatSize * 0.1} 0 ${seatSize * 0.1} T${seatSize * 0.4} ${seatSize * 0.44}Z`}
                      />
                    </g>
                  </g>
                ) : null}
              </g>
            ))}
          </>
        )}
      </g>
      {roof.type === "closed" ? (
        <text
          data-capacity
          className="font-sans"
          x={roofCenter.x}
          y={roofCenter.y}
          dy="0.36em"
          textAnchor="middle"
          fontSize="56"
          fontWeight="800"
          fill="#ffffff"
          stroke={paint.dark}
          strokeWidth="8"
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          {car.capacity}
        </text>
      ) : null}
    </svg>
  );
}
