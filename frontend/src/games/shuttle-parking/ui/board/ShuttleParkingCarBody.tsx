import type {
  ShuttleParkingCar,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import {
  PERSON_SIZE,
  SEATED_PERSON,
} from "@/games/shuttle-parking/ui/board/person-dimensions";
import { ShuttleParkingPersonShape } from "@/games/shuttle-parking/ui/board/ShuttleParkingPersonShape";
import {
  SEATED_PERSON_COLOR,
  shuttleParkingColorPaints,
} from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

type ShuttleParkingCarBodyProps = {
  car: Pick<ShuttleParkingCar, "capacity" | "color">;
  /** 出ていく側の辺。 */
  front: ShuttleParkingSide;
  /** 駐車場では定員のマス数の長さに、待機枠では枠に収まる決まった長さに描く。`lengthRatio` は、車の幅を1とした長さ。 */
  place:
    | { type: "lot" }
    | { type: "driving"; lengthRatio: number }
    | { type: "bay"; seatedCount: number };
  /** 押せる物の中に描くときは、押せる物が名前を持つので渡さない。 */
  label?: string;
};

/** 車の幅を占める1マスの長さ。 */
const CELL = 100;
/** 待機枠では定員によらず同じ大きさにし、座席の数だけを変える。 */
const BAY_LENGTH = 194;
const BODY_INSET = 6;
const FRONT_RADIUS = 30;
const REAR_RADIUS = 5;
const CABIN_TOP = 43;
const CABIN_BOTTOM_INSET = 16.5;
const maxSeatRadii = { lot: 22, driving: 22, bay: 21.1 } as const;
/** 席の数を数えられるよう、隣の席との間を空ける。 */
const MAX_SEAT_RADIUS_PITCH_RATIO = 0.4;

const GLASS = "#e6f2f5";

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

function getBodyLength({
  car,
  place,
}: Pick<ShuttleParkingCarBodyProps, "car" | "place">): number {
  switch (place.type) {
    case "lot":
      return car.capacity * CELL;
    case "driving":
      return place.lengthRatio * CELL;
    case "bay":
      return BAY_LENGTH;
  }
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

const frontCorners = {
  top: ["front", "front", "rear", "rear"],
  right: ["rear", "front", "front", "rear"],
  bottom: ["rear", "rear", "front", "front"],
  left: ["front", "rear", "rear", "front"],
} as const satisfies Record<
  ShuttleParkingSide,
  readonly [
    topLeft: "front" | "rear",
    topRight: "front" | "rear",
    bottomRight: "front" | "rear",
    bottomLeft: "front" | "rear",
  ]
>;

/** 車のマスを囲む縁の角を、前だけが丸い車体に合わせる。 */
export function getCarBorderRadius(
  front: ShuttleParkingSide,
  { columns, rows }: { columns: number; rows: number },
): string {
  const radii = frontCorners[front].map((end) =>
    end === "front" ? FRONT_RADIUS : REAR_RADIUS,
  );
  return [columns, rows]
    .map((cells) => radii.map((radius) => `${radius / cells}%`).join(" "))
    .join(" / ");
}

function getBodyPath(length: number): string {
  const near = BODY_INSET;
  const right = CELL - BODY_INSET;
  const rear = length - BODY_INSET;
  return [
    `M${near} ${near + FRONT_RADIUS}`,
    `A${FRONT_RADIUS} ${FRONT_RADIUS} 0 0 1 ${near + FRONT_RADIUS} ${near}`,
    `H${right - FRONT_RADIUS}`,
    `A${FRONT_RADIUS} ${FRONT_RADIUS} 0 0 1 ${right} ${near + FRONT_RADIUS}`,
    `V${rear - REAR_RADIUS}`,
    `A${REAR_RADIUS} ${REAR_RADIUS} 0 0 1 ${right - REAR_RADIUS} ${rear}`,
    `H${near + REAR_RADIUS}`,
    `A${REAR_RADIUS} ${REAR_RADIUS} 0 0 1 ${near} ${rear - REAR_RADIUS}Z`,
  ].join("");
}

export function ShuttleParkingCarBody({
  car,
  front,
  place,
  label,
}: ShuttleParkingCarBodyProps) {
  const paint = shuttleParkingColorPaints[car.color];
  const length = getBodyLength({ car, place });
  const seatedCount = place.type === "bay" ? place.seatedCount : 0;
  const horizontal = front === "left" || front === "right";
  const seatPitch = (length - CABIN_TOP - CABIN_BOTTOM_INSET) / car.capacity;
  const seatRadius = Math.min(
    maxSeatRadii[place.type],
    seatPitch * MAX_SEAT_RADIUS_PITCH_RATIO,
  );
  return (
    <svg
      viewBox={horizontal ? `0 0 ${length} ${CELL}` : `0 0 ${CELL} ${length}`}
      role={label === undefined ? undefined : "img"}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      className="block size-full overflow-visible"
    >
      <g transform={getFrontTransform(front, length)}>
        <path d={getBodyPath(length)} fill={paint.body} />
        <path
          d="M20 43L24.5 24.5Q50 17 75.5 24.5L80 43Q50 35.6 20 43Z"
          fill={GLASS}
        />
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
                  transform={`rotate(${-frontAngles[front]}) translate(0 ${seatRadius * SEATED_PERSON.feetY}) scale(${(seatRadius * SEATED_PERSON.width) / PERSON_SIZE.width})`}
                >
                  <ShuttleParkingPersonShape fill={SEATED_PERSON_COLOR} />
                </g>
              ) : null}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
