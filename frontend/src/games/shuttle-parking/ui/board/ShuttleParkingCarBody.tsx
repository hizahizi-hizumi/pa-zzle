import type {
  ShuttleParkingCar,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import { ShuttleParkingSeatedPerson } from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody/ShuttleParkingSeatedPerson";
import { shuttleParkingColorPaints } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

type ShuttleParkingCarBodyProps = {
  car: Pick<ShuttleParkingCar, "capacity" | "color">;
  /** 出ていく側の辺。 */
  front: ShuttleParkingSide;
  /** 駐車場では定員のマス数の長さに、待機枠では枠に収まる決まった長さに描く。 */
  place: { type: "lot" } | { type: "bay"; seatedCount: number };
  /** 押せる物の中に描くときは、押せる物が名前を持つので渡さない。 */
  label?: string;
};

/** 車の幅を占める1マスの長さ。 */
const CELL = 100;
/** 待機枠では定員によらず同じ大きさにし、座席の数だけを変える。 */
const BAY_LENGTH = 210;
const CABIN_TOP = 47;
const CABIN_BOTTOM_INSET = 13;
const BODY_INSET = 9;
const BODY_RADIUS = 27;
const MAX_SEAT_RADIUS = 21;

const WHEEL = "#3a3a3c";
const GLASS = "#e3f1f7";
const LAMP = "#fff3c4";

const frontAngles = {
  top: 0,
  right: 90,
  bottom: 180,
  left: 270,
} as const satisfies Record<ShuttleParkingSide, number>;

/** 待機枠に描いたときの、車の幅と長さ。 */
export function getBayCarSize(box: { width: number; height: number }): {
  width: number;
  length: number;
} {
  const scale = Math.min(box.width / BAY_LENGTH, box.height / CELL);
  return { width: CELL * scale, length: BAY_LENGTH * scale };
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

/** 真上から見た、丸いおもちゃの車。屋根に定員の数だけ席の穴が開く。 */
export function ShuttleParkingCarBody({
  car,
  front,
  place,
  label,
}: ShuttleParkingCarBodyProps) {
  const paint = shuttleParkingColorPaints[car.color];
  const length = place.type === "bay" ? BAY_LENGTH : car.capacity * CELL;
  const seatedCount = place.type === "bay" ? place.seatedCount : 0;
  const horizontal = front === "left" || front === "right";
  const seatPitch = (length - CABIN_TOP - CABIN_BOTTOM_INSET) / car.capacity;
  const seatRadius = Math.min(MAX_SEAT_RADIUS, seatPitch * 0.39);
  return (
    <svg
      viewBox={horizontal ? `0 0 ${length} ${CELL}` : `0 0 ${CELL} ${length}`}
      role={label === undefined ? undefined : "img"}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      className="block size-full overflow-visible"
    >
      <g transform={getFrontTransform(front, length)}>
        {[22, length - 56].map((y) => (
          <g key={y} fill={WHEEL}>
            <rect x="2" y={y} width="18" height="32" rx="7" />
            <rect x="80" y={y} width="18" height="32" rx="7" />
          </g>
        ))}
        <rect
          x={BODY_INSET}
          y="4"
          width={CELL - BODY_INSET * 2}
          height={length - 8}
          rx={BODY_RADIUS}
          fill={paint.body}
        />
        <circle cx="29" cy="13" r="6" fill={LAMP} />
        <circle cx="71" cy="13" r="6" fill={LAMP} />
        <path d="M21 41L26 27Q50 19 74 27L79 41Q50 34 21 41Z" fill={GLASS} />
        {Array.from({ length: car.capacity }, (_, seat) => {
          const taken = seat < seatedCount;
          return (
            <g
              // biome-ignore lint/suspicious/noArrayIndexKey: 座席は位置で決まる
              key={seat}
              data-seat={taken ? "taken" : "empty"}
              transform={`translate(${CELL / 2} ${CABIN_TOP + seatPitch * (seat + 0.5)})`}
            >
              <circle r={seatRadius} fill={paint.shade} />
              {taken ? (
                // 車の向きによらず、人は正立させる。
                <g
                  transform={`rotate(${-frontAngles[front]}) scale(${seatRadius / 10})`}
                >
                  <ShuttleParkingSeatedPerson color={car.color} />
                </g>
              ) : null}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
